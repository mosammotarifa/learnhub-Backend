
import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/role.middleware.js";
import { createCheckoutSession } from "../controllers/payment.controller.js";



export const createPaymentRoutes = (
  auth: Parameters<typeof authenticate>[0],
) => {
  const router = Router();

  // Create Stripe Checkout Session
  router.post(
    "/checkout",
    authenticate(auth),
    authorize("student"),
    createCheckoutSession,
  );

  return router;
};
