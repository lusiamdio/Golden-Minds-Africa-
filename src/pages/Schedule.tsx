import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'motion/react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Video,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Download,
  ExternalLink,
  List,
  BookOpen,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { ai } from '../lib/gemini';
import { useAuth } from '../contexts/AuthContext';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import LabSession from './LabSession';
import {
  CalendarEvent,
  FELLOWSHIP_EVENTS,
  FELLOWSHIP_MODULES,
  FELLOWSHIP_CAPABILITIES,
  FINAL_DELIVERABLE,
  PROGRAMME_OVERVIEW,
  PROGRAMME_PDF_URL,
  STANDARD_SESSION_FORMAT,
  downloadIcsFile,
  getGoogleCalendarUrl,
  parseLocalDate,
} from '../data/fellowshipSchedule';

const PROGRAMME_MONTHS = [
  { label: 'Oct 2026', year: 2026, month: 9 },
  { label: 'Nov 2026', year: 2026, month: 10 },
  { label: 'Dec 2026', year: 2026, month: 11 },
];

type ActiveView = 'grid' | 'sessions' | 'overview';

function toUtcHhmmss(hhmm: string) {
  const [hRaw, mRaw] = (hhmm || '15:00').split(':').map(Number);
  const h = ((hRaw - 2) + 24) % 24; // Convert SAST (UTC+2) to UTC
  return `${String(h).padStart(2, '0')}${String(mRaw || 0).padStart(2, '0')}00Z`;
}

