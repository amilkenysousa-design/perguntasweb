import { pgTable, uuid, text, boolean, integer, timestamp } from "drizzle-orm/pg-core";
import { questions } from "./questions";

// Options for multiple_choice and true_false questions
export const options = pgTable("options", {
  id: uuid("id").primaryKey().defaultRandom(),
  questionId: uuid("question_id").notNull().references(() => questions.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  isCorrect: boolean("is_correct").notNull().default(false),
  order: integer("order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Option = typeof options.$inferSelect;
export type NewOption = typeof options.$inferInsert;
