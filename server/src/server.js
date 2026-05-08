const http = require("http");
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");

// Initialize database FIRST before importing anything that uses store
const { initializeDatabase } = require("./db");
initializeDatabase();

const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const friendRoutes = require("./routes/friendRoutes");
const chatRoutes = require("./routes/chatRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const { createSocketServer } = require("./socket");
const bcrypt = require("bcryptjs");
const { createUser, getUserByEmail } = require("./store");

dotenv.config();

const app = express();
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

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("CORS origin denied"));
    },
    credentials: true,
  })
);
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/friends", friendRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/notifications", notificationRoutes);

const server = http.createServer(app);
createSocketServer(server);

const ensureAdmin = async () => {
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
    return;
  }

  const existing = getUserByEmail(process.env.ADMIN_EMAIL.toLowerCase());
  if (existing) {
    return;
  }

  const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);
  createUser({
    username: process.env.ADMIN_USERNAME || "admin",
    email: process.env.ADMIN_EMAIL.toLowerCase(),
    passwordHash,
    role: "admin",
    accountStatus: "approved",
  });
};

const start = async () => {
  try {
    await ensureAdmin();

    const port = process.env.PORT || 5000;
    server.listen(port, () => {
      console.log(`Server listening on port ${port}`);
    });
  } catch (error) {
    console.error("Server startup failed", error);
    process.exit(1);
  }
};

start();
