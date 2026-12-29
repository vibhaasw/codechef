import { NextResponse } from "next/server";

export type ErrorCode =
  | "NOT_SIGNED_IN"
  | "FORBIDDEN"
  | "EVENT_NOT_FOUND"
  | "TICKET_NOT_FOUND"
  | "EVENT_CANCELLED"
  | "REGISTRATION_CLOSED"
  | "EVENT_STARTED"
  | "CAPACITY_BELOW_CONFIRMED"
  | "QUESTIONS_LOCKED"
  | "INVALID_STATUS_CHANGE"
  | "CANNOT_MOVE_EVENT"
  | "ALREADY_CHECKED_IN"
  | "NOT_CONFIRMED"
  | "VALIDATION_ERROR"
  | "MISSING_ANSWERS"
  | "STARTS_IN_PAST"
  | "CONFLICT"
  | "INTERNAL_ERROR";

const CODE_TO_STATUS: Record<ErrorCode, number> = {
  NOT_SIGNED_IN: 401,
  FORBIDDEN: 403,
  EVENT_NOT_FOUND: 404,
  TICKET_NOT_FOUND: 404,
  EVENT_CANCELLED: 409,
  REGISTRATION_CLOSED: 409,
  EVENT_STARTED: 409,
  CAPACITY_BELOW_CONFIRMED: 409,
  QUESTIONS_LOCKED: 409,
  INVALID_STATUS_CHANGE: 409,
  CANNOT_MOVE_EVENT: 409,
  ALREADY_CHECKED_IN: 409,
  NOT_CONFIRMED: 409,
  CONFLICT: 409,
  VALIDATION_ERROR: 422,
  MISSING_ANSWERS: 422,
  STARTS_IN_PAST: 422,
  INTERNAL_ERROR: 500,
};

const DEFAULT_MESSAGES: Record<ErrorCode, string> = {
  NOT_SIGNED_IN: "Sign in to continue.",
  FORBIDDEN: "You do not have permission to perform this action.",
  EVENT_NOT_FOUND: "Event not found.",
  TICKET_NOT_FOUND: "Ticket not found for this event.",
  EVENT_CANCELLED: "This event has been cancelled.",
  REGISTRATION_CLOSED: "Registration for this event is closed.",
  EVENT_STARTED: "This event has already started.",
  CAPACITY_BELOW_CONFIRMED: "Capacity cannot be lower than the number of confirmed registrations.",
  QUESTIONS_LOCKED: "Questions cannot be changed after students have registered.",
  INVALID_STATUS_CHANGE: "This event status change is not allowed.",
  CANNOT_MOVE_EVENT: "Events cannot be moved to a different chapter.",
  ALREADY_CHECKED_IN: "This ticket has already been checked in.",
  NOT_CONFIRMED: "Only confirmed registrations can be checked in.",
  CONFLICT: "A conflicting record already exists.",
  VALIDATION_ERROR: "Invalid request data.",
  MISSING_ANSWERS: "Please answer all required registration questions.",
  STARTS_IN_PAST: "Event start time must be in the future.",
  INTERNAL_ERROR: "An unexpected error occurred.",
};

export function errorResponse(code: ErrorCode, message?: string, statusOverride?: number) {
  const status = statusOverride ?? CODE_TO_STATUS[code] ?? 500;
  return NextResponse.json(
    {
      error: {
        code,
        message: message ?? DEFAULT_MESSAGES[code],
      },
    },
    { status }
  );
}

interface PgLikeError {
  code?: string;
  message?: string;
  details?: string | null;
}

/**
 * Maps a PostgREST / Postgres error to a standard CampusFlow API error response.
 */
export function mapDatabaseError(err: PgLikeError | null | undefined): NextResponse {
  const rawMessage = err?.message ?? "";
  const pgCode = err?.code ?? "";

  // Check if Postgres raised one of our domain error codes directly in the message
  for (const code of Object.keys(CODE_TO_STATUS) as ErrorCode[]) {
    if (rawMessage.includes(code)) {
      return errorResponse(code);
    }
  }

  // Postgres check constraint violation (23514) -> 422
  if (pgCode === "23514") {
    return errorResponse("VALIDATION_ERROR", rawMessage || DEFAULT_MESSAGES.VALIDATION_ERROR, 422);
  }

  // Postgres unique violation (23505) -> 409
  if (pgCode === "23505") {
    return errorResponse("CONFLICT", rawMessage || DEFAULT_MESSAGES.CONFLICT, 409);
  }

  // RLS policy violation (42501) -> 403
  if (pgCode === "42501") {
    return errorResponse("FORBIDDEN");
  }

  return errorResponse("INTERNAL_ERROR", rawMessage || DEFAULT_MESSAGES.INTERNAL_ERROR, 500);
}
