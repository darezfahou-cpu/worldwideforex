import { describe, expect, it } from "vitest";
import { applyReplacement, isEditableWording, normalizeText } from "@/lib/site-text";

describe("tap-to-edit wording rules", () => {
  it("allows ordinary wording", () => {
    expect(isEditableWording("Open your account")).toBe(true);
  });
  it("never edits financial figures, prices or anything with numbers", () => {
    expect(isEditableWording("$10,000.00")).toBe(false);
    expect(isEditableWording("1.08512")).toBe(false);
    expect(isEditableWording("Balance 250 USD")).toBe(false);
  });
  it("never edits email addresses", () => {
    expect(isEditableWording("someone@example.com")).toBe(false);
  });
  it("matches the same wording regardless of spacing", () => {
    expect(normalizeText("  Get\n   Started ")).toBe("Get Started");
  });
  it("keeps surrounding spaces when replacing", () => {
    expect(applyReplacement(" Login ", "Sign in")).toBe(" Sign in ");
  });
});
