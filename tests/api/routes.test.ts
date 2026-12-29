import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

import { describe, it, expect } from "vitest";
import { getOpenApiSpec } from "@/lib/openapi";

describe("OpenAPI & API contract", () => {
  it("documents every required API path in /api/openapi.json", () => {
    const spec = getOpenApiSpec();
    const paths = Object.keys(spec.paths ?? {});

    const required = [
      "/api/events",
      "/api/events/{id}",
      "/api/events/{id}/publish",
      "/api/events/{id}/cancel",
      "/api/events/{id}/save",
      "/api/events/{id}/registration",
      "/api/events/{id}/registrations",
      "/api/events/{id}/check-in",
      "/api/events/{id}/calendar",
      "/api/me",
      "/api/me/events",
      "/api/me/notifications",
    ];

    for (const p of required) {
      expect(paths).toContain(p);
    }
  });
});
