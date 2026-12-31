import { useState, type FormEvent, type ReactNode } from "react";
import { useStaffAuth } from "./StaffAuthContext";
import "./StaffAuthGate.css";

export function StaffAuthGate({ children }: { children: ReactNode }) {
  const { authEnabled, loading, email, signInStaff, signOutStaff } = useStaffAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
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
    const onSubmit = async (e: FormEvent) => {
      e.preventDefault();
      setError("");
      try {
        await signInStaff({ username, password });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Sign-in failed");
      }
    };
    return (
      <div className="auth-gate">
        <form className="auth-form" onSubmit={onSubmit}>
          <h2>Staff sign-in</h2>
          <p>
            Use your staff Cognito account. For production, add IAM Identity Center SAML the same way as
            the Certification Study Helper (separate user pool).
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