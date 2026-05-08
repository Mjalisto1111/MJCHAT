const http = require("http");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const dotenv = require("dotenv");

const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const friendRoutes = require("./routes/friendRoutes");
const chatRoutes = require("./routes/chatRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const { createSocketServer } = require("./socket");
const User = require("./models/User");
const bcrypt = require("bcryptjs");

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

  const existing = await User.findOne({ email: process.env.ADMIN_EMAIL });
  if (existing) {
    return;
  }

  const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);
  await User.create({
    username: process.env.ADMIN_USERNAME || "admin",
    email: process.env.ADMIN_EMAIL,
    passwordHash,
    role: "admin",
    accountStatus: "approved",
  });
};

const start = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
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
