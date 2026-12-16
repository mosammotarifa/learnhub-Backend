import { z } from "zod";
import { paginationQueryFields } from "../utils/pagination.js";

export const updateUserStatusSchema = z
  .object({
    status: z.enum(["active", "suspended"]),
  })
  .strict();

// export const updateUserRoleSchema = z
//   .object({
//     role: z.enum(["student", "teacher"]),
//   })
//   .strict();

export const adminUserQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    role: z.enum(["student", "teacher", "admin"]).optional(),
    status: z.enum(["active", "suspended"]).optional(),
    ...paginationQueryFields,
  })
  .strict();