import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { personsTable, transactionsTable } from "@workspace/db";
import { and, eq } from "drizzle-orm";

const router: IRouter = Router();

router.get("/dashboard/summary", async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Only active (non-settled), non-archived persons
    const activePersons = await db
      .select()
      .from(personsTable)
      .where(and(eq(personsTable.isArchived, false), eq(personsTable.status, "active")));

    // To get = sum of positive balances
    // To pay = sum of absolute negative balances
    let toGet = 0;
    let toPay = 0;
    const activePersonIds = new Set<number>();

    for (const p of activePersons) {
      const bal = Number(p.balance);
      activePersonIds.add(p.id);
      if (bal > 0) toGet += bal;
      else if (bal < 0) toPay += Math.abs(bal);
    }

    const netBalance = toGet - toPay;

    // Overdue: pending transactions with past due dates, for active persons only
    let overdueAmount = 0;
    if (activePersonIds.size > 0) {
      const pendingTxns = await db
        .select()
        .from(transactionsTable)
        .where(eq(transactionsTable.status, "pending"));

      for (const txn of pendingTxns) {
        if (!activePersonIds.has(txn.personId)) continue;
        if (!txn.dueDate) continue;
        const due = new Date(txn.dueDate);
        due.setHours(0, 0, 0, 0);
        if (due < today) {
          overdueAmount += Number(txn.amount);
        }
      }
    }

    const allPersons = await db
      .select()
      .from(personsTable)
      .where(eq(personsTable.isArchived, false));

    const activePersonsCount = allPersons.filter((p) => p.status === "active").length;
    const settledPersonsCount = allPersons.filter((p) => p.status === "settled").length;

    res.json({
      totalGiven: toGet,
      totalReceived: toPay,
      totalPending: netBalance,
      overdueAmount,
      activePersonsCount,
      settledPersonsCount,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get dashboard summary");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
