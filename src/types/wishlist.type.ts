import type { ObjectId } from "mongodb";

export interface Wishlist {
  _id: ObjectId;
  studentId: string;
  courseId: ObjectId;
  createdAt: Date;
}

export interface AddToWishlistBody {
  courseId: string;
}