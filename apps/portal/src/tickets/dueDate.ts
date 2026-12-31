/** Returns true when due date (YYYY-MM-DD) is before today in local time. */
export function isOverdue(dueDate: string, today: Date = new Date()): boolean {
  const due = new Date(dueDate + "T23:59:59");
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return due < start;
}

export function formatDue(dueDate: string): string {
  const d = new Date(dueDate + "T12:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}