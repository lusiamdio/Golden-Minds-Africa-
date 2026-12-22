import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Calendar, MapPin, Clock, Mail } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

interface SummitEvent {
  id: string;
  title: string;
  venue_name: string;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
}

export default function DiplomaticEvents() {
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past'>('upcoming');
  const [events, setEvents] = useState<SummitEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadEvents = async () => {
      if (!isSupabaseConfigured) {
        if (active) setLoading(false);
        return;
      }
      try {
        const { data, error } = await supabase
          .from('sessions')
          .select('id, title, venue_name, starts_at, ends_at, is_active')
          .eq('is_active', true)
          .order('starts_at', { ascending: true });

        if (!active) return;
        if (!error && data) {
          setEvents(data as SummitEvent[]);
        }
      } catch (err) {
        console.warn('Events load notice:', err);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadEvents();
    return () => {
      active = false;
    };
  }, []);

  const now = Date.now();
  const filteredEvents = events.filter((e) => {
    const startTs = new Date(e.starts_at).getTime();
    return activeTab === 'upcoming' ? startTs >= now : startTs < now;
  });

  return (
    <section id="events" className="py-24 px-6 relative bg-[#08080A] overflow-hidden">
      <div className="container mx-auto max-w-7xl relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#D4AF37]/15 text-[#D4AF37] text-xs font-semibold uppercase tracking-widest mb-3">
            <Calendar className="w-3.5 h-3.5" /> High-Level Convenings
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-serif font-bold text-white">
            International <span className="text-gold-gradient">Summits &amp; Events</span>
          </h2>
          <p className="text-gray-400 mt-4 text-base md:text-lg">
            Official convenings and live fellowship sessions scheduled by the Golden Minds Africa Secretariat.
          </p>

          <div className="inline-flex p-1 rounded-full bg-white/5 border border-white/10 mt-8">
            <button
              onClick={() => setActiveTab('upcoming')}
              className={`px-6 py-2 rounded-full text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === 'upcoming'
                  ? 'bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-black font-bold shadow-md'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Upcoming Convenings
            </button>
            <button
              onClick={() => setActiveTab('past')}
              className={`px-6 py-2 rounded-full text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === 'past'
                  ? 'bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-black font-bold shadow-md'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Past Proceedings
            </button>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12 text-gray-400 text-sm">Loading scheduled events...</div>
        ) : filteredEvents.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.02] p-12 text-center space-y-4 max-w-2xl mx-auto">
            <Calendar className="w-10 h-10 text-gray-500 mx-auto" />
            <h3 className="text-xl font-serif font-bold text-white">
              No {activeTab === 'upcoming' ? 'upcoming' : 'past'} summits listed yet
            </h3>
            <p className="text-sm text-gray-400">
              Official summit dates and delegate registration notices published by the Secretariat will appear here automatically.
            </p>
            <a
              href="mailto:protocol@goldenmindsafrica.co.za?subject=Summit%20and%20Delegation%20Inquiry"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/10 hover:bg-[#D4AF37] hover:text-black text-white text-xs font-bold uppercase tracking-wider border border-white/15 transition-colors"
            >
              <Mail className="w-4 h-4" /> Contact Protocol Office
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {filteredEvents.map((evt) => {
              const startDate = new Date(evt.starts_at);
              const endDate = new Date(evt.ends_at);
              return (
                <motion.div
                  key={evt.id}
                  whileHover={{ y: -6 }}
                  className="glass-card rounded-3xl p-8 border border-white/10 hover:border-white/30 transition-all flex flex-col justify-between gap-6"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs font-semibold text-[#D4AF37] uppercase">
                      <span>Official Session</span>
                      <span className="px-2.5 py-1 bg-white/5 rounded-full text-gray-300 border border-white/10">
                        {startDate.toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <h3 className="text-2xl font-serif font-bold text-white">{evt.title}</h3>
                    {evt.venue_name && (
                      <p className="text-xs text-emerald-400 font-medium flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5" /> {evt.venue_name}
                      </p>
                    )}
                    <p className="text-xs text-gray-400 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      {startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} –{' '}
                      {endDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>

                  {activeTab === 'upcoming' && (
                    <a
                      href={`mailto:protocol@goldenmindsafrica.co.za?subject=${encodeURIComponent(`Accreditation Request: ${evt.title}`)}`}
                      className="w-full py-3 rounded-full bg-white/10 hover:bg-[#D4AF37] hover:text-black text-white font-bold text-xs uppercase tracking-wider border border-white/15 transition-all flex items-center justify-center gap-2"
                    >
                      <Mail className="w-4 h-4" /> Request Delegate Accreditation
                    </a>
                  )}
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
