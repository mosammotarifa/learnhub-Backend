const express = require("express");
const {
  getAllCourses,
  createCourses,
  updateCourses,
  deletedCourses,
  getCourseById,
  getCourseStats,
} = require("../controllers/course.controller");
const {
  validateRequest,
  courseValidation,
  updateCourseValidation,
} = require("../middlewares/course.validation");
const { verifyToken } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/role.meddleware");
const router = express.Router();
router.get("/", getAllCourses);
router.get("/:id", getCourseById);
router.post(
  "/",
  verifyToken,
  authorizeRoles("admin", "instructor"),
  courseValidation,
  validateRequest,
  createCourses,
);
router.patch(
  "/:id",
  verifyToken,
  authorizeRoles("admin", "instructor"),
  updateCourseValidation,
  validateRequest,
  updateCourses,
);
router.delete(
  "/:id",
  verifyToken,
  authorizeRoles("admin", "instructor"),
  deletedCourses,
);
router.get(
  "/stats",
  verifyToken,
  authorizeRoles("admin"),
  getCourseStats,
);
module.exports = router;
