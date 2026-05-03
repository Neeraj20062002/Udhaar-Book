export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
    minimumFractionDigits: 0
  }).format(amount);
}

export function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

export type ReminderStatus = "due_soon" | "due_today" | "overdue";

export function getReminderStatus(dueDate: string): ReminderStatus {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);
  const diff = Math.round((due.getTime() - today.getTime()) / 86400000);
  if (diff < 0) return "overdue";
  if (diff === 0) return "due_today";
  return "due_soon";
}

export function whatsappReminderUrl(
  mobile: string,
  name: string,
  amount: number,
  dueDate: string,
  status: ReminderStatus,
  note?: string | null
): string {
  const digits = mobile.replace(/\D/g, "");
  const phone = digits.length === 10 ? `91${digits}` : digits;
  const dateStr = new Date(dueDate).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });
  const amt = `\u20B9${Math.abs(Math.round(amount)).toLocaleString("en-IN")}`;

  let msg: string;
  if (status === "overdue") {
    msg = `Hi ${name}, ${amt} is overdue since ${dateStr}. Please clear it immediately.`;
  } else if (status === "due_today") {
    msg = `Hi ${name}, ${amt} is due today. Please clear it today.`;
  } else {
    msg = `Hi ${name}, ${amt} is due on ${dateStr}. Please keep it ready.`;
  }
  if (note) msg += ` (Note: ${note})`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
}
