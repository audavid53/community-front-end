// NPC fellows that keep the Arena lively when few real users are online.
import type { AvatarLook, Profile } from '../shared/types.js';

export interface BotSeed {
  id: string;
  name: string;
  xp: number;
  jobId: string | null;
  avatar: AvatarLook;
}

export const BOT_SEEDS: BotSeed[] = [
  { id: 'bot-tobi', name: 'Tobi Adeyemi', xp: 950, jobId: 'ps-ops', avatar: { base: 'tobi' } },
  { id: 'bot-chioma', name: 'Chioma Agwu', xp: 420, jobId: 'fw-am', avatar: { base: 'chioma' } },
  { id: 'bot-babatunde', name: 'Babatunde Adeleke', xp: 1700, jobId: 'an-senior', avatar: { base: 'tobi' } },
  { id: 'bot-ngozi', name: 'Ngozi Eze', xp: 120, jobId: 'mp-agent', avatar: { base: 'chioma' } },
  { id: 'bot-emeka', name: 'Emeka Okafor', xp: 60, jobId: null, avatar: { base: 'emeka' } },
  { id: 'bot-aisha', name: 'Aisha Bello', xp: 3100, jobId: 'mp-lead', avatar: { base: 'amara' } },
  { id: 'bot-kelechi', name: 'Kelechi Nwosu', xp: 330, jobId: 'mp-data', avatar: { base: 'emeka' } },
  { id: 'bot-funke', name: 'Funke Ojo', xp: 0, jobId: null, avatar: { base: 'amara' } },
  // stands beside the spawn point and walks newcomers through the tutorial; never moves
  { id: 'bot-guide', name: 'Guide Kemi', xp: 3000, jobId: null, avatar: { base: 'chioma' } },
  // reviews work for learners who are alone in a team; never appears on the map
  { id: 'bot-mentor', name: 'Mentor Ada', xp: 5200, jobId: null, avatar: { base: 'chioma' } },
];

const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

export function botReply(botName: string, text: string, userName: string, user?: Pick<Profile, 'job' | 'shiftsDone' | 'autoMode'>): string {
  const t = text.toLowerCase();
  const first = userName.split(' ')[0];
  // the guide answers with the next step for where you are in the loop
  if (botName.startsWith('Guide')) {
    if (!user?.job) return `Welcome, ${first}! Open Jobs on the left and apply for a role marked green — you can deliver it on time.`;
    if (!user.shiftsDone) return 'You are hired! Press Go to desk, sit down and start a task. Work only counts while you are seated.';
    if (!user.autoMode) return 'Nice work. Turn on Autopilot before you leave and your avatar keeps working through today’s tasks.';
    return 'Upskill with your team in Team Upskill Space: higher skills mean faster work and better-paid roles.';
  }
  if (/\b(hi|hello|hey|good (morning|afternoon|evening)|how far|wetin dey)\b/.test(t))
    return pick([`Hey ${first}! How's the job hunt going?`, `How far ${first}! Welcome to the Arena.`, `Hello! I'm ${botName.split(' ')[0]}. What are you working on?`]);
  if (/job|hire|hiring|apply|role|vacanc/.test(t))
    return pick([
      'Check the Job Board Plaza in the middle. Intern roles need no rank, so start there.',
      'Tip: the interview has 3 questions and you need 2 right. Read them slowly!',
      'Higher-paying roles unlock as you rank up. Upskilling with a team is the fastest way.',
    ]);
  if (/team|upskill|review|rank/.test(t))
    return pick([
      'Send me a friend request and invite me to your team — I give honest reviews 😄',
      'Peer reviews give you XP too, not just the person you review.',
      'Each skill has 3 levels. Every approved level is a big XP boost toward your next rank.',
    ]);
  if (/tired|energy|break|food|jollof|suya|chop/.test(t))
    return pick(['Mama Put Café refills energy fastest. The jollof is undefeated.', 'Chill Garden is calmer if you just want to recharge.']);
  if (/coin|money|pay|salary/.test(t))
    return pick(['Shifts pay coins based on how many tasks you get right before the timer ends.', 'Senior roles pay 4–6x intern shifts. Rank up!']);
  if (/thank/.test(t)) return pick(['Anytime! 🙌', 'You got this!', 'No wahala.']);
  return pick([
    'Nice! Tell me more.',
    'Interesting — have you tried a shift at one of the HQs yet?',
    "I'm heading to the café soon, come through.",
    'Let us link up in the Interview Lounge later and practise.',
  ]);
}

export function botReviewComment(length: number): string {
  if (length > 160)
    return pick([
      'Strong, specific answer. I liked how you tied it to a real Lagos example. Maybe tighten the last sentence.',
      'Clear and well structured. The next step at the end is exactly what a manager wants to see.',
    ]);
  if (length > 60)
    return pick([
      'Good start. Add one concrete example or number to make it more convincing.',
      'The idea is right — make the ask at the end clearer.',
    ]);
  return pick([
    'Too short for me to judge properly. Expand on your reasoning and resubmit.',
    'Add more detail: who is it for, and what should happen next?',
  ]);
}

