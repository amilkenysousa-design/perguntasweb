import Elysia from "elysia";
import { jwt } from "@elysiajs/jwt";
import { bearer } from "@elysiajs/bearer";
import type { JWTPayload } from "../types";

export const authPlugin = new Elysia({ name: "auth" })
  .use(bearer())
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET ?? "fallback-secret-change-me",
      exp: "7d",
    })
  )
  .derive({ as: "global" }, async ({ jwt, bearer, set }) => {
    const verifyToken = async (): Promise<JWTPayload | null> => {
      if (!bearer) return null;
      try {
        const payload = await jwt.verify(bearer);
        return payload as JWTPayload | null;
      } catch {
        return null;
      }
    };

    const requireAuth = async (): Promise<JWTPayload> => {
      const user = await verifyToken();
      if (!user) {
        set.status = 401;
        throw new Error("Unauthorized: invalid or missing token");
      }
      return user;
    };

    const requireRole = async (...roles: JWTPayload["role"][]): Promise<JWTPayload> => {
      const user = await requireAuth();
      if (!roles.includes(user.role)) {
        set.status = 403;
        throw new Error(`Forbidden: requires role ${roles.join(" or ")}`);
      }
      return user;
    };

    return { verifyToken, requireAuth, requireRole };
  });
