import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { personsTable, transactionsTable } from "@workspace/db";
import { eq, desc, and, isNull, not } from "drizzle-orm";
import { z } from "zod/v4";
import {
  CreatePersonBody,
  UpdatePersonBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

function calculateDueStatus(dueDate: string | null | undefined, status: string): "overdue" | "due_soon" | "none" {
  if (!dueDate || status !== "pending") return "none";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return "overdue";
  if (diffDays <= 2) return "due_soon";
  return "none";
}

async function recalculatePersonBalance(personId: number) {
  const txns = await db
    .select()
    .from(transactionsTable)
    .where(eq(transactionsTable.personId, personId));

  let balance = 0;
  for (const txn of txns) {
    const amt = Number(txn.amount);
    if (txn.type === "given") balance += amt;
    else balance -= amt;
  }

  const status = balance === 0 ? "settled" : "active";
  await db
    .update(personsTable)
    .set({ balance: String(balance), status })
    .where(eq(personsTable.id, personId));

  return { balance, status };
}

function enrichTransactions(txns: typeof transactionsTable.$inferSelect[]) {
  const sorted = [...txns].sort(
    (a, b) => new Date(a.transactionDate).getTime() - new Date(b.transactionDate).getTime()
  );
  let running = 0;
  return sorted.map((t) => {
    const amt = Number(t.amount);
    if (t.type === "given") running += amt;
    else running -= amt;
    return {
      id: t.id,
      personId: t.personId,
      amount: amt,
      type: t.type,
      paymentMethod: t.paymentMethod,
      transactionDate: t.transactionDate,
      dueDate: t.dueDate ?? null,
      status: t.status,
      note: t.note ?? null,
      runningBalance: running,
      dueStatus: calculateDueStatus(t.dueDate, t.status),
    };
  });
}

// GET /persons
router.get("/persons", async (req, res) => {
  try {
    const persons = await db
      .select()
      .from(personsTable)
      .where(eq(personsTable.isArchived, false))
      .orderBy(desc(personsTable.balance));

    res.json(persons.map((p) => ({
      id: p.id,
      name: p.name,
      mobile: p.mobile ?? null,
      balance: Number(p.balance),
      status: p.status,
      isArchived: p.isArchived,
      createdAt: p.createdAt,
    })));
  } catch (err) {
    req.log.error({ err }, "Failed to list persons");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /persons
router.post("/persons", async (req, res) => {
  const parsed = CreatePersonBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.issues });
    return;
  }
  try {
    const [person] = await db
      .insert(personsTable)
      .values({
        name: parsed.data.name,
        mobile: parsed.data.mobile ?? null,
      })
      .returning();
    res.status(201).json({
      id: person.id,
      name: person.name,
      mobile: person.mobile ?? null,
      balance: Number(person.balance),
      status: person.status,
      isArchived: person.isArchived,
      createdAt: person.createdAt,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to create person");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /persons/:id
router.get("/persons/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  try {
    const [person] = await db.select().from(personsTable).where(eq(personsTable.id, id));
    if (!person) { res.status(404).json({ error: "Person not found" }); return; }
    const txns = await db.select().from(transactionsTable).where(eq(transactionsTable.personId, id));
    const enriched = enrichTransactions(txns);
    res.json({
      id: person.id,
      name: person.name,
      mobile: person.mobile ?? null,
      balance: Number(person.balance),
      status: person.status,
      isArchived: person.isArchived,
      createdAt: person.createdAt,
      transactions: enriched,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get person");
    res.status(500).json({ error: "Internal server error" });
  }
});

// PUT /persons/:id
router.put("/persons/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = UpdatePersonBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.issues });
    return;
  }
  try {
    const [existing] = await db.select().from(personsTable).where(eq(personsTable.id, id));
    if (!existing) { res.status(404).json({ error: "Person not found" }); return; }
    const updates: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) updates.name = parsed.data.name;
    if (parsed.data.mobile !== undefined) updates.mobile = parsed.data.mobile ?? null;
    const [updated] = await db.update(personsTable).set(updates).where(eq(personsTable.id, id)).returning();
    res.json({
      id: updated.id,
      name: updated.name,
      mobile: updated.mobile ?? null,
      balance: Number(updated.balance),
      status: updated.status,
      isArchived: updated.isArchived,
      createdAt: updated.createdAt,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to update person");
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /persons/:id (soft delete)
router.delete("/persons/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  try {
    const [existing] = await db.select().from(personsTable).where(eq(personsTable.id, id));
    if (!existing) { res.status(404).json({ error: "Person not found" }); return; }
    await db.update(personsTable).set({ isArchived: true }).where(eq(personsTable.id, id));
    res.json({ success: true, message: "Person archived successfully" });
  } catch (err) {
    req.log.error({ err }, "Failed to archive person");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /persons/:id/settle
router.post("/persons/:id/settle", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  try {
    const [existing] = await db.select().from(personsTable).where(eq(personsTable.id, id));
    if (!existing) { res.status(404).json({ error: "Person not found" }); return; }

    const currentBalance = Number(existing.balance);
    const today = new Date().toISOString().split("T")[0];

    if (currentBalance !== 0) {
      // Insert a balancing transaction to bring balance to zero
      // If balance > 0 (we are owed money), add a "received" transaction
      // If balance < 0 (we owe money), add a "given" transaction
      const settlementType = currentBalance > 0 ? "received" : "given";
      const settlementAmount = Math.abs(currentBalance);

      await db.insert(transactionsTable).values({
        personId: id,
        amount: String(settlementAmount),
        type: settlementType,
        paymentMethod: "other",
        transactionDate: today,
        status: "completed",
        note: "Settlement",
      });
    }

    // Recalculate from all transactions — balance must now be 0
    const { balance, status } = await recalculatePersonBalance(id);

    const [updated] = await db.select().from(personsTable).where(eq(personsTable.id, id));
    res.json({
      id: updated.id,
      name: updated.name,
      mobile: updated.mobile ?? null,
      balance,
      status,
      isArchived: updated.isArchived,
      createdAt: updated.createdAt,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to settle person");
    res.status(500).json({ error: "Internal server error" });
  }
});

export { recalculatePersonBalance, enrichTransactions, calculateDueStatus };
export default router;
