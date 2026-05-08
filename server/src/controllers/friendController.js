const FriendRequest = require("../models/FriendRequest");
const Notification = require("../models/Notification");
const User = require("../models/User");

const searchUsers = async (req, res) => {
  const { q = "" } = req.query;

  const users = await User.find({
    accountStatus: "approved",
    _id: { $ne: req.user._id },
    $or: [
      { username: { $regex: q, $options: "i" } },
      { email: { $regex: q, $options: "i" } },
    ],
  })
    .select("username email lastSeenAt profilePicture")
    .limit(20);

  return res.json({ users });
};

const sendRequest = async (req, res) => {
  const { toUserId } = req.body;

  if (!toUserId) {
    return res.status(400).json({ message: "toUserId is required" });
  }

  if (toUserId === req.user._id.toString()) {
    return res.status(400).json({ message: "Cannot send request to yourself" });
  }

  const target = await User.findById(toUserId);
  if (!target || target.accountStatus !== "approved") {
    return res.status(404).json({ message: "Target user not available" });
  }

  const alreadyFriends = req.user.friends.some((id) => id.toString() === toUserId);
  if (alreadyFriends) {
    return res.status(409).json({ message: "Already friends" });
  }

  const existing = await FriendRequest.findOne({
    $or: [
      { from: req.user._id, to: toUserId },
      { from: toUserId, to: req.user._id },
    ],
    status: "pending",
  });

  if (existing) {
    return res.status(409).json({ message: "Friend request already pending" });
  }

  const request = await FriendRequest.create({ from: req.user._id, to: toUserId });

  await Notification.create({
    user: toUserId,
    actor: req.user._id,
    type: "friend_request",
    text: `${req.user.username} sent you a friend request`,
  });

  return res.status(201).json({ request });
};

const incomingRequests = async (req, res) => {
  const requests = await FriendRequest.find({ to: req.user._id, status: "pending" })
    .populate("from", "username email profilePicture")
    .sort({ createdAt: -1 });

  return res.json({ requests });
};

const respondRequest = async (req, res) => {
  const { requestId } = req.params;
  const { action } = req.body;

  if (!["accept", "reject"].includes(action)) {
    return res.status(400).json({ message: "Action must be accept or reject" });
  }

  const request = await FriendRequest.findOne({
    _id: requestId,
    to: req.user._id,
    status: "pending",
  });

  if (!request) {
    return res.status(404).json({ message: "Friend request not found" });
  }

  if (action === "accept") {
    request.status = "accepted";

    await User.updateOne({ _id: request.from }, { $addToSet: { friends: request.to } });
    await User.updateOne({ _id: request.to }, { $addToSet: { friends: request.from } });

    await Notification.create({
      user: request.from,
      actor: request.to,
      type: "friend_accepted",
      text: `${req.user.username} accepted your friend request`,
    });
  }

  if (action === "reject") {
    request.status = "rejected";
  }

  await request.save();

  return res.json({ message: `Request ${action}ed`, request });
};

const listFriends = async (req, res) => {
  const user = await User.findById(req.user._id).populate(
    "friends",
    "username email lastSeenAt profilePicture"
  );
  return res.json({ friends: user.friends });
};

const removeFriend = async (req, res) => {
  const { friendId } = req.params;

  if (!friendId) {
    return res.status(400).json({ message: "friendId is required" });
  }

  const friendExists = await User.exists({ _id: friendId });
  if (!friendExists) {
    return res.status(404).json({ message: "Friend not found" });
  }

  const isFriend = req.user.friends.some((id) => id.toString() === friendId);
  if (!isFriend) {
    return res.status(400).json({ message: "This user is not in your friends list" });
  }

  await Promise.all([
    User.updateOne({ _id: req.user._id }, { $pull: { friends: friendId } }),
    User.updateOne({ _id: friendId }, { $pull: { friends: req.user._id } }),
    FriendRequest.deleteMany({
      $or: [
        { from: req.user._id, to: friendId },
        { from: friendId, to: req.user._id },
      ],
    }),
  ]);

  return res.json({ message: "Friend removed successfully" });
};

module.exports = {
  searchUsers,
  sendRequest,
  incomingRequests,
  respondRequest,
  listFriends,
  removeFriend,
};
