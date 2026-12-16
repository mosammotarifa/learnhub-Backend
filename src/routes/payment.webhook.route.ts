
import { Router } from "express";
import express from "express";
import { stripeWebhook } from "../config/payment.webhook.js";


const router = Router();

// Stripe requires the original raw request body.
router.post(
  "/stripe/webhook",
  express.raw({ type: "application/json" }),
  stripeWebhook,
);

export default router;
