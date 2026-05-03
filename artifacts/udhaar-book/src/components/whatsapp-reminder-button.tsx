import { useState, useEffect } from "react";
import { MessageCircle, Check, RotateCcw } from "lucide-react";
import { whatsappReminderUrl, type ReminderStatus } from "@/lib/format";

interface Props {
  txId: number;
  mobile: string;
  name: string;
  amount: number;
  dueDate: string;
  status: ReminderStatus;
  note?: string | null;
  size?: "sm" | "md";
}

const LABEL: Record<ReminderStatus, string> = {
  due_soon: "Remind",
  due_today: "Collect Now",
  overdue: "Collect Urgently",
};

const COLOR: Record<ReminderStatus, string> = {
  due_soon: "bg-[#25D366]/10 text-[#128C7E] hover:bg-[#25D366]/20",
  due_today: "bg-amber-100 text-amber-800 hover:bg-amber-200",
  overdue: "bg-destructive/10 text-destructive hover:bg-destructive/20",
};

function daysSince(iso: string): number {
  const diff = Date.now() - new Date(iso).getTime();
  return Math.floor(diff / 86400000);
}

function storageKey(txId: number) {
  return `wa_reminded_${txId}`;
}

export function WhatsAppReminderButton({ txId, mobile, name, amount, dueDate, status, note, size = "md" }: Props) {
  const [lastReminded, setLastReminded] = useState<string | null>(null);
  const [justClicked, setJustClicked] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(storageKey(txId));
    if (stored) setLastReminded(stored);
  }, [txId]);

  const url = whatsappReminderUrl(mobile, name, amount, dueDate, status, note);
  const days = lastReminded !== null ? daysSince(lastReminded) : null;
  const colorCls = COLOR[status];
  const textSize = size === "sm" ? "text-[11px]" : "text-xs";
  const px = size === "sm" ? "px-2 py-1" : "px-3 py-1.5";
  const iconSize = size === "sm" ? "w-3 h-3" : "w-3.5 h-3.5";

  function handleClick() {
    const now = new Date().toISOString();
    localStorage.setItem(storageKey(txId), now);
    setLastReminded(now);
    setJustClicked(true);
    window.open(url, "_blank", "noopener,noreferrer");
    setTimeout(() => setJustClicked(false), 3000);
  }

  return (
    <div className="flex flex-col gap-1 mt-2">
      {/* Last reminded label */}
      {days !== null && (
        <span className="text-[10px] text-muted-foreground">
          Last reminded: {days === 0 ? "today" : `${days} day${days > 1 ? "s" : ""} ago`}
        </span>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        {justClicked ? (
          /* Reminded ✔ state */
          <span className={`inline-flex items-center gap-1 ${px} rounded-lg bg-[#25D366]/10 text-[#128C7E] ${textSize} font-semibold`}>
            <Check className={iconSize} /> Reminded ✔
          </span>
        ) : (
          <button
            onClick={handleClick}
            className={`inline-flex items-center gap-1.5 ${px} rounded-lg ${colorCls} ${textSize} font-semibold transition-colors`}
          >
            <MessageCircle className={iconSize} />
            {LABEL[status]}
          </button>
        )}

        {/* Remind again — only shown after reminded, not in justClicked window */}
        {lastReminded && !justClicked && (
          <button
            onClick={handleClick}
            className={`inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors`}
          >
            <RotateCcw className="w-2.5 h-2.5" /> Remind again
          </button>
        )}
      </div>
    </div>
  );
}
