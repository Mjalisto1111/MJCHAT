const {
  listNotifications: listNotificationsInStore,
  markAllNotificationsRead,
  markNotificationRead,
} = require("../store");

const listNotifications = async (req, res) => {
  const notifications = listNotificationsInStore(req.user.id);

  const unreadCount = notifications.reduce((count, item) => (item.readAt ? count : count + 1), 0);

  return res.json({ notifications, unreadCount });
};

const markAsRead = async (req, res) => {
  const { notificationId } = req.params;

  const notification = markNotificationRead(notificationId, req.user.id);
  if (!notification) {
    return res.status(404).json({ message: "Notification not found" });
  }

  return res.json({ notification });
};

const markAllAsRead = async (req, res) => {
  markAllNotificationsRead(req.user.id);

  return res.json({ ok: true });
};

module.exports = {
  listNotifications,
  markAsRead,
  markAllAsRead,
};
