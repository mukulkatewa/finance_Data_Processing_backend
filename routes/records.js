const express = require("express");
const { body } = require("express-validator");
const recordController = require("../controllers/recordController");
const authenticate = require("../middleware/auth");
const authorize = require("../middleware/rbac");

const router = express.Router();

const recordValidation = [
  body("amount").isNumeric().withMessage("Amount must be a number"),
  body("type").isIn(["income", "expense"]).withMessage("Type must be income or expense"),
  body("category").trim().notEmpty().withMessage("Category is required"),
  body("date").isISO8601().withMessage("Valid date is required"),
];

router.use(authenticate);

// Viewer, Analyst, Admin can view
router.get("/", authorize("viewer", "analyst", "admin"), recordController.getAll);
router.get("/:id", authorize("viewer", "analyst", "admin"), recordController.getById);

// Only Admin can create, update, delete
router.post("/", authorize("admin"), recordValidation, recordController.create);
router.put("/:id", authorize("admin"), recordValidation, recordController.update);
router.delete("/:id", authorize("admin"), recordController.delete);

module.exports = router;
