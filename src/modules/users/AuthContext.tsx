import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "../../lib/supabase";
import type { RoleCode, UserProfile, UserRoleItem } from "../../types/auth";

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  roles: UserRoleItem[];
  loading: boolean;
  isConfigured: boolean;
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  hasRole: (allowed: RoleCode | RoleCode[]) => boolean;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

interface UserRoleRow {
  roles: { code: RoleCode; name: string } | null;
  departments: { name: string } | null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [roles, setRoles] = useState<UserRoleItem[]>([]);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  const fetchUserData = useCallback(async (userId: string) => {
    if (!supabase) return;

    const { data: profileData } = await supabase
      .from("profiles")
      .select("id, full_name, email, phone, is_active, photo_path")
      .eq("id", userId)
      .maybeSingle();

    if (profileData) {
      let signedPhotoUrl: string | null = null;
      if (profileData.photo_path) {
        const { data: signed } = await supabase.storage
          .from("pesantren-media")
          .createSignedUrl(profileData.photo_path, 3600);
        signedPhotoUrl = signed?.signedUrl ?? null;
      }
      setProfile({
        id: profileData.id,
        fullName: profileData.full_name ?? "",
        email: profileData.email ?? null,
        phone: profileData.phone ?? null,
        isActive: Boolean(profileData.is_active),
        photoPath: profileData.photo_path ?? null,
        photoUrl: signedPhotoUrl,
      });
    } else {
      setProfile(null);
    }

    const { data: roleRows } = await supabase
      .from("user_roles")
      .select("roles(code, name), departments(name)")
      .eq("user_id", userId);

    if (roleRows) {
      const mapped = (roleRows as unknown as UserRoleRow[])
        .filter((row) => row.roles !== null)
        .map((row) => ({
          roleCode: row.roles!.code,
          roleName: row.roles!.name,
          departmentName: row.departments?.name ?? null,
        }));
      setRoles(mapped);
    } else {
      setRoles([]);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      const currentSession = data.session;
      setSession(currentSession);
      setUser(currentSession?.user ?? null);

      if (currentSession?.user) {
        await fetchUserData(currentSession.user.id);
      }
      if (mounted) setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, newSession) => {
      if (!mounted) return;
      if (event === "PASSWORD_RECOVERY") {
        setIsPasswordRecovery(true);
      }
      setSession(newSession);
      setUser(newSession?.user ?? null);

      if (newSession?.user) {
        await fetchUserData(newSession.user.id);
      } else {
        setProfile(null);
        setRoles([]);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchUserData]);

  const signIn = async (email: string, password: string) => {
    if (!supabase) {
      return { error: "Konfigurasi Supabase (.env.local) belum tersedia." };
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      return { error: "Email atau kata sandi tidak valid." };
    }
    return { error: null };
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setIsPasswordRecovery(false);
    setProfile(null);
    setRoles([]);
  };

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  const hasRole = useCallback(
    (allowed: RoleCode | RoleCode[]) => {
      const list = Array.isArray(allowed) ? allowed : [allowed];
      if (
        roles.some((r) => r.roleCode === "admin_it") &&
        list.some((code) => code !== "wali_santri")
      ) {
        return true;
      }
      return roles.some((r) => list.includes(r.roleCode));
    },
    [roles]
  );

  const refreshProfile = useCallback(async () => {
    if (user) {
      await fetchUserData(user.id);
    }
  }, [user, fetchUserData]);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        roles,
        loading,
        isConfigured: isSupabaseConfigured,
        isPasswordRecovery,
        clearPasswordRecovery,
        signIn,
        signOut,
        hasRole,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider");
  }
  return ctx;
}
