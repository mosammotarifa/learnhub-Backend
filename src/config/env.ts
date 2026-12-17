import "dotenv/config";
import process from "node:process";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),

  PORT: z.coerce.number().int().positive().default(5000),

  FRONTEND_URL: z.url(),
  ALLOWED_ORIGINS: z.string().optional(),

  MONGODB_URI: z.string().min(1),

  DB_NAME: z.string().min(1),
  STRIPE_SECRET_KEY: z.string().min(1),
  STRIPE_WEBHOOK_SECRET: z.string().min(1),
  STRIPE_SUCCESS_URL: z.url(),
  STRIPE_CANCEL_URL: z.url(),
  STRIPE_CURRENCY: z.string().default("usd"),
  
  BETTER_AUTH_URL: z.url(),

  BETTER_AUTH_SECRET: z.string().min(32),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("Invalid environment variables:");
  console.error(z.treeifyError(parsedEnv.error));
  process.exit(1);
}

export const env = parsedEnv.data;

export const allowedOrigins: string[] = [
  ...new Set([
    env.FRONTEND_URL.replace(/\/+$/, ""),
    ...(env.ALLOWED_ORIGINS
      ? env.ALLOWED_ORIGINS.split(",")
          .map((origin) => origin.trim().replace(/\/+$/, ""))
          .filter(Boolean)
      : []),
  ]),
];
