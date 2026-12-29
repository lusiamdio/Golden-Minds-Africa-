import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { PlatformRole, hasAdminConsoleAccess, hasFullAdminAccess, normalizeRole } from '../lib/adminRoles';

export interface CustomUser {
  id: string; // Supabase Auth UUID
  email?: string;
  displayName?: string;
  photoURL?: string;
  onboardingCompleted?: boolean;
}

export interface ExperienceItem {
  id: string;
  title: string;
  company: string;
  location?: string;
  startDate: string;
  endDate?: string;
  current?: boolean;
  description?: string;
}

export interface EducationItem {
  id: string;
  school: string;
  degree: string;
  fieldOfStudy: string;
  startYear: string;
  endYear: string;
}

export interface UserProfile {
  id: string;
  uid: string;
  name: string;
  email: string;
  role: PlatformRole;
  avatar?: string;
  coverImage?: string;
  headline?: string;
  country?: string;
  city?: string;
  organization?: string;
  cohort?: string;
  phone?: string;
  website?: string;
  linkedinUrl?: string;
  twitterUrl?: string;
  leadershipTrack?: string;
  focusAreas?: string[];
  bio?: string;
  skills?: string;
  showBioAndSkills?: boolean;
  participation_score: number;
  attendance_streak: number;
  connectionsCount?: number;
  profileViews?: number;
  searchAppearances?: number;
  experiences?: ExperienceItem[];
  educations?: EducationItem[];
  onboardingCompleted?: boolean;
}

export interface ExternalSessionPayload {
  accessToken: string;
  profile: {
    id: string;
    email: string;
    fullName: string;
    avatarUrl: string;
    role: string;
    participationScore: number;
    attendanceStreak: number;
  };
}

interface AuthContextType {
  user: CustomUser | null;
  profile: UserProfile | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  updateProfile: (updatedData: Partial<UserProfile>) => Promise<boolean>;
  accessToken: string | null;
  setAccessToken: (token: string | null) => void;
  applyExternalSession: (payload: ExternalSessionPayload) => void;
  clearExternalSession: () => void;
  logout: () => Promise<void>;
  isSuperAdmin: boolean;
  isAdminStaff: boolean;
  userRole: PlatformRole;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  refreshProfile: async () => {},
  updateProfile: async () => false,
  accessToken: null,
  setAccessToken: () => {},
  applyExternalSession: () => {},
  clearExternalSession: () => {},
  logout: async () => {},
  isSuperAdmin: false,
  isAdminStaff: false,
  userRole: 'fellow',
});

const isUuid = (id?: string | null): boolean => {
  if (!id) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
};

