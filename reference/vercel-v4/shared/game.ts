// Game rules and content shared by the server and the client.

export const RANKS = [
  { id: 'intern', name: 'Intern', minXp: 0 },
  { id: 'junior', name: 'Junior Associate', minXp: 300 },
  { id: 'associate', name: 'Associate', minXp: 800 },
  { id: 'senior', name: 'Senior Associate', minXp: 1600 },
  { id: 'lead', name: 'Team Lead', minXp: 3000 },
  { id: 'executive', name: 'Executive', minXp: 5000 },
] as const;

export function rankIndexForXp(xp: number): number {
  let idx = 0;
  RANKS.forEach((r, i) => {
    if (xp >= r.minXp) idx = i;
  });
  return idx;
}

export function rankProgress(xp: number) {
  const idx = rankIndexForXp(xp);
  const cur = RANKS[idx];
  const next = RANKS[idx + 1];
  if (!next) return { idx, cur, next: null, pct: 1, into: xp - cur.minXp, span: 0 };
  const span = next.minXp - cur.minXp;
  return { idx, cur, next, pct: (xp - cur.minXp) / span, into: xp - cur.minXp, span };
}

export const ENERGY_MAX = 100;
export const TEAM_MAX = 5;

// Autopilot walks you to your desk and works through the day's remaining tasks,
// online or offline. It never adds tasks, so it can't farm beyond the daily quota.
export const IDLE_AWAY_MS = 5 * 60_000; // no input for this long sets you Away (SoWork's idle mode)

// ---------- work tasks ----------
// A task needs `workSeconds` of seated work at x1 speed and expires `deadlineSeconds`
// after it starts. Progress only accrues while you sit at your desk and aren't on a break.
// Pay is proportional to the share delivered by the deadline.
export const TASK_ENERGY_COST = 15;
export const SIMPLIFIED_SPEED = 2.2; // walking-speed multiplier in Simplified view

export const REPUTATION = {
  start: 100,
  hireMin: 50, // career roles won't hire below this
  fireBelow: 50, // dropping below this while employed ends your role
  onTimeGain: 2,
  missPenalty: 20, // lost for delivering nothing; scaled by the share missed
  reviewGain: 5, // an approved peer-reviewed mission
};

export function reputationDelta(delivered: number) {
  return delivered >= 1 ? REPUTATION.onTimeGain : -Math.round((1 - Math.max(0, delivered)) * REPUTATION.missPenalty);
}

/** Work speed: x1 for a newcomer, up to x1.75 with the job's skills fully upskilled. */
export function workSpeed(skills: Record<string, number>, job: Pick<Job, 'skills'>, energy = 100, juggling = false) {
  const skill = job.skills.reduce((sum, id) => sum + Math.min(3, skills[id] ?? 0) / 3, 0) / Math.max(1, job.skills.length);
  const energyFactor = 0.8 + 0.2 * Math.max(0, Math.min(100, energy)) / 100;
  return Math.round((1 + 0.75 * skill) * energyFactor * (juggling ? 0.8 : 1) * 100) / 100;
}

/** Share of a task delivered by the deadline at a given speed (0-1). */
export function expectedDelivery(job: Pick<Job, 'workSeconds' | 'deadlineSeconds'>, speed: number) {
  return Math.min(1, (job.deadlineSeconds * speed) / job.workSeconds);
}

export interface Company {
  id: string;
  name: string;
  sector: string;
  color: string;
  soft: string;
  blurb: string;
}

export const COMPANIES: Company[] = [
  {
    id: 'paystack',
    name: 'Paystack',
    sector: 'Fintech · Payments',
    color: '#0BA4DB',
    soft: '#E3F5FB',
    blurb: 'Helps businesses in Africa get paid by anyone, anywhere.',
  },
  {
    id: 'flutterwave',
    name: 'Flutterwave',
    sector: 'Fintech · Cross-border',
    color: '#F29200',
    soft: '#FFF1DC',
    blurb: 'Payments infrastructure connecting Africa to the global economy.',
  },
  {
    id: 'moniepoint',
    name: 'Moniepoint',
    sector: 'Banking · Agent network',
    color: '#0357EE',
    soft: '#E3ECFE',
    blurb: 'Business banking and POS for millions of small merchants.',
  },
  {
    id: 'andela',
    name: 'Andela',
    sector: 'Tech talent · Engineering',
    color: '#1F8A70',
    soft: '#E1F3EE',
    blurb: 'Connects African engineers with global product teams.',
  },
];

