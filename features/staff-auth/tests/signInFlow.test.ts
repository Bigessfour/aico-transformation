import { describe, expect, it } from "vitest";
import { viewAfterSignInStep } from "../src/signInFlow";

describe("viewAfterSignInStep", () => {
  it("routes new-password challenge", () => {
    expect(viewAfterSignInStep("CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED")).toBe("newPassword");
  });

  it("routes confirm sign up", () => {
    expect(viewAfterSignInStep("CONFIRM_SIGN_UP")).toBe("confirmSignUp");
  });

  it("returns unsupported for unknown steps", () => {
    expect(viewAfterSignInStep("CONTINUE_SIGN_IN_WITH_TOTP_SETUP")).toBe("unsupported");
  });
});