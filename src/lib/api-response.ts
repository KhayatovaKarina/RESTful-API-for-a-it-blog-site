import { NextResponse } from "next/server";

export type ApiSuccess<T> = {
  success: true;
  data: T;
  message?: string;
};

export type ApiError = {
  success: false;
  error: string;
  details?: unknown;
};

export type PaginatedData<T> = {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
};

export function ok<T>(data: T, message?: string, status = 200): NextResponse {
  return NextResponse.json({ success: true, data, message } satisfies ApiSuccess<T>, {
    status,
  });
}

export function created<T>(data: T, message = "Created successfully"): NextResponse {
  return ok(data, message, 201);
}

export function noContent(): NextResponse {
  return new NextResponse(null, { status: 204 });
}

export function badRequest(error: string, details?: unknown): NextResponse {
  return NextResponse.json({ success: false, error, details } satisfies ApiError, {
    status: 400,
  });
}

export function unauthorized(error = "Unauthorized"): NextResponse {
  return NextResponse.json({ success: false, error } satisfies ApiError, { status: 401 });
}

export function forbidden(error = "Forbidden"): NextResponse {
  return NextResponse.json({ success: false, error } satisfies ApiError, { status: 403 });
}

export function notFound(error = "Not found"): NextResponse {
  return NextResponse.json({ success: false, error } satisfies ApiError, { status: 404 });
}

export function conflict(error: string): NextResponse {
  return NextResponse.json({ success: false, error } satisfies ApiError, { status: 409 });
}

export function serverError(error = "Internal server error"): NextResponse {
  return NextResponse.json({ success: false, error } satisfies ApiError, { status: 500 });
}

export function paginated<T>(
  items: T[],
  total: number,
  page: number,
  limit: number
): NextResponse {
  const totalPages = Math.ceil(total / limit);
  return ok<PaginatedData<T>>({
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  });
}
