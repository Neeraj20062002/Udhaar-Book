import { ReactNode, useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "wouter";
import { Home, Plus, Bell, Phone, AlertTriangle, Clock, X } from "lucide-react";
import { LogoIcon } from "@/components/logo-icon";
import { useReminders } from "@/hooks/use-reminders";
import { formatDate } from "@/lib/format";
import { WhatsAppReminderButton } from "@/components/whatsapp-reminder-button";

function fmtAmt(amount: number) {
  return `\u20B9${Math.abs(Math.round(amount)).toLocaleString("en-IN")}`;
}

function NotificationPanel({
  anchorEl,
  onClose,
}: {
  anchorEl: HTMLElement | null;
  onClose: () => void;
}) {
  const { reminders, permissionState, requestPermission } = useReminders();
  const hasAny = reminders.overdue.length > 0 || reminders.dueSoon.length > 0;
  const panelRef = useRef<HTMLDivElement>(null);

  // Position panel below the bell button using fixed coords
  const [style, setStyle] = useState<React.CSSProperties>({ top: 0, right: 0 });
  useEffect(() => {
    if (!anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const panelWidth = 320;
    // Align left edge with button's left, clamp so panel doesn't overflow right edge
    const left = Math.min(rect.left, window.innerWidth - panelWidth - 8);
    setStyle({
      position: "fixed",
      top: rect.bottom + 8,
      left: Math.max(8, left),
      zIndex: 9999,
    });
  }, [anchorEl]);

  // Close on outside click or scroll
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        panelRef.current &&
        !panelRef.current.contains(e.target as Node) &&
        anchorEl &&
        !anchorEl.contains(e.target as Node)
      ) {
        onClose();
      }
    }
    function handleScroll() { onClose(); }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("scroll", handleScroll, true);
    };
  }, [anchorEl, onClose]);

  return createPortal(
    <div
      ref={panelRef}
      style={style}
      className="w-80 bg-card border border-border rounded-xl shadow-2xl overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/30">
        <span className="font-semibold text-sm">Payment Reminders</span>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      {permissionState !== "granted" && (
        <div className="px-4 py-3 bg-amber-50 border-b border-amber-100">
          <p className="text-xs text-amber-700 mb-2">Enable notifications to get due-date alerts.</p>
          <button
            onClick={requestPermission}
            className="text-xs font-semibold text-amber-800 underline underline-offset-2"
          >
            Enable notifications
          </button>
        </div>
      )}

      <div className="max-h-80 overflow-y-auto">
        {!hasAny ? (
          <div className="px-4 py-8 text-center text-muted-foreground text-sm">
            No upcoming or overdue payments
          </div>
        ) : (
          <>
            {reminders.overdue.length > 0 && (
              <div>
                <div className="px-4 py-2 bg-destructive/5 border-b border-destructive/10">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-destructive flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> Overdue ({reminders.overdue.length})
                  </span>
                </div>
                {reminders.overdue.map(item => (
                  <div key={item.transactionId} className="px-4 py-3 border-b border-destructive/10 bg-destructive/5 border-l-2 border-l-destructive hover:bg-destructive/10 transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-sm text-foreground truncate">{item.personName}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {item.type === "given" ? "To get back" : "To pay"} · {fmtAmt(item.amount)}
                        </p>
                        <p className="text-xs text-destructive font-semibold mt-0.5">
                          ⚠ Overdue by {item.daysPast} day{(item.daysPast ?? 0) > 1 ? "s" : ""} · Due {formatDate(item.dueDate)}
                        </p>
                        {item.note && <p className="text-xs text-muted-foreground mt-0.5 truncate">{item.note}</p>}
                        {item.mobile && item.type === "given" && (
                          <WhatsAppReminderButton
                            txId={item.transactionId}
                            mobile={item.mobile}
                            name={item.personName}
                            amount={item.amount}
                            dueDate={item.dueDate}
                            status="overdue"
                            note={item.note}
                            size="sm"
                          />
                        )}
                      </div>
                      {item.mobile && (
                        <a
                          href={`tel:${item.mobile}`}
                          className="shrink-0 p-1.5 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                          title={`Call ${item.personName}`}
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {reminders.dueSoon.length > 0 && (
              <div>
                <div className="px-4 py-2 bg-amber-50 border-b border-amber-100">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Due Soon ({reminders.dueSoon.length})
                  </span>
                </div>
                {reminders.dueSoon.map(item => {
                  const isDueToday = item.daysLeft === 0;
                  const whenStr = isDueToday ? "Today" : item.daysLeft === 1 ? "Tomorrow" : `In ${item.daysLeft} days`;
                  const waStatus = isDueToday ? "due_today" : "due_soon";
                  return (
                    <div key={item.transactionId} className="px-4 py-3 border-b border-border hover:bg-muted/30 transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-sm text-foreground truncate">{item.personName}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {item.type === "given" ? "To get back" : "To pay"} · {fmtAmt(item.amount)}
                          </p>
                          <p className={`text-xs font-medium mt-0.5 ${isDueToday ? "text-destructive font-semibold" : "text-amber-700"}`}>
                            {whenStr} · Due {formatDate(item.dueDate)}
                          </p>
                          {item.note && <p className="text-xs text-muted-foreground mt-0.5 truncate">{item.note}</p>}
                          {item.mobile && item.type === "given" && (
                            <WhatsAppReminderButton
                              txId={item.transactionId}
                              mobile={item.mobile}
                              name={item.personName}
                              amount={item.amount}
                              dueDate={item.dueDate}
                              status={waStatus}
                              note={item.note}
                              size="sm"
                            />
                          )}
                        </div>
                        {item.mobile && (
                          <a
                            href={`tel:${item.mobile}`}
                            className="shrink-0 p-1.5 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                            title={`Call ${item.personName}`}
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>,
    document.body
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const [showPanel, setShowPanel] = useState(false);
  const { totalCount } = useReminders();
  const bellRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="h-[100dvh] flex flex-col md:flex-row bg-background overflow-hidden">
      <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-border bg-card flex flex-col shrink-0 md:h-full">
        {/* Brand header */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <LogoIcon size={40} />
            <div>
              <h1 className="font-serif text-xl font-semibold leading-none tracking-tight">UdhaarBook</h1>
              <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider font-medium">Digital Ledger</p>
            </div>
          </div>

          {/* Bell button */}
          <button
            ref={bellRef}
            onClick={() => setShowPanel(v => !v)}
            className="relative p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            aria-label="Notifications"
          >
            <Bell className="w-5 h-5" />
            {totalCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-destructive text-destructive-foreground text-[9px] font-bold rounded-full flex items-center justify-center">
                {totalCount > 9 ? "9+" : totalCount}
              </span>
            )}
          </button>
        </div>

        {/* Nav links */}
        <nav className="flex-1 p-4 flex md:flex-col gap-2 overflow-x-auto md:overflow-y-auto">
          <Link
            href="/"
            className={`flex items-center gap-3 px-4 py-3 rounded-md transition-colors whitespace-nowrap md:whitespace-normal font-medium text-sm ${
              location === "/" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <Home className="w-4 h-4" />
            <span>Dashboard</span>
          </Link>
          <Link
            href="/persons/new"
            className={`flex items-center gap-3 px-4 py-3 rounded-md transition-colors whitespace-nowrap md:whitespace-normal font-medium text-sm ${
              location === "/persons/new" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>Add Person</span>
          </Link>
        </nav>
      </aside>

      <main className="flex-1 overflow-y-auto">
        {children}
      </main>

      {showPanel && (
        <NotificationPanel
          anchorEl={bellRef.current}
          onClose={() => setShowPanel(false)}
        />
      )}
    </div>
  );
}
