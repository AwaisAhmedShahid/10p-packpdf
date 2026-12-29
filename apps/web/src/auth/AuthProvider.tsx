import {
  BrowserCacheLocation,
  InteractionRequiredAuthError,
  PublicClientApplication,
  type AccountInfo,
  type Configuration,
} from "@azure/msal-browser";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { getAuthConfig, type AuthConfig } from "./config";
import {
  validateEnterpriseAccount,
  type AuthenticatedUser,
  type AuthRejectionReason,
  type EntraAccountLike,
} from "./validator";

export type AuthStatus = "loading" | "unauthenticated" | "authenticated" | "denied" | "misconfigured";

export interface AuthRejection {
  reason: AuthRejectionReason;
  email?: string;
  message: string;
}

export interface AuthContextValue {
  status: AuthStatus;
  user: AuthenticatedUser | null;
  rejection: AuthRejection | null;
  error: string | null;
  config: AuthConfig;
  signIn: () => Promise<void>;
  switchAccount: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Only active when devAuthBypass === true (strictly non-production). */
  devSignIn: (email: string, options?: { name?: string; isGuest?: boolean; wrongTenant?: boolean }) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEV_SESSION_KEY = "packpdf_dev_sso_account";
const LOGIN_SCOPES = ["openid", "profile", "email"];

function buildMsalConfig(config: AuthConfig): Configuration {
  return {
    auth: {
      clientId: config.clientId,
      authority: `https://login.microsoftonline.com/${config.tenantId}`,
      redirectUri: config.redirectUri,
      postLogoutRedirectUri: config.redirectUri,
    },
    cache: {
      // sessionStorage prevents tokens from persisting across browser restarts or shared devices.
      cacheLocation: BrowserCacheLocation.SessionStorage,
    },
  };
}

function readDevAccount(): EntraAccountLike | null {
  try {
    const raw = window.sessionStorage.getItem(DEV_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as EntraAccountLike;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const config = useMemo(() => getAuthConfig(), []);
  const msalRef = useRef<PublicClientApplication | null>(null);
  const [status, setStatus] = useState<AuthStatus>(() => (config.isConfigured ? "loading" : "misconfigured"));
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [rejection, setRejection] = useState<AuthRejection | null>(null);
  const [error, setError] = useState<string | null>(null);

  const applyAccount = useCallback(
    (account: EntraAccountLike | null) => {
      if (!account) {
        setUser(null);
        setRejection(null);
        setStatus("unauthenticated");
        return;
      }

      const validation = validateEnterpriseAccount(account, {
        tenantId: config.tenantId || "dev-tenant",
        allowedDomain: config.allowedDomain,
        skipTenantCheck: false,
      });

      if (validation.ok) {
        setUser(validation.user);
        setRejection(null);
        setError(null);
        setStatus("authenticated");
      } else {
        setUser(null);
        setRejection({
          reason: validation.reason,
          email: validation.email,
          message: validation.message,
        });
        setStatus("denied");
      }
    },
    [config.allowedDomain, config.tenantId],
  );

  useEffect(() => {
    if (!config.isConfigured) {
      setStatus("misconfigured");
      return;
    }

    if (config.devAuthBypass) {
      applyAccount(readDevAccount());
      return;
    }

    let cancelled = false;
    const instance = new PublicClientApplication(buildMsalConfig(config));
    msalRef.current = instance;

    void (async () => {
      try {
        await instance.initialize();
        const redirectResult = await instance.handleRedirectPromise();
        if (cancelled) return;

        let activeAccount: AccountInfo | null = redirectResult?.account ?? instance.getActiveAccount();
        if (!activeAccount) {
          const allAccounts = instance.getAllAccounts();
          activeAccount = allAccounts[0] ?? null;
        }

        if (activeAccount) {
          instance.setActiveAccount(activeAccount);
          // Refresh token claims silently if needed
          try {
            const silent = await instance.acquireTokenSilent({
              scopes: LOGIN_SCOPES,
              account: activeAccount,
            });
            if (!cancelled) {
              applyAccount(silent.account ?? activeAccount);
            }
          } catch (silentError) {
            if (silentError instanceof InteractionRequiredAuthError) {
              if (!cancelled) {
                setUser(null);
                setRejection(null);
                setStatus("unauthenticated");
              }
              return;
            }
            if (!cancelled) applyAccount(activeAccount);
          }
        } else {
          applyAccount(null);
        }
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Microsoft sign-in failed to initialize.");
        setStatus("unauthenticated");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [applyAccount, config]);

  const signIn = useCallback(async () => {
    setError(null);
    if (config.devAuthBypass) {
      return;
    }
    const instance = msalRef.current;
    if (!instance) return;
    try {
      await instance.loginRedirect({
        scopes: LOGIN_SCOPES,
        prompt: "select_account",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start Microsoft sign-in.");
    }
  }, [config.devAuthBypass]);

  const switchAccount = useCallback(async () => {
    setError(null);
    if (config.devAuthBypass) {
      window.sessionStorage.removeItem(DEV_SESSION_KEY);
      applyAccount(null);
      return;
    }
    const instance = msalRef.current;
    if (!instance) return;
    try {
      await instance.loginRedirect({
        scopes: LOGIN_SCOPES,
        prompt: "select_account",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not switch Microsoft account.");
    }
  }, [applyAccount, config.devAuthBypass]);

  const signOut = useCallback(async () => {
    setError(null);
    if (config.devAuthBypass) {
      window.sessionStorage.removeItem(DEV_SESSION_KEY);
      applyAccount(null);
      return;
    }
    const instance = msalRef.current;
    if (!instance) {
      applyAccount(null);
      return;
    }
    const active = instance.getActiveAccount() ?? instance.getAllAccounts()[0];
    try {
      await instance.logoutRedirect({
        account: active,
        postLogoutRedirectUri: config.redirectUri,
      });
    } catch {
      await instance.clearCache();
      applyAccount(null);
    }
  }, [applyAccount, config.devAuthBypass, config.redirectUri]);

  const devSignIn = useCallback(
    (email: string, options?: { name?: string; isGuest?: boolean; wrongTenant?: boolean }) => {
      if (!config.devAuthBypass) return;
      const tenantId = options?.wrongTenant ? "00000000-0000-0000-0000-000000000000" : config.tenantId || "dev-tenant";
      const account: EntraAccountLike = {
        username: email,
        name: options?.name ?? email.split("@")[0] ?? "10Pearls User",
        tenantId,
        idTokenClaims: {
          tid: tenantId,
          preferred_username: email,
          name: options?.name ?? email.split("@")[0] ?? "10Pearls User",
          acct: options?.isGuest ? 1 : 0,
          exp: Math.floor(Date.now() / 1000) + 3600,
        },
      };
      window.sessionStorage.setItem(DEV_SESSION_KEY, JSON.stringify(account));
      applyAccount(account);
    },
    [applyAccount, config.devAuthBypass, config.tenantId],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      rejection,
      error,
      config,
      signIn,
      switchAccount,
      signOut,
      devSignIn,
    }),
    [config, devSignIn, error, rejection, signIn, signOut, status, switchAccount, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
