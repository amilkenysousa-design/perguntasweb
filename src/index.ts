import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { swagger } from "@elysiajs/swagger";

import { authRoutes } from "./modules/auth/routes";
import { usersRoutes } from "./modules/users/routes";
import { categoriesRoutes } from "./modules/categories/routes";
import { questionsRoutes } from "./modules/questions/routes";
import { quizzesRoutes } from "./modules/quizzes/routes";
import { attemptsRoutes } from "./modules/attempts/routes";

const PORT = Number(process.env.PORT) || 3000;

const app = new Elysia()
  // ── Global plugins ─────────────────────────────────────────────────────────
  .use(cors())
  .use(
    swagger({
      path: "/docs",
      documentation: {
        info: {
          title: "Question Bank API",
          version: "1.0.0",
          description: `
## Question Bank REST API

A full-featured question bank backend with:
- 🔐 JWT Authentication (admin / teacher / student roles)
- 📚 Categories & Questions (multiple choice, true/false, open-ended)
- 🎯 Quizzes with randomized questions
- ✅ Automatic answer evaluation & scoring
- 📊 Attempt history & detailed results

### Getting started
1. **POST /api/auth/register** — create an account
2. **POST /api/auth/login** — get your JWT token
3. Use the token as **Bearer** in the Authorization header
          `.trim(),
        },
        tags: [
          { name: "Auth",       description: "Registration, login, and profile" },
          { name: "Users",      description: "User management" },
          { name: "Categories", description: "Question categories" },
          { name: "Questions",  description: "Question bank CRUD + answer checking" },
          { name: "Quizzes",    description: "Quiz management" },
          { name: "Attempts",   description: "Quiz taking and scoring" },
        ],
        components: {
          securitySchemes: {
            bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
          },
        },
        security: [{ bearerAuth: [] }],
      },
    })
  )

  // ── Health check ───────────────────────────────────────────────────────────
  .get("/", () => ({
    status: "ok",
    name: "Question Bank API",
    version: "1.0.0",
    docs: "/docs",
    timestamp: new Date().toISOString(),
  }))

  // ── API routes ─────────────────────────────────────────────────────────────
  .group("/api", (app) =>
    app
      .use(authRoutes)
      .use(usersRoutes)
      .use(categoriesRoutes)
      .use(questionsRoutes)
      .use(quizzesRoutes)
      .use(attemptsRoutes)
  )

  // ── Global error handler ───────────────────────────────────────────────────
  .onError(({ code, error, set }) => {
    console.error(`[${code}]`, error.message);

    if (code === "VALIDATION") {
      set.status = 422;
      return {
        success: false,
        error: "Validation Error",
        details: error.message,
      };
    }

    if (code === "NOT_FOUND") {
      set.status = 404;
      return { success: false, error: "Route not found" };
    }

    // Catch auth errors thrown manually
    if (error.message.startsWith("Unauthorized")) {
      set.status = 401;
      return { success: false, error: error.message };
    }
    if (error.message.startsWith("Forbidden")) {
      set.status = 403;
      return { success: false, error: error.message };
    }

    set.status = 500;
    return { success: false, error: "Internal server error" };
  })

  .listen(PORT);

console.log(`
╔══════════════════════════════════════╗
║       Question Bank API 🚀           ║
╠══════════════════════════════════════╣
║  Server  → http://localhost:${PORT}      ║
║  Docs    → http://localhost:${PORT}/docs ║
╚══════════════════════════════════════╝
`);

export type App = typeof app;
