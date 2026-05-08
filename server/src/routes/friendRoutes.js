const express = require("express");
const {
  searchUsers,
  sendRequest,
  incomingRequests,
  respondRequest,
  listFriends,
  removeFriend,
} = require("../controllers/friendController");
const { authRequired } = require("../middleware/auth");

const router = express.Router();

router.use(authRequired);
router.get("/search", searchUsers);
router.post("/requests", sendRequest);
router.get("/requests/incoming", incomingRequests);
router.post("/requests/:requestId/respond", respondRequest);
router.get("/list", listFriends);
router.delete("/:friendId", removeFriend);

module.exports = router;
