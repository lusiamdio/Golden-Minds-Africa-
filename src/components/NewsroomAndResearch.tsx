import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BookOpen, Download, FileText, ArrowRight, X } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { PROGRAMME_PDF_URL } from '../data/fellowshipSchedule';

interface Article {
  id: string;
  title: string;
  category: string;
  author: string;
  date: string;
  readTime: string;
  excerpt: string;
  content: string;
}

export default function NewsroomAndResearch() {
  const [activeCategory, setActiveCategory] = useState<'all' | 'policy' | 'research'>('all');
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);

  useEffect(() => {
    let active = true;
    const loadPublications = async () => {
      if (!isSupabaseConfigured) {
        if (active) setLoading(false);
        return;
      }
      try {
        const { data, error } = await supabase
          .from('posts')
          .select('id, title, content, tags, type, created_at, profiles:author_id(full_name)')
          .in('type', ['publication', 'policy', 'research'])
          .order('created_at', { ascending: false })
          .limit(20);

        if (!active) return;
        if (!error && data) {
          setArticles(
            data.map((row: any) => ({
              id: row.id,
              title: row.title,
              category: row.type === 'research' ? 'research' : 'policy',
              author: row.profiles?.full_name || 'Golden Minds Research Desk',
              date: new Date(row.created_at).toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              }),
              readTime: `${Math.max(1, Math.ceil((row.content || '').split(/\s+/).length / 200))} min read`,
              excerpt: (row.content || '').slice(0, 220),
              content: row.content || '',
            }))
          );
        }
      } catch (err) {
        console.warn('Publications load notice:', err);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadPublications();
    return () => {
      active = false;
    };
  }, []);

  const filteredArticles =
    activeCategory === 'all' ? articles : articles.filter((a) => a.category === activeCategory);

  return (
    <section id="newsroom" className="py-24 px-6 relative bg-[#08080A] overflow-hidden">
      <div className="container mx-auto max-w-7xl relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#D4AF37]/15 text-[#D4AF37] text-xs font-semibold uppercase tracking-widest mb-3">
            <BookOpen className="w-3.5 h-3.5" /> Policy Research &amp; Knowledge Hub
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-serif font-bold text-white">
            Publications &amp; <span className="text-gold-gradient">Research Papers</span>
          </h2>
          <p className="text-gray-400 mt-4 text-base md:text-lg">
            Peer-reviewed whitepapers, policy briefs, and diplomatic essays published directly from the Golden Minds Africa fellowship repository.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2 mt-8">
            {[
              { id: 'all', label: 'All Publications' },
              { id: 'policy', label: 'Policy Briefs' },
              { id: 'research', label: 'Research Papers' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveCategory(tab.id as any)}
                className={`px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider transition-all border cursor-pointer ${
                  activeCategory === tab.id
                    ? 'bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-black border-transparent font-bold shadow-md'
                    : 'bg-white/5 text-gray-300 border-white/10 hover:bg-white/10 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Official Fellowship Programme PDF Download Banner */}
        <div className="glass-card-gold rounded-3xl p-8 md:p-10 mb-12 border border-white/15 shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="px-3.5 py-1 bg-[#D4AF37] text-black text-xs font-bold uppercase tracking-wider rounded-full">
              Official Programme Dossier
            </span>
            <h3 className="text-2xl sm:text-3xl font-serif font-bold text-white">
              Golden Minds Africa Fellowship Programme (2026)
            </h3>
            <p className="text-gray-300 text-sm leading-relaxed">
              Download the complete 2026 curriculum guide covering all 6 modules, 18 live sessions, the six fellowship capabilities, and the final Leadership Brief deliverable.
            </p>
          </div>
          <a
            href={PROGRAMME_PDF_URL}
            download="golden-minds-fellowship.pdf"
            className="px-6 py-3 rounded-full bg-gradient-to-r from-[#D4AF37] via-[#F3E5AB] to-[#B8860B] text-black font-bold text-xs uppercase tracking-wider shadow-lg inline-flex items-center gap-2 shrink-0"
          >
            <Download className="w-4 h-4" /> Download Programme PDF
          </a>
        </div>

        {loading ? (
          <div className="text-center py-12 text-gray-400 text-sm">Loading published papers...</div>
        ) : filteredArticles.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.02] p-12 text-center space-y-3">
            <FileText className="w-10 h-10 text-gray-500 mx-auto" />
            <h3 className="text-xl font-serif font-bold text-white">No published papers yet</h3>
            <p className="text-sm text-gray-400 max-w-md mx-auto">
              Fellowship policy briefs and research papers published by fellows and faculty will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredArticles.map((art) => (
              <motion.div
                key={art.id}
                whileHover={{ y: -6 }}
                className="glass-card rounded-3xl p-8 border border-white/10 hover:border-white/30 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-[#D4AF37] uppercase mb-3">
                    <span>{art.category}</span>
                    <span className="text-gray-400">{art.date}</span>
                  </div>
                  <h3 className="text-xl font-serif font-bold text-white mb-3">{art.title}</h3>
                  <p className="text-sm text-gray-300 leading-relaxed mb-6 line-clamp-3">
                    {art.excerpt}
                  </p>
                </div>

                <div className="pt-4 border-t border-white/10 flex items-center justify-between">
                  <span className="text-xs text-gray-400">{art.author}</span>
                  <button
                    onClick={() => setSelectedArticle(art)}
                    className="text-xs font-bold text-[#D4AF37] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                  >
                    Read <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      <AnimatePresence>
        {selectedArticle && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="w-full max-w-3xl bg-[#0E0E12] border border-white/20 rounded-3xl p-8 shadow-2xl relative text-white max-h-[85vh] overflow-y-auto"
            >
              <button
                onClick={() => setSelectedArticle(null)}
                className="absolute top-6 right-6 p-2 rounded-full bg-white/10 hover:bg-white/20 text-gray-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="space-y-4">
                <span className="px-3 py-1 bg-[#D4AF37]/20 text-[#D4AF37] text-xs font-bold uppercase rounded-full">
                  {selectedArticle.category} Briefing
                </span>
                <h2 className="text-3xl font-serif font-bold text-white leading-tight">
                  {selectedArticle.title}
                </h2>
                <div className="text-xs text-gray-400 flex items-center gap-3">
                  <span>Author: {selectedArticle.author}</span>
                  <span>·</span>
                  <span>{selectedArticle.date}</span>
                  <span>·</span>
                  <span>{selectedArticle.readTime}</span>
                </div>
                <div className="pt-4 space-y-4 text-gray-300 text-sm md:text-base leading-relaxed whitespace-pre-wrap">
                  {selectedArticle.content}
                </div>
                <div className="pt-6 flex justify-end">
                  <button
                    onClick={() => setSelectedArticle(null)}
                    className="px-6 py-3 rounded-full bg-white/10 hover:bg-white/20 text-white font-bold text-xs uppercase cursor-pointer"
                  >
                    Close Document
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
