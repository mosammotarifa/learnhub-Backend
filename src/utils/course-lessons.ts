import type { Db, ObjectId } from "mongodb";
import type { Section } from "../types/section.type.js";
import type { Lesson } from "../types/lesson.type.js";

/**
 * Returns IDs of active (non-deleted) lessons belonging to active (non-deleted) sections of a course.
 */
export const getActiveCourseLessonIds = async (
  database: Db,
  courseId: ObjectId,
): Promise<ObjectId[]> => {
  const activeSections = await database
    .collection<Section>("sections")
    .find({ courseId, isDeleted: false })
    .project<{ _id: ObjectId }>({ _id: 1 })
    .toArray();

  if (activeSections.length === 0) {
    return [];
  }

  const activeSectionIds = activeSections.map((section) => section._id);

  const activeLessons = await database
    .collection<Lesson>("lessons")
    .find({
      courseId,
      sectionId: { $in: activeSectionIds },
      isDeleted: false,
    })
    .project<{ _id: ObjectId }>({ _id: 1 })
    .toArray();

  return activeLessons.map((lesson) => lesson._id);
};
