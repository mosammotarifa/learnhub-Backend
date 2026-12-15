
import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware.js";
import { getAllOrders, getMyOrders } from "../controllers/order.controller.js";
import { authorize } from "../middlewares/role.middleware.js";



export const createOrderRoutes = (
  auth: Parameters<typeof authenticate>[0],
) => {
  const router = Router();

  // Student's own orders
  router.get(
    "/my",
    authenticate(auth),
    authorize("student"),
    getMyOrders,
  );

  // All orders (admin only)
  router.get(
    "/admin/all",
    authenticate(auth),
    authorize("admin"),
    getAllOrders,
  );

  return router;
};
