import React, { createContext, useContext, useState, useEffect } from 'react';
import { toast } from 'sonner';
import { scanContentAI, reportModerationViolation } from '../lib/moderation';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { getRolePermissions, normalizeRole } from '../lib/adminRoles';

// Define TS Interfaces
export interface SiteConfig {
  maintenanceMode: boolean;
  lockOnboarding: boolean;
  copilotStateEnabled: boolean;
  secureHashLockRequired: boolean;
  defaultRoleForRegister: string;
  maxUploadMB: number;
}

export interface Mentor {
  id: string;
  name: string;
  role: string;
  industry: string;
  match: number;
  avatar: string;
  bio: string;
  slug: string;
  email: string;
}

export interface Publication {
  id: string;
  title: string;
  type: 'Article' | 'Report' | 'Research Paper' | 'White Paper';
  content: string;
  author: string;
  track: string;
  status: 'Draft' | 'Published';
  date: string;
  readTime: string;
}

export interface FellowContent {
  id: string;
  fellowName: string;
  fellowEmail: string;
  contentType: 'Forum Post' | 'Shared Document' | 'Assignment Submission' | 'Portfolio Showcase' | 'AI Note';
  title: string;
  excerpt: string;
  timestamp: string;
  status: 'Active' | 'Flagged' | 'Hidden' | 'Approved';
  track?: string;
}

export interface AuditLogItem {
  id: string;
  adminName: string;
  action: string;
  target: string;
  timestamp: string;
  category: 'Security' | 'Mentors' | 'Publications' | 'Moderation' | 'System';
}

// Analytics metric groups
export interface MembershipChartData {
  region: string;
  count: number;
  color: string;
}

export interface GrowthChartData {
  month: string;
  activeFollowers: number;
  submittedAssignments: number;
  studyHours: number;
  sessionsConducted: number;
}

export interface UserItem {
  id: string;
  name: string;
  email: string;
  role: string;
  status: 'Active' | 'Suspended' | 'Banned' | 'Graduated';
  cohort: string;
  permissions: string[];
}

export interface DebateMessage {
  id: string;
  role: 'user' | 'moderator';
  content: string;
  team?: 'A' | 'B';
  score?: number;
  timestamp: string;
  senderName?: string;
}

export interface RoomMessage {
  id: string;
  sender: string;
  text: string;
  time: string;
  recipient?: string;
}

export interface RoomTranscript {
  id: string;
  speaker: string;
  text: string;
  time: string;
  translatedText?: string;
}

export interface VirtualRoom {
  id: string;
  name: string;
  topic: string;
  color: string;
  participants: { id: string; name: string; avatar?: string; isMuted?: boolean; isVideoOff?: boolean; role?: string; }[];
  maxCapacity: number;
  facilitator: string;
  status: 'live' | 'idle';
  messages: RoomMessage[];
  transcripts: RoomTranscript[];
}

export interface IncidentReport {
  id: string;
  targetName: string;
  reporterName: string;
  description: string;
  channel: string;
  timestamp: string;
  status: 'Pending' | 'Reviewed' | 'Action Taken';
}

interface AdminStateContextType {
  siteConfig: SiteConfig;
  updateSiteConfig: (config: Partial<SiteConfig>) => void;
  mentors: Mentor[];
  addMentor: (mentor: Omit<Mentor, 'id' | 'slug'>) => void;
  updateMentor: (id: string, mentorUpdates: Partial<Mentor>) => void;
  deleteMentor: (id: string) => void;
  publications: Publication[];
  addPublication: (pub: Omit<Publication, 'id' | 'date'>) => void;
  updatePublication: (id: string, pubUpdates: Partial<Publication>) => void;
  deletePublication: (id: string) => void;
  fellowContents: FellowContent[];
  moderateFellowContent: (id: string, newStatus: FellowContent['status']) => void;
  deleteFellowContent: (id: string) => void;
  addFellowContent: (title: string, excerpt: string, contentType: FellowContent['contentType'], fellowName: string, fellowEmail: string) => void;
  auditLogs: AuditLogItem[];
  logAdminAction: (action: string, target: string, category: AuditLogItem['category']) => void;
  clearAuditLogs: () => void;
  
