import { pgTable, serial, text, numeric, boolean, timestamp, date, integer, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { personsTable } from "./persons";

export const transactionsTable = pgTable("transactions", {
  id: serial("id").primaryKey(),
  personId: integer("person_id").notNull().references(() => personsTable.id),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  type: text("type", { enum: ["given", "received"] }).notNull(),
  paymentMethod: text("payment_method", { enum: ["cash", "upi", "bank", "other"] }).notNull(),
  transactionDate: date("transaction_date").notNull(),
  dueDate: date("due_date"),
  status: text("status", { enum: ["pending", "completed"] }).notNull().default("pending"),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("transactions_person_id_idx").on(table.personId),
]);

export const insertTransactionSchema = createInsertSchema(transactionsTable).omit({ id: true, createdAt: true });
export type InsertTransaction = z.infer<typeof insertTransactionSchema>;
export type Transaction = typeof transactionsTable.$inferSelect;
