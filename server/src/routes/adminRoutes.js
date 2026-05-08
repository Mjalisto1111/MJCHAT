const express = require("express");
const { listUsers, updateStatus, deleteUser } = require("../controllers/adminController");
const { authRequired, adminRequired } = require("../middleware/auth");

const router = express.Router();

router.use(authRequired, adminRequired);
router.get("/users", listUsers);
router.patch("/users/:userId/status", updateStatus);
router.delete("/users/:userId", deleteUser);

module.exports = router;
