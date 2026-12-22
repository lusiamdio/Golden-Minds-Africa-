import React, { useState, useMemo, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate, useParams, useLocation } from 'react-router-dom';
import {
  BookOpen,
  Search,
  Download,
  Bookmark,
  CheckCircle2,
  Clock,
  Calendar,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Printer,
  Video,
  Award,
  FileText,
  Layers,
  Target,
  ExternalLink,
  Play,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import {
  CURRICULUM_MODULES,
  FELLOWSHIP_CURRICULUM,
  FINAL_BRIEF_RUBRIC,
  SessionCurriculum,
  getSessionById,
} from '../data/fellowshipCurriculum';
import {
  FELLOWSHIP_CAPABILITIES,
  FINAL_DELIVERABLE,
  PROGRAMME_OVERVIEW,
  PROGRAMME_PDF_URL,
  STANDARD_SESSION_FORMAT,
  parseLocalDate,
} from '../data/fellowshipSchedule';

interface SessionProgress {
  read: boolean;
  quizScore: number; // 0-100
  quizAttempted: boolean;
}

type ProgressMap = Record<string, SessionProgress>;
type NotesMap = Record<string, string>;
type ChecklistMap = Record<string, boolean>;

function getSessionCompletion(prog?: SessionProgress): number {
  if (!prog) return 0;
  const readPoints = prog.read ? 50 : 0;
  const quizPoints = prog.quizAttempted ? Math.round((prog.quizScore / 100) * 50) : 0;
  return Math.min(100, readPoints + quizPoints);
}

function CircularProgress({ percentage, size = 40 }: { percentage: number; size?: number }) {
  const radius = size * 0.4;
  const strokeWidth = Math.max(2.5, size * 0.09);
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg className="transform -rotate-90" width={size} height={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          className="stroke-gray-200 dark:stroke-gray-800"
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          className="stroke-amber-500 transition-all duration-500 ease-out"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="transparent"
        />
      </svg>
      <span className="absolute text-[10px] font-bold font-mono text-gray-800 dark:text-gray-200">
        {percentage}%
      </span>
    </div>
  );
}

function downloadProgrammePdf() {
  fetch(PROGRAMME_PDF_URL)
    .then((res) => {
      if (!res.ok) throw new Error('Download failed');
      return res.blob();
    })
    .then((blob) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'golden-minds-fellowship.pdf';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success('Downloading golden-minds-fellowship.pdf');
    })
    .catch(() => {
      const fallback = document.createElement('a');
      fallback.href = PROGRAMME_PDF_URL;
      fallback.download = 'golden-minds-fellowship.pdf';
      document.body.appendChild(fallback);
      fallback.click();
      document.body.removeChild(fallback);
    });
}

