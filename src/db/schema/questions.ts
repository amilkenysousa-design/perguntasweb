import { pgTable, uuid, text, varchar, integer, boolean, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { users } from "./users";
import { categories } from "./categories";

export const difficultyEnum = pgEnum("difficulty", ["easy", "medium", "hard"]);
export const questionTypeEnum = pgEnum("question_type", ["multiple_choice", "true_false", "open_ended"]);

export const questions = pgTable("questions", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description"),
  type: questionTypeEnum("type").notNull().default("multiple_choice"),
  difficulty: difficultyEnum("difficulty").notNull().default("medium"),
  points: integer("points").notNull().default(1),
  timeLimit: integer("time_limit"), // in seconds, null = no limit
  explanation: text("explanation"),  // shown after answering
  isActive: boolean("is_active").notNull().default(true),
  categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type Question = typeof questions.$inferSelect;
export type NewQuestion = typeof questions.$inferInsert;
