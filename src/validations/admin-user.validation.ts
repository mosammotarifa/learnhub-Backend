import { z } from "zod";

export const updateUserStatusSchema = z
  .object({
    status: z.enum(["active", "suspended"]),
  })
  .strict();

export const updateUserRoleSchema = z
  .object({
    role: z.enum(["student", "teacher"]),
  })
  .strict();

export const adminUserQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    role: z.enum(["student", "teacher", "admin"]).optional(),
    status: z.enum(["active", "suspended"]).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();