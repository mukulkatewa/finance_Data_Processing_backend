process.env.JWT_SECRET = "test_secret_key";

const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const { app } = require("../server");
const User = require("../models/User");

let mongoServer;
let adminToken, analystToken, viewerToken;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe("Auth", () => {
  test("POST /api/auth/register - creates a user", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Admin User",
      email: "admin@test.com",
      password: "password123",
    });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe("admin@test.com");
  });

  test("POST /api/auth/register - rejects duplicate email", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Admin User",
      email: "admin@test.com",
      password: "password123",
    });
    expect(res.status).toBe(409);
  });

  test("POST /api/auth/register - validates input", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "",
      email: "bad",
      password: "12",
    });
    expect(res.status).toBe(400);
    expect(res.body.errors).toBeDefined();
  });

  test("POST /api/auth/login - returns token", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "admin@test.com",
      password: "password123",
    });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  test("POST /api/auth/login - rejects wrong password", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "admin@test.com",
      password: "wrong",
    });
    expect(res.status).toBe(401);
  });
});

describe("RBAC and API", () => {
  beforeAll(async () => {
    // Register analyst and viewer
    await request(app).post("/api/auth/register").send({
      name: "Analyst",
      email: "analyst@test.com",
      password: "password123",
    });
    await request(app).post("/api/auth/register").send({
      name: "Viewer",
      email: "viewer@test.com",
      password: "password123",
    });

    // Promote roles directly in DB
    await User.updateOne({ email: "admin@test.com" }, { role: "admin" });
    await User.updateOne({ email: "analyst@test.com" }, { role: "analyst" });

    // Login all three
    const adminRes = await request(app).post("/api/auth/login").send({ email: "admin@test.com", password: "password123" });
    adminToken = adminRes.body.token;

    const analystRes = await request(app).post("/api/auth/login").send({ email: "analyst@test.com", password: "password123" });
    analystToken = analystRes.body.token;

    const viewerRes = await request(app).post("/api/auth/login").send({ email: "viewer@test.com", password: "password123" });
    viewerToken = viewerRes.body.token;
  });

  test("POST /api/records - admin can create", async () => {
    const res = await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ amount: 5000, type: "income", category: "Salary", date: "2025-03-01" });
    expect(res.status).toBe(201);
    expect(res.body.amount).toBe(5000);
  });

  test("POST /api/records - viewer cannot create", async () => {
    const res = await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${viewerToken}`)
      .send({ amount: 100, type: "expense", category: "Food", date: "2025-03-01" });
    expect(res.status).toBe(403);
  });

  test("POST /api/records - analyst cannot create", async () => {
    const res = await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${analystToken}`)
      .send({ amount: 100, type: "expense", category: "Food", date: "2025-03-01" });
    expect(res.status).toBe(403);
  });

  test("GET /api/records - viewer can read", async () => {
    const res = await request(app)
      .get("/api/records")
      .set("Authorization", `Bearer ${viewerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.records).toBeDefined();
    expect(res.body.pagination).toBeDefined();
  });

  test("GET /api/records - unauthenticated is rejected", async () => {
    const res = await request(app).get("/api/records");
    expect(res.status).toBe(401);
  });

  test("GET /api/records?search= - search works", async () => {
    await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ amount: 200, type: "expense", category: "Groceries", date: "2025-03-05", description: "Weekly shopping" });

    const res = await request(app)
      .get("/api/records?search=shopping")
      .set("Authorization", `Bearer ${viewerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.records.length).toBeGreaterThan(0);
  });

  test("DELETE /api/records/:id - soft deletes", async () => {
    const create = await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ amount: 50, type: "expense", category: "Test", date: "2025-03-10" });

    const res = await request(app)
      .delete(`/api/records/${create.body._id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.message).toContain("soft");

    // Should not appear in normal GET
    const list = await request(app)
      .get("/api/records")
      .set("Authorization", `Bearer ${adminToken}`);
    const found = list.body.records.find((r) => r._id === create.body._id);
    expect(found).toBeUndefined();
  });

  test("GET /api/dashboard/summary - analyst can access", async () => {
    const res = await request(app)
      .get("/api/dashboard/summary")
      .set("Authorization", `Bearer ${analystToken}`);
    expect(res.status).toBe(200);
    expect(res.body.totalIncome).toBeDefined();
    expect(res.body.netBalance).toBeDefined();
  });

  test("GET /api/dashboard/summary - viewer cannot access", async () => {
    const res = await request(app)
      .get("/api/dashboard/summary")
      .set("Authorization", `Bearer ${viewerToken}`);
    expect(res.status).toBe(403);
  });

  test("GET /api/users - admin can list users", async () => {
    const res = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(3);
  });

  test("GET /api/users - viewer cannot list users", async () => {
    const res = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${viewerToken}`);
    expect(res.status).toBe(403);
  });
});
