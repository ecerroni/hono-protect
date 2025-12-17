import type { Context, Handler, Next } from "hono";
import { HTTPException } from "hono/http-exception";

type AuthMiddleware = (c: Context, next: Next) => Promise<Response | void>;

type Rule = AuthMiddleware | LogicRule;

interface LogicRule {
  type: "AND" | "OR" | "NOT";
  rules: Rule[];
}

export const and = (...rules: Rule[]): LogicRule => ({
  type: "AND",
  rules,
});

export const or = (...rules: Rule[]): LogicRule => ({
  type: "OR",
  rules,
});

export const not = (rule: Rule): LogicRule => ({
  type: "NOT",
  rules: [rule],
});

async function evaluate(c: Context, rule: Rule): Promise<unknown | null> {
  if (typeof rule === "function") {
    let passed = false;

    const spyNext: Next = async () => {
      passed = true;
    };

    try {
      const result = await rule(c, spyNext);

      if (result instanceof Response) {
        return result;
      }

      if (passed) {
        return null;
      }

      return new HTTPException(401, { message: "Unauthorized" });
    } catch (e) {
      return e;
    }
  }

  if (rule.type === "AND") {
    for (const subRule of rule.rules) {
      const error = await evaluate(c, subRule);
      if (error) return error;
    }
    return null;
  }

  if (rule.type === "OR") {
    let lastError: unknown = new HTTPException(401, {
      message: "Unauthorized",
    });

    for (const subRule of rule.rules) {
      const error = await evaluate(c, subRule);
      if (!error) return null;
      lastError = error;
    }

    return lastError;
  }

  if (rule.type === "NOT") {
    const subRule = rule.rules[0];
    const error = await evaluate(c, subRule);

    if (error) {
      return null;
    }
    return new HTTPException(403, { message: "Forbidden" });
  }

  return new HTTPException(500, { message: "Invalid logic configuration" });
}

export const protect = <H extends Handler<any, any, any, any>>(
  rule: Rule,
  handler: H
): H => {
  const protectedHandler: Handler = async (c: Context, next: Next) => {
    const result = await evaluate(c, rule);

    if (result) {
      if (result instanceof Response) {
        return result;
      }
      throw result;
    }

    return handler(c, next);
  };

  return protectedHandler as unknown as H;
};
