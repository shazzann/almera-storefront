import "server-only";
import { resolveHighestConsoleRole, type ConsoleRole } from "@/lib/admin-config";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabase/admin.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ConsoleSession = {
  userId: string;
  email: string;
  role: ConsoleRole;
  mode: "supabase";
};

function parseEnvEmailSet(raw?: string): Set<string> {
  if (!raw) return new Set();
  return new Set(
    raw
      .split(",")
      .map((part) => part.trim().toLowerCase())
      .filter(Boolean),
  );
}

export async function getConsoleRoleForUser(
  userId: string,
  accessToken?: string | null,
): Promise<ConsoleRole | null> {
  if (!isSupabaseAdminConfigured()) return null;
  const supabase = getSupabaseAdmin(accessToken);
  const { data: roleRows, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .in("role", ["admin", "staff"]);
  if (error || !roleRows) return null;
  return resolveHighestConsoleRole(roleRows);
}

export async function assertConsoleAccess(
  accessToken?: string | null,
): Promise<ConsoleSession> {
  if (!isSupabaseAdminConfigured()) {
    throw new Error("Server configuration error: Supabase admin credentials are not configured.");
  }

  let user: { id: string; email?: string } | null = null;

  if (accessToken) {
    const supabase = getSupabaseAdmin(accessToken);
    const { data: userRes, error: userErr } = await supabase.auth.getUser(accessToken);
    if (!userErr && userRes.user) {
      user = userRes.user;
    }
  }

  if (!user) {
    try {
      const serverClient = await createSupabaseServerClient();
      const { data: userRes } = await serverClient.auth.getUser();
      if (userRes?.user) {
        user = userRes.user;
      }
    } catch {
      // no cookie session
    }
  }

  if (!user) {
    throw new Error("Unauthorized: Sign in with an authorized Almera account.");
  }

  const userEmail = (user.email ?? "").trim().toLowerCase();
  const role = await getConsoleRoleForUser(user.id, accessToken);

  if (!role) {
    throw new Error("Forbidden: Admin or staff role required in user_roles.");
  }

  if (role === "admin") {
    const allowedAdmins = new Set([
      ...parseEnvEmailSet(process.env.ADMIN_EMAILS),
      ...parseEnvEmailSet(process.env.ADMIN_EMAIL),
    ]);
    if (allowedAdmins.size > 0 && !allowedAdmins.has(userEmail)) {
      throw new Error("Forbidden: Account is not listed in ADMIN_EMAILS.");
    }
  }

  // Enforce AAL2 (TOTP Multi-Factor Authentication) when ENFORCE_ADMIN_MFA="true"
  if (process.env.ENFORCE_ADMIN_MFA === "true" && accessToken) {
    const supabase = getSupabaseAdmin(accessToken);
    const { data: claims } = await supabase.auth.getClaims(accessToken);
    if (claims?.claims?.aal !== "aal2") {
      throw new Error("Admin access requires multi-factor authentication (AAL2).");
    }
  }

  return {
    userId: user.id,
    email: userEmail,
    role,
    mode: "supabase",
  };
}

export async function assertAdmin(accessToken?: string | null): Promise<ConsoleSession> {
  const session = await assertConsoleAccess(accessToken);
  if (session.role !== "admin") {
    throw new Error("Forbidden: Admin access is required.");
  }
  return session;
}

export async function logAuditEvent(params: {
  userId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
  accessToken?: string | null;
}): Promise<void> {
  if (!isSupabaseAdminConfigured()) return;
  try {
    const supabase = getSupabaseAdmin(params.accessToken);
    await supabase.from("audit_log").insert({
      user_id: params.userId,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      details: params.details ?? {},
    });
  } catch (err) {
    console.error("[audit_log] Failed to record audit event:", err);
  }
}
