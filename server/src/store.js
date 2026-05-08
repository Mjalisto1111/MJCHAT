const { randomUUID } = require("crypto");
const { db } = require("./db");

const nowIso = () => new Date().toISOString();

const mapUser = (row, options = {}) => {
  if (!row) {
    return null;
  }

  const friendIds = options.friendIds || [];
  const user = {
    _id: row.id,
    id: row.id,
    username: row.username,
    email: row.email,
    profilePicture: row.profile_picture || "",
    role: row.role,
    accountStatus: row.account_status,
    lastSeenAt: row.last_seen_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    friends: friendIds,
  };

  if (options.includePasswordHash) {
    user.passwordHash = row.password_hash;
  }

  return user;
};

const mapMessage = (row) => {
  if (!row) {
    return null;
  }

  return {
    _id: row.id,
    id: row.id,
    sender: row.sender_id,
    receiver: row.receiver_id,
    content: row.content,
    deliveredAt: row.delivered_at,
    readAt: row.read_at,
    createdAt: row.created_at,
  };
};

const mapNotification = (row) => {
  if (!row) {
    return null;
  }

  return {
    _id: row.id,
    id: row.id,
    user: row.user_id,
    actor: row.actor_id
      ? {
          _id: row.actor_id,
          id: row.actor_id,
          username: row.actor_username,
          profilePicture: row.actor_profile_picture || "",
        }
      : null,
    type: row.type,
    text: row.text,
    readAt: row.read_at,
    createdAt: row.created_at,
  };
};

const getFriendIds = (userId) =>
  db
    .prepare("SELECT friend_id FROM friendships WHERE user_id = ? ORDER BY created_at ASC")
    .all(userId)
    .map((row) => row.friend_id);

const getUserRowById = db.prepare("SELECT * FROM users WHERE id = ?");
const getUserRowByEmail = db.prepare("SELECT * FROM users WHERE email = ?");
const getUserByEmailOrUsernameQuery = db.prepare(
  "SELECT * FROM users WHERE email = ? OR username = ? LIMIT 1"
);

const getUserById = (userId, options = {}) => {
  const row = getUserRowById.get(userId);
  if (!row) {
    return null;
  }

  const friendIds = options.includeFriends ? getFriendIds(userId) : [];
  return mapUser(row, { includePasswordHash: options.includePasswordHash, friendIds });
};

const getUserByEmail = (email, options = {}) => {
  const row = getUserRowByEmail.get(email);
  if (!row) {
    return null;
  }

  const friendIds = options.includeFriends ? getFriendIds(row.id) : [];
  return mapUser(row, { includePasswordHash: options.includePasswordHash, friendIds });
};

const getUserByEmailOrUsername = (email, username) => {
  const row = getUserByEmailOrUsernameQuery.get(email, username);
  return mapUser(row);
};

