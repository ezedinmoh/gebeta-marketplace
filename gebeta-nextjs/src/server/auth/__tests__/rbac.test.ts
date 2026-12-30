import { describe, expect, it } from "vitest";
import { hasPermission, isStaff } from "../rbac";

describe("server RBAC", () => {
  it("grants super_admin full access", () => {
    expect(hasPermission(["super_admin"], "delete", "roles")).toBe(true);
    expect(hasPermission(["super_admin"], "view", "health")).toBe(true);
    expect(isStaff(["super_admin"])).toBe(true);
  });

  it("denies customer dashboard permissions", () => {
    expect(hasPermission(["customer"], "view", "dashboard")).toBe(false);
    expect(hasPermission(["customer"], "update", "orders")).toBe(false);
    expect(isStaff(["customer"])).toBe(false);
  });

  it("scopes seller permissions and supports multi-role users", () => {
    expect(hasPermission(["customer", "seller"], "create", "products")).toBe(true);
    expect(hasPermission(["customer", "seller"], "view", "roles")).toBe(false);
    expect(isStaff(["customer", "seller"])).toBe(true);
  });

  it("scopes delivery partner permissions", () => {
    expect(hasPermission(["delivery"], "update", "deliveries")).toBe(true);
    expect(hasPermission(["delivery"], "create", "products")).toBe(false);
    expect(isStaff(["delivery"])).toBe(true);
  });

  it("scopes manager permissions", () => {
    expect(hasPermission(["manager"], "refund", "finance")).toBe(true);
    expect(hasPermission(["manager"], "view", "roles")).toBe(false);
    expect(isStaff(["manager"])).toBe(true);
  });
});
