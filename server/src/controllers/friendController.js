const {
  addFriendship,
  areFriends,
  createFriendRequest,
  createNotification,
  deleteRequestsBetweenUsers,
  getPendingFriendRequestBetween,
  getPendingFriendRequestForRecipient,
  getUserById,
  listFriends: listFriendsInStore,
  listIncomingRequests,
  removeFriendship,
  searchApprovedUsers,
  updateFriendRequestStatus,
  userExists,
} = require("../store");

const searchUsers = async (req, res) => {
  const { q = "" } = req.query;

  const users = searchApprovedUsers(q, req.user.id);

  return res.json({ users });
};

const sendRequest = async (req, res) => {
  const { toUserId } = req.body;

  if (!toUserId) {
    return res.status(400).json({ message: "toUserId is required" });
  }

  if (toUserId === req.user.id) {
    return res.status(400).json({ message: "Cannot send request to yourself" });
  }

  const target = getUserById(toUserId);
  if (!target || target.accountStatus !== "approved") {
    return res.status(404).json({ message: "Target user not available" });
  }

  const alreadyFriends = areFriends(req.user.id, toUserId);
  if (alreadyFriends) {
    return res.status(409).json({ message: "Already friends" });
  }

  const existing = getPendingFriendRequestBetween(req.user.id, toUserId);

  if (existing) {
    return res.status(409).json({ message: "Friend request already pending" });
  }

  const request = createFriendRequest({ fromUserId: req.user.id, toUserId });

  createNotification({
    userId: toUserId,
    actorId: req.user.id,
    type: "friend_request",
    text: `${req.user.username} sent you a friend request`,
  });

  return res.status(201).json({ request });
};

const incomingRequests = async (req, res) => {
  const requests = listIncomingRequests(req.user.id);

  return res.json({ requests });
};

const respondRequest = async (req, res) => {
  const { requestId } = req.params;
  const { action } = req.body;

  if (!["accept", "reject"].includes(action)) {
    return res.status(400).json({ message: "Action must be accept or reject" });
  }

  const request = getPendingFriendRequestForRecipient(requestId, req.user.id);

  if (!request) {
    return res.status(404).json({ message: "Friend request not found" });
  }

  if (action === "accept") {
    addFriendship(request.from.id, req.user.id);

    createNotification({
      userId: request.from.id,
      actorId: req.user.id,
      type: "friend_accepted",
      text: `${req.user.username} accepted your friend request`,
    });
  }

  const updatedRequest = updateFriendRequestStatus(requestId, action === "accept" ? "accepted" : "rejected");

  return res.json({ message: `Request ${action}ed`, request: updatedRequest });
};

const listFriends = async (req, res) => {
  const friends = listFriendsInStore(req.user.id);
  return res.json({ friends });
};

const removeFriend = async (req, res) => {
  const { friendId } = req.params;

  if (!friendId) {
    return res.status(400).json({ message: "friendId is required" });
  }

  const friendExists = userExists(friendId);
  if (!friendExists) {
    return res.status(404).json({ message: "Friend not found" });
  }

  const isFriend = areFriends(req.user.id, friendId);
  if (!isFriend) {
    return res.status(400).json({ message: "This user is not in your friends list" });
  }

  removeFriendship(req.user.id, friendId);
  deleteRequestsBetweenUsers(req.user.id, friendId);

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
