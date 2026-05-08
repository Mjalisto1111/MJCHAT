const express = require("express");
const {
	listNotifications,
	markAsRead,
	markAllAsRead,
} = require("../controllers/notificationController");
const { authRequired } = require("../middleware/auth");

const router = express.Router();

router.use(authRequired);
router.get("/", listNotifications);
router.post("/:notificationId/read", markAsRead);
router.post("/read-all", markAllAsRead);

module.exports = router;
