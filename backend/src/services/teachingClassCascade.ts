import { supabaseAdmin as supabase } from './supabase';

/**
 * Attendance keeps enrollment_id ON DELETE RESTRICT so soft-remove can preserve
 * history. Class/program hard delete must clear those rows before enrollments cascade.
 */
export async function clearTeachingAttendanceForClasses(
  churchId: string,
  classIds: string[]
): Promise<{ error: { message: string } | null }> {
  if (classIds.length === 0) {
    return { error: null };
  }

  const { data: lessons, error: lessonsError } = await supabase
    .from('teaching_lessons')
    .select('id')
    .eq('church_id', churchId)
    .in('class_id', classIds);

  if (lessonsError) {
    return { error: lessonsError };
  }

  const lessonIds = (lessons || []).map((lesson) => lesson.id);
  if (lessonIds.length === 0) {
    return { error: null };
  }

  const { error: attendanceError } = await supabase
    .from('teaching_lesson_attendance')
    .delete()
    .eq('church_id', churchId)
    .in('lesson_id', lessonIds);

  return { error: attendanceError };
}
