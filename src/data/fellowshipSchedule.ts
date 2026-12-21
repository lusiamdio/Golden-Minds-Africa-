export interface FellowshipModule {
  id: number;
  phaseLabel: string;
  dateRange: string;
  title: string;
  shortTitle: string;
  topics: string;
  exerciseLabel: string;
  exerciseText: string;
  colorClass: string;
  badgeClass: string;
  dotColor: string;
}

export interface CalendarEvent {
  id: string;
  sessionNumber?: number;
  moduleId?: number;
  moduleTitle?: string;
  phaseLabel?: string;
  title: string;
  date: string; // YYYY-MM-DD
  dayOfWeek: string;
  time: string;
  startTimeUtc: string; // HHMMSSZ
  endTimeUtc: string; // HHMMSSZ
  timezone: string;
  location: string;
  type: 'Fellowship Session' | 'Custom Event' | 'Final Showcase';
  description: string;
  topics?: string;
  exerciseLabel?: string;
  exerciseText?: string;
  isCustom?: boolean;
}

export interface AgendaBlock {
  time: string;
  title: string;
}

export interface CapabilityItem {
  number: string;
  title: string;
  description: string;
}

export const PROGRAMME_PDF_URL = '/pdfs/golden-minds-fellowship.pdf';

export const PROGRAMME_OVERVIEW = {
  organization: 'Golden Minds Africa',
  title: 'Fellowship Programme',
  subtitle: '2-Month Leadership, Governance & Global Affairs Fellowship',
  tagline: 'Informed. Capable. Globally conscious.',
  dateRange: '7 October – 6 December 2026',
  platform: 'Live on Google Meet',
  scheduleSummary: 'Wednesday & Sunday · 15:00–16:00 SAST',
  metrics: [
    { value: '2 Months', detail: '7 Oct – 6 Dec 2026' },
    { value: '18', detail: 'Sessions · 18 contact hours' },
    { value: '2× per week', detail: 'Wednesday & Sunday' },
    { value: '15:00–16:00', detail: 'SAST · Google Meet' },
  ],
  description:
    'The programme is structured progressively, moving from political science foundations into diplomacy, geopolitics, policy, governance and public leadership, and concluding with practical communication and public-speaking skills.',
  approach:
    'This approach is consistent with African leadership programmes that combine conceptual learning with practical exercises, peer learning and applied projects.',
};

export const FELLOWSHIP_MODULES: FellowshipModule[] = [
  {
    id: 1,
    phaseLabel: 'PHASE I · 7–14 OCT',
    dateRange: '7–14 Oct 2026',
    title: 'Fundamentals of Political Science',
    shortTitle: 'Political Science',
    topics:
      'Politics and political power; the state and political institutions; political systems and ideologies; democracy and governance; elections and political participation; political leadership and citizenship.',
    exerciseLabel: 'Outcome',
    exerciseText:
      'Participants understand the political environment in which African leadership operates.',
    colorClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
    dotColor: 'bg-amber-500',
  },
  {
    id: 2,
    phaseLabel: 'PHASE II · 18–25 OCT',
    dateRange: '18–25 Oct 2026',
    title: 'African Diplomacy',
    shortTitle: 'African Diplomacy',
    topics:
      'Foundations of diplomacy; diplomatic institutions and actors; bilateral, multilateral and regional diplomacy; negotiation and mediation; conflict prevention and resolution; Africa\'s diplomatic interests.',
    exerciseLabel: 'Practical exercise',
    exerciseText: 'Diplomatic negotiation simulation.',
    colorClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
    dotColor: 'bg-emerald-500',
  },
  {
    id: 3,
    phaseLabel: 'PHASE III · 28 OCT–4 NOV',
    dateRange: '28 Oct–4 Nov 2026',
    title: "Geopolitics & Africa's Global Repositioning",
    shortTitle: 'Geopolitics',
    topics:
      "Understanding geopolitics; global power structures; Africa's strategic resources and interests; relations with major global powers; regional integration; African agency; the changing global order.",
    exerciseLabel: 'Practical exercise',
    exerciseText: 'Africa 2035 – Global Strategy Simulation.',
    colorClass: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30',
    badgeClass: 'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300',
    dotColor: 'bg-sky-500',
  },
  {
    id: 4,
    phaseLabel: 'PHASE IV · 8–15 NOV',
    dateRange: '8–15 Nov 2026',
    title: 'Policy Development & Advocacy',
    shortTitle: 'Policy & Advocacy',
    topics:
      'What is public policy; identifying policy problems; research and evidence; formulation and implementation; stakeholder mapping; advocacy strategies; public policy communication.',
    exerciseLabel: 'Practical exercise',
    exerciseText: 'Develop a short policy proposal addressing an African development challenge.',
    colorClass: 'bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/30',
    badgeClass: 'bg-violet-100 text-violet-800 dark:bg-violet-950/50 dark:text-violet-300',
    dotColor: 'bg-violet-500',
  },
  {
    id: 5,
    phaseLabel: 'PHASE V · 18–25 NOV',
    dateRange: '18–25 Nov 2026',
    title: 'Governance & Public Service',
    shortTitle: 'Governance',
    topics:
      'Principles of good governance; public institutions; accountability and transparency; ethics in public leadership; public administration; service delivery; institutional leadership; national development.',
    exerciseLabel: 'Practical exercise',
    exerciseText: 'Governance case-study analysis.',
    colorClass: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30',
    badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300',
    dotColor: 'bg-rose-500',
  },
  {
    id: 6,
    phaseLabel: 'PHASE VI · 29 NOV–6 DEC',
    dateRange: '29 Nov–6 Dec 2026',
    title: 'Spokesperson Training & Public Speaking',
    shortTitle: 'Public Speaking',
    topics:
      'Executive communication; public-speaking confidence; message development; political and institutional communication; media interviews; press briefings; crisis communication; difficult questions; leadership presence.',
    exerciseLabel: 'Final practicum',
    exerciseText:
      'A short leadership/public-policy presentation followed by a simulated media Q&A.',
    colorClass: 'bg-orange-500/10 text-orange-700 dark:text-orange-300 border-orange-500/30',
    badgeClass: 'bg-orange-100 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300',
    dotColor: 'bg-orange-500',
  },
];

