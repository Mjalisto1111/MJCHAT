const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const {
  createMessage,
  createNotification,
  getUnreadMessagesFromUser,
  getUserById,
  markMessagesRead,
  updateUserLastSeen,
} = require("../store");

const onlineByUserId = new Map();
const allowedOrigins = Array.from(
  new Set(
    [process.env.CLIENT_URL, "http://localhost:5173", "http://localhost:5174"]
      .filter(Boolean)
      .join(",")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  )
);

const normalizeOnlineUsers = () => Array.from(onlineByUserId.keys());

const addSocketForUser = (userId, socketId) => {
  const existing = onlineByUserId.get(userId) || new Set();
  existing.add(socketId);
  onlineByUserId.set(userId, existing);
};

const removeSocketForUser = (userId, socketId) => {
  const existing = onlineByUserId.get(userId);
  if (!existing) {
    return;
  }
  existing.delete(socketId);
  if (existing.size === 0) {
    onlineByUserId.delete(userId);
  }
};

const getSocketIdsForUser = (userId) => Array.from(onlineByUserId.get(userId) || []);

const emitToUser = (io, userId, eventName, payload) => {
  const socketIds = getSocketIdsForUser(userId);
  socketIds.forEach((socketId) => io.to(socketId).emit(eventName, payload));
};

const createSocketServer = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error("CORS origin denied"));
      },
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error("Authentication token required"));
      }

      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const user = getUserById(payload.userId, { includeFriends: true });
      if (!user || user.accountStatus !== "approved") {
        return next(new Error("Unauthorized"));
      }

      socket.user = user;
      return next();
    } catch (_error) {
      return next(new Error("Unauthorized"));
    }
  });

  io.on("connection", async (socket) => {
    const userId = socket.user.id;

    addSocketForUser(userId, socket.id);
    const connectedAt = new Date().toISOString();
    updateUserLastSeen(userId, connectedAt);

    io.emit("presence:update", {
      userId,
      activeNow: true,
      lastSeenAt: connectedAt,
      onlineUsers: normalizeOnlineUsers(),
    });

    socket.on("presence:list", () => {
      socket.emit("presence:list", { onlineUsers: normalizeOnlineUsers() });
    });

    socket.on("typing:start", ({ toUserId }) => {
      emitToUser(io, toUserId, "typing:start", { fromUserId: userId });
    });

    socket.on("typing:stop", ({ toUserId }) => {
      emitToUser(io, toUserId, "typing:stop", { fromUserId: userId });
    });

    socket.on("message:send", async ({ toUserId, content }) => {
      if (!toUserId || !content || !content.trim()) {
        return;
      }

      const receiverOnline = onlineByUserId.has(toUserId);
      const deliveredAt = receiverOnline ? new Date().toISOString() : null;

      const message = createMessage({
        senderId: userId,
        receiverId: toUserId,
        content: content.trim(),
        deliveredAt,
      });

      const payload = message;

      emitToUser(io, userId, "message:new", payload);

      emitToUser(io, toUserId, "message:new", payload);

      createNotification({
        userId: toUserId,
        actorId: userId,
        type: "new_message",
        text: `New message from ${socket.user.username}`,
      });

      emitToUser(io, toUserId, "notification:new", {
        type: "new_message",
        text: `New message from ${socket.user.username}`,
        actor: { username: socket.user.username, profilePicture: socket.user.profilePicture || "" },
        createdAt: new Date(),
        readAt: null,
      });

      if (deliveredAt) {
        emitToUser(io, userId, "message:delivered", {
          messageId: message.id,
          deliveredAt,
        });
      }
    });

    socket.on("message:read", async ({ withUserId }) => {
      if (!withUserId) {
        return;
      }

      const now = new Date().toISOString();
      const unread = getUnreadMessagesFromUser(withUserId, userId);

      if (unread.length === 0) {
        return;
      }

      const unreadIdsAsString = unread.map((item) => item.id);
      markMessagesRead(unreadIdsAsString, now);

      emitToUser(io, withUserId, "message:read", {
        byUserId: userId,
        messageIds: unreadIdsAsString,
        readAt: now,
      });
    });

    socket.on("disconnect", async () => {
      removeSocketForUser(userId, socket.id);
      const now = new Date().toISOString();
      updateUserLastSeen(userId, now);

      io.emit("presence:update", {
        userId,
        activeNow: false,
        lastSeenAt: now,
        onlineUsers: normalizeOnlineUsers(),
      });
    });
  });

  return io;
};

module.exports = {
  createSocketServer,
};