  // New synchronised collections
  users: UserItem[];
  updateUser: (userId: string, updates: Partial<UserItem>) => void;
  banUser: (userId: string) => void;
  deleteUser: (userId: string) => void;

  debates: DebateMessage[];
  addDebateMessage: (msg: Omit<DebateMessage, 'id' | 'timestamp'>) => void;
  clearDebates: () => void;

  virtualRooms: VirtualRoom[];
  addRoomMessage: (roomId: string, msg: Omit<RoomMessage, 'id' | 'time'>) => void;
  addRoomTranscript: (roomId: string, transcript: Omit<RoomTranscript, 'id' | 'time'>) => void;
  updateRoomTopic: (roomId: string, topic: string) => void;
  toggleParticipantMedia: (roomId: string, participantId: string, type: 'mic' | 'video' | 'joined' | 'left', extra?: any) => void;

  incidentReports: IncidentReport[];
  submitIncidentReport: (report: Omit<IncidentReport, 'id' | 'timestamp' | 'status'>) => void;
  updateReportStatus: (reportId: string, status: IncidentReport['status']) => void;

  // Chart state with ability to rectify and adjust stats
  membershipData: MembershipChartData[];
  growthData: GrowthChartData[];
  updateEngagementData: (month: string, field: keyof GrowthChartData, value: number) => void;
  updateMembershipCount: (region: string, count: number) => void;
  reseedMockContent: () => void;
}

const AdminStateContext = createContext<AdminStateContextType | undefined>(undefined);

export function useAdminState() {
  const context = useContext(AdminStateContext);
  if (!context) {
    throw new Error('useAdminState must be used within an AdminStateProvider');
  }
  return context;
}

const DEFAULT_CONFIG: SiteConfig = {
  maintenanceMode: false,
  lockOnboarding: false,
  copilotStateEnabled: true,
  secureHashLockRequired: true,
  defaultRoleForRegister: 'fellow',
  maxUploadMB: 25,
};

const DEFAULT_MENTORS: Mentor[] = [];
const DEFAULT_PUBLICATIONS: Publication[] = [];
const DEFAULT_FELLOW_CONTENT: FellowContent[] = [];
const DEFAULT_GROWTH_DATA: GrowthChartData[] = [];
const DEFAULT_MEMBERSHIP_DATA: MembershipChartData[] = [];
const DEFAULT_AUDIT_LOGS: AuditLogItem[] = [];
const DEFAULT_USERS: UserItem[] = [];
const DEFAULT_DEBATES: DebateMessage[] = [];
const DEFAULT_VIRTUAL_ROOMS: VirtualRoom[] = [];
const DEFAULT_INCIDENT_REPORTS: IncidentReport[] = [];