function LearningHubMain() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { weekId } = useParams();

  const [progress, setProgress] = useState<ProgressMap>({});
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [notes, setNotes] = useState<NotesMap>({});
  const [checklist, setChecklist] = useState<ChecklistMap>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedModules, setExpandedModules] = useState<Record<number, boolean>>(() => {
    const initial: Record<number, boolean> = { 1: true, 2: true };
    if (weekId) {
      const num = parseInt(weekId.replace(/\D/g, ''), 10);
      if (num >= 1 && num <= 6) initial[num] = true;
    }
    return initial;
  });

  useEffect(() => {
    let active = true;
    if (!user?.id || !isSupabaseConfigured) {
      setProgress({});
      setBookmarks([]);
      setNotes({});
      setChecklist({});
      return;
    }

    const loadLearningData = async () => {
      try {
        const [progRes, bmRes, noteRes, checkRes] = await Promise.all([
          supabase.from('learning_progress').select('session_id, is_read, quiz_score, quiz_attempted').eq('user_id', user.id),
          supabase.from('user_bookmarks').select('session_id').eq('user_id', user.id),
          supabase.from('user_notes').select('session_id, content').eq('user_id', user.id),
          supabase.from('brief_checklists').select('item_key, checked').eq('user_id', user.id),
        ]);

        if (!active) return;

        if (!progRes.error && progRes.data) {
          const map: ProgressMap = {};
          progRes.data.forEach((row: any) => {
            map[row.session_id] = {
              read: Boolean(row.is_read),
              quizScore: Number(row.quiz_score || 0),
              quizAttempted: Boolean(row.quiz_attempted),
            };
          });
          setProgress(map);
        }

        if (!bmRes.error && bmRes.data) {
          setBookmarks(bmRes.data.map((row: any) => row.session_id));
        }

        if (!noteRes.error && noteRes.data) {
          const map: NotesMap = {};
          noteRes.data.forEach((row: any) => {
            map[row.session_id] = row.content || '';
          });
          setNotes(map);
        }

        if (!checkRes.error && checkRes.data) {
          const map: ChecklistMap = {};
          checkRes.data.forEach((row: any) => {
            map[row.item_key] = Boolean(row.checked);
          });
          setChecklist(map);
        }
      } catch (err) {
        console.warn('Learning Hub Supabase sync notice:', err);
      }
    };

    loadLearningData();
    return () => {
      active = false;
    };
  }, [user?.id, location.pathname]);

  const activeTab: 'modules' | 'capabilities' | 'vault' | 'search' = useMemo(() => {
    if (location.pathname.includes('/capabilities')) return 'capabilities';
    if (location.pathname.includes('/vault')) return 'vault';
    if (location.pathname.includes('/search')) return 'search';
    return 'modules';
  }, [location.pathname]);

  const toggleModule = (modId: number) => {
    setExpandedModules((prev) => ({ ...prev, [modId]: !prev[modId] }));
  };

  const toggleBookmark = async (session: SessionCurriculum, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const exists = bookmarks.includes(session.id);
    const updated = exists
      ? bookmarks.filter((id) => id !== session.id)
      : [...bookmarks, session.id];
    setBookmarks(updated);

    if (user?.id && isSupabaseConfigured) {
      try {
        const res = exists
          ? await supabase.from('user_bookmarks').delete().eq('user_id', user.id).eq('session_id', session.id)
          : await supabase.from('user_bookmarks').upsert({ user_id: user.id, session_id: session.id }, { onConflict: 'user_id,session_id' });
        if (res.error) throw res.error;
      } catch (err) {
        console.warn('Bookmark sync notice:', err);
        setBookmarks(bookmarks);
        toast.error('Could not sync bookmark to your account.');
        return;
      }
    }

    toast.success(
      exists
        ? `Removed Session ${session.sessionNumber} from Knowledge Vault.`
        : `Saved Session ${session.sessionNumber} to Knowledge Vault.`
    );
  };

  const toggleChecklistItem = async (key: string) => {
    const nextValue = !checklist[key];
    setChecklist((prev) => ({ ...prev, [key]: nextValue }));
    if (user?.id && isSupabaseConfigured) {
      try {
        const { error } = await supabase
          .from('brief_checklists')
          .upsert(
            { user_id: user.id, item_key: key, checked: nextValue, updated_at: new Date().toISOString() },
            { onConflict: 'user_id,item_key' }
          );
        if (error) throw error;
      } catch (err) {
        console.warn('Checklist sync notice:', err);
        setChecklist((prev) => ({ ...prev, [key]: !nextValue }));
        toast.error('Could not save checklist item.');
      }
    }
  };

  const completedSessions = useMemo(
    () =>
      FELLOWSHIP_CURRICULUM.filter((s) => getSessionCompletion(progress[s.id]) === 100).length,
    [progress]
  );

  const overallPercent = useMemo(() => {
    const sum = FELLOWSHIP_CURRICULUM.reduce(
      (acc, s) => acc + getSessionCompletion(progress[s.id]),
      0
    );
    return Math.round(sum / FELLOWSHIP_CURRICULUM.length);
  }, [progress]);

  const getModulePercent = (moduleId: number) => {
    const sessions = FELLOWSHIP_CURRICULUM.filter((s) => s.moduleId === moduleId);
    if (!sessions.length) return 0;
    const sum = sessions.reduce((acc, s) => acc + getSessionCompletion(progress[s.id]), 0);
    return Math.round(sum / sessions.length);
  };

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return FELLOWSHIP_CURRICULUM;
    return FELLOWSHIP_CURRICULUM.filter((s) => {
      const haystack = [
        `session ${s.sessionNumber}`,
        `module ${s.moduleId}`,
        s.moduleTitle,
        s.phaseLabel,
        s.title,
        s.summary,
        s.caseStudyTitle,
        s.caseStudyText,
        s.exerciseTitle,
        ...s.concepts.map((c) => `${c.term} ${c.definition}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [searchQuery]);

  const bookmarkedSessions = useMemo(
    () => FELLOWSHIP_CURRICULUM.filter((s) => bookmarks.includes(s.id)),
    [bookmarks]
  );

  const checklistTotal = FINAL_BRIEF_RUBRIC.reduce((acc, p) => acc + p.checklist.length, 0);
  const checklistDone = Object.values(checklist).filter(Boolean).length;

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-6 sm:space-y-8">
      {/* Executive Header */}
      <div className="rounded-2xl bg-[#0d1c33] text-white border border-amber-500/30 p-6 sm:p-8 relative overflow-hidden">
        <div className="absolute top-0 left-0 bottom-0 w-1.5 bg-amber-500" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pl-2">
          <div className="space-y-2 max-w-3xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-400">
              Golden Minds Africa · {PROGRAMME_OVERVIEW.dateRange}
            </p>
            <h1 className="text-2xl sm:text-4xl font-serif font-bold tracking-tight">
              Fellowship Learning Hub
            </h1>
            <p className="text-sm sm:text-base text-gray-300 leading-relaxed">
              {PROGRAMME_OVERVIEW.subtitle}. Structured executive briefings, continental case studies, interactive exercises, and knowledge checks across all 6 modules and 18 live sessions.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
            <div className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 min-w-[210px]">
              <div className="flex items-center justify-between text-xs text-gray-300 mb-1.5">
                <span>Programme Progress</span>
                <span className="font-mono font-bold text-amber-400">{overallPercent}%</span>
              </div>
              <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-500 transition-all duration-500"
                  style={{ width: `${overallPercent}%` }}
                />
              </div>
              <p className="text-[11px] text-gray-400 mt-1.5 font-mono">
                {completedSessions} / {FELLOWSHIP_CURRICULUM.length} sessions completed
              </p>
            </div>

            <a
              href={PROGRAMME_PDF_URL}
              download="golden-minds-fellowship.pdf"
              onClick={(e) => {
                e.preventDefault();
                downloadProgrammePdf();
              }}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-[#0d1c33] font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Programme PDF
            </a>
          </div>
        </div>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {PROGRAMME_OVERVIEW.metrics.map((m) => (
          <div
            key={m.value}
            className="bg-white dark:bg-[#141414] rounded-xl border border-gray-200 dark:border-gray-800 border-t-2 border-t-amber-500 p-4"
          >
            <div className="text-lg sm:text-xl font-serif font-bold text-gray-900 dark:text-white">
              {m.value}
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{m.detail}</div>
          </div>
        ))}
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 dark:border-gray-800 pb-3">
        <div className="flex flex-wrap gap-1.5 sm:gap-2">
          {[
            { id: 'modules', label: 'Curriculum (6 Modules)', path: '/learning-hub/modules', icon: Layers },
            { id: 'capabilities', label: 'Capabilities & Brief', path: '/learning-hub/capabilities', icon: Award },
            { id: 'vault', label: `Knowledge Vault (${bookmarks.length})`, path: '/learning-hub/vault', icon: Bookmark },
            { id: 'search', label: 'Search', path: '/learning-hub/search', icon: Search },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => navigate(tab.path)}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0d1c33] text-white dark:bg-amber-500 dark:text-[#0d1c33]'
                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          onClick={() => navigate('/calendar')}
          className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-1.5 cursor-pointer"
        >
          <Calendar className="w-3.5 h-3.5" />
          Open Smart Calendar
        </button>
      </div>

      {/* TAB 1: CURRICULUM (6 MODULES, 18 SESSIONS) */}
      {activeTab === 'modules' && (
        <div className="space-y-4">
          {CURRICULUM_MODULES.map((mod) => {
            const isExpanded = Boolean(expandedModules[mod.id]);
            const modPercent = getModulePercent(mod.id);
            return (
              <div
                key={mod.id}
                className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleModule(mod.id)}
                  className="w-full p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 text-left hover:bg-gray-50/70 dark:hover:bg-gray-900/40 transition-colors cursor-pointer"
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2.5 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider ${mod.badgeClass}`}>
                        Module {mod.id}
                      </span>
                      <span className="text-[11px] font-mono font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        {mod.phaseLabel}
                      </span>
                    </div>
                    <h2 className="text-lg sm:text-xl font-serif font-bold text-gray-900 dark:text-white">
                      {mod.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 max-w-4xl">
                      {mod.topics}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 shrink-0 self-end md:self-center">
                    <CircularProgress percentage={modPercent} size={44} />
                    <div className="text-gray-400">
                      {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                    </div>
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-gray-100 dark:border-gray-800 p-5 sm:p-6 space-y-4 bg-gray-50/40 dark:bg-black/20">
                    {/* Sessions list */}
                    <div className="grid grid-cols-1 gap-3">
                      {mod.sessions.map((session) => {
                        const completion = getSessionCompletion(progress[session.id]);
                        const isSaved = bookmarks.includes(session.id);
                        const d = parseLocalDate(session.date);
                        return (
                          <div
                            key={session.id}
                            onClick={() => navigate(`/learning-hub/read/${session.id}`)}
                            className="bg-white dark:bg-[#141414] rounded-xl border border-gray-200 dark:border-gray-800 hover:border-amber-500/70 p-4 sm:p-5 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                          >
                            <div className="flex items-start gap-4 flex-1 min-w-0">
                              <div className="w-11 h-11 rounded-xl bg-[#0d1c33] text-amber-400 dark:bg-amber-500/15 dark:text-amber-300 flex flex-col items-center justify-center shrink-0 font-mono">
                                <span className="text-[9px] uppercase leading-none opacity-80">S</span>
                                <span className="text-base font-bold leading-tight">{session.sessionNumber}</span>
                              </div>
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-500 dark:text-gray-400">
                                  <span className="font-semibold text-amber-700 dark:text-amber-400">
                                    {d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ({session.dayOfWeek})
                                  </span>
                                  <span>·</span>
                                  <span>{session.time}</span>
                                  <span>·</span>
                                  <span>{session.readTime}</span>
                                  {session.isFinalShowcase && (
                                    <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold uppercase text-[10px]">
                                      Final Showcase
                                    </span>
                                  )}
                                </div>
                                <h3 className="text-sm sm:text-base font-serif font-bold text-gray-900 dark:text-white">
                                  {session.title}
                                </h3>
                                <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2">
                                  {session.summary}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                              {completion === 100 ? (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                  <CheckCircle2 className="w-4 h-4" /> Completed
                                </span>
                              ) : completion > 0 ? (
                                <span className="text-xs font-mono font-semibold text-amber-700 dark:text-amber-400">
                                  {completion}%
                                </span>
                              ) : null}

                              <button
                                type="button"
                                onClick={(e) => toggleBookmark(session, e)}
                                aria-label={isSaved ? 'Remove bookmark' : 'Save to Knowledge Vault'}
                                className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                                  isSaved
                                    ? 'border-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                    : 'border-gray-200 dark:border-gray-700 text-gray-400 hover:text-gray-800 dark:hover:text-white'
                                }`}
                              >
                                <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
                              </button>

                              <span className="px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-xs font-semibold inline-flex items-center gap-1.5">
                                <BookOpen className="w-3.5 h-3.5" />
                                Read Brief
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Curated Video Lectures (3 per module / week) */}
                    <div className="space-y-2.5 pt-2">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                          <Video className="w-3.5 h-3.5" />
                          Module Video Lectures ({mod.sessions.length})
                        </p>
                        <span className="text-[11px] text-gray-500 dark:text-gray-400">
                          3 curated YouTube lectures for Module {mod.id}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {mod.sessions.map((session) => (
                          <div
                            key={`vid-${session.id}`}
                            className="bg-white dark:bg-[#141414] rounded-xl border border-gray-200 dark:border-gray-800 hover:border-amber-500/70 overflow-hidden flex flex-col transition-colors"
                          >
                            <button
                              type="button"
                              onClick={() => navigate(`/learning-hub/read/${session.id}#video-lecture`)}
                              className="relative aspect-video bg-[#0d1c33] overflow-hidden group cursor-pointer w-full text-left"
                            >
                              <img
                                src={`https://i.ytimg.com/vi/${session.video.youtubeId}/hqdefault.jpg`}
                                alt={session.video.title}
                                loading="lazy"
                                className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-300"
                              />
                              <div className="absolute inset-0 bg-black/35 flex items-center justify-center group-hover:bg-black/25 transition-colors">
                                <span className="w-11 h-11 rounded-full bg-amber-500 text-[#0d1c33] flex items-center justify-center shadow-lg">
                                  <Play className="w-5 h-5 ml-0.5" fill="currentColor" />
                                </span>
                              </div>
                              <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 text-white text-[10px] font-mono font-semibold">
                                Session {session.sessionNumber}
                              </span>
                            </button>
                            <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                              <div>
                                <p className="text-xs font-semibold text-gray-900 dark:text-white line-clamp-2 leading-snug">
                                  {session.video.title}
                                </p>
                                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                                  {session.video.channel}
                                </p>
                              </div>
                              <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-800 text-[11px]">
                                <button
                                  type="button"
                                  onClick={() => navigate(`/learning-hub/read/${session.id}#video-lecture`)}
                                  className="font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                                >
                                  Watch in Hub
                                </button>
                                <a
                                  href={session.video.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white inline-flex items-center gap-1"
                                >
                                  YouTube <ExternalLink className="w-3 h-3" />
                                </a>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Phase Exercise / Outcome Callout */}
                    <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm">
                      <p className="text-gray-900 dark:text-gray-100">
                        <span className="font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider text-[11px] mr-2">
                          {mod.exerciseLabel}:
                        </span>
                        {mod.exerciseText}
                      </p>
                      <button
                        onClick={() => navigate(`/learning-hub/read/${mod.sessions[mod.sessions.length - 1].id}`)}
                        className="text-xs font-semibold text-amber-800 dark:text-amber-300 hover:underline shrink-0 cursor-pointer"
                      >
                        Open Capstone Session →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: CAPABILITIES & FINAL LEADERSHIP BRIEF */}
      {activeTab === 'capabilities' && (
        <div className="space-y-8">
          {/* Six Capabilities */}
          <div className="space-y-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
                Fellowship Completion
              </p>
              <h2 className="text-2xl font-serif font-bold text-gray-900 dark:text-white mt-1">
                Six capabilities every fellow will demonstrate
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {FELLOWSHIP_CAPABILITIES.map((cap) => {
                const relatedCount = FELLOWSHIP_CURRICULUM.filter((s) =>
                  s.linkedCapabilities.includes(cap.title)
                ).length;
                return (
                  <div
                    key={cap.number}
                    className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 border-t-2 border-t-amber-500 p-5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-400">
                        {cap.number}
                      </span>
                      <h3 className="font-serif font-bold text-lg text-gray-900 dark:text-white">
                        {cap.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                        {cap.description}
                      </p>
                    </div>
                    <p className="text-[11px] font-mono text-gray-400 pt-2 border-t border-gray-100 dark:border-gray-800">
                      Mapped to {relatedCount} fellowship session{relatedCount === 1 ? '' : 's'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Standard 60-Minute Session Format */}
          <div className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 p-6 sm:p-8 space-y-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
                Standard Session Format
              </p>
              <h3 className="text-xl sm:text-2xl font-serif font-bold text-gray-900 dark:text-white mt-1">
                60 minutes. Highly interactive.
              </h3>
            </div>
            <div className="space-y-2.5">
              {STANDARD_SESSION_FORMAT.map((slot) => (
                <div
                  key={slot.time}
                  className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-8 p-4 rounded-xl border border-gray-200 dark:border-gray-800 border-l-4 border-l-amber-500 bg-gray-50/50 dark:bg-gray-900/40"
                >
                  <span className="font-mono font-bold text-sm text-amber-700 dark:text-amber-400 w-32 shrink-0">
                    {slot.time}
                  </span>
                  <span className="font-serif text-base text-gray-900 dark:text-white">
                    {slot.title}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Final Fellowship Deliverable & Interactive Readiness Checklist */}
          <div className="rounded-2xl bg-[#0d1c33] text-white border border-amber-500/40 p-6 sm:p-8 space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2 max-w-3xl">
                <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
                  {FINAL_DELIVERABLE.label}
                </p>
                <h3 className="text-3xl sm:text-4xl font-serif font-bold">
                  {FINAL_DELIVERABLE.title}
                </h3>
                <p className="text-sm sm:text-base text-gray-200 leading-relaxed">
                  {FINAL_DELIVERABLE.description}
                </p>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-right shrink-0">
                <span className="text-[11px] uppercase tracking-wider text-gray-400 block">
                  Readiness Checklist
                </span>
                <span className="text-xl font-mono font-bold text-amber-400">
                  {checklistDone} / {checklistTotal}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {FINAL_BRIEF_RUBRIC.map((pillar) => (
                <div
                  key={pillar.title}
                  className="bg-white/5 border border-amber-400/40 rounded-xl p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-serif font-bold text-lg text-white">{pillar.title}</h4>
                    <span className="text-xs font-mono font-bold text-amber-400">
                      {pillar.weight}
                    </span>
                  </div>
                  <p className="text-xs text-gray-300 leading-relaxed">{pillar.prompt}</p>
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    {pillar.checklist.map((item, idx) => {
                      const key = `${pillar.title}-${idx}`;
                      const checked = Boolean(checklist[key]);
                      return (
                        <label
                          key={key}
                          className="flex items-start gap-2.5 text-xs text-gray-200 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleChecklistItem(key)}
                            className="mt-0.5 accent-amber-500 rounded cursor-pointer"
                          />
                          <span className={checked ? 'line-through text-gray-400' : ''}>
                            {item}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <p className="text-sm italic text-amber-300 font-serif">
              {FINAL_DELIVERABLE.motto}
            </p>
          </div>
        </div>
      )}

      {/* TAB 3: KNOWLEDGE VAULT */}
      {activeTab === 'vault' && (
        <div className="space-y-4">
          {bookmarkedSessions.length === 0 ? (
            <div className="bg-white dark:bg-[#141414] rounded-2xl border border-dashed border-gray-300 dark:border-gray-700 p-12 text-center space-y-2">
              <Bookmark className="w-8 h-8 text-gray-300 dark:text-gray-600 mx-auto" />
              <h3 className="font-serif font-bold text-lg text-gray-900 dark:text-white">
                Your Knowledge Vault is empty
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto">
                Bookmark any session briefing from the Curriculum to keep key readings, case studies, and your seminar notes organized here.
              </p>
              <button
                onClick={() => navigate('/learning-hub/modules')}
                className="mt-3 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold cursor-pointer"
              >
                Browse Curriculum
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {bookmarkedSessions.map((session) => (
                <div
                  key={session.id}
                  onClick={() => navigate(`/learning-hub/read/${session.id}`)}
                  className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 hover:border-amber-500 p-5 space-y-3 cursor-pointer transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-mono uppercase tracking-wider text-amber-700 dark:text-amber-400 font-semibold">
                        Session {session.sessionNumber} · Module {session.moduleId}
                      </p>
                      <h3 className="font-serif font-bold text-base text-gray-900 dark:text-white mt-0.5">
                        {session.title}
                      </h3>
                    </div>
                    <button
                      onClick={(e) => toggleBookmark(session, e)}
                      className="text-amber-500 p-1 cursor-pointer"
                      aria-label="Remove bookmark"
                    >
                      <Bookmark className="w-4 h-4" fill="currentColor" />
                    </button>
                  </div>
                  <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2">
                    {session.summary}
                  </p>
                  {notes[session.id] && (
                    <div className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/20 text-xs text-gray-700 dark:text-gray-300 line-clamp-2">
                      <span className="font-semibold text-amber-700 dark:text-amber-400 mr-1">
                        Note:
                      </span>
                      {notes[session.id]}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SEARCH */}
      {activeTab === 'search' && (
        <div className="space-y-5">
          <div className="relative">
            <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sessions, modules, concepts (e.g. BATNA, AfCFTA, Botswana, Imihigo, BLUF)..."
              className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-white dark:bg-[#141414] border border-gray-200 dark:border-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <p className="text-xs text-gray-500 dark:text-gray-400 font-mono">
            Showing {searchResults.length} of {FELLOWSHIP_CURRICULUM.length} sessions
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {searchResults.map((session) => (
              <div
                key={session.id}
                onClick={() => navigate(`/learning-hub/read/${session.id}`)}
                className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 hover:border-amber-500 p-5 space-y-2 cursor-pointer transition-colors"
              >
                <p className="text-[11px] font-mono font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                  Session {session.sessionNumber} · {session.phaseLabel}
                </p>
                <h3 className="font-serif font-bold text-base text-gray-900 dark:text-white">
                  {session.title}
                </h3>
                <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2">
                  {session.summary}
                </p>
                <p className="text-[11px] text-gray-400 pt-1">
                  Case Study: {session.caseStudyTitle}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SessionBriefReader() {
  const { user, accessToken } = useAuth();
  const { materialId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const session = getSessionById(materialId);
  const [progress, setProgress] = useState<ProgressMap>({});
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [noteText, setNoteText] = useState<string>('');
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const noteSaveTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setAnswers({});
    setQuizSubmitted(false);
    let active = true;

    if (!user?.id || !isSupabaseConfigured || !materialId) {
      setNoteText('');
      return;
    }

    const loadSessionData = async () => {
      try {
        const [progRes, bmRes, noteRes] = await Promise.all([
          supabase
            .from('learning_progress')
            .select('session_id, is_read, quiz_score, quiz_attempted')
            .eq('user_id', user.id)
            .eq('session_id', materialId)
            .maybeSingle(),
          supabase
            .from('user_bookmarks')
            .select('session_id')
            .eq('user_id', user.id)
            .eq('session_id', materialId)
            .maybeSingle(),
          supabase
            .from('user_notes')
            .select('content')
            .eq('user_id', user.id)
            .eq('session_id', materialId)
            .maybeSingle(),
        ]);

        if (!active) return;

        if (!progRes.error && progRes.data) {
          setProgress({
            [materialId]: {
              read: Boolean(progRes.data.is_read),
              quizScore: Number(progRes.data.quiz_score || 0),
              quizAttempted: Boolean(progRes.data.quiz_attempted),
            },
          });
        } else {
          setProgress({});
        }

        if (!bmRes.error && bmRes.data) {
          setBookmarks([bmRes.data.session_id]);
        } else {
          setBookmarks([]);
        }

        if (!noteRes.error && noteRes.data) {
          setNoteText(noteRes.data.content || '');
        } else {
          setNoteText('');
        }
      } catch (err) {
        console.warn('Session sync notice:', err);
      }
    };

    loadSessionData();
    return () => {
      active = false;
      if (noteSaveTimerRef.current) clearTimeout(noteSaveTimerRef.current);
    };
  }, [materialId, user?.id]);

  useEffect(() => {
    if (location.hash === '#video-lecture') {
      const el = document.getElementById('video-lecture');
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
      }
    }
  }, [location.hash, materialId]);

  if (!session) {
    return (
      <div className="p-8 max-w-3xl mx-auto text-center space-y-4">
        <h2 className="text-2xl font-serif font-bold text-gray-900 dark:text-white">
          Session Briefing Not Found
        </h2>
        <button
          onClick={() => navigate('/learning-hub/modules')}
          className="px-4 py-2 rounded-xl bg-amber-600 text-white text-sm font-semibold cursor-pointer"
        >
          Return to Curriculum
        </button>
      </div>
    );
  }

  const currentProg = progress[session.id] || {
    read: false,
    quizScore: 0,
    quizAttempted: false,
  };
  const isBookmarked = bookmarks.includes(session.id);
  const parsedDate = parseLocalDate(session.date);
  const prevSession = FELLOWSHIP_CURRICULUM.find(
    (s) => s.sessionNumber === session.sessionNumber - 1
  );
  const nextSession = FELLOWSHIP_CURRICULUM.find(
    (s) => s.sessionNumber === session.sessionNumber + 1
  );

  const persistProgress = async (updated: SessionProgress) => {
    const next = { ...progress, [session.id]: updated };
    setProgress(next);

    if (user?.id && isSupabaseConfigured) {
      try {
        const { error } = await supabase.from('learning_progress').upsert(
          {
            user_id: user.id,
            session_id: session.id,
            is_read: updated.read,
            quiz_score: updated.quizScore,
            quiz_attempted: updated.quizAttempted,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,session_id' }
        );
        if (error) throw error;
      } catch (err) {
        console.warn('Progress sync notice:', err);
        toast.error('Could not save learning progress to your account.');
      }
    }
  };

  const handleToggleRead = () => {
    const nextRead = !currentProg.read;
    persistProgress({ ...currentProg, read: nextRead });
    toast.success(
      nextRead
        ? `Session ${session.sessionNumber} marked as read.`
        : `Session ${session.sessionNumber} unmarked.`
    );
  };

  const handleToggleBookmark = async () => {
    const updated = isBookmarked
      ? bookmarks.filter((id) => id !== session.id)
      : [...bookmarks, session.id];
    setBookmarks(updated);

    if (user?.id && isSupabaseConfigured) {
      try {
        const res = isBookmarked
          ? await supabase.from('user_bookmarks').delete().eq('user_id', user.id).eq('session_id', session.id)
          : await supabase.from('user_bookmarks').upsert({ user_id: user.id, session_id: session.id }, { onConflict: 'user_id,session_id' });
        if (res.error) throw res.error;
      } catch (err) {
        console.warn('Bookmark sync notice:', err);
        setBookmarks(bookmarks);
        toast.error('Could not update bookmark.');
        return;
      }
    }

    toast.success(
      isBookmarked ? 'Removed from Knowledge Vault.' : 'Saved to Knowledge Vault.'
    );
  };

  const handleSaveNote = (value: string) => {
    setNoteText(value);
    if (!user?.id || !isSupabaseConfigured) return;
    if (noteSaveTimerRef.current) clearTimeout(noteSaveTimerRef.current);
    noteSaveTimerRef.current = setTimeout(async () => {
      try {
        const { error } = await supabase.from('user_notes').upsert(
          {
            user_id: user.id,
            session_id: session.id,
            content: value,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,session_id' }
        );
        if (error) console.warn('Note sync notice:', error.message);
      } catch (err) {
        console.warn('Note sync exception:', err);
      }
    }, 500);
  };

  const handleSubmitQuiz = async () => {
    if (Object.keys(answers).length < session.quiz.length) {
      toast.error('Please answer every knowledge check question first.');
      return;
    }

    const answerList = session.quiz.map((_, idx) => answers[idx]);

    if (user?.id && accessToken) {
      try {
        const res = await fetch('/api/learning/quiz/submit', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            sessionId: session.id,
            answers: answerList,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          toast.error(data?.error || 'Could not grade quiz right now. Please try again.');
          return;
        }
        const score = Number(data.score ?? 0);
        setQuizSubmitted(true);
        setProgress((prev) => ({
          ...prev,
          [session.id]: {
            read: true,
            quizScore: Math.max(prev[session.id]?.quizScore || 0, score),
            quizAttempted: true,
          },
        }));
        if (score === 100) {
          toast.success(`Perfect score (${score}%). Session ${session.sessionNumber} completed!`);
        } else {
          toast.info(`Score: ${score}%. Review the explanations below to strengthen mastery.`);
        }
        return;
      } catch {
        toast.error('Unable to reach grading server. Please try again.');
        return;
      }
    }

    toast.error('Please sign in to submit and record your quiz score.');
  };

  const completionPercent = getSessionCompletion(currentProg);

  return (
    <div className="p-4 sm:p-8 max-w-5xl mx-auto space-y-6 sm:space-y-8">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <button
          onClick={() => navigate('/learning-hub/modules')}
          className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Curriculum
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => navigate(`/calendar/events/${session.id}`)}
            className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-xs font-medium text-gray-700 dark:text-gray-300 hover:border-amber-500 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" />
            Calendar Event
          </button>
          <button
            onClick={handleToggleBookmark}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              isBookmarked
                ? 'border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-amber-500'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" fill={isBookmarked ? 'currentColor' : 'none'} />
            {isBookmarked ? 'Saved' : 'Save'}
          </button>
          <button
            onClick={() => window.print()}
            className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-xs font-medium text-gray-700 dark:text-gray-300 hover:border-amber-500 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Brief
          </button>
          <button
            onClick={handleToggleRead}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              currentProg.read
                ? 'bg-emerald-600 text-white'
                : 'bg-[#0d1c33] text-white dark:bg-amber-500 dark:text-[#0d1c33]'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {currentProg.read ? 'Brief Completed' : 'Mark as Read'}
          </button>
        </div>
      </div>

      {/* Executive Briefing Cover Banner */}
      <div className="rounded-2xl bg-[#0d1c33] text-white border border-amber-500/30 p-6 sm:p-10 relative overflow-hidden">
        <div className="absolute top-0 left-0 bottom-0 w-1.5 bg-amber-500" />
        <div className="pl-2 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-widest">
            <span className="text-amber-400">
              Session {session.sessionNumber} of 18
            </span>
            <span className="text-gray-500">·</span>
            <span className="text-gray-300">{session.phaseLabel}</span>
            <span className="text-gray-500">·</span>
            <span className="text-gray-300">Module {session.moduleId}</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-serif font-bold leading-tight">
            {session.title}
          </h1>

          <p className="text-sm sm:text-base text-amber-200/90 font-serif italic">
            {session.moduleTitle}
          </p>

          <div className="flex flex-wrap items-center gap-4 text-xs text-gray-300 pt-2 border-t border-white/10">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-amber-400" />
              {parsedDate.toLocaleDateString('en-GB', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              {session.time}
            </span>
            <span className="flex items-center gap-1.5">
              <Video className="w-3.5 h-3.5 text-amber-400" />
              {session.location}
            </span>
            <span className="flex items-center gap-1.5 ml-auto font-mono text-amber-400">
              Completion: {completionPercent}%
            </span>
          </div>
        </div>
      </div>

      {/* Learning Objectives */}
      <div className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 p-6 space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
          <Target className="w-4 h-4" />
          Learning Objectives
        </div>
        <ol className="space-y-2.5">
          {session.objectives.map((obj, idx) => (
            <li key={idx} className="flex items-start gap-3 text-sm text-gray-700 dark:text-gray-300">
              <span className="font-mono font-bold text-xs text-amber-700 dark:text-amber-400 bg-amber-500/10 rounded-md w-6 h-6 flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <span className="leading-relaxed">{obj}</span>
            </li>
          ))}
        </ol>
      </div>

      {/* Curated Video Lecture Player */}
      <div
        id="video-lecture"
        className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 p-5 sm:p-6 space-y-4 print:hidden"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
              <Video className="w-3.5 h-3.5" />
              Featured Video Lecture · Module {session.moduleId}
            </p>
            <h2 className="text-lg sm:text-xl font-serif font-bold text-gray-900 dark:text-white">
              {session.video.title}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Source: {session.video.channel}
            </p>
          </div>
          <a
            href={session.video.url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-amber-500 text-xs font-semibold text-gray-700 dark:text-gray-200 inline-flex items-center gap-1.5 shrink-0 transition-colors"
          >
            Watch on YouTube <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black border border-gray-200 dark:border-gray-800">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${session.video.youtubeId}`}
            title={session.video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="absolute inset-0 w-full h-full"
          />
        </div>
      </div>

      {/* Executive Briefing Essay */}
      <article className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 p-6 sm:p-10 space-y-5">
        <div className="border-b border-gray-100 dark:border-gray-800 pb-4">
          <p className="text-[11px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
            Executive Seminar Briefing · {session.readTime}
          </p>
          <h2 className="text-xl sm:text-2xl font-serif font-bold text-gray-900 dark:text-white mt-1">
            Core Analysis &amp; Strategic Context
          </h2>
        </div>

        <div className="space-y-4 text-sm sm:text-base text-gray-700 dark:text-gray-300 leading-8 max-w-3xl">
          {session.briefingParagraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>
      </article>

      {/* Key Concepts & Analytical Frameworks */}
      <div className="space-y-4">
        <h2 className="text-xl font-serif font-bold text-gray-900 dark:text-white">
          Key Concepts &amp; Analytical Frameworks
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {session.concepts.map((c) => (
            <div
              key={c.term}
              className="bg-white dark:bg-[#141414] rounded-xl border border-gray-200 dark:border-gray-800 border-l-4 border-l-amber-500 p-5 space-y-1.5"
            >
              <h3 className="font-serif font-bold text-base text-gray-900 dark:text-white">
                {c.term}
              </h3>
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                {c.definition}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* African Case Study & Discussion Prompts */}
      <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-6 sm:p-8 space-y-4">
        <p className="text-[11px] font-bold uppercase tracking-widest text-amber-800 dark:text-amber-300">
          Continental Case Study
        </p>
        <h2 className="text-xl font-serif font-bold text-gray-900 dark:text-white">
          {session.caseStudyTitle}
        </h2>
        <p className="text-sm sm:text-base text-gray-800 dark:text-gray-200 leading-relaxed">
          {session.caseStudyText}
        </p>
        <div className="pt-4 border-t border-amber-500/20 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
            Seminar Discussion Prompts
          </p>
          <ul className="space-y-1.5 text-sm text-gray-800 dark:text-gray-200">
            {session.discussionPrompts.map((prompt, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-400 mt-1">
                  0{i + 1}
                </span>
                <span>{prompt}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Standard 60-Minute Agenda & Practical Exercise */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 p-6 space-y-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
              Live Session Agenda (SAST)
            </p>
            <h3 className="text-lg font-serif font-bold text-gray-900 dark:text-white mt-0.5">
              60-Minute Interactive Run-of-Show
            </h3>
          </div>
          <div className="space-y-2.5">
            {session.agenda.map((slot) => (
              <div
                key={slot.time}
                className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-4 p-3 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-800 border-l-2 border-l-amber-500"
              >
                <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-400 w-24 shrink-0 mt-0.5">
                  {slot.time}
                </span>
                <div>
                  <p className="text-xs font-bold text-gray-900 dark:text-white">{slot.phase}</p>
                  <p className="text-xs text-gray-600 dark:text-gray-400">{slot.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 border-t-4 border-t-amber-500 p-6 space-y-3 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
              <FileText className="w-4 h-4" />
              Applied Exercise
            </div>
            <h3 className="text-lg font-serif font-bold text-gray-900 dark:text-white">
              {session.exerciseTitle}
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
              {session.exerciseInstructions}
            </p>
          </div>
          <div className="pt-4 border-t border-gray-100 dark:border-gray-800">
            <p className="text-[11px] uppercase tracking-wider text-gray-400 mb-1.5">
              Demonstrated Capabilities
            </p>
            <div className="flex flex-wrap gap-1.5">
              {session.linkedCapabilities.map((cap) => (
                <span
                  key={cap}
                  className="px-2.5 py-1 rounded bg-gray-100 dark:bg-gray-800 text-[11px] font-semibold text-gray-700 dark:text-gray-300"
                >
                  {cap}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Knowledge Check Quiz */}
      <div className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 p-6 sm:p-8 space-y-6 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
              Mastery Check
            </p>
            <h3 className="text-xl font-serif font-bold text-gray-900 dark:text-white mt-0.5">
              Session {session.sessionNumber} Knowledge Verification
            </h3>
          </div>
          {currentProg.quizAttempted && (
            <span className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-mono font-bold">
              Best Score: {currentProg.quizScore}%
            </span>
          )}
        </div>

        <div className="space-y-6">
          {session.quiz.map((q, qIdx) => {
            const chosen = answers[qIdx];
            const isCorrect = chosen === q.correctIndex;
            return (
              <div key={qIdx} className="space-y-3">
                <p className="text-sm sm:text-base font-semibold text-gray-900 dark:text-white">
                  {qIdx + 1}. {q.question}
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {q.options.map((opt, optIdx) => {
                    const selected = chosen === optIdx;
                    let cls =
                      'border-gray-200 dark:border-gray-800 hover:border-amber-500/60 text-gray-700 dark:text-gray-300';
                    if (quizSubmitted) {
                      if (optIdx === q.correctIndex) {
                        cls = 'border-emerald-500 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300';
                      } else if (selected && !isCorrect) {
                        cls = 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300';
                      }
                    } else if (selected) {
                      cls = 'border-amber-500 bg-amber-500/10 text-gray-900 dark:text-white font-medium';
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={quizSubmitted}
                        onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                        className={`text-left px-4 py-3 rounded-xl border text-xs sm:text-sm transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {quizSubmitted && (
                  <p className="text-xs text-gray-600 dark:text-gray-400 pl-3 border-l-2 border-amber-500">
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-3">
          {!quizSubmitted ? (
            <button
              onClick={handleSubmitQuiz}
              className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold cursor-pointer"
            >
              Submit Answers
            </button>
          ) : (
            <button
              onClick={() => {
                setAnswers({});
                setQuizSubmitted(false);
              }}
              className="px-5 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-sm font-semibold text-gray-800 dark:text-gray-200 cursor-pointer"
            >
              Retake Check
            </button>
          )}
        </div>
      </div>

      {/* Personal Seminar Notes */}
      <div className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 p-6 space-y-3 print:hidden">
        <h3 className="font-serif font-bold text-base text-gray-900 dark:text-white">
          Personal Seminar Notes
        </h3>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Capture takeaways, citations, or drafts for your Leadership Brief. Automatically synced to your account.
        </p>
        <textarea
          rows={4}
          value={noteText}
          onChange={(e) => handleSaveNote(e.target.value)}
          placeholder="Write your notes for this session..."
          className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 p-3.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
      </div>

      {/* Previous / Next Session Pagination */}
      <div className="border-t border-gray-200 dark:border-gray-800 pt-6 flex flex-col sm:flex-row justify-between gap-4 print:hidden">
        {prevSession ? (
          <button
            onClick={() => navigate(`/learning-hub/read/${prevSession.id}`)}
            className="text-left group flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>
              <span className="text-[11px] font-mono uppercase block opacity-75">
                Previous · Session {prevSession.sessionNumber}
              </span>
              <span className="font-semibold">{prevSession.title}</span>
            </span>
          </button>
        ) : (
          <span />
        )}

        {nextSession && (
          <button
            onClick={() => navigate(`/learning-hub/read/${nextSession.id}`)}
            className="text-right group flex items-center justify-end gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer"
          >
            <span>
              <span className="text-[11px] font-mono uppercase block opacity-75">
                Next · Session {nextSession.sessionNumber}
              </span>
              <span className="font-semibold">{nextSession.title}</span>
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        )}
      </div>
    </div>
  );
}

export default function LearningHub() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="modules" replace />} />
      <Route path="modules" element={<LearningHubMain />} />
      <Route path="capabilities" element={<LearningHubMain />} />
      <Route path="vault" element={<LearningHubMain />} />
      <Route path="search" element={<LearningHubMain />} />
      <Route path="feed" element={<Navigate to="/learning-hub/modules" replace />} />
      <Route path="weeks/:weekId" element={<LearningHubMain />} />
      <Route path="weeks/:weekId/:moduleId" element={<LearningHubMain />} />
      <Route path="read/:materialId" element={<SessionBriefReader />} />
      <Route path="watch/:materialId" element={<SessionBriefReader />} />
      <Route path="*" element={<Navigate to="modules" replace />} />
    </Routes>
  );
}
