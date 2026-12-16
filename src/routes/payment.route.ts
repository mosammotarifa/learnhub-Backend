import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/role.middleware.js";

import {
  createCheckoutSession,
  getMyPayments,
  getAllPayments,
} from "../controllers/payment.controller.js";

export const createPaymentRoutes = (
  auth: Parameters<typeof authenticate>[0],
) => {
  const router = Router();

  // Student: Create Stripe Checkout Session
  router.post(
    "/checkout",
    authenticate(auth),
    authorize("student"),
    createCheckoutSession,
  );

  // Student: Get my payment history
  router.get(
    "/my",
    authenticate(auth),
    authorize("student"),
    getMyPayments,
  );

  // Admin: Get all payments
  router.get(
    "/admin/all",
    authenticate(auth),
    authorize("admin"),
    getAllPayments,
  );

  return router;
};