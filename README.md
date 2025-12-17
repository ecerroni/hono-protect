# hono-protect

A middleware wrapper for Hono that allows you to compose authorization guards using Boolean logic (AND, OR, NOT).

It solves the problem of complex permission requirements (e.g., "User must be Admin OR (Moderator AND Editor)") by treating standard Hono middlewares as composable boolean checks.

## Installation

```bash
npm install @ric0/hono-protect
```

```bash
yarn add @ric0/hono-protect
```

## Usage

Import the `protect` wrapper and logic helpers.

```typescript
import { Hono } from "hono";
import { protect, and, or, not } from "@ric0/hono-protect";
import { isUser, isAdmin, isModerator, isSuspended } from "./middleware/guards";

const app = new Hono();

// AND logic (Default behavior, but explicit here)
// User must be authenticated AND have admin role
app.get(
  "/admin",
  protect(and(isUser, isAdmin), (c) => {
    return c.text("Welcome Admin");
  })
);

// OR logic
// User can be either an Admin OR a Moderator
app.get(
  "/manage",
  protect(or(isAdmin, isModerator), (c) => {
    return c.text("Management Dashboard");
  })
);

// NOT logic
// User must NOT be suspended
app.get(
  "/community",
  protect(not(isSuspended), (c) => {
    return c.text("Community Area");
  })
);

// Complex Nesting
// Must be a User AND (either Admin OR Moderator)
app.get(
  "/audit",
  protect(and(isUser, or(isAdmin, isModerator)), (c) => c.text("Audit Log"))
);
```

## Writing Guard Middlewares

This library is designed to work with standard Hono middleware patterns. Your guard functions should follow the "Throw to Fail" pattern to ensure errors bubble up correctly through the logic engine.

1. **Pass**: Call `await next()`.
2. **Fail**: Throw an `HTTPException` (recommended) or return a `Response`.

```typescript
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";

export const isAdmin = createMiddleware(async (c, next) => {
  const user = c.get("user");

  if (!user || !user.roles.includes("admin")) {
    throw new HTTPException(403, { message: "Forbidden: Admins only" });
  }

  await next();
});
```

## API Reference

### protect(rule, handler)

Wraps a Hono handler with the defined logic rule.

### and(...rules)

Passes only if **all** provided rules pass. Execution stops at the first failure.

### or(...rules)

Passes if **at least one** provided rule passes. Execution stops at the first success.

### not(rule)

Inverts the result of the rule. Passes if the rule fails; fails if the rule passes.

## Error Handling

If a guard fails by throwing an `HTTPException`, `hono-protect` will bubble that exception up. You can handle the response format using `app.onError`.

```typescript
app.onError((err, c) => {
  if (err instanceof HTTPException) {
    return c.json({ error: err.message }, err.status);
  }
  return c.json({ error: "Internal Server Error" }, 500);
});
```

## License

MIT
