import { ObjectId } from "mongodb";
import { AppError } from "./app-error.js";

/**
 * Validates that a value is a 24-character hex string and converts it to an ObjectId.
 */
export const parseObjectId = (value: unknown, label = "ID"): ObjectId => {
  if (typeof value !== "string" || !ObjectId.isValid(value)) {
    throw new AppError(`Invalid ${label}`, 400);
  }

  return new ObjectId(value);
};
