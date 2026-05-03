import { useState, useMemo } from "react";
import { Link, useLocation } from "wouter";
import { Search, ArrowUpRight, ArrowDownRight, AlertCircle, CheckCircle2, BookOpen, Users, Phone, Trash2, X } from "lucide-react";
import { useGetDashboardSummary, useListPersons, useDeletePerson } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatCurrency } from "@/lib/format";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function Dashboard() {
  const [search, setSearch] = useState("");
  const [, setLocation] = useLocation();
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const queryClient = useQueryClient();

  const { data: summary, isLoading: isSummaryLoading } = useGetDashboardSummary();
  const { data: persons = [], isLoading: isPersonsLoading } = useListPersons();
  const { mutate: deletePerson, isPending: isDeleting } = useDeletePerson({
    mutation: {
      onSuccess: () => {
        setConfirmDeleteId(null);
        queryClient.invalidateQueries({ queryKey: ["/api/persons"] });
        queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      },
    },
  });

  const filteredPersons = useMemo(() => {
    if (!search.trim()) return persons;
    const lowerSearch = search.toLowerCase();
    return persons.filter(p => p.name.toLowerCase().includes(lowerSearch) || (p.mobile && p.mobile.includes(lowerSearch)));
  }, [persons, search]);

  const isLoading = isSummaryLoading || isPersonsLoading;

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto w-full pb-20">
      <header className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl md:text-4xl font-bold tracking-tight mb-2">Ledger Overview</h1>
          <p className="text-muted-foreground text-sm font-medium uppercase tracking-wide">Your balances at a glance</p>
        </div>
        <Link href="/persons/new" className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 shrink-0 gap-2">
          + Add Person
        </Link>
      </header>

      {isLoading ? (
        <div className="animate-pulse space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-32 bg-muted rounded-xl"></div>
            ))}
          </div>
          <div className="h-10 bg-muted rounded-md w-full max-w-sm"></div>
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-20 bg-muted rounded-xl"></div>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6 mb-8">
            <Card className="bg-card shadow-sm border-border overflow-hidden relative">
              <div className="absolute top-0 left-0 w-1 h-full bg-success"></div>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <ArrowDownRight className="w-4 h-4 text-success" />
                  To get
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-success">{formatCurrency(summary?.totalGiven || 0)}</div>
              </CardContent>
            </Card>

            <Card className="bg-card shadow-sm border-border overflow-hidden relative">
              <div className="absolute top-0 left-0 w-1 h-full bg-destructive"></div>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <ArrowUpRight className="w-4 h-4 text-destructive" />
                  To pay
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-destructive">{formatCurrency(summary?.totalReceived || 0)}</div>
              </CardContent>
            </Card>

            <Card className="bg-card shadow-sm border-border overflow-hidden relative">
              <div className="absolute top-0 left-0 w-1 h-full bg-primary"></div>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-primary" />
                  Net Balance
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${summary?.totalPending && summary.totalPending > 0 ? 'text-success' : summary?.totalPending && summary.totalPending < 0 ? 'text-destructive' : 'text-foreground'}`}>
                  {formatCurrency(Math.abs(summary?.totalPending || 0))}
                </div>
              </CardContent>
            </Card>

            <Card className={`bg-card shadow-sm border-border overflow-hidden relative ${summary?.overdueAmount ? 'border-destructive/30 bg-destructive/5' : ''}`}>
              <div className={`absolute top-0 left-0 w-1 h-full ${summary?.overdueAmount ? 'bg-destructive' : 'bg-muted'}`}></div>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <AlertCircle className={`w-4 h-4 ${summary?.overdueAmount ? 'text-destructive' : 'text-muted-foreground'}`} />
                  Overdue Amount
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${summary?.overdueAmount ? 'text-destructive' : 'text-muted-foreground'}`}>{formatCurrency(summary?.overdueAmount || 0)}</div>
              </CardContent>
            </Card>
          </div>

          <div className="mb-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <h2 className="font-serif text-2xl font-semibold">Active Accounts</h2>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search people..."
                className="pl-9 bg-card"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </div>

          {persons.length === 0 ? (
            <div className="text-center py-16 px-4 border border-dashed border-border rounded-xl bg-card">
              <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                <Users className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="font-serif text-xl font-medium mb-2">No people yet. Add your first one.</h3>
              <p className="text-muted-foreground mb-6 max-w-sm mx-auto">Start tracking money by adding someone you've given to or received from.</p>
              <Button asChild>
                <Link href="/persons/new">+ Add Person</Link>
              </Button>
            </div>
          ) : filteredPersons.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No people match "{search}"
            </div>
          ) : (
            <div className="space-y-3">
              {filteredPersons.map((person) => (
                <div
                  key={person.id}
                  className="flex items-center justify-between gap-4 bg-card border border-border rounded-xl p-4 md:p-5 shadow-sm group"
                >
                  {/* Left: avatar + name — clickable to navigate */}
                  <div
                    className="flex items-center gap-4 min-w-0 flex-1 cursor-pointer hover:opacity-80 transition-opacity"
                    onClick={() => setLocation(`/persons/${person.id}`)}
                  >
                    <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center font-serif text-xl font-medium shrink-0">
                      {person.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-medium text-base md:text-lg text-foreground truncate">{person.name}</h3>
                      {person.mobile && (
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-sm text-muted-foreground">{person.mobile}</span>
                          <a
                            href={`tel:${person.mobile}`}
                            onClick={e => e.stopPropagation()}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-medium hover:bg-primary/20 transition-colors"
                            title={`Call ${person.name}`}
                          >
                            <Phone className="w-2.5 h-2.5" /> Call
                          </a>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: status + delete for cleared */}
                  <div className="flex items-center gap-3 shrink-0">
                    {person.status === "settled" ? (
                      <>
                        {confirmDeleteId === person.id ? (
                          /* Inline confirm row */
                          <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                            <span className="text-xs text-muted-foreground whitespace-nowrap">Remove account?</span>
                            <button
                              disabled={isDeleting}
                              onClick={() => deletePerson({ id: person.id })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-destructive text-destructive-foreground text-xs font-medium hover:bg-destructive/90 transition-colors disabled:opacity-50"
                            >
                              {isDeleting ? "Removing…" : "Yes, remove"}
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                              aria-label="Cancel"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <Badge variant="outline" className="bg-muted text-muted-foreground font-normal">
                              <CheckCircle2 className="w-3 h-3 mr-1" /> Cleared
                            </Badge>
                            <button
                              onClick={e => { e.stopPropagation(); setConfirmDeleteId(person.id); }}
                              className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
                              aria-label={`Delete ${person.name}`}
                              title="Remove this cleared account"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </>
                    ) : (
                      <div
                        className="cursor-pointer"
                        onClick={() => setLocation(`/persons/${person.id}`)}
                      >
                        <div className={`text-lg md:text-xl font-bold ${person.balance > 0 ? 'text-success' : person.balance < 0 ? 'text-destructive' : 'text-foreground'}`}>
                          {formatCurrency(Math.abs(person.balance))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
