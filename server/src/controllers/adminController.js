const { deleteUser, getUserById, listUsers, updateUserStatus } = require("../store");

const listUsersHandler = async (_req, res) => {
  const users = listUsers();
  return res.json({ users });
};

const updateStatus = async (req, res) => {
  const { userId } = req.params;
  const { status } = req.body;

  if (!["approved", "rejected", "banned"].includes(status)) {
    return res.status(400).json({ message: "Invalid status" });
  }

  const user = getUserById(userId);
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  const updatedUser = updateUserStatus(userId, status);

  return res.json({ message: `User status updated to ${status}`, user: updatedUser });
};

const deleteUserHandler = async (req, res) => {
  const { userId } = req.params;

  if (userId === req.user.id) {
    return res.status(400).json({ message: "You cannot delete your own account" });
  }

  const user = getUserById(userId);
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  deleteUser(userId);

  return res.json({ message: "User deleted successfully" });
};

module.exports = {
  listUsers: listUsersHandler,
  updateStatus,
  deleteUser: deleteUserHandler,
};
