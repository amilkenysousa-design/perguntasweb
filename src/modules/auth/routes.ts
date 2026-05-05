import Elysia, { t } from "elysia";
import { db } from "../../db";
import { users } from "../../db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { authPlugin } from "../../middleware/auth";
import { successResponse, errorResponse } from "../../types";

export const authRoutes = new Elysia({ prefix: "/auth" })
  .use(authPlugin)

  // ── POST /auth/register ───────────────────────────────────────────────────
  .post(
    "/register",
    async ({ body, set }) => {
      const existing = await db.query.users.findFirst({
        where: eq(users.email, body.email),
      });

      if (existing) {
        set.status = 409;
        return errorResponse("Email already registered");
      }

      const hashedPassword = await bcrypt.hash(body.password, 10);

      const [user] = await db
        .insert(users)
        .values({
          name: body.name,
          email: body.email,
          password: hashedPassword,
          role: body.role ?? "student",
        })
        .returning({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          createdAt: users.createdAt,
        });

      set.status = 201;
      return successResponse(user, "User registered successfully");
    },
    {
      body: t.Object({
        name: t.String({ minLength: 2 }),
        email: t.String({ format: "email" }),
        password: t.String({ minLength: 6 }),
        role: t.Optional(t.Union([t.Literal("admin"), t.Literal("teacher"), t.Literal("student")])),
      }),
      detail: { tags: ["Auth"], summary: "Register a new user" },
    }
  )

  // ── POST /auth/login ──────────────────────────────────────────────────────
  .post(
    "/login",
    async ({ body, jwt, set }) => {
      const user = await db.query.users.findFirst({
        where: eq(users.email, body.email),
      });

      if (!user || !user.isActive) {
        set.status = 401;
        return errorResponse("Invalid credentials");
      }

      const validPassword = await bcrypt.compare(body.password, user.password);
      if (!validPassword) {
        set.status = 401;
        return errorResponse("Invalid credentials");
      }

      const token = await jwt.sign({
        id: user.id,
        email: user.email,
        role: user.role,
      });

      return successResponse(
        {
          token,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
          },
        },
        "Login successful"
      );
    },
    {
      body: t.Object({
        email: t.String({ format: "email" }),
        password: t.String({ minLength: 1 }),
      }),
      detail: { tags: ["Auth"], summary: "Login and get JWT token" },
    }
  )

  // ── GET /auth/me ──────────────────────────────────────────────────────────
  .get(
    "/me",
    async ({ requireAuth, set }) => {
      const payload = await requireAuth();

      const user = await db.query.users.findFirst({
        where: eq(users.id, payload.id),
        columns: { password: false },
      });

      if (!user) {
        set.status = 404;
        return errorResponse("User not found");
      }

      return successResponse(user);
    },
    { detail: { tags: ["Auth"], summary: "Get current user profile" } }
  );
