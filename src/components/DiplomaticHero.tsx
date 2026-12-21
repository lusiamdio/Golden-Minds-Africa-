import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, ChevronLeft, ChevronRight, Maximize2, X, Pause, Play } from 'lucide-react';

// Authentic Golden Minds Africa summit photography from local assets
import heroImg1 from '../assets/images/26409_4c7982bf9569c2f0ae587063ceff537b-2025_12_17, 03_07_14.jpg';
import heroImg2 from '../assets/images/26410_14b23e8e48a3469615f3771d2aae2ad1-2025_12_17, 03_09_39.jpg';
import heroImg3 from '../assets/images/26411_d1b25ea234650622601d13e0b09cc1e8-2025_12_17, 03_07_03.jpg';
import heroImg4 from '../assets/images/26457_6312ebe13b00198bd5ed630b6dce3bed-2025_12_17, 03_04_58.jpg';
import heroImg5 from '../assets/images/26507_ead34f048e57b85373ca34ede7df33f2-2025_12_17, 03_19_48.webp';
import heroImg6 from '../assets/images/26548_a58c57bb5e6c6c23eebff02a09121f0c-2025_12_17, 03_32_47.jpg';

interface DiplomaticHeroProps {
  onJoinClick: () => void;
}

const HERO_GALLERY = [
  {
    id: 1,
    image: heroImg1,
    label: 'Assembly',
    title: 'Continental Youth Leadership Assembly',
    caption: 'Delegates and fellows convening for pan-African policy alignment and strategic dialogue.',
  },
  {
    id: 2,
    image: heroImg2,
    label: 'Roundtable',
    title: 'Diplomatic Policy Roundtable',
    caption: 'Governance sessions shaping regional trade corridors and institutional reform.',
  },
  {
    id: 3,
    image: heroImg3,
    label: 'Envoys',
    title: 'Pan-African Chapter Envoys',
    caption: 'National and university envoys advancing civic integration across member states.',
  },
  {
    id: 4,
    image: heroImg4,
    label: 'Summit',
    title: 'Future Forward Innovation Forum',
    caption: 'Emerging innovators, policymakers, and civic leaders building continental solutions.',
  },
  {
    id: 5,
    image: heroImg5,
    label: 'Corps',
    title: 'Golden Minds Africa Diplomatic Corps',
    caption: 'United continental leadership advancing youth participation across 54 nations.',
  },
  {
    id: 6,
    image: heroImg6,
    label: 'Fellowship',
    title: 'Academic & Fellowship Summit',
    caption: 'Applied policy research, leadership training, and multilateral cooperation.',
  },
];

const HERO_METRICS = [
  { value: '54', label: 'African Member States' },
  { value: '05', label: 'Active National Chapters' },
  { value: '2063', label: 'AU Agenda Alignment' },
];

const SLIDE_DURATION_MS = 5500;

