const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const {
  createUser,
  getUserByEmail,
  getUserByEmailOrUsername,
  updateUserProfilePicture,
} = require("../store");

const signToken = (userId) => jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "7d" });

const defaultAvatar = (username) => {
  const seed = encodeURIComponent(username || "user");
  return `https://api.dicebear.com/9.x/initials/svg?seed=${seed}`;
};

const register = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ message: "Username, email, and password are required" });
    }

    const existing = getUserByEmailOrUsername(email.toLowerCase(), username);
    if (existing) {
      return res.status(409).json({ message: "Email or username already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = createUser({
      username,
      email: email.toLowerCase(),
      passwordHash,
      accountStatus: "pending",
      profilePicture: defaultAvatar(username),
    });

    return res.status(201).json({
      message: "Registration successful. Wait for admin approval.",
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        profilePicture: user.profilePicture,
        accountStatus: user.accountStatus,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to register user" });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = getUserByEmail(email.toLowerCase(), { includePasswordHash: true, includeFriends: true });
    if (!user) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    if (user.accountStatus === "pending") {
      return res.status(403).json({ message: "Account pending admin approval" });
    }

    if (user.accountStatus === "rejected") {
      return res.status(403).json({ message: "Account rejected by admin" });
    }

    if (user.accountStatus === "banned") {
      return res.status(403).json({ message: "Account banned" });
    }

    const token = signToken(user.id);

    return res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        profilePicture: user.profilePicture,
        role: user.role,
        accountStatus: user.accountStatus,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to login" });
  }
};

const me = async (req, res) => {
  return res.json({ user: req.user });
};

const updateProfilePicture = async (req, res) => {
  const { profilePicture } = req.body;

  if (!profilePicture || typeof profilePicture !== "string") {
    return res.status(400).json({ message: "profilePicture is required" });
  }

  const user = updateUserProfilePicture(req.user.id, profilePicture.trim());

  return res.json({ user });
};

module.exports = {
  register,
  login,
  me,
  updateProfilePicture,
};
