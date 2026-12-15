
import { Router } from "express";

import {
  createLesson,
  getSectionLessons,
  updateLesson,
  deleteLesson,
  restoreLesson,
} from "../controllers/lessons.controller.js";

import { authenticate } from "../middlewares/auth.middleware.js";
import { requireApprovedTeacher } from "../middlewares/approved-teacher.middleware.js";

export const createLessonRoutes = (
  auth: Parameters<typeof authenticate>[0],
) => {
  const router = Router();

  // Create lesson
  router.post(
    "/section/:sectionId",
    authenticate(auth),
    requireApprovedTeacher,
    createLesson,
  );

  // Get teacher's section lessons
  router.get(
    "/section/:sectionId",
    authenticate(auth),
    requireApprovedTeacher,
    getSectionLessons,
  );

  // Update lesson
  router.patch(
    "/:lessonId",
    authenticate(auth),
    requireApprovedTeacher,
    updateLesson,
  );

  // Soft delete lesson
  router.delete(
    "/:lessonId",
    authenticate(auth),
    requireApprovedTeacher,
    deleteLesson,
  );

  // Restore lesson
  router.patch(
    "/:lessonId/restore",
    authenticate(auth),
    requireApprovedTeacher,
    restoreLesson,
  );

  return router;
};
