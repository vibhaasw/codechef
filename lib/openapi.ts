import { OpenAPIRegistry, OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import {
  CheckInInputSchema,
  CreateDraftEventSchema,
  ErrorResponseSchema,
  MarkNotificationsReadSchema,
  RegisterInputSchema,
  UpdateEventSchema,
  UpdateProfileSchema,
} from "./schemas";

const registry = new OpenAPIRegistry();

const bearerAuth = registry.registerComponent("securitySchemes", "bearerAuth", {
  type: "http",
  scheme: "bearer",
  bearerFormat: "JWT",
});

const idParam = z.object({ id: z.string().uuid() });
const okJson = { description: "Success", content: { "application/json": { schema: z.any() } } };
const errJson = { description: "Error", content: { "application/json": { schema: ErrorResponseSchema } } };

registry.registerPath({
  method: "get",
  path: "/api/events",
  tags: ["Events"],
  summary: "List upcoming published events (20 per page)",
  request: {
    query: z.object({
      q: z.string().optional(),
      chapter: z.string().optional(),
      category: z.string().optional(),
      page: z.string().optional(),
    }),
  },
  responses: { 200: okJson, 500: errJson },
});

registry.registerPath({
  method: "post",
  path: "/api/events",
  tags: ["Organizer"],
  summary: "Create a draft event",
  security: [{ [bearerAuth.name]: [] }],
  request: { body: { content: { "application/json": { schema: CreateDraftEventSchema } } } },
  responses: { 201: okJson, 401: errJson, 403: errJson, 422: errJson },
});

registry.registerPath({
  method: "get",
  path: "/api/events/{id}",
  tags: ["Events"],
  summary: "Get event details (drafts visible to chapter organizers only)",
  request: { params: idParam },
  responses: { 200: okJson, 404: errJson },
});

registry.registerPath({
  method: "patch",
  path: "/api/events/{id}",
  tags: ["Organizer"],
  summary: "Edit an event",
  security: [{ [bearerAuth.name]: [] }],
  request: { params: idParam, body: { content: { "application/json": { schema: UpdateEventSchema } } } },
  responses: { 200: okJson, 401: errJson, 403: errJson, 404: errJson, 409: errJson, 422: errJson },
});

registry.registerPath({
  method: "delete",
  path: "/api/events/{id}",
  tags: ["Organizer"],
  summary: "Delete a draft event",
  security: [{ [bearerAuth.name]: [] }],
  request: { params: idParam },
  responses: { 200: okJson, 401: errJson, 403: errJson, 404: errJson },
});

registry.registerPath({
  method: "post",
  path: "/api/events/{id}/publish",
  tags: ["Organizer"],
  summary: "Publish a draft event",
  security: [{ [bearerAuth.name]: [] }],
  request: { params: idParam },
  responses: { 200: okJson, 401: errJson, 403: errJson, 404: errJson, 409: errJson, 422: errJson },
});

registry.registerPath({
  method: "post",
  path: "/api/events/{id}/cancel",
  tags: ["Organizer"],
  summary: "Cancel a published event",
  security: [{ [bearerAuth.name]: [] }],
  request: { params: idParam },
  responses: { 200: okJson, 401: errJson, 403: errJson, 404: errJson, 409: errJson },
});

registry.registerPath({
  method: "put",
  path: "/api/events/{id}/save",
  tags: ["Student"],
  summary: "Save (bookmark) an event",
  security: [{ [bearerAuth.name]: [] }],
  request: { params: idParam },
  responses: { 200: okJson, 401: errJson, 404: errJson },
});

registry.registerPath({
  method: "delete",
  path: "/api/events/{id}/save",
  tags: ["Student"],
  summary: "Unsave (remove bookmark) an event",
  security: [{ [bearerAuth.name]: [] }],
  request: { params: idParam },
  responses: { 200: okJson, 401: errJson },
});

registry.registerPath({
  method: "post",
  path: "/api/events/{id}/registration",
  tags: ["Student"],
  summary: "Register for an event (confirmed or waitlisted)",
  security: [{ [bearerAuth.name]: [] }],
  request: { params: idParam, body: { content: { "application/json": { schema: RegisterInputSchema } } } },
  responses: { 200: okJson, 401: errJson, 404: errJson, 409: errJson, 422: errJson },
});

registry.registerPath({
  method: "delete",
  path: "/api/events/{id}/registration",
  tags: ["Student"],
  summary: "Cancel own registration and promote waitlist",
  security: [{ [bearerAuth.name]: [] }],
  request: { params: idParam },
  responses: { 200: okJson, 401: errJson, 404: errJson, 409: errJson },
});

registry.registerPath({
  method: "get",
  path: "/api/events/{id}/registrations",
  tags: ["Organizer"],
  summary: "List registrants or export CSV (?format=csv)",
  security: [{ [bearerAuth.name]: [] }],
  request: {
    params: idParam,
    query: z.object({ format: z.enum(["json", "csv"]).optional(), q: z.string().optional() }),
  },
  responses: { 200: okJson, 401: errJson, 403: errJson, 404: errJson },
});

registry.registerPath({
  method: "post",
  path: "/api/events/{id}/check-in",
  tags: ["Organizer"],
  summary: "Check in a confirmed ticket",
  security: [{ [bearerAuth.name]: [] }],
  request: { params: idParam, body: { content: { "application/json": { schema: CheckInInputSchema } } } },
  responses: { 200: okJson, 401: errJson, 403: errJson, 404: errJson, 409: errJson, 422: errJson },
});

registry.registerPath({
  method: "get",
  path: "/api/events/{id}/calendar",
  tags: ["Events"],
  summary: "Download .ics calendar invite for an event",
  request: { params: idParam },
  responses: { 200: { description: "iCalendar file" }, 404: errJson },
});

registry.registerPath({
  method: "get",
  path: "/api/me",
  tags: ["Me"],
  summary: "Get current user profile and organizer chapters",
  security: [{ [bearerAuth.name]: [] }],
  responses: { 200: okJson, 401: errJson },
});

registry.registerPath({
  method: "patch",
  path: "/api/me",
  tags: ["Me"],
  summary: "Update current user profile (name, reg_no)",
  security: [{ [bearerAuth.name]: [] }],
  request: { body: { content: { "application/json": { schema: UpdateProfileSchema } } } },
  responses: { 200: okJson, 401: errJson, 409: errJson, 422: errJson },
});

registry.registerPath({
  method: "get",
  path: "/api/me/events",
  tags: ["Me"],
  summary: "List current user's registrations and saved events",
  security: [{ [bearerAuth.name]: [] }],
  responses: { 200: okJson, 401: errJson },
});

registry.registerPath({
  method: "get",
  path: "/api/me/notifications",
  tags: ["Me"],
  summary: "List current user's notifications",
  security: [{ [bearerAuth.name]: [] }],
  responses: { 200: okJson, 401: errJson },
});

registry.registerPath({
  method: "patch",
  path: "/api/me/notifications",
  tags: ["Me"],
  summary: "Mark notifications as read",
  security: [{ [bearerAuth.name]: [] }],
  request: { body: { content: { "application/json": { schema: MarkNotificationsReadSchema } } } },
  responses: { 200: okJson, 401: errJson, 422: errJson },
});

registry.registerPath({
  method: "get",
  path: "/api/admin/overview",
  tags: ["Admin"],
  summary: "Get chapters, profiles, memberships, and all events",
  security: [{ [bearerAuth.name]: [] }],
  responses: { 200: okJson, 401: errJson, 403: errJson },
});

registry.registerPath({
  method: "post",
  path: "/api/admin/chapters",
  tags: ["Admin"],
  summary: "Create a verified campus chapter",
  security: [{ [bearerAuth.name]: [] }],
  responses: { 201: okJson, 401: errJson, 403: errJson, 409: errJson, 422: errJson },
});

registry.registerPath({
  method: "post",
  path: "/api/admin/members",
  tags: ["Admin"],
  summary: "Assign a user as organizer of a chapter",
  security: [{ [bearerAuth.name]: [] }],
  responses: { 201: okJson, 401: errJson, 403: errJson, 422: errJson },
});

registry.registerPath({
  method: "delete",
  path: "/api/admin/members",
  tags: ["Admin"],
  summary: "Remove a user's organizer membership from a chapter",
  security: [{ [bearerAuth.name]: [] }],
  responses: { 200: okJson, 401: errJson, 403: errJson, 422: errJson },
});

export function getOpenApiSpec() {
  const generator = new OpenApiGeneratorV31(registry.definitions);
  return generator.generateDocument({
    openapi: "3.1.0",
    info: {
      title: "CampusFlow API",
      version: "1.0.0",
      description: "VIT campus event discovery, registration, and check-in API.",
    },
    servers: [{ url: "/" }],
  });
}
