const express = require("express");
const { listMessagesWithUser, markConversationRead } = require("../controllers/chatController");
const { authRequired } = require("../middleware/auth");

const router = express.Router();

router.use(authRequired);
router.get("/with/:userId", listMessagesWithUser);
router.post("/with/:userId/read", markConversationRead);

module.exports = router;
