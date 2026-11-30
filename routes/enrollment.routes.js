const express = require("express");
const {
  enrollCourse,
  getMyEnrollments,
  getEnrollmentById,
  getAllEnrollments,
  cancelEnrollment,
  getEnrollmentStats,
  getPopularCourses,
} = require("../controllers/enrollment.controller");
const { verifyToken } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/role.meddleware");
const { getInstructorStats } = require("../controllers/course.controller");
const router = express.Router();
router.post("/", verifyToken, authorizeRoles("student"), enrollCourse);
router.get("/", verifyToken, authorizeRoles("student"), getMyEnrollments);
router.get("/all", verifyToken, authorizeRoles("admin"), getAllEnrollments);
router.patch(
  "/:id/cancel",
  verifyToken,
  authorizeRoles("student", "admin"),
  cancelEnrollment,
);
router.get("/stats", verifyToken, authorizeRoles("admin"), getEnrollmentStats);
router.get(
  "/popular-courses",
  verifyToken,
  authorizeRoles("admin"),
  getPopularCourses,
);
router.get(
  "/instructor-stats",
  verifyToken,
  authorizeRoles("admin"),
  getInstructorStats,
);
router.get(
  "/:id",
  verifyToken,
  authorizeRoles("student", "admin"),
  getEnrollmentById,
);
module.exports = router;
