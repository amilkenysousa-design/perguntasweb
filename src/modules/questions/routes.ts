import Elysia, { t } from "elysia";
import { db } from "../../db";
import { questions, options } from "../../db/schema";
import { eq, and, ilike, sql } from "drizzle-orm";
import { authPlugin } from "../../middleware/auth";
import { successResponse, errorResponse, paginate } from "../../types";

export const questionsRoutes = new Elysia({ prefix: "/questions" })
  .use(authPlugin)

  // ── GET /questions ────────────────────────────────────────────────────────
  .get(
    "/",
    async ({ query }) => {
      const { limit, offset } = paginate(query.page, query.limit);

      const filters = [];
      if (query.categoryId) filters.push(eq(questions.categoryId, query.categoryId));
      if (query.difficulty) filters.push(eq(questions.difficulty, query.difficulty as any));
      if (query.type) filters.push(eq(questions.type, query.type as any));
      if (query.search) filters.push(ilike(questions.title, `%${query.search}%`));
      filters.push(eq(questions.isActive, true));

      const all = await db.query.questions.findMany({
        where: and(...filters),
        limit,
        offset,
        with: {
          category: { columns: { name: true } },
          createdBy: { columns: { name: true } },
          options: { columns: { id: true, text: true, order: true } }, // never expose isCorrect in list
        },
        orderBy: (q, { desc }) => [desc(q.createdAt)],
      });

      return successResponse(all);
    },
    {
      query: t.Object({
        page: t.Optional(t.Numeric()),
        limit: t.Optional(t.Numeric()),
        categoryId: t.Optional(t.String()),
        difficulty: t.Optional(t.String()),
        type: t.Optional(t.String()),
        search: t.Optional(t.String()),
      }),
      detail: { tags: ["Questions"], summary: "List questions with filters" },
    }
  )

  // ── GET /questions/:id ─────────────────────────────────────────────────────
  .get(
    "/:id",
    async ({ params, requireAuth, set }) => {
      const me = await requireAuth();

      const q = await db.query.questions.findFirst({
        where: eq(questions.id, params.id),
        with: {
          category: true,
          createdBy: { columns: { name: true } },
          options: {
            columns: me.role === "student"
              ? { id: true, text: true, order: true }  // hide isCorrect for students
              : { id: true, text: true, isCorrect: true, order: true },
            orderBy: (o, { asc }) => [asc(o.order)],
          },
        },
      });

      if (!q) {
        set.status = 404;
        return errorResponse("Question not found");
      }

      return successResponse(q);
    },
    { detail: { tags: ["Questions"], summary: "Get question by ID" } }
  )

  // ── POST /questions ────────────────────────────────────────────────────────
  .post(
    "/",
    async ({ body, requireRole, set }) => {
      const me = await requireRole("admin", "teacher");

      const { options: opts, ...questionData } = body;

      const [question] = await db
        .insert(questions)
        .values({ ...questionData, createdBy: me.id })
        .returning();

      if (opts?.length) {
        await db.insert(options).values(
          opts.map((o, i) => ({ ...o, questionId: question.id, order: i + 1 }))
        );
      }

      const full = await db.query.questions.findFirst({
        where: eq(questions.id, question.id),
        with: { options: { orderBy: (o, { asc }) => [asc(o.order)] } },
      });

      set.status = 201;
      return successResponse(full, "Question created");
    },
    {
      body: t.Object({
        title: t.String({ minLength: 5 }),
        description: t.Optional(t.String()),
        type: t.Union([t.Literal("multiple_choice"), t.Literal("true_false"), t.Literal("open_ended")]),
        difficulty: t.Union([t.Literal("easy"), t.Literal("medium"), t.Literal("hard")]),
        points: t.Optional(t.Number({ minimum: 1 })),
        timeLimit: t.Optional(t.Number()),
        explanation: t.Optional(t.String()),
        categoryId: t.Optional(t.String()),
        options: t.Optional(
          t.Array(
            t.Object({
              text: t.String({ minLength: 1 }),
              isCorrect: t.Boolean(),
            })
          )
        ),
      }),
      detail: { tags: ["Questions"], summary: "Create question with options (admin/teacher)" },
    }
  )

  // ── PUT /questions/:id ────────────────────────────────────────────────────
  .put(
    "/:id",
    async ({ params, body, requireRole, set }) => {
      await requireRole("admin", "teacher");

      const { options: opts, ...questionData } = body;

      const [updated] = await db
        .update(questions)
        .set({ ...questionData, updatedAt: new Date() })
        .where(eq(questions.id, params.id))
        .returning();

      if (!updated) {
        set.status = 404;
        return errorResponse("Question not found");
      }

      // Replace options if provided
      if (opts !== undefined) {
        await db.delete(options).where(eq(options.questionId, params.id));
        if (opts.length) {
          await db.insert(options).values(
            opts.map((o, i) => ({ ...o, questionId: params.id, order: i + 1 }))
          );
        }
      }

      const full = await db.query.questions.findFirst({
        where: eq(questions.id, params.id),
        with: { options: { orderBy: (o, { asc }) => [asc(o.order)] } },
      });

      return successResponse(full, "Question updated");
    },
    {
      body: t.Object({
        title: t.Optional(t.String({ minLength: 5 })),
        description: t.Optional(t.String()),
        type: t.Optional(t.Union([t.Literal("multiple_choice"), t.Literal("true_false"), t.Literal("open_ended")])),
        difficulty: t.Optional(t.Union([t.Literal("easy"), t.Literal("medium"), t.Literal("hard")])),
        points: t.Optional(t.Number({ minimum: 1 })),
        timeLimit: t.Optional(t.Number()),
        explanation: t.Optional(t.String()),
        categoryId: t.Optional(t.String()),
        isActive: t.Optional(t.Boolean()),
        options: t.Optional(
          t.Array(
            t.Object({
              text: t.String(),
              isCorrect: t.Boolean(),
            })
          )
        ),
      }),
      detail: { tags: ["Questions"], summary: "Update question (admin/teacher)" },
    }
  )

  // ── DELETE /questions/:id ─────────────────────────────────────────────────
  .delete(
    "/:id",
    async ({ params, requireRole, set }) => {
      await requireRole("admin", "teacher");

      const [deleted] = await db
        .delete(questions)
        .where(eq(questions.id, params.id))
        .returning({ id: questions.id });

      if (!deleted) {
        set.status = 404;
        return errorResponse("Question not found");
      }

      return successResponse(null, "Question deleted");
    },
    { detail: { tags: ["Questions"], summary: "Delete question (admin/teacher)" } }
  )

  // ── POST /questions/:id/check-answer ──────────────────────────────────────
  // Standalone answer check without a quiz attempt
  .post(
    "/:id/check-answer",
    async ({ params, body, requireAuth, set }) => {
      await requireAuth();

      const question = await db.query.questions.findFirst({
        where: and(eq(questions.id, params.id), eq(questions.isActive, true)),
        with: { options: true },
      });

      if (!question) {
        set.status = 404;
        return errorResponse("Question not found");
      }

      let isCorrect = false;
      let correctAnswer: any = null;

      if (question.type === "open_ended") {
        // For open-ended, just return explanation – teacher grades manually
        return successResponse({
          type: "open_ended",
          isCorrect: null,
          message: "Open-ended answers are reviewed manually",
          explanation: question.explanation,
        });
      }

      if (!body.optionId) {
        set.status = 400;
        return errorResponse("optionId is required for this question type");
      }

      const selected = question.options.find((o) => o.id === body.optionId);
      if (!selected) {
        set.status = 400;
        return errorResponse("Invalid optionId");
      }

      isCorrect = selected.isCorrect;
      correctAnswer = question.options
        .filter((o) => o.isCorrect)
        .map((o) => ({ id: o.id, text: o.text }));

      return successResponse({
        isCorrect,
        selectedOption: { id: selected.id, text: selected.text },
        correctAnswer,
        explanation: isCorrect ? question.explanation : question.explanation,
        pointsEarned: isCorrect ? question.points : 0,
      });
    },
    {
      body: t.Object({
        optionId: t.Optional(t.String()),
        openAnswer: t.Optional(t.String()),
      }),
      detail: { tags: ["Questions"], summary: "Check answer for a standalone question" },
    }
  );
