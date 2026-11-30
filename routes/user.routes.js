const express = require("express");
const {
  registerUser,
  loginUser,
  getUserProfile,
  updateUserProfile,
} = require("../controllers/user.controller");
const { verifyToken } = require("../middlewares/auth.middleware");
const {
  updateProfileValidation,
  validateRequest,
} = require("../middlewares/user.validation");
const router = express.Router();
router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/profile", verifyToken, getUserProfile);
router.patch(
  "/profile",
  verifyToken,
  updateProfileValidation,
  validateRequest,
  updateUserProfile,
);
module.exports = router;
