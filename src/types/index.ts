export interface JWTPayload {
  id: string;
  email: string;
  role: "admin" | "teacher" | "student";
  iat?: number;
  exp?: number;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export type PaginationQuery = {
  page?: number;
  limit?: number;
};

export function paginate(page = 1, limit = 20) {
  const offset = (page - 1) * limit;
  return { limit, offset };
}

export function successResponse<T>(data: T, message?: string): ApiResponse<T> {
  return { success: true, data, message };
}

export function errorResponse(error: string, message?: string): ApiResponse {
  return { success: false, error, message };
}
