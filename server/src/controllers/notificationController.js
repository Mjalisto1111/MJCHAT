const Notification = require("../models/Notification");

const listNotifications = async (req, res) => {
  const notifications = await Notification.find({ user: req.user._id })
    .populate("actor", "username")
    .sort({ createdAt: -1 })
    .limit(40);

  const unreadCount = notifications.reduce((count, item) => (item.readAt ? count : count + 1), 0);

  return res.json({ notifications, unreadCount });
};

const markAsRead = async (req, res) => {
  const { notificationId } = req.params;

  const notification = await Notification.findOne({ _id: notificationId, user: req.user._id });
  if (!notification) {
    return res.status(404).json({ message: "Notification not found" });
  }

  notification.readAt = new Date();
  await notification.save();

  return res.json({ notification });
};

const markAllAsRead = async (req, res) => {
  const now = new Date();
  await Notification.updateMany(
    { user: req.user._id, readAt: null },
    {
      $set: {
        readAt: now,
      },
    }
  );

  return res.json({ ok: true });
};

module.exports = {
  listNotifications,
  markAsRead,
  markAllAsRead,
};
