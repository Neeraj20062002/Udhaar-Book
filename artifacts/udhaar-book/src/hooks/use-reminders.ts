import { useEffect, useRef, useState } from "react";
import { formatCurrency } from "@/lib/format";

export interface ReminderItem {
  personId: number;
  personName: string;
  mobile: string | null;
  transactionId: number;
  amount: number;
  type: string;
  dueDate: string;
  note: string | null;
  diffDays: number;
  daysPast?: number;
  daysLeft?: number;
}

export interface Reminders {
  overdue: ReminderItem[];
  dueSoon: ReminderItem[];
}

const STORAGE_KEY = "udhaarbook_notified_";

function getTodayKey() {
  return new Date().toISOString().split("T")[0];
}

function wasNotifiedToday(txId: number): boolean {
  return localStorage.getItem(STORAGE_KEY + txId) === getTodayKey();
}

function markNotifiedToday(txId: number) {
  localStorage.setItem(STORAGE_KEY + txId, getTodayKey());
}

function fmtAmt(amount: number) {
  return `\u20B9${Math.abs(Math.round(amount)).toLocaleString("en-IN")}`;
}

export function useReminders() {
  const [reminders, setReminders] = useState<Reminders>({ overdue: [], dueSoon: [] });
  const [permissionState, setPermissionState] = useState<NotificationPermission>("default");
  const fetched = useRef(false);

  useEffect(() => {
    if ("Notification" in window) {
      setPermissionState(Notification.permission);
    }
  }, []);

  async function requestPermission() {
    if (!("Notification" in window)) return;
    const result = await Notification.requestPermission();
    setPermissionState(result);
    if (result === "granted") {
      fireNotifications(reminders);
    }
  }

  function fireNotifications(data: Reminders) {
    if (!("Notification" in window) || Notification.permission !== "granted") return;

    for (const item of data.overdue) {
      if (wasNotifiedToday(item.transactionId)) continue;
      const direction = item.type === "given" ? "to get back" : "to pay";
      new Notification(`Overdue: ${item.personName}`, {
        body: `${fmtAmt(item.amount)} ${direction} — overdue by ${item.daysPast} day${(item.daysPast ?? 0) > 1 ? "s" : ""}${item.note ? `. Note: ${item.note}` : ""}`,
        icon: "/favicon.ico",
        tag: `overdue-${item.transactionId}`,
      });
      markNotifiedToday(item.transactionId);
    }

    for (const item of data.dueSoon) {
      if (wasNotifiedToday(item.transactionId)) continue;
      const direction = item.type === "given" ? "to get back" : "to pay";
      const whenStr = item.daysLeft === 0 ? "today" : item.daysLeft === 1 ? "tomorrow" : `in ${item.daysLeft} days`;
      new Notification(`Due ${whenStr}: ${item.personName}`, {
        body: `${fmtAmt(item.amount)} ${direction} — due ${whenStr}${item.note ? `. Note: ${item.note}` : ""}`,
        icon: "/favicon.ico",
        tag: `due-${item.transactionId}`,
      });
      markNotifiedToday(item.transactionId);
    }
  }

  useEffect(() => {
    if (fetched.current) return;
    fetched.current = true;

    fetch("/api/reminders")
      .then(r => r.json())
      .then((data: Reminders) => {
        setReminders(data);
        if (Notification.permission === "granted") {
          fireNotifications(data);
        }
      })
      .catch(() => {});
  }, []);

  const totalCount = reminders.overdue.length + reminders.dueSoon.length;

  return { reminders, totalCount, permissionState, requestPermission };
}
