import { FELLOWSHIP_EVENTS, FELLOWSHIP_MODULES } from './fellowshipSchedule';

export interface SessionConcept {
  term: string;
  definition: string;
}

export interface SessionQuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface SessionAgendaSlot {
  time: string;
  phase: string;
  detail: string;
}

export interface SessionVideo {
  youtubeId: string;
  title: string;
  channel: string;
  url: string;
}

export interface SessionCurriculum {
  id: string;
  sessionNumber: number;
  moduleId: number;
  phaseLabel: string;
  moduleTitle: string;
  title: string;
  date: string;
  dayOfWeek: string;
  time: string;
  location: string;
  readTime: string;
  isFinalShowcase?: boolean;
  summary: string;
  objectives: string[];
  briefingParagraphs: string[];
  concepts: SessionConcept[];
  caseStudyTitle: string;
  caseStudyText: string;
  discussionPrompts: string[];
  exerciseTitle: string;
  exerciseInstructions: string;
  agenda: SessionAgendaSlot[];
  quiz: SessionQuizQuestion[];
  linkedCapabilities: string[];
  video: SessionVideo;
}

export interface BriefRubricPillar {
  title: string;
  weight: string;
  prompt: string;
  checklist: string[];
}

export const FINAL_BRIEF_RUBRIC: BriefRubricPillar[] = [
  {
    title: 'Evidence',
    weight: '35%',
    prompt:
      'Ground the challenge in verifiable institutional data, continental treaties, comparative benchmarks, and stakeholder realities.',
    checklist: [
      'Defines one clear, consequential African policy or leadership challenge with geographic and institutional scope.',
      'Cites credible primary or multilateral sources (e.g., AU, UNECA, AfDB, AfCFTA Secretariat, national statistics offices).',
      'Distinguishes structural root causes from surface symptoms and acknowledges counter-arguments.',
    ],
  },
  {
    title: 'Proposed Intervention',
    weight: '35%',
    prompt:
      'Design a feasible, sequenced policy or institutional intervention matched to mandate, budget, and delivery capacity.',
    checklist: [
      'Identifies the responsible public, regional, or private institutional actors and their legal mandates.',
      'Breaks implementation into short-term quick wins (0–12 months) and medium-term structural reforms (1–5 years).',
      'Defines measurable indicators of success, risk mitigations, and accountability mechanisms.',
    ],
  },
  {
    title: 'Advocacy Strategy',
    weight: '30%',
    prompt:
      'Articulate how the brief will move decision-makers, mobilize coalitions, and withstand public scrutiny.',
    checklist: [
      'Maps primary decision-makers, champions, blockers, and affected communities with tailored engagement approaches.',
      'Sets out a disciplined strategic message framed for policy, media, and citizen audiences.',
      'Includes a concrete 3-minute executive briefing pitch and readiness plan for simulated media Q&A.',
    ],
  },
];

interface RawCurriculumDetail {
  sessionNumber: number;
  readTime: string;
  summary: string;
  objectives: string[];
  briefingParagraphs: string[];
  concepts: SessionConcept[];
  caseStudyTitle: string;
  caseStudyText: string;
  discussionPrompts: string[];
  exerciseTitle: string;
  exerciseInstructions: string;
  lectureTopic: string;
  caseDiscussionTopic: string;
  interactiveExerciseTopic: string;
  assignmentTopic: string;
  linkedCapabilities: string[];
  quiz: SessionQuizQuestion[];
}