export const AdminStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isSuperAdmin, isAdminStaff } = useAuth();
  const hasHydratedFromServerRef = React.useRef(false);

  // State hydrated strictly from Supabase (empty defaults — zero mock seed data)
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_CONFIG);
  const [mentors, setMentors] = useState<Mentor[]>(DEFAULT_MENTORS);
  const [publications, setPublications] = useState<Publication[]>(DEFAULT_PUBLICATIONS);
  const [fellowContents, setFellowContents] = useState<FellowContent[]>(DEFAULT_FELLOW_CONTENT);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(DEFAULT_AUDIT_LOGS);
  const [membershipData, setMembershipData] = useState<MembershipChartData[]>(DEFAULT_MEMBERSHIP_DATA);
  const [growthData, setGrowthData] = useState<GrowthChartData[]>(DEFAULT_GROWTH_DATA);
  const [users, setUsers] = useState<UserItem[]>(DEFAULT_USERS);
  const [debates, setDebates] = useState<DebateMessage[]>(DEFAULT_DEBATES);
  const [virtualRooms, setVirtualRooms] = useState<VirtualRoom[]>(DEFAULT_VIRTUAL_ROOMS);
  const [incidentReports, setIncidentReports] = useState<IncidentReport[]>(DEFAULT_INCIDENT_REPORTS);

  // Persist admin state strictly to the admin-only public.admin_state table
  const saveToSupabase = React.useCallback(async (key: string, value: any) => {
    if (!isAdminStaff || !isSupabaseConfigured || !user?.id || !hasHydratedFromServerRef.current) {
      return;
    }
    if (key === 'site_config' && !isSuperAdmin) {
      return;
    }

    try {
      const { error } = await supabase
        .from('admin_state')
        .upsert(
          {
            key,
            value,
            updated_by: user.id,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'key' }
        );

      if (error) {
        console.warn(`Failed to save ${key} to admin_state:`, error.message);
      }
    } catch (err) {
      console.error(`Exception saving ${key} to Supabase:`, err);
    }
  }, [isAdminStaff, isSuperAdmin, user?.id]);

  // Persist each state strictly to Supabase public.admin_state (no localStorage fake seeds)
  useEffect(() => { saveToSupabase('site_config', siteConfig); }, [siteConfig]);
  useEffect(() => { saveToSupabase('mentors', mentors); }, [mentors]);
  useEffect(() => { saveToSupabase('publications', publications); }, [publications]);
  useEffect(() => { saveToSupabase('fellow_contents', fellowContents); }, [fellowContents]);
  useEffect(() => { saveToSupabase('membership_data', membershipData); }, [membershipData]);
  useEffect(() => { saveToSupabase('growth_data', growthData); }, [growthData]);
  useEffect(() => { saveToSupabase('debates', debates); }, [debates]);
  useEffect(() => { saveToSupabase('virtual_rooms', virtualRooms); }, [virtualRooms]);

  // Load admin state and subscribe ONLY for verified administrative staff
  useEffect(() => {
    if (!isAdminStaff || !isSupabaseConfigured) {
      hasHydratedFromServerRef.current = false;
      return;
    }

    let mounted = true;

    const applyAdminStateRow = (key: string, value: any) => {
      if (value === null || value === undefined) return;
      if (key === 'site_config') setSiteConfig(value);
      else if (key === 'mentors') setMentors(value);
      else if (key === 'publications') setPublications(value);
      else if (key === 'fellow_contents') setFellowContents(value);
      else if (key === 'audit_logs') setAuditLogs(value);
      else if (key === 'membership_data') setMembershipData(value);
      else if (key === 'growth_data') setGrowthData(value);
      else if (key === 'users') setUsers(value);
      else if (key === 'debates') setDebates(value);
      else if (key === 'virtual_rooms') setVirtualRooms(value);
      else if (key === 'incident_reports') setIncidentReports(value);
    };

    const fetchInitialState = async () => {
      try {
        const [adminRes, profilesRes, auditsRes, reportsRes] = await Promise.all([
          supabase.from('admin_state').select('key, value'),
          supabase.from('profiles').select('id, full_name, role, created_at').order('created_at', { ascending: false }),
          supabase.from('audit_logs').select('id, admin_name, action, target, category, created_at').order('created_at', { ascending: false }).limit(100),
          supabase.from('incident_reports').select('id, target_name, reporter_name, description, channel, status, created_at').order('created_at', { ascending: false }).limit(100),
        ]);

        if (!mounted) return;

        if (!adminRes.error && adminRes.data) {
          adminRes.data.forEach((row: any) => {
            applyAdminStateRow(row.key, row.value);
          });
        } else if (adminRes.error) {
          console.warn('Failed to load admin_state:', adminRes.error.message);
        }

        if (!profilesRes.error && profilesRes.data) {
          setUsers(
            profilesRes.data.map((p: any) => ({
              id: p.id,
              name: p.full_name || 'Fellow',
              email: '',
              role: normalizeRole(p.role),
              status: 'Active',
              cohort: 'Fellowship Cohort',
              permissions: getRolePermissions(p.role),
            }))
          );
        }

        if (!auditsRes.error && auditsRes.data) {
          setAuditLogs(
            auditsRes.data.map((a: any) => ({
              id: a.id,
              adminName: a.admin_name,
              action: a.action,
              target: a.target,
              category: a.category,
              timestamp: String(a.created_at || '').replace('T', ' ').substring(0, 19),
            }))
          );
        }

        if (!reportsRes.error && reportsRes.data) {
          setIncidentReports(
            reportsRes.data.map((r: any) => ({
              id: r.id,
              targetName: r.target_name,
              reporterName: r.reporter_name,
              description: r.description,
              channel: r.channel,
              status: r.status,
              timestamp: String(r.created_at || '').replace('T', ' ').substring(0, 16),
            }))
          );
        }
      } catch (err) {
        console.error('Exception fetching admin state:', err);
      } finally {
        if (mounted) {
          hasHydratedFromServerRef.current = true;
        }
      }
    };

    fetchInitialState();

    const channel = supabase
      .channel('admin-state-sync')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'admin_state',
        },
        (payload) => {
          const newRecord = payload.new as any;
          if (!mounted || !newRecord || !newRecord.key) return;
          applyAdminStateRow(newRecord.key, newRecord.value);
        }
      )
      .subscribe();

    return () => {
      mounted = false;
      hasHydratedFromServerRef.current = false;
      channel.unsubscribe();
    };
  }, [isAdminStaff]);

  // Logging utility persisted to public.audit_logs
  const logAdminAction = (action: string, target: string, category: AuditLogItem['category']) => {
    const adminName = user?.displayName || user?.email || 'Administrator';
    const tempId = `l-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newLog: AuditLogItem = {
      id: tempId,
      adminName,
      action,
      target,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      category
    };
    setAuditLogs(prev => [newLog, ...prev]);

    if (isSupabaseConfigured && user?.id) {
      supabase.from('audit_logs').insert({
        actor_id: user.id,
        admin_name: adminName,
        action,
        target,
        category,
      }).then(({ error }) => {
        if (error) console.warn('Could not persist audit log:', error.message);
      });
    }
  };

  const clearAuditLogs = () => {
    setAuditLogs([]);
    toast.info('Audit log view cleared.');
  };

  // Real-time fellow content listener - listens to genuine user publishing events only (no automated simulation notifications)
  useEffect(() => {
    const handleRealtimeContent = (e: CustomEvent<FellowContent>) => {
      if (e.detail) {
        setFellowContents(prev => [e.detail, ...prev]);
      }
    };

    window.addEventListener('gma_realtime_fellow_content' as any, handleRealtimeContent as any);
    return () => {
      window.removeEventListener('gma_realtime_fellow_content' as any, handleRealtimeContent as any);
    };
  }, []);

  // API implementations
  const updateSiteConfig = (configUpdates: Partial<SiteConfig>) => {
    setSiteConfig(prev => {
      const updated = { ...prev, ...configUpdates };
      logAdminAction('Updated global site configuration', JSON.stringify(configUpdates), 'System');
      return updated;
    });
    toast.success('Site-wide settings updated successfully!');
  };

  const reseedMockContent = () => {
    setSiteConfig(DEFAULT_CONFIG);
    setMentors([]);
    setPublications([]);
    setFellowContents([]);
    setAuditLogs([]);
    setMembershipData([]);
    setGrowthData([]);
    setDebates([]);
    setVirtualRooms([]);
    setIncidentReports([]);
    toast.success('Workspace reset to clean Supabase state.');
  };

  // MENTOR ACTIONS
  const addMentor = (mentor: Omit<Mentor, 'id' | 'slug'>) => {
    const slug = mentor.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const newMentor: Mentor = {
      ...mentor,
      id: `men-${Date.now()}`,
      slug
    };
    setMentors(prev => [...prev, newMentor]);
    logAdminAction(`Added new Mentor Profile: ${mentor.name}`, newMentor.id, 'Mentors');
    toast.success(`Mentor "${mentor.name}" has been registered into the faculty roster.`);
  };

  const updateMentor = (id: string, mentorUpdates: Partial<Mentor>) => {
    setMentors(prev => prev.map(m => {
      if (m.id === id) {
        const updated = { ...m, ...mentorUpdates };
        if (mentorUpdates.name) {
          updated.slug = mentorUpdates.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        }
        return updated;
      }
      return m;
    }));
    const mName = mentors.find(m => m.id === id)?.name || 'Mentor';
    logAdminAction(`Modified Mentor Profile: ${mName}`, id, 'Mentors');
    toast.success(`Mentor parameters for "${mName}" rectified successfully!`);
  };

  const deleteMentor = (id: string) => {
    const mName = mentors.find(m => m.id === id)?.name || 'Mentor';
    setMentors(prev => prev.filter(m => m.id !== id));
    logAdminAction(`Expelled Mentor Profile: ${mName}`, id, 'Mentors');
    toast.error(`Mentor "${mName}" removed from faculty roster.`);
  };

  // PUBLICATIONS ACTIONS
  const addPublication = (pub: Omit<Publication, 'id' | 'date'>) => {
    const newPub: Publication = {
      ...pub,
      id: `pub-${Date.now()}`,
      date: new Date().toISOString().substring(0, 10)
    };
    setPublications(prev => [newPub, ...prev]);
    logAdminAction(`Drafted Publication: "${pub.title}" [${pub.status}]`, newPub.id, 'Publications');
    toast.success(`Publication cataloged successfully as ${pub.status}.`);
  };

  const updatePublication = (id: string, pubUpdates: Partial<Publication>) => {
    setPublications(prev => prev.map(p => p.id === id ? { ...p, ...pubUpdates } : p));
    const title = publications.find(p => p.id === id)?.title || 'Article';
    logAdminAction(`Modified Publication: "${title}"`, id, 'Publications');
    toast.success(`Core text for "${title.substring(0, 30)}..." has been synchronized and saved.`);
  };

  const deletePublication = (id: string) => {
    const title = publications.find(p => p.id === id)?.title || 'Publication';
    setPublications(prev => prev.filter(p => p.id !== id));
    logAdminAction(`Discarded Publication: "${title}"`, id, 'Publications');
    toast.error(`Publication removed from database.`);
  };

  // FELLOW CONTENT MODERATION
  const moderateFellowContent = (id: string, newStatus: FellowContent['status']) => {
    setFellowContents(prev => prev.map(c => c.id === id ? { ...c, status: newStatus } : c));
    const item = fellowContents.find(c => c.id === id);
    const contentTitle = item?.title || 'Shared item';
    const publisher = item?.fellowName || 'Fellow';
    logAdminAction(`Moderated content item: "${contentTitle}" by ${publisher} to [${newStatus}]`, id, 'Moderation');
    
    if (newStatus === 'Flagged') {
      toast.warning(`Content flagged for immediate policy audit: "${contentTitle.substring(0, 20)}..."`);
    } else if (newStatus === 'Hidden') {
      toast.info(`Content hidden from general public feed.`);
    } else if (newStatus === 'Approved') {
      toast.success(`Content verified and whitelisted.`);
    } else {
      toast.success(`Content restored to Active status.`);
    }
  };

  // METRIC RECTIFICATION
  const updateEngagementData = (month: string, field: keyof GrowthChartData, value: number) => {
    setGrowthData(prev => prev.map(row => {
      if (row.month === month) {
        return { ...row, [field]: value };
      }
      return row;
    }));
    logAdminAction(`Rectified Growth Analytics for ${month}: set ${field} to ${value}`, `${month}-${field}`, 'System');
    toast.success('Growth database statistics updated instantly!');
  };

  const updateMembershipCount = (region: string, count: number) => {
    setMembershipData(prev => prev.map(row => {
      if (row.region === region) {
        return { ...row, count };
      }
      return row;
    }));
    logAdminAction(`Rectified membership statistics for ${region}: ${count}`, region, 'System');
    toast.success('Regional enrollment maps synchronized!');
  };

  // DELETE & ADD FELLOW CONTENT (Posts, files, etc)
  const deleteFellowContent = (id: string) => {
    const title = fellowContents.find(c => c.id === id)?.title || 'Post';
    setFellowContents(prev => prev.filter(c => c.id !== id));
    logAdminAction(`Permanently deleted Fellow content: "${title}"`, id, 'Moderation');
    toast.error(`Content item "${title}" deleted permanently.`);
  };

  const addFellowContent = (title: string, excerpt: string, contentType: FellowContent['contentType'], fellowName: string, fellowEmail: string) => {
    const newItem: FellowContent = {
      id: `fel-c-${Date.now()}`,
      fellowName,
      fellowEmail,
      contentType,
      title,
      excerpt,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
      status: 'Active'
    };

    (async () => {
      try {
        toast.loading('Reviewing content integrity...', { id: 'moderation-scan-active' });
        const scanResult = await scanContentAI(`${title} ${excerpt}`, title, fellowName);
        toast.dismiss('moderation-scan-active');
        
        if (scanResult.flagged) {
          newItem.status = 'Flagged';
          setFellowContents(prev => [newItem, ...prev]);
          await reportModerationViolation(newItem.id, newItem.contentType, newItem.title, newItem.fellowName, newItem.excerpt, scanResult);
          toast.warning(`Content submitted, but flagged for review by content moderator: "${scanResult.reason}"`, {
            duration: 5000
          });
        } else {
          setFellowContents(prev => [newItem, ...prev]);
          toast.success('Your discussion/content has been posted to the fellowship feed!');
        }
      } catch (err) {
        toast.dismiss('moderation-scan-active');
        setFellowContents(prev => [newItem, ...prev]);
        toast.success('Your discussion/content has been posted to the fellowship feed!');
      }
    })();
  };

  // USERS MANAGEMENT ACTIONS
  const updateUser = (userId: string, updates: Partial<UserItem>) => {
    const normalizedRole = updates.role ? normalizeRole(updates.role) : undefined;
    setUsers(prev => prev.map(u => {
      if (u.id === userId) {
        const merged = { ...u, ...updates };
        if (normalizedRole) {
          merged.role = normalizedRole;
          merged.permissions = getRolePermissions(normalizedRole);
        }
        return merged;
      }
      return u;
    }));
    const username = users.find(u => u.id === userId)?.name || 'Fellow';

    if (normalizedRole && isSupabaseConfigured && isSuperAdmin) {
      supabase
        .from('profiles')
        .update({ role: normalizedRole })
        .eq('id', userId)
        .then(({ error }) => {
          if (error) {
            console.warn('Could not persist role update to Supabase:', error.message);
            toast.error('Could not save role update. Please try again or contact an administrator.');
          } else {
            logAdminAction(`Assigned role "${normalizedRole}" to "${username}"`, userId, 'Security');
            toast.success(`Role for "${username}" saved to Supabase.`);
          }
        });
      return;
    }

    logAdminAction(`Updated user parameters for "${username}"`, userId, 'System');
    toast.success(`Roles/permissions for "${username}" updated!`);
  };

  const banUser = (userId: string) => {
    setUsers(prev => prev.map(u => {
      if (u.id === userId) {
        const newStatus = u.status === 'Banned' ? 'Active' : 'Banned';
        logAdminAction(`${newStatus === 'Banned' ? 'Banned' : 'Unbanned'} fellow account: ${u.name}`, userId, 'Security');
        toast.info(`Fellow account "${u.name}" has been ${newStatus === 'Banned' ? 'Banned' : 'Re-activated'}.`);
        return { ...u, status: newStatus };
      }
      return u;
    }));
  };

  const deleteUser = (userId: string) => {
    const username = users.find(u => u.id === userId)?.name || 'User';
    setUsers(prev => prev.filter(u => u.id !== userId));
    logAdminAction(`Expelled user account: ${username}`, userId, 'Security');
    toast.error(`Account for "${username}" has been fully purged from rosters.`);
  };

  // DEBATE ACTIONS
  const addDebateMessage = (msg: Omit<DebateMessage, 'id' | 'timestamp'>) => {
    const newMsg: DebateMessage = {
      ...msg,
      id: `deb-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setDebates(prev => [...prev, newMsg]);
  };

  const clearDebates = () => {
    setDebates([{
      id: `deb-init-${Date.now()}`,
      role: 'moderator',
      content: 'Debate terminal cleared by supervisor. Initiating new argument rounds.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }]);
  };

  // VIRTUAL ROOMS ACTIONS
  const addRoomMessage = (roomId: string, msg: Omit<RoomMessage, 'id' | 'time'>) => {
    setVirtualRooms(prev => prev.map(room => {
      if (room.id === roomId) {
        return {
          ...room,
          messages: [
            ...room.messages,
            {
              ...msg,
              id: `msg-${Date.now()}`,
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            }
          ]
        };
      }
      return room;
    }));
  };

  const addRoomTranscript = (roomId: string, transcript: Omit<RoomTranscript, 'id' | 'time'>) => {
    setVirtualRooms(prev => prev.map(room => {
      if (room.id === roomId) {
        return {
          ...room,
          transcripts: [
            ...room.transcripts,
            {
              ...transcript,
              id: `trans-${Date.now()}`,
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            }
          ]
        };
      }
      return room;
    }));
  };

  const updateRoomTopic = (roomId: string, topic: string) => {
    setVirtualRooms(prev => prev.map(room => {
      if (room.id === roomId) {
        logAdminAction(`Rectified room presentation focus for "${room.name}"`, roomId, 'System');
        return { ...room, topic };
      }
      return room;
    }));
    toast.success('Room presentation topic updated across nodes.');
  };

  const toggleParticipantMedia = (roomId: string, participantId: string, type: 'mic' | 'video' | 'joined' | 'left', extra?: any) => {
    setVirtualRooms(prev => prev.map(room => {
      if (room.id === roomId) {
        if (type === 'joined') {
          const alreadyIn = room.participants.some(p => p.name === extra?.name);
          if (alreadyIn) return room;
          return {
            ...room,
            participants: [...room.participants, { id: participantId, name: extra?.name || 'Fellow', avatar: '', isMuted: false, isVideoOff: false, role: 'Fellow' }]
          };
        }
        if (type === 'left') {
          return {
            ...room,
            participants: room.participants.filter(p => p.id !== participantId && p.name !== extra?.name)
          };
        }
        return {
          ...room,
          participants: room.participants.map(p => {
            if (p.id === participantId) {
              return {
                ...p,
                isMuted: type === 'mic' ? !p.isMuted : p.isMuted,
                isVideoOff: type === 'video' ? !p.isVideoOff : p.isVideoOff
              };
            }
            return p;
          })
        };
      }
      return room;
    }));
  };

  // INCIDENT REPORT ACTIONS (synced with public.incident_reports)
  const submitIncidentReport = (report: Omit<IncidentReport, 'id' | 'timestamp' | 'status'>) => {
    const newReport: IncidentReport = {
      ...report,
      id: `rep-${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
      status: 'Pending'
    };
    setIncidentReports(prev => [newReport, ...prev]);

    if (isSupabaseConfigured) {
      supabase.from('incident_reports').insert({
        reporter_id: user?.id || null,
        target_name: report.targetName,
        reporter_name: report.reporterName,
        description: report.description,
        channel: report.channel,
        status: 'Pending',
      }).then(({ error }) => {
        if (error) console.warn('Could not persist incident report:', error.message);
      });
    }

    logAdminAction(`Incident logged against "${report.targetName}" in ${report.channel}`, newReport.id, 'Security');
  };

  const updateReportStatus = (reportId: string, status: IncidentReport['status']) => {
    setIncidentReports(prev => prev.map(r => r.id === reportId ? { ...r, status } : r));

    if (isSupabaseConfigured && isAdminStaff) {
      supabase.from('incident_reports').update({ status }).eq('id', reportId).then(({ error }) => {
        if (error) console.warn('Could not update incident report:', error.message);
      });
    }

    const reportItem = incidentReports.find(r => r.id === reportId);
    if (reportItem) {
      logAdminAction(`Updated incident report status for target "${reportItem.targetName}" to [${status}]`, reportId, 'Security');
      toast.success(`Incident report against "${reportItem.targetName}" marked as ${status}.`);
    }
  };

  return (
    <AdminStateContext.Provider value={{
      siteConfig,
      updateSiteConfig,
      mentors,
      addMentor,
      updateMentor,
      deleteMentor,
      publications,
      addPublication,
      updatePublication,
      deletePublication,
      fellowContents,
      moderateFellowContent,
      deleteFellowContent,
      addFellowContent,
      auditLogs,
      logAdminAction,
      clearAuditLogs,
      membershipData,
      growthData,
      updateEngagementData,
      updateMembershipCount,
      reseedMockContent,
      
      // New synchronised collections & methods
      users,
      updateUser,
      banUser,
      deleteUser,
      debates,
      addDebateMessage,
      clearDebates,
      virtualRooms,
      addRoomMessage,
      addRoomTranscript,
      updateRoomTopic,
      toggleParticipantMedia,
      incidentReports,
      submitIncidentReport,
      updateReportStatus
    }}>
      {children}
    </AdminStateContext.Provider>
  );
};
