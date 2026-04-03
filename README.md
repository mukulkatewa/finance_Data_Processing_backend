# Finance Data Processing and Access Control Backend

A backend API for a finance dashboard system where users interact with financial records based on their roles. Built with Node.js, Express.js, and MongoDB.

## Tech Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** MongoDB with Mongoose ODM
- **Authentication:** JWT (JSON Web Tokens)
- **Validation:** express-validator

## Project Structure

```
├── config/
│   └── db.js              # MongoDB connection
├── controllers/
│   ├── authController.js   # Register and login logic
│   ├── userController.js   # User management logic
│   ├── recordController.js # Financial records CRUD
│   └── dashboardController.js # Summary and analytics
├── middleware/
│   ├── auth.js             # JWT authentication
│   └── rbac.js             # Role-based access control
├── models/
│   ├── User.js             # User schema
│   └── Record.js           # Financial record schema
├── routes/
│   ├── auth.js             # Auth routes
│   ├── users.js            # User management routes
│   ├── records.js          # Record CRUD routes
│   └── dashboard.js        # Dashboard summary routes
├── server.js               # App entry point
├── .env                    # Environment variables (not in git)
└── package.json
```

## Setup and Installation

### Prerequisites

- Node.js (v18 or higher)
- MongoDB (running locally or a cloud instance)

### Steps

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd finance_data_processing
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file in the root directory:
   ```
   PORT=3000
   MONGO_URI=mongodb://localhost:27017/finance_db
   JWT_SECRET=your_jwt_secret_key_change_in_production
   ```

4. Start MongoDB locally (if not using a cloud instance):
   ```bash
   mongod
   ```

5. Run the server:
   ```bash
   npm start
   ```

   For development with auto-restart:
   ```bash
   npm run dev
   ```

The server will start at `http://localhost:3000`.

## Roles and Permissions

| Action                  | Viewer | Analyst | Admin |
|-------------------------|--------|---------|-------|
| View records            | Yes    | Yes     | Yes   |
| Create/Update/Delete records | No | No     | Yes   |
| Access dashboard summaries | No  | Yes     | Yes   |
| Manage users and roles  | No     | No      | Yes   |

- **Viewer:** Can only view financial records.
- **Analyst:** Can view records and access dashboard analytics.
- **Admin:** Full access — manage records, users, roles, and dashboard.

## API Endpoints

### Authentication

| Method | Endpoint          | Description       | Auth |
|--------|-------------------|-------------------|------|
| POST   | /api/auth/register | Register new user | No   |
| POST   | /api/auth/login    | Login and get token | No |

### Users (Admin only)

| Method | Endpoint              | Description        |
|--------|----------------------|--------------------|
| GET    | /api/users           | List all users     |
| GET    | /api/users/:id       | Get user by ID     |
| PATCH  | /api/users/:id/role  | Update user role   |
| PATCH  | /api/users/:id/status | Update user status |

### Financial Records

| Method | Endpoint           | Description       | Access          |
|--------|--------------------|-------------------|-----------------|
| GET    | /api/records       | List records (with filters) | Viewer, Analyst, Admin |
| GET    | /api/records/:id   | Get record by ID  | Viewer, Analyst, Admin |
| POST   | /api/records       | Create record     | Admin           |
| PUT    | /api/records/:id   | Update record     | Admin           |
| DELETE | /api/records/:id   | Delete record     | Admin           |

**Filtering records:** Use query parameters:
- `type` — filter by `income` or `expense`
- `category` — filter by category name
- `search` — keyword search across category and description (case-insensitive)
- `startDate` / `endDate` — filter by date range (ISO 8601 format)
- `page` / `limit` — pagination (default: page 1, limit 20)

### Dashboard (Analyst, Admin)

| Method | Endpoint              | Description              |
|--------|-----------------------|--------------------------|
| GET    | /api/dashboard/summary    | Total income, expenses, net balance |
| GET    | /api/dashboard/categories | Category-wise totals     |
| GET    | /api/dashboard/trends     | Monthly income/expense trends |
| GET    | /api/dashboard/recent     | Last 10 records          |

## Data Models

### User
| Field    | Type   | Required | Notes                        |
|----------|--------|----------|------------------------------|
| name     | String | Yes      |                              |
| email    | String | Yes      | Unique, lowercase            |
| password | String | Yes      | Min 6 chars, hashed with bcrypt |
| role     | String | No       | viewer, analyst, admin (default: viewer) |
| status   | String | No       | active, inactive (default: active) |

### Financial Record
| Field       | Type     | Required | Notes                    |
|-------------|----------|----------|--------------------------|
| amount      | Number   | Yes      |                          |
| type        | String   | Yes      | income or expense        |
| category    | String   | Yes      |                          |
| date        | Date     | Yes      | ISO 8601 format          |
| description | String   | No       |                          |
| createdBy   | ObjectId | Yes      | Reference to User (auto-set) |
| isDeleted   | Boolean  | No       | Soft delete flag (default: false) |

## Error Handling

The API returns appropriate HTTP status codes:

- `400` — Validation errors (bad input)
- `401` — Authentication required or invalid token
- `403` — Insufficient permissions (role-based)
- `404` — Resource not found
- `409` — Conflict (e.g., duplicate email)
- `429` — Rate limit exceeded
- `500` — Internal server error

All error responses follow the format:
```json
{ "error": "Error message" }
```

Validation errors return:
```json
{ "errors": [{ "msg": "Field is required", "path": "fieldName", "location": "body" }] }
```

## Optional Enhancements Included

| Feature              | Details |
|----------------------|---------|
| Token authentication | JWT-based, 7-day expiry |
| Pagination           | `page`/`limit` query params, default 20 per page |
| Search support       | Keyword search on category and description |
| Soft delete          | Records marked as deleted, excluded from all queries |
| Rate limiting        | 100 requests per 15 min per IP (express-rate-limit) |
| Integration tests    | 16 tests covering auth, RBAC, CRUD, search, soft delete |
| API documentation    | README + detailed doc in `docs/` folder |

## Running Tests

```bash
npm test
```

Tests use an in-memory MongoDB (mongodb-memory-server), so no external database is needed.

## Assumptions

1. New users register with the `viewer` role by default. Only admins can change roles.
2. Inactive users cannot log in or access any endpoint.
3. All authenticated users must send a `Bearer <token>` in the Authorization header.
4. Records use soft delete — they are flagged, not permanently removed.
5. The first admin user needs to be created by updating the role directly in the database, or by registering and then updating via MongoDB shell:
   ```bash
   mongosh
   use finance_db
   db.users.updateOne({ email: "admin@example.com" }, { $set: { role: "admin" } })
   ```
6. Pagination defaults to 20 records per page.
7. Dashboard aggregations run on all non-deleted records (no user-specific filtering).

## Tradeoffs

- **Simplicity over complexity:** Kept the codebase minimal and readable. No unnecessary abstractions.
- **Soft delete over hard delete:** Records are flagged instead of removed, allowing potential recovery.
- **No refresh tokens:** Single JWT with 7-day expiry. A production system would use refresh tokens.
- **Global rate limit:** Applied uniformly to all routes. A production system might have different limits per endpoint.
- **Aggregation pipelines:** Used MongoDB aggregation for dashboard summaries which is efficient but could be cached for high-traffic scenarios.
