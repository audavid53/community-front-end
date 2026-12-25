import type { Action } from '../../game/types';
import type { StationId } from '../world/interiors';
import type { SkillId, ToolId } from './state';

// ---------- what learners and parents ask for ----------
export type Kind = 'enrol' | 'book' | 'pack' | 'question' | 'grade' | 'tablet' | 'pitch' | 'class';
export type Item = 'form' | 'book' | 'draft' | 'notes' | 'script' | 'marked' | 'broken' | 'tablet';
export const KINDS: Record<Kind, { name: string; icon: string; action: Action; station: StationId | null; how: string; kid: boolean }> = {
  enrol: { name: 'Enrol a learner', icon: 'form', action: 'connect', station: 'front', how: 'Front desk, then back to the parent', kid: false },
  book: { name: 'Bring a textbook', icon: 'book', action: 'organise', station: 'shelf', how: 'Bookshelf, then the learner', kid: true },
  pack: { name: 'Make lesson notes', icon: 'notes', action: 'create', station: 'studio', how: 'Write a draft, print it, deliver it', kid: true },
  question: { name: 'Explain a topic', icon: 'question', action: 'care', station: null, how: 'Go to the learner and explain', kid: true },
  grade: { name: 'Mark a script', icon: 'script', action: 'analyse', station: 'marking', how: 'Collect it, mark it, return it', kid: true },
  tablet: { name: 'Fix a tablet', icon: 'broken', action: 'fix', station: 'bench', how: 'Collect it, repair it, return it', kid: true },
  pitch: { name: 'Win over a parent', icon: 'pitch', action: 'persuade', station: null, how: 'Go to the parent and talk it through', kid: false },
  class: { name: 'Lead a class', icon: 'class', action: 'lead', station: 'board', how: 'Wait for a group, then teach from the board', kid: true },
};

// ---------- a simplified education value chain (after Lesson 5) ----------
export interface Link { id: string; name: string; what: string; role: string; kinds: Kind[]; skills: string }
export const CHAIN: Link[] = [
  { id: 'content', name: 'Create content', what: 'Turn a syllabus into notes and lessons people can follow.', role: 'Content creator', kinds: ['pack'], skills: 'Research, writing, instructional design' },
  { id: 'supply', name: 'Print and supply', what: 'Get the right book and material to the right learner on time.', role: 'Resources officer', kinds: ['book'], skills: 'Planning, stock keeping' },
  { id: 'enrol', name: 'Reach and enrol', what: 'Help families find you, trust you and sign up.', role: 'Admissions officer', kinds: ['enrol', 'pitch'], skills: 'Listening, persuasion, records' },
  { id: 'teach', name: 'Teach', what: 'Explain, ask, encourage, until the learner gets it.', role: 'Tutor', kinds: ['question', 'class'], skills: 'Explaining, patience, leading a room' },
  { id: 'tech', name: 'Run the tools', what: 'Keep tablets and learning apps working.', role: 'EdTech support technician', kinds: ['tablet'], skills: 'Fault finding, repair' },
  { id: 'assess', name: 'Assess and certify', what: 'Check what was learned and prove it.', role: 'Assessment officer', kinds: ['grade'], skills: 'Accuracy, analysis, feedback' },
];
export const linkOfKind = (k: Kind) => CHAIN.find(l => l.kinds.includes(k))!;

// ---------- the shifts ----------
export interface Shift { id: number; title: string; link: string; brief: string; kinds: Partial<Record<Kind, number>>; n: number; gap: number; patience: number; double: number; colleagues: number }
export const SHIFTS: Shift[] = [
  { id: 1, title: 'First morning', link: 'enrol', brief: 'Parents want to enrol, learners need books. Tap a station, then the person who asked.', kinds: { enrol: 2, book: 2 }, n: 7, gap: 9, patience: 62, double: 0, colleagues: 0 },
  { id: 2, title: 'Notes before noon', link: 'content', brief: 'Lesson notes take three steps: write, print, deliver. Load the printer, then do something else while it runs.', kinds: { pack: 3, book: 2 }, n: 8, gap: 11, patience: 71, double: 0, colleagues: 0 },
  { id: 3, title: 'Full house', link: 'supply', brief: 'More people than you can serve alone. Uche joins you: give him the work that drains you.', kinds: { enrol: 2, pack: 2, book: 2 }, n: 11, gap: 8.2, patience: 64, double: 0.2, colleagues: 1 },
  { id: 4, title: 'Lesson one', link: 'teach', brief: 'Learners have questions. Go to them and explain. Tired tutors explain slowly.', kinds: { question: 3, book: 1, enrol: 1 }, n: 11, gap: 8.2, patience: 57, double: 0.25, colleagues: 1 },
  { id: 5, title: 'Exam season', link: 'assess', brief: 'Collect scripts, mark them together, return them. Batching saves steps.', kinds: { grade: 3, question: 2 }, n: 12, gap: 7.9, patience: 62, double: 0.2, colleagues: 1 },
  { id: 6, title: 'Tablet trouble', link: 'tech', brief: 'The learning app is live and half the tablets are not.', kinds: { tablet: 3, question: 1, pack: 1 }, n: 12, gap: 7.7, patience: 60, double: 0.25, colleagues: 1 },
  { id: 7, title: 'The big class', link: 'teach', brief: 'When several learners want a class, teach them all at once from the board.', kinds: { class: 3, question: 1, book: 1 }, n: 14, gap: 6.2, patience: 60, double: 0.2, colleagues: 1 },
  { id: 8, title: 'Open evening', link: 'enrol', brief: 'Parents are comparing schools. Win their trust, then enrol them.', kinds: { pitch: 3, enrol: 2, grade: 1 }, n: 14, gap: 6.6, patience: 55, double: 0.35, colleagues: 1 },
  { id: 9, title: 'Everybody at once', link: 'supply', brief: 'Every link of the chain on one day. Decide what only you should do.', kinds: { pack: 2, enrol: 1, question: 2, grade: 2, tablet: 1 }, n: 17, gap: 5.9, patience: 57, double: 0.3, colleagues: 2 },
  { id: 10, title: 'State inspection', link: 'assess', brief: 'The inspector is watching the whole branch. Serve well and BrightPath opens a second branch.', kinds: { pack: 1, enrol: 1, question: 2, grade: 1, tablet: 1, class: 2, pitch: 1, book: 1 }, n: 20, gap: 5.5, patience: 55, double: 0.35, colleagues: 2 },
];

