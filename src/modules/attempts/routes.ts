import Elysia, { t } from "elysia";
import { db } from "../../db";
import { attempts, attemptAnswers, quizzes, quizQuestions, questions, options } from "../../db/schema";
import { eq, and, sql } from "drizzle-orm";
import { authPlugin } from "../../middleware/auth";
import { successResponse, errorResponse, paginate } from "../../types";

export const attemptsRoutes = new Elysia({ prefix: "/attempts" })
  .use(authPlugin)

  // ── POST /attempts/start ──────────────────────────────────────────────────
  // Start a new quiz attempt
  .post(
    "/start",
    async ({ body, requireAuth, set }) => {
      const me = await requireAuth();

      const quiz = await db.query.quizzes.findFirst({
        where: and(eq(quizzes.id, body.quizId), eq(quizzes.isPublished, true)),
        with: {
          quizQuestions: {
            orderBy: (qq, { asc }) => [asc(qq.order)],
            with: {
              question: {
                with: {
                  options: {
                    columns: { id: true, text: true, order: true }, // no isCorrect!
                    orderBy: (o, { asc }) => [asc(o.order)],
                  },
                },
              },
            },
          },
        },
      });

      if (!quiz) {
        set.status = 404;
        return errorResponse("Quiz not found or not published");
      }

      // Check for ongoing attempt
      const ongoing = await db.query.attempts.findFirst({
        where: and(
          eq(attempts.quizId, body.quizId),
          eq(attempts.userId, me.id),
          eq(attempts.status, "in_progress")
        ),
      });

      if (ongoing) {
        set.status = 409;
        return errorResponse("You already have an ongoing attempt for this quiz", ongoing.id);
      }

      const [attempt] = await db
        .insert(attempts)
        .values({ quizId: body.quizId, userId: me.id })
        .returning();

      // Shuffle questions if enabled
      let qs = quiz.quizQuestions.map((qq) => qq.question);
      if (quiz.randomizeQuestions) {
        qs = qs.sort(() => Math.random() - 0.5);
      }

      set.status = 201;
      return successResponse(
        {
          attemptId: attempt.id,
          quizTitle: quiz.title,
          timeLimit: quiz.timeLimit,
          passingScore: quiz.passingScore,
          questions: qs,
          startedAt: attempt.startedAt,
        },
        "Attempt started"
      );
    },
    {
      body: t.Object({
        quizId: t.String(),
      }),
      detail: { tags: ["Attempts"], summary: "Start a quiz attempt" },
    }
  )

  // ── POST /attempts/:id/answer ─────────────────────────────────────────────
  // Submit an answer for one question in an ongoing attempt
  .post(
    "/:id/answer",
    async ({ params, body, requireAuth, set }) => {
      const me = await requireAuth();

      // Validate the attempt belongs to the current user and is in progress
      const attempt = await db.query.attempts.findFirst({
        where: and(eq(attempts.id, params.id), eq(attempts.userId, me.id)),
      });

      if (!attempt) {
        set.status = 404;
        return errorResponse("Attempt not found");
      }
      if (attempt.status !== "in_progress") {
        set.status = 400;
        return errorResponse("Attempt is already finished");
      }

      // Load question with its options
      const question = await db.query.questions.findFirst({
        where: eq(questions.id, body.questionId),
        with: { options: true },
      });

      if (!question) {
        set.status = 404;
        return errorResponse("Question not found");
      }

      // Check if already answered
      const alreadyAnswered = await db.query.attemptAnswers.findFirst({
        where: and(
          eq(attemptAnswers.attemptId, params.id),
          eq(attemptAnswers.questionId, body.questionId)
        ),
      });

      if (alreadyAnswered) {
        set.status = 409;
        return errorResponse("Question already answered in this attempt");
      }

      // ── Evaluate correctness ──────────────────────────────────────────────
      let isCorrect: boolean | null = null;
      let pointsEarned = 0;
      let selectedOptionId: string | null = null;

      if (question.type === "open_ended") {
        // Open-ended: stored but not auto-graded
        isCorrect = null;
      } else {
        if (!body.optionId) {
          set.status = 400;
          return errorResponse("optionId is required for this question type");
        }

        const selectedOption = question.options.find((o) => o.id === body.optionId);
        if (!selectedOption) {
          set.status = 400;
          return errorResponse("Invalid optionId");
        }

        selectedOptionId = selectedOption.id;
        isCorrect = selectedOption.isCorrect;
        pointsEarned = isCorrect ? question.points : 0;
      }

      const [answer] = await db
        .insert(attemptAnswers)
        .values({
          attemptId: params.id,
          questionId: body.questionId,
          selectedOptionId,
          openAnswer: body.openAnswer ?? null,
          isCorrect,
          pointsEarned,
        })
        .returning();

      const correctOptions = question.options.filter((o) => o.isCorrect).map((o) => ({ id: o.id, text: o.text }));

      return successResponse({
        answerId: answer.id,
        isCorrect,
        pointsEarned,
        correctAnswer: question.type !== "open_ended" ? correctOptions : null,
        explanation: question.explanation,
      });
    },
    {
      body: t.Object({
        questionId: t.String(),
        optionId: t.Optional(t.String()),
        openAnswer: t.Optional(t.String()),
      }),
      detail: { tags: ["Attempts"], summary: "Submit answer for a question in an attempt" },
    }
  )

  // ── POST /attempts/:id/finish ─────────────────────────────────────────────
  // Finish the attempt and get the final score
  .post(
    "/:id/finish",
    async ({ params, requireAuth, set }) => {
      const me = await requireAuth();

      const attempt = await db.query.attempts.findFirst({
        where: and(eq(attempts.id, params.id), eq(attempts.userId, me.id)),
        with: {
          quiz: true,
          answers: {
            with: { question: { columns: { points: true, type: true } } },
          },
        },
      });

      if (!attempt) {
        set.status = 404;
        return errorResponse("Attempt not found");
      }
      if (attempt.status !== "in_progress") {
        set.status = 400;
        return errorResponse("Attempt already finished");
      }

      // Calculate score (exclude open_ended from auto-scoring)
      const gradableAnswers = attempt.answers.filter((a) => a.question.type !== "open_ended");
      const totalPoints = gradableAnswers.reduce((sum, a) => sum + a.question.points, 0);
      const earnedPoints = gradableAnswers.reduce((sum, a) => sum + a.pointsEarned, 0);
      const scorePercent = totalPoints > 0 ? (earnedPoints / totalPoints) * 100 : 0;
      const passed = scorePercent >= attempt.quiz.passingScore;

      const [finished] = await db
        .update(attempts)
        .set({
          status: "completed",
          score: scorePercent.toFixed(2),
          totalPoints,
          earnedPoints,
          passed,
          finishedAt: new Date(),
        })
        .where(eq(attempts.id, params.id))
        .returning();

      return successResponse({
        attemptId: finished.id,
        score: Number(finished.score),
        totalPoints: finished.totalPoints,
        earnedPoints: finished.earnedPoints,
        passed: finished.passed,
        passingScore: attempt.quiz.passingScore,
        finishedAt: finished.finishedAt,
        message: passed ? "🎉 Congratulations! You passed!" : "❌ You did not pass. Keep practicing!",
      });
    },
    { detail: { tags: ["Attempts"], summary: "Finish attempt and get score" } }
  )

  // ── GET /attempts/:id ─────────────────────────────────────────────────────
  // Get attempt details with all answers
  .get(
    "/:id",
    async ({ params, requireAuth, set }) => {
      const me = await requireAuth();

      const attempt = await db.query.attempts.findFirst({
        where: eq(attempts.id, params.id),
        with: {
          quiz: { columns: { title: true, passingScore: true } },
          user: { columns: { name: true, email: true } },
          answers: {
            with: {
              question: { columns: { title: true, type: true, explanation: true, points: true } },
              selectedOption: { columns: { text: true, isCorrect: true } },
            },
          },
        },
      });

      if (!attempt) {
        set.status = 404;
        return errorResponse("Attempt not found");
      }

      // students can only see their own attempts
      if (me.role === "student" && attempt.userId !== me.id) {
        set.status = 403;
        return errorResponse("Forbidden");
      }

      return successResponse(attempt);
    },
    { detail: { tags: ["Attempts"], summary: "Get attempt details" } }
  )

  // ── GET /attempts (my attempts) ───────────────────────────────────────────
  .get(
    "/",
    async ({ requireAuth, query }) => {
      const me = await requireAuth();
      const { limit, offset } = paginate(query.page, query.limit);

      const filters = [eq(attempts.userId, me.id)];
      if (query.quizId) filters.push(eq(attempts.quizId, query.quizId));

      const myAttempts = await db.query.attempts.findMany({
        where: and(...filters),
        limit,
        offset,
        with: { quiz: { columns: { title: true } } },
        orderBy: (a, { desc }) => [desc(a.startedAt)],
      });

      return successResponse(myAttempts);
    },
    {
      query: t.Object({
        page: t.Optional(t.Numeric()),
        limit: t.Optional(t.Numeric()),
        quizId: t.Optional(t.String()),
      }),
      detail: { tags: ["Attempts"], summary: "Get my attempts" },
    }
  );
