import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/role.middleware.js";
import { getCourseProgress, updateLessonProgress } from "../controllers/lesson-progress.controller.js";

export const createLessonProgressRoutes = (
  auth: Parameters<typeof authenticate>[0],
) => {
  const router = Router();

  // Student: Update lesson progress
  router.patch(
    "/:lessonId",
    authenticate(auth),
    authorize("student"),
    updateLessonProgress,
  );
router.get(
  "/course/:courseId",
  authenticate(auth),
  authorize("student"),
  getCourseProgress,
);
  return router;
};