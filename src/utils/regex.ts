/**
 * Escapes special regular-expression characters in user search input
 * so MongoDB $regex queries treat it as a literal substring.
 */
export const escapeRegex = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};
