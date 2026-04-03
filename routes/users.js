const express = require("express");
const { body } = require("express-validator");
const userController = require("../controllers/userController");
const authenticate = require("../middleware/auth");
const authorize = require("../middleware/rbac");

const router = express.Router();

router.use(authenticate);

router.get("/", authorize("admin"), userController.getAll);

router.get("/:id", authorize("admin"), userController.getById);

router.patch(
  "/:id/role",
  authorize("admin"),
  [body("role").isIn(["viewer", "analyst", "admin"]).withMessage("Invalid role")],
  userController.updateRole
);

router.patch(
  "/:id/status",
  authorize("admin"),
  [
    body("status")
      .isIn(["active", "inactive"])
      .withMessage("Invalid status"),
  ],
  userController.updateStatus
);

module.exports = router;
