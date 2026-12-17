import { z } from "zod";
import {
  emptyOrAllToUndefined,
  emptyToUndefined,
  paginationQueryFields,
} from "../utils/pagination.js";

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

export const adminUserQuerySchema = z.object({
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  role: z.preprocess(
    emptyOrAllToUndefined,
    z.enum(["student", "teacher", "admin"]).optional(),
  ),
  status: z.preprocess(
    emptyOrAllToUndefined,
    z.enum(["active", "suspended"]).optional(),
  ),
  ...paginationQueryFields,
});