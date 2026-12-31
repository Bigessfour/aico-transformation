import { useState, type FormEvent } from "react";
import { ButtonComponent } from "@syncfusion/ej2-react-buttons";
import { TextBoxComponent } from "@syncfusion/ej2-react-inputs";
import "@syncfusion/ej2-tailwind3-theme/styles/button/index.css";
import "@syncfusion/ej2-tailwind3-theme/styles/input/index.css";
import "@syncfusion/ej2-tailwind3-theme/styles/textbox/index.css";
import "@syncfusion/ej2-tailwind3-theme/styles/check-box/index.css";
import { AuthPageShell } from "./blocks/AuthPageShell";
import { viewAfterSignInStep, type StaffAuthView } from "./signInFlow";

export interface StaffAuthFlowActions {
  signInStaff: (username: string, password: string) => Promise<{ isSignedIn: boolean; nextStep?: string }>;
  confirmNewPassword: (newPassword: string) => Promise<void>;
  confirmSignUpCode: (username: string, code: string) => Promise<void>;
  requestPasswordReset: (username: string) => Promise<void>;
  confirmPasswordReset: (username: string, code: string, newPassword: string) => Promise<void>;
}

export interface StaffAuthFlowProps {
  actions: StaffAuthFlowActions;
}

function BackToSignIn({ onClick }: { onClick: () => void }) {
  return (
    <span className="flex items-center justify-center gap-2">
      <p className="text-center text-gray-900 dark:text-white">Return to</p>
      <button
        type="button"
        className="text-primary-600 dark:text-primary-400 font-medium text-base p-0 bg-transparent border-0 cursor-pointer"
        onClick={onClick}
      >
        Sign in
      </button>
    </span>
  );
}

function ErrorBanner({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p className="text-sm text-red-600 dark:text-red-400 mb-4" role="alert">
      {message}
    </p>
  );
}

