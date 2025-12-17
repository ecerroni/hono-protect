import type { Context, Next } from "hono";
import { HTTPException } from "hono/http-exception";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { and, not, or, protect } from "../src/index";

const createMockContext = () =>
  ({
    text: vi.fn((msg, status) => new Response(msg, { status })),
    json: vi.fn(),
    req: {
      header: vi.fn(),
    },
  }) as unknown as Context;

const createMockNext = () => vi.fn() as Next;
const targetHandler = vi.fn(async (c, next) => c.text("Success"));

const allow = async (c: Context, next: Next) => {
  await next();
};

const denyThrow = async (c: Context, next: Next) => {
  const isAllowed = false;
  if (!isAllowed) {
    throw new HTTPException(401, { message: "Denied by Throw" });
  }
  await next();
};

const denyResponse = async (c: Context, next: Next) =>
  c.text("Denied by Response", 403);

const denySilent = async (c: Context, next: Next) => {};

describe("protect() Middleware Logic", () => {
  let c: Context;
  let next: Next;

  beforeEach(() => {
    vi.clearAllMocks();
    c = createMockContext();
    next = createMockNext();
  });

  describe("Single Rule", () => {
    it("should execute handler if middleware calls next()", async () => {
      const protectedRoute = protect(allow, targetHandler);
      await protectedRoute(c, next);
      expect(targetHandler).toHaveBeenCalled();
    });

    it("should THROW if middleware throws HTTPException", async () => {
      const protectedRoute = protect(denyThrow, targetHandler);
      await expect(protectedRoute(c, next)).rejects.toThrow("Denied by Throw");
      expect(targetHandler).not.toHaveBeenCalled();
    });

    it("should Return Response if middleware returns Response", async () => {
      const protectedRoute = protect(denyResponse, targetHandler);
      const result = await protectedRoute(c, next);
      expect(result).toBeInstanceOf(Response);
      expect(targetHandler).not.toHaveBeenCalled();
    });

    it("should THROW 401 if middleware does nothing", async () => {
      const protectedRoute = protect(denySilent, targetHandler);
      await expect(protectedRoute(c, next)).rejects.toThrow("Unauthorized");
      expect(targetHandler).not.toHaveBeenCalled();
    });
  });

  describe("AND Logic", () => {
    it("should PASS if ALL rules pass", async () => {
      const protectedRoute = protect(and(allow, allow), targetHandler);
      await protectedRoute(c, next);
      expect(targetHandler).toHaveBeenCalled();
    });

    it("should FAIL if the FIRST rule fails", async () => {
      const protectedRoute = protect(and(denyThrow, allow), targetHandler);
      await expect(protectedRoute(c, next)).rejects.toThrow("Denied by Throw");
    });

    it("should FAIL if the SECOND rule fails", async () => {
      const protectedRoute = protect(and(allow, denyThrow), targetHandler);
      await expect(protectedRoute(c, next)).rejects.toThrow("Denied by Throw");
    });
  });

  describe("OR Logic", () => {
    it("should PASS if the FIRST rule passes", async () => {
      const protectedRoute = protect(or(allow, denyThrow), targetHandler);
      await protectedRoute(c, next);
      expect(targetHandler).toHaveBeenCalled();
    });

    it("should PASS if the SECOND rule passes", async () => {
      const protectedRoute = protect(or(denyThrow, allow), targetHandler);
      await protectedRoute(c, next);
      expect(targetHandler).toHaveBeenCalled();
    });

    it("should FAIL if ALL rules fail", async () => {
      const denySpecific = async () => {
        throw new HTTPException(402, { message: "Payment Required" });
      };
      const protectedRoute = protect(
        or(denyThrow, denySpecific),
        targetHandler
      );
      await expect(protectedRoute(c, next)).rejects.toThrow("Payment Required");
    });
  });

  describe("NOT Logic", () => {
    it("should PASS if the inner rule FAILS", async () => {
      const protectedRoute = protect(not(denyThrow), targetHandler);
      await protectedRoute(c, next);
      expect(targetHandler).toHaveBeenCalled();
    });

    it("should FAIL if the inner rule PASSES", async () => {
      const protectedRoute = protect(not(allow), targetHandler);
      await expect(protectedRoute(c, next)).rejects.toThrow("Forbidden");
    });
  });

  describe("Complex Nesting", () => {
    it("should handle nested AND/OR/NOT", async () => {
      const rule = and(allow, or(allow, denyThrow));
      const protectedRoute = protect(rule, targetHandler);
      await protectedRoute(c, next);
      expect(targetHandler).toHaveBeenCalled();
    });
  });
});
