const express = require("express");
const { verifyToken } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/role.meddleware");
const {
  createReview,
  deleteReview,
  updateReview,
  getCourseReviews,
  getReviewStats,
  getCourseRatingSummary,
} = require("../controllers/review.controller");
const {
  validateReview,
  checkReviewValidation,
} = require("../middlewares/review.validation");
const router = express.Router();
router.post(
  "/",
  verifyToken,
  authorizeRoles("student"),
  validateReview,
  checkReviewValidation,
  createReview,
);
router.get("/course/:courseId", getCourseReviews);
router.patch(
  "/:id",
  verifyToken,
  authorizeRoles("student"),
  validateReview,
  checkReviewValidation,
  updateReview,
);
router.get("/stats", verifyToken, authorizeRoles("admin"), getReviewStats);
router.get("/course/:courseId/summary", getCourseRatingSummary);
router.delete("/:id", verifyToken, authorizeRoles("student"), deleteReview);
module.exports = router;
