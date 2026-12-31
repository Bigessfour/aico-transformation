import type { ReactNode } from "react";
import { StaffAuthFlow } from "@aico/feature-staff-auth";
import { useStaffAuth } from "./StaffAuthContext";
import { ButtonComponent } from "@syncfusion/ej2-react-buttons";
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
    signOutStaff,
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
      <StaffAuthFlow
        actions={{
          signInStaff,
          confirmNewPassword,
          confirmSignUpCode,
          requestPasswordReset,
          confirmPasswordReset,
        }}
      />
    );
  }

  return (
    <>
      <header className="auth-bar">
        <span>Signed in as {email}</span>
        <ButtonComponent cssClass="e-small e-outline" content="Sign out" onClick={() => void signOutStaff()} />
      </header>
      {children}
    </>
  );
}