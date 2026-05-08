const {
  listMessagesBetweenUsers,
  markConversationRead: markConversationReadInStore,
} = require("../store");

const listMessagesWithUser = async (req, res) => {
  const { userId } = req.params;

  const messages = listMessagesBetweenUsers(req.user.id, userId);

  return res.json({ messages });
};

const markConversationRead = async (req, res) => {
  const { userId } = req.params;
  const result = markConversationReadInStore(userId, req.user.id);

  return res.json(result);
};

module.exports = {
  listMessagesWithUser,
  markConversationRead,
};
