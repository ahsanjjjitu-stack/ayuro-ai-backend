const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/authMiddleware");
const { getUserChatSessions, deleteChatSession, getSessionMessages, searchChatSessions } = require("../controllers/getChatController");

// get /api/chat
router.get("/chat-sessions", authMiddleware, getUserChatSessions);
router.delete("/delete-sessions/:sessionId", authMiddleware, deleteChatSession);

// get message 
router.get("/chat-sessions-messages/:sessionId/", authMiddleware, getSessionMessages);
router.get("/search-sessions", authMiddleware, searchChatSessions);


module.exports = router;