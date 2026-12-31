import { describe, expect, it } from "vitest";
import { isOverdue } from "./dueDate";

describe("isOverdue", () => {
  it("marks past dates overdue", () => {
    expect(isOverdue("2020-01-01", new Date("2025-06-01"))).toBe(true);
  });

  it("does not mark future dates overdue", () => {
    expect(isOverdue("2099-01-01", new Date("2025-06-01"))).toBe(false);
  });
});