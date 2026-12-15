import { describe, expect, it } from "vitest";
import { registrationSchema } from "@/lib/registration";
describe("Registration details", () => {
  it("requires full name, phone number and country", () => {
    expect(registrationSchema.safeParse({ full_name: "Ada Lovelace", phone: "+44 20 7946 0958", country: "United Kingdom" }).success).toBe(true);
    expect(registrationSchema.safeParse({ full_name: "", phone: "+44 20 7946 0958", country: "UK" }).success).toBe(false);
    expect(registrationSchema.safeParse({ full_name: "Ada", phone: "abc", country: "UK" }).success).toBe(false);
    expect(registrationSchema.safeParse({ full_name: "Ada", phone: "+44 20 7946 0958", country: "" }).success).toBe(false);
  });
});
