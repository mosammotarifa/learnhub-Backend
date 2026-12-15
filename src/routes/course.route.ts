
import { Router } from "express";
import { createAuth } from "../lib/auth.js";
import { createCourseController } from "../controllers/course.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { requireApprovedTeacher } from "../middlewares/approved-teacher.middleware.js";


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
  return router;
};
