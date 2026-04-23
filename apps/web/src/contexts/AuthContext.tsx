import React, {
  createContext,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { authApi } from "@/lib/api";

export interface AuthUser {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  tenantId: string;
  role: string;
  permissions: string[];
  isSuperAdmin: boolean;
}

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

interface AuthContextValue extends AuthState {
  login: (
    email: string,
    password: string,
  ) => Promise<{ mfaRequired?: boolean; mfaChallengeToken?: string }>;
  register: (data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
  }) => Promise<void>;
  logout: () => void;
  switchTenant: (tenantId: string) => void;
  hasPermission: (code: string) => boolean;
  completeMfaLogin: (mfaChallengeToken: string, code: string) => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

function loadUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(loadUser);
  const [isLoading, setIsLoading] = useState(false);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout>>();

  const isAuthenticated = !!user && !!localStorage.getItem("accessToken");

  const persist = (authUser: AuthUser, tokens: AuthTokens) => {
    localStorage.setItem("accessToken", tokens.accessToken);
    localStorage.setItem("refreshToken", tokens.refreshToken);
    localStorage.setItem("user", JSON.stringify(authUser));
    localStorage.setItem("tenantId", authUser.tenantId);
    setUser(authUser);
    scheduleRefresh(tokens.expiresIn);
  };

  const clearAuth = useCallback(() => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("user");
    localStorage.removeItem("tenantId");
    setUser(null);
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
  }, []);

  const scheduleRefresh = useCallback(
    (expiresIn: number) => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      const ms = Math.max((expiresIn - 60) * 1000, 10_000);
      refreshTimerRef.current = setTimeout(async () => {
        const rt = localStorage.getItem("refreshToken");
        if (!rt) return;
        try {
          const res = await authApi.refresh(rt);
          localStorage.setItem("accessToken", res.accessToken);
          localStorage.setItem("refreshToken", res.refreshToken);
          scheduleRefresh(res.expiresIn);
        } catch {
          clearAuth();
        }
      }, ms);
    },
    [clearAuth],
  );

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, []);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const res = await authApi.login({ email, password });

      // If MFA is required, return challenge info without persisting
      if (res.mfaRequired) {
        return { mfaRequired: true, mfaChallengeToken: res.mfaChallengeToken };
      }

      const authUser: AuthUser = {
        userId: res.user.id,
        email: res.user.email,
        firstName: res.user.firstName,
        lastName: res.user.lastName,
        tenantId: res.user.tenantId,
        role: res.user.role,
        permissions: res.user.permissions || [],
        isSuperAdmin: res.user.isSuperAdmin ?? false,
      };
      persist(authUser, res.tokens);
      return {};
    } finally {
      setIsLoading(false);
    }
  };

  const completeMfaLogin = async (mfaChallengeToken: string, code: string) => {
    setIsLoading(true);
    try {
      const res = await authApi.verifyMfa(mfaChallengeToken, code);
      const authUser: AuthUser = {
        userId: res.user.id,
        email: res.user.email,
        firstName: res.user.firstName,
        lastName: res.user.lastName,
        tenantId: res.user.tenantId,
        role: res.user.role,
        permissions: res.user.permissions || [],
        isSuperAdmin: res.user.isSuperAdmin ?? false,
      };
      persist(authUser, res.tokens);
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
  }) => {
    setIsLoading(true);
    try {
      const res = await authApi.register(data);
      const authUser: AuthUser = {
        userId: res.user.id,
        email: res.user.email,
        firstName: res.user.firstName,
        lastName: res.user.lastName,
        tenantId: res.user.tenantId,
        role: res.user.role || "Admin",
        permissions: res.user.permissions || [],
        isSuperAdmin: res.user.isSuperAdmin ?? false,
      };
      persist(authUser, res.tokens);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    clearAuth();
  };

  const switchTenant = (tenantId: string) => {
    localStorage.setItem("tenantId", tenantId);
    window.location.reload();
  };

  const hasPermission = (code: string) => {
    return user?.permissions?.includes(code) ?? false;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isLoading,
        login,
        register,
        logout,
        switchTenant,
        hasPermission,
        completeMfaLogin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
