const express = require("express");
const dashboardController = require("../controllers/dashboardController");
const authenticate = require("../middleware/auth");
const authorize = require("../middleware/rbac");

const router = express.Router();

router.use(authenticate);

// Analyst and Admin can access dashboard
router.get("/summary", authorize("analyst", "admin"), dashboardController.getSummary);
router.get("/categories", authorize("analyst", "admin"), dashboardController.getCategoryTotals);
router.get("/trends", authorize("analyst", "admin"), dashboardController.getMonthlyTrends);
router.get("/recent", authorize("analyst", "admin"), dashboardController.getRecentActivity);

module.exports = router;
