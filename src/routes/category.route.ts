import { Router } from "express";
import { createAuth } from "../lib/auth.js";
import { createCategoryController } from "../controllers/category.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/role.middleware.js";

;

type AuthInstance = ReturnType<typeof createAuth>;

export const createCategoryRoutes = (auth: AuthInstance): Router => {
  const router = Router();
  const controller = createCategoryController();

  // Public: Get categories
  router.get("/", controller.getCategories);

  // Admin only
  router.post(
    "/",
    authenticate(auth),
    authorize("admin"),
    controller.createCategory,
  );

  router.patch(
    "/:categoryId",
    authenticate(auth),
    authorize("admin"),
    controller.updateCategory,
  );

  router.patch(
    "/:categoryId/status",
    authenticate(auth),
    authorize("admin"),
    controller.updateCategoryStatus,
  );

  router.patch(
    "/:categoryId/restore",
    authenticate(auth),
    authorize("admin"),
    controller.restoreCategory,
  );

  router.delete(
    "/:categoryId",
    authenticate(auth),
    authorize("admin"),
    controller.deleteCategory,
  );

  return router;
};