const createUser = ({ username, email, passwordHash, profilePicture = "", role = "user", accountStatus = "pending" }) => {
  const timestamp = nowIso();
  const id = randomUUID();

  db.prepare(
    `INSERT INTO users (id, username, email, profile_picture, password_hash, role, account_status, last_seen_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, username, email.toLowerCase(), profilePicture, passwordHash, role, accountStatus, timestamp, timestamp, timestamp);

  return getUserById(id);
};

const listUsers = () =>
  db
    .prepare("SELECT * FROM users ORDER BY created_at DESC")
    .all()
    .map((row) => mapUser(row));

const updateUserStatus = (userId, status) => {
  const timestamp = nowIso();
  db.prepare("UPDATE users SET account_status = ?, updated_at = ? WHERE id = ?").run(status, timestamp, userId);
  return getUserById(userId);
};

const updateUserProfilePicture = (userId, profilePicture) => {
  const timestamp = nowIso();
  db.prepare("UPDATE users SET profile_picture = ?, updated_at = ? WHERE id = ?").run(profilePicture, timestamp, userId);
  return getUserById(userId, { includeFriends: true });
};

const updateUserLastSeen = (userId, timestamp = nowIso()) => {
  db.prepare("UPDATE users SET last_seen_at = ?, updated_at = ? WHERE id = ?").run(timestamp, timestamp, userId);
};

const searchApprovedUsers = (query, currentUserId) => {
  const likeValue = `%${(query || "").trim().toLowerCase()}%`;
  return db
    .prepare(
      `SELECT * FROM users
       WHERE account_status = 'approved'
         AND id != ?
         AND (lower(username) LIKE ? OR lower(email) LIKE ?)
       ORDER BY username ASC
       LIMIT 20`
    )
    .all(currentUserId, likeValue, likeValue)
    .map((row) => mapUser(row));
};

const userExists = (userId) => Boolean(getUserRowById.get(userId));

const areFriends = (userId, friendId) =>
  Boolean(db.prepare("SELECT 1 FROM friendships WHERE user_id = ? AND friend_id = ?").get(userId, friendId));

const addFriendship = (userId, friendId) => {
  const timestamp = nowIso();
  const insert = db.prepare(
    "INSERT OR IGNORE INTO friendships (user_id, friend_id, created_at) VALUES (?, ?, ?)"
  );
  const transaction = db.transaction(() => {
    insert.run(userId, friendId, timestamp);
    insert.run(friendId, userId, timestamp);
  });
  transaction();
};

const removeFriendship = (userId, friendId) => {
  const remove = db.prepare("DELETE FROM friendships WHERE user_id = ? AND friend_id = ?");
  const transaction = db.transaction(() => {
    remove.run(userId, friendId);
    remove.run(friendId, userId);
  });
  transaction();
};

const createFriendRequest = ({ fromUserId, toUserId }) => {
  const timestamp = nowIso();
  const id = randomUUID();
  db.prepare(
    `INSERT INTO friend_requests (id, from_user_id, to_user_id, status, created_at, updated_at)
     VALUES (?, ?, ?, 'pending', ?, ?)`
  ).run(id, fromUserId, toUserId, timestamp, timestamp);

  return getFriendRequestById(id);
};

const getFriendRequestById = (requestId) => {
  const row = db.prepare("SELECT * FROM friend_requests WHERE id = ?").get(requestId);
  if (!row) {
    return null;
  }

  return {
    _id: row.id,
    id: row.id,
    from: row.from_user_id,
    to: row.to_user_id,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

const getPendingFriendRequestBetween = (userId, otherUserId) => {
  const row = db
    .prepare(
      `SELECT * FROM friend_requests
       WHERE status = 'pending'
         AND ((from_user_id = ? AND to_user_id = ?) OR (from_user_id = ? AND to_user_id = ?))
       LIMIT 1`
    )
    .get(userId, otherUserId, otherUserId, userId);

  return getFriendRequestById(row?.id);
};

const getPendingFriendRequestForRecipient = (requestId, recipientUserId) => {
  const row = db
    .prepare(
      `SELECT fr.*, u.username AS from_username, u.email AS from_email, u.profile_picture AS from_profile_picture
       FROM friend_requests fr
       JOIN users u ON u.id = fr.from_user_id
       WHERE fr.id = ? AND fr.to_user_id = ? AND fr.status = 'pending'`
    )
    .get(requestId, recipientUserId);

  if (!row) {
    return null;
  }

  return {
    _id: row.id,
    id: row.id,
    status: row.status,
    from: {
      _id: row.from_user_id,
      id: row.from_user_id,
      username: row.from_username,
      email: row.from_email,
      profilePicture: row.from_profile_picture || "",
    },
    to: row.to_user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

const updateFriendRequestStatus = (requestId, status) => {
  const timestamp = nowIso();
  db.prepare("UPDATE friend_requests SET status = ?, updated_at = ? WHERE id = ?").run(status, timestamp, requestId);
  return getFriendRequestById(requestId);
};

const listIncomingRequests = (userId) =>
  db
    .prepare(
      `SELECT fr.*, u.username AS from_username, u.email AS from_email, u.profile_picture AS from_profile_picture
       FROM friend_requests fr
       JOIN users u ON u.id = fr.from_user_id
       WHERE fr.to_user_id = ? AND fr.status = 'pending'
       ORDER BY fr.created_at DESC`
    )
    .all(userId)
    .map((row) => ({
      _id: row.id,
      id: row.id,
      status: row.status,
      from: {
        _id: row.from_user_id,
        id: row.from_user_id,
        username: row.from_username,
        email: row.from_email,
        profilePicture: row.from_profile_picture || "",
      },
      to: row.to_user_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

const deleteRequestsBetweenUsers = (userId, otherUserId) => {
  db.prepare(
    `DELETE FROM friend_requests
     WHERE (from_user_id = ? AND to_user_id = ?) OR (from_user_id = ? AND to_user_id = ?)`
  ).run(userId, otherUserId, otherUserId, userId);
};

const listFriends = (userId) =>
  db
    .prepare(
      `SELECT u.*
       FROM friendships f
       JOIN users u ON u.id = f.friend_id
       WHERE f.user_id = ?
       ORDER BY lower(u.username) ASC`
    )
    .all(userId)
    .map((row) => mapUser(row));

const createMessage = ({ senderId, receiverId, content, deliveredAt = null }) => {
  const id = randomUUID();
  const createdAt = nowIso();
  db.prepare(
    `INSERT INTO messages (id, sender_id, receiver_id, content, delivered_at, read_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, senderId, receiverId, content, deliveredAt, null, createdAt);

  return getMessageById(id);
};

const getMessageById = (messageId) => {
  const row = db.prepare("SELECT * FROM messages WHERE id = ?").get(messageId);
  return mapMessage(row);
};

const listMessagesBetweenUsers = (userId, otherUserId) =>
  db
    .prepare(
      `SELECT * FROM messages
       WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
       ORDER BY created_at ASC`
    )
    .all(userId, otherUserId, otherUserId, userId)
    .map((row) => mapMessage(row));

const getUnreadMessagesFromUser = (senderId, receiverId) =>
  db
    .prepare(
      `SELECT * FROM messages
       WHERE sender_id = ? AND receiver_id = ? AND read_at IS NULL
       ORDER BY created_at ASC`
    )
    .all(senderId, receiverId)
    .map((row) => mapMessage(row));

const markMessagesRead = (messageIds, timestamp = nowIso()) => {
  if (!messageIds.length) {
    return 0;
  }

  const update = db.prepare("UPDATE messages SET delivered_at = ?, read_at = ? WHERE id = ?");
  const transaction = db.transaction((ids) => {
    ids.forEach((id) => update.run(timestamp, timestamp, id));
  });
  transaction(messageIds);
  return messageIds.length;
};

const markConversationRead = (senderId, receiverId, timestamp = nowIso()) => {
  const result = db.prepare(
    `UPDATE messages
     SET delivered_at = ?, read_at = ?
     WHERE sender_id = ? AND receiver_id = ? AND read_at IS NULL`
  ).run(timestamp, timestamp, senderId, receiverId);

  return {
    updatedCount: result.changes,
    readAt: timestamp,
  };
};

const markMessageDelivered = (messageId, timestamp = nowIso()) => {
  db.prepare("UPDATE messages SET delivered_at = COALESCE(delivered_at, ?) WHERE id = ?").run(timestamp, messageId);
  return getMessageById(messageId);
};

const createNotification = ({ userId, actorId = null, type, text }) => {
  const id = randomUUID();
  const createdAt = nowIso();
  db.prepare(
    `INSERT INTO notifications (id, user_id, actor_id, type, text, read_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, userId, actorId, type, text, null, createdAt);
  return getNotificationById(id);
};

const getNotificationById = (notificationId) => {
  const row = db
    .prepare(
      `SELECT n.*, a.username AS actor_username, a.profile_picture AS actor_profile_picture
       FROM notifications n
       LEFT JOIN users a ON a.id = n.actor_id
       WHERE n.id = ?`
    )
    .get(notificationId);
  return mapNotification(row);
};

const listNotifications = (userId) =>
  db
    .prepare(
      `SELECT n.*, a.username AS actor_username, a.profile_picture AS actor_profile_picture
       FROM notifications n
       LEFT JOIN users a ON a.id = n.actor_id
       WHERE n.user_id = ?
       ORDER BY n.created_at DESC
       LIMIT 40`
    )
    .all(userId)
    .map((row) => mapNotification(row));

const markNotificationRead = (notificationId, userId) => {
  const timestamp = nowIso();
  const result = db.prepare("UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ?").run(timestamp, notificationId, userId);
  if (!result.changes) {
    return null;
  }
  return getNotificationById(notificationId);
};

const markAllNotificationsRead = (userId) => {
  const timestamp = nowIso();
  db.prepare("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL").run(timestamp, userId);
  return timestamp;
};

const deleteUser = (userId) => {
  const transaction = db.transaction((id) => {
    db.prepare("DELETE FROM friendships WHERE user_id = ? OR friend_id = ?").run(id, id);
    db.prepare("DELETE FROM friend_requests WHERE from_user_id = ? OR to_user_id = ?").run(id, id);
    db.prepare("DELETE FROM messages WHERE sender_id = ? OR receiver_id = ?").run(id, id);
    db.prepare("DELETE FROM notifications WHERE user_id = ? OR actor_id = ?").run(id, id);
    db.prepare("DELETE FROM users WHERE id = ?").run(id);
  });

  transaction(userId);
};

module.exports = {
  createFriendRequest,
  createMessage,
  createNotification,
  createUser,
  deleteRequestsBetweenUsers,
  deleteUser,
  getPendingFriendRequestBetween,
  getPendingFriendRequestForRecipient,
  getUnreadMessagesFromUser,
  getUserByEmail,
  getUserByEmailOrUsername,
  getUserById,
  listFriends,
  listIncomingRequests,
  listMessagesBetweenUsers,
  listNotifications,
  listUsers,
  markAllNotificationsRead,
  markConversationRead,
  markMessageDelivered,
  markMessagesRead,
  markNotificationRead,
  removeFriendship,
  searchApprovedUsers,
  updateFriendRequestStatus,
  updateUserLastSeen,
  updateUserProfilePicture,
  updateUserStatus,
  userExists,
  areFriends,
  addFriendship,
};