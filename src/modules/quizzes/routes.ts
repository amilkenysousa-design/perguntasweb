import Elysia, { t } from "elysia";
import { db } from "../../db";
import { quizzes, quizQuestions, questions } from "../../db/schema";
import { eq, and } from "drizzle-orm";
import { authPlugin } from "../../middleware/auth";
import { successResponse, errorResponse, paginate } from "../../types";

export const quizzesRoutes = new Elysia({ prefix: "/quizzes" })
  .use(authPlugin)

  // ── GET /quizzes ──────────────────────────────────────────────────────────
  .get(
    "/",
    async ({ requireAuth, query }) => {
      const me = await requireAuth();
      const { limit, offset } = paginate(query.page, query.limit);

      const filters: any[] = [];
      // students only see published quizzes
      if (me.role === "student") filters.push(eq(quizzes.isPublished, true));

      const all = await db.query.quizzes.findMany({
        where: and(...filters),
        limit,
        offset,
        with: {
          createdBy: { columns: { name: true } },
          quizQuestions: { columns: { id: true } },
        },
        orderBy: (q, { desc }) => [desc(q.createdAt)],
      });

      const result = all.map((quiz) => ({
        ...quiz,
        questionCount: quiz.quizQuestions.length,
        quizQuestions: undefined,
      }));

      return successResponse(result);
    },
    {
      query: t.Object({
        page: t.Optional(t.Numeric()),
        limit: t.Optional(t.Numeric()),
      }),
      detail: { tags: ["Quizzes"], summary: "List quizzes" },
    }
  )

  // ── GET /quizzes/:id ──────────────────────────────────────────────────────
  .get(
    "/:id",
    async ({ params, requireAuth, set }) => {
      const me = await requireAuth();

      const quiz = await db.query.quizzes.findFirst({
        where: eq(quizzes.id, params.id),
        with: {
          createdBy: { columns: { name: true } },
          quizQuestions: {
            orderBy: (qq, { asc }) => [asc(qq.order)],
            with: {
              question: {
                with: {
                  options: {
                    columns: me.role === "student"
                      ? { id: true, text: true, order: true }
                      : { id: true, text: true, isCorrect: true, order: true },
                    orderBy: (o, { asc }) => [asc(o.order)],
                  },
                  category: { columns: { name: true } },
                },
              },
            },
          },
        },
      });

      if (!quiz) {
        set.status = 404;
        return errorResponse("Quiz not found");
      }

      if (me.role === "student" && !quiz.isPublished) {
        set.status = 403;
        return errorResponse("This quiz is not published");
      }

      return successResponse(quiz);
    },
    { detail: { tags: ["Quizzes"], summary: "Get quiz with all questions" } }
  )

  // ── POST /quizzes ─────────────────────────────────────────────────────────
  .post(
    "/",
    async ({ body, requireRole, set }) => {
      const me = await requireRole("admin", "teacher");

      const { questionIds, ...quizData } = body;

      const [quiz] = await db
        .insert(quizzes)
        .values({ ...quizData, createdBy: me.id })
        .returning();

      if (questionIds?.length) {
        await db.insert(quizQuestions).values(
          questionIds.map((qId, i) => ({
            quizId: quiz.id,
            questionId: qId,
            order: i + 1,
          }))
        );
      }

      set.status = 201;
      return successResponse(quiz, "Quiz created");
    },
    {
      body: t.Object({
        title: t.String({ minLength: 3 }),
        description: t.Optional(t.String()),
        timeLimit: t.Optional(t.Number()),
        passingScore: t.Optional(t.Number({ minimum: 0, maximum: 100 })),
        randomizeQuestions: t.Optional(t.Boolean()),
        isPublished: t.Optional(t.Boolean()),
        questionIds: t.Optional(t.Array(t.String())),
      }),
      detail: { tags: ["Quizzes"], summary: "Create quiz (admin/teacher)" },
    }
  )

  // ── PUT /quizzes/:id ──────────────────────────────────────────────────────
  .put(
    "/:id",
    async ({ params, body, requireRole, set }) => {
      await requireRole("admin", "teacher");

      const { questionIds, ...quizData } = body;

      const [updated] = await db
        .update(quizzes)
        .set({ ...quizData, updatedAt: new Date() })
        .where(eq(quizzes.id, params.id))
        .returning();

      if (!updated) {
        set.status = 404;
        return errorResponse("Quiz not found");
      }

      if (questionIds !== undefined) {
        await db.delete(quizQuestions).where(eq(quizQuestions.quizId, params.id));
        if (questionIds.length) {
          await db.insert(quizQuestions).values(
            questionIds.map((qId, i) => ({
              quizId: params.id,
              questionId: qId,
              order: i + 1,
            }))
          );
        }
      }

      return successResponse(updated, "Quiz updated");
    },
    {
      body: t.Object({
        title: t.Optional(t.String({ minLength: 3 })),
        description: t.Optional(t.String()),
        timeLimit: t.Optional(t.Number()),
        passingScore: t.Optional(t.Number({ minimum: 0, maximum: 100 })),
        randomizeQuestions: t.Optional(t.Boolean()),
        isPublished: t.Optional(t.Boolean()),
        questionIds: t.Optional(t.Array(t.String())),
      }),
      detail: { tags: ["Quizzes"], summary: "Update quiz (admin/teacher)" },
    }
  )

  // ── DELETE /quizzes/:id ───────────────────────────────────────────────────
  .delete(
    "/:id",
    async ({ params, requireRole, set }) => {
      await requireRole("admin");

      const [deleted] = await db
        .delete(quizzes)
        .where(eq(quizzes.id, params.id))
        .returning({ id: quizzes.id });

      if (!deleted) {
        set.status = 404;
        return errorResponse("Quiz not found");
      }

      return successResponse(null, "Quiz deleted");
    },
    { detail: { tags: ["Quizzes"], summary: "Delete quiz (admin)" } }
  );
