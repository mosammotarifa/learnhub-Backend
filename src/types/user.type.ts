
export type UserRole = "student" | "teacher" | "admin";

export type UserStatus = "active" | "suspended";

export type TeacherApprovalStatus =
  | "not_applied"
  | "pending"
  | "approved"
  | "rejected";

export interface UpdateUserBody {
  name?: string;
  image?: string | null;
  phone?: string | null;
}
