import { useLocation, useParams } from "wouter";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft, ArrowDownRight, ArrowUpRight, CheckCircle2,
  Download, FileText, Pencil, Plus, History, Info, Trash2, Phone
} from "lucide-react";
import { useGetPerson, useSettlePerson, useDeleteTransaction } from "@workspace/api-client-react";
import { formatCurrency, formatDate, getReminderStatus } from "@/lib/format";
import { WhatsAppReminderButton } from "@/components/whatsapp-reminder-button";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

function getDueDateLabel(dueDate: string, dueStatus: string): string {
  if (dueStatus === "none") return "";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);
  const diffDays = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (dueStatus === "overdue") {
    const shortDate = due.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    return `Overdue since ${shortDate}`;
  }
  if (diffDays === 0) return "Due today";
  if (diffDays === 1) return "Due tomorrow";
  return `Due in ${diffDays} days`;
}

function getStatusLabel(tx: { status: string; dueDate: string | null; dueStatus: string }): { label: string; color: string } {
  if (tx.dueStatus === "overdue") return { label: "Overdue", color: "text-destructive" };
  if (tx.dueStatus === "due_soon") return { label: "Due soon", color: "text-amber-600" };
  if (tx.status === "pending") return { label: "Not paid", color: "text-amber-600" };
  return { label: "Paid", color: "text-success" };
}

interface TxTooltipProps {
  tx: { transactionDate: string; dueDate: string | null; status: string; dueStatus: string };
}

const TOOLTIP_WIDTH = 224; // w-56
const TOOLTIP_HEIGHT = 110; // approximate height

