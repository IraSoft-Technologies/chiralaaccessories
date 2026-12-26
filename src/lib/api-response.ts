import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import { AppError } from "./errors";
import { isDatabaseConnectionError } from "./prisma";

export interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function ok<T>(
  data: T,
  status = 200,
  meta?: Record<string, unknown>
): NextResponse<ApiSuccessEnvelope<T>> {
  return NextResponse.json(
    meta ? { success: true, data, meta } : { success: true, data },
    { status }
  );
}

export function created<T>(
  data: T,
  meta?: Record<string, unknown>
): NextResponse<ApiSuccessEnvelope<T>> {
  return ok(data, 201, meta);
}

export function handleApiError(err: unknown): NextResponse<ApiErrorEnvelope> {
  if (err instanceof AppError) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: err.code,
          message: err.message,
          ...(err.details !== undefined ? { details: err.details } : {}),
        },
      },
      { status: err.statusCode }
    );
  }

  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Please check the submitted fields.",
          details: err.flatten().fieldErrors,
        },
      },
      { status: 400 }
    );
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "DUPLICATE_RECORD",
            message: "A record with this unique value already exists.",
            details: err.meta?.target,
          },
        },
        { status: 409 }
      );
    }
    if (err.code === "P2025") {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "NOT_FOUND",
            message: "Requested record was not found.",
          },
        },
        { status: 404 }
      );
    }
    if (err.code === "P2003") {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "REFERENCE_ERROR",
            message: "Operation violates a related record constraint.",
          },
        },
        { status: 409 }
      );
    }
  }

  if (isDatabaseConnectionError(err)) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "DATABASE_UNAVAILABLE",
          message:
            "Database connection is not available. Configure DATABASE_URL to connect PostgreSQL.",
        },
      },
      { status: 503 }
    );
  }

  console.error("Unhandled API Error:", err);
  return NextResponse.json(
    {
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred.",
      },
    },
    { status: 500 }
  );
}

export function getPagination(searchParams: URLSearchParams) {
  const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);
  const rawLimit = Number(searchParams.get("limit") || "20") || 20;
  const limit = Math.min(100, Math.max(1, rawLimit));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}