const RAW_DETAILS: RawCurriculumDetail[] = [
  // ================= MODULE 1: Fundamentals of Political Science =================
  {
    sessionNumber: 1,
    readTime: '12 min read',
    summary:
      'Examines how political power is acquired, legitimized, and exercised within the modern African state, connecting classical theory to contemporary public authority.',
    objectives: [
      'Distinguish between power, authority, and legitimacy in state-society relations.',
      'Analyze the historical formation of the post-colonial African state and its institutional legacies.',
      'Evaluate how formal constitutional authority interacts with informal networks of influence.',
    ],
    briefingParagraphs: [
      'Politics is fundamentally the authoritative allocation of value within a society—determining who gets what, when, and how. For African leaders operating inside public agencies, multilateral bodies, or civil society coalitions, understanding the mechanics of power is not an abstract academic exercise; it is the precondition for translating good ideas into durable public outcomes.',
      'Classical political theory distinguishes coercive power from legitimate authority. While coercion compels compliance through force or sanction, authority rests on consent rooted in legality, tradition, or shared civic purpose. Durable states rely overwhelmingly on legitimacy: citizens pay taxes, observe laws, and invest in long-term enterprises when they trust that institutions serve the collective interest rather than narrow factions.',
      'In contemporary Africa, state capacity reflects the interplay between Weberian legal-rational institutions inherited at independence and indigenous governance traditions. Where borders drawn at the 1884–1885 Berlin Conference cut across linguistic, economic, and historical communities, post-independence governments faced the simultaneous tasks of nation-building, economic modernization, and institutional consolidation.',
      'Effective leadership therefore requires reading both the formal organogram—constitutions, ministries, parliaments, and courts—and the informal arena where patronage, social trust, religious authority, and traditional leadership shape real decisions. Reformers who ignore informal incentives rarely succeed; leaders who bridge formal rules with local legitimacy build resilient states.',
    ],
    concepts: [
      {
        term: 'Legitimacy',
        definition:
          'The shared public belief that a government or institution has the rightful authority to exercise power and make binding decisions.',
      },
      {
        term: 'State Capacity',
        definition:
          'The institutional ability of a state to raise revenue, enforce law uniformly, maintain territorial integrity, and deliver core public services.',
      },
      {
        term: 'Social Contract',
        definition:
          'The implicit agreement whereby citizens accept civic obligations and taxation in exchange for security, rights protection, and public goods.',
      },
      {
        term: 'Formal vs. Informal Power',
        definition:
          'The distinction between authority codified in constitutions and statutes versus influence exercised through networks, norms, and customary institutions.',
      },
    ],
    caseStudyTitle: 'State Consolidation and the Social Contract in Post-Independence Africa',
    caseStudyText:
      'Compare how two African states navigated the transition from colonial extraction to sovereign administration: one investing heavily in meritocratic civil service rules and national tax bargains, and another relying on centralized resource rents and personalized patronage networks. Notice how fiscal dependence on citizens versus external rents fundamentally altered accountability.',
    discussionPrompts: [
      'Why does legitimate authority outperform coercive capacity over a twenty-year horizon?',
      'Which informal institutions in your country currently strengthen—or weaken—formal public service delivery?',
    ],
    exerciseTitle: 'Power Mapping Matrix',
    exerciseInstructions:
      'Select one national or municipal policy issue in your country. In five bullet points, map two formal decision-makers, two informal influencers, and the single legitimacy gap slowing reform.',
    lectureTopic: 'Power, authority, legitimacy, and the modern African state',
    caseDiscussionTopic: 'Comparing formal constitutional rules and informal power dynamics',
    interactiveExerciseTopic: 'Live 5-point power mapping matrix on a real policy issue',
    assignmentTopic: 'Submit a 150-word reflection on one source of institutional legitimacy in your context',
    linkedCapabilities: ['Political Literacy'],
    quiz: [
      {
        question: 'Which feature most reliably sustains state authority over the long term?',
        options: [
          'Continuous reliance on coercive enforcement',
          'Public legitimacy rooted in rule of law and shared civic trust',
          'Eliminating all informal social institutions',
          'Concentrating fiscal decisions outside legislative review',
        ],
        correctIndex: 1,
        explanation:
          'Legitimacy lowers the cost of governance because citizens comply voluntarily when institutions are seen as fair, lawful, and responsive.',
      },
      {
        question: 'Why must policy leaders analyze informal networks alongside formal statutes?',
        options: [
          'Statutes carry no force in modern states',
          'Informal norms and actors often shape how formal rules are implemented in practice',
          'Informal power always overrides judicial decisions',
          'Constitutional frameworks are identical across Africa',
        ],
        correctIndex: 1,
        explanation:
          'Policy execution depends on both legal mandates and real-world incentive structures shaped by social, economic, and customary actors.',
      },
    ],
  },
  {
    sessionNumber: 2,
    readTime: '13 min read',
    summary:
      'Surveys executive, legislative, and judicial structures alongside major political ideologies and how institutional design shapes African governance outcomes.',
    objectives: [
      'Compare presidential, parliamentary, and hybrid systems and their implications for checks and balances.',
      'Differentiate key political ideologies—developmentalism, liberalism, social democracy, pan-Africanism, and conservatism—in African policy debates.',
      'Evaluate how decentralization and federalism allocate power across national and sub-national tiers.',
    ],
    briefingParagraphs: [
      'Institutions are the enduring rules of the political game. They structure how disagreements are resolved, how budgets are scrutinized, and how leadership transitions occur without destabilizing society. Comparing constitutional architectures across Africa reveals why identical policy proposals perform very differently depending on whether executive authority is checked by independent legislatures and courts.',
      'Presidential systems grant the head of state a direct popular mandate and decisive agenda-setting power, yet risk executive overreach when parliaments lack budgetary independence or committee capacity. Parliamentary systems fuse executive and legislative legitimacy, encouraging coalition discipline and cabinet accountability, though they can produce fragile majorities in deeply fragmented societies. Hybrid semi-presidential models attempt to balance both logics.',
      'Beyond constitutional mechanics, political ideologies supply the moral compass and economic theory behind governing agendas. Across Africa, developmentalism prioritizes state-guided industrial transformation; social democracy emphasizes universal public services and social protection; market liberalism underscores private enterprise and regulatory predictability; and Pan-Africanism calls for continental solidarity, sovereignty, and regional integration.',
      'Crucially, institutional quality is determined less by text on paper than by everyday practice: whether auditors publish findings without fear, whether sub-national governments control predictable revenue transfers, and whether opposition parties are treated as constitutional partners rather than existential threats.',
    ],
    concepts: [
      {
        term: 'Separation of Powers',
        definition:
          'Constitutional division of authority among executive, legislative, and judicial branches to prevent concentration and abuse of power.',
      },
      {
        term: 'Devolution & Decentralization',
        definition:
          'Transfer of administrative, fiscal, and political competencies from central ministries to elected regional or county governments.',
      },
      {
        term: 'Developmental State',
        definition:
          'A governance model where a capable, insulated bureaucracy actively partners with strategic sectors to drive structural industrialization.',
      },
      {
        term: 'Horizontal Accountability',
        definition:
          'Oversight exercised by independent state institutions—such as courts, ombudsmen, and auditors-general—over the executive branch.',
      },
    ],
    caseStudyTitle: 'Kenya’s 2010 Constitution and County-Level Devolution',
    caseStudyText:
      'Kenya’s 2010 constitutional reform redistributed fiscal resources and primary service mandates—including healthcare, agriculture, and local roads—to 47 elected county governments, while strengthening the Supreme Court and parliamentary oversight committees. The reform deepened local representation and equity formula debates while highlighting new capacity and procurement risks at sub-national level.',
    discussionPrompts: [
      'When does devolution improve service delivery, and when does it simply replicate national governance bottlenecks locally?',
      'Which ideological blend best fits Africa’s employment and industrialization challenges over the next decade?',
    ],
    exerciseTitle: 'Institutional Design Clinic',
    exerciseInstructions:
      'Review one governance system in Africa and propose two structural safeguards that would strengthen legislative oversight or judicial independence without paralyzing executive action.',
    lectureTopic: 'Political systems, separation of powers, and ideological traditions',
    caseDiscussionTopic: 'Kenya’s 2010 devolution and comparative institutional checks',
    interactiveExerciseTopic: 'Drafting two institutional accountability safeguards in breakout groups',
    assignmentTopic: 'Compare two African constitutional systems in a structured 200-word note',
    linkedCapabilities: ['Political Literacy', 'Governance Leadership'],
    quiz: [
      {
        question: 'What is the primary purpose of horizontal accountability mechanisms?',
        options: [
          'To replace regular multi-party elections',
          'To enable independent state bodies to scrutinize and check executive authority',
          'To eliminate sub-national government budgets',
          'To centralize judicial appointments under a single ministry',
        ],
        correctIndex: 1,
        explanation:
          'Auditors-general, courts, and parliamentary committees operate alongside citizens to keep executive decisions lawful and transparent.',
      },
      {
        question: 'Which constitutional principle transfers fiscal and administrative powers to elected regional bodies?',
        options: ['Unitarianism', 'Devolution', 'Bicameralism', 'Autarky'],
        correctIndex: 1,
        explanation:
          'Devolution shifts authority and resources closer to citizens through constitutionally protected sub-national governments.',
      },
    ],
  },
  {
    sessionNumber: 3,
    readTime: '12 min read',
    summary:
      'Explores electoral integrity, democratic resilience, civic mobilization, and why citizen participation must extend far beyond election day.',
    objectives: [
      'Identify the institutional pillars of credible elections across the entire electoral cycle.',
      'Assess the strengths and limits of electoral democracies in delivering broad-based social progress.',
      'Design constructive youth and civic participation strategies between election cycles.',
    ],
    briefingParagraphs: [
      'Elections are the cornerstone of democratic authorization, yet democracy cannot be reduced to a single polling day. An electoral process is only as credible as the institutions preceding and following it: an independent electoral commission, accurate voter rolls, equitable campaign finance rules, non-partisan media coverage, transparent tallying, and an impartial judiciary capable of adjudicating disputes swiftly.',
      'Political scientists distinguish between the electoral cycle’s three phases—pre-electoral environment, voting and tabulation, and post-electoral transition and reform. Weaknesses in the pre-electoral phase, such as disinformation campaigns, unequal access to public broadcasters, or shrinking civic space, frequently predetermine public confidence long before ballots are cast.',
      'Africa has the youngest population in the world, yet youth turnout and formal representation in national legislatures frequently lag behind demographic weight. Bridging that gap requires moving from episodic rally mobilization toward sustained issue-based organizing: participating in public budget hearings, tracking manifesto commitments, engaging local councils, and translating community grievances into concrete policy alternatives.',
      'Consolidating democracy ultimately depends on political culture—the willingness of incumbents to accept term limits and peaceful transfer of power, and the commitment of citizens and civic leaders to defend constitutional rules even when outcomes disappoint them personally.',
    ],
    concepts: [
      {
        term: 'Electoral Cycle',
        definition:
          'The continuous institutional sequence encompassing legal frameworks, voter registration, campaigning, polling, dispute resolution, and post-election reform.',
      },
      {
        term: 'Vertical Accountability',
        definition:
          'The ability of citizens, media, and civil society to hold elected officials answerable through elections, protests, petitions, and scrutiny.',
      },
      {
        term: 'Civic Space',
        definition:
          'The legal, political, and digital environment enabling citizens to associate, assemble, speak freely, and monitor public institutions.',
      },
      {
        term: 'Democratic Backsliding',
        definition:
          'Gradual, often legalistic erosion of checks and balances, term limits, press freedom, or electoral neutrality by elected authorities.',
      },
    ],
    caseStudyTitle: 'Ghana’s Peaceful Transitions and Independent Election Management',
    caseStudyText:
      'Over more than three decades under its Fourth Republic constitution, Ghana established a strong continental precedent for peaceful alternations of power between rival parties—anchored by an established Electoral Commission, parallel civil society vote monitoring (such as CODEO), active broadcast media, and judicial review of contested results.',
    discussionPrompts: [
      'What distinguishes substantive democracy from purely procedural multiparty elections?',
      'How can young African leaders strengthen civic engagement without falling into polarized or purely online activism?',
    ],
    exerciseTitle: 'Electoral Integrity & Civic Roadmap',
    exerciseInstructions:
      'Phase I Outcome check: Outline a 3-point citizen participation charter describing how young fellows can monitor public policy and strengthen democratic norms between election cycles.',
    lectureTopic: 'The full electoral cycle, democratic resilience, and youth agency',
    caseDiscussionTopic: 'Analyzing institutional trust and peaceful transitions in West Africa',
    interactiveExerciseTopic: 'Designing a 3-point inter-election civic participation charter',
    assignmentTopic: 'Complete Module 1 outcome synthesis connecting state power, institutions, and citizenship',
    linkedCapabilities: ['Political Literacy'],
    quiz: [
      {
        question: 'Which approach reflects a complete understanding of electoral integrity?',
        options: [
          'Monitoring only the counting room on election night',
          'Evaluating legal frameworks, campaign equity, voter rolls, polling, and post-election dispute resolution',
          'Limiting observers strictly to ruling-party delegates',
          'Suspending judicial review of election petitions',
        ],
        correctIndex: 1,
        explanation:
          'Electoral credibility depends on the entire multi-year electoral cycle, not just events on voting day.',
      },
      {
        question: 'What is vertical accountability?',
        options: [
          'Oversight of ministers by the constitutional court',
          'Citizens holding elected officials answerable via votes, media, and civic engagement',
          'Parliament approving central bank appointments',
          'Regional courts reviewing treaty compliance',
        ],
        correctIndex: 1,
        explanation:
          'Vertical accountability links citizens directly to political officeholders, complementing horizontal checks between state institutions.',
      },
    ],
  },

  // ================= MODULE 2: African Diplomacy =================
  {
    sessionNumber: 4,
    readTime: '12 min read',
    summary:
      'Introduces the foundational norms, diplomatic missions, multilateral institutions, and non-state actors shaping African international relations.',
    objectives: [
      'Explain core principles of modern diplomacy under the Vienna Conventions and the AU Constitutive Act.',
      'Map the mandates of key African diplomatic institutions including the AU, Regional Economic Communities, and permanent missions.',
      'Identify emerging Track II and non-state actors complementing traditional state-to-state diplomacy.',
    ],
    briefingParagraphs: [
      'Diplomacy is the structured conduct of international relations through dialogue, representation, negotiation, and treaty-making rather than coercion. At its best, diplomacy converts divergent national interests into predictable rules, shared security frameworks, and mutually beneficial economic cooperation.',
      'The modern legal architecture of diplomatic practice rests on the 1961 Vienna Convention on Diplomatic Relations—establishing sovereign equality, diplomatic immunity, inviolability of missions, and channels of official communication. In Africa, those global norms are reinforced by the Constitutive Act of the African Union, which balances respect for sovereign borders with the principle of non-indifference in cases of grave crises.',
      'African diplomatic ecosystems operate simultaneously across multiple arenas: bilateral embassies and high commissions; continental headquarters such as the African Union in Addis Ababa; Regional Economic Communities (ECOWAS, SADC, EAC, IGAD, ECCAS, UMA); and global hubs including the United Nations in New York and Geneva, Brussels, Washington, Beijing, and Tokyo.',
      'Today’s diplomats no longer act alone. Trade associations, diaspora networks, climate coalitions, humanitarian organizations, tech innovators, and university networks constitute Track II diplomacy—creating informal trust channels that often unlock deadlocks before ministers formally sign agreements.',
    ],
    concepts: [
      {
        term: 'Vienna Convention (1961)',
        definition:
          'The foundational international treaty codifying the privileges, duties, and immunities of diplomatic missions and envoys.',
      },
      {
        term: 'Track I vs. Track II Diplomacy',
        definition:
          'Official negotiations between state representatives (Track I) contrasted with informal dialogue led by civil society, academics, and private actors (Track II).',
      },
      {
        term: 'Principle of Non-Indifference',
        definition:
          'Article 4(h) of the AU Constitutive Act affirming the Union’s right to intervene in member states in grave circumstances such as war crimes or genocide.',
      },
      {
        term: 'Accreditation & Protocol',
        definition:
          'Formal recognition of an envoy’s mandate through Letters of Credence, establishing disciplined norms of precedence, correspondence, and decorum.',
      },
    ],
    caseStudyTitle: 'The African Union Permanent Representation Architecture',
    caseStudyText:
      'Addis Ababa hosts one of the largest concentrations of diplomatic missions in the world because it anchors the African Union Commission, the Peace and Security Council, and UNECA. African diplomats frequently coordinate unified continental positions there before advancing shared mandates on climate finance, debt architecture, and UN Security Council reform.',
    discussionPrompts: [
      'How do African diplomatic missions balance immediate bilateral commercial goals with long-term continental unity?',
      'In which policy areas is Track II diplomacy currently most effective in Africa?',
    ],
    exerciseTitle: 'Diplomatic Actor Brief',
    exerciseInstructions:
      'Draft a concise stakeholder profile for one African diplomatic institution (e.g., AU PSC, AfCFTA Secretariat, ECOWAS Commission, or your national foreign ministry), stating its core mandate, key decision body, and one strategic limitation.',
    lectureTopic: 'Vienna Convention norms, AU institutions, and Track I/II diplomatic actors',
    caseDiscussionTopic: 'Coordination mechanics across Addis Ababa, RECs, and global capitals',
    interactiveExerciseTopic: 'Mapping formal and Track II actors around a continental priority',
    assignmentTopic: 'Complete a 1-page institutional brief on one African diplomatic body',
    linkedCapabilities: ['Diplomatic Capacity'],
    quiz: [
      {
        question: 'Which document establishes the AU principle of non-indifference in grave humanitarian crises?',
        options: [
          'The 1961 Vienna Convention',
          'Article 4(h) of the African Union Constitutive Act',
          'The Bretton Woods Charter',
          'The Kyoto Protocol',
        ],
        correctIndex: 1,
        explanation:
          'Article 4(h) empowers the AU to act in grave circumstances including war crimes, genocide, and crimes against humanity.',
      },
      {
        question: 'What defines Track II diplomacy?',
        options: [
          'Binding military alliance treaties',
          'Informal dialogue facilitated by non-state actors, scholars, and civic leaders',
          'Diplomatic pouch inspection protocols',
          'Parliamentary ratification of tariffs',
        ],
        correctIndex: 1,
        explanation:
          'Track II channels build confidence and generate policy options alongside formal Track I state negotiations.',
      },
    ],
  },
  {
    sessionNumber: 5,
    readTime: '13 min read',
    summary:
      'Analyzes how African states leverage bilateral partnerships, regional economic blocs, and multilateral coalitions to maximize negotiating strength.',
    objectives: [
      'Compare bilateral trade and security diplomacy with multilateral coalition bargaining.',
      'Assess how the African Group at the UN and Regional Economic Communities coordinate common positions.',
      'Apply concepts of asymmetry, issue linkage, and BATNA in external partnerships.',
    ],
    briefingParagraphs: [
      'Every sovereign state operates simultaneously on bilateral and multilateral tracks. Bilateral diplomacy enables rapid, customized agreements—such as cross-border rail corridors, visa waivers, energy interconnectors, or double-taxation treaties—between two capitals. Multilateral diplomacy, conducted through the UN, AU, WTO, or AfCFTA, pools negotiating power and establishes binding rules that protect smaller economies against unilateral leverage.',
      'When individual African nations negotiate alone with much larger economies or multilateral lenders, asymmetry often distorts outcomes. Fragmented deals can yield conflicting regulatory standards, suboptimal tax concessions, and higher debt-servicing costs. Collective bargaining—whether through the African Group at the United Nations, the African Union’s Common African Positions, or regional blocs—transforms individual vulnerability into continental scale.',
      'Successful multilateral diplomacy relies on disciplined preparation: establishing unified technical positions prior to summits, linking issues strategically (such as connecting climate adaptation financing with critical-mineral processing), and cultivating cross-regional alliances with partners across the Global South and Europe.',
      'As Africa transitions from fragmented national markets toward the African Continental Free Trade Area (AfCFTA), diplomatic capability increasingly requires fluency in commercial law, trade rules of origin, standards harmonization, and sovereign finance—not merely ceremonial representation.',
    ],
    concepts: [
      {
        term: 'Common African Position (CAP)',
        definition:
          'An agreed AU continental policy stance—such as the Ezulwini Consensus on UN reform—enabling member states to negotiate collectively.',
      },
      {
        term: 'Asymmetric Negotiation',
        definition:
          'A bargaining dynamic in which one party commands substantially greater economic, financial, or institutional leverage than the other.',
      },
      {
        term: 'Issue Linkage',
        definition:
          'Strategic pairing of separate negotiation topics so progress or concessions on one issue unlock agreement on another.',
      },
      {
        term: 'Subsidiarity',
        definition:
          'The governance principle that regional issues should be addressed at the lowest capable tier—REC before continental or global bodies—when effective.',
      },
    ],
    caseStudyTitle: 'The African Union’s Permanent Seat at the G20 (2023)',
    caseStudyText:
      'In September 2023, the African Union became a permanent member of the G20, elevating collective representation for 55 member states and 1.4 billion people inside the premier global economic governance forum. The breakthrough demonstrated the value of sustained multilateral advocacy paired with clear priorities on global debt architecture, concessional finance, and green industrialization.',
    discussionPrompts: [
      'When should an African state prefer a fast bilateral agreement over a slower multilateral consensus?',
      'What internal coordination disciplines are required so the AU speaks credibly with one voice at the G20?',
    ],
    exerciseTitle: 'Coalition Strategy Note',
    exerciseInstructions:
      'Prepare three talking points explaining how two Regional Economic Communities can align positions ahead of a global climate-finance or trade summit.',
    lectureTopic: 'Bilateral leverage versus multilateral coalition diplomacy',
    caseDiscussionTopic: 'Lessons from the African Union joining the G20',
    interactiveExerciseTopic: 'Drafting aligned talking points across two regional blocs',
    assignmentTopic: 'Compare one bilateral and one multilateral agreement impacting your country',
    linkedCapabilities: ['Diplomatic Capacity', 'Geopolitical Awareness'],
    quiz: [
      {
        question: 'What is the main strategic advantage of negotiating through a Common African Position?',
        options: [
          'It eliminates the need for technical experts',
          'It reduces asymmetry by pooling market scale and diplomatic leverage',
          'It prevents states from signing domestic budgets',
          'It replaces all embassies with a single office',
        ],
        correctIndex: 1,
        explanation:
          'Unified positions prevent divide-and-rule dynamics and amplify Africa’s voice in global rulemaking.',
      },
      {
        question: 'What does issue linkage enable negotiators to do?',
        options: [
          'Ignore domestic parliamentary approval',
          'Pair complementary priorities so concessions in one area unlock progress in another',
          'Delay summits indefinitely',
          'Replace trade treaties with press releases',
        ],
        correctIndex: 1,
        explanation:
          'Linking topics creates trade-offs that expand the zone of possible agreement in complex negotiations.',
      },
    ],
  },
  {
    sessionNumber: 6,
    readTime: '14 min read',
    summary:
      'Builds practical skills in principled negotiation, mediation architecture, conflict prevention, and the diplomatic negotiation simulation.',
    objectives: [
      'Apply interest-based negotiation methods (interests vs. positions, BATNA, ZOPA) to diplomatic deadlocks.',
      'Differentiate preventive diplomacy, peacekeeping, mediation, and post-conflict reconciliation.',
      'Execute a structured diplomatic negotiation simulation as a national or regional delegation.',
    ],
    briefingParagraphs: [
      'High-stakes diplomatic disputes rarely break down solely because parties dislike one another; they stall when delegations lock into rigid public positions that conceal their underlying interests. Principled negotiation—pioneered in conflict-resolution practice—separates the people from the problem, uncovers core interests beneath stated demands, generates mutual-gain options, and anchors agreements in objective standards.',
      'Every prepared negotiator enters the room knowing their BATNA (Best Alternative to a Negotiated Agreement). A realistic assessment of alternatives prevents desperate concessions and clarifies the true Zone of Possible Agreement (ZOPA). Equally critical is managing domestic constituencies so that negotiated compromises remain politically implementable back home.',
      'In conflict prevention and mediation, Africa has developed distinctive institutional instruments: the African Peace and Security Architecture (APSA), the Continental Early Warning System, the Panel of the Wise, and regional mediation mechanisms. Experience demonstrates that early, inclusive mediation—bringing civil society, women peacebuilders, and local leaders alongside armed or political actors—produces far more durable accords than exclusive elite bargains.',
      'This session culminates in Phase II’s flagship practical exercise: a live diplomatic negotiation simulation in which fellows represent competing national and institutional delegations tasked with resolving a cross-border dispute through phased drafting and structured compromise.',
    ],
    concepts: [
      {
        term: 'Positions vs. Interests',
        definition:
          'Positions are stated fixed demands; interests are the underlying security, economic, or legitimacy needs driving those demands.',
      },
      {
        term: 'BATNA',
        definition:
          'Best Alternative to a Negotiated Agreement—the fallback option a party will pursue if talks break down, establishing its walk-away threshold.',
      },
      {
        term: 'ZOPA',
        definition:
          'Zone of Possible Agreement—the overlap range between parties’ reservation points where a mutually acceptable deal is possible.',
      },
      {
        term: 'Preventive Diplomacy',
        definition:
          'Early diplomatic action taken to prevent disputes from escalating into armed conflict and to limit the spread of existing crises.',
      },
    ],
    caseStudyTitle: 'Cross-Border Water & Infrastructure Mediation Framework',
    caseStudyText:
      'Transboundary river basin negotiations across Africa illustrate how rigid sovereignty claims ("all water originating here is ours") stall progress, whereas shifting to shared benefit interests—hydropower reliability, flood control, downstream irrigation, and joint data monitoring—creates viable technical treaties and shared operating commissions.',
    discussionPrompts: [
      'Why do peace agreements negotiated solely among armed elites frequently relapse within five years?',
      'How should a mediator respond when one party negotiates publicly for domestic audiences rather than constructively inside the room?',
    ],
    exerciseTitle: 'Practical Exercise: Diplomatic Negotiation Simulation',
    exerciseInstructions:
      'Represent an assigned delegation (Upstream State, Downstream State, Transit Neighbor, or AU Mediator) in a simulated cross-border corridor and water dispute. Prepare your core interests, red lines, BATNA, and one creative mutual-gain clause.',
    lectureTopic: 'Interest-based negotiation, BATNA/ZOPA, and mediation design',
    caseDiscussionTopic: 'Transboundary resource disputes and inclusive African mediation',
    interactiveExerciseTopic: 'Diplomatic negotiation simulation & draft communiqué clauses',
    assignmentTopic: 'Submit a 1-page negotiation brief capturing your delegation’s interests and concessions',
    linkedCapabilities: ['Diplomatic Capacity', 'Communication & Influence'],
    quiz: [
      {
        question: 'In principled negotiation, what is the purpose of uncovering underlying interests behind fixed positions?',
        options: [
          'To conceal your own government’s mandate',
          'To identify creative options that satisfy core needs for both sides',
          'To ensure negotiations end with a single winner',
          'To bypass objective technical criteria',
        ],
        correctIndex: 1,
        explanation:
          'Competing positions often mask compatible interests—such as reliability, security, or revenue—enabling integrative agreements.',
      },
      {
        question: 'What does knowing your BATNA provide at the negotiating table?',
        options: [
          'A guarantee that the other party will accept your first offer',
          'A realistic benchmark for deciding whether to accept an agreement or walk away',
          'Automatic immunity from domestic ratification',
          'An alternative name for a treaty preamble',
        ],
        correctIndex: 1,
        explanation:
          'Your BATNA protects against accepting terms worse than your available non-agreement alternative.',
      },
    ],
  },

  // ================= MODULE 3: Geopolitics & Africa's Global Repositioning =================
  {
    sessionNumber: 7,
    readTime: '13 min read',
    summary:
      'Analyzes global power structures, multipolar competition, supply-chain chokepoints, and how geography shapes strategic leverage.',
    objectives: [
      'Define geopolitical analysis and distinguish structural power from tactical headlines.',
      'Assess the shift from unipolarity toward contested multipolarity and its implications for Africa.',
      'Evaluate strategic corridors, maritime chokepoints, and digital infrastructure as instruments of statecraft.',
    ],
    briefingParagraphs: [
      'Geopolitics studies how geography, natural endowments, demographics, technology, and institutional strength shape the distribution of power among nations. Unlike day-to-day news commentary, geopolitical analysis tracks slow-moving structural forces—trade routes, energy grids, semiconductor supply chains, demographic curves, and debt architecture—that determine a continent’s room for maneuver decades ahead.',
      'The post-Cold War unipolar order has given way to a contested multipolar landscape characterized by intense strategic competition among the United States, China, the European Union, Russia, and rising middle powers including India, Turkey, Brazil, and Gulf Cooperation Council states. For Africa, multipolarity brings both heightened demand for partnerships and heightened risk of proxy rivalry.',
      'Modern power extends far beyond traditional military force. Geo-economics—the use of trade policy, industrial subsidies, sovereign lending, payment systems, export controls, and critical infrastructure financing—now anchors global statecraft. Maritime chokepoints such as the Suez Canal, Bab al-Mandab Strait, Strait of Hormuz, and the Cape of Good Hope route underline Africa’s indispensable position in global commerce.',
      'Understanding global power enables African leaders to move beyond reactive alignment. Instead of asking which external power to choose, strategic thinkers ask how every external engagement serves domestic industrialization, energy security, institutional sovereignty, and human capital.',
    ],
    concepts: [
      {
        term: 'Multipolarity',
        definition:
          'An international system in which power is distributed across multiple major and middle centers rather than concentrated in one or two superpowers.',
      },
      {
        term: 'Geo-economics',
        definition:
          'The strategic deployment of economic instruments—finance, trade, infrastructure, sanctions, and technology standards—to advance geopolitical objectives.',
      },
      {
        term: 'Maritime Chokepoint',
        definition:
          'A narrow, high-volume sea lane vital to global trade and energy transit whose disruption triggers worldwide supply shocks.',
      },
      {
        term: 'Strategic Autonomy',
        definition:
          'A state’s or bloc’s capacity to define and pursue its own policy priorities without becoming dependent on any single external power.',
      },
    ],
    caseStudyTitle: 'Red Sea Disruptions and the Cape of Good Hope Shipping Route',
    caseStudyText:
      'When maritime insecurity threatened transit through the Bab al-Mandab Strait and Suez Canal, global container vessels rerouted thousands of miles around South Africa’s Cape of Good Hope—exposing port capacity gaps, bunker-fuel logistics opportunities, and insurance cost shocks across East and Southern Africa.',
    discussionPrompts: [
      'How can African states turn growing global competition into durable bargaining power without becoming proxy arenas?',
      'Which non-military instruments of power (energy, minerals, data, demographics) are currently under-leveraged by Africa?',
    ],
    exerciseTitle: 'Geopolitical Risk Scan',
    exerciseInstructions:
      'Select one global geopolitical trend (energy transition, Red Sea security, supply-chain diversification, or AI compute governance) and list one strategic opportunity and one concrete risk for your region.',
    lectureTopic: 'Global power structures, multipolarity, and geo-economics',
    caseDiscussionTopic: 'Maritime chokepoints and Africa’s strategic geography',
    interactiveExerciseTopic: 'Rapid regional geopolitical risk-and-opportunity matrix',
    assignmentTopic: 'Map three external actors operating in your country’s infrastructure or trade sector',
    linkedCapabilities: ['Geopolitical Awareness'],
    quiz: [
      {
        question: 'Which best defines geo-economics in contemporary global affairs?',
        options: [
          'Drawing national borders strictly along river valleys',
          'Using trade, finance, infrastructure, and technology tools to achieve strategic objectives',
          'Eliminating foreign direct investment from strategic sectors',
          'Measuring GDP solely by agricultural output',
        ],
        correctIndex: 1,
        explanation:
          'Geo-economics reflects how states wield commercial and financial interdependence as core instruments of national strategy.',
      },
      {
        question: 'What is strategic autonomy for African states?',
        options: [
          'Refusing to participate in multilateral trade',
          'Maintaining the capacity to pursue self-defined interests without over-reliance on any single external power',
          'Ending all bilateral diplomatic ties',
          'Relying exclusively on external security guarantees',
        ],
        correctIndex: 1,
        explanation:
          'Strategic autonomy emphasizes diversified partnerships anchored in national and continental development priorities.',
      },
    ],
  },
  {
    sessionNumber: 8,
    readTime: '13 min read',
    summary:
      'Examines Africa’s strategic resources, demographic dividend, value-addition imperatives, and terms of engagement with global powers.',
    objectives: [
      'Evaluate how critical minerals, arable land, clean energy potential, and demographics shape Africa’s leverage.',
      'Explain why domestic beneficiation and regional value chains outperform raw-commodity export models.',
      'Assess debt sustainability, contract transparency, and technology transfer across major global partnerships.',
    ],
    briefingParagraphs: [
      'Africa holds roughly 30 percent of the world’s known mineral reserves—including cobalt, manganese, platinum group metals, lithium, graphite, and copper vital to batteries, wind turbines, grids, and semiconductor ecosystems—alongside vast renewable solar, hydro, and green-hydrogen potential and 60 percent of the world’s uncultivated arable land.',
      'Yet endowment alone never guarantees prosperity. Historically, exporting raw unprocessed ores while importing high-value finished goods has trapped economies in volatile commodity cycles, weak tax bases, and limited industrial employment. Moving up the value chain—into refining, battery precursor manufacturing, agro-processing, pharmaceuticals, and digital services—requires coordinated energy infrastructure, predictable regulation, and regional market scale.',
      'Engaging major global partners—whether China, the European Union, the United States, India, Japan, or Gulf sovereign funds—therefore calls for disciplined deal terms: transparent parliamentary oversight of loan covenants, local-content skills transfer, environmental and community safeguards, and alignment with continental industrialization blueprints.',
      'Equally decisive is Africa’s demographic trajectory. By 2050, roughly one in four people on Earth will be African. Converting that demographic shift into a genuine dividend rather than fiscal strain hinges on education quality, urban planning, industrial job creation, and reliable healthcare.',
    ],
    concepts: [
      {
        term: 'Resource Beneficiation',
        definition:
          'Processing raw minerals or agricultural commodities domestically into higher-value intermediate or finished products prior to export.',
      },
      {
        term: 'Demographic Dividend',
        definition:
          'Accelerated economic growth occurring when a rising working-age population is matched by education, health, and productive employment.',
      },
      {
        term: 'Local Content Framework',
        definition:
          'Statutory requirements ensuring foreign investments procure local goods, hire domestic talent, and transfer operational technology.',
      },
      {
        term: 'Sovereign Debt Sustainability',
        definition:
          'A country’s capacity to meet current and future debt obligations without sacrificing essential public investment or triggering financial crisis.',
      },
    ],
    caseStudyTitle: 'Critical Minerals Processing & the Lobito Corridor',
    caseStudyText:
      'Competing global initiatives—including upgraded rail corridors linking the DRC and Zambia’s Copperbelt to Atlantic ports alongside regional battery-precursor industrial parks—highlight the pivotal strategic question facing resource-rich states: will corridors simply accelerate raw ore extraction, or anchor cross-border manufacturing hubs?',
    discussionPrompts: [
      'Why is regional energy reliability often the decisive bottleneck blocking domestic mineral processing?',
      'Which contract clause matters most when negotiating sovereign infrastructure financing?',
    ],
    exerciseTitle: 'Partnership Terms Audit',
    exerciseInstructions:
      'Draft four non-negotiable terms your government should require before signing a critical-minerals or mega-infrastructure agreement with an external partner.',
    lectureTopic: 'Critical minerals, beneficiation, demographics, and external partnerships',
    caseDiscussionTopic: 'Lobito Corridor and regional industrial value-addition choices',
    interactiveExerciseTopic: 'Drafting a 4-clause sovereign partnership term sheet',
    assignmentTopic: 'Identify one raw export in your country with strong regional beneficiation potential',
    linkedCapabilities: ['Geopolitical Awareness', 'Policy Capability'],
    quiz: [
      {
        question: 'Why does domestic beneficiation outperform raw-commodity export models?',
        options: [
          'It eliminates all infrastructure investment requirements',
          'It captures greater value, skilled jobs, tax revenue, and industrial resilience within the economy',
          'It removes the need for reliable electricity',
          'It isolates economies from regional trade',
        ],
        correctIndex: 1,
        explanation:
          'Moving downstream along value chains buffers countries against raw price swings while stimulating manufacturing ecosystems.',
      },
      {
        question: 'When does a growing youth population become a demographic dividend?',
        options: [
          'Automatically upon crossing a population milestone',
          'Only when paired with quality education, health, and productive job creation',
          'When youth emigration replaces domestic enterprise',
          'When public infrastructure budgets decline',
        ],
        correctIndex: 1,
        explanation:
          'Human capital investments and formal labor-market absorption turn demographic scale into sustainable growth.',
      },
    ],
  },
  {
    sessionNumber: 9,
    readTime: '14 min read',
    summary:
      'Frames African agency, regional integration through AfCFTA, global governance reform, and Phase III’s Africa 2035 Global Strategy Simulation.',
    objectives: [
      'Articulate African agency in shaping global trade, climate, financial, and digital governance rules.',
      'Assess how AfCFTA deepens intra-African commerce and continental bargaining leverage.',
      'Execute the Africa 2035 – Global Strategy Simulation integrating diplomacy, trade, and security.',
    ],
    briefingParagraphs: [
      'For too long, global analysis treated Africa as a passive arena where outside powers acted upon local realities. African agency rejects that framing: it asserts that African governments, regional blocs, businesses, and citizens actively shape outcomes—initiating continental treaties, reforming global institutions, setting industrial standards, and navigating external offers selectively.',
      'Regional integration under Agenda 2063 and the African Continental Free Trade Area (AfCFTA) represents the linchpin of Africa’s global repositioning. Intra-African trade has historically lagged behind Europe and Asia because fragmented customs regimes, non-tariff barriers, weak payment rails, and colonial transport links oriented ports outward rather than linking neighboring economies. Progress on single-window borders, the Pan-African Payment and Settlement System (PAPSS), and aligned rules of origin steadily unlocks a unified market of over a billion consumers.',
      'Simultaneously, Africa is pressing for structural reform of twentieth-century global institutions—UN Security Council permanent representation, IMF and World Bank quota rebalancing, fairer sovereign credit-rating methodologies, and equitable climate loss-and-damage financing—so global rules reflect twenty-first-century demographic and economic reality.',
      'In Phase III’s capstone simulation—Africa 2035: Global Strategy Simulation—fellows synthesize political science, diplomacy, and geo-economics to craft a coherent 10-year continental positioning strategy amid shifting great-power alignments.',
    ],
    concepts: [
      {
        term: 'African Agency',
        definition:
          'The intentional capacity of African states, institutions, and citizens to define, negotiate, and execute strategic agendas within the international system.',
      },
      {
        term: 'AfCFTA',
        definition:
          'The African Continental Free Trade Area—the world’s largest free-trade area by participating countries, designed to boost intra-African trade and industrialization.',
      },
      {
        term: 'Non-Tariff Barriers (NTBs)',
        definition:
          'Border delays, inconsistent standards, licensing quotas, and customs friction that raise trade costs even after tariffs are reduced.',
      },
      {
        term: 'Global Financial Architecture Reform',
        definition:
          'Structural updates to multilateral lenders, debt restructuring frameworks, and credit-rating systems to ensure equitable capital access for developing economies.',
      },
    ],
    caseStudyTitle: 'The Pan-African Payment and Settlement System (PAPSS)',
    caseStudyText:
      'Historically, paying a supplier in a neighboring African country required routing transactions through third-country correspondent banks in US dollars or euros—adding billions in fees and days of settlement lag. PAPSS enables instant cross-border settlement in local currencies, directly supporting AfCFTA competitiveness and reducing external FX exposure.',
    discussionPrompts: [
      'Why are non-tariff barriers often harder to dismantle than statutory import tariffs?',
      'Which single reform to the global financial architecture would deliver the greatest immediate impact for African development?',
    ],
    exerciseTitle: 'Practical Exercise: Africa 2035 – Global Strategy Simulation',
    exerciseInstructions:
      'In strategic teams, design a 10-year continental positioning memo for 2035 across three pillars: (1) Intra-African trade & infrastructure integration, (2) Critical minerals & clean energy partnerships, and (3) Global governance reform priorities.',
    lectureTopic: 'African agency, AfCFTA execution, and global order reform',
    caseDiscussionTopic: 'PAPSS, rules of origin, and continental market integration',
    interactiveExerciseTopic: 'Africa 2035 – Global Strategy Simulation',
    assignmentTopic: 'Complete your team’s 3-pillar Africa 2035 strategic positioning summary',
    linkedCapabilities: ['Geopolitical Awareness', 'Diplomatic Capacity'],
    quiz: [
      {
        question: 'Which innovation enables instant intra-African cross-border trade settlement in local currencies?',
        options: ['SWIFT-Only Corridor', 'PAPSS (Pan-African Payment and Settlement System)', 'Bretton Woods Peg', 'Paris Club Exchange'],
        correctIndex: 1,
        explanation:
          'PAPSS lowers transaction costs and foreign-currency bottlenecks across African trading partners under AfCFTA.',
      },
      {
        question: 'What distinguishes African agency from reactive foreign policy?',
        options: [
          'Rejecting all international cooperation',
          'Proactively defining continental priorities and shaping the terms of external engagement',
          'Accepting pre-drafted treaties without review',
          'Focusing exclusively on domestic politics',
        ],
        correctIndex: 1,
        explanation:
          'African agency puts self-defined national and regional strategies first when engaging global partners and institutions.',
      },
    ],
  },

  // ================= MODULE 4: Policy Development & Advocacy =================
  {
    sessionNumber: 10,
    readTime: '12 min read',
    summary:
      'Establishes the core foundations of public policy—how problems enter the agenda, why diagnosis precedes prescription, and how evidence anchors reform.',
    objectives: [
      'Define the public policy cycle from problem identification through evaluation.',
      'Differentiate root structural causes from visible symptoms when framing policy problems.',
      'Evaluate the role of credible empirical evidence, fiscal realism, and political timing in agenda-setting.',
    ],
    briefingParagraphs: [
      'Public policy consists of the deliberate choices governments make—including decisions not to act—to address collective problems affecting citizens. While political speeches set broad aspirations, policy translates vision into instruments: statutes, regulations, taxes, subsidies, procurement standards, service guidelines, and targeted public investments.',
      'Weak policies almost always stem from rushed diagnosis. Policymakers under pressure frequently confuse visible symptoms—such as youth unemployment protests, crowded clinics, or power outages—with underlying causes such as credit market failures, distorted utility pricing, weak vocational alignment, or procurement leakage. Solving the wrong problem efficiently wastes scarce public budgets.',
      'Using Kingdon’s multiple streams framework helps explain why strong ideas sometimes sit idle for years before suddenly becoming law: real reform occurs when three streams align—a compelling problem backed by credible data, a feasible policy solution ready on the shelf, and a receptive political window created by elections, crises, or leadership shifts.',
      'Every fellow developing the final “My Vision for Africa” Leadership Brief should treat this session as the analytical foundation: select one sharply bounded challenge, substantiate its human and economic cost with verifiable data, and resist vague continental generalizations.',
    ],
    concepts: [
      {
        term: 'Policy Cycle',
        definition:
          'The iterative sequence of agenda-setting, problem analysis, formulation, adoption, implementation, monitoring, and evaluation.',
      },
      {
        term: 'Policy Window',
        definition:
          'A temporary opening—triggered by crisis, election, or budget cycle—when problem recognition, feasible solutions, and political will align.',
      },
      {
        term: 'Problem Tree Analysis',
        definition:
          'A diagnostic tool mapping visible symptoms (branches), the core policy problem (trunk), and structural root causes (roots).',
      },
      {
        term: 'Policy Instrument',
        definition:
          'The mechanism government uses to influence behavior or deliver outcomes—regulation, fiscal incentives, direct provision, or public information.',
      },
    ],
    caseStudyTitle: 'Digital Identity & Social Protection Targeting',
    caseStudyText:
      'When economic shocks forced governments to deploy emergency cash transfers rapidly, ministries with interoperable national digital IDs and payment registries disbursed relief in days with minimal leakage, while systems relying on fragmented paper registries faced costly delays and exclusion errors.',
    discussionPrompts: [
      'Why do governments often favor new flagship projects over maintaining and upgrading existing public infrastructure?',
      'What evidence standard is needed before a policy idea is ready for cabinet consideration?',
    ],
    exerciseTitle: 'Problem Tree Diagnosis',
    exerciseInstructions:
      'Draft a Problem Tree for your chosen “My Vision for Africa” topic: one core problem statement, three verifiable root causes, and three measurable societal consequences.',
    lectureTopic: 'The policy cycle, problem framing, and agenda-setting windows',
    caseDiscussionTopic: 'Why evidence-backed systems outperform crisis improvisation',
    interactiveExerciseTopic: 'Live Problem Tree diagnosis for fellows’ brief topics',
    assignmentTopic: 'Finalize your one-sentence core policy problem statement with two data points',
    linkedCapabilities: ['Policy Capability'],
    quiz: [
      {
        question: 'According to the multiple streams framework, when does major policy reform typically occur?',
        options: [
          'Whenever an academic paper is published',
          'When problem recognition, feasible solutions, and political will converge in a policy window',
          'Only during constitutional rewrites',
          'When media coverage stops entirely',
        ],
        correctIndex: 1,
        explanation:
          'Prepared policy proposals succeed when political timing aligns with recognized urgency.',
      },
      {
        question: 'What is the main risk of skipping root-cause diagnosis?',
        options: [
          'Spending scarce public resources addressing symptoms while leaving underlying drivers intact',
          'Gathering too much empirical evidence',
          'Engaging stakeholders too early',
          'Publishing budgets ahead of schedule',
        ],
        correctIndex: 0,
        explanation:
          'Clear diagnosis ensures policy instruments target the actual cause of failure rather than surface effects.',
      },
    ],
  },
  {
    sessionNumber: 11,
    readTime: '13 min read',
    summary:
      'Guides fellows through structured policy options analysis, cost-benefit reasoning, implementation sequencing, and designing measurable KPIs.',
    objectives: [
      'Construct and compare at least three distinct policy options using explicit evaluation criteria.',
      'Incorporate fiscal cost, administrative capacity, equity, and political feasibility into decision matrices.',
      'Design realistic implementation plans with phased milestones and monitoring indicators.',
    ],
    briefingParagraphs: [
      'A policy brief that presents only one pre-selected idea reads like advocacy rather than executive advice. Senior decision-makers trust analysts who present clear alternatives—typically including a status-quo baseline, an incremental reform option, and a bold structural option—assessed transparently against agreed criteria.',
      'Robust options analysis weighs five practical lenses: effectiveness (how strongly does it solve the root cause?), fiscal cost (is it affordable within the medium-term expenditure framework?), administrative feasibility (do existing agencies have the systems and staff to deliver it?), distributional equity (who gains, who loses, and how are vulnerable groups protected?), and political acceptability.',
      'Across developing and developed economies alike, the largest gap in public governance lies not in policy design but in implementation. Ambitious strategies fail when they assume seamless inter-ministerial coordination, ignore procurement lead times, or omit feedback loops that detect bottlenecks early.',
      'Pairing every reform recommendation with a sequenced delivery roadmap—0–12 months foundational steps, 1–3 years scaling, 3–5 years institutionalization—and concrete baseline-to-target indicators transforms an aspirational paper into an actionable governing blueprint.',
    ],
    concepts: [
      {
        term: 'Decision Matrix',
        definition:
          'A structured grid comparing alternative policy options across weighted criteria such as impact, cost, feasibility, and equity.',
      },
      {
        term: 'Theory of Change',
        definition:
          'An explicit causal chain linking inputs and activities to measurable outputs, intermediate outcomes, and long-term public impact.',
      },
      {
        term: 'Implementation Gap',
        definition:
          'The divergence between approved policy goals on paper and actual results delivered to citizens on the ground.',
      },
      {
        term: 'Key Performance Indicator (KPI)',
        definition:
          'A specific, verifiable metric tracked against a baseline and timeline to evaluate execution progress.',
      },
    ],
    caseStudyTitle: 'Rwanda’s Imihigo Performance Contracts & Delivery Discipline',
    caseStudyText:
      'Rwanda adapted a traditional cultural pledge of accountability into Imihigo—annual, quantified performance contracts linking district leaders and ministries to concrete public service targets verified through independent evaluations. The mechanism illustrates how clear KPIs, public scoring, and regular delivery tracking narrow implementation gaps.',
    discussionPrompts: [
      'What unintended incentives can emerge when leaders focus narrowly on a small number of quantitative targets?',
      'Which trade-off between cost, equity, and speed is hardest for policymakers to communicate honestly?',
    ],
    exerciseTitle: 'Policy Options & KPI Matrix',
    exerciseInstructions:
      'Compare two competing policy options for your brief topic across Impact, Cost, Feasibility, and Equity (1–5 scale), and define two SMART KPIs for your recommended option.',
    lectureTopic: 'Options analysis, fiscal realism, and narrowing the implementation gap',
    caseDiscussionTopic: 'Performance contracts and delivery tracking in practice',
    interactiveExerciseTopic: 'Scoring a 2-option policy decision matrix with SMART KPIs',
    assignmentTopic: 'Draft the Proposed Intervention section outline for your Leadership Brief',
    linkedCapabilities: ['Policy Capability', 'Governance Leadership'],
    quiz: [
      {
        question: 'Why should an executive policy brief compare multiple options rather than presenting only one?',
        options: [
          'To make the paper longer',
          'To demonstrate analytical objectivity and clarify trade-offs for decision-makers',
          'To avoid making a recommendation',
          'To conceal fiscal costs',
        ],
        correctIndex: 1,
        explanation:
          'Presenting options alongside explicit criteria equips leaders to defend why the recommended path outperforms alternatives.',
      },
      {
        question: 'What does a Theory of Change clarify?',
        options: [
          'The causal link between policy activities, outputs, outcomes, and long-term impact',
          'Only the communications budget',
          'Diplomatic seating precedence',
          'Historical election margins',
        ],
        correctIndex: 0,
        explanation:
          'A Theory of Change tests whether proposed actions can logically produce the desired real-world outcome.',
      },
    ],
  },
  {
    sessionNumber: 12,
    readTime: '13 min read',
    summary:
      'Covers stakeholder mapping, coalition building, policy communications, and Phase IV’s short policy proposal exercise.',
    objectives: [
      'Construct an Influence-Interest stakeholder matrix to prioritize outreach and anticipate resistance.',
      'Design an evidence-based advocacy strategy aligning policy memos, media outreach, and coalition partners.',
      'Deliver a concise policy proposal targeting a concrete African development challenge.',
    ],
    briefingParagraphs: [
      'Sound analysis alone never changes law. Policies move from draft to adoption because disciplined advocates translate technical evidence into persuasive narratives, align unexpected coalitions, and engage decision-makers at the exact stage when inputs shape legislative or budgetary choices.',
      'Systematic stakeholder mapping plots every relevant actor along two axes: power/influence over the decision and level of interest in the outcome. High-influence supporters should be equipped with concise briefing notes; high-influence skeptics require targeted risk-mitigation dialogue; affected communities with high interest but lower formal power must be meaningfully consulted and amplified so reforms maintain legitimacy.',
      'Effective policy advocacy speaks the language of each audience without distorting the underlying evidence. Finance ministries respond to fiscal return and revenue stability; sector ministries care about operational workload and delivery mandates; parliamentary committees look for constituent impact and legal coherence; journalists need clarity and human stories.',
      'Phase IV concludes with fellows producing a sharp, actionable policy proposal addressing one African development challenge—forming the direct backbone of the “My Vision for Africa” Leadership Brief.',
    ],
    concepts: [
      {
        term: 'Stakeholder Matrix',
        definition:
          'A 2×2 strategic grid mapping actors by institutional influence and issue interest to tailor engagement priorities.',
      },
      {
        term: 'Policy Champion',
        definition:
          'A credible insider with institutional authority willing to sponsor, defend, and advance a reform proposal through formal channels.',
      },
      {
        term: 'Coalition Building',
        definition:
          'Aligning diverse groups—private, civic, academic, and public—around shared objectives to multiply political credibility.',
      },
      {
        term: 'Framing',
        definition:
          'Presenting accurate evidence through values and priorities that resonate with a specific decision-maker or public audience.',
      },
    ],
    caseStudyTitle: 'Civil Society & Private-Sector Coalitions Behind Mobile-Money Regulation',
    caseStudyText:
      'Enabling regulatory sandboxes for mobile money across East and West Africa succeeded when central banks, telecom operators, financial-inclusion researchers, and consumer groups moved beyond adversarial lobbying toward shared evidence—demonstrating how prudent risk-based oversight could expand banking access while safeguarding stability.',
    discussionPrompts: [
      'How do you engage an influential stakeholder who actively benefits from the status quo?',
      'What separates constructive policy advocacy from partisan campaigning?',
    ],
    exerciseTitle: 'Practical Exercise: Short Policy Proposal',
    exerciseInstructions:
      'Develop a structured 1-page policy proposal addressing one African development challenge: (1) Problem & Evidence, (2) Recommended Intervention, (3) Influence-Interest Stakeholder Map, and (4) First-90-Day Advocacy Plan.',
    lectureTopic: 'Stakeholder mapping, coalition strategy, and policy framing',
    caseDiscussionTopic: 'Building multi-sector trust for regulatory innovation',
    interactiveExerciseTopic: 'Short policy proposal pitch & peer critique',
    assignmentTopic: 'Submit your 1-page policy proposal integrating evidence and advocacy strategy',
    linkedCapabilities: ['Policy Capability', 'Communication & Influence'],
    quiz: [
      {
        question: 'Which actors require active, tailored engagement to keep reforms viable in a Stakeholder Matrix?',
        options: [
          'Only actors with low interest and low influence',
          'High-influence decision-makers alongside affected high-interest communities',
          'Exclusively international consultants',
          'Only supporters who already agree fully',
        ],
        correctIndex: 1,
        explanation:
          'Ignoring high-influence actors risks veto; ignoring high-interest communities erodes legitimacy and implementation.',
      },
      {
        question: 'What defines effective policy framing?',
        options: [
          'Exaggerating statistics for headlines',
          'Communicating verified evidence in terms relevant to the audience’s mandate and priorities',
          'Using dense technical jargon across all audiences',
          'Avoiding any mention of trade-offs',
        ],
        correctIndex: 1,
        explanation:
          'Tailored framing increases comprehension and relevance without compromising factual accuracy.',
      },
    ],
  },

  // ================= MODULE 5: Governance & Public Service =================
  {
    sessionNumber: 13,
    readTime: '12 min read',
    summary:
      'Examines the foundational pillars of good governance—rule of law, transparency, participation, equity, and responsiveness—in African public life.',
    objectives: [
      'Define the core internationally and regionally recognized principles of good governance.',
      'Explain the linkages between governance quality, investor confidence, and citizen trust.',
      'Apply diagnostic frameworks such as the Ibrahim Index of African Governance (IIAG) to evaluate reform trends.',
    ],
    briefingParagraphs: [
      'If government is the machinery of state authority, governance is the quality of how that machinery operates. Good governance ensures that public decisions are made lawfully, transparently, inclusively, efficiently, and responsively—serving citizens equitably rather than favoring well-connected insiders.',
      'Across Africa, scholars and practitioners track governance through concrete dimensions codified in instruments such as the African Charter on Democracy, Elections and Governance and measured by the Ibrahim Index of African Governance (IIAG): security and rule of law; participation, rights, and inclusion; foundations for economic opportunity; and human development.',
      'Rule of law underpins every other pillar. When contracts are enforced predictably, property rights are secure, and no officeholder stands above statute, both domestic entrepreneurs and long-term investors commit capital, lowering borrowing costs and creating stable employment.',
      'Crucially, governance is strengthened from both sides: capable public officials who uphold professional standards inside ministries, and vigilant citizens, independent media, and professional associations demanding measurable performance from outside.',
    ],
    concepts: [
      {
        term: 'Rule of Law',
        definition:
          'The principle that all persons, institutions, and state leaders are accountable to publicly promulgated, equally enforced, independently adjudicated laws.',
      },
      {
        term: 'Transparency',
        definition:
          'Timely, accessible publication of budgets, procurement contracts, laws, and performance data enabling independent scrutiny.',
      },
      {
        term: 'Responsiveness',
        definition:
          'The capacity of public institutions to identify and serve evolving citizen needs within fair and predictable timeframes.',
      },
      {
        term: 'Ibrahim Index of African Governance (IIAG)',
        definition:
          'A comprehensive annual continental dataset evaluating governance performance across four categories and 54 African countries.',
      },
    ],
    caseStudyTitle: 'Botswana’s Resource Governance & Transparent Fiscal Stewardship',
    caseStudyText:
      'Rather than succumbing to the resource curse, Botswana channeled mineral revenues through transparent fiscal rules, long-term national development plans, and the sovereign Pula Fund—funding universal education, infrastructure, and macroeconomic buffers across commodity cycles.',
    discussionPrompts: [
      'Why does strong governance lower the cost of capital for both governments and small businesses?',
      'Which single governance principle—rule of law, transparency, participation, or responsiveness—is most urgent to strengthen in your sector?',
    ],
    exerciseTitle: 'Governance Diagnostic Scorecard',
    exerciseInstructions:
      'Score one public institution familiar to you (1–5) on Rule of Law, Transparency, Participation, and Responsiveness, providing one concrete evidence point per score.',
    lectureTopic: 'Core principles of good governance and continental indices',
    caseDiscussionTopic: 'Resource stewardship and fiscal rules in Botswana',
    interactiveExerciseTopic: 'Institutional governance scorecard & reform priority ranking',
    assignmentTopic: 'Write a 150-word assessment identifying one leverage point to raise transparency',
    linkedCapabilities: ['Governance Leadership'],
    quiz: [
      {
        question: 'Which principle requires that public officials and private citizens alike be bound by equally enforced laws?',
        options: ['Rule of law', 'Fiscal austerity', 'Discretionary patronage', 'Executive immunity'],
        correctIndex: 0,
        explanation:
          'Equality before the law is the bedrock of predictable governance, rights protection, and investor trust.',
      },
      {
        question: 'How did Botswana mitigate the classic "resource curse"?',
        options: [
          'By spending all mineral windfalls within one budget year',
          'Through transparent fiscal rules, long-term planning, and sovereign savings such as the Pula Fund',
          'By halting all public infrastructure investment',
          'By concealing revenue data from parliament',
        ],
        correctIndex: 1,
        explanation:
          'Counter-cyclical savings and disciplined budgeting transformed mineral wealth into lasting human and physical capital.',
      },
    ],
  },
  {
    sessionNumber: 14,
    readTime: '13 min read',
    summary:
      'Explores public integrity, ethical leadership dilemmas, procurement accountability, and safeguarding independent oversight institutions.',
    objectives: [
      'Diagnose how conflicts of interest, discretionary opacity, and weak oversight create corruption risks.',
      'Evaluate the roles of Auditors-General, anti-corruption agencies, open procurement portals, and whistleblowers.',
      'Apply an ethical decision framework to real-world leadership dilemmas in public office.',
    ],
    briefingParagraphs: [
      'Corruption is rarely a purely individual moral failing; it flourishes when institutional systems combine broad monopoly power, wide unchecked discretion, and weak accountability. Sustainable integrity reform therefore reduces arbitrary discretion, opens procurement and asset declarations to public daylight, and enforces consequences swiftly and impartially.',
      'Supreme Audit Institutions (Auditors-General), parliamentary public accounts committees, anti-corruption commissions, and independent courts serve as vital guardrails of public funds. Yet their effectiveness hinges on statutory tenure protection, adequate forensic budgets, and political willingness to act upon audit findings rather than shelving reports.',
      'Open contracting—publishing full public tender specifications, winning bids, beneficial ownership disclosures, and contract milestones in machine-readable formats—has emerged as one of the highest-return governance tools globally, increasing competition while reducing inflated unit costs.',
      'For individual leaders, integrity under pressure is forged before the crisis arrives. Clear conflict-of-interest disclosures, documented decision trails, refusal of off-book favors, and ethical peer networks give public servants the courage to stand firm when institutional norms are tested.',
    ],
    concepts: [
      {
        term: 'Open Contracting',
        definition:
          'Disclosing complete public procurement data—from planning and tender awards to implementation—in accessible open formats.',
      },
      {
        term: 'Beneficial Ownership',
        definition:
          'Identification of the real natural persons who ultimately own or control a bidding company, preventing shell-company disguise.',
      },
      {
        term: 'Conflict of Interest',
        definition:
          'A situation in which personal, financial, or familial interests risk compromising—or appear to compromise—impartial official duty.',
      },
      {
        term: 'Whistleblower Protection',
        definition:
          'Legal safeguards shielding employees and citizens who report fraud, misconduct, or threats to public interest from retaliation.',
      },
    ],
    caseStudyTitle: 'Public Procurement Transparency & Municipal Audit Reform',
    caseStudyText:
      'Cities and national treasuries that shifted manual paper tenders to mandatory e-procurement portals with beneficial-ownership screening saw expanded SME participation, sharper price competition, and faster detection of irregular sole-source awards—especially when coupled with active civic monitoring.',
    discussionPrompts: [
      'Why do anti-corruption agencies fail when they enjoy strong publicity powers but weak prosecutorial independence?',
      'How would you handle a senior superior verbally instructing you to bypass a standard procurement rule for "urgency"?',
    ],
    exerciseTitle: 'Ethical Dilemma Clinic',
    exerciseInstructions:
      'Evaluate a realistic public-procurement pressure scenario using three tests: (1) Legal Compliance, (2) Public Sunlight ("would this withstand front-page scrutiny?"), and (3) Precedent ("what if every official acted this way?").',
    lectureTopic: 'Public ethics, anti-corruption systems, and oversight institutions',
    caseDiscussionTopic: 'Open contracting, e-procurement, and beneficial ownership',
    interactiveExerciseTopic: 'Ethical dilemma decision clinic & integrity safeguard design',
    assignmentTopic: 'List three concrete conflict-of-interest controls for a public agency or NGO',
    linkedCapabilities: ['Governance Leadership'],
    quiz: [
      {
        question: 'Which institutional combination most reliably drives systemic corruption risk?',
        options: [
          'Open bidding combined with independent audits',
          'Monopoly authority, wide unchecked discretion, and weak accountability',
          'Fixed transparent budgets and digital payment trails',
          'Strong whistleblower protection laws',
        ],
        correctIndex: 1,
        explanation:
          'Systemic reform shrinks arbitrary discretion and expands transparent oversight across decision points.',
      },
      {
        question: 'Why is beneficial ownership disclosure vital in public contracting?',
        options: [
          'It slows down tender submissions',
          'It reveals the actual individuals controlling bidding firms to expose hidden conflicts of interest',
          'It excludes domestic companies from bidding',
          'It replaces technical quality reviews',
        ],
        correctIndex: 1,
        explanation:
          'Exposing real owners prevents shell companies from masking self-dealing or sanctioned actors.',
      },
    ],
  },
  {
    sessionNumber: 15,
    readTime: '13 min read',
    summary:
      'Connects ethical leadership to tangible service delivery—water, health, transit, education, and local development—culminating in Phase V’s governance case study.',
    objectives: [
      'Diagnose last-mile bottlenecks across essential public services and administrative workflows.',
      'Explain how digital public infrastructure (DPI) boosts speed, equity, and citizen feedback.',
      'Complete a structured governance case-study analysis linking leadership choices to development outcomes.',
    ],
    briefingParagraphs: [
      'Citizens judge governments less by eloquent white papers than by everyday encounters with public services: whether clinics stock essential medicines, whether water flows reliably, whether civil registries issue documents accurately, whether schools equip students for work, and whether local roads stay maintained.',
      'Public administration failures frequently stem from fragmented silos, misaligned staffing incentives, poor maintenance budgeting, and weak citizen-feedback loops rather than absence of statutory policy. Professionalizing the civil service—merit-based hiring, continuous training, protected technical tenure, and clear service charters—builds institutional memory that survives electoral turnover.',
      'Digital public infrastructure (DPI)—interoperable identity systems, instant payment rails, and consent-based data exchanges—allows governments to cut transaction queues, automate low-risk permits, reduce petty bribery at counters, and monitor real-time service reliability across remote districts. Technology amplifies sound management; it never substitutes for it.',
      'In Phase V’s practical exercise, fellows dissect a real governance case study to connect institutional design, ethical accountability, and operational execution into a coherent leadership turnaround plan.',
    ],
    concepts: [
      {
        term: 'Last-Mile Delivery',
        definition:
          'The final operational link connecting national policies, budgets, and supplies directly to citizens in local communities.',
      },
      {
        term: 'Digital Public Infrastructure (DPI)',
        definition:
          'Foundational, interoperable digital systems—such as digital ID, fast payments, and data exchange—supporting equitable public and private services.',
      },
      {
        term: 'Service Charter',
        definition:
          'A published institutional commitment defining turnaround standards, fees, citizen rights, and escalation channels for public services.',
      },
      {
        term: 'Institutional Memory',
        definition:
          'Continuity of technical expertise, records, and operational standards retained across leadership transitions inside a professional civil service.',
      },
    ],
    caseStudyTitle: 'Public Service Turnaround: Digitizing Citizen Registries & Licensing',
    caseStudyText:
      'One-stop citizen service centers uniting multiple ministries under unified digital counters and strict SMS-tracked service charters cut business-registration and passport turnaround times from months to days—dramatically curbing informal facilitation payments and boosting public satisfaction.',
    discussionPrompts: [
      'What happens when governments digitize a broken manual workflow without simplifying the underlying regulation first?',
      'How do service charters empower ordinary citizens who lack political connections?',
    ],
    exerciseTitle: 'Practical Exercise: Governance Case-Study Analysis',
    exerciseInstructions:
      'Analyze a real public service delivery bottleneck (healthcare supply chain, municipal water, licensing, or transit). Identify (1) Root Governance Failure, (2) Accountability Gap, (3) 90-Day Administrative Fix, and (4) Structural Reform.',
    lectureTopic: 'Meritocratic administration, last-mile delivery, and DPI',
    caseDiscussionTopic: 'One-stop citizen service centers and turnaround governance',
    interactiveExerciseTopic: 'Governance case-study analysis & turnaround blueprint',
    assignmentTopic: 'Submit your 1-page governance case-study turnaround summary',
    linkedCapabilities: ['Governance Leadership', 'Policy Capability'],
    quiz: [
      {
        question: 'Why must governments simplify manual regulations before digitizing public services?',
        options: [
          'Paper archives are permanently cheaper than digital systems',
          'Digitizing unnecessary steps merely automates friction instead of improving citizen experience',
          'Regulations cannot exist in digital format',
          'Citizens prefer visiting multiple offices in person',
        ],
        correctIndex: 1,
        explanation:
          'Process redesign eliminates redundant approvals so digital infrastructure delivers real speed and transparency.',
      },
      {
        question: 'What primary benefit does a professional, merit-based civil service provide across elections?',
        options: [
          'Eliminating political leadership entirely',
          'Preserving institutional memory, technical continuity, and impartial service delivery',
          'Halting policy innovation',
          'Replacing parliamentary oversight',
        ],
        correctIndex: 1,
        explanation:
          'Meritocratic continuity ensures essential public services run reliably even as elected administrations rotate.',
      },
    ],
  },

  // ================= MODULE 6: Spokesperson Training & Public Speaking =================
  {
    sessionNumber: 16,
    readTime: '12 min read',
    summary:
      'Builds executive presence, disciplined message architecture, storytelling craft, and commanding delivery for policy and public leaders.',
    objectives: [
      'Structure persuasive executive remarks using the Message House framework (Core Message + 3 Proof Pillars).',
      'Balance analytical evidence with compelling human narrative for maximum retention.',
      'Apply vocal pacing, deliberate pauses, posture, and audience awareness to build leadership presence.',
    ],
    briefingParagraphs: [
      'Brilliant policy insights routinely disappear because their authors fail to communicate them clearly under real-world time constraints. Whether briefing a minister in a lift, addressing a continental summit, or speaking to anxious community members, leaders must distill complexity into disciplined, memorable clarity without oversimplifying truth.',
      'Professional spokespersons rely on the Message House: a single overarching thesis (the roof) supported by three distinct, evidence-backed pillars (the walls) and anchored in shared values and institutional purpose (the foundation). Every remark, statistic, and personal example reinforces that architecture instead of scattering attention across ten competing points.',
      'Executive presence is not theatrical volume or memorized stiffness; it is the visible alignment of conviction, preparation, vocal control, and calm composure. Deliberate two-second pauses before key claims, crisp opening sentences, downward tonal authority at the ends of declarative statements, and genuine eye contact command attention far more powerfully than rapid-fire slides.',
      'In this session, fellows construct the core Message House for their “My Vision for Africa” Leadership Brief—preparing directly for simulated media Q&A and the final Fellowship Showcase.',
    ],
    concepts: [
      {
        term: 'Message House',
        definition:
          'A structured communications blueprint linking one core headline thesis to three evidence-backed supporting pillars.',
      },
      {
        term: 'BLUF (Bottom Line Up Front)',
        definition:
          'An executive communication discipline placing the key conclusion or request in the first 30 seconds before presenting supporting analysis.',
      },
      {
        term: 'Executive Presence',
        definition:
          'The combination of gravitas, clarity, composure, and authenticity that inspires confidence in high-stakes rooms.',
      },
      {
        term: 'Evidence-Story Pairing',
        definition:
          'Combining hard statistical credibility with one concrete human illustration so arguments persuade both intellect and conviction.',
      },
    ],
    caseStudyTitle: 'Structuring a 3-Minute Policy Pitch for a Ministerial Briefing',
    caseStudyText:
      'In a real ministry cabinet slot, presenters rarely enjoy uninterrupted 20-minute monologues. Briefings that open with BLUF ("This reform cuts youth registration delays by 60% within one fiscal year"), present three crisp pillars, and name the exact decision requested earn immediate traction over exhaustive chronological recitals.',
    discussionPrompts: [
      'Why do well-informed specialists often lose executive audiences within the first 90 seconds?',
      'Which single vocal or structural habit most strengthens your own public speaking today?',
    ],
    exerciseTitle: 'Message House Blueprint',
    exerciseInstructions:
      'Build a complete Message House for your “My Vision for Africa” Leadership Brief: 1 headline thesis (max 15 words), 3 supporting pillars (Evidence, Intervention, Advocacy), and 1 concise closing call to action.',
    lectureTopic: 'Message House architecture, BLUF discipline, and executive presence',
    caseDiscussionTopic: 'Translating dense policy papers into 3-minute ministerial pitches',
    interactiveExerciseTopic: 'Drafting and delivering a 60-second opening hook',
    assignmentTopic: 'Complete your written Message House and practice aloud with timed pauses',
    linkedCapabilities: ['Communication & Influence'],
    quiz: [
      {
        question: 'What does the BLUF principle instruct speakers to do?',
        options: [
          'Save the core conclusion until the final slide',
          'State the core conclusion or decision request in the opening seconds before detailing evidence',
          'Read footnotes verbatim during a pitch',
          'Open with three minutes of unrelated anecdotes',
        ],
        correctIndex: 1,
        explanation:
          'Busy decision-makers process arguments far better when they immediately understand the headline takeaway.',
      },
      {
        question: 'Why does the Message House limit supporting points to three pillars?',
        options: [
          'More than three points reduce audience recall and dilute strategic focus',
          'It is illegal to present four facts in parliament',
          'Three pillars eliminate the need for evidence',
          'Journalists refuse to record more than one sentence',
        ],
        correctIndex: 0,
        explanation:
          'Focused structure ensures audiences remember your core thesis long after the room empties.',
      },
    ],
  },
  {
    sessionNumber: 17,
    readTime: '13 min read',
    summary:
      'Equips fellows for live broadcast interviews, press briefings, hostile questioning, crisis communication, and rapid bridging techniques.',
    objectives: [
      'Apply the ABC / Bridging technique (Acknowledge, Bridge, Communicate) to redirect tough or off-topic questions.',
      'Execute disciplined crisis communication balancing speed, empathy, factual transparency, and clear next steps.',
      'Avoid common spokesperson traps including speculation, defensive jargon, and repeating false premises.',
    ],
    briefingParagraphs: [
      'When public attention spikes during an institutional crisis or contested policy rollout, silence is never neutral—it creates an information vacuum quickly filled by rumor, speculation, and partisan framing. Disciplined crisis communication rests on three commitments: respond rapidly with verified facts, demonstrate genuine empathy for affected citizens, and outline concrete operational actions underway.',
      'In live interviews and press briefings, spokespersons must maintain calm discipline under provocative or compound questions. The bridging method—Acknowledge the question briefly, Bridge smoothly with a neutral transition, and Communicate your verified core pillar—keeps answers respectful, honest, and anchored on substance rather than reactive defensiveness.',
      'Crucial spokesperson traps include speculating on unverified causes, dismissing legitimate citizen concerns with bureaucratic acronyms, repeating an interviewer’s loaded negative premise verbatim (which reinforces it in memory), and making rigid timelines that operational teams cannot keep.',
      'Equally important is knowing what you cannot yet confirm. Saying clearly, "We are verifying those exact figures and will publish the confirmed update by 17:00 today," protects long-term institutional credibility far more effectively than improvisation.',
    ],
    concepts: [
      {
        term: 'Bridging (ABC Technique)',
        definition:
          'Acknowledge the interviewer’s point, Bridge cleanly using a transition phrase, and Communicate a verified core message pillar.',
      },
      {
        term: 'Information Vacuum',
        definition:
          'The gap created when institutions stay silent during a crisis, inviting rumor, misinformation, and loss of public trust.',
      },
      {
        term: 'Blocking & Flagging',
        definition:
          'Addressing sensitive boundaries calmly while signaling the single most critical fact audiences should remember.',
      },
      {
        term: 'Negative Premise Trap',
        definition:
          'Inadvertently echoing a hostile accusation verbatim while denying it, reinforcing the accusation in listeners’ recall.',
      },
    ],
    caseStudyTitle: 'Public Health & Infrastructure Crisis Press Briefings',
    caseStudyText:
      'Reviewing major African public-health and utility-disruption press conferences shows a consistent pattern: briefings that open with plain-language facts, state affected regions clearly, distinguish known evidence from active investigations, and announce exact next briefing times calm public anxiety far more effectively than defensive or overly technical statements.',
    discussionPrompts: [
      'Why does admitting what is still under investigation increase—rather than undermine—a spokesperson’s credibility?',
      'How should a leader address a journalist who interrupts twice during a high-pressure live broadcast?',
    ],
    exerciseTitle: 'Crisis Briefing & Media Hot-Seat',
    exerciseInstructions:
      'Draft a 90-second opening holding statement for a sudden municipal service disruption or policy leak, then practice answering two challenging follow-up questions using Acknowledge-Bridge-Communicate.',
    lectureTopic: 'Press briefings, crisis discipline, and bridging techniques',
    caseDiscussionTopic: 'Maintaining credibility during public-health and infrastructure shocks',
    interactiveExerciseTopic: 'Live hot-seat interview drill with peer press corps',
    assignmentTopic: 'Prepare 3 likely tough Q&A prompts and bridged responses for your final showcase',
    linkedCapabilities: ['Communication & Influence', 'Governance Leadership'],
    quiz: [
      {
        question: 'What is the safest, most credible response when asked about an unverified crisis detail?',
        options: [
          'Estimate a number confidently to avoid sounding uncertain',
          'State clearly what is verified, what is under review, and when the next confirmed update will follow',
          'Blame the question as hostile and end the briefing',
          'Repeat rumors circulating on social media',
        ],
        correctIndex: 1,
        explanation:
          'Transparency about verification timelines preserves trust far better than premature speculation.',
      },
      {
        question: 'What are the three steps of the Bridging technique?',
        options: [
          'Argue, Block, Conclude',
          'Acknowledge, Bridge, Communicate',
          'Ignore, Deflect, Adjourn',
          'Speculate, Apologize, Repeat',
        ],
        correctIndex: 1,
        explanation:
          'Briefly acknowledging the question respects the audience while bridging back keeps answers disciplined and factual.',
      },
    ],
  },
  {
    sessionNumber: 18,
    readTime: '10 min read',
    summary:
      'The culminating Fellowship Showcase: presenting the “My Vision for Africa” Leadership Brief followed by a live simulated media Q&A.',
    objectives: [
      'Deliver an executive, evidence-backed presentation of the “My Vision for Africa” Leadership Brief.',
      'Defend policy trade-offs, implementation feasibility, and advocacy strategy under live simulated media Q&A.',
      'Demonstrate integrated mastery across all six Golden Minds Africa fellowship capabilities.',
    ],
    briefingParagraphs: [
      'Session 18 brings together two months of rigorous inquiry across political science, African diplomacy, geopolitics, public policy, governance ethics, and strategic communication. Each fellow steps into the role of senior policy leader and institutional spokesperson presenting an original, actionable proposal for Africa’s future.',
      'Every presentation centers on the final fellowship deliverable—“My Vision for Africa”—a concise Leadership Brief addressing one major African challenge supported by three required pillars: verifiable Evidence, a feasible Proposed Intervention, and a realistic Advocacy Strategy.',
      'Following the brief presentation, fellows face a simulated media and stakeholder Q&A panel testing analytical rigor under pressure: challenging fiscal assumptions, probing unintended consequences, questioning coalition durability, and assessing composure under skeptical questioning.',
      'Completion of this practicum marks transition from fellow into an informed, capable, and globally conscious cohort of African leaders ready to contribute constructively inside national ministries, regional institutions, civil society, academia, and enterprise.',
    ],
    concepts: [
      {
        term: 'Capstone Practicum',
        definition:
          'A live applied assessment integrating conceptual depth, analytical rigor, and poised real-time defense before peers and panelists.',
      },
      {
        term: 'Evidence-Intervention-Advocacy Alignment',
        definition:
          'Ensuring the proposed solution directly matches diagnosed causes and the advocacy strategy realistically engages actual decision-makers.',
      },
      {
        term: 'Simulated Media Q&A',
        definition:
          'Structured press-style cross-examination testing accuracy, bridging composure, and command of trade-offs.',
      },
    ],
    caseStudyTitle: 'Showcase Format & Evaluation Standard',
    caseStudyText:
      'Each fellow delivers a disciplined 3–5 minute executive briefing opening with BLUF, stating the evidence base, sequencing the intervention, and closing with an advocacy call to action—immediately followed by 3–5 minutes of live Q&A evaluated against the six fellowship capabilities.',
    discussionPrompts: [
      'Which insight from Modules 1–5 most fundamentally reshaped how you approached your final brief?',
      'What concrete step will you take within 30 days of graduation to advance your proposal beyond the fellowship?',
    ],
    exerciseTitle: 'Final Practicum: Public Speaking & Fellowship Showcase',
    exerciseInstructions:
      'Present your “My Vision for Africa” Leadership Brief (Evidence, Proposed Intervention, Advocacy Strategy) live on Google Meet, then respond calmly and accurately to the simulated media Q&A panel.',
    lectureTopic: 'Fellowship Showcase opening & final briefing standards',
    caseDiscussionTopic: 'Peer synthesis across the six demonstration capabilities',
    interactiveExerciseTopic: 'Live Leadership Brief presentations & simulated media Q&A',
    assignmentTopic: 'Submit final polished PDF copy of “My Vision for Africa” Leadership Brief',
    linkedCapabilities: [
      'Political Literacy',
      'Diplomatic Capacity',
      'Geopolitical Awareness',
      'Policy Capability',
      'Governance Leadership',
      'Communication & Influence',
    ],
    quiz: [
      {
        question: 'Which three mandatory pillars support the “My Vision for Africa” Leadership Brief?',
        options: [
          'Opinion, Slogan, Fundraising',
          'Evidence, Proposed Intervention, Advocacy Strategy',
          'History, Media Clip, Biography',
          'Survey, Press Release, Election Manifesto',
        ],
        correctIndex: 1,
        explanation:
          'Page 8 of the Fellowship Programme specifies Evidence, Proposed Intervention, and Advocacy Strategy as the three supporting pillars.',
      },
      {
        question: 'What follows the leadership/public-policy presentation in the final practicum?',
        options: [
          'A silent written spelling test',
          'A simulated media Q&A testing clarity, evidence, and composure',
          'No questions or feedback',
          'A repeat of Session 1 lecture slides',
        ],
        correctIndex: 1,
        explanation:
          'Phase VI concludes with a short presentation followed immediately by a simulated media Q&A.',
      },
    ],
  },
];

