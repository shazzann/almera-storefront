import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canAccessInsights,
  resolveHighestConsoleRole,
} from "@/lib/admin-config";

describe("admin & staff role helpers", () => {
  it("resolves highest console role from user_roles rows", () => {
    assert.equal(resolveHighestConsoleRole([{ role: "admin" }]), "admin");
    assert.equal(
      resolveHighestConsoleRole([{ role: "staff" }, { role: "admin" }]),
      "admin",
    );
    assert.equal(resolveHighestConsoleRole([{ role: "staff" }]), "staff");
    assert.equal(resolveHighestConsoleRole(["customer", "staff"]), "staff");
    assert.equal(resolveHighestConsoleRole([{ role: "customer" }]), null);
    assert.equal(resolveHighestConsoleRole([]), null);
    assert.equal(resolveHighestConsoleRole(null), null);
  });

  it("permits Insights only for admin role and blocks staff/none", () => {
    assert.equal(canAccessInsights("admin"), true);
    assert.equal(canAccessInsights("staff"), false);
    assert.equal(canAccessInsights(null), false);
    assert.equal(canAccessInsights(undefined), false);
  });
});