export default function Schedule() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [currentDate, setCurrentDate] = useState(new Date(2026, 9, 1)); // October 2026 (Programme start)
  const [activeView, setActiveView] = useState<ActiveView>('grid');
  const [selectedModuleFilter, setSelectedModuleFilter] = useState<number | 'all'>('all');
  const [customEvents, setCustomEvents] = useState<CalendarEvent[]>([]);

  // Schedule Assistant state
  const [assistantSuggestion, setAssistantSuggestion] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  // New Event form state
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState('2026-10-08');
  const [newStartTime, setNewStartTime] = useState('16:00');
  const [newEndTime, setNewEndTime] = useState('17:00');
  const [newLocation, setNewLocation] = useState('Live on Google Meet');
  const [newDescription, setNewDescription] = useState('');

  useEffect(() => {
    let active = true;
    if (!user?.id || !isSupabaseConfigured) {
      setCustomEvents([]);
      return;
    }

    supabase
      .from('custom_events')
      .select('id, title, event_date, start_time, end_time, location, description')
      .eq('user_id', user.id)
      .order('event_date', { ascending: true })
      .then(({ data, error }) => {
        if (!active || error || !data) return;
        const mapped: CalendarEvent[] = data.map((row: any) => {
          const parsed = parseLocalDate(row.event_date);
          return {
            id: row.id,
            title: row.title,
            date: row.event_date,
            dayOfWeek: parsed.toLocaleDateString('en-US', { weekday: 'short' }),
            time: `${row.start_time}–${row.end_time} SAST`,
            startTimeUtc: toUtcHhmmss(row.start_time),
            endTimeUtc: toUtcHhmmss(row.end_time),
            timezone: 'SAST (UTC+2)',
            location: row.location || 'Personal Study',
            type: 'Custom Event',
            description: row.description || 'Personal fellowship study block or reminder.',
            isCustom: true,
          };
        });
        setCustomEvents(mapped);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const allEvents = useMemo(
    () =>
      [...FELLOWSHIP_EVENTS, ...customEvents].sort((a, b) =>
        a.date.localeCompare(b.date) || (a.sessionNumber || 99) - (b.sessionNumber || 99)
      ),
    [customEvents]
  );

  const filteredSessions = useMemo(
    () =>
      FELLOWSHIP_EVENTS.filter((e) =>
        selectedModuleFilter === 'all' ? true : e.moduleId === selectedModuleFilter
      ),
    [selectedModuleFilter]
  );

  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

  const daysInMonth = getDaysInMonth(currentDate.getFullYear(), currentDate.getMonth());
  const firstDay = getFirstDayOfMonth(currentDate.getFullYear(), currentDate.getMonth());

  const prevMonth = () =>
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  const nextMonth = () =>
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));

  const getModuleStyle = (moduleId?: number) => {
    const mod = FELLOWSHIP_MODULES.find((m) => m.id === moduleId);
    return mod?.colorClass || 'bg-[#ff4e00]/10 text-[#ff4e00] border-[#ff4e00]/20';
  };

  const getModuleDot = (moduleId?: number) => {
    const mod = FELLOWSHIP_MODULES.find((m) => m.id === moduleId);
    return mod?.dotColor || 'bg-[#ff4e00]';
  };

  const handleScheduleSuggestion = async () => {
    setIsGenerating(true);
    try {
      const moduleSummary = FELLOWSHIP_MODULES.map(
        (m) => `Module ${m.id} (${m.dateRange}): ${m.title} — ${m.exerciseLabel}: ${m.exerciseText}`
      ).join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `A Golden Minds Africa Fellow attends live sessions every Wednesday and Sunday from 15:00–16:00 SAST (7 Oct – 6 Dec 2026) on Google Meet. Here are the 6 modules:\n${moduleSummary}\n\nSuggest one concise, practical weekly study & preparation rhythm (2–3 sentences) between Wednesday and Sunday sessions so they complete all exercises and the "My Vision for Africa" Leadership Brief comfortably.`,
      });
      setAssistantSuggestion(response.text || '');
      navigate('/calendar/assistant/study-plan');
    } catch {
      const fallback =
        'Block Thursday 16:00–17:30 SAST for reviewing Wednesday session notes and reading the upcoming module case study, and Monday 18:00–19:30 SAST to draft your practical exercise and incrementally build your "My Vision for Africa" Leadership Brief.';
      setAssistantSuggestion(fallback);
      navigate('/calendar/assistant/study-plan');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCreateCustomEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDate) {
      toast.error('Please enter an event title and date.');
      return;
    }

    const parsedDate = parseLocalDate(newDate);
    const dayOfWeek = parsedDate.toLocaleDateString('en-US', { weekday: 'short' });
    let createdId = `custom-${Date.now()}`;

    if (user?.id && isSupabaseConfigured) {
      const { data: inserted, error } = await supabase
        .from('custom_events')
        .insert({
          user_id: user.id,
          title: newTitle.trim(),
          event_date: newDate,
          start_time: newStartTime,
          end_time: newEndTime,
          location: newLocation.trim() || 'Personal Study',
          description: newDescription.trim() || 'Personal fellowship study block or reminder.',
        })
        .select('id')
        .single();
      if (error) {
        console.warn('Failed to create custom event:', error.message);
        toast.error('Could not save event. Please try again.');
        return;
      }
      if (inserted?.id) createdId = inserted.id;
    }

    const created: CalendarEvent = {
      id: createdId,
      title: newTitle.trim(),
      date: newDate,
      dayOfWeek,
      time: `${newStartTime}–${newEndTime} SAST`,
      startTimeUtc: toUtcHhmmss(newStartTime),
      endTimeUtc: toUtcHhmmss(newEndTime),
      timezone: 'SAST (UTC+2)',
      location: newLocation.trim() || 'Personal Study',
      type: 'Custom Event',
      description: newDescription.trim() || 'Personal fellowship study block or reminder.',
      isCustom: true,
    };

    setCustomEvents((prev) => [...prev, created]);
    setCurrentDate(new Date(parsedDate.getFullYear(), parsedDate.getMonth(), 1));
    setNewTitle('');
    setNewDescription('');
    toast.success('Event added to your Smart Calendar.');
    navigate('/calendar');
  };

  const handleDeleteCustomEvent = async (id: string) => {
    setCustomEvents((prev) => prev.filter((e) => e.id !== id));
    if (user?.id && isSupabaseConfigured && !id.startsWith('custom-')) {
      const { error } = await supabase
        .from('custom_events')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);
      if (error) console.warn('Delete custom event notice:', error.message);
    }
    toast.success('Custom event removed.');
    navigate('/calendar');
  };

  const upcomingEvents = useMemo(() => {
    const startOfMonth = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-01`;
    const fromMonth = allEvents.filter((e) => e.date >= startOfMonth);
    return (fromMonth.length > 0 ? fromMonth : allEvents).slice(0, 5);
  }, [allEvents, currentDate]);

  const renderOverviewStrip = () => (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {PROGRAMME_OVERVIEW.metrics.map((m) => (
        <div
          key={m.value}
          className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 border-t-2 border-t-amber-500 p-4 sm:p-5"
        >
          <div className="text-xl sm:text-2xl font-serif font-bold text-amber-700 dark:text-amber-400">
            {m.value}
          </div>
          <div className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
            {m.detail}
          </div>
        </div>
      ))}
    </div>
  );

  const renderViewSwitcher = () => (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="inline-flex bg-gray-100 dark:bg-gray-900 p-1 rounded-xl border border-gray-200 dark:border-gray-800">
        {[
          { id: 'grid' as const, label: 'Calendar Grid', icon: CalendarIcon },
          { id: 'sessions' as const, label: 'All 18 Sessions', icon: List },
          { id: 'overview' as const, label: 'Programme Guide', icon: BookOpen },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeView === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveView(tab.id)}
              className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                active
                  ? 'bg-white dark:bg-[#141414] text-gray-900 dark:text-white shadow-sm'
                  : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeView === 'grid' && (
        <div className="flex items-center gap-1.5">
          {PROGRAMME_MONTHS.map((pm) => {
            const isSelected =
              currentDate.getFullYear() === pm.year && currentDate.getMonth() === pm.month;
            return (
              <button
                key={pm.label}
                onClick={() => setCurrentDate(new Date(pm.year, pm.month, 1))}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                    : 'border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400 hover:border-amber-500/50'
                }`}
              >
                {pm.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderGridTab = () => (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
      {/* Calendar View */}
      <div className="lg:col-span-2 bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 p-4 sm:p-6 overflow-x-auto">
        <div className="flex items-center justify-between mb-6 min-w-[560px]">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">
              {currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              All fellowship sessions run 15:00–16:00 SAST · Live on Google Meet
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={prevMonth}
              aria-label="Previous month"
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
            <button
              onClick={nextMonth}
              aria-label="Next month"
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2 min-w-[560px]">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <div
              key={day}
              className={`text-center text-xs sm:text-sm font-medium py-2 ${
                day === 'Wed' || day === 'Sun'
                  ? 'text-amber-700 dark:text-amber-400 font-semibold'
                  : 'text-gray-500'
              }`}
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-2 min-w-[560px]">
          {[...Array(firstDay)].map((_, i) => (
            <div key={`empty-${i}`} className="h-28 rounded-xl border border-transparent" />
          ))}
          {[...Array(daysInMonth)].map((_, i) => {
            const day = i + 1;
            const dateStr = `${currentDate.getFullYear()}-${String(
              currentDate.getMonth() + 1
            ).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const dayEvents = allEvents.filter((e) => e.date === dateStr);
            const hasSession = dayEvents.length > 0;
            const isToday =
              new Date().getFullYear() === currentDate.getFullYear() &&
              new Date().getMonth() === currentDate.getMonth() &&
              new Date().getDate() === day;

            return (
              <div
                key={day}
                className={`h-28 rounded-xl border p-2 transition-colors flex flex-col ${
                  hasSession ? 'cursor-pointer hover:border-amber-500' : ''
                } ${
                  isToday
                    ? 'border-[#ff4e00] bg-[#ff4e00]/5'
                    : hasSession
                    ? 'border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900'
                    : 'border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-900/40'
                }`}
                onClick={() => {
                  if (dayEvents.length > 0) {
                    navigate(`/calendar/events/${dayEvents[0].id}`);
                  }
                }}
              >
                <div
                  className={`text-xs font-semibold mb-1 ${
                    isToday ? 'text-[#ff4e00]' : 'text-gray-700 dark:text-gray-300'
                  }`}
                >
                  {day}
                </div>
                <div className="space-y-1 overflow-hidden flex-1">
                  {dayEvents.map((event) => (
                    <button
                      key={event.id}
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        navigate(`/calendar/events/${event.id}`);
                      }}
                      title={`${event.sessionNumber ? `S${event.sessionNumber}: ` : ''}${event.title} (${event.time})`}
                      className={`w-full text-left text-[10px] leading-tight px-1.5 py-1 rounded border font-medium cursor-pointer transition-opacity hover:opacity-85 ${getModuleStyle(
                        event.moduleId
                      )}`}
                    >
                      <span className="font-bold block truncate">
                        {event.sessionNumber ? `S${event.sessionNumber} · 15:00` : event.time.split('–')[0]}
                      </span>
                      <span className="block truncate">{event.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Module Legend */}
        <div className="mt-6 pt-4 border-t border-gray-100 dark:border-gray-800 flex flex-wrap gap-3 text-[11px] text-gray-600 dark:text-gray-400">
          {FELLOWSHIP_MODULES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setSelectedModuleFilter(m.id);
                setActiveView('sessions');
              }}
              className="flex items-center gap-1.5 hover:text-gray-900 dark:hover:text-white cursor-pointer"
            >
              <span className={`w-2 h-2 rounded-full ${m.dotColor}`} />
              <span>
                M{m.id}: {m.shortTitle}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Sidebar */}
      <div className="space-y-6">
        {/* Schedule Assistant */}
        <div className="bg-gradient-to-br from-amber-500/10 to-[#ff4e00]/5 border border-amber-500/20 rounded-2xl p-4 sm:p-6 relative overflow-hidden">
          <div className="flex items-center gap-3 mb-4 relative z-10">
            <div className="w-10 h-10 rounded-xl bg-amber-600 flex items-center justify-center text-white shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white text-sm sm:text-base">
                Schedule Assistant
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Study rhythm around Wed &amp; Sun sessions
              </p>
            </div>
          </div>

          <div className="relative z-10 space-y-4">
            {assistantSuggestion ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white/70 dark:bg-black/30 rounded-xl p-4 text-xs sm:text-sm text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-white/10 leading-relaxed"
              >
                {assistantSuggestion}
              </motion.div>
            ) : (
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">
                Get a tailored preparation block between your Wednesday and Sunday 15:00–16:00 SAST sessions to stay ahead on every practical exercise.
              </p>
            )}

            <button
              onClick={handleScheduleSuggestion}
              disabled={isGenerating}
              className="w-full py-2.5 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-medium text-xs sm:text-sm border border-gray-200 dark:border-gray-700 hover:border-amber-500 dark:hover:border-amber-500 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isGenerating ? 'Preparing Plan...' : 'Suggest Study Block'}
            </button>
          </div>
        </div>

        {/* Upcoming Sessions */}
        <div className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 p-4 sm:p-6">
          <h3 className="font-bold text-gray-900 dark:text-white mb-4 text-sm sm:text-base">
            Scheduled Sessions
          </h3>
          <div className="space-y-3">
            {upcomingEvents.map((event) => {
              const d = parseLocalDate(event.date);
              return (
                <div
                  key={event.id}
                  className="flex gap-3 p-2.5 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors border border-transparent hover:border-gray-200 dark:hover:border-gray-700 cursor-pointer"
                  onClick={() => navigate(`/calendar/events/${event.id}`)}
                >
                  <div className="flex flex-col items-center justify-center w-12 h-12 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 shrink-0">
                    <span className="text-[10px] font-bold uppercase">
                      {d.toLocaleString('default', { month: 'short' })}
                    </span>
                    <span className="text-lg font-black leading-none">{d.getDate()}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${getModuleDot(event.moduleId)}`} />
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">
                        {event.sessionNumber ? `Session ${event.sessionNumber} · M${event.moduleId}` : 'Custom Event'}
                      </span>
                    </div>
                    <h4 className="font-medium text-gray-900 dark:text-white text-xs sm:text-sm truncate">
                      {event.title}
                    </h4>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-500 mt-0.5">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {event.time}
                      </span>
                      <span className="flex items-center gap-1">
                        <Video className="w-3 h-3" /> {event.location === 'Live on Google Meet' ? 'Google Meet' : event.location}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <button
            onClick={() => setActiveView('sessions')}
            className="w-full mt-4 py-2 text-sm font-medium text-amber-700 dark:text-amber-400 hover:bg-amber-500/10 rounded-lg transition-colors cursor-pointer"
          >
            View All 18 Sessions
          </button>
        </div>

        {/* Standard 60-Min Session Format Mini Card */}
        <div className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 p-4 sm:p-6">
          <h3 className="font-bold text-gray-900 dark:text-white mb-1 text-sm sm:text-base">
            Standard Session Format
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
            60 minutes · Interactive · SAST
          </p>
          <div className="space-y-2.5">
            {STANDARD_SESSION_FORMAT.map((block) => (
              <div
                key={block.time}
                className="flex items-start gap-3 text-xs border-l-2 border-amber-500 pl-3 py-0.5"
              >
                <span className="font-mono font-semibold text-amber-700 dark:text-amber-400 shrink-0 w-24">
                  {block.time}
                </span>
                <span className="text-gray-700 dark:text-gray-300">{block.title}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  const renderSessionsTableTab = () => (
    <div className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 p-4 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">
            Complete Fellowship Calendar — 18 Sessions, Six Modules
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
            {PROGRAMME_OVERVIEW.dateRange} · {PROGRAMME_OVERVIEW.scheduleSummary} · {PROGRAMME_OVERVIEW.platform}
          </p>
        </div>
      </div>

      {/* Module filter buttons */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setSelectedModuleFilter('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
            selectedModuleFilter === 'all'
              ? 'border-gray-900 bg-gray-900 text-white dark:border-white dark:bg-white dark:text-black'
              : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300'
          }`}
        >
          All Modules (18)
        </button>
        {FELLOWSHIP_MODULES.map((m) => (
          <button
            key={m.id}
            onClick={() => setSelectedModuleFilter(m.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer flex items-center gap-1.5 ${
              selectedModuleFilter === m.id
                ? m.colorClass
                : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-amber-500/40'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${m.dotColor}`} />
            Module {m.id}: {m.shortTitle}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-amber-500/40 text-amber-800 dark:text-amber-400 uppercase text-[11px] tracking-wider">
              <th className="py-3 pr-3 font-bold w-10">#</th>
              <th className="py-3 pr-3 font-bold w-28">Date</th>
              <th className="py-3 pr-3 font-bold w-16">Day</th>
              <th className="py-3 pr-3 font-bold">Topic / Focus</th>
              <th className="py-3 pr-3 font-bold">Module</th>
              <th className="py-3 pr-3 font-bold w-32">Time (SAST)</th>
              <th className="py-3 font-bold text-right w-32">Calendar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {filteredSessions.map((session) => {
              const mod = FELLOWSHIP_MODULES.find((m) => m.id === session.moduleId)!;
              const d = parseLocalDate(session.date);
              return (
                <tr
                  key={session.id}
                  className="hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors cursor-pointer"
                  onClick={() => navigate(`/calendar/events/${session.id}`)}
                >
                  <td className="py-3.5 pr-3 font-mono font-bold text-amber-700 dark:text-amber-400">
                    {session.sessionNumber}
                  </td>
                  <td className="py-3.5 pr-3 font-medium text-gray-900 dark:text-white whitespace-nowrap">
                    {d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                  </td>
                  <td className="py-3.5 pr-3 text-gray-500 dark:text-gray-400">
                    {session.dayOfWeek}
                  </td>
                  <td className="py-3.5 pr-3 font-medium text-gray-900 dark:text-white">
                    {session.title}
                    {session.type === 'Final Showcase' && (
                      <span className="ml-2 inline-block px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold uppercase">
                        Showcase
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 pr-3">
                    <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${mod.badgeClass}`}>
                      M{mod.id} · {mod.shortTitle}
                    </span>
                  </td>
                  <td className="py-3.5 pr-3 font-mono text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                    15:00–16:00
                  </td>
                  <td className="py-3.5 text-right whitespace-nowrap">
                    <a
                      href={getGoogleCalendarUrl(session)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(ev) => ev.stopPropagation()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-amber-500/15 hover:text-amber-700 dark:hover:text-amber-300 text-xs font-medium text-gray-700 dark:text-gray-300 transition-colors"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Add
                    </a>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderProgrammeGuideTab = () => (
    <div className="space-y-8">
      {/* Programme Narrative */}
      <div className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 p-6 sm:p-8 space-y-3">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
          Programme Overview
        </p>
        <h2 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900 dark:text-white">
          {PROGRAMME_OVERVIEW.tagline}
        </h2>
        <p className="text-sm sm:text-base text-gray-700 dark:text-gray-300 leading-relaxed max-w-4xl">
          {PROGRAMME_OVERVIEW.description}
        </p>
        <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 max-w-4xl">
          {PROGRAMME_OVERVIEW.approach}
        </p>
      </div>

      {/* Six Phases / Modules */}
      <div className="space-y-4">
        <h3 className="text-xl font-serif font-bold text-gray-900 dark:text-white">
          Programme Structure · Phases I–VI
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {FELLOWSHIP_MODULES.map((mod) => (
            <div
              key={mod.id}
              className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 border-t-2 border-t-amber-500 p-5 sm:p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  {mod.phaseLabel}
                </p>
                <h4 className="text-lg font-serif font-bold text-gray-900 dark:text-white">
                  {mod.title}
                </h4>
                <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                  {mod.topics}
                </p>
              </div>
              <div className="pt-3 border-t border-gray-100 dark:border-gray-800 space-y-3">
                <p className="text-xs sm:text-sm text-gray-900 dark:text-gray-100">
                  <span className="font-bold">{mod.exerciseLabel}: </span>
                  {mod.exerciseText}
                </p>
                <button
                  onClick={() => {
                    setSelectedModuleFilter(mod.id);
                    setActiveView('sessions');
                  }}
                  className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                >
                  View Module {mod.id} sessions →
                </button>
              </div>
            </div>
          ))}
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
          {STANDARD_SESSION_FORMAT.map((block) => (
            <div
              key={block.time}
              className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-8 p-4 rounded-xl border border-gray-200 dark:border-gray-800 border-l-4 border-l-amber-500 bg-gray-50/50 dark:bg-gray-900/40"
            >
              <span className="font-mono font-bold text-sm text-amber-700 dark:text-amber-400 w-32 shrink-0">
                {block.time}
              </span>
              <span className="font-serif text-base text-gray-900 dark:text-white">
                {block.title}
              </span>
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Times shown in SAST. The format keeps the fellowship interactive rather than purely lecture-based.
        </p>
      </div>

      {/* Six Capabilities */}
      <div className="space-y-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
            Fellowship Completion
          </p>
          <h3 className="text-xl sm:text-2xl font-serif font-bold text-gray-900 dark:text-white mt-1">
            Six capabilities every fellow will demonstrate
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FELLOWSHIP_CAPABILITIES.map((cap) => (
            <div
              key={cap.number}
              className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 border-t-2 border-t-amber-500 p-5 space-y-2"
            >
              <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-400">
                {cap.number}
              </span>
              <h4 className="font-serif font-bold text-base text-gray-900 dark:text-white">
                {cap.title}
              </h4>
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">
                {cap.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Final Fellowship Deliverable */}
      <div className="rounded-2xl bg-[#0d1c33] text-white border border-amber-500/40 p-6 sm:p-10 space-y-6">
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
            {FINAL_DELIVERABLE.label}
          </p>
          <h3 className="text-3xl sm:text-4xl font-serif font-bold">
            {FINAL_DELIVERABLE.title}
          </h3>
          <p className="text-sm sm:text-base text-gray-200 leading-relaxed pt-1">
            {FINAL_DELIVERABLE.description}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {FINAL_DELIVERABLE.pillars.map((pillar) => (
            <div
              key={pillar}
              className="border border-amber-400/60 bg-white/5 rounded-xl py-4 px-5 text-center font-serif font-semibold text-base sm:text-lg"
            >
              {pillar}
            </div>
          ))}
        </div>

        <p className="text-sm italic text-amber-300 font-serif">
          {FINAL_DELIVERABLE.motto}
        </p>
      </div>
    </div>
  );

  const renderCalendarMain = () => (
    <div className="space-y-6">
      {renderOverviewStrip()}
      {renderViewSwitcher()}
      {activeView === 'grid' && renderGridTab()}
      {activeView === 'sessions' && renderSessionsTableTab()}
      {activeView === 'overview' && renderProgrammeGuideTab()}
    </div>
  );

  const renderNewEventForm = () => (
    <div className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 p-5 sm:p-8 max-w-2xl">
      <button
        onClick={() => navigate('/calendar')}
        className="flex items-center gap-2 text-gray-500 hover:text-gray-900 dark:hover:text-white mb-6 text-sm cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Calendar
      </button>

      <h2 className="text-2xl font-serif font-bold text-gray-900 dark:text-white mb-1">
        Add Personal Calendar Event
      </h2>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
        Schedule study blocks, peer discussions, or milestones for your Leadership Brief. Saved locally on this device.
      </p>

      <form onSubmit={handleCreateCustomEvent} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
            Event Title
          </label>
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="e.g. Policy Proposal Drafting Block"
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
              Date
            </label>
            <input
              type="date"
              required
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
              Start (SAST)
            </label>
            <input
              type="time"
              required
              value={newStartTime}
              onChange={(e) => setNewStartTime(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
              End (SAST)
            </label>
            <input
              type="time"
              required
              value={newEndTime}
              onChange={(e) => setNewEndTime(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
            Location / Link Label
          </label>
          <input
            type="text"
            value={newLocation}
            onChange={(e) => setNewLocation(e.target.value)}
            placeholder="Live on Google Meet or Personal Study"
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
            Notes (Optional)
          </label>
          <textarea
            rows={3}
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Preparation notes, readings, or objectives..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#ff4e00] hover:bg-[#e64600] text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            Save Event
          </button>
          <button
            type="button"
            onClick={() => navigate('/calendar')}
            className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-medium text-sm cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );

  const renderEventDetails = () => {
    const eventId = location.pathname.split('/').pop() || '';
    if (eventId === 'new') {
      return renderNewEventForm();
    }

    const event = allEvents.find((e) => e.id === eventId);
    if (!event) {
      return (
        <div className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 p-6 sm:p-8 text-center">
          <h2 className="text-lg sm:text-xl font-bold mb-4 text-gray-900 dark:text-white">
            Session Not Found
          </h2>
          <button
            onClick={() => navigate('/calendar')}
            className="text-amber-700 dark:text-amber-400 hover:underline text-sm sm:text-base cursor-pointer"
          >
            Return to Smart Calendar
          </button>
        </div>
      );
    }

    const parsedDate = parseLocalDate(event.date);
    const prevSession = event.sessionNumber
      ? FELLOWSHIP_EVENTS.find((s) => s.sessionNumber === event.sessionNumber! - 1)
      : undefined;
    const nextSession = event.sessionNumber
      ? FELLOWSHIP_EVENTS.find((s) => s.sessionNumber === event.sessionNumber! + 1)
      : undefined;

    return (
      <div className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 p-5 sm:p-8 space-y-6">
        <button
          onClick={() => navigate('/calendar')}
          className="flex items-center gap-2 text-gray-500 hover:text-gray-900 dark:hover:text-white text-sm cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Smart Calendar
        </button>

        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {event.sessionNumber && (
                <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-bold uppercase tracking-wider">
                  Session {event.sessionNumber} of 18
                </span>
              )}
              <span className="px-2.5 py-1 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-xs font-semibold uppercase tracking-wider">
                {event.phaseLabel || event.type}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900 dark:text-white">
              {event.title}
            </h1>
            {event.moduleTitle && (
              <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                Module {event.moduleId}: {event.moduleTitle}
              </p>
            )}
            <div className="flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-6 text-gray-600 dark:text-gray-400 text-sm pt-1">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-amber-600" />
                <span>
                  {parsedDate.toLocaleDateString('en-GB', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600" />
                <span>{event.time}</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-amber-600" />
                <span>{event.location}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
            <a
              href={getGoogleCalendarUrl(event)}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-[#ff4e00] hover:bg-[#e64600] text-white px-5 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              Add to Google Calendar
            </a>
            <button
              onClick={() => downloadIcsFile([event], `${event.id}.ics`)}
              className="bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-900 dark:text-white px-5 py-2.5 rounded-xl font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download .ics Invite
            </button>
            {event.isCustom && (
              <button
                onClick={() => handleDeleteCustomEvent(event.id)}
                className="border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 px-5 py-2 rounded-xl font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove Event
              </button>
            )}
          </div>
        </div>

        <div className="border-t border-gray-200 dark:border-gray-800 pt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white mb-2">
                {event.isCustom ? 'Event Details' : 'Module Focus & Topics'}
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                {event.topics || event.description}
              </p>
            </div>
            {event.exerciseLabel && event.exerciseText && (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 mb-1">
                  {event.exerciseLabel}
                </p>
                <p className="text-sm text-gray-900 dark:text-gray-100">{event.exerciseText}</p>
              </div>
            )}
          </div>

          {!event.isCustom && (
            <div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white mb-3">
                Standard 60-Minute Session Format (SAST)
              </h3>
              <div className="space-y-2">
                {STANDARD_SESSION_FORMAT.map((block) => (
                  <div
                    key={block.time}
                    className="flex items-center gap-4 px-3.5 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-900/60 border border-gray-100 dark:border-gray-800 border-l-2 border-l-amber-500 text-xs sm:text-sm"
                  >
                    <span className="font-mono font-semibold text-amber-700 dark:text-amber-400 w-24 shrink-0">
                      {block.time}
                    </span>
                    <span className="text-gray-800 dark:text-gray-200">{block.title}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {(prevSession || nextSession) && (
          <div className="border-t border-gray-200 dark:border-gray-800 pt-5 flex flex-col sm:flex-row justify-between gap-3">
            {prevSession ? (
              <button
                onClick={() => navigate(`/calendar/events/${prevSession.id}`)}
                className="text-left text-xs sm:text-sm text-gray-600 dark:text-gray-400 hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer"
              >
                ← Session {prevSession.sessionNumber}: {prevSession.title}
              </button>
            ) : (
              <span />
            )}
            {nextSession && (
              <button
                onClick={() => navigate(`/calendar/events/${nextSession.id}`)}
                className="text-right text-xs sm:text-sm text-gray-600 dark:text-gray-400 hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer"
              >
                Session {nextSession.sessionNumber}: {nextSession.title} →
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderAssistantPage = () => (
    <div className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 p-5 sm:p-8 space-y-6">
      <button
        onClick={() => navigate('/calendar')}
        className="flex items-center gap-2 text-gray-500 hover:text-gray-900 dark:hover:text-white text-sm cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Smart Calendar
      </button>

      <div className="flex items-center gap-4">
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-amber-600 flex items-center justify-center text-white shrink-0">
          <Clock className="w-6 h-6 sm:w-7 sm:h-7" />
        </div>
        <div>
          <h2 className="text-xl sm:text-2xl font-serif font-bold text-gray-900 dark:text-white">
            Schedule Assistant
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
            Grounded in the 2-Month Golden Minds Africa Fellowship Programme
          </p>
        </div>
      </div>

      <div className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-5 border border-gray-200 dark:border-gray-800 space-y-3">
        <h3 className="font-bold text-gray-900 dark:text-white text-sm sm:text-base">
          Recommended Weekly Study Rhythm
        </h3>
        <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
          {assistantSuggestion ||
            'Block Thursday 16:00–17:30 SAST for reviewing Wednesday session notes and reading the upcoming module case study, and Monday 18:00–19:30 SAST to draft your practical exercise and incrementally build your "My Vision for Africa" Leadership Brief.'}
        </p>
        <button
          onClick={() => navigate('/calendar/events/new')}
          className="bg-[#1a1a1a] dark:bg-white text-white dark:text-black px-4 py-2 rounded-lg text-xs sm:text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer"
        >
          Block this time on my calendar
        </button>
      </div>

      <div className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-5 border border-gray-200 dark:border-gray-800 space-y-3">
        <h3 className="font-bold text-gray-900 dark:text-white text-sm sm:text-base">
          Programme Key Milestones
        </h3>
        <ul className="space-y-2.5 text-sm text-gray-600 dark:text-gray-400">
          <li className="flex items-start gap-2.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-2 shrink-0" />
            <span>
              <strong>18 live contact hours</strong> across 6 progressive modules from{' '}
              <strong>7 October to 6 December 2026</strong>, every Wednesday and Sunday at{' '}
              <strong>15:00–16:00 SAST</strong> on Google Meet.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-2 shrink-0" />
            <span>
              <strong>Applied Simulations:</strong> Diplomatic negotiation simulation (Phase II),
              Africa 2035 Global Strategy Simulation (Phase III), policy proposal (Phase IV), and
              governance case-study analysis (Phase V).
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-2 shrink-0" />
            <span>
              <strong>Final Deliverable &amp; Showcase (6 Dec 2026):</strong> Present your “My
              Vision for Africa” Leadership Brief backed by Evidence, Proposed Intervention, and
              Advocacy Strategy, followed by a simulated media Q&amp;A.
            </span>
          </li>
        </ul>
      </div>
    </div>
  );

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-6 sm:space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900 dark:text-white">
            Smart Calendar
          </h1>
          <p className="text-sm sm:text-base text-gray-500 dark:text-gray-400 mt-1">
            {PROGRAMME_OVERVIEW.subtitle} · {PROGRAMME_OVERVIEW.dateRange}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={PROGRAMME_PDF_URL}
            download="golden-minds-fellowship.pdf"
            onClick={async (e) => {
              e.preventDefault();
              try {
                const res = await fetch(PROGRAMME_PDF_URL);
                if (!res.ok) throw new Error('Download failed');
                const blob = await res.blob();
                const blobUrl = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = blobUrl;
                link.download = 'golden-minds-fellowship.pdf';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(blobUrl);
                toast.success('Downloading golden-minds-fellowship.pdf');
              } catch {
                const fallback = document.createElement('a');
                fallback.href = PROGRAMME_PDF_URL;
                fallback.download = 'golden-minds-fellowship.pdf';
                document.body.appendChild(fallback);
                fallback.click();
                document.body.removeChild(fallback);
              }
            }}
            className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-xl font-medium flex items-center gap-2 transition-colors text-xs sm:text-sm cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Programme PDF
          </a>
        </div>
      </div>

      <Routes>
        <Route path="/" element={renderCalendarMain()} />
        <Route path="/events/upcoming" element={renderCalendarMain()} />
        <Route path="/events/:eventId" element={renderEventDetails()} />
        <Route path="/assistant/*" element={renderAssistantPage()} />
        <Route path="/ai-assistant/*" element={renderAssistantPage()} />
        <Route path="/lab/:labId" element={<LabSession />} />
        <Route path="*" element={renderCalendarMain()} />
      </Routes>
    </div>
  );
}
