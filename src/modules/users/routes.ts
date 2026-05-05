import Elysia, { t } from "elysia";
import { db } from "../../db";
import { users } from "../../db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { authPlugin } from "../../middleware/auth";
import { successResponse, errorResponse, paginate } from "../../types";

export const usersRoutes = new Elysia({ prefix: "/users" })
  .use(authPlugin)

  // ── GET /users (admin only) ───────────────────────────────────────────────
  .get(
    "/",
    async ({ requireRole, query }) => {
      await requireRole("admin");
      const { limit, offset } = paginate(query.page, query.limit);

      const allUsers = await db.query.users.findMany({
        columns: { password: false },
        limit,
        offset,
        orderBy: (u, { desc }) => [desc(u.createdAt)],
      });

      return successResponse(allUsers);
    },
    {
      query: t.Object({
        page: t.Optional(t.Numeric()),
        limit: t.Optional(t.Numeric()),
      }),
      detail: { tags: ["Users"], summary: "List all users (admin)" },
    }
  )

  // ── GET /users/:id ────────────────────────────────────────────────────────
  .get(
    "/:id",
    async ({ params, requireAuth, set }) => {
      const me = await requireAuth();

      // students can only view their own profile
      if (me.role === "student" && me.id !== params.id) {
        set.status = 403;
        return errorResponse("Forbidden");
      }

      const user = await db.query.users.findFirst({
        where: eq(users.id, params.id),
        columns: { password: false },
      });

      if (!user) {
        set.status = 404;
        return errorResponse("User not found");
      }

      return successResponse(user);
    },
    { detail: { tags: ["Users"], summary: "Get user by ID" } }
  )

  // ── PATCH /users/:id ──────────────────────────────────────────────────────
  .patch(
    "/:id",
    async ({ params, body, requireAuth, set }) => {
      const me = await requireAuth();

      if (me.role === "student" && me.id !== params.id) {
        set.status = 403;
        return errorResponse("Forbidden");
      }

      const updateData: Partial<typeof users.$inferInsert> = {
        updatedAt: new Date(),
      };

      if (body.name) updateData.name = body.name;
      if (body.password) updateData.password = await bcrypt.hash(body.password, 10);
      if (body.isActive !== undefined && me.role === "admin") updateData.isActive = body.isActive;

      const [updated] = await db
        .update(users)
        .set(updateData)
        .where(eq(users.id, params.id))
        .returning({ id: users.id, name: users.name, email: users.email, role: users.role });

      if (!updated) {
        set.status = 404;
        return errorResponse("User not found");
      }

      return successResponse(updated, "User updated");
    },
    {
      body: t.Object({
        name: t.Optional(t.String({ minLength: 2 })),
        password: t.Optional(t.String({ minLength: 6 })),
        isActive: t.Optional(t.Boolean()),
      }),
      detail: { tags: ["Users"], summary: "Update user" },
    }
  )

  // ── DELETE /users/:id (admin only) ────────────────────────────────────────
  .delete(
    "/:id",
    async ({ params, requireRole, set }) => {
      await requireRole("admin");

      const [deleted] = await db
        .delete(users)
        .where(eq(users.id, params.id))
        .returning({ id: users.id });

      if (!deleted) {
        set.status = 404;
        return errorResponse("User not found");
      }

      return successResponse(null, "User deleted");
    },
    { detail: { tags: ["Users"], summary: "Delete user (admin)" } }
  );
