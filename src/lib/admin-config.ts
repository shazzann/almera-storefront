export type ConsoleRole = "admin" | "staff";

export function resolveHighestConsoleRole(
  roles?: ReadonlyArray<{ role?: string | null } | string> | null,
): ConsoleRole | null {
  if (!roles || roles.length === 0) return null;
  const set = new Set(
    roles
      .map((entry) => (typeof entry === "string" ? entry : entry?.role))
      .filter((r): r is string => typeof r === "string"),
  );
  if (set.has("admin")) return "admin";
  if (set.has("staff")) return "staff";
  return null;
}

export function canAccessInsights(role?: ConsoleRole | null): boolean {
  return role === "admin";
}
