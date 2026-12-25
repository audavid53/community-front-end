import type { TypeId } from '../../game/types';

// The Energiser Finder from the curriculum: 24 activities, three per career type, rated -2 to +2.
export const QUIZ: { type: TypeId; text: string }[] = [
  { type: 'main', text: "Take charge of a group project when nobody has a plan" },
  { type: 'brain', text: "Dig into the facts to find out why something isn't working" },
  { type: 'plug', text: "Introduce two people who should know each other" },
  { type: 'fixer', text: "Repair a phone, generator or something broken at home" },
  { type: 'organized', text: "Keep accurate records of money coming in and going out" },
  { type: 'sweet', text: "Convince a customer to buy something" },
  { type: 'carer', text: "Teach someone a skill until they finally get it" },
  { type: 'creative', text: "Design a flyer, an outfit or a social media post" },
  { type: 'main', text: "Start a small business or side hustle from nothing" },
  { type: 'brain', text: "Solve a hard maths or logic problem" },
  { type: 'fixer', text: "Build something with your hands or tools" },
  { type: 'plug', text: "Bring friends together for an owambe, trip or hangout" },
  { type: 'organized', text: "Plan a schedule so everyone knows what to do and when" },
  { type: 'sweet', text: "Negotiate a better price at the market" },
  { type: 'carer', text: "Look after someone who is sick or going through a hard time" },
  { type: 'creative', text: "Write a story, song or script" },
  { type: 'main', text: "Stand up and rally people behind an idea" },
  { type: 'fixer', text: "Set up or wire equipment until it works" },
  { type: 'brain', text: "Research a question for hours until you're sure" },
  { type: 'plug', text: "Walk into a room of strangers and start conversations" },
  { type: 'organized', text: "Sort out a messy room, file or spreadsheet" },
  { type: 'sweet', text: "Win over someone who said no at first" },
  { type: 'carer', text: "Listen to a friend's problem and help them think it through" },
  { type: 'creative', text: "Make a video or photos that people share" },
];
export const OBJECTS = ["People", "Ideas and information", "Data and numbers", "Things and tools", "Systems and processes", "Images, sound and stories"];
export const PULLS = ["People are better off", "I master something hard", "I win", "Everything runs smoothly", "Something beautiful exists", "I'm free to do it my way", "My family is secure", "Things change for the better"];

/** Type score = sum of its three ratings (-6 to +6), shown as 0 to 100. Highest is the type, second the shadow type. */
export function scoreQuiz(ans: number[]) {
  const sum: Partial<Record<TypeId, number>> = {}; QUIZ.forEach((q, i) => { sum[q.type] = (sum[q.type] ?? 0) + ans[i]; });
  const scores = Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, Math.round(((v! + 6) / 12) * 100)])) as Partial<Record<TypeId, number>>;
  const order = (Object.keys(sum) as TypeId[]).sort((a, b) => sum[b]! - sum[a]!); const all = Object.values(sum) as number[];
  return { main: order[0], shadow: order[1], scores, flat: Math.max(...all) - Math.min(...all) <= 2 };
}
