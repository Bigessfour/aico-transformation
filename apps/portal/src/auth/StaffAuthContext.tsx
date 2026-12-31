import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  confirmSignIn,
  confirmSignUp,
  fetchAuthSession,
  getCurrentUser,
  signIn,
  signOut,
  type SignInInput,
  type SignInOutput,
} from "aws-amplify/auth";
import { configureAmplify, isAuthEnabled } from "../amplify/configure";

interface StaffAuthContextValue {
  authEnabled: boolean;
  loading: boolean;
  email: string | null;
  signInStaff: (input: SignInInput) => Promise<SignInOutput>;
  confirmNewPassword: (newPassword: string) => Promise<void>;
  confirmSignUpCode: (username: string, code: string) => Promise<void>;
  signOutStaff: () => Promise<void>;
  getAuthHeaders: () => Promise<Record<string, string>>;
  refreshSignedInEmail: () => Promise<void>;
}

const StaffAuthContext = createContext<StaffAuthContextValue | null>(null);

async function loadEmail(): Promise<string> {
  const user = await getCurrentUser();
  return user.signInDetails?.loginId ?? user.username;
}

export function StaffAuthProvider({ children }: { children: ReactNode }) {
  const authEnabled = isAuthEnabled();
  const [loading, setLoading] = useState(authEnabled);
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    configureAmplify();
    if (!authEnabled) {
      setLoading(false);
      return;
    }
    void (async () => {
      try {
        setEmail(await loadEmail());
      } catch {
        setEmail(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [authEnabled]);

  const refreshSignedInEmail = useCallback(async () => {
    setEmail(await loadEmail());
  }, []);

  const signInStaff = useCallback(async (input: SignInInput): Promise<SignInOutput> => {
    const result = await signIn(input);
    if (result.isSignedIn) {
      setEmail(await loadEmail());
    }
    return result;
  }, []);

  const confirmNewPassword = useCallback(async (newPassword: string) => {
    const result = await confirmSignIn({ challengeResponse: newPassword });
    if (result.isSignedIn) {
      setEmail(await loadEmail());
    } else {
      throw new Error("Additional sign-in steps are required.");
    }
  }, []);

  const confirmSignUpCode = useCallback(async (username: string, code: string) => {
    await confirmSignUp({ username, confirmationCode: code });
    // User still needs to sign in after confirmation unless auto-sign-in applies.
  }, []);

  const signOutStaff = useCallback(async () => {
    await signOut();
    setEmail(null);
  }, []);

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    if (!authEnabled) return {};
    const session = await fetchAuthSession();
    const token = session.tokens?.idToken?.toString();
    if (!token) throw new Error("Not signed in");
    return { Authorization: `Bearer ${token}` };
  }, [authEnabled]);

  const value = useMemo(
    () => ({
      authEnabled,
      loading,
      email,
      signInStaff,
      confirmNewPassword,
      confirmSignUpCode,
      signOutStaff,
      getAuthHeaders,
      refreshSignedInEmail,
    }),
    [
      authEnabled,
      loading,
      email,
      signInStaff,
      confirmNewPassword,
      confirmSignUpCode,
      signOutStaff,
      getAuthHeaders,
      refreshSignedInEmail,
    ],
  );

  return <StaffAuthContext.Provider value={value}>{children}</StaffAuthContext.Provider>;
}

export function useStaffAuth(): StaffAuthContextValue {
  const ctx = useContext(StaffAuthContext);
  if (!ctx) throw new Error("useStaffAuth must be used within StaffAuthProvider");
  return ctx;
}