export const STANDARD_SESSION_FORMAT: AgendaBlock[] = [
  { time: '15:00–15:05', title: 'Welcome & Session Orientation' },
  { time: '15:05–15:25', title: 'Expert Lecture / Concept Development' },
  { time: '15:25–15:45', title: 'Case Study / Discussion' },
  { time: '15:45–15:55', title: 'Interactive Exercise' },
  { time: '15:55–16:00', title: 'Key Takeaways & Assignment' },
];

export const FELLOWSHIP_CAPABILITIES: CapabilityItem[] = [
  {
    number: '01',
    title: 'Political Literacy',
    description: 'Understand political systems, institutions and leadership.',
  },
  {
    number: '02',
    title: 'Diplomatic Capacity',
    description: 'Understand diplomatic engagement, negotiation and international relations.',
  },
  {
    number: '03',
    title: 'Geopolitical Awareness',
    description: "Analyse Africa's position and interests within global affairs.",
  },
  {
    number: '04',
    title: 'Policy Capability',
    description: 'Develop and communicate evidence-informed policy ideas.',
  },
  {
    number: '05',
    title: 'Governance Leadership',
    description: 'Understand public institutions, accountability and public service.',
  },
  {
    number: '06',
    title: 'Communication & Influence',
    description: 'Communicate complex ideas clearly through public speaking, media and stakeholder engagement.',
  },
];

export const FINAL_DELIVERABLE = {
  label: 'FINAL FELLOWSHIP DELIVERABLE',
  title: '“My Vision for Africa”',
  description:
    'A Leadership Brief presenting a strategic policy or leadership idea addressing one major African challenge, supported by:',
  pillars: ['Evidence', 'Proposed Intervention', 'Advocacy Strategy'],
  motto: 'Developing informed, capable and globally conscious African leaders.',
};

interface RawSession {
  num: number;
  date: string;
  day: string;
  moduleId: number;
  title: string;
  type?: 'Fellowship Session' | 'Final Showcase';
}