export type TaskCategory = 'support' | 'payments' | 'sales' | 'engineering' | 'data' | 'people';

export interface Job {
  id: string;
  companyId: string;
  title: string;
  minRank: number;
  pay: number; // coins for a fully delivered task
  xp: number; // xp for a fully delivered task
  tasksPerDay: number;
  workSeconds: number; // seated work needed at x1 speed
  deadlineSeconds: number; // the task expires this long after it starts
  category: TaskCategory;
  skills: string[];
}

export const JOBS: Job[] = [
  { id: 'ps-support', companyId: 'paystack', title: 'Merchant Support Intern', minRank: 0, pay: 30, xp: 40, tasksPerDay: 3, workSeconds: 90, deadlineSeconds: 120, category: 'support', skills: ['communication'] },
  { id: 'ps-ops', companyId: 'paystack', title: 'Payments Operations Analyst', minRank: 2, pay: 80, xp: 90, tasksPerDay: 2, workSeconds: 200, deadlineSeconds: 180, category: 'payments', skills: ['data', 'product'] },
  { id: 'ps-pm', companyId: 'paystack', title: 'Product Manager, Checkout', minRank: 4, pay: 180, xp: 180, tasksPerDay: 2, workSeconds: 300, deadlineSeconds: 240, category: 'payments', skills: ['product', 'leadership'] },

  { id: 'fw-sales', companyId: 'flutterwave', title: 'Sales Development Intern', minRank: 0, pay: 30, xp: 40, tasksPerDay: 3, workSeconds: 90, deadlineSeconds: 120, category: 'sales', skills: ['sales'] },
  { id: 'fw-am', companyId: 'flutterwave', title: 'Account Manager, SMEs', minRank: 1, pay: 55, xp: 65, tasksPerDay: 2, workSeconds: 150, deadlineSeconds: 180, category: 'sales', skills: ['sales', 'communication'] },
  { id: 'fw-risk', companyId: 'flutterwave', title: 'Risk & Compliance Associate', minRank: 3, pay: 120, xp: 130, tasksPerDay: 2, workSeconds: 240, deadlineSeconds: 210, category: 'payments', skills: ['data'] },

  { id: 'mp-agent', companyId: 'moniepoint', title: 'POS Agent Onboarding Intern', minRank: 0, pay: 30, xp: 40, tasksPerDay: 3, workSeconds: 90, deadlineSeconds: 120, category: 'support', skills: ['communication'] },
  { id: 'mp-data', companyId: 'moniepoint', title: 'Junior Data Analyst', minRank: 1, pay: 60, xp: 70, tasksPerDay: 2, workSeconds: 160, deadlineSeconds: 180, category: 'data', skills: ['data'] },
  { id: 'mp-lead', companyId: 'moniepoint', title: 'Regional Operations Lead', minRank: 4, pay: 170, xp: 170, tasksPerDay: 2, workSeconds: 300, deadlineSeconds: 240, category: 'people', skills: ['leadership'] },

  { id: 'an-eng', companyId: 'andela', title: 'Engineering Apprentice', minRank: 0, pay: 35, xp: 45, tasksPerDay: 3, workSeconds: 100, deadlineSeconds: 120, category: 'engineering', skills: ['coding'] },
  { id: 'an-design', companyId: 'andela', title: 'Graphic Designer', minRank: 0, pay: 50, xp: 55, tasksPerDay: 2, workSeconds: 300, deadlineSeconds: 180, category: 'engineering', skills: ['product'] },
  { id: 'an-web', companyId: 'andela', title: 'Web Designer', minRank: 1, pay: 75, xp: 85, tasksPerDay: 2, workSeconds: 240, deadlineSeconds: 180, category: 'engineering', skills: ['coding', 'product'] },
  { id: 'an-recruit', companyId: 'andela', title: 'Talent Partner', minRank: 2, pay: 85, xp: 90, tasksPerDay: 2, workSeconds: 180, deadlineSeconds: 180, category: 'people', skills: ['communication', 'leadership'] },
  { id: 'an-senior', companyId: 'andela', title: 'Senior Software Engineer', minRank: 3, pay: 140, xp: 150, tasksPerDay: 2, workSeconds: 270, deadlineSeconds: 240, category: 'engineering', skills: ['coding', 'product'] },
];

export interface Question {
  q: string;
  options: string[];
  answer: number;
}