function TxTooltip({ tx }: TxTooltipProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const { label, color } = getStatusLabel(tx);

  function calcPos() {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow >= TOOLTIP_HEIGHT + 8
      ? rect.bottom + 8
      : rect.top - TOOLTIP_HEIGHT - 8;
    let left = rect.left;
    if (left + TOOLTIP_WIDTH > window.innerWidth - 8) {
      left = window.innerWidth - TOOLTIP_WIDTH - 8;
    }
    setPos({ top, left });
  }

  function openTooltip() {
    calcPos();
    setOpen(true);
  }

  // Close on outside click or scroll
  useEffect(() => {
    if (!open) return;
    function close() { setOpen(false); }
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    window.addEventListener("scroll", close, true); // capture phase catches inner scrolls too
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  const tooltip = open ? createPortal(
    <div
      style={{ position: "fixed", top: pos.top, left: pos.left, width: TOOLTIP_WIDTH, zIndex: 9999 }}
      className="bg-popover text-popover-foreground border border-border rounded-lg shadow-xl p-3 text-xs space-y-1.5"
      onMouseDown={e => e.stopPropagation()}
    >
      <div><span className="text-muted-foreground">Date: </span><span className="font-medium">{formatDate(tx.transactionDate)}</span></div>
      <div><span className="text-muted-foreground">Due: </span><span className="font-medium">{tx.dueDate ? formatDate(tx.dueDate) : "No due date"}</span></div>
      <div><span className="text-muted-foreground">Status: </span><span className={`font-semibold ${color}`}>{label}</span></div>
      {tx.dueDate && tx.dueStatus !== "none" && (
        <div className={`font-medium ${color}`}>{getDueDateLabel(tx.dueDate, tx.dueStatus)}</div>
      )}
    </div>,
    document.body
  ) : null;

  return (
    <>
      <button
        ref={btnRef}
        className="text-muted-foreground hover:text-foreground transition-colors"
        onMouseEnter={openTooltip}
        onMouseLeave={() => setOpen(false)}
        onClick={e => { e.stopPropagation(); open ? setOpen(false) : openTooltip(); }}
        aria-label="Transaction details"
      >
        <Info className="w-3.5 h-3.5" />
      </button>
      {tooltip}
    </>
  );
}

// ── Delete confirmation button used in both table and card views ────────────
function DeleteButton({
  tx,
  onDelete,
  isPending,
  alwaysVisible = false,
}: {
  tx: { id: number; type: string; amount: number; transactionDate: string };
  onDelete: (id: number) => void;
  isPending: boolean;
  alwaysVisible?: boolean;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button
          className={`${alwaysVisible ? "opacity-100" : "opacity-0 group-hover:opacity-100"} transition-opacity p-1.5 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10`}
          title="Delete entry"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this entry?</AlertDialogTitle>
          <AlertDialogDescription>
            This will permanently remove the {tx.type === "given" ? "Given" : "Received"} entry
            of {formatCurrency(tx.amount)} dated {formatDate(tx.transactionDate)}.
            The balance will be recalculated. This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => onDelete(tx.id)}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            disabled={isPending}
          >
            Delete Entry
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default function PersonDetail() {
  const params = useParams();
  const id = Number(params.id);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: person, isLoading } = useGetPerson(id, {
    query: { enabled: !!id, queryKey: ["/api/persons", id] }
  });

  const settlePerson = useSettlePerson();
  const deleteTransaction = useDeleteTransaction();

  function handleDeleteTransaction(txId: number) {
    deleteTransaction.mutate({ id: txId }, {
      onSuccess: () => {
        toast({ title: "Entry deleted", description: "The transaction has been removed." });
        queryClient.invalidateQueries({ queryKey: ["/api/persons", id] });
        queryClient.invalidateQueries({ queryKey: ["/api/persons"] });
        queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to delete entry.", variant: "destructive" });
      }
    });
  }

  function handleSettle() {
    settlePerson.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Marked as cleared", description: "The balance has been settled." });
        queryClient.invalidateQueries({ queryKey: ["/api/persons", id] });
        queryClient.invalidateQueries({ queryKey: ["/api/persons"] });
        queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to mark as cleared.", variant: "destructive" });
      }
    });
  }

  if (isLoading) {
    return (
      <div className="p-6 md:p-10 max-w-5xl mx-auto w-full">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-muted rounded w-40"></div>
          <div className="h-40 bg-muted rounded-xl"></div>
          <div className="space-y-3">
            {[1, 2, 3].map(i => <div key={i} className="h-20 bg-muted rounded-xl"></div>)}
          </div>
        </div>
      </div>
    );
  }

  if (!person) {
    return (
      <div className="p-10 text-center">
        <h2 className="text-xl font-serif mb-2">Account not found</h2>
        <Button variant="outline" onClick={() => setLocation("/")}>Back to Dashboard</Button>
      </div>
    );
  }

  const isSettled = person.status === "settled" || person.balance === 0;

  return (
    <div className="p-4 sm:p-6 md:p-10 max-w-5xl mx-auto w-full pb-20">
      {/* Back button */}
      <Button variant="ghost" className="mb-4 -ml-3 text-muted-foreground" onClick={() => setLocation("/")}>
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to Dashboard
      </Button>

      {/* ── Profile card + actions ─────────────────────────────── */}
      <div className="flex flex-col lg:flex-row gap-4 mb-8">
        {/* Profile card */}
        <Card className="flex-1 bg-card border-border shadow-sm">
          <CardContent className="p-4 sm:p-6">
            {/* Top row: avatar + name + balance */}
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-primary/10 text-primary flex items-center justify-center font-serif text-2xl font-bold shrink-0">
                  {person.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h1 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-foreground flex flex-wrap items-center gap-2">
                    <span className="truncate">{person.name}</span>
                    {isSettled && (
                      <Badge variant="outline" className="bg-muted text-muted-foreground font-normal border-transparent text-xs shrink-0">
                        <CheckCircle2 className="w-3 h-3 mr-1" /> Cleared
                      </Badge>
                    )}
                  </h1>
                  <div className="text-muted-foreground text-sm mt-0.5 space-y-0.5">
                    {person.mobile && (
                      <div className="flex items-center gap-2">
                        <span>{person.mobile}</span>
                        <a
                          href={`tel:${person.mobile}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium hover:bg-primary/20 transition-colors"
                          title={`Call ${person.name}`}
                        >
                          <Phone className="w-3 h-3" /> Call
                        </a>
                      </div>
                    )}
                    <p className="text-xs">Added on {formatDate(person.createdAt)}</p>
                  </div>
                </div>
              </div>

              {/* Balance — right-aligned inline */}
              <div className="text-right shrink-0">
                <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium mb-0.5">Balance</p>
                <div className={`text-2xl sm:text-3xl font-bold ${person.balance > 0 ? "text-success" : person.balance < 0 ? "text-destructive" : "text-foreground"}`}>
                  {formatCurrency(Math.abs(person.balance))}
                </div>
                <div className="text-xs font-medium mt-0.5 text-muted-foreground">
                  {person.balance > 0 ? "To get" : person.balance < 0 ? "To pay" : "Cleared"}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Action buttons — 2-col grid on mobile, vertical on desktop */}
        <div className="grid grid-cols-2 lg:grid-cols-1 gap-2 lg:gap-3 lg:w-48 shrink-0">
          <Button className="justify-center lg:justify-start" onClick={() => setLocation(`/persons/${id}/transactions/new`)}>
            <Plus className="w-4 h-4 mr-2" /> Add Entry
          </Button>
          <Button variant="outline" className="justify-center lg:justify-start" asChild>
            <a href={`/api/persons/${id}/pdf`} download>
              <Download className="w-4 h-4 mr-2" /> Statement
            </a>
          </Button>
          <Button variant="outline" className="justify-center lg:justify-start" onClick={() => setLocation(`/persons/${id}/edit`)}>
            <Pencil className="w-4 h-4 mr-2" /> Edit
          </Button>
          {!isSettled && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" className="justify-center lg:justify-start text-primary border-primary/20 hover:bg-primary/5">
                  <CheckCircle2 className="w-4 h-4 mr-2" /> Clear
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Mark account as cleared?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will set the balance to zero and mark this account as cleared.
                    Current balance is {formatCurrency(Math.abs(person.balance))} ({person.balance > 0 ? "to get" : "to pay"}).
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleSettle} disabled={settlePerson.isPending}>
                    {settlePerson.isPending ? "Clearing..." : "Mark as Cleared"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>

      {/* ── Transaction ledger ─────────────────────────────────── */}
      <div>
        <h2 className="font-serif text-xl sm:text-2xl font-semibold mb-4 flex items-center gap-2 border-b border-border pb-2">
          <History className="w-5 h-5 text-muted-foreground" />
          Transaction Ledger
        </h2>

        {person.transactions.length === 0 ? (
          <div className="text-center py-14 px-4 border border-dashed border-border rounded-xl bg-card">
            <div className="w-14 h-14 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
              <FileText className="w-7 h-7 text-muted-foreground" />
            </div>
            <h3 className="font-serif text-lg font-medium mb-2">No entries yet</h3>
            <p className="text-muted-foreground mb-6 max-w-sm mx-auto text-sm">Record money given or received to start the ledger history.</p>
            <Button onClick={() => setLocation(`/persons/${id}/transactions/new`)}>
              <Plus className="w-4 h-4 mr-2" /> Add Entry
            </Button>
          </div>
        ) : (
          <>
            {/* ── MOBILE: card list (hidden on md+) ── */}
            <div className="md:hidden space-y-2">
              {person.transactions.map((tx) => (
                <div key={tx.id} className="bg-card border border-border rounded-xl p-4 shadow-sm">
                  {/* Row 1: date + delete */}
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium text-foreground">{formatDate(tx.transactionDate)}</span>
                      <TxTooltip tx={tx} />
                    </div>
                    <DeleteButton tx={tx} onDelete={handleDeleteTransaction} isPending={deleteTransaction.isPending} alwaysVisible />
                  </div>

                  {/* Row 2: type + amount + balance */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {tx.type === "given" ? (
                        <span className="inline-flex items-center gap-1 text-sm font-semibold text-destructive">
                          <ArrowUpRight className="w-3.5 h-3.5" /> Given
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-sm font-semibold text-success">
                          <ArrowDownRight className="w-3.5 h-3.5" /> Received
                        </span>
                      )}
                      <span className={`text-base font-bold ${tx.type === "given" ? "text-destructive" : "text-success"}`}>
                        {formatCurrency(tx.amount)}
                      </span>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Balance</p>
                      <span className={`text-sm font-bold ${tx.runningBalance > 0 ? "text-success" : tx.runningBalance < 0 ? "text-destructive" : "text-foreground"}`}>
                        {formatCurrency(Math.abs(tx.runningBalance))}
                      </span>
                    </div>
                  </div>

                  {/* Row 3: badges + note */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <Badge variant="outline" className="text-[10px] uppercase tracking-wider font-semibold">
                      {tx.paymentMethod}
                    </Badge>
                    {tx.status === "pending" && (
                      <Badge variant="outline" className="text-[10px] uppercase tracking-wider font-semibold border-amber-500/30 text-amber-600 bg-amber-500/10">
                        Not paid
                      </Badge>
                    )}
                    {tx.dueStatus === "overdue" && (
                      <Badge variant="outline" className="text-[10px] uppercase tracking-wider font-semibold border-destructive/30 text-destructive bg-destructive/10">
                        Overdue
                      </Badge>
                    )}
                    {tx.dueStatus === "due_soon" && (
                      <Badge variant="outline" className="text-[10px] uppercase tracking-wider font-semibold border-amber-500/30 text-amber-600 bg-amber-500/10">
                        Due soon
                      </Badge>
                    )}
                    {tx.note && <span className="text-xs text-muted-foreground ml-1 truncate max-w-[180px]">{tx.note}</span>}
                  </div>
                  {tx.type === "given" && tx.dueDate && tx.status === "pending" && person.mobile && (
                    <WhatsAppReminderButton
                      txId={tx.id}
                      mobile={person.mobile}
                      name={person.name}
                      amount={tx.amount}
                      dueDate={tx.dueDate}
                      status={getReminderStatus(tx.dueDate)}
                      note={tx.note}
                    />
                  )}
                </div>
              ))}
            </div>

            {/* ── DESKTOP: table (hidden on mobile) ── */}
            <div className="hidden md:block bg-card border border-border rounded-xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Date</th>
                      <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Details</th>
                      <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider text-right">You gave</th>
                      <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider text-right">You got</th>
                      <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider text-right bg-primary/5">Balance After</th>
                      <th className="p-4 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {person.transactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-muted/30 transition-colors group">
                        <td className="p-4 align-top whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium text-sm">{formatDate(tx.transactionDate)}</span>
                            <TxTooltip tx={tx} />
                          </div>
                        </td>
                        <td className="p-4 align-top">
                          <div className="flex flex-wrap gap-2 mb-1">
                            <Badge variant="outline" className="text-[10px] uppercase tracking-wider font-semibold">
                              {tx.paymentMethod}
                            </Badge>
                            {tx.status === "pending" && (
                              <Badge variant="outline" className="text-[10px] uppercase tracking-wider font-semibold border-amber-500/30 text-amber-600 bg-amber-500/10">
                                Not paid
                              </Badge>
                            )}
                            {tx.dueStatus === "overdue" && (
                              <Badge variant="outline" className="text-[10px] uppercase tracking-wider font-semibold border-destructive/30 text-destructive bg-destructive/10">
                                Overdue
                              </Badge>
                            )}
                            {tx.dueStatus === "due_soon" && (
                              <Badge variant="outline" className="text-[10px] uppercase tracking-wider font-semibold border-amber-500/30 text-amber-600 bg-amber-500/10">
                                Due soon
                              </Badge>
                            )}
                          </div>
                          {tx.note && <div className="text-sm text-muted-foreground mt-1 max-w-xs truncate">{tx.note}</div>}
                          {tx.type === "given" && tx.dueDate && tx.status === "pending" && person.mobile && (
                            <WhatsAppReminderButton
                              txId={tx.id}
                              mobile={person.mobile}
                              name={person.name}
                              amount={tx.amount}
                              dueDate={tx.dueDate}
                              status={getReminderStatus(tx.dueDate)}
                              note={tx.note}
                              size="sm"
                            />
                          )}
                        </td>
                        <td className="p-4 align-top text-right">
                          {tx.type === "given" ? (
                            <span className="font-semibold text-destructive flex items-center justify-end gap-1">
                              {formatCurrency(tx.amount)} <ArrowUpRight className="w-3 h-3" />
                            </span>
                          ) : "-"}
                        </td>
                        <td className="p-4 align-top text-right">
                          {tx.type === "received" ? (
                            <span className="font-semibold text-success flex items-center justify-end gap-1">
                              {formatCurrency(tx.amount)} <ArrowDownRight className="w-3 h-3" />
                            </span>
                          ) : "-"}
                        </td>
                        <td className="p-4 align-top text-right bg-primary/5 font-semibold">
                          <span className={tx.runningBalance > 0 ? "text-success" : tx.runningBalance < 0 ? "text-destructive" : "text-foreground"}>
                            {formatCurrency(Math.abs(tx.runningBalance))}
                          </span>
                        </td>
                        <td className="p-2 align-top">
                          <DeleteButton tx={tx} onDelete={handleDeleteTransaction} isPending={deleteTransaction.isPending} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