const RAW_SESSIONS: RawSession[] = [
  // Module 1 · Fundamentals of Political Science
  { num: 1, date: '2026-10-07', day: 'Wed', moduleId: 1, title: 'Understanding Politics, Power & the State' },
  { num: 2, date: '2026-10-11', day: 'Sun', moduleId: 1, title: 'Political Institutions, Ideologies & Systems' },
  { num: 3, date: '2026-10-14', day: 'Wed', moduleId: 1, title: 'Democracy, Elections & Political Participation' },
  // Module 2 · African Diplomacy
  { num: 4, date: '2026-10-18', day: 'Sun', moduleId: 2, title: 'Principles, Actors & Institutions' },
  { num: 5, date: '2026-10-21', day: 'Wed', moduleId: 2, title: 'Bilateral & Multilateral Relations' },
  { num: 6, date: '2026-10-25', day: 'Sun', moduleId: 2, title: 'Negotiation, Mediation & Conflict Resolution' },
  // Module 3 · Geopolitics & Africa's Global Repositioning
  { num: 7, date: '2026-10-28', day: 'Wed', moduleId: 3, title: 'Understanding Global Power' },
  { num: 8, date: '2026-11-01', day: 'Sun', moduleId: 3, title: "Africa's Strategic Interests & Global Partnerships" },
  { num: 9, date: '2026-11-04', day: 'Wed', moduleId: 3, title: "Africa's Voice in a Changing World Order" },
  // Module 4 · Policy Development & Advocacy
  { num: 10, date: '2026-11-08', day: 'Sun', moduleId: 4, title: 'Understanding Public Policy' },
  { num: 11, date: '2026-11-11', day: 'Wed', moduleId: 4, title: 'Policy Design, Analysis & Implementation' },
  { num: 12, date: '2026-11-15', day: 'Sun', moduleId: 4, title: 'Advocacy, Stakeholder Engagement & Policy Influence' },
  // Module 5 · Governance & Public Service
  { num: 13, date: '2026-11-18', day: 'Wed', moduleId: 5, title: 'Principles of Good Governance' },
  { num: 14, date: '2026-11-22', day: 'Sun', moduleId: 5, title: 'Public Institutions, Accountability & Ethics' },
  { num: 15, date: '2026-11-25', day: 'Wed', moduleId: 5, title: 'Leadership, Service Delivery & Development' },
  // Module 6 · Spokesperson Training & Public Speaking
  { num: 16, date: '2026-11-29', day: 'Sun', moduleId: 6, title: 'Communication, Presence & Message Development' },
  { num: 17, date: '2026-12-02', day: 'Wed', moduleId: 6, title: 'Media Engagement, Interviews & Crisis Communication' },
  { num: 18, date: '2026-12-06', day: 'Sun', moduleId: 6, title: 'Public Speaking Practicum & Fellowship Showcase', type: 'Final Showcase' },
];

export const FELLOWSHIP_EVENTS: CalendarEvent[] = RAW_SESSIONS.map((s) => {
  const mod = FELLOWSHIP_MODULES.find((m) => m.id === s.moduleId)!;
  const slug = s.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return {
    id: `session-${String(s.num).padStart(2, '0')}-${slug}`,
    sessionNumber: s.num,
    moduleId: mod.id,
    moduleTitle: mod.title,
    phaseLabel: mod.phaseLabel,
    title: s.title,
    date: s.date,
    dayOfWeek: s.day,
    time: '15:00–16:00 SAST',
    // SAST is UTC+2 year-round (no DST)
    startTimeUtc: '130000Z',
    endTimeUtc: '140000Z',
    timezone: 'SAST (UTC+2)',
    location: 'Live on Google Meet',
    type: s.type || 'Fellowship Session',
    description: `Session ${s.num} of 18 in Module ${mod.id}: ${mod.title}. ${mod.topics}`,
    topics: mod.topics,
    exerciseLabel: mod.exerciseLabel,
    exerciseText: mod.exerciseText,
  };
});

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getGoogleCalendarUrl(event: CalendarEvent): string {
  const compactDate = event.date.replace(/-/g, '');
  const dates = `${compactDate}T${event.startTimeUtc}/${compactDate}T${event.endTimeUtc}`;
  const title = event.sessionNumber
    ? `GMA Fellowship S${event.sessionNumber}: ${event.title}`
    : event.title;
  const detailsParts = [
    event.moduleTitle ? `Module ${event.moduleId}: ${event.moduleTitle}` : '',
    event.description,
    event.exerciseLabel && event.exerciseText ? `${event.exerciseLabel}: ${event.exerciseText}` : '',
    'Standard format (SAST): 15:00-15:05 Welcome | 15:05-15:25 Lecture | 15:25-15:45 Discussion | 15:45-15:55 Exercise | 15:55-16:00 Takeaways',
  ].filter(Boolean);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates,
    details: detailsParts.join('\n\n'),
    location: event.location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export function buildIcsContent(events: CalendarEvent[], calendarName = 'Golden Minds Africa Fellowship 2026'): string {
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Golden Minds Africa//Fellowship Programme 2026//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
    'X-WR-TIMEZONE:Africa/Johannesburg',
  ];

  for (const event of events) {
    const compactDate = event.date.replace(/-/g, '');
    const summary = event.sessionNumber
      ? `GMA Fellowship S${event.sessionNumber}: ${event.title}`
      : event.title;
    const description = [
      event.moduleTitle ? `Module ${event.moduleId}: ${event.moduleTitle}` : '',
      event.description,
      event.exerciseLabel && event.exerciseText ? `${event.exerciseLabel}: ${event.exerciseText}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    lines.push(
      'BEGIN:VEVENT',
      `UID:${event.id}@goldenmindsafrica.co.za`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART:${compactDate}T${event.startTimeUtc}`,
      `DTEND:${compactDate}T${event.endTimeUtc}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      `LOCATION:${escapeIcsText(event.location)}`,
      'STATUS:CONFIRMED',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadIcsFile(events: CalendarEvent[], filename: string): void {
  const content = buildIcsContent(events);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
