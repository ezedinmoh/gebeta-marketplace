import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../password";

describe("password hashing (scrypt)", () => {
  it("hashes passwords with random salts and verifies correctly", () => {
    const hash1 = hashPassword("Gebeta2026!");
    const hash2 = hashPassword("Gebeta2026!");

    expect(hash1).toMatch(/^scrypt:[0-9a-f]+:[0-9a-f]+$/);
    expect(hash1).not.toBe(hash2);
    expect(verifyPassword("Gebeta2026!", hash1)).toBe(true);
    expect(verifyPassword("Gebeta2026!", hash2)).toBe(true);
  });

  it("rejects wrong passwords and malformed hashes", () => {
    const hash = hashPassword("CorrectHorseBattery");
    expect(verifyPassword("WrongPassword", hash)).toBe(false);
    expect(verifyPassword("CorrectHorseBattery", "plaintext")).toBe(false);
    expect(verifyPassword("CorrectHorseBattery", "scrypt:bad:hash")).toBe(false);
  });
});
