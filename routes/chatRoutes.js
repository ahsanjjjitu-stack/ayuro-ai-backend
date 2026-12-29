const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/authMiddleware");
const { handleChatMessage } = require("../controllers/chatController");

// POST /api/chat
router.post("/chat-send-message", authMiddleware, handleChatMessage);

module.exports = router;