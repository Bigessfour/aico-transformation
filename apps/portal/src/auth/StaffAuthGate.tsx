import { useState, type FormEvent, type ReactNode } from "react";
import { useStaffAuth } from "./StaffAuthContext";
import "./StaffAuthGate.css";

type ChallengeMode = "signIn" | "newPassword" | "confirmSignUp";

export function StaffAuthGate({ children }: { children: ReactNode }) {
  const { authEnabled, loading, email, signInStaff, confirmNewPassword, confirmSignUpCode, signOutStaff } =
    useStaffAuth();
  const [mode, setMode] = useState<ChallengeMode>("signIn");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmationCode, setConfirmationCode] = useState("");
  const [pendingUsername, setPendingUsername] = useState("");
  const [error, setError] = useState("");

  if (!authEnabled) {
    return (
      <>
        <div className="auth-disabled-banner">
          Staff sign-in is disabled in this build (local / placeholder Amplify outputs). CodeBuddy API
          calls require a deployed Amplify backend.
        </div>
        {children}
      </>
    );
  }

  if (loading) {
    return <div className="auth-loading">Checking staff session…</div>;
  }

  if (!email) {
    const onSignIn = async (e: FormEvent) => {
      e.preventDefault();
      setError("");
      try {
        const result = await signInStaff({ username, password });
        if (result.isSignedIn) return;
        const step = result.nextStep.signInStep;
        if (step === "CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED") {
          setPendingUsername(username);
          setMode("newPassword");
          return;
        }
        if (step === "CONFIRM_SIGN_UP") {
          setPendingUsername(username);
          setMode("confirmSignUp");
          return;
        }
        setError(`Sign-in requires an additional step (${step}). Contact an administrator.`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Sign-in failed");
      }
    };

    const onNewPassword = async (e: FormEvent) => {
      e.preventDefault();
      setError("");
      try {
        await confirmNewPassword(newPassword);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not set new password");
      }
    };

    const onConfirmSignUp = async (e: FormEvent) => {
      e.preventDefault();
      setError("");
      try {
        await confirmSignUpCode(pendingUsername || username, confirmationCode);
        setMode("signIn");
        setError("Email confirmed. Sign in with your password.");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Confirmation failed");
      }
    };

    if (mode === "newPassword") {
      return (
        <div className="auth-gate">
          <form className="auth-form" onSubmit={onNewPassword}>
            <h2>Set a new password</h2>
            <p>Your administrator created this account. Choose a new password to finish signing in.</p>
            <label>
              New password
              <input
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </label>
            {error ? <p className="auth-error">{error}</p> : null}
            <button type="submit">Continue</button>
          </form>
        </div>
      );
    }

    if (mode === "confirmSignUp") {
      return (
        <div className="auth-gate">
          <form className="auth-form" onSubmit={onConfirmSignUp}>
            <h2>Confirm your email</h2>
            <p>Enter the verification code sent to {pendingUsername || username}.</p>
            <label>
              Code
              <input value={confirmationCode} onChange={(e) => setConfirmationCode(e.target.value)} required />
            </label>
            {error ? <p className="auth-error">{error}</p> : null}
            <button type="submit">Confirm</button>
          </form>
        </div>
      );
    }

    return (
      <div className="auth-gate">
        <form className="auth-form" onSubmit={onSignIn}>
          <h2>Staff sign-in</h2>
          <p>
            Accounts are created by administrators (no public self-registration). Add IAM Identity Center SAML
            in Cognito when ready, matching the Study Helper pattern.
          </p>
          <label>
            Email
            <input
              type="email"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          {error ? <p className="auth-error">{error}</p> : null}
          <button type="submit">Sign in</button>
        </form>
      </div>
    );
  }

  return (
    <>
      <header className="auth-bar">
        <span>Signed in as {email}</span>
        <button type="button" onClick={() => void signOutStaff()}>
          Sign out
        </button>
      </header>
      {children}
    </>
  );
}