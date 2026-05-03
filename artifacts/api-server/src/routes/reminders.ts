import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { personsTable, transactionsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

const router: IRouter = Router();

router.get("/reminders", async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const activePersons = await db
      .select()
      .from(personsTable)
      .where(and(eq(personsTable.status, "active"), eq(personsTable.isArchived, false)));

    const overdue: object[] = [];
    const dueSoon: object[] = [];

    for (const person of activePersons) {
      const txns = await db
        .select()
        .from(transactionsTable)
        .where(and(
          eq(transactionsTable.personId, person.id),
          eq(transactionsTable.status, "pending")
        ));

      for (const t of txns) {
        if (!t.dueDate) continue;
        const due = new Date(t.dueDate);
        due.setHours(0, 0, 0, 0);
        const diffDays = Math.round((due.getTime() - today.getTime()) / 86400000);

        const item = {
          personId: person.id,
          personName: person.name,
          mobile: person.mobile,
          transactionId: t.id,
          amount: Number(t.amount),
          type: t.type,
          dueDate: t.dueDate,
          note: t.note,
          diffDays,
        };

        if (diffDays < 0) {
          overdue.push({ ...item, daysPast: Math.abs(diffDays) });
        } else if (diffDays <= 3) {
          dueSoon.push({ ...item, daysLeft: diffDays });
        }
      }
    }

    res.json({ overdue, dueSoon });
  } catch (err) {
    req.log.error({ err }, "Failed to fetch reminders");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
