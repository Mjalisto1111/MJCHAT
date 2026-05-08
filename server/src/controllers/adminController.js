const User = require("../models/User");
const FriendRequest = require("../models/FriendRequest");
const Message = require("../models/Message");
const Notification = require("../models/Notification");

const listUsers = async (_req, res) => {
  const users = await User.find().select("-passwordHash").sort({ createdAt: -1 });
  return res.json({ users });
};

const updateStatus = async (req, res) => {
  const { userId } = req.params;
  const { status } = req.body;

  if (!["approved", "rejected", "banned"].includes(status)) {
    return res.status(400).json({ message: "Invalid status" });
  }

  const user = await User.findById(userId);
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  user.accountStatus = status;
  await user.save();

  return res.json({ message: `User status updated to ${status}`, user });
};

const deleteUser = async (req, res) => {
  const { userId } = req.params;

  if (userId === req.user._id.toString()) {
    return res.status(400).json({ message: "You cannot delete your own account" });
  }

  const user = await User.findById(userId);
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  await Promise.all([
    User.updateMany({ friends: userId }, { $pull: { friends: userId } }),
    FriendRequest.deleteMany({ $or: [{ from: userId }, { to: userId }] }),
    Message.deleteMany({ $or: [{ sender: userId }, { receiver: userId }] }),
    Notification.deleteMany({ $or: [{ user: userId }, { actor: userId }] }),
    User.deleteOne({ _id: userId }),
  ]);

  return res.json({ message: "User deleted successfully" });
};

module.exports = {
  listUsers,
  updateStatus,
  deleteUser,
};
