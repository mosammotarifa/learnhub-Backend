
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";

import { env } from "../config/env.js";
import { getDatabase } from "../config/db.js";

export const createAuth = () => {
  return betterAuth({
    database: mongodbAdapter(getDatabase()),

    baseURL: env.BETTER_AUTH_URL,

    secret: env.BETTER_AUTH_SECRET,

    trustedOrigins: [env.FRONTEND_URL],

    emailAndPassword: {
      enabled: true,
    },

    user: {
      additionalFields: {
        role: {
          type: "string",
          required: false,
          defaultValue: "student",
          input: false,
        },

        status: {
          type: "string",
          required: false,
          defaultValue: "active",
          input: false,
        },

        teacherApprovalStatus: {
          type: "string",
          required: false,
          defaultValue: "not_applied",
          input: false,
        },
      },
    },

    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },
  });
};
