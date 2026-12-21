import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Clock, Video, ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { ai } from '../lib/gemini';
import {
  FELLOWSHIP_EVENTS,
  FELLOWSHIP_MODULES,
  PROGRAMME_OVERVIEW,
  PROGRAMME_PDF_URL,
  parseLocalDate,
} from '../data/fellowshipSchedule';

export default function Calendar() {
  const [currentDate, setCurrentDate] = useState(new Date(2026, 9, 1)); // October 2026
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

  const daysInMonth = getDaysInMonth(currentDate.getFullYear(), currentDate.getMonth());
  const firstDay = getFirstDayOfMonth(currentDate.getFullYear(), currentDate.getMonth());

  const prevMonth = () =>
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  const nextMonth = () =>
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));

  const handleScheduleSuggestion = async () => {
    setIsGenerating(true);
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `A fellow attends Golden Minds Africa Fellowship live sessions every Wednesday and Sunday at 15:00–16:00 SAST (7 Oct – 6 Dec 2026). Suggest an optimal 2-sentence weekly study block for preparing practical exercises and the final "My Vision for Africa" Leadership Brief.`,
      });
      setSuggestion(response.text || '');
    } catch {
      setSuggestion(
        'Reserve Thursday 16:00–17:30 SAST to review session takeaways and Monday 18:00–19:30 SAST to draft module exercises.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-gray-900 dark:text-white">
            Smart Calendar
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-2">
            {PROGRAMME_OVERVIEW.subtitle} · {PROGRAMME_OVERVIEW.dateRange}
          </p>
        </div>
        <div className="flex gap-2">
          <a
            href={PROGRAMME_PDF_URL}
            download="golden-minds-fellowship.pdf"
            className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-xl font-medium flex items-center gap-2 text-sm transition-colors"
          >
            <Download className="w-4 h-4" />
            Programme PDF
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 p-4 sm:p-6 overflow-x-auto">
          <div className="flex items-center justify-between mb-6 min-w-[500px]">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">
              {currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
            </h2>
            <div className="flex gap-2">
              <button
                onClick={prevMonth}
                className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </button>
              <button
                onClick={nextMonth}
                className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2 min-w-[500px]">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <div key={day} className="text-center text-xs sm:text-sm font-medium text-gray-500 py-2">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-2 min-w-[500px]">
            {[...Array(firstDay)].map((_, i) => (
              <div key={`empty-${i}`} className="h-16 sm:h-24 rounded-xl border border-transparent" />
            ))}
            {[...Array(daysInMonth)].map((_, i) => {
              const day = i + 1;
              const dateStr = `${currentDate.getFullYear()}-${String(
                currentDate.getMonth() + 1
              ).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const dayEvents = FELLOWSHIP_EVENTS.filter((e) => e.date === dateStr);

              return (
                <div
                  key={day}
                  className="h-16 sm:h-24 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50 p-1 sm:p-2"
                >
                  <div className="text-xs sm:text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">
                    {day}
                  </div>
                  <div className="space-y-1 overflow-hidden h-[calc(100%-1.5rem)]">
                    {dayEvents.map((event) => {
                      const mod = FELLOWSHIP_MODULES.find((m) => m.id === event.moduleId);
                      return (
                        <div
                          key={event.id}
                          className={`text-[8px] sm:text-[10px] truncate px-1 sm:px-1.5 py-0.5 rounded border font-medium ${
                            mod?.colorClass || 'bg-amber-500/10 text-amber-700'
                          }`}
                        >
                          S{event.sessionNumber}: {event.title}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-gradient-to-br from-amber-500/10 to-[#ff4e00]/5 border border-amber-500/20 rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-amber-600 flex items-center justify-center text-white">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900 dark:text-white">Schedule Assistant</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">Wed &amp; Sun · 15:00–16:00 SAST</p>
              </div>
            </div>
            <div className="space-y-4">
              {suggestion ? (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white/70 dark:bg-black/20 rounded-xl p-4 text-sm text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-white/10"
                >
                  {suggestion}
                </motion.div>
              ) : (
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Plan preparation blocks between your Wednesday and Sunday fellowship sessions.
                </p>
              )}
              <button
                onClick={handleScheduleSuggestion}
                disabled={isGenerating}
                className="w-full py-2.5 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-medium text-sm border border-gray-200 dark:border-gray-700 hover:border-amber-500 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isGenerating ? 'Preparing...' : 'Suggest Study Block'}
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-[#141414] rounded-2xl border border-gray-200 dark:border-gray-800 p-6">
            <h3 className="font-bold text-gray-900 dark:text-white mb-4">Fellowship Sessions</h3>
            <div className="space-y-4">
              {FELLOWSHIP_EVENTS.slice(0, 5).map((event) => {
                const d = parseLocalDate(event.date);
                return (
                  <div
                    key={event.id}
                    className="flex gap-4 p-2 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                  >
                    <div className="flex flex-col items-center justify-center w-12 h-12 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 shrink-0">
                      <span className="text-xs font-bold uppercase">
                        {d.toLocaleString('default', { month: 'short' })}
                      </span>
                      <span className="text-lg font-black leading-none">{d.getDate()}</span>
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-medium text-gray-900 dark:text-white text-sm truncate">
                        S{event.sessionNumber}: {event.title}
                      </h4>
                      <div className="flex items-center gap-3 text-xs text-gray-500">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {event.time}
                        </span>
                        <span className="flex items-center gap-1">
                          <Video className="w-3 h-3" /> Google Meet
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
