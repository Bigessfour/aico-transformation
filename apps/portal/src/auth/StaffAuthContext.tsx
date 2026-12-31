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
  fetchAuthSession,
  getCurrentUser,
  signIn,
  signOut,
  type SignInInput,
} from "aws-amplify/auth";
import { configureAmplify, isAuthEnabled } from "../amplify/configure";

interface StaffAuthContextValue {
  authEnabled: boolean;
  loading: boolean;
  email: string | null;
  signInStaff: (input: SignInInput) => Promise<void>;
  signOutStaff: () => Promise<void>;
  getAuthHeaders: () => Promise<Record<string, string>>;
}

const StaffAuthContext = createContext<StaffAuthContextValue | null>(null);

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
        const user = await getCurrentUser();
        setEmail(user.signInDetails?.loginId ?? user.username);
      } catch {
        setEmail(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [authEnabled]);

  const signInStaff = useCallback(async (input: SignInInput) => {
    await signIn(input);
    const user = await getCurrentUser();
    setEmail(user.signInDetails?.loginId ?? user.username);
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
      signOutStaff,
      getAuthHeaders,
    }),
    [authEnabled, loading, email, signInStaff, signOutStaff, getAuthHeaders],
  );

  return <StaffAuthContext.Provider value={value}>{children}</StaffAuthContext.Provider>;
}

export function useStaffAuth(): StaffAuthContextValue {
  const ctx = useContext(StaffAuthContext);
  if (!ctx) throw new Error("useStaffAuth must be used within StaffAuthProvider");
  return ctx;
}