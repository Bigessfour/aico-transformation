import type { ReactNode } from "react";
import { StaffAuthFlow } from "@aico/feature-staff-auth";
import { useStaffAuth } from "./StaffAuthContext";
import { ButtonComponent } from "@syncfusion/ej2-react-buttons";
import ThemeToggle from "../components/ThemeToggle";
import "./StaffAuthGate.css";

export function StaffAuthGate({ children }: { children: ReactNode }) {
  const {
    authEnabled,
    loading,
    email,
    signInStaff,
    confirmNewPassword,
    confirmSignUpCode,
    requestPasswordReset,
    confirmPasswordReset,
  } = useStaffAuth();

  if (!authEnabled) {
    return (
      <>
        <div className="auth-disabled-banner">
          Staff sign-in is disabled in this build (missing VITE_COGNITO_* / VITE_CODEBUDDY_API_URL). Set those env
          vars for local dev or with Amplify Gen3{" "}
          <code>var set</code> after deploying the CDK backend.
        </div>
        {children}
      </>
    );
  }

  if (loading) {
    return <div className="auth-loading">Checking staff session…</div>;
  }

  if (!email) {
    return (
      <>
        <div className="auth-theme-toggle">
          <ThemeToggle />
        </div>
        <StaffAuthFlow
          actions={{
            signInStaff,
            confirmNewPassword,
            confirmSignUpCode,
            requestPasswordReset,
            confirmPasswordReset,
          }}
        />
      </>
    );
  }

  return (
    <>
      {children}
    </>
  );
}
/** Signed-in identity + sign out, rendered inside the app top bar (one shell, not a second bar). */
export function StaffSessionControls() {
  const { authEnabled, email, signOutStaff } = useStaffAuth();
  if (!authEnabled || !email) return null;
  return (
    <div className="auth-session">
      <span className="auth-session-avatar" aria-hidden="true">
        {email.slice(0, 1).toUpperCase()}
      </span>
      <span className="auth-session-email" title={email}>
        {email}
      </span>
      <ButtonComponent cssClass="e-small e-outline auth-session-signout" content="Sign out" onClick={() => void signOutStaff()} />
    </div>
  );
}
