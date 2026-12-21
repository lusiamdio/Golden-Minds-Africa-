import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { motion } from 'motion/react';
import { MapPin, CheckCircle2, AlertCircle, Fingerprint, Calendar } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

interface ActiveSession {
  id: string;
  title: string;
  venue_name: string;
  starts_at: string;
  ends_at: string;
}

interface AttendanceRecord {
  id: string;
  session_id: string;
  status: string;
  geo_verified: boolean;
  created_at: string;
}

export default function Attendance() {
  const { user, profile, accessToken } = useAuth();
  const [status, setStatus] = useState<'idle' | 'locating' | 'verifying' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [history, setHistory] = useState<AttendanceRecord[]>([]);
  const [todayAttendance, setTodayAttendance] = useState<AttendanceRecord | null>(null);
  const [loadingSessions, setLoadingSessions] = useState<boolean>(true);

  useEffect(() => {
    const loadData = async () => {
      if (!user || !isSupabaseConfigured) {
        setLoadingSessions(false);
        return;
      }

      try {
        const [{ data: activeSessions }, { data: records }] = await Promise.all([
          supabase
            .from('sessions')
            .select('id, title, venue_name, starts_at, ends_at')
            .eq('is_active', true)
            .order('starts_at', { ascending: false })
            .limit(10),
          supabase
            .from('attendance')
            .select('id, session_id, status, geo_verified, created_at')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(10),
        ]);

        const sessionList = (activeSessions as ActiveSession[]) || [];
        setSessions(sessionList);
        if (sessionList.length > 0) {
          setSelectedSessionId(sessionList[0].id);
        }

        const recordList = (records as AttendanceRecord[]) || [];
        setHistory(recordList);

        const activeIds = new Set(sessionList.map((s) => s.id));
        const existing = sessionList.length > 0
          ? recordList.find((r) => activeIds.has(r.session_id))
          : null;

        if (existing) {
          setTodayAttendance(existing);
          setStatus('success');
        }
      } catch (error) {
        console.warn('Error loading attendance data:', error);
      } finally {
        setLoadingSessions(false);
      }
    };

    loadData();
  }, [user]);

  const handleSignPresence = () => {
    if (!user || !accessToken) {
      setErrorMessage('Please sign in to record your attendance.');
      setStatus('error');
      return;
    }

    if (!selectedSessionId) {
      setErrorMessage('No active session is currently available for check-in.');
      setStatus('error');
      return;
    }

    if (!navigator.geolocation) {
      setErrorMessage('Geolocation is not supported by your browser.');
      setStatus('error');
      return;
    }

    setStatus('locating');
    setErrorMessage('');

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        setStatus('verifying');
        try {
          const { latitude, longitude } = position.coords;

          const res = await fetch('/api/attendance/check-in', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({
              session_id: selectedSessionId,
              latitude,
              longitude,
            }),
          });

          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(data.error || 'Unable to verify attendance for this session.');
          }

          if (data.attendance) {
            setTodayAttendance(data.attendance);
            setHistory((prev) => [data.attendance, ...prev.filter((r) => r.id !== data.attendance.id)]);
          }
          setStatus('success');
        } catch (error: any) {
          setErrorMessage(error?.message || 'Failed to record attendance. Please try again.');
          setStatus('error');
        }
      },
      () => {
        setErrorMessage('Unable to retrieve your location. Please enable location services.');
        setStatus('error');
      }
    );
  };

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 md:p-8">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-3xl sm:text-4xl font-bold font-serif mb-1 sm:mb-2">Smart Attendance</h1>
        <p className="text-gray-600 text-sm sm:text-base">Server-verified presence signing for active fellowship sessions.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
        {/* Action Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 flex flex-col items-center justify-center min-h-[350px] sm:min-h-[400px] text-center"
        >
          {status === 'idle' && (
            <>
              <div className="w-20 h-20 sm:w-24 sm:h-24 bg-gray-50 rounded-full flex items-center justify-center mb-4 sm:mb-6">
                <Fingerprint className="w-10 h-10 sm:w-12 sm:h-12 text-gray-400" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold mb-2">Sign Presence</h2>
              <p className="text-gray-500 mb-6 max-w-xs text-sm sm:text-base">
                Your location is verified on the server against the active session venue.
              </p>

              {!loadingSessions && sessions.length > 0 && (
                <div className="w-full max-w-xs mb-4 text-left">
                  <label className="block text-xs font-medium text-gray-600 mb-1">Active Session</label>
                  <select
                    value={selectedSessionId}
                    onChange={(e) => setSelectedSessionId(e.target.value)}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#5A5A40]/40"
                  >
                    {sessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}{s.venue_name ? ` — ${s.venue_name}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {!loadingSessions && sessions.length === 0 ? (
                <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100 text-sm text-gray-500 max-w-xs flex items-center gap-2">
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>No active session is open for check-in right now.</span>
                </div>
              ) : (
                <button
                  onClick={handleSignPresence}
                  disabled={loadingSessions || !selectedSessionId}
                  className="w-full max-w-xs py-3 sm:py-4 px-4 sm:px-6 bg-[#1a1a1a] text-white rounded-2xl font-bold text-base sm:text-lg hover:bg-black transition-all transform hover:scale-105 active:scale-95 shadow-xl shadow-black/10 flex items-center justify-center gap-2 sm:gap-3 disabled:opacity-50"
                >
                  <MapPin className="w-4 h-4 sm:w-5 sm:h-5" />
                  Mark Attendance
                </button>
              )}
            </>
          )}

          {status === 'locating' && (
            <div className="flex flex-col items-center">
              <div className="w-20 h-20 sm:w-24 sm:h-24 border-4 border-gray-100 border-t-[#ff4e00] rounded-full animate-spin mb-4 sm:mb-6" />
              <h2 className="text-lg sm:text-xl font-bold">Acquiring Location...</h2>
            </div>
          )}

          {status === 'verifying' && (
            <div className="flex flex-col items-center">
              <div className="w-20 h-20 sm:w-24 sm:h-24 border-4 border-gray-100 border-t-[#5A5A40] rounded-full animate-spin mb-4 sm:mb-6" />
              <h2 className="text-lg sm:text-xl font-bold">Verifying Coordinates...</h2>
            </div>
          )}

          {status === 'success' && (
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="flex flex-col items-center"
            >
              <div className="w-20 h-20 sm:w-24 sm:h-24 bg-green-50 rounded-full flex items-center justify-center mb-4 sm:mb-6 text-green-500">
                <CheckCircle2 className="w-10 h-10 sm:w-12 sm:h-12" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-green-600 mb-1 sm:mb-2">Attendance Recorded</h2>
              <p className="text-gray-500 text-sm sm:text-base">
                {todayAttendance?.geo_verified
                  ? 'Your venue location was verified and your attendance is recorded.'
                  : 'Your attendance has been recorded.'}
              </p>
              <div className="mt-6 sm:mt-8 p-3 sm:p-4 bg-gray-50 rounded-xl w-full text-left">
                <p className="text-xs sm:text-sm text-gray-500 uppercase tracking-wider font-medium mb-0.5 sm:mb-1">Timestamp</p>
                <p className="font-mono text-gray-900 text-sm sm:text-base">
                  {todayAttendance?.created_at ? new Date(todayAttendance.created_at).toLocaleString() : new Date().toLocaleString()}
                </p>
              </div>
            </motion.div>
          )}

          {status === 'error' && (
            <div className="flex flex-col items-center">
              <div className="w-20 h-20 sm:w-24 sm:h-24 bg-red-50 rounded-full flex items-center justify-center mb-4 sm:mb-6 text-red-500">
                <AlertCircle className="w-10 h-10 sm:w-12 sm:h-12" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-red-600 mb-1 sm:mb-2">Verification Failed</h2>
              <p className="text-gray-500 mb-6 sm:mb-8 max-w-xs text-sm sm:text-base">{errorMessage}</p>
              <button
                onClick={() => setStatus('idle')}
                className="py-2.5 sm:py-3 px-5 sm:px-6 bg-gray-100 text-gray-900 rounded-xl font-medium hover:bg-gray-200 transition-colors text-sm sm:text-base"
              >
                Try Again
              </button>
            </div>
          )}
        </motion.div>

        {/* Stats & Info */}
        <div className="space-y-4 sm:space-y-6">
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-[#5A5A40] text-white rounded-3xl p-6 sm:p-8 shadow-sm"
          >
            <h3 className="text-lg sm:text-xl font-bold font-serif mb-4 sm:mb-6">Your Streak</h3>
            <div className="flex items-end gap-3 sm:gap-4 mb-3 sm:mb-4">
              <span className="text-5xl sm:text-6xl font-bold">{profile?.attendance_streak || 0}</span>
              <span className="text-base sm:text-lg text-white/70 pb-1 sm:pb-2">days</span>
            </div>
            <p className="text-white/80 text-xs sm:text-sm">
              Track your verified session attendance streak across the cohort.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100"
          >
            <h3 className="font-bold mb-3 sm:mb-4 text-sm sm:text-base">Recent History</h3>
            {history.length === 0 ? (
              <p className="text-sm text-gray-500 py-4">No attendance records yet.</p>
            ) : (
              <div className="space-y-3 sm:space-y-4">
                {history.map((record) => {
                  const session = sessions.find((s) => s.id === record.session_id);
                  return (
                    <div key={record.id} className="flex items-center justify-between py-2 sm:py-3 border-b border-gray-100 last:border-0">
                      <div>
                        <p className="font-medium text-sm sm:text-base">{session?.title || 'Fellowship Session'}</p>
                        <p className="text-xs sm:text-sm text-gray-500">
                          {new Date(record.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="px-2 sm:px-3 py-1 bg-green-50 text-green-600 text-[10px] sm:text-xs font-bold uppercase tracking-wider rounded-full">
                        {record.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
}
