import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Search,
  Globe,
  Sparkles,
  BookOpen,
  Cpu,
  Layers,
  Loader2,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Check,
  FileText,
  GraduationCap,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Markdown from 'react-markdown';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { FELLOWSHIP_CURRICULUM } from '../data/fellowshipCurriculum';

type ResearchSource = 'gemini' | 'deepseek' | 'platform';

interface ProviderTextResult {
  status: 'ok' | 'error' | 'unconfigured' | 'skipped';
  model?: string;
  content?: string;
  error?: string;
}

interface PlatformResourceItem {
  id: string;
  title: string;
  source: 'Community Post' | 'Core Publication' | 'Curriculum Session';
  type: string;
  author: string;
  excerpt: string;
  date: string;
  route: string;
}

interface DeepResearchResponse {
  topic: string;
  generatedAt: string;
  providers: {
    gemini: ProviderTextResult;
    deepseek: ProviderTextResult;
    platform: {
      status: 'ok' | 'empty' | 'error' | 'skipped';
      items: PlatformResourceItem[];
      error?: string;
    };
  };
}

interface ShowcasePost {
  id: string;
  title: string;
  content: string;
  author_id: string;
  author_name: string;
  type: string;
  category: string;
  created_at: string;
}

const SUGGESTED_TOPICS = [
  'AfCFTA regional trade corridors and youth entrepreneurship',
  'Digital public infrastructure and data sovereignty in Africa',
  'Climate adaptation financing for African cities',
  'Ethical AI governance in African public institutions',
  'Parliamentary oversight and constitutional accountability',
];

