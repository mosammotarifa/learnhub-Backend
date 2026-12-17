import { z } from "zod";

/**
 * Converts empty or whitespace-only query values to undefined
 * so optional fields and defaults work cleanly with URL query strings.
 */
export const emptyToUndefined = (value: unknown): unknown => {
  if (typeof value === "string" && value.trim() === "") {
    return undefined;
  }

  return value;
};

/**
 * Converts empty query values or "all" filter tokens to undefined.
 */
export const emptyOrAllToUndefined = (value: unknown): unknown => {
  if (typeof value === "string") {
    const trimmed = value.trim().toLowerCase();
    if (trimmed === "" || trimmed === "all") {
      return undefined;
    }
  }

  return value;
};

export const paginationQueryFields = {
  page: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).default(1),
  ),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(100).default(10),
  ),
};

export const paginationQuerySchema = z.object(paginationQueryFields);

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

/**
 * Builds standardized pagination metadata for list responses.
 */
export const buildPaginationMeta = (
  total: number,
  page: number,
  limit: number,
): PaginationMeta => {
  const totalPages = Math.ceil(total / limit);

  return {
    total,
    page,
    limit,
    totalPages,
    hasNextPage: page * limit < total,
    hasPreviousPage: page > 1,
  };
};
