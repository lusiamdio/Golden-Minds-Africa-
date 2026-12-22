import React, { useState, useEffect, useCallback } from 'react';
import { Award, CheckCircle2, Loader2, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';

interface CertificationSubmission {
  userId: string;
  fellowName: string;
  passed: boolean;
  score: number | null;
  capstoneBrief: string;
  certificateCode: string | null;
  awardedAt: string | null;
  updatedAt: string | null;
}

export default function SecretariatCertificationsPanel() {
  const { accessToken } = useAuth();
  const [items, setItems] = useState<CertificationSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scoresDraft, setScoresDraft] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const loadSubmissions = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/certifications', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Unable to load capstone submissions.');
      }
      const rows: CertificationSubmission[] = Array.isArray(data?.certifications) ? data.certifications : [];
      setItems(rows);
      const initialScores: Record<string, string> = {};
      rows.forEach((r) => {
        initialScores[r.userId] = typeof r.score === 'number' ? String(r.score) : '';
      });
      setScoresDraft(initialScores);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load capstone submissions.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    loadSubmissions();
  }, [loadSubmissions]);

  const handleDecision = async (item: CertificationSubmission, passed: boolean) => {
    if (!accessToken) return;
    const rawScore = Number(scoresDraft[item.userId]);
    if (!Number.isFinite(rawScore) || rawScore < 0 || rawScore > 100) {
      toast.error('Enter a score between 0 and 100 before awarding.');
      return;
    }

    setSubmittingId(item.userId);
    try {
      const res = await fetch('/api/admin/certifications/award', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          userId: item.userId,
          passed,
          score: Math.round(rawScore),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Unable to save certification decision.');
      }
      toast.success(
        passed
          ? `Certificate awarded to ${item.fellowName} (${data?.certification?.certificate_code || 'verified'}).`
          : `Submission marked as not awarded for ${item.fellowName}.`
      );
      await loadSubmissions();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to save certification decision.');
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-serif font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#cca568]" />
            Secretariat Capstone Reviews & Certificate Awards
          </h3>
          <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
            Live capstone submissions from Supabase. Awarding a certificate generates a verifiable code on the public registry.
          </p>
        </div>
        <button
          type="button"
          onClick={loadSubmissions}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gray-100 dark:bg-zinc-900 text-xs font-semibold text-gray-700 dark:text-zinc-200 hover:bg-gray-200 dark:hover:bg-zinc-800 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Submissions
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-10 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#cca568]" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-gray-100/80 dark:bg-zinc-900/60 p-8 text-center text-sm text-gray-500 dark:text-zinc-400">
          No capstone briefs have been submitted for review yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {items.map((item) => (
            <div
              key={item.userId}
              className="rounded-3xl bg-gray-100/80 dark:bg-zinc-900/70 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-base font-bold text-gray-900 dark:text-white">{item.fellowName}</h4>
                    <p className="text-[11px] font-mono text-gray-500 dark:text-zinc-400">
                      Updated {item.updatedAt ? new Date(item.updatedAt).toLocaleDateString() : 'recently'}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${
                      item.passed
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {item.passed ? 'Awarded' : 'Pending Review'}
                  </span>
                </div>

                <div className="rounded-2xl bg-white dark:bg-zinc-950/60 p-3.5 text-xs text-gray-700 dark:text-zinc-300 max-h-36 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                  {item.capstoneBrief || 'No written brief provided.'}
                </div>

                {item.passed && item.certificateCode && (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-mono font-bold">
                    <Award className="w-3.5 h-3.5" />
                    <span>{item.certificateCode}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="number"
                  min={0}
                  max={100}
                  placeholder="Score (0-100)"
                  value={scoresDraft[item.userId] ?? ''}
                  onChange={(e) => setScoresDraft((prev) => ({ ...prev, [item.userId]: e.target.value }))}
                  className="w-32 px-3 py-2 rounded-xl bg-white dark:bg-zinc-950 text-xs font-mono text-gray-900 dark:text-white focus:outline-none"
                />
                <button
                  type="button"
                  disabled={submittingId === item.userId}
                  onClick={() => handleDecision(item, true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{item.passed ? 'Update Award' : 'Award Certificate'}</span>
                </button>
                <button
                  type="button"
                  disabled={submittingId === item.userId}
                  onClick={() => handleDecision(item, false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-60 text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Hold / Decline</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
