const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/authMiddleware");
const { getUserUnreadNotificationCount, getUserNotifications, markUserNotificationAsRead,
deleteUserNotification, getUserNotificationSettings, updateUserNotificationSettings} = require("../controllers/notificationControllers");

router.get("/notifications/unread-count", authMiddleware, getUserUnreadNotificationCount);
router.get("/notifications", authMiddleware, getUserNotifications);
router.get("/user/notification-settings", authMiddleware, getUserNotificationSettings);
router.patch("/notifications/:id/read", authMiddleware, markUserNotificationAsRead);
router.patch("/user/notification-settings", authMiddleware, updateUserNotificationSettings);
router.delete("/notifications/:id", authMiddleware, deleteUserNotification);

module.exports = router;


