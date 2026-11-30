const express = require("express");
const router = express.Router();
const { verifyToken } = require("../middlewares/auth.middleware");
const {
  getProgress,
  markLessonCompleted,
} = require("../controllers/progress.controller");
router.get("/:courseId", verifyToken, getProgress);

router.post("/:courseId/complete", verifyToken, markLessonCompleted);
module.exports = router;
