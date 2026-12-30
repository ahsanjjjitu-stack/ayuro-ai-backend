const express = require("express");
const router = express.Router();
const adminAuthMiddleware = require("../middleware/adminAuthMiddleware");
const { getAdminNotifications, markAdminNotificationAsRead, getAdminNotificationSettings,
updateAdminNotificationSettings, deleteNotification} = require("../adminController/notificationController");

router.get("/notifications", adminAuthMiddleware, getAdminNotifications);
router.get("/settings/notifications", adminAuthMiddleware, getAdminNotificationSettings);
router.patch("/settings/notifications", adminAuthMiddleware, updateAdminNotificationSettings);
router.patch("/notifications/:id/read", adminAuthMiddleware, markAdminNotificationAsRead);
router.delete('/notifications/:notificationId', adminAuthMiddleware, deleteNotification);


module.exports = router;