const SESSION_VIDEOS: Record<number, SessionVideo> = {
  // Module 1: Fundamentals of Political Science (3 curated lectures)
  1: {
    youtubeId: '69VF7mT4nRU',
    title: 'Max Weber & Modernity: Crash Course Sociology #9',
    channel: 'CrashCourse',
    url: 'https://www.youtube.com/watch?v=69VF7mT4nRU',
  },
  2: {
    youtubeId: 'NlSDjqE5mtk',
    title: 'Max Weber: Authority and Power',
    channel: 'Der Sonntagssoziologe',
    url: 'https://www.youtube.com/watch?v=NlSDjqE5mtk',
  },
  3: {
    youtubeId: 'vMeymys-yO4',
    title: 'Democracy and Legitimacy Explained | Political Science #4',
    channel: 'All About IR, Politics and Other Social Sciences',
    url: 'https://www.youtube.com/watch?v=vMeymys-yO4',
  },
  // Module 2: African Diplomacy (3 curated lectures)
  4: {
    youtubeId: 'JyYSh6aDmBc',
    title: "Amb. Mulamula reflects on Africa's path to peace and the continent's future",
    channel: 'African Union',
    url: 'https://www.youtube.com/watch?v=JyYSh6aDmBc',
  },
  5: {
    youtubeId: 'XUTDaHmOJko',
    title: 'African Union/UN: Foundation of multilateralism - Security Council Briefing',
    channel: 'United Nations',
    url: 'https://www.youtube.com/watch?v=XUTDaHmOJko',
  },
  6: {
    youtubeId: '4aWQg3sLV70',
    title: 'Prof. Anthoni Van Nieuwkerk - Africa, Diplomacy & the New Global Order',
    channel: 'African Renaissance Podcast',
    url: 'https://www.youtube.com/watch?v=4aWQg3sLV70',
  },
  // Module 3: Geopolitics & Africa's Global Repositioning (3 curated lectures)
  7: {
    youtubeId: '9JKgvPe4Xdg',
    title: 'Can Africa maximize its global influence?',
    channel: 'Chatham House',
    url: 'https://www.youtube.com/watch?v=9JKgvPe4Xdg',
  },
  8: {
    youtubeId: 'WLU1VBsYRTk',
    title: "Africa's Future in a Changing Global Order: Africa's Economic Diplomacy",
    channel: 'Chatham House',
    url: 'https://www.youtube.com/watch?v=WLU1VBsYRTk',
  },
  9: {
    youtubeId: 'QL-utsUZbTU',
    title: "Africa's Agency in a Changing Global Order: Turning Economic Potential to Strategic Influence",
    channel: 'Observer Research Foundation',
    url: 'https://www.youtube.com/watch?v=QL-utsUZbTU',
  },
  // Module 4: Policy Development & Advocacy (3 curated lectures)
  10: {
    youtubeId: 'H-Daqo1bD2M',
    title: 'Policy Analysis',
    channel: 'Chad McGuire',
    url: 'https://www.youtube.com/watch?v=H-Daqo1bD2M',
  },
  11: {
    youtubeId: 'I3eBes0cCQM',
    title: 'Evidence-based policymaking',
    channel: 'Bennett School of Public Policy',
    url: 'https://www.youtube.com/watch?v=I3eBes0cCQM',
  },
  12: {
    youtubeId: 'L77Y7wynqXY',
    title: 'Lecture: Policy, Politics and Research with Professor Paul Cairney',
    channel: 'UNSW Science',
    url: 'https://www.youtube.com/watch?v=L77Y7wynqXY',
  },
  // Module 5: Governance & Public Service (3 curated lectures)
  13: {
    youtubeId: 'VUmL71BOMYU',
    title: 'Mo Ibrahim: Governance matters for Africa - and for everybody else!',
    channel: 'Blavatnik School of Government',
    url: 'https://www.youtube.com/watch?v=VUmL71BOMYU',
  },
  14: {
    youtubeId: 'dSmrtybtXIE',
    title: 'Mo Ibrahim: Governance Index Shows Africa Stagnant',
    channel: 'VOA Africa',
    url: 'https://www.youtube.com/watch?v=dSmrtybtXIE',
  },
  15: {
    youtubeId: 'TnPdnWPWExw',
    title: 'DISCUSSION: Prof PLO Lumumba on the cost of corruption in Africa',
    channel: 'eNCA',
    url: 'https://www.youtube.com/watch?v=TnPdnWPWExw',
  },
  // Module 6: Spokesperson Training & Public Speaking (3 curated lectures)
  16: {
    youtubeId: 'KIF7oNYGI_Q',
    title: 'How to Get Executive Presence | Melanie Espeland',
    channel: 'TEDx Talks',
    url: 'https://www.youtube.com/watch?v=KIF7oNYGI_Q',
  },
  17: {
    youtubeId: 'ye4_dz6DTrI',
    title: 'How to Lead Through the First 10 Minutes of Any Crisis | Andrew Steadman',
    channel: 'TEDx Talks',
    url: 'https://www.youtube.com/watch?v=ye4_dz6DTrI',
  },
  18: {
    youtubeId: 'JlqnSVNSxiI',
    title: 'How to Be a Great Spokesperson: Media Training & Executive Readiness',
    channel: 'Firebrandcomms',
    url: 'https://www.youtube.com/watch?v=JlqnSVNSxiI',
  },
};

