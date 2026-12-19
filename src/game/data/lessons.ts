export interface Quiz { q: string; options: string[]; answer: number; why: string }
export interface Lesson { id: string; n: number; wing: Wing; title: string; price: number; idea?: string; quiz?: Quiz[] }
export type Wing = 'well' | 'market' | 'workshop' | 'bridge';

export const WINGS: { id: Wing; name: string; week: number; stage: string; intro: string }[] = [
  { id: 'well', name: 'The Well', week: 1, stage: 'Know yourself', intro: 'Why do some people keep going for years while others burn out in months? It starts with what gives you energy, not what you are "passionate" about.' },
  { id: 'market', name: 'The Market', week: 2, stage: 'Know your industry', intro: 'Who pays for what in Nigeria, and what does a role really involve? Take your energiser into the real economy.' },
  { id: 'workshop', name: 'The Workshop', week: 3, stage: 'Build your skills', intro: 'Only now: what should you study? Good at three things beats being a prodigy at one.' },
  { id: 'bridge', name: 'The Bridge', week: 4, stage: 'Build your relationships', intro: 'Learn a field from its people. The net only works when the group works it together.' },
];

const L = (n: number, wing: Wing, title: string, idea?: string, quiz?: Quiz[]): Lesson => ({ id: 'L' + n, n, wing, title, price: Math.round(50 + (n - 1) * 10), idea, quiz });

export const LESSONS: Lesson[] = [
  L(1, 'well', 'The well that never runs dry', 'Swap "what am I passionate about?" for "what work gives me back more energy than it takes?" The people who last are the ones whose work refills them.', [
    { q: 'Tolu earns more on the till but feels flat after every shift. Restocking and fixing shelves leaves him buzzing. What is the best clue?', options: ['Pay matters most, stay on the till', 'Fixing and building may be his energiser', 'He is just lazy at the till'], answer: 1, why: 'Energy after the work is the clue. Pay alone does not keep people going for years.' },
    { q: 'Which question helps most when choosing a career?', options: ['What am I passionate about?', 'What pays the most right now?', 'What work gives me back more energy than it takes?'], answer: 2, why: 'Passion is vague and changes. Energy is something you can notice and log every day.' },
    { q: 'In the Arena, some tasks cost you less energy than others. Why?', options: ['Random luck', 'They match your natural energiser', 'They pay less'], answer: 1, why: 'Tasks that match how you are wired cost less, and some even give energy back.' },
  ]),
  L(2, 'well', 'Your wiring', 'Your career type is a starting hypothesis, not a label. Tests, your daily log and other people all add evidence.', [
    { q: 'Your quick energy check says Big Brain. What next?', options: ['Treat it as final', 'Test it against real days and other people\'s view', 'Ignore it'], answer: 1, why: 'Results are clues. The 14-day check-in wins over any quiz.' },
    { q: 'Which is an interest, not a working style?', options: ['Being punctual', 'Enjoying solving hard problems', 'Keeping a tidy desk'], answer: 1, why: 'Interests are about what energises you. Punctuality and tidiness are working styles.' },
    { q: 'If the check-in disagrees with the quiz, which wins?', options: ['The quiz', 'The check-in', 'Whatever your friends say'], answer: 1, why: 'The check-in is evidence from real days.' },
  ]),
  L(3, 'well', 'The mirror and the "too much" trait', 'The thing people say you do "too much" is often a strength in the wrong place. Ask others when you seem most alive.', [
    { q: 'People say Ada "talks too much". What could that point to?', options: ['A flaw to fix', 'A Sweet Mouth or Plug strength in the wrong setting', 'Nothing useful'], answer: 1, why: 'A "too much" trait is often a strength looking for the right job.' },
    { q: 'Who gives the most useful outside view?', options: ['Someone who has seen you work or help', 'A stranger online', 'Nobody, trust only yourself'], answer: 0, why: 'People who have watched you in action see patterns you miss.' },
    { q: 'What is the mirror exercise for?', options: ['Flattery', 'Evidence of when you are at your best', 'Choosing friends'], answer: 1, why: 'It is a third source of evidence, next to tests and your log.' },
  ]),
  L(4, 'well', 'Your own engine: incentives, applause and staying power', 'Applause and quick rewards feel good but run out. Staying power comes from what charges you when nobody is watching.', [
    { q: 'You can buy a designer outfit now or save for your phone. Which choice reflects staying power?', options: ['The outfit, people will notice', 'The phone, it opens contacts and jobs', 'Neither'], answer: 1, why: 'Applause fades. Tools that open doors keep paying back.' },
    { q: 'What is an Energy Minimum?', options: ['The least sleep you can survive on', 'The daily habits that keep your energy above empty', 'Your lowest salary'], answer: 1, why: 'It is the floor you protect so you can keep going.' },
    { q: 'Why do social media "likes" make a weak compass?', options: ['They are someone else\'s standard', 'They are always negative', 'They cost money'], answer: 0, why: 'Validation pulls you toward what others applaud, not what energises you.' },
  ]),
  L(5, 'market', 'What is value?'), L(6, 'market', 'What your life really costs'), L(7, 'market', 'Will this role fill you or drain you?'), L(8, 'market', 'Engineer your exposure'),
  L(9, 'workshop', 'Skills serve roles'), L(10, 'workshop', 'Good at three things: build your stack'), L(11, 'workshop', 'Learn faster than everyone else'), L(12, 'workshop', 'Prototype a career before committing'),
  L(13, 'bridge', 'Field research: learn a field from its people'), L(14, 'bridge', 'Conversations that build trust'), L(15, 'bridge', 'Presence and getting hired'), L(16, 'bridge', 'Commit, review and adapt'),
];

export interface Course { id: string; title: string; track: string; price: number }
export const COURSES: Course[] = [
  { id: 'visitor', title: 'Visitor management and access control', track: 'Security', price: 80 },
  { id: 'conflict', title: 'Calm conflict resolution', track: 'Security', price: 100 },
  { id: 'lessonplan', title: 'Planning a lesson that sticks', track: 'Teaching', price: 90 },
  { id: 'classroom', title: 'Leading a classroom', track: 'Teaching', price: 110 },
  { id: 'selling', title: 'Selling by listening', track: 'Retail', price: 80 },
  { id: 'stock', title: 'Stock and till basics', track: 'Retail', price: 90 },
];
