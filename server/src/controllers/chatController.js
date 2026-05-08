const Message = require("../models/Message");

const listMessagesWithUser = async (req, res) => {
  const { userId } = req.params;

  const messages = await Message.find({
    $or: [
      { sender: req.user._id, receiver: userId },
      { sender: userId, receiver: req.user._id },
    ],
  }).sort({ createdAt: 1 });

  return res.json({ messages });
};

const markConversationRead = async (req, res) => {
  const { userId } = req.params;
  const now = new Date();

  const result = await Message.updateMany(
    {
      sender: userId,
      receiver: req.user._id,
      readAt: null,
    },
    {
      $set: {
        deliveredAt: now,
        readAt: now,
      },
    }
  );

  return res.json({ updatedCount: result.modifiedCount || 0, readAt: now });
};

module.exports = {
  listMessagesWithUser,
  markConversationRead,
};