export default function DiplomaticHero({ onJoinClick }: DiplomaticHeroProps) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const goNext = useCallback(() => {
    setActiveSlide((prev) => (prev + 1) % HERO_GALLERY.length);
  }, []);

  const goPrev = useCallback(() => {
    setActiveSlide((prev) => (prev - 1 + HERO_GALLERY.length) % HERO_GALLERY.length);
  }, []);

  useEffect(() => {
    if (isPaused || lightboxOpen) return;
    const timer = setInterval(goNext, SLIDE_DURATION_MS);
    return () => clearInterval(timer);
  }, [isPaused, lightboxOpen, goNext]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      else if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, goNext, goPrev]);

  const currentSlide = HERO_GALLERY[activeSlide];
  const slideIndexLabel = `${String(activeSlide + 1).padStart(2, '0')} / ${String(HERO_GALLERY.length).padStart(2, '0')}`;

  return (
    <section
      className="relative bg-[#09090B] text-white overflow-hidden pt-28 sm:pt-32 lg:pt-36 pb-12 sm:pb-16 px-6 md:px-12 lg:px-16"
      aria-label="Golden Minds Africa Introduction"
    >
      {/* Subtle ambient atmosphere — restrained opacity, no polka-dot clutter */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <img
          src={currentSlide.image}
          alt=""
          className="w-full h-full object-cover object-center opacity-[0.07] scale-105 filter saturate-[0.5] blur-[2px] transition-opacity duration-700"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#09090B]/95 via-[#09090B]/88 to-[#09090B]" />
        <div className="absolute -top-32 right-[12%] w-[560px] h-[560px] rounded-full bg-[#D4AF37]/[0.06] blur-[120px]" />
      </div>

      <div className="w-full max-w-[1380px] mx-auto relative z-10">
        {/* Primary asymmetric 12-column editorial split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          {/* Left column: Proposition & Primary Action */}
          <div className="lg:col-span-6 flex flex-col justify-center text-left">
            {/* Quiet unboxed kicker */}
            <div className="flex items-center gap-3 text-xs font-medium tracking-wide text-zinc-400 mb-6">
              <span className="inline-block w-8 h-px bg-[#D4AF37]" aria-hidden="true" />
              <span>Pan-African Leadership Fellowship</span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span className="text-zinc-300">Agenda 2063</span>
            </div>

            <h1
              className="font-serif font-semibold text-white tracking-[-0.02em] leading-[1.06] [text-wrap:balance]"
              style={{ fontSize: 'clamp(2.45rem, 4.4vw, 4.15rem)' }}
            >
              Shaping Africa’s{' '}
              <span className="italic font-normal text-[#E2C267]">Next Generation</span>{' '}
              of Diplomatic Leaders
            </h1>

            <p className="mt-6 text-zinc-300 text-base sm:text-[17px] leading-[1.68] max-w-[54ch] font-normal">
              A continental network advancing leadership, governance research, entrepreneurship, and multilateral partnerships across all 54 African Member States.
            </p>

            {/* Primary & quiet secondary action */}
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onJoinClick}
                className="group inline-flex items-center gap-2.5 px-7 py-3.5 rounded-lg bg-[#D4AF37] hover:bg-[#E2C267] text-[#09090B] font-semibold text-sm tracking-tight transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2C267] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090B]"
              >
                <span>Join the Fellowship</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>

              <a
                href="#pillars"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/15 hover:border-white/35 bg-white/[0.02] hover:bg-white/[0.06] text-zinc-100 font-medium text-sm transition-colors duration-200 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <span>Explore Strategic Pillars</span>
              </a>
            </div>

            {/* Active chapters inline metadata */}
            <div className="mt-10 pt-6 border-t border-white/10 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-zinc-400">
              <span className="text-[#D4AF37] font-medium">Active Chapters</span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span>South Africa</span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span>Kenya</span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span>Zambia</span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span>Tanzania</span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span>Zimbabwe</span>
            </div>
          </div>

          {/* Right column: Full-bleed architectural summit showcase */}
          <div
            className="lg:col-span-6 flex flex-col justify-between gap-4"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
          >
            <div className="relative flex-1 min-h-[320px] sm:min-h-[400px] lg:min-h-[460px] rounded-2xl overflow-hidden border border-white/10 bg-zinc-950">
              <AnimatePresence mode="sync" initial={false}>
                <motion.img
                  key={currentSlide.id}
                  src={currentSlide.image}
                  alt={currentSlide.title}
                  initial={{ opacity: 0, scale: 1.03 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
              </AnimatePresence>

              {/* Measured bottom contrast scrim */}
              <div
                className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/15 pointer-events-none"
                aria-hidden="true"
              />

              {/* Caption & inline gallery controls along bottom edge */}
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 flex items-end justify-between gap-4">
                <div className="min-w-0 max-w-md">
                  <p className="text-[11px] font-mono tabular-nums text-[#E2C267] mb-1">
                    {slideIndexLabel}
                    <span className="text-zinc-500 mx-2">/</span>
                    <span className="font-sans text-zinc-300">{currentSlide.label}</span>
                  </p>
                  <h2 className="text-base sm:text-lg font-serif font-semibold text-white leading-snug">
                    {currentSlide.title}
                  </h2>
                  <p className="text-xs sm:text-[13px] text-zinc-300 line-clamp-2 mt-1 leading-relaxed">
                    {currentSlide.caption}
                  </p>
                </div>

                {/* Minimal grouped controls — kept off the center of the photo */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={goPrev}
                    className="w-9 h-9 rounded-lg bg-black/60 hover:bg-black/85 border border-white/15 hover:border-white/35 text-white flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="Previous summit image"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    className="w-9 h-9 rounded-lg bg-black/60 hover:bg-black/85 border border-white/15 hover:border-white/35 text-white flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="Next summit image"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPaused((p) => !p)}
                    className="w-9 h-9 rounded-lg bg-black/60 hover:bg-black/85 border border-white/15 hover:border-white/35 text-white flex items-center justify-center transition-colors cursor-pointer"
                    aria-label={isPaused ? 'Resume slideshow' : 'Pause slideshow'}
                  >
                    {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    className="w-9 h-9 rounded-lg bg-black/60 hover:bg-[#D4AF37] border border-white/15 hover:border-[#D4AF37] text-white hover:text-[#09090B] flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="View full size photograph"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Subtle hairline progress bar */}
              <div className="absolute bottom-0 inset-x-0 h-[2px] bg-white/10" aria-hidden="true">
                {!isPaused && !lightboxOpen && (
                  <motion.div
                    key={`progress-${activeSlide}`}
                    className="h-full bg-[#D4AF37] origin-left"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: SLIDE_DURATION_MS / 1000, ease: 'linear' }}
                  />
                )}
              </div>
            </div>

            {/* Clean interactive chapter tabs for jumping to any summit photo */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2" role="tablist" aria-label="Summit gallery">
              {HERO_GALLERY.map((item, idx) => {
                const isActive = activeSlide === idx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveSlide(idx)}
                    className={`group text-left py-2 border-t transition-colors cursor-pointer ${
                      isActive
                        ? 'border-[#D4AF37] text-white'
                        : 'border-white/10 text-zinc-500 hover:border-white/30 hover:text-zinc-300'
                    }`}
                  >
                    <span className="block text-[10px] font-mono tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="block text-[11px] font-medium truncate mt-0.5">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Full-width bottom institutional proof strip */}
        <div className="mt-14 lg:mt-16 pt-8 border-t border-white/10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-8">
          {HERO_METRICS.map((metric) => (
            <div key={metric.label} className="space-y-1">
              <p className="text-2xl sm:text-3xl font-serif font-semibold text-white tabular-nums tracking-tight">
                {metric.value}
              </p>
              <p className="text-xs text-zinc-400">{metric.label}</p>
            </div>
          ))}
          <div className="col-span-2 sm:col-span-3 lg:col-span-1 flex items-end lg:justify-end">
            <a
              href="#programs"
              className="group inline-flex items-center gap-2 text-xs font-medium text-zinc-300 hover:text-[#E2C267] transition-colors whitespace-nowrap"
            >
              <span>View Fellowship Programs</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </a>
          </div>
        </div>
      </div>

      {/* Fullscreen Lightbox */}
      <AnimatePresence>
        {lightboxOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/92 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-label={currentSlide.title}
            onClick={() => setLightboxOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative max-w-5xl w-full bg-[#111114] border border-white/15 rounded-2xl p-4 sm:p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/10">
                <div className="min-w-0">
                  <p className="text-[11px] font-mono tabular-nums text-[#E2C267]">{slideIndexLabel}</p>
                  <h3 className="text-sm sm:text-base font-serif font-semibold text-white truncate">
                    {currentSlide.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  className="p-2 rounded-lg bg-white/5 hover:bg-white/15 text-zinc-200 transition-colors cursor-pointer"
                  aria-label="Close lightbox"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-4 rounded-xl overflow-hidden max-h-[70vh] flex items-center justify-center bg-black">
                <img
                  src={currentSlide.image}
                  alt={currentSlide.title}
                  className="max-h-[70vh] w-auto max-w-full object-contain"
                />
              </div>

              <div className="mt-4 flex items-center justify-between gap-4 text-xs text-zinc-400">
                <p className="line-clamp-1">{currentSlide.caption}</p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={goPrev}
                    className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-white border border-white/10 transition-colors cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-white border border-white/10 transition-colors cursor-pointer"
                  >
                    Next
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
