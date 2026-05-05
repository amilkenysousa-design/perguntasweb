import Elysia, { t } from "elysia";
import { db } from "../../db";
import { categories } from "../../db/schema";
import { eq } from "drizzle-orm";
import { authPlugin } from "../../middleware/auth";
import { successResponse, errorResponse, paginate } from "../../types";

export const categoriesRoutes = new Elysia({ prefix: "/categories" })
  .use(authPlugin)

  // ── GET /categories (public) ──────────────────────────────────────────────
  .get(
    "/",
    async ({ query }) => {
      const { limit, offset } = paginate(query.page, query.limit);

      const all = await db.query.categories.findMany({
        limit,
        offset,
        with: { createdBy: { columns: { name: true } } },
        orderBy: (c, { asc }) => [asc(c.name)],
      });

      return successResponse(all);
    },
    {
      query: t.Object({
        page: t.Optional(t.Numeric()),
        limit: t.Optional(t.Numeric()),
      }),
      detail: { tags: ["Categories"], summary: "List all categories" },
    }
  )

  // ── GET /categories/:id ───────────────────────────────────────────────────
  .get(
    "/:id",
    async ({ params, set }) => {
      const cat = await db.query.categories.findFirst({
        where: eq(categories.id, params.id),
        with: {
          createdBy: { columns: { name: true } },
          questions: { columns: { id: true, title: true, difficulty: true, type: true } },
        },
      });

      if (!cat) {
        set.status = 404;
        return errorResponse("Category not found");
      }

      return successResponse(cat);
    },
    { detail: { tags: ["Categories"], summary: "Get category with questions" } }
  )

  // ── POST /categories (admin/teacher) ─────────────────────────────────────
  .post(
    "/",
    async ({ body, requireRole, set }) => {
      const me = await requireRole("admin", "teacher");

      const [cat] = await db
        .insert(categories)
        .values({ ...body, createdBy: me.id })
        .returning();

      set.status = 201;
      return successResponse(cat, "Category created");
    },
    {
      body: t.Object({
        name: t.String({ minLength: 2 }),
        description: t.Optional(t.String()),
      }),
      detail: { tags: ["Categories"], summary: "Create category (admin/teacher)" },
    }
  )

  // ── PUT /categories/:id ───────────────────────────────────────────────────
  .put(
    "/:id",
    async ({ params, body, requireRole, set }) => {
      await requireRole("admin", "teacher");

      const [updated] = await db
        .update(categories)
        .set({ ...body, updatedAt: new Date() })
        .where(eq(categories.id, params.id))
        .returning();

      if (!updated) {
        set.status = 404;
        return errorResponse("Category not found");
      }

      return successResponse(updated, "Category updated");
    },
    {
      body: t.Object({
        name: t.Optional(t.String({ minLength: 2 })),
        description: t.Optional(t.String()),
      }),
      detail: { tags: ["Categories"], summary: "Update category (admin/teacher)" },
    }
  )

  // ── DELETE /categories/:id (admin) ────────────────────────────────────────
  .delete(
    "/:id",
    async ({ params, requireRole, set }) => {
      await requireRole("admin");

      const [deleted] = await db
        .delete(categories)
        .where(eq(categories.id, params.id))
        .returning({ id: categories.id });

      if (!deleted) {
        set.status = 404;
        return errorResponse("Category not found");
      }

      return successResponse(null, "Category deleted");
    },
    { detail: { tags: ["Categories"], summary: "Delete category (admin)" } }
  );