export const TASKS: Record<TaskCategory, Question[]> = {
  support: [
    { q: 'A trader in Balogun says a customer paid but the money has not arrived. What do you do first?', options: ['Tell them to wait 48 hours', 'Ask for the transaction reference and check its status', 'Refund the customer immediately', 'Escalate straight to engineering'], answer: 1 },
    { q: 'An angry merchant types in all caps. The best opening reply is:', options: ['"Please calm down."', '"That is not our fault."', '"I am sorry this happened. Let me sort it out with you now."', 'Ignore it until they calm down'], answer: 2 },
    { q: 'You cannot fix an issue on the call. You should:', options: ['Promise it is fixed', 'Give a clear next step and when they will hear back', 'Transfer them without context', 'End the call'], answer: 1 },
    { q: 'A merchant asks for a customer\'s card number to "confirm" a payment. You:', options: ['Share the last 4 digits only, explaining you cannot share full card data', 'Share the full number', 'Ask the customer to call the merchant', 'Read it out quickly'], answer: 0 },
    { q: 'Which ticket should you handle first?', options: ['A feature request from yesterday', 'A failed payout affecting 200 merchants', 'A typo on the help page', 'A question about pricing'], answer: 1 },
  ],
  payments: [
    { q: 'Card success rates dropped 15% in one hour. What do you check first?', options: ['Marketing emails', 'Errors by issuing bank and processor', 'Office Wi-Fi', 'Last month\'s revenue'], answer: 1 },
    { q: 'What does "settlement" mean for a merchant?', options: ['The customer clicked pay', 'Funds are paid out to the merchant\'s bank account', 'A chargeback is opened', 'The card is verified'], answer: 1 },
    { q: 'A customer disputes a charge they say they did not make. This is a:', options: ['Refund', 'Chargeback', 'Reversal fee', 'Settlement'], answer: 1 },
    { q: 'Why add USSD as a payment option in Nigeria?', options: ['It looks modern', 'It works on any phone without internet', 'It is cheaper to design', 'Banks require it'], answer: 1 },
    { q: 'A merchant\'s refund rate jumps from 1% to 12%. The right move is:', options: ['Ignore it', 'Review the account for fraud risk and contact the merchant', 'Close the account at once', 'Raise their fees'], answer: 1 },
  ],
  sales: [
    { q: 'In a first call with an SME owner, you should mostly:', options: ['Pitch every feature', 'Ask about their business and current payment pain', 'Talk about pricing', 'Send a contract'], answer: 1 },
    { q: 'A prospect says "It is too expensive." A strong reply is:', options: ['Offer a discount at once', '"Compared to what you lose to failed payments today, let\'s work out the cost."', '"Okay, bye."', 'Argue that it is cheap'], answer: 1 },
    { q: 'Which lead should you call first?', options: ['A store that visited the pricing page twice this week', 'A random list from 2019', 'A competitor', 'Your friend\'s cousin with no business'], answer: 0 },
    { q: 'After a good demo, the best next step is:', options: ['Wait for them to call', 'Agree a specific follow-up date and owner', 'Send 10 emails', 'Add them to a newsletter'], answer: 1 },
    { q: 'A CRM is mainly used to:', options: ['Design logos', 'Track leads, deals and follow-ups', 'Pay salaries', 'Write code'], answer: 1 },
  ],
  engineering: [
    { q: 'A bug only happens in production. First step?', options: ['Rewrite the module', 'Read the logs and reproduce with the same inputs', 'Blame the tester', 'Restart the laptop'], answer: 1 },
    { q: 'What is a pull request for?', options: ['Downloading code', 'Proposing changes so others can review before merging', 'Deleting branches', 'Paying for GitHub'], answer: 1 },
    { q: 'Network in Lagos is unstable. A good app design choice is:', options: ['Require constant connection', 'Cache data and retry requests when back online', 'Use bigger images', 'Disable the app offline'], answer: 1 },
    { q: 'Which is the safest way to store user passwords?', options: ['Plain text', 'Base64', 'A slow salted hash like bcrypt or argon2', 'In a spreadsheet'], answer: 2 },
    { q: 'You are stuck for 2 hours. You should:', options: ['Keep going silently', 'Share what you tried and ask a teammate', 'Go home', 'Pretend it works'], answer: 1 },
  ],
  data: [
    { q: 'Average transaction value is ₦8,000 but most are under ₦2,000. What is skewing it?', options: ['Nothing', 'A few very large transactions (outliers)', 'Rounding', 'Time zones'], answer: 1 },
    { q: 'Which chart best shows daily POS volume over a month?', options: ['Pie chart', 'Line chart', 'Word cloud', 'Map'], answer: 1 },
    { q: 'Sales rose after a campaign. Can you say the campaign caused it?', options: ['Yes, always', 'Not without comparing against a control or other factors', 'Only on Mondays', 'Only if the chart is green'], answer: 1 },
    { q: 'In SQL, which clause filters rows?', options: ['SELECT', 'WHERE', 'ORDER BY', 'FROM'], answer: 1 },
    { q: 'A dashboard number looks wrong. First thing to do:', options: ['Delete it', 'Check the source data and the query definition', 'Hide it from the boss', 'Change the colour'], answer: 1 },
  ],
  people: [
    { q: 'Two teammates disagree in a meeting. As lead you:', options: ['Pick your friend\'s side', 'Let each explain, find the shared goal, agree a decision', 'Cancel the meeting', 'Ignore it'], answer: 1 },
    { q: 'Good feedback is:', options: ['Vague and kind', 'Specific, timely and about the work', 'Only negative', 'Saved for the yearly review'], answer: 1 },
    { q: 'A strong job description should include:', options: ['Only perks', 'Clear outcomes, must-have skills and pay range', '20 required degrees', 'Nothing about the role'], answer: 1 },
    { q: 'A new hire is struggling in week one. You:', options: ['Fire them', 'Pair them with a buddy and set clear first goals', 'Wait and see', 'Give them more work'], answer: 1 },
    { q: 'Structured interviews are better because:', options: ['They are faster', 'Every candidate is judged on the same questions and criteria', 'They are fun', 'Nobody prepares'], answer: 1 },
  ],
};

