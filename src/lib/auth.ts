
import { APIError, betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { ObjectId } from "mongodb";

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

        phone: {
          type: "string",
          required: false,
          input: true,
        },
      },
    },

    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },

    databaseHooks: {
      session: {
        create: {
          before: async (session) => {
            const database = getDatabase();
            const userIdFilter = ObjectId.isValid(session.userId)
              ? { _id: new ObjectId(session.userId) }
              : { id: session.userId };

            const user = await database
              .collection("user")
              .findOne(userIdFilter, { projection: { status: 1 } });

            if (!user || user.status !== "active") {
              throw new APIError("FORBIDDEN", {
                message: "Your account is suspended or inactive",
              });
            }
          },
        },
      },
    },
  });
};