export const FELLOWSHIP_CURRICULUM: SessionCurriculum[] = FELLOWSHIP_EVENTS.map((ev) => {
  const detail = RAW_DETAILS.find((d) => d.sessionNumber === ev.sessionNumber)!;
  return {
    id: ev.id,
    sessionNumber: ev.sessionNumber!,
    moduleId: ev.moduleId!,
    phaseLabel: ev.phaseLabel!,
    moduleTitle: ev.moduleTitle!,
    title: ev.title,
    date: ev.date,
    dayOfWeek: ev.dayOfWeek,
    time: ev.time,
    location: ev.location,
    readTime: detail.readTime,
    isFinalShowcase: ev.type === 'Final Showcase',
    summary: detail.summary,
    objectives: detail.objectives,
    briefingParagraphs: detail.briefingParagraphs,
    concepts: detail.concepts,
    caseStudyTitle: detail.caseStudyTitle,
    caseStudyText: detail.caseStudyText,
    discussionPrompts: detail.discussionPrompts,
    exerciseTitle: detail.exerciseTitle,
    exerciseInstructions: detail.exerciseInstructions,
    agenda: [
      { time: '15:00–15:05', phase: 'Welcome & Orientation', detail: `Session ${ev.sessionNumber} framing & recap of prior takeaway` },
      { time: '15:05–15:25', phase: 'Expert Lecture / Concept', detail: detail.lectureTopic },
      { time: '15:25–15:45', phase: 'Case Study / Discussion', detail: detail.caseDiscussionTopic },
      { time: '15:45–15:55', phase: 'Interactive Exercise', detail: detail.interactiveExerciseTopic },
      { time: '15:55–16:00', phase: 'Key Takeaways & Assignment', detail: detail.assignmentTopic },
    ],
    quiz: detail.quiz,
    linkedCapabilities: detail.linkedCapabilities,
    video: SESSION_VIDEOS[ev.sessionNumber!],
  };
});

export const CURRICULUM_MODULES = FELLOWSHIP_MODULES.map((mod) => ({
  ...mod,
  sessions: FELLOWSHIP_CURRICULUM.filter((s) => s.moduleId === mod.id),
}));

export function getSessionById(sessionId?: string): SessionCurriculum | undefined {
  if (!sessionId) return undefined;
  return FELLOWSHIP_CURRICULUM.find((s) => s.id === sessionId);
}