// ---------- upgrades: skills cost practice points, tools cost money ----------
export const SKILLS: { id: SkillId; name: string; what: string; icon: string }[] = [
  { id: 'teach', name: 'Teaching', what: 'Explaining and leading a class', icon: 'question' }, { id: 'make', name: 'Creating', what: 'Writing lesson notes', icon: 'draft' },
  { id: 'systems', name: 'Systems', what: 'Books, records and marking', icon: 'marked' }, { id: 'people', name: 'People', what: 'Enrolling and persuading', icon: 'pitch' }, { id: 'hands', name: 'Hands-on', what: 'Repairs, at work and in town', icon: 'tool' },
];
export const TOOLS: { id: ToolId; name: string; what: string; cost: number; after: number; icon: string }[] = [
  { id: 'laptop', name: 'Faster laptop', what: 'Write notes 30% faster', cost: 9000, after: 1, icon: 'draft' }, { id: 'printer', name: 'Second print tray', what: 'Printer runs twice as fast', cost: 12000, after: 2, icon: 'notes' },
  { id: 'tray', name: 'Bigger carry tray', what: 'Carry 4 things instead of 3', cost: 8000, after: 1, icon: 'book' }, { id: 'chairs', name: 'Comfortable chairs', what: 'People wait 25% longer', cost: 14000, after: 3, icon: 'heart' },
  { id: 'coffee', name: 'Better coffee machine', what: 'Coffee gives back more energy', cost: 7000, after: 1, icon: 'coffee' }, { id: 'board', name: 'Smart board', what: 'Classes finish 40% faster', cost: 16000, after: 7, icon: 'class' },
  { id: 'room', name: 'More seats', what: 'Three more seats, so more people served', cost: 24000, after: 5, icon: 'home' }, { id: 'hire', name: 'Hire Ngozi', what: 'A second colleague on busy shifts', cost: 20000, after: 6, icon: 'people' },
];

/** The 14 industries. Names and play styles are a first list for review; education is playable. */
export const INDUSTRIES: { name: string; play: string; icon: string; open?: boolean }[] = [
  { name: 'Education', play: 'Serve a busy learning centre', icon: 'school', open: true }, { name: 'Agriculture and food', play: 'Farm to market, against the clock', icon: 'food' }, { name: 'Healthcare', play: 'Triage and treat patients', icon: 'heart' },
  { name: 'Tech and telecoms', play: 'Build, test and fix live products', icon: 'tablet' }, { name: 'Banking and fintech', play: 'Serve, check and spot fraud', icon: 'money' }, { name: 'Power and energy', play: 'Keep the lights on', icon: 'bolt' },
  { name: 'Construction and real estate', play: 'Plan, build and hand over', icon: 'home' }, { name: 'Manufacturing', play: 'Run a line without stopping', icon: 'tool' }, { name: 'Logistics and transport', play: 'Pack, route and deliver', icon: 'car' },
  { name: 'Retail and e-commerce', play: 'Stock, sell and restock', icon: 'brief' }, { name: 'Hospitality and events', play: 'Rooms, tables and guests', icon: 'coffee' }, { name: 'Media and entertainment', play: 'Shoot, edit and release', icon: 'star' },
  { name: 'Fashion and beauty', play: 'Measure, make and style', icon: 'pitch' }, { name: 'Public service and non-profit', play: 'Many needs, one small budget', icon: 'people' },
];
