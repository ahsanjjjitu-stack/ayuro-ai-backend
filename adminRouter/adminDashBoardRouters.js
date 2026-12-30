const express = require("express");
const router = express.Router();
const adminAuthMiddleware = require("../middleware/adminAuthMiddleware");
const { getDashboardStats, getAdminOrders, completeBookingOrder, cancelBookingOrder,
getAdminUnreadNotificationCount } = require("../adminController/dashboardController");

router.get("/dashboradStats-admin", adminAuthMiddleware, getDashboardStats);
router.get("/orders-admin", adminAuthMiddleware, getAdminOrders);
router.get("/notifications/unread-count", adminAuthMiddleware, getAdminUnreadNotificationCount);
router.patch("/orders/:id/cancel", adminAuthMiddleware, cancelBookingOrder);
router.patch("/orders/:id/complete", adminAuthMiddleware, completeBookingOrder);

module.exports = router;