
import { Router } from "express";
import { createAuth } from "../lib/auth.js";
import { createCourseController } from "../controllers/course.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { requireApprovedTeacher } from "../middlewares/approved-teacher.middleware.js";
import { authorize } from "../middlewares/role.middleware.js";


type AuthInstance = ReturnType<typeof createAuth>;

export const createCourseRoutes = (auth: AuthInstance): Router => {
  const router = Router();
  const controller = createCourseController();

  router.post(
    "/",
    authenticate(auth),
    requireApprovedTeacher,
    controller.createCourse,
  );
router.patch(
  "/:courseId",
  authenticate(auth),
  requireApprovedTeacher,
  controller.updateCourse,
);
router.patch(
  "/:courseId/submit",
  authenticate(auth),
  requireApprovedTeacher,
  controller.submitCourse,
);
router.patch(
  "/:courseId/review",
  authenticate(auth),
  authorize("admin"),
  controller.reviewCourse,
);
router.patch(
  "/:courseId/publish",
  authenticate(auth),
  requireApprovedTeacher,
  controller.publishCourse,
);
router.patch(
  "/:courseId/archive",
  authenticate(auth),
  requireApprovedTeacher,
  controller.archiveCourse,
);
router.delete(
  "/:courseId",
  authenticate(auth),
  requireApprovedTeacher,
  controller.deleteCourse,
);
router.patch(
  "/:courseId/restore",
  authenticate(auth),
  requireApprovedTeacher,
  controller.restoreCourse,
);
router.get(
  "/my",
  authenticate(auth),
  requireApprovedTeacher,
  controller.getMyCourses,
);
router.get("/", controller.getPublishedCourses);
router.get("/:slug", controller.getCourseBySlug);
router.get(
  "/admin/pending",
  authenticate(auth),
  authorize("admin"),
  controller.getPendingCourses,
);
router.get(
  "/admin/all",
  authenticate(auth),
  authorize("admin"),
  controller.getAllCourses,
);
  return router;
};
