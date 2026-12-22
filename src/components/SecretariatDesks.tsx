import React, { useState } from 'react';
import { Mail, Shield, Globe2, Handshake, HelpCircle, Copy, Check, ArrowUpRight } from 'lucide-react';
import { toast } from 'sonner';

export interface ContactDesk {
  id: string;
  label: string;
  title: string;
  email: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  accentBg: string;
  accentText: string;
  hoverBg: string;
}

export const SECRETARIAT_DESKS: ContactDesk[] = [
  {
    id: 'protocol',
    label: 'Protocol',
    title: 'Protocol & Diplomatic Affairs',
    email: 'protocol@goldenmindsafrica.co.za',
    description: 'Official delegations, diplomatic summits, and high-level correspondence.',
    icon: Shield,
    accentBg: 'bg-amber-500/15 dark:bg-[#cca568]/20',
    accentText: 'text-amber-700 dark:text-[#e2c288]',
    hoverBg: 'hover:bg-amber-500/[0.08] dark:hover:bg-[#cca568]/[0.12]',
  },
  {
    id: 'enquiries',
    label: 'General Enquiries',
    title: 'Fellowship Secretariat',
    email: 'enquire@goldenmindsafrica.co.za',
    description: 'Fellowship support, accreditation, admissions, and general queries.',
    icon: HelpCircle,
    accentBg: 'bg-[#5A5A40]/15 dark:bg-emerald-500/20',
    accentText: 'text-[#4A4A30] dark:text-emerald-300',
    hoverBg: 'hover:bg-[#5A5A40]/[0.08] dark:hover:bg-emerald-500/[0.12]',
  },
  {
    id: 'chapters',
    label: 'Chapters',
    title: 'Continental Chapters',
    email: 'chapters@goldenmindsafrica.co.za',
    description: 'National chapters, regional coordination, and local fellowship hubs.',
    icon: Globe2,
    accentBg: 'bg-sky-500/15 dark:bg-sky-400/20',
    accentText: 'text-sky-700 dark:text-sky-300',
    hoverBg: 'hover:bg-sky-500/[0.08] dark:hover:bg-sky-400/[0.12]',
  },
  {
    id: 'partnerships',
    label: 'Partnerships',
    title: 'Partnerships & Alliances',
    email: 'partnership@goldenmindsafrica.co.za',
    description: 'Institutional alliances, sponsorships, and Memorandum of Understanding requests.',
    icon: Handshake,
    accentBg: 'bg-orange-500/15 dark:bg-orange-400/20',
    accentText: 'text-orange-700 dark:text-orange-300',
    hoverBg: 'hover:bg-orange-500/[0.08] dark:hover:bg-orange-400/[0.12]',
  },
];

interface SecretariatDesksProps {
  variant?: 'compact' | 'grid' | 'footer';
}

