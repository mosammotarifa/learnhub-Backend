import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/role.middleware.js";
import {
  addToWishlist,
  getMyWishlist,
  removeFromWishlist,
} from "../controllers/wishlist.controller.js";

export const createWishlistRoutes = (
  auth: Parameters<typeof authenticate>[0],
) => {
  const router = Router();

  router.post(
    "/",
    authenticate(auth),
    authorize("student"),
    addToWishlist,
  );

  router.get(
    "/my",
    authenticate(auth),
    authorize("student"),
    getMyWishlist,
  );

  router.delete(
    "/:courseId",
    authenticate(auth),
    authorize("student"),
    removeFromWishlist,
  );

  return router;
};