export default function Showcase() {
  const navigate = useNavigate();
  const { accessToken } = useAuth();

  const [topic, setTopic] = useState('');
  const [selectedSources, setSelectedSources] = useState<ResearchSource[]>(['gemini', 'deepseek', 'platform']);
  const [isResearching, setIsResearching] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);
  const [results, setResults] = useState<DeepResearchResponse | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [showcasePosts, setShowcasePosts] = useState<ShowcasePost[]>([]);
  const [loadingShowcase, setLoadingShowcase] = useState(true);
  const [activeFilter, setActiveFilter] = useState('All');

  useEffect(() => {
    let mounted = true;
    const loadPosts = async () => {
      if (!isSupabaseConfigured) {
        if (mounted) setLoadingShowcase(false);
        return;
      }
      try {
        const { data, error } = await supabase
          .from('posts')
          .select('id, title, content, author_id, type, tags, created_at')
          .order('created_at', { ascending: false })
          .limit(24);
        if (!error && data && mounted) {
          const authorIds = Array.from(new Set(data.map((p: any) => p.author_id).filter(Boolean)));
          const nameMap: Record<string, string> = {};
          if (authorIds.length > 0) {
            const { data: profilesData } = await supabase
              .from('profiles')
              .select('id, full_name')
              .in('id', authorIds);
            if (Array.isArray(profilesData)) {
              profilesData.forEach((pr: any) => {
                nameMap[String(pr.id)] = String(pr.full_name || 'Fellow');
              });
            }
          }

          const mapped: ShowcasePost[] = data.map((p: any) => {
            const rawType = String(p.type || 'article');
            const label = rawType.charAt(0).toUpperCase() + rawType.slice(1);
            return {
              id: String(p.id),
              title: String(p.title || 'Fellowship Post'),
              content: String(p.content || ''),
              author_id: String(p.author_id || ''),
              author_name: nameMap[String(p.author_id)] || 'Fellow',
              type: rawType,
              category: label,
              created_at: String(p.created_at || ''),
            };
          });
          setShowcasePosts(mapped);
        } else if (error) {
          console.warn('Unable to load showcase posts:', error.message);
        }
      } catch (err) {
        console.warn('Unable to load showcase posts:', err);
      } finally {
        if (mounted) setLoadingShowcase(false);
      }
    };
    loadPosts();
    return () => {
      mounted = false;
    };
  }, []);

  const toggleSource = (source: ResearchSource) => {
    setSelectedSources((prev) => {
      if (prev.includes(source)) {
        if (prev.length === 1) {
          toast.info('Keep at least one research source selected.');
          return prev;
        }
        return prev.filter((s) => s !== source);
      }
      return [...prev, source];
    });
  };

  // Match fellowship curriculum modules/sessions on the client so platform published resources always include training materials
  const matchCurriculumResources = (query: string): PlatformResourceItem[] => {
    const tokens = query
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3);
    if (tokens.length === 0) return [];

    return FELLOWSHIP_CURRICULUM.map((session) => {
      const haystack = [
        session.title,
        session.moduleTitle,
        session.summary,
        session.caseStudyTitle,
        session.caseStudyText,
        ...session.concepts.map((c) => `${c.term} ${c.definition}`),
      ]
        .join(' ')
        .toLowerCase();

      const score = tokens.reduce((acc, tok) => (haystack.includes(tok) ? acc + 1 : acc), 0);
      return { session, score };
    })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map(({ session }) => ({
        id: `curriculum-${session.id}`,
        title: `Session ${session.sessionNumber}: ${session.title}`,
        source: 'Curriculum Session' as const,
        type: session.moduleTitle,
        author: 'Golden Minds Africa Curriculum',
        excerpt: session.summary,
        date: session.date,
        route: `/learning-hub?session=${encodeURIComponent(session.id)}`,
      }));
  };

  const handleDeepResearch = async (overrideTopic?: string) => {
    const activeTopic = (overrideTopic ?? topic).trim();
    if (overrideTopic) setTopic(overrideTopic);

    if (activeTopic.length < 3) {
      toast.warning('Enter a research topic of at least 3 characters.');
      return;
    }

    if (!accessToken) {
      setResearchError('Please sign in to run authenticated deep research.');
      return;
    }

    setIsResearching(true);
    setResearchError(null);

    try {
      const response = await fetch('/api/research/deep', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          topic: activeTopic,
          sources: selectedSources,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || `Request failed with status ${response.status}`);
      }

      const curriculumMatches = selectedSources.includes('platform')
        ? matchCurriculumResources(activeTopic)
        : [];

      const mergedPlatformItems = [
        ...(data?.providers?.platform?.items || []),
        ...curriculumMatches,
      ];

      setResults({
        topic: data.topic,
        generatedAt: data.generatedAt,
        providers: {
          gemini: data.providers.gemini,
          deepseek: data.providers.deepseek,
          platform: selectedSources.includes('platform')
            ? {
                status: mergedPlatformItems.length > 0 ? 'ok' : data.providers.platform.status,
                items: mergedPlatformItems,
                error: data.providers.platform.error,
              }
            : { status: 'skipped', items: [] },
        },
      });
    } catch (err: any) {
      setResearchError(err?.message || 'Unable to run deep research right now.');
    } finally {
      setIsResearching(false);
    }
  };

  const handleCopyMarkdown = async (key: string, text?: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success('Research brief copied to clipboard.');
      window.setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1800);
    } catch {
      toast.error('Could not copy text.');
    }
  };

  const availableCategories = useMemo(() => {
    const cats = new Set<string>(['All']);
    showcasePosts.forEach((p) => {
      if (p.category) cats.add(p.category);
    });
    return Array.from(cats);
  }, [showcasePosts]);

  const filteredPosts = useMemo(() => {
    if (activeFilter === 'All') return showcasePosts;
    return showcasePosts.filter((p) => p.category === activeFilter);
  }, [showcasePosts, activeFilter]);

  return (
    <div className="max-w-7xl mx-auto p-2 sm:p-4 md:p-6 space-y-8">
      {/* Hero Deep Research Studio */}
      <section className="bg-gradient-to-br from-[#0A1F44] via-[#0d2754] to-[#051024] rounded-3xl p-6 sm:p-8 md:p-12 text-white shadow-xl relative overflow-hidden">
        <div className="absolute -top-16 -right-16 w-72 h-72 bg-[#C9A646]/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 left-12 w-64 h-64 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-4xl space-y-6">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#C9A646]/20 flex items-center justify-center shrink-0">
              <Globe className="w-6 h-6 text-[#e2c288]" />
            </div>
            <div>
              <p className="text-[11px] font-mono uppercase tracking-widest text-[#e2c288]">
                Multi-Source Intelligence Studio
              </p>
              <h1 className="text-3xl md:text-5xl font-serif font-bold leading-tight">
                Global Showcase & Deep Research
              </h1>
            </div>
          </div>

          <p className="text-base sm:text-lg text-white/80 leading-relaxed max-w-3xl">
            Investigate continental policy, governance, and development topics by combining Gemini API analysis, DeepSeek reasoning, and published Golden Minds Africa fellowship resources.
          </p>

          {/* Source Selection Toggles */}
          <div className="flex flex-wrap gap-2.5">
            {[
              { id: 'gemini' as ResearchSource, label: 'Gemini API', icon: Sparkles },
              { id: 'deepseek' as ResearchSource, label: 'DeepSeek API', icon: Cpu },
              { id: 'platform' as ResearchSource, label: 'Platform Published Resources', icon: BookOpen },
            ].map((src) => {
              const Icon = src.icon;
              const active = selectedSources.includes(src.id);
              return (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => toggleSource(src.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#C9A646] text-[#0A1F44] shadow-sm'
                      : 'bg-white/10 text-white/75 hover:bg-white/20'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{src.label}</span>
                  {active && <CheckCircle2 className="w-3.5 h-3.5" />}
                </button>
              );
            })}
          </div>

          {/* Search Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleDeepResearch();
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/50" />
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Enter a research topic, treaty, region, or policy challenge..."
                className="w-full bg-white/10 text-white placeholder-white/55 rounded-2xl pl-12 pr-4 py-4 focus:outline-none focus:bg-white/15 transition-colors text-sm sm:text-base"
              />
            </div>
            <button
              type="submit"
              disabled={isResearching}
              className="bg-[#C9A646] hover:bg-[#d8b65a] disabled:opacity-70 text-[#0A1F44] px-7 py-4 rounded-2xl font-bold transition-colors whitespace-nowrap flex items-center justify-center gap-2 cursor-pointer"
            >
              {isResearching ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Researching...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  <span>Run Deep Research</span>
                </>
              )}
            </button>
          </form>

          {/* Suggested Research Prompts */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-mono uppercase tracking-wider text-white/60 mr-1">
              Try:
            </span>
            {SUGGESTED_TOPICS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => handleDeepResearch(item)}
                className="text-left text-xs px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/85 transition-colors cursor-pointer"
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Top-level Request Error */}
      {researchError && (
        <div className="rounded-2xl bg-amber-500/10 dark:bg-amber-500/15 p-4 flex items-start gap-3 text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="text-sm">{researchError}</p>
        </div>
      )}

      {/* Multi-Source Deep Research Results */}
      {results && (
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-widest text-[#9a7638] dark:text-[#e2c288]">
                Research Dossier
              </p>
              <h2 className="text-2xl font-serif font-bold text-gray-900 dark:text-white">
                {results.topic}
              </h2>
            </div>
            <p className="text-xs text-gray-500 dark:text-zinc-400">
              Generated {new Date(results.generatedAt).toLocaleString()}
            </p>
          </div>

          {(() => {
            const hasGemini = results.providers.gemini.status === 'ok' && Boolean(results.providers.gemini.content);
            const hasDeepseek = results.providers.deepseek.status === 'ok' && Boolean(results.providers.deepseek.content);
            if (!hasGemini && !hasDeepseek) {
              if (results.providers.platform.status === 'skipped') {
                return (
                  <div className="rounded-3xl bg-white dark:bg-zinc-900 shadow-sm p-6 text-center text-sm text-gray-600 dark:text-zinc-400">
                    No research briefing is available for this search right now. Try selecting Platform Published Resources or refining your topic.
                  </div>
                );
              }
              return null;
            }

            return (
              <div className={`grid grid-cols-1 ${hasGemini && hasDeepseek ? 'lg:grid-cols-2' : ''} gap-6`}>
                {/* Gemini Research Panel */}
                {hasGemini && (
                  <div className="rounded-3xl bg-white dark:bg-zinc-900 shadow-sm overflow-hidden flex flex-col">
                    <div className="px-6 py-4 bg-sky-500/10 dark:bg-sky-500/15 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-sky-500/20 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-gray-900 dark:text-white">Research Synthesis</h3>
                          <p className="text-[11px] text-gray-600 dark:text-zinc-400 truncate">
                            Gemini Analysis
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyMarkdown('gemini', results.providers.gemini.content)}
                        className="p-2 rounded-xl bg-white/80 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 hover:text-gray-900 dark:hover:text-white cursor-pointer"
                        title="Copy research brief"
                      >
                        {copiedKey === 'gemini' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                    <div className="p-6 flex-1">
                      <div className="prose prose-sm dark:prose-invert max-w-none leading-relaxed">
                        <Markdown>{results.providers.gemini.content || ''}</Markdown>
                      </div>
                    </div>
                  </div>
                )}

                {/* DeepSeek Research Panel */}
                {hasDeepseek && (
                  <div className="rounded-3xl bg-white dark:bg-zinc-900 shadow-sm overflow-hidden flex flex-col">
                    <div className="px-6 py-4 bg-indigo-500/10 dark:bg-indigo-500/15 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
                          <Cpu className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-gray-900 dark:text-white">Comparative Analysis</h3>
                          <p className="text-[11px] text-gray-600 dark:text-zinc-400 truncate">
                            DeepSeek Analysis
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyMarkdown('deepseek', results.providers.deepseek.content)}
                        className="p-2 rounded-xl bg-white/80 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 hover:text-gray-900 dark:hover:text-white cursor-pointer"
                        title="Copy research brief"
                      >
                        {copiedKey === 'deepseek' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                    <div className="p-6 flex-1">
                      <div className="prose prose-sm dark:prose-invert max-w-none leading-relaxed">
                        <Markdown>{results.providers.deepseek.content || ''}</Markdown>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Platform Published Resources Panel */}
          {results.providers.platform.status !== 'skipped' && (
            <div className="rounded-3xl bg-white dark:bg-zinc-900 shadow-sm overflow-hidden">
              <div className="px-6 py-4 bg-emerald-500/10 dark:bg-emerald-500/15 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                      Platform Published Resources
                    </h3>
                    <p className="text-[11px] text-gray-600 dark:text-zinc-400">
                      Grounded citations from fellowship publications, community posts, and curriculum modules
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300">
                  {results.providers.platform.items.length} matches
                </span>
              </div>

              <div className="p-6">
                {results.providers.platform.items.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-zinc-400">
                    {results.providers.platform.error ||
                      'No published platform articles or curriculum sessions directly matched this topic yet.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {results.providers.platform.items.map((item) => {
                      const SourceIcon =
                        item.source === 'Curriculum Session'
                          ? GraduationCap
                          : item.source === 'Core Publication'
                          ? Layers
                          : FileText;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigate(item.route)}
                          className="text-left rounded-2xl bg-gray-100/80 dark:bg-zinc-800/70 hover:bg-emerald-500/10 dark:hover:bg-emerald-500/15 p-4 transition-colors flex flex-col justify-between gap-3 cursor-pointer"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                                <SourceIcon className="w-3.5 h-3.5" />
                                {item.source}
                              </span>
                              <span className="text-[10px] text-gray-500 dark:text-zinc-400">{item.date}</span>
                            </div>
                            <h4 className="text-sm font-bold text-gray-900 dark:text-white leading-snug">
                              {item.title}
                            </h4>
                            <p className="text-xs text-gray-600 dark:text-zinc-400 line-clamp-3 leading-relaxed">
                              {item.excerpt}
                            </p>
                          </div>
                          <div className="flex items-center justify-between pt-1 text-xs font-semibold text-[#9a7638] dark:text-[#e2c288]">
                            <span className="truncate">{item.author}</span>
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </motion.section>
      )}

      {/* Published Fellowship Showcase Grid (Live Supabase Posts) */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-serif font-bold text-gray-900 dark:text-white">
              Published Fellowship Work
            </h2>
            <p className="text-sm text-gray-500 dark:text-zinc-400 mt-0.5">
              Live publications and policy insights shared across Golden Minds Africa
            </p>
          </div>
          {availableCategories.length > 1 && (
            <div className="flex overflow-x-auto hide-scrollbar gap-2">
              {availableCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveFilter(cat)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    activeFilter === cat
                      ? 'bg-[#0A1F44] dark:bg-[#cca568] text-white dark:text-[#0a0a0c]'
                      : 'bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {loadingShowcase ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-[#cca568]" />
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-zinc-900 p-8 sm:p-10 text-center space-y-3 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-[#cca568]/15 text-[#9a7638] dark:text-[#e2c288] flex items-center justify-center mx-auto">
              <Layers className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">No published showcase posts yet</h3>
            <p className="text-sm text-gray-500 dark:text-zinc-400 max-w-md mx-auto">
              Use the Deep Research studio above to explore any topic across Gemini, DeepSeek, and the fellowship curriculum, or publish your brief in the Content Ecosystem.
            </p>
            <button
              type="button"
              onClick={() => navigate('/ecosystem')}
              className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A1F44] dark:bg-[#cca568] text-white dark:text-[#0a0a0c] text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer"
            >
              <span>Open Content Ecosystem</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPosts.map((post) => (
              <motion.div
                key={post.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                onClick={() => navigate('/ecosystem')}
                className="bg-white dark:bg-zinc-900 rounded-3xl p-6 shadow-sm hover:shadow-lg transition-all cursor-pointer flex flex-col gap-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-[#cca568]/15 text-[#8a682a] dark:text-[#e2c288] text-[10px] font-bold uppercase tracking-wider">
                    {post.category || 'Publication'}
                  </span>
                  <span className="text-[11px] text-gray-400">
                    {post.created_at ? new Date(post.created_at).toLocaleDateString() : ''}
                  </span>
                </div>
                <div className="space-y-2 flex-1">
                  <h3 className="text-lg font-serif font-bold text-gray-900 dark:text-white leading-snug">
                    {post.title}
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-zinc-400 line-clamp-4 leading-relaxed">
                    {post.content}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs font-semibold text-gray-700 dark:text-zinc-300 truncate">
                    {post.author_name || 'Fellow'}
                  </span>
                  <span className="text-xs font-bold text-[#9a7638] dark:text-[#e2c288] inline-flex items-center gap-1">
                    Read <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