export default function SecretariatDesks({ variant = 'compact' }: SecretariatDesksProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (e: React.MouseEvent, desk: ContactDesk) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(desk.email);
      setCopiedId(desk.id);
      toast.success(`${desk.label} email copied`);
      window.setTimeout(() => {
        setCopiedId((current) => (current === desk.id ? null : current));
      }, 1800);
    } catch {
      toast.error('Unable to copy email address');
    }
  };

  if (variant === 'footer') {
    return (
      <div className="max-w-6xl mx-auto rounded-3xl bg-white/85 dark:bg-zinc-900/80 shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#cca568]/15 flex items-center justify-center">
              <Mail className="w-4 h-4 text-[#9a7638] dark:text-[#e2c288]" />
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-900 dark:text-white">
                Golden Minds Africa — Official Contact Desks
              </h3>
              <p className="text-[11px] text-gray-500 dark:text-zinc-400">
                Direct channels to the Fellowship Secretariat & Continental Offices
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {SECRETARIAT_DESKS.map((desk) => {
            const Icon = desk.icon;
            const isCopied = copiedId === desk.id;
            return (
              <div
                key={desk.id}
                className={`group rounded-2xl bg-gray-100/80 dark:bg-zinc-800/70 ${desk.hoverBg} p-3.5 transition-colors flex flex-col gap-2`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-7 h-7 rounded-lg ${desk.accentBg} ${desk.accentText} flex items-center justify-center shrink-0`}>
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-700 dark:text-zinc-200 truncate">
                      {desk.label}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleCopy(e, desk)}
                    className="p-1.5 rounded-lg bg-white/80 dark:bg-zinc-900/70 text-gray-500 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
                    title={`Copy ${desk.email}`}
                    aria-label={`Copy ${desk.email}`}
                  >
                    {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <a
                  href={`mailto:${desk.email}`}
                  className="text-[11px] font-medium text-gray-800 dark:text-zinc-200 hover:text-[#9a7638] dark:hover:text-[#e2c288] transition-colors truncate flex items-center justify-between gap-1"
                  title={desk.email}
                >
                  <span className="truncate">{desk.email}</span>
                  <ArrowUpRight className="w-3 h-3 shrink-0 opacity-60 group-hover:opacity-100" />
                </a>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (variant === 'grid') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SECRETARIAT_DESKS.map((desk) => {
          const Icon = desk.icon;
          const isCopied = copiedId === desk.id;
          return (
            <div
              key={desk.id}
              className={`group rounded-2xl bg-gray-100/80 dark:bg-zinc-800/70 ${desk.hoverBg} p-5 transition-all flex flex-col justify-between gap-4`}
            >
              <div className="flex items-start gap-3.5">
                <div className={`w-11 h-11 rounded-2xl ${desk.accentBg} ${desk.accentText} flex items-center justify-center shrink-0`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500 dark:text-zinc-400">
                    {desk.label}
                  </span>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white leading-snug mt-0.5">
                    {desk.title}
                  </h3>
                  <p className="text-xs text-gray-600 dark:text-zinc-400 mt-1.5 leading-relaxed">
                    {desk.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <a
                  href={`mailto:${desk.email}`}
                  className="flex-1 min-w-0 inline-flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white dark:bg-zinc-900 text-xs font-semibold text-gray-900 dark:text-white hover:bg-[#5A5A40] hover:text-white dark:hover:bg-[#cca568] dark:hover:text-[#0a0a0c] transition-colors shadow-xs"
                >
                  <span className="truncate">{desk.email}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                </a>
                <button
                  type="button"
                  onClick={(e) => handleCopy(e, desk)}
                  className="px-3 py-2.5 rounded-xl bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 hover:text-gray-900 dark:hover:text-white transition-colors shadow-xs inline-flex items-center gap-1.5 text-xs font-medium shrink-0 cursor-pointer"
                  aria-label={`Copy ${desk.email}`}
                  title="Copy email address"
                >
                  {isCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // Compact sidebar card variant (Dashboard)
  return (
    <div className="space-y-2.5">
      {SECRETARIAT_DESKS.map((desk) => {
        const Icon = desk.icon;
        const isCopied = copiedId === desk.id;
        return (
          <div
            key={desk.id}
            className={`group rounded-2xl bg-gray-100/80 dark:bg-zinc-800/75 ${desk.hoverBg} p-3 transition-colors flex items-center gap-3`}
          >
            <div className={`w-10 h-10 rounded-xl ${desk.accentBg} ${desk.accentText} flex items-center justify-center shrink-0`}>
              <Icon className="w-4 h-4" />
            </div>
            <a
              href={`mailto:${desk.email}`}
              className="min-w-0 flex-1 block"
              title={`Email ${desk.title}`}
            >
              <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
                {desk.label}
              </span>
              <span className="block text-xs font-semibold text-gray-900 dark:text-white truncate group-hover:text-[#9a7638] dark:group-hover:text-[#e2c288] transition-colors">
                {desk.email}
              </span>
            </a>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={(e) => handleCopy(e, desk)}
                className="p-2 rounded-xl bg-white dark:bg-zinc-900/90 text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white transition-colors shadow-xs cursor-pointer"
                title={`Copy ${desk.email}`}
                aria-label={`Copy ${desk.email}`}
              >
                {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <a
                href={`mailto:${desk.email}`}
                className="p-2 rounded-xl bg-white dark:bg-zinc-900/90 text-gray-500 dark:text-zinc-400 hover:text-[#9a7638] dark:hover:text-[#e2c288] transition-colors shadow-xs"
                title={`Open email to ${desk.label}`}
                aria-label={`Open email to ${desk.label}`}
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        );
      })}
    </div>
  );
}
