import { db } from "./index";
import { users, categories, questions, options, quizzes, quizQuestions } from "./schema";
import bcrypt from "bcryptjs";

console.log("🌱 Seeding database...");

// ── Users ──────────────────────────────────────────────────────────────────
const hashedPassword = await bcrypt.hash("password123", 10);

const [admin] = await db.insert(users).values({
  name: "Admin User",
  email: "admin@questionbank.com",
  password: hashedPassword,
  role: "admin",
}).returning();

const [teacher] = await db.insert(users).values({
  name: "Teacher User",
  email: "teacher@questionbank.com",
  password: hashedPassword,
  role: "teacher",
}).returning();

const [student] = await db.insert(users).values({
  name: "Student User",
  email: "student@questionbank.com",
  password: hashedPassword,
  role: "student",
}).returning();

console.log("✅ Users seeded");

// ── Categories ─────────────────────────────────────────────────────────────
const [mathCat] = await db.insert(categories).values({
  name: "Mathematics",
  description: "Math questions covering algebra, geometry, and more",
  createdBy: teacher.id,
}).returning();

const [scienceCat] = await db.insert(categories).values({
  name: "Science",
  description: "Biology, chemistry, and physics questions",
  createdBy: teacher.id,
}).returning();

const [historyCat] = await db.insert(categories).values({
  name: "History",
  description: "World history questions",
  createdBy: teacher.id,
}).returning();

console.log("✅ Categories seeded");

// ── Questions ──────────────────────────────────────────────────────────────
// Q1 - multiple choice
const [q1] = await db.insert(questions).values({
  title: "What is 2 + 2?",
  type: "multiple_choice",
  difficulty: "easy",
  points: 1,
  explanation: "Basic arithmetic: 2 + 2 = 4",
  categoryId: mathCat.id,
  createdBy: teacher.id,
}).returning();

await db.insert(options).values([
  { questionId: q1.id, text: "3",  isCorrect: false, order: 1 },
  { questionId: q1.id, text: "4",  isCorrect: true,  order: 2 },
  { questionId: q1.id, text: "5",  isCorrect: false, order: 3 },
  { questionId: q1.id, text: "22", isCorrect: false, order: 4 },
]);

// Q2 - true/false
const [q2] = await db.insert(questions).values({
  title: "The Earth orbits the Sun.",
  type: "true_false",
  difficulty: "easy",
  points: 1,
  explanation: "Yes, the Earth completes one orbit around the Sun every ~365.25 days.",
  categoryId: scienceCat.id,
  createdBy: teacher.id,
}).returning();

await db.insert(options).values([
  { questionId: q2.id, text: "True",  isCorrect: true,  order: 1 },
  { questionId: q2.id, text: "False", isCorrect: false, order: 2 },
]);

// Q3 - multiple choice (medium)
const [q3] = await db.insert(questions).values({
  title: "What is the quadratic formula for ax² + bx + c = 0?",
  type: "multiple_choice",
  difficulty: "medium",
  points: 2,
  explanation: "The quadratic formula is x = (-b ± √(b²-4ac)) / 2a",
  categoryId: mathCat.id,
  createdBy: teacher.id,
}).returning();

await db.insert(options).values([
  { questionId: q3.id, text: "x = (-b ± √(b²-4ac)) / 2a", isCorrect: true,  order: 1 },
  { questionId: q3.id, text: "x = (b ± √(b²-4ac)) / 2a",  isCorrect: false, order: 2 },
  { questionId: q3.id, text: "x = (-b ± √(b²+4ac)) / 2a", isCorrect: false, order: 3 },
  { questionId: q3.id, text: "x = (-b ± √(b²-4ac)) / a",  isCorrect: false, order: 4 },
]);

// Q4 - open ended
const [q4] = await db.insert(questions).values({
  title: "Explain in your own words what photosynthesis is.",
  type: "open_ended",
  difficulty: "medium",
  points: 5,
  explanation: "Photosynthesis is the process by which plants convert light energy (usually from the sun) into chemical energy (glucose) using CO₂ and water.",
  categoryId: scienceCat.id,
  createdBy: teacher.id,
}).returning();

// Q5 - history
const [q5] = await db.insert(questions).values({
  title: "In what year did World War II end?",
  type: "multiple_choice",
  difficulty: "easy",
  points: 1,
  explanation: "World War II ended in 1945 with Germany surrendering in May and Japan in September.",
  categoryId: historyCat.id,
  createdBy: teacher.id,
}).returning();

await db.insert(options).values([
  { questionId: q5.id, text: "1943", isCorrect: false, order: 1 },
  { questionId: q5.id, text: "1944", isCorrect: false, order: 2 },
  { questionId: q5.id, text: "1945", isCorrect: true,  order: 3 },
  { questionId: q5.id, text: "1946", isCorrect: false, order: 4 },
]);

console.log("✅ Questions and options seeded");

// ── Quiz ───────────────────────────────────────────────────────────────────
const [quiz1] = await db.insert(quizzes).values({
  title: "General Knowledge Quiz",
  description: "A mix of math, science, and history questions",
  timeLimit: 30,
  passingScore: 60,
  randomizeQuestions: false,
  isPublished: true,
  createdBy: teacher.id,
}).returning();

await db.insert(quizQuestions).values([
  { quizId: quiz1.id, questionId: q1.id, order: 1 },
  { quizId: quiz1.id, questionId: q2.id, order: 2 },
  { quizId: quiz1.id, questionId: q3.id, order: 3 },
  { quizId: quiz1.id, questionId: q5.id, order: 4 },
]);

console.log("✅ Quiz seeded");

console.log(`
🎉 Seed complete!

Accounts created:
  👑 Admin:   admin@questionbank.com   / password123
  🎓 Teacher: teacher@questionbank.com / password123
  📚 Student: student@questionbank.com / password123
`);

process.exit(0);
