import type { Db, ObjectId } from "mongodb";
import type { Section } from "../types/section.type.js";
import type { Lesson } from "../types/lesson.type.js";

/**
 * Counts active (non-deleted) lessons belonging to active (non-deleted) sections of a course.
 */
export const countActiveCourseLessons = async (
  database: Db,
  courseId: ObjectId,
): Promise<number> => {
  const activeSections = await database
    .collection<Section>("sections")
    .find({ courseId, isDeleted: false })
    .project<{ _id: ObjectId }>({ _id: 1 })
    .toArray();

  if (activeSections.length === 0) {
    return 0;
  }

  const activeSectionIds = activeSections.map((section) => section._id);

  return database.collection<Lesson>("lessons").countDocuments({
    courseId,
    sectionId: { $in: activeSectionIds },
    isDeleted: false,
  });
};
