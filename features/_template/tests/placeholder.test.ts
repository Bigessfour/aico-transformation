import { describe, expect, it } from "vitest";
import { featurePlaceholder } from "../src/index";

describe("feature template", () => {
  it("exports a placeholder entry", () => {
    expect(featurePlaceholder()).toContain("template");
  });
});