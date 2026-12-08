import { prisma } from "../../lib/prisma.js";
import { notificationDispatch } from "../communication/notification-dispatch.service.js";
import { notificationRecipients } from "../communication/notification-recipients.service.js";
import { NOTIFICATION_EVENTS } from "../communication/event-catalog.js";
import { formatDateOnly, libraryCalendarDate, toDateOnly } from "./library-dates.js";

export async function notifyOverdueLibraryBooks(tenantId) {
  if (!tenantId) return { fired: 0 };

  const today = libraryCalendarDate();
  const issues = await prisma.libraryIssue.findMany({
    where: {
      tenantId,
      status: "issued",
      dueAt: { lt: toDateOnly(today) },
    },
    include: {
      copy: { include: { title: { select: { title: true } } } },
      teacher: { select: { id: true, userId: true } },
    },
    take: 500,
  });

  let fired = 0;
  for (const issue of issues) {
    const bookTitle = issue.copy?.title?.title || "Library book";
    const dueLabel = issue.dueAt ? ` (due ${formatDateOnly(issue.dueAt)})` : "";
    const payload = {
      bookTitle,
      borrowerName: issue.borrowerName,
      dueLabel,
      studentName: issue.borrowerName,
    };

    let userIds = [];
    if (issue.borrowerStudentId) {
      userIds = await notificationRecipients.parentsForStudent(issue.borrowerStudentId, tenantId);
    } else if (issue.borrowerTeacherId) {
      if (issue.teacher?.userId) userIds = [issue.teacher.userId];
    }
    if (!userIds.length) continue;

    await notificationDispatch.notify({
      module: "library",
      event: NOTIFICATION_EVENTS.LIBRARY_BOOK_OVERDUE,
      tenantId,
      userIds,
      entityType: "library_issue",
      entityId: issue.id,
      payload,
    });
    fired += 1;
  }

  return { fired };
}
