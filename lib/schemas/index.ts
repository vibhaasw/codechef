import { z } from "zod";
import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";

extendZodWithOpenApi(z);

export const EventCategorySchema = z
  .enum(["workshop", "talk", "hackathon", "competition", "other"])
  .openapi("EventCategory");

export const EventStatusSchema = z
  .enum(["draft", "published", "cancelled"])
  .openapi("EventStatus");

export const RegistrationStatusSchema = z
  .enum(["confirmed", "waitlisted", "cancelled"])
  .openapi("RegistrationStatus");

export const QuestionTypeSchema = z
  .enum(["short_text", "long_text", "single_choice", "checkbox"])
  .openapi("QuestionType");

export const EventQuestionSchema = z
  .object({
    id: z.string().min(1).max(64),
    label: z.string().min(1).max(200),
    type: QuestionTypeSchema,
    required: z.boolean().default(false),
    options: z.array(z.string().min(1).max(100)).optional(),
  })
  .openapi("EventQuestion");

export const CreateDraftEventSchema = z
  .object({
    chapter_id: z.string().uuid(),
    title: z.string().trim().min(3).max(120),
    description: z.string().max(5000).optional(),
    category: EventCategorySchema.optional(),
    venue: z.string().trim().min(1).nullable().optional(),
    starts_at: z.string().datetime({ offset: true }).nullable().optional(),
    ends_at: z.string().datetime({ offset: true }).nullable().optional(),
    registration_closes_at: z.string().datetime({ offset: true }).nullable().optional(),
    capacity: z.number().int().positive().nullable().optional(),
    questions: z.array(EventQuestionSchema).optional(),
  })
  .openapi("CreateDraftEventInput");

export const UpdateEventSchema = z
  .object({
    title: z.string().trim().min(3).max(120).optional(),
    description: z.string().max(5000).optional(),
    category: EventCategorySchema.optional(),
    venue: z.string().trim().min(1).nullable().optional(),
    starts_at: z.string().datetime({ offset: true }).nullable().optional(),
    ends_at: z.string().datetime({ offset: true }).nullable().optional(),
    registration_closes_at: z.string().datetime({ offset: true }).nullable().optional(),
    capacity: z.number().int().positive().nullable().optional(),
    questions: z.array(EventQuestionSchema).optional(),
  })
  .openapi("UpdateEventInput");

export const RegisterInputSchema = z
  .object({
    answers: z.record(z.string(), z.string()).default({}),
  })
  .openapi("RegisterInput");

export const CheckInInputSchema = z
  .object({
    ticket_code: z.string().uuid(),
  })
  .openapi("CheckInInput");

export const UpdateProfileSchema = z
  .object({
    full_name: z.string().trim().min(1).max(100).optional(),
    reg_no: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[0-9]{2}[A-Z]{3}[0-9]{4}$/, "Use VIT format e.g. 24BCE1234")
      .optional(),
  })
  .openapi("UpdateProfileInput");

export const MarkNotificationsReadSchema = z
  .object({
    ids: z.array(z.string().uuid()).optional(),
    all: z.boolean().optional(),
  })
  .openapi("MarkNotificationsReadInput");

export const ErrorResponseSchema = z
  .object({
    error: z.object({
      code: z.string(),
      message: z.string(),
    }),
  })
  .openapi("ErrorResponse");
