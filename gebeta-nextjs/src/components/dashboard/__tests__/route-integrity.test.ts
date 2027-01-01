import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { modules } from "../config";
import { can, staffRole } from "@/services/dashboard/policy";

const DASHBOARD_APP_DIR = path.resolve(process.cwd(), "src/app/dashboard");

function collectPageFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectPageFiles(full));
    } else if (entry.name === "page.tsx") {
      results.push(full);
    }
  }
  return results.sort();
}

describe("dashboard route integrity", () => {
  const pageFiles = collectPageFiles(DASHBOARD_APP_DIR);

  it("discovers all 48 dashboard page.tsx files", () => {
    expect(pageFiles.length).toBe(48);
  });

  it("has ZERO self-recursive <Page /> wrappers", () => {
    const recursive: string[] = [];
    for (const file of pageFiles) {
      const content = fs.readFileSync(file, "utf8");
      if (/return\s*<Page\s*\/>/.test(content)) {
        recursive.push(path.relative(process.cwd(), file));
      }
    }
    expect(recursive).toEqual([]);
  });

  it("every dashboard route renders DashboardHome, ModulePage, or DetailPage", () => {
    const invalid: string[] = [];
    for (const file of pageFiles) {
      const content = fs.readFileSync(file, "utf8");
      const ok =
        content.includes("<DashboardHome") ||
        content.includes("<ModulePage") ||
        content.includes("<DetailPage");
      if (!ok) {
        invalid.push(path.relative(process.cwd(), file));
      }
    }
    expect(invalid).toEqual([]);
  });

  it("every dynamic [id] route passes the id param to DetailPage", () => {
    const dynamicPages = pageFiles.filter((f) => f.includes("[id]"));
    expect(dynamicPages.length).toBe(5);
    for (const file of dynamicPages) {
      const content = fs.readFileSync(file, "utf8");
      expect(content).toContain("useParams");
      expect(content).toContain("<DetailPage");
      expect(content).toContain("id={id}");
    }
  });

  it("every sidebar module path maps to an existing page.tsx file", () => {
    const missing: string[] = [];
    for (const mod of modules) {
      const rel = mod.path.replace(/^\/dashboard\/?/, "");
      const target = rel
        ? path.join(DASHBOARD_APP_DIR, rel, "page.tsx")
        : path.join(DASHBOARD_APP_DIR, "page.tsx");
      if (!fs.existsSync(target)) {
        missing.push(`${mod.id} -> ${mod.path}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe("dashboard role permission enforcement", () => {
  it("grants super_admin platform management access", () => {
    expect(can("super_admin", "view", "roles")).toBe(true);
    expect(can("super_admin", "view", "health")).toBe(true);
    expect(can("super_admin", "view", "businesses")).toBe(true);
    expect(can("super_admin", "view", "orders")).toBe(true);
  });

  it("denies manager super_admin-only resources", () => {
    expect(can("manager", "view", "roles")).toBe(false);
    expect(can("manager", "view", "health")).toBe(false);
    expect(can("manager", "view", "integrations")).toBe(false);
  });

  it("scopes seller away from platform-wide team/roles/delivery board", () => {
    expect(can("seller", "view", "products")).toBe(true);
    expect(can("seller", "view", "orders")).toBe(true);
    expect(can("seller", "view", "roles")).toBe(false);
    expect(can("seller", "view", "team")).toBe(false);
    expect(can("seller", "view", "delivery")).toBe(false);
  });

  it("scopes delivery partner strictly to personal delivery views", () => {
    expect(can("delivery", "view", "deliveries")).toBe(true);
    expect(can("delivery", "view", "earnings")).toBe(true);
    expect(can("delivery", "view", "roles")).toBe(false);
    expect(can("delivery", "view", "finance")).toBe(false);
    expect(can("delivery", "view", "businesses")).toBe(false);
  });

  it("resolves staffRole precedence cleanly for multi-role accounts", () => {
    expect(staffRole(["customer"])).toBeNull();
    expect(staffRole(["customer", "seller"])).toBe("seller");
    expect(staffRole(["seller", "manager"])).toBe("manager");
    expect(staffRole(["manager", "super_admin"])).toBe("super_admin");
  });
});
