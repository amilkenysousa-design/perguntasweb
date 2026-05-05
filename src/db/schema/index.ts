export * from "./users";
export * from "./categories";
export * from "./questions";
export * from "./options";
export * from "./quizzes";
export * from "./attempts";

// ─── Relations (Drizzle ORM) ───────────────────────────────────────────────
import { relations } from "drizzle-orm";
import { users } from "./users";
import { categories } from "./categories";
import { questions } from "./questions";
import { options } from "./options";
import { quizzes } from "./quizzes";
import { quizQuestions, attempts, attemptAnswers } from "./attempts";

export const usersRelations = relations(users, ({ many }) => ({
  categories: many(categories),
  questions: many(questions),
  quizzes: many(quizzes),
  attempts: many(attempts),
}));

export const categoriesRelations = relations(categories, ({ one, many }) => ({
  createdBy: one(users, { fields: [categories.createdBy], references: [users.id] }),
  questions: many(questions),
}));

export const questionsRelations = relations(questions, ({ one, many }) => ({
  category: one(categories, { fields: [questions.categoryId], references: [categories.id] }),
  createdBy: one(users, { fields: [questions.createdBy], references: [users.id] }),
  options: many(options),
  quizQuestions: many(quizQuestions),
  attemptAnswers: many(attemptAnswers),
}));

export const optionsRelations = relations(options, ({ one }) => ({
  question: one(questions, { fields: [options.questionId], references: [questions.id] }),
}));

export const quizzesRelations = relations(quizzes, ({ one, many }) => ({
  createdBy: one(users, { fields: [quizzes.createdBy], references: [users.id] }),
  quizQuestions: many(quizQuestions),
  attempts: many(attempts),
}));

export const quizQuestionsRelations = relations(quizQuestions, ({ one }) => ({
  quiz: one(quizzes, { fields: [quizQuestions.quizId], references: [quizzes.id] }),
  question: one(questions, { fields: [quizQuestions.questionId], references: [questions.id] }),
}));

export const attemptsRelations = relations(attempts, ({ one, many }) => ({
  quiz: one(quizzes, { fields: [attempts.quizId], references: [quizzes.id] }),
  user: one(users, { fields: [attempts.userId], references: [users.id] }),
  answers: many(attemptAnswers),
}));

export const attemptAnswersRelations = relations(attemptAnswers, ({ one }) => ({
  attempt: one(attempts, { fields: [attemptAnswers.attemptId], references: [attempts.id] }),
  question: one(questions, { fields: [attemptAnswers.questionId], references: [questions.id] }),
  selectedOption: one(options, { fields: [attemptAnswers.selectedOptionId], references: [options.id] }),
}));
