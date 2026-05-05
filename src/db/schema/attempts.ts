import { pgTable, uuid, integer, text, boolean, timestamp, pgEnum, numeric } from "drizzle-orm/pg-core";
import { quizzes } from "./quizzes";
import { questions } from "./questions";
import { users } from "./users";
import { options } from "./options";

// Junction: which questions belong to which quiz
export const quizQuestions = pgTable("quiz_questions", {
  id: uuid("id").primaryKey().defaultRandom(),
  quizId: uuid("quiz_id").notNull().references(() => quizzes.id, { onDelete: "cascade" }),
  questionId: uuid("question_id").notNull().references(() => questions.id, { onDelete: "cascade" }),
  order: integer("order").notNull().default(0),
});

export const attemptStatusEnum = pgEnum("attempt_status", ["in_progress", "completed", "abandoned"]);

// A user's attempt at a quiz
export const attempts = pgTable("attempts", {
  id: uuid("id").primaryKey().defaultRandom(),
  quizId: uuid("quiz_id").notNull().references(() => quizzes.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  status: attemptStatusEnum("status").notNull().default("in_progress"),
  score: numeric("score", { precision: 5, scale: 2 }),       // percentage 0-100
  totalPoints: integer("total_points"),
  earnedPoints: integer("earned_points"),
  passed: boolean("passed"),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  finishedAt: timestamp("finished_at"),
});

// Each answer submitted in an attempt
export const attemptAnswers = pgTable("attempt_answers", {
  id: uuid("id").primaryKey().defaultRandom(),
  attemptId: uuid("attempt_id").notNull().references(() => attempts.id, { onDelete: "cascade" }),
  questionId: uuid("question_id").notNull().references(() => questions.id, { onDelete: "cascade" }),
  selectedOptionId: uuid("selected_option_id").references(() => options.id, { onDelete: "set null" }),
  openAnswer: text("open_answer"),       // for open_ended questions
  isCorrect: boolean("is_correct"),
  pointsEarned: integer("points_earned").notNull().default(0),
  answeredAt: timestamp("answered_at").defaultNow().notNull(),
});

export type QuizQuestion = typeof quizQuestions.$inferSelect;
export type Attempt = typeof attempts.$inferSelect;
export type AttemptAnswer = typeof attemptAnswers.$inferSelect;