function withTimeout<T>(promise: PromiseLike<T>, ms: number, fallbackValue: T): Promise<T> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallbackValue), ms)),
  ]);
}

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<CustomUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [serverRole, setServerRole] = useState<UserProfile['role'] | null>(null);
  const activeUserIdRef = useRef<string | null>(null);

  const getLocalSupplementalKey = (userId: string) => `gma_user_profile_${userId}`;

  const getStoredSupplementalProfile = useCallback((userId: string): Partial<UserProfile> | null => {
    try {
      const stored = localStorage.getItem(getLocalSupplementalKey(userId));
      if (stored) {
        const parsed = JSON.parse(stored);
        // Never trust role or scores from client storage
        delete parsed.role;
        delete parsed.participation_score;
        delete parsed.attendance_streak;
        delete parsed.participationScore;
        delete parsed.attendanceStreak;
        return parsed;
      }
    } catch (e) {
      console.warn('Error reading stored profile:', e);
    }
    return null;
  }, []);

  const logout = async () => {
    try {
      sessionStorage.removeItem('gma_portal_active');
      sessionStorage.removeItem('intended_role');
      // Clear any legacy client-side auth flags
      sessionStorage.removeItem('gma-super-admin-authenticated');
      sessionStorage.removeItem('gma-super-admin-redirected');
      localStorage.removeItem('gma_user_profile');
      localStorage.removeItem('gma_custom_user');
      localStorage.removeItem('onboardingComplete');
      localStorage.removeItem('gma_fellow_profile');
      if (isSupabaseConfigured) {
        await withTimeout(supabase.auth.signOut().catch(() => ({ error: null })), 2000, { error: null });
      }
    } catch (e) {
      console.warn('Signout warning:', e);
    } finally {
      activeUserIdRef.current = null;
      setUser(null);
      setProfile(null);
      setServerRole(null);
      setAccessToken(null);
      setLoading(false);
    }
  };

  const fetchProfile = useCallback(async (currentUser: CustomUser) => {
    activeUserIdRef.current = currentUser.id;
    try {
      let dbData: any = null;

      if (isSupabaseConfigured && currentUser.id && isUuid(currentUser.id)) {
        try {
          const { data, error } = await withTimeout(
            supabase
              .from('profiles')
              .select('id, full_name, avatar_url, role, bio, skills, participation_score, attendance_streak, created_at')
              .eq('id', currentUser.id)
              .maybeSingle(),
            4000,
            { data: null, error: new Error('Profile fetch timeout') } as any
          );

          if (!error && data) {
            dbData = data;
          } else if (error) {
            console.warn('Supabase profile fetch notice:', error.message);
          }
        } catch (err) {
          console.warn('Supabase fetch notice:', err);
        }
      }

      // Discard stale fetch if user changed during async call
      if (activeUserIdRef.current !== currentUser.id) return;

      const supplemental = getStoredSupplementalProfile(currentUser.id);
      const verifiedRole: UserProfile['role'] = normalizeRole(dbData?.role);
      setServerRole(dbData?.role || null);

      const mergedProfile: UserProfile = {
        id: currentUser.id,
        uid: currentUser.id,
        name: dbData?.full_name || currentUser.displayName || supplemental?.name || '',
        email: currentUser.email || '',
        role: verifiedRole,
        avatar: dbData?.avatar_url || currentUser.photoURL || '',
        coverImage: supplemental?.coverImage || '',
        headline: supplemental?.headline || '',
        country: supplemental?.country || '',
        city: supplemental?.city || '',
        organization: supplemental?.organization || '',
        cohort: supplemental?.cohort || '',
        phone: supplemental?.phone || '',
        website: supplemental?.website || '',
        linkedinUrl: supplemental?.linkedinUrl || '',
        twitterUrl: supplemental?.twitterUrl || '',
        leadershipTrack: supplemental?.leadershipTrack || '',
        focusAreas: Array.isArray(supplemental?.focusAreas) ? supplemental.focusAreas : [],
        bio: dbData?.bio ?? supplemental?.bio ?? '',
        skills: Array.isArray(dbData?.skills)
          ? dbData.skills.join(', ')
          : (typeof dbData?.skills === 'string' ? dbData.skills : (supplemental?.skills || '')),
        showBioAndSkills: supplemental?.showBioAndSkills ?? true,
        participation_score: typeof dbData?.participation_score === 'number' ? dbData.participation_score : 0,
        attendance_streak: typeof dbData?.attendance_streak === 'number' ? dbData.attendance_streak : 0,
        connectionsCount: supplemental?.connectionsCount ?? 0,
        profileViews: supplemental?.profileViews ?? 0,
        searchAppearances: supplemental?.searchAppearances ?? 0,
        experiences: Array.isArray(supplemental?.experiences) ? supplemental.experiences : [],
        educations: Array.isArray(supplemental?.educations) ? supplemental.educations : [],
        onboardingCompleted: Boolean(currentUser.onboardingCompleted || supplemental?.onboardingCompleted),
      };

      setProfile(mergedProfile);
    } catch (error) {
      console.error('Error in fetchProfile:', error);
    } finally {
      if (activeUserIdRef.current === currentUser.id) {
        setLoading(false);
      }
    }
  }, [getStoredSupplementalProfile]);

  const updateProfile = async (updatedData: Partial<UserProfile>): Promise<boolean> => {
    if (!user || !isUuid(user.id)) {
      return false;
    }

    // Strip server-controlled fields so clients cannot elevate role or forge scores
    const {
      role: _ignoredRole,
      participation_score: _ignoredScore,
      attendance_streak: _ignoredStreak,
      id: _ignoredId,
      uid: _ignoredUid,
      ...safeUpdates
    } = updatedData;

    const isAllowedAvatarUrl = (value: unknown): value is string => {
      if (typeof value !== 'string') return false;
      const trimmed = value.trim();
      if (!trimmed) return true;
      if (trimmed.startsWith('/')) return true;
      if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) return true;
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'https:') return false;
        const host = parsed.hostname.toLowerCase();
        return (
          host.endsWith('.supabase.co') ||
          host === 'ui-avatars.com' ||
          host === 'images.unsplash.com' ||
          host === 'lh3.googleusercontent.com'
        );
      } catch {
        return false;
      }
    };

    if (safeUpdates.avatar !== undefined && !isAllowedAvatarUrl(safeUpdates.avatar)) {
      delete safeUpdates.avatar;
    }

    try {
      setProfile((prev) => {
        if (!prev) return prev;
        const next: UserProfile = {
          ...prev,
          ...safeUpdates,
          // Keep server-authoritative fields unchanged
          role: prev.role,
          participation_score: prev.participation_score,
          attendance_streak: prev.attendance_streak,
        };

        try {
          const {
            role: _r,
            participation_score: _ps,
            attendance_streak: _as,
            ...toCache
          } = next;
          localStorage.setItem(getLocalSupplementalKey(user.id), JSON.stringify(toCache));
          if (next.onboardingCompleted) {
            localStorage.setItem('onboardingComplete', 'true');
          }
          window.dispatchEvent(new CustomEvent('gma_profile_updated', { detail: next }));
        } catch (e) {
          console.warn('LocalStorage save warning:', e);
        }
        return next;
      });

      if (isSupabaseConfigured) {
        const dbPayload: Record<string, any> = {};
        if (safeUpdates.name !== undefined) dbPayload.full_name = safeUpdates.name;
        if (safeUpdates.avatar !== undefined && isAllowedAvatarUrl(safeUpdates.avatar)) {
          dbPayload.avatar_url = safeUpdates.avatar.trim();
        }
        if (safeUpdates.bio !== undefined) dbPayload.bio = safeUpdates.bio;
        if (safeUpdates.skills !== undefined) {
          dbPayload.skills = typeof safeUpdates.skills === 'string'
            ? safeUpdates.skills.split(',').map((s) => s.trim()).filter(Boolean)
            : safeUpdates.skills;
        }

        if (safeUpdates.onboardingCompleted === true) {
          try {
            await withTimeout(
              supabase.auth.updateUser({ data: { onboarding_completed: true } }),
              5000,
              { data: { user: null }, error: null } as any
            );
          } catch (metaErr) {
            console.warn('Onboarding metadata sync warning:', metaErr);
          }
        }

        if (Object.keys(dbPayload).length > 0) {
          const { error } = await withTimeout(
            supabase
              .from('profiles')
              .update(dbPayload)
              .eq('id', user.id),
            4000,
            { error: new Error('Profile update timeout') } as any
          );

          if (error) {
            console.warn('Database profile update failed:', error.message);
            return false;
          }
        }
      }

      return true;
    } catch (err) {
      console.error('Error updating profile in AuthContext:', err);
      return false;
    }
  };

  useEffect(() => {
    // Clean up any deprecated admin session flags immediately
    try {
      sessionStorage.removeItem('gma-super-admin-authenticated');
      sessionStorage.removeItem('gma-super-admin-redirected');
      localStorage.removeItem('gma_user_profile');
      localStorage.removeItem('gma_custom_user');
    } catch {}

    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;

    const safetyTimer = setTimeout(() => {
      if (mounted) {
        setLoading(false);
      }
    }, 3000);

    withTimeout(
      supabase.auth.getSession(),
      2500,
      { data: { session: null }, error: null } as any
    )
      .then(({ data: { session } }: any) => {
        if (!mounted) return;
        if (session?.user) {
          setAccessToken(session.access_token || null);
          const mappedUser: CustomUser = {
            id: session.user.id,
            email: session.user.email,
            displayName: session.user.user_metadata?.full_name || session.user.user_metadata?.name || '',
            photoURL: session.user.user_metadata?.avatar_url || session.user.user_metadata?.picture || '',
            onboardingCompleted: session.user.user_metadata?.onboarding_completed === true,
          };
          setUser(mappedUser);
          fetchProfile(mappedUser);
        } else {
          setUser(null);
          setProfile(null);
          setServerRole(null);
          setAccessToken(null);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.warn('Initial session check notice:', err);
        if (mounted) setLoading(false);
      })
      .finally(() => {
        clearTimeout(safetyTimer);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!mounted) return;
      if (session?.user) {
        setAccessToken(session.access_token || null);
        const mappedUser: CustomUser = {
          id: session.user.id,
          email: session.user.email,
          displayName: session.user.user_metadata?.full_name || session.user.user_metadata?.name || '',
          photoURL: session.user.user_metadata?.avatar_url || session.user.user_metadata?.picture || '',
          onboardingCompleted: session.user.user_metadata?.onboarding_completed === true,
        };
        setUser(mappedUser);
        await fetchProfile(mappedUser);
      } else {
        activeUserIdRef.current = null;
        setUser(null);
        setProfile(null);
        setServerRole(null);
        setAccessToken(null);
        setLoading(false);
      }
    });

    const completeGoogleTokenHash = async (tokenHash: string, returnTo?: string) => {
      try {
        sessionStorage.setItem('gma_portal_active', 'true');
        if (returnTo === '/admin') {
          sessionStorage.setItem('intended_role', 'admin');
        }
        const { error } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: 'magiclink',
        });
        if (error) {
          console.warn('Google session verification failed:', error.message);
          window.dispatchEvent(
            new CustomEvent('gma_google_auth_error', {
              detail: 'Could not complete Google sign-in. Please try again.',
            })
          );
        }
      } catch (err) {
        console.warn('Google session verification exception:', err);
      }
    };

    // Process one-time Google OAuth token hash or error from URL fragment (never query string)
    try {
      const rawHash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : '';
      if (rawHash.includes('google_token_hash=') || rawHash.includes('google_auth_error=')) {
        const params = new URLSearchParams(rawHash);
        const tokenHash = params.get('google_token_hash');
        const authErr = params.get('google_auth_error');
        const returnTo = params.get('return_to') || undefined;
        // Strip fragment immediately so tokens never linger in browser history
        window.history.replaceState(null, document.title, window.location.pathname + window.location.search);

        if (tokenHash) {
          completeGoogleTokenHash(tokenHash, returnTo);
        } else if (authErr) {
          window.dispatchEvent(new CustomEvent('gma_google_auth_error', { detail: authErr }));
        }
      }
    } catch (err) {
      console.warn('Could not parse OAuth return fragment:', err);
    }

    const handleOAuthPopupMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'gma_google_oauth' && typeof data.tokenHash === 'string' && data.tokenHash) {
        completeGoogleTokenHash(data.tokenHash, typeof data.returnTo === 'string' ? data.returnTo : undefined);
      } else if (data.type === 'gma_google_oauth_error' && typeof data.error === 'string') {
        window.dispatchEvent(new CustomEvent('gma_google_auth_error', { detail: data.error }));
      }
    };
    window.addEventListener('message', handleOAuthPopupMessage);

    const handleProfileSync = (event: Event) => {
      const customEvent = event as CustomEvent<UserProfile>;
      if (customEvent.detail && activeUserIdRef.current === customEvent.detail.id) {
        setProfile((prev) =>
          prev
            ? {
                ...customEvent.detail,
                role: prev.role,
                participation_score: prev.participation_score,
                attendance_streak: prev.attendance_streak,
              }
            : null
        );
      }
    };
    window.addEventListener('gma_profile_updated', handleProfileSync);

    return () => {
      mounted = false;
      clearTimeout(safetyTimer);
      subscription.unsubscribe();
      window.removeEventListener('message', handleOAuthPopupMessage);
      window.removeEventListener('gma_profile_updated', handleProfileSync);
    };
  }, [fetchProfile]);

  const applyExternalSession = useCallback((payload: ExternalSessionPayload) => {
    const ext = payload.profile;
    const normalized = normalizeRole(ext.role);
    activeUserIdRef.current = ext.id;
    setAccessToken(payload.accessToken);
    setServerRole(normalized);
    setUser({
      id: ext.id,
      email: ext.email,
      displayName: ext.fullName,
      photoURL: ext.avatarUrl,
    });
    const supplemental = getStoredSupplementalProfile(ext.id);
    setProfile({
      ...(supplemental || {}),
      id: ext.id,
      uid: ext.id,
      name: ext.fullName || supplemental?.name || ext.email.split('@')[0] || 'Fellow',
      email: ext.email,
      role: normalized,
      avatar: ext.avatarUrl || supplemental?.avatar || '',
      participation_score: ext.participationScore,
      attendance_streak: ext.attendanceStreak,
      onboardingCompleted: supplemental?.onboardingCompleted ?? false,
    });
    setLoading(false);
  }, [getStoredSupplementalProfile]);

  const clearExternalSession = useCallback(() => {
    activeUserIdRef.current = null;
    setUser(null);
    setProfile(null);
    setServerRole(null);
    setAccessToken(null);
    setLoading(false);
  }, []);

  const refreshProfile = async () => {
    if (user) {
      await fetchProfile(user);
    }
  };

  // Strictly derived from an active verified session and server-returned profiles.role
  const userRole: PlatformRole = user && accessToken ? normalizeRole(serverRole) : 'fellow';
  const isSuperAdmin = Boolean(user && accessToken && hasFullAdminAccess(serverRole));
  const isAdminStaff = Boolean(user && accessToken && hasAdminConsoleAccess(serverRole));

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        refreshProfile,
        updateProfile,
        accessToken,
        setAccessToken,
        applyExternalSession,
        clearExternalSession,
        logout,
        isSuperAdmin,
        isAdminStaff,
        userRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
