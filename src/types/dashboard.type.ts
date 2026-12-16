export interface StudentDashboard {
  totalEnrollments: number;
  totalCompletedCourses: number;
  totalWishlistItems: number;
  totalReviews: number;
}

export interface TeacherDashboard {
  totalCourses: number;
  publishedCourses: number;
  pendingCourses: number;
  rejectedCourses: number;
  totalStudents: number;
}

export interface AdminDashboard {
  totalUsers: number;
  totalStudents: number;
  totalTeachers: number;
  totalCourses: number;
  publishedCourses: number;
  pendingTeacherApplications: number;
  pendingCourses: number;
  totalOrders: number;
  totalRevenue: number;
}