export function StaffAuthFlow({ actions }: StaffAuthFlowProps) {
  const [view, setView] = useState<StaffAuthView>("signIn");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmationCode, setConfirmationCode] = useState("");
  const [pendingUsername, setPendingUsername] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const resetMessages = () => {
    setError("");
    setInfo("");
  };

  const onSignIn = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const result = await actions.signInStaff(username, password);
      if (result.isSignedIn) return;
      const step = result.nextStep ?? "";
      const next = viewAfterSignInStep(step);
      if (next === "unsupported") {
        setError(`Sign-in requires an additional step (${step}). Contact an administrator.`);
        return;
      }
      setPendingUsername(username);
      setView(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  };

  const onNewPassword = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      await actions.confirmNewPassword(newPassword);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not set new password");
    } finally {
      setBusy(false);
    }
  };

  const onConfirmSignUp = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      await actions.confirmSignUpCode(pendingUsername || username, confirmationCode);
      setView("signIn");
      setInfo("Email confirmed. Sign in with your password.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Confirmation failed");
    } finally {
      setBusy(false);
    }
  };

  const onForgotPassword = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      await actions.requestPasswordReset(username);
      setPendingUsername(username);
      setView("resetPassword");
      setInfo("If an account exists for that email, a verification code was sent.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start password reset");
    } finally {
      setBusy(false);
    }
  };

  const onResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      await actions.confirmPasswordReset(
        pendingUsername || username,
        confirmationCode,
        newPassword,
      );
      setView("signIn");
      setInfo("Password updated. Sign in with your new password.");
      setPassword("");
      setNewPassword("");
      setConfirmationCode("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password reset failed");
    } finally {
      setBusy(false);
    }
  };

  if (view === "newPassword") {
    return (
      <AuthPageShell
        title="Set a new password"
        subtitle="Your administrator created this account. Choose a new password to finish signing in."
      >
        <form onSubmit={onNewPassword}>
          <ErrorBanner message={error} />
          <div className="mb-4">
            <label className="block mb-1 text-sm font-medium text-gray-700 dark:text-gray-300">
              New password
            </label>
            <TextBoxComponent
              cssClass="e-bigger"
              type="password"
              placeholder="New password"
              floatLabelType="Never"
              value={newPassword}
              change={(e) => setNewPassword(e.value ?? "")}
            />
          </div>
          <div className="e-bigger">
            <ButtonComponent
              className="w-full e-primary"
              content={busy ? "Saving…" : "Continue"}
              type="submit"
              disabled={busy}
            />
          </div>
        </form>
      </AuthPageShell>
    );
  }

  if (view === "confirmSignUp") {
    return (
      <AuthPageShell
        title="Confirm your email"
        subtitle={`Enter the verification code sent to ${pendingUsername || username}.`}
      >
        <form onSubmit={onConfirmSignUp}>
          <ErrorBanner message={error} />
          <div className="mb-4">
            <label className="block mb-1 text-sm font-medium text-gray-700 dark:text-gray-300">
              Verification code
            </label>
            <TextBoxComponent
              cssClass="e-bigger"
              placeholder="Code"
              floatLabelType="Never"
              value={confirmationCode}
              change={(e) => setConfirmationCode(e.value ?? "")}
            />
          </div>
          <div className="e-bigger">
            <ButtonComponent
              className="w-full e-primary"
              content={busy ? "Confirming…" : "Confirm"}
              type="submit"
              disabled={busy}
            />
          </div>
        </form>
        <BackToSignIn onClick={() => setView("signIn")} />
      </AuthPageShell>
    );
  }

  if (view === "forgotPassword") {
    return (
      <AuthPageShell
        title="Forgot password?"
        subtitle="Enter your email address and we'll send a verification code to reset your password."
        footer={<BackToSignIn onClick={() => setView("signIn")} />}
      >
        <form onSubmit={onForgotPassword}>
          <ErrorBanner message={error} />
          <div className="mb-4">
            <label className="block text-sm mb-1 font-medium text-gray-700 dark:text-gray-300">
              Email
            </label>
            <TextBoxComponent
              cssClass="e-bigger"
              type="email"
              placeholder="Email"
              floatLabelType="Never"
              value={username}
              change={(e) => setUsername(e.value ?? "")}
            />
          </div>
          <div className="e-bigger">
            <ButtonComponent
              className="w-full e-primary"
              content={busy ? "Sending…" : "Send verification code"}
              type="submit"
              disabled={busy}
            />
          </div>
        </form>
      </AuthPageShell>
    );
  }

  if (view === "resetPassword") {
    return (
      <AuthPageShell
        title="Reset password"
        subtitle={`Enter the code from your email and a new password for ${pendingUsername || username}.`}
        footer={<BackToSignIn onClick={() => setView("signIn")} />}
      >
        <form onSubmit={onResetPassword}>
          <ErrorBanner message={error} />
          {info ? <p className="text-sm text-gray-700 dark:text-gray-300 mb-4">{info}</p> : null}
          <div className="mb-4">
            <label className="block text-sm mb-1 font-medium text-gray-700 dark:text-gray-300">
              Verification code
            </label>
            <TextBoxComponent
              cssClass="e-bigger"
              placeholder="Code"
              floatLabelType="Never"
              value={confirmationCode}
              change={(e) => setConfirmationCode(e.value ?? "")}
            />
          </div>
          <div className="mb-4">
            <label className="block text-sm mb-1 font-medium text-gray-700 dark:text-gray-300">
              New password
            </label>
            <TextBoxComponent
              cssClass="e-bigger"
              type="password"
              placeholder="New password"
              floatLabelType="Never"
              value={newPassword}
              change={(e) => setNewPassword(e.value ?? "")}
            />
          </div>
          <div className="e-bigger">
            <ButtonComponent
              className="w-full e-primary"
              content={busy ? "Updating…" : "Update password"}
              type="submit"
              disabled={busy}
            />
          </div>
        </form>
      </AuthPageShell>
    );
  }

  return (
    <AuthPageShell
      title="Sign in"
      subtitle="Staff accounts are created by administrators. Sign in to use CodeBuddy on tickets."
    >
      <form onSubmit={onSignIn}>
        <ErrorBanner message={error} />
        {info ? <p className="text-sm text-gray-700 dark:text-gray-300 mb-4">{info}</p> : null}
        <div className="mb-4">
          <label className="block mb-1 text-sm font-medium text-gray-700 dark:text-gray-300">Email</label>
          <TextBoxComponent
            cssClass="e-bigger"
            type="email"
            placeholder="Email"
            floatLabelType="Never"
            value={username}
            change={(e) => setUsername(e.value ?? "")}
          />
        </div>
        <div className="mb-5 relative">
          <label className="block mb-1 text-sm font-medium text-gray-700 dark:text-gray-300">
            Password
          </label>
          <TextBoxComponent
            cssClass="e-bigger"
            type="password"
            placeholder="Password"
            floatLabelType="Never"
            value={password}
            change={(e) => setPassword(e.value ?? "")}
          />
        </div>
        <div className="flex items-center justify-end mb-6">
          <button
            type="button"
            className="text-primary-600 dark:text-primary-400 font-medium text-base bg-transparent border-0 cursor-pointer p-0"
            onClick={() => {
              resetMessages();
              setView("forgotPassword");
            }}
          >
            Forgot password?
          </button>
        </div>
        <div className="e-bigger">
          <ButtonComponent
            className="w-full e-primary"
            content={busy ? "Signing in…" : "Sign in"}
            type="submit"
            disabled={busy}
          />
        </div>
      </form>
    </AuthPageShell>
  );
}