export const INTERVIEW_QUESTIONS: Question[] = [
  { q: 'An interviewer asks "Tell me about yourself." The best answer is:', options: ['Your full life story', 'A short story of your background, key skill and why this role', 'Your salary demand', '"It is on my CV."'], answer: 1 },
  { q: 'What does the STAR method stand for?', options: ['Skill, Talent, Ability, Result', 'Situation, Task, Action, Result', 'Start, Try, Act, Repeat', 'Story, Tone, Attitude, Reply'], answer: 1 },
  { q: 'Asked about a weakness, you should:', options: ['Say you have none', 'Name a real one and what you are doing to improve', 'Say "I work too hard"', 'Change the topic'], answer: 1 },
  { q: 'At the end the interviewer asks "Any questions?" You:', options: ['Say no', 'Ask about the team, the first 90 days or how success is measured', 'Ask about leave on day one', 'Ask if you got the job'], answer: 1 },
  { q: 'Before the interview you should research:', options: ['Nothing', 'The company\'s products, customers and recent news', 'The interviewer\'s home address', 'Only the salary'], answer: 1 },
  { q: 'You arrive 15 minutes late for a virtual interview. Best move:', options: ['Do not join', 'Message ahead, apologise briefly, and focus on the interview', 'Blame NEPA without apology', 'Join with camera off'], answer: 1 },
];

export interface SkillModule {
  id: string;
  skill: string;
  name: string;
  color: string;
  levels: { title: string; prompt: string }[];
  rubric: [string, string, string];
}

