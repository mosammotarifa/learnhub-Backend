import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/role.middleware.js";
import {
  createReview,
  getCourseReviews,
  updateReview,
  deleteReview,
} from "../controllers/review.controller.js";

export const createReviewRoutes = (
  auth: Parameters<typeof authenticate>[0],
) => {
  const router = Router();

  // Public: Get course reviews
  router.get("/course/:courseId", getCourseReviews);

  // Student: Create a review
  router.post(
    "/course/:courseId",
    authenticate(auth),
    authorize("student"),
    createReview,
  );

  // Student: Update own review
  router.patch(
    "/:reviewId",
    authenticate(auth),
    authorize("student"),
    updateReview,
  );

  // Student: Delete own review
  router.delete(
    "/:reviewId",
    authenticate(auth),
    authorize("student"),
    deleteReview,
  );

  return router;
};