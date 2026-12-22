import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ShieldCheck, CheckCircle2, XCircle, Search, ArrowLeft, Award, Loader2, Calendar } from 'lucide-react';
import appLogo from '../assets/images/logo.png';

interface VerifiedCertificate {
  certificateCode: string;
  name: string;
  score: number | null;
  classification: string;
  issueDate: string | null;
  issuer: string;
  track: string;
  status: string;
}

export default function Verify() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchId, setSearchId] = useState(id || '');
  const [isVerifying, setIsVerifying] = useState(false);
  const [result, setResult] = useState<VerifiedCertificate | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const handleVerify = async (certId: string) => {
    const normalized = certId.trim().toUpperCase();
    if (!normalized) return;

    setIsVerifying(true);
    setHasSearched(true);
    setResult(null);
    setErrorMsg(null);

    try {
      const response = await fetch(`/api/verify/${encodeURIComponent(normalized)}`);
      const data = await response.json().catch(() => ({}));

      if (response.ok && data?.verified && data?.certificate) {
        setResult(data.certificate as VerifiedCertificate);
      } else if (response.status === 404) {
        setResult(null);
      } else {
        setErrorMsg(data?.error || 'Unable to verify certificate right now. Please try again later.');
      }
    } catch {
      setErrorMsg('Unable to reach the verification registry right now.');
    } finally {
      setIsVerifying(false);
    }
  };

  useEffect(() => {
    if (id) {
      setSearchId(id);
      handleVerify(id);
    }
  }, [id]);

  return (
    <div className="min-h-screen bg-[#f5f5f0] dark:bg-[#0a0a0a] flex flex-col">
      {/* Header */}
      <header data-menu-bar="true" className="bg-[#0A1F44] text-white py-6 px-4 md:px-8 shadow-md">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/10 rounded-lg p-1 overflow-hidden flex items-center justify-center">
              <img src={appLogo} alt="Golden Minds Africa" className="w-full h-full object-contain filter drop-shadow-md" />
            </div>
            <div>
              <h1 className="text-xl font-serif font-bold tracking-wide">GMAF Credential Verification</h1>
              <p className="text-xs text-white/70 uppercase tracking-widest">Official Registry</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 text-sm text-white/80 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Back to App
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 py-12 px-4 md:px-8">
        <div className="max-w-2xl mx-auto space-y-8">
          {/* Search Box */}
          <div className="bg-white dark:bg-[#141414] p-6 md:p-8 rounded-3xl shadow-sm">
            <h2 className="text-2xl font-serif font-bold text-gray-900 dark:text-white mb-2">Verify a Certificate</h2>
            <p className="text-gray-500 dark:text-gray-400 mb-6 text-sm leading-relaxed">
              Enter the unique Certificate ID printed on a Golden Minds Africa credential to verify its live status in our official registry.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleVerify(searchId);
              }}
              className="flex flex-col md:flex-row gap-4"
            >
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  value={searchId}
                  onChange={(e) => setSearchId(e.target.value)}
                  placeholder="e.g., GMF-2026-A1B2C3"
                  className="w-full pl-12 pr-4 py-4 bg-gray-100/80 dark:bg-zinc-900 text-gray-900 dark:text-white rounded-2xl focus:outline-none font-mono text-base sm:text-lg"
                />
              </div>
              <button
                type="submit"
                disabled={isVerifying || !searchId.trim()}
                className="px-8 py-4 bg-[#0A1F44] text-[#e2c288] font-bold rounded-2xl hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center min-w-[140px] cursor-pointer"
              >
                {isVerifying ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Verify'}
              </button>
            </form>
          </div>

          {/* Results Area */}
          {hasSearched && !isVerifying && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white dark:bg-[#141414] rounded-3xl shadow-xl overflow-hidden"
            >
              {result ? (
                <div>
                  <div className="bg-emerald-500/10 dark:bg-emerald-500/15 p-6 flex items-center gap-4">
                    <div className="p-3 bg-emerald-500/20 rounded-full text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-emerald-800 dark:text-emerald-300">Verified Authentic</h3>
                      <p className="text-emerald-700/80 dark:text-emerald-300/80 text-sm">
                        Confirmed in the official Golden Minds Africa certificate registry.
                      </p>
                    </div>
                  </div>

                  <div className="p-6 md:p-8 space-y-6">
                    <div className="flex flex-col md:flex-row justify-between gap-4">
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wider font-bold mb-1">Fellow Name</p>
                        <p className="text-3xl font-serif font-bold text-gray-900 dark:text-white">{result.name}</p>
                      </div>
                      <div className="md:text-right">
                        <p className="text-xs text-gray-500 uppercase tracking-wider font-bold mb-1">Certificate ID</p>
                        <p className="text-lg font-mono text-gray-900 dark:text-white bg-gray-100 dark:bg-zinc-900 px-3 py-1.5 rounded-xl inline-block">
                          {result.certificateCode}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-4">
                        <div>
                          <p className="text-xs text-gray-500 uppercase tracking-wider font-bold mb-1 flex items-center gap-2">
                            <Award className="w-4 h-4 text-[#C9A646]" /> Programme
                          </p>
                          <p className="text-base font-medium text-gray-900 dark:text-white">{result.track}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500 uppercase tracking-wider font-bold mb-1 flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-[#C9A646]" /> Issue Date
                          </p>
                          <p className="text-base font-medium text-gray-900 dark:text-white">
                            {result.issueDate
                              ? new Date(result.issueDate).toLocaleDateString(undefined, {
                                  year: 'numeric',
                                  month: 'long',
                                  day: 'numeric',
                                })
                              : 'Awarded'}
                          </p>
                        </div>
                      </div>

                      <div className="bg-[#0A1F44] rounded-2xl p-6 text-white space-y-3">
                        <div>
                          <p className="text-xs text-[#e2c288] uppercase tracking-widest font-bold mb-1">Classification</p>
                          <p className="text-2xl font-serif font-bold">{result.classification}</p>
                        </div>
                        {typeof result.score === 'number' && (
                          <div className="pt-2">
                            <p className="text-xs text-[#e2c288] uppercase tracking-widest font-bold mb-1">Verified Score</p>
                            <p className="text-xl font-mono font-bold">{result.score} / 100</p>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-gray-100/80 dark:bg-zinc-900/70 p-4 text-xs text-gray-600 dark:text-zinc-400 flex items-center gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-[#cca568] shrink-0" />
                      <span>
                        Issued by {result.issuer}. Verification performed live against the Secretariat award database.
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-8 md:p-12 text-center">
                  <div className="w-16 h-16 bg-rose-500/10 text-rose-500 rounded-full flex items-center justify-center mx-auto mb-5">
                    <XCircle className="w-8 h-8" />
                  </div>
                  <h3 className="text-2xl font-serif font-bold text-gray-900 dark:text-white mb-2">
                    {errorMsg ? 'Registry Unavailable' : 'Certificate Not Found'}
                  </h3>
                  <p className="text-gray-500 dark:text-gray-400 max-w-md mx-auto text-sm">
                    {errorMsg ||
                      `No awarded certificate matches "${searchId.trim().toUpperCase()}". Please double-check the code or contact the Fellowship Secretariat.`}
                  </p>
                </div>
              )}
            </motion.div>
          )}
        </div>
      </main>
    </div>
  );
}