export const SKILLS: SkillModule[] = [
  {
    id: 'communication',
    skill: 'communication',
    name: 'Communication',
    color: '#5C6AD6',
    levels: [
      { title: 'Elevator pitch', prompt: 'Write a 3–4 sentence elevator pitch introducing yourself to a recruiter at a Lagos fintech.' },
      { title: 'Difficult email', prompt: 'A client\'s payout is delayed by 2 days. Write the email that explains why and what happens next.' },
      { title: 'Stakeholder update', prompt: 'Write a short weekly update for your manager: progress, blockers, and what you need.' },
    ],
    rubric: ['Clear and concise', 'Right tone for the audience', 'Has a clear ask or next step'],
  },
  {
    id: 'data',
    skill: 'data',
    name: 'Data & Excel',
    color: '#14996A',
    levels: [
      { title: 'Read a table', prompt: 'POS volume: Mon 120, Tue 98, Wed 140, Thu 60, Fri 210. Describe 2 insights and 1 question you would ask.' },
      { title: 'Metric design', prompt: 'Define 3 metrics to track whether a new USSD payment option is working, and why each matters.' },
      { title: 'Tell the story', prompt: 'Explain to a non-technical manager why average order value is misleading when there are outliers.' },
    ],
    rubric: ['Accurate reasoning', 'Uses the numbers', 'Clear takeaway'],
  },
  {
    id: 'product',
    skill: 'product',
    name: 'Product thinking',
    color: '#F29200',
    levels: [
      { title: 'User problem', prompt: 'Describe one real problem market traders face with digital payments, and who feels it most.' },
      { title: 'Feature idea', prompt: 'Propose a small feature that solves that problem. What is the simplest version to test first?' },
      { title: 'Prioritise', prompt: 'You have 3 requests: dark mode, faster payouts, a referral programme. Rank them and justify.' },
    ],
    rubric: ['Grounded in users', 'Simple and testable', 'Explains trade-offs'],
  },
  {
    id: 'sales',
    skill: 'sales',
    name: 'Sales & negotiation',
    color: '#C2410C',
    levels: [
      { title: 'Discovery questions', prompt: 'Write 4 questions you would ask a supermarket owner before pitching a POS terminal.' },
      { title: 'Handle an objection', prompt: 'The owner says "My customers prefer cash." Write your reply.' },
      { title: 'Close the deal', prompt: 'Write the last 3 lines of a call that secures a clear next step.' },
    ],
    rubric: ['Customer-focused', 'Persuasive but honest', 'Clear next step'],
  },
  {
    id: 'coding',
    skill: 'coding',
    name: 'Coding basics',
    color: '#0357EE',
    levels: [
      { title: 'Explain a concept', prompt: 'Explain what an API is to a friend who sells clothes on Instagram.' },
      { title: 'Debug plan', prompt: 'A checkout button works on Wi-Fi but fails on 3G. List how you would debug it.' },
      { title: 'Code review', prompt: 'Write 3 kind, specific review comments you might leave on a teammate\'s pull request.' },
    ],
    rubric: ['Technically correct', 'Easy to follow', 'Practical'],
  },
  {
    id: 'leadership',
    skill: 'leadership',
    name: 'Leadership',
    color: '#1F8A70',
    levels: [
      { title: 'Run a stand-up', prompt: 'Write a 5-minute stand-up agenda for a team of 5 working on a payments launch.' },
      { title: 'Give feedback', prompt: 'A teammate missed two deadlines. Write how you would open that conversation.' },
      { title: 'Set goals', prompt: 'Write 3 goals for your team\'s next sprint with a way to measure each.' },
    ],
    rubric: ['Clear direction', 'Respectful and fair', 'Measurable'],
  },
];

export const UPSKILL_XP = [150, 220, 320]; // xp per approved level submission
export const REVIEW_XP = 40;
export const REVIEW_COINS = 5;

export interface QuestDef {
  id: string;
  title: string;
  hint: string;
  coins: number;
}

export const QUESTS: QuestDef[] = [
  { id: 'visitJobBoard', title: 'Visit the Job Board Plaza', hint: 'Walk to the centre of the Arena.', coins: 10 },
  { id: 'sayHi', title: 'Wave or talk to someone', hint: 'Walk up to another fellow and press Wave or Talk.', coins: 10 },
  { id: 'addFriend', title: 'Add a friend', hint: 'Press Add friend on someone’s card. They join your friends list.', coins: 10 },
  { id: 'getHired', title: 'Get your first job', hint: 'Apply to an intern role and pass the interview.', coins: 15 },
  { id: 'finishShift', title: 'Deliver a task', hint: 'Sit at your desk, start a task and stay seated until it’s done.', coins: 15 },
  { id: 'autoMode', title: 'Turn on Autopilot', hint: 'Autopilot sits you at your desk and works through the day’s tasks, even while you’re away.', coins: 10 },
  { id: 'takeBreak', title: 'Take a break', hint: 'Recharge at Mama Put Café or the Chill Garden.', coins: 10 },
  { id: 'joinTeam', title: 'Join an upskill team', hint: 'Create or join a team in Team Upskill.', coins: 10 },
  { id: 'passReview', title: 'Pass a peer review', hint: 'Submit a mission in your training room and get it approved.', coins: 20 },
  { id: 'sendMessage', title: 'Send a chat message', hint: 'Start a chat with a friend or your team.', coins: 10 },
];
export const QUEST_CHEST_COINS = 50;
