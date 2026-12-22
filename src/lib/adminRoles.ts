export type PlatformRole =
  | 'admin'
  | 'secretary_general'
  | 'regional_director'
  | 'national_director'
  | 'program_director'
  | 'information_propaganda'
  | 'moderator'
  | 'mentor'
  | 'fellow'
  | 'student';

export type AdminTabId =
  | 'analytics'
  | 'realtime_monitoring'
  | 'mentors'
  | 'publications'
  | 'users'
  | 'virtual_rooms'
  | 'incident_reports'
  | 'verification'
  | 'program_management'
  | 'pages'
  | 'terminal'
  | 'audit_logs';

export interface RoleMeta {
  id: PlatformRole;
  label: string;
  shortLabel: string;
  scope: string;
  isAdminStaff: boolean;
  isFullAccess: boolean;
  allowedTabs: AdminTabId[];
  permissions: string[];
  badgeClass: string;
}

export const ALL_ADMIN_TABS: AdminTabId[] = [
  'analytics',
  'realtime_monitoring',
  'mentors',
  'publications',
  'users',
  'virtual_rooms',
  'incident_reports',
  'verification',
  'program_management',
  'pages',
  'terminal',
  'audit_logs',
];

export const ROLE_REGISTRY: Record<PlatformRole, RoleMeta> = {
  admin: {
    id: 'admin',
    label: 'Administrator',
    shortLabel: 'Admin',
    scope: 'Full platform access across all administrative, community, program, media, and system modules.',
    isAdminStaff: true,
    isFullAccess: true,
    allowedTabs: ALL_ADMIN_TABS,
    permissions: ['Read', 'Write', 'Delete', 'Super'],
    badgeClass: 'bg-[#cca568]/20 text-[#8a682a] dark:text-[#e2c288]',
  },
  secretary_general: {
    id: 'secretary_general',
    label: 'Secretary General',
    shortLabel: 'Sec. General',
    scope: 'Full Access — Complete executive authority over every platform module, staff role, and system control.',
    isAdminStaff: true,
    isFullAccess: true,
    allowedTabs: ALL_ADMIN_TABS,
    permissions: ['Read', 'Write', 'Delete', 'Super'],
    badgeClass: 'bg-amber-500/20 text-amber-800 dark:text-amber-300',
  },
  regional_director: {
    id: 'regional_director',
    label: 'Regional Director',
    shortLabel: 'Regional Dir.',
    scope: 'Full access to the community and engagement platforms.',
    isAdminStaff: true,
    isFullAccess: false,
    allowedTabs: [
      'analytics',
      'realtime_monitoring',
      'mentors',
      'publications',
      'virtual_rooms',
      'incident_reports',
    ],
    permissions: ['Read', 'Write', 'Community', 'Engagement'],
    badgeClass: 'bg-sky-500/15 text-sky-800 dark:text-sky-300',
  },
  national_director: {
    id: 'national_director',
    label: 'National Director',
    shortLabel: 'National Dir.',
    scope: 'Full access to the community and engagement platforms.',
    isAdminStaff: true,
    isFullAccess: false,
    allowedTabs: [
      'analytics',
      'realtime_monitoring',
      'mentors',
      'publications',
      'virtual_rooms',
      'incident_reports',
    ],
    permissions: ['Read', 'Write', 'Community', 'Engagement'],
    badgeClass: 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-300',
  },
  program_director: {
    id: 'program_director',
    label: 'Program Director',
    shortLabel: 'Program Dir.',
    scope: 'Only Access and Management of Learning Hub, fellowship calendar, and all training materials including awards emission.',
    isAdminStaff: true,
    isFullAccess: false,
    allowedTabs: ['program_management', 'verification'],
    permissions: ['Learning Hub', 'Calendar', 'Training', 'Awards'],
    badgeClass: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300',
  },
  information_propaganda: {
    id: 'information_propaganda',
    label: 'Information and Propaganda',
    shortLabel: 'Info & Media',
    scope: 'Only media and information access and management tools.',
    isAdminStaff: true,
    isFullAccess: false,
    allowedTabs: ['publications', 'pages', 'realtime_monitoring'],
    permissions: ['Media', 'Publications', 'Pages', 'Read'],
    badgeClass: 'bg-orange-500/15 text-orange-800 dark:text-orange-300',
  },
  moderator: {
    id: 'moderator',
    label: 'Moderator',
    shortLabel: 'Moderator',
    scope: 'Community moderation and conduct review.',
    isAdminStaff: false,
    isFullAccess: false,
    allowedTabs: [],
    permissions: ['Read', 'Moderate'],
    badgeClass: 'bg-purple-500/15 text-purple-800 dark:text-purple-300',
  },
  mentor: {
    id: 'mentor',
    label: 'Faculty Mentor',
    shortLabel: 'Mentor',
    scope: 'Mentorship guidance and fellow advisory access.',
    isAdminStaff: false,
    isFullAccess: false,
    allowedTabs: [],
    permissions: ['Read', 'Write'],
    badgeClass: 'bg-teal-500/15 text-teal-800 dark:text-teal-300',
  },
  fellow: {
    id: 'fellow',
    label: 'Fellow',
    shortLabel: 'Fellow',
    scope: 'Standard fellowship cohort member access.',
    isAdminStaff: false,
    isFullAccess: false,
    allowedTabs: [],
    permissions: ['Read'],
    badgeClass: 'bg-gray-200 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300',
  },
  student: {
    id: 'student',
    label: 'Student',
    shortLabel: 'Student',
    scope: 'Student member access to learning programs.',
    isAdminStaff: false,
    isFullAccess: false,
    allowedTabs: [],
    permissions: ['Read'],
    badgeClass: 'bg-gray-200 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300',
  },
};

export const EXECUTIVE_STAFF_ROLES: RoleMeta[] = [
  ROLE_REGISTRY.secretary_general,
  ROLE_REGISTRY.regional_director,
  ROLE_REGISTRY.national_director,
  ROLE_REGISTRY.program_director,
  ROLE_REGISTRY.information_propaganda,
];

export const ALL_ROLE_OPTIONS: RoleMeta[] = [
  ROLE_REGISTRY.admin,
  ROLE_REGISTRY.secretary_general,
  ROLE_REGISTRY.regional_director,
  ROLE_REGISTRY.national_director,
  ROLE_REGISTRY.program_director,
  ROLE_REGISTRY.information_propaganda,
  ROLE_REGISTRY.moderator,
  ROLE_REGISTRY.mentor,
  ROLE_REGISTRY.fellow,
  ROLE_REGISTRY.student,
];

export function normalizeRole(role?: string | null): PlatformRole {
  const key = (role || 'fellow').toLowerCase().trim();
  if (key === 'super-admin' || key === 'super_admin') return 'admin';
  if (key in ROLE_REGISTRY) return key as PlatformRole;
  return 'fellow';
}

export function getRoleMeta(role?: string | null): RoleMeta {
  return ROLE_REGISTRY[normalizeRole(role)];
}

export function hasAdminConsoleAccess(role?: string | null): boolean {
  return getRoleMeta(role).isAdminStaff;
}

export function hasFullAdminAccess(role?: string | null): boolean {
  return getRoleMeta(role).isFullAccess;
}

export function getAllowedAdminTabs(role?: string | null): AdminTabId[] {
  return getRoleMeta(role).allowedTabs;
}

export function getRolePermissions(role?: string | null): string[] {
  return getRoleMeta(role).permissions;
}

export function getRoleLabel(role?: string | null): string {
  return getRoleMeta(role).label;
}
