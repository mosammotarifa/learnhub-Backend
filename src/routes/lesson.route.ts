
import { Router } from "express";

import {
  createLesson,
  getSectionLessons,
  getLearningSectionLessons,
  getLearningLessonById,
  getEnrolledCourseLessons,
  updateLesson,
  deleteLesson,
  restoreLesson,
} from "../controllers/lessons.controller.js";

import { authenticate } from "../middlewares/auth.middleware.js";
import { requireApprovedTeacher } from "../middlewares/approved-teacher.middleware.js";
import { authorize } from "../middlewares/role.middleware.js";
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

  // Get teacher's section lessons (draft/rejected)
  router.get(
    "/section/:sectionId",
    authenticate(auth),
    requireApprovedTeacher,
    getSectionLessons,
  );

  // Get lessons for enrolled student / approved owner / admin
  router.get(
    "/learning/section/:sectionId",
    authenticate(auth),
    getLearningSectionLessons,
  );

  router.get(
    "/learning/:lessonId",
    authenticate(auth),
    getLearningLessonById,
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
// Student: Access lessons after enrollment
router.get(
  "/course/:courseId",
  authenticate(auth),
  authorize("student"),
  getEnrolledCourseLessons,
);
  return router;
};
