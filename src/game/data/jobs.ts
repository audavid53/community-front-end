import type { Action, PlaceId } from '../types';

export interface Choice { label: string; minutes: number; energy: number; quality: number; coins?: number; note?: string }
export interface Situation { text: string; choices: Choice[] }
export interface Task {
  id: string; title: string; category: string; action: Action; baseEnergy: number;
  optional?: boolean; intro: string; pool: Situation[]; pick: number;
}
export interface Job {
  id: string; title: string; place: PlaceId; department: string; salary: number; shiftMinutes: number;
  boss: string; summary: string; tasks: Task[];
  promotion: { title: string; salary: number; needs: string; courses: string[] };
}

const sec: Task[] = [
  { id: 'gate', title: 'Monitor the school entrance', category: 'Entrance monitoring', action: 'organise', baseEnergy: 10, pick: 2,
    intro: 'Students, parents and visitors are arriving at the main gate.', pool: [
      { text: 'A student arrives 25 minutes after resumption time.', choices: [
        { label: 'Record the late arrival and let them in', minutes: 2, energy: 1, quality: 1 },
        { label: 'Let them in without recording it', minutes: 1, energy: 0, quality: 0.4 },
        { label: 'Send the student back home', minutes: 3, energy: 2, quality: 0.2 } ] },
      { text: 'A visitor says they want to see the principal.', choices: [
        { label: 'Ask for ID, record details, call the admin office', minutes: 5, energy: 2, quality: 1 },
        { label: 'Ask them to wait while you call the principal', minutes: 3, energy: 1, quality: 0.7 },
        { label: 'Wave them in', minutes: 1, energy: 0, quality: 0.2 } ] },
      { text: 'An unfamiliar man says he is "looking for someone inside".', choices: [
        { label: 'Politely stop him and ask for ID and purpose', minutes: 3, energy: 2, quality: 1 },
        { label: 'Call the admin office to confirm', minutes: 4, energy: 2, quality: 0.95 },
        { label: 'Let him in, he looks harmless', minutes: 1, energy: 0, quality: 0.1 } ] },
      { text: 'A delivery van arrives with no paperwork.', choices: [
        { label: 'Hold it at the gate and call the bursar', minutes: 5, energy: 2, quality: 1 },
        { label: 'Note the plate number and let it in', minutes: 2, energy: 1, quality: 0.6 },
        { label: 'Let it straight in', minutes: 1, energy: 0, quality: 0.2 } ] },
    ] },
  { id: 'register', title: 'Update the visitor and vehicle register', category: 'Record keeping', action: 'organise', baseEnergy: 6, pick: 1,
    intro: 'The head of security wants the register up to date before lunch.', pool: [
      { text: 'Mr Johnson came to see the principal at 9:10. Which entry is right?', choices: [
        { label: 'Mr Johnson · visiting the Principal · 9:10', minutes: 4, energy: 1, quality: 1 },
        { label: 'Mr Johnson · parent visiting JSS2 · 9:10', minutes: 4, energy: 1, quality: 0.2 },
        { label: 'Mr Johnson · contractor, science lab · 9:10', minutes: 4, energy: 1, quality: 0.2 } ] },
      { text: 'A grey Corolla, plate LND-482-KJ, parked at 8:45 for the PTA chair.', choices: [
        { label: 'LND-482-KJ · grey Corolla · PTA chair · 8:45', minutes: 4, energy: 1, quality: 1 },
        { label: 'LND-428-KJ · grey Corolla · PTA chair · 8:45', minutes: 3, energy: 1, quality: 0.3 },
        { label: 'Skip it, the PTA chair is known', minutes: 0, energy: 0, quality: 0 } ] },
    ] },
  { id: 'patrol', title: 'Patrol the school compound', category: 'Security patrol', action: 'fix', baseEnergy: 15, pick: 2,
    intro: 'Walk the route: classroom block, parking area, perimeter fence.', pool: [
      { text: 'A classroom door has been left open during break.', choices: [
        { label: 'Check inside, make it safe, report it', minutes: 6, energy: 2, quality: 1 },
        { label: 'Close it and move on', minutes: 2, energy: 1, quality: 0.6 },
        { label: 'Ignore it', minutes: 0, energy: 0, quality: 0.1 } ] },
      { text: 'A car is parked across the fire exit.', choices: [
        { label: 'Check authorisation and get it moved', minutes: 8, energy: 2, quality: 1 },
        { label: 'Tell the admin officer', minutes: 4, energy: 1, quality: 0.6 },
        { label: 'Leave it', minutes: 0, energy: 0, quality: 0.1 } ] },
      { text: 'Part of the back fence is broken.', choices: [
        { label: 'Report it now and block the gap', minutes: 8, energy: 3, quality: 1 },
        { label: 'Note it for the end-of-day report', minutes: 2, energy: 1, quality: 0.5 },
        { label: 'Ignore it', minutes: 0, energy: 0, quality: 0.1 } ] },
    ] },
  { id: 'favour1', title: 'A teacher asks for help', category: 'Favours', action: 'care', baseEnergy: 0, optional: true, pick: 1,
    intro: 'Mrs Bello: "Please, can you help me carry these exam papers to the staffroom?"', pool: [
      { text: 'This isn\'t a security duty, and it takes time and energy.', choices: [
        { label: 'Help with everything (+6 coins)', minutes: 30, energy: 12, quality: 1, coins: 6 },
        { label: 'Help with some of it (+3 coins)', minutes: 15, energy: 6, quality: 1, coins: 3 },
        { label: 'Decline politely, you are on duty', minutes: 0, energy: 0, quality: 1, note: 'No penalty for declining.' } ] },
    ] },
  { id: 'incident', title: 'Handle an incident', category: 'Incident management', action: 'care', baseEnergy: 6, pick: 1,
    intro: 'An alert comes in from near the gate.', pool: [
      { text: 'Two students are arguing loudly and a crowd is forming.', choices: [
        { label: 'Calmly separate them and call their teacher', minutes: 10, energy: 3, quality: 1 },
        { label: 'Call the head of security for help', minutes: 12, energy: 2, quality: 0.9 },
        { label: 'Shout and threaten punishment', minutes: 5, energy: 4, quality: 0.2 } ] },
      { text: 'A parent is angry that their child was treated unfairly.', choices: [
        { label: 'Listen calmly and refer them to the vice principal', minutes: 6, energy: 2, quality: 1 },
        { label: 'Say complaints go to the admin office', minutes: 3, energy: 1, quality: 0.6 },
        { label: 'Argue back', minutes: 5, energy: 3, quality: 0.1 } ] },
    ] },
  { id: 'report', title: 'Shift handover report', category: 'Shift reporting', action: 'organise', baseEnergy: 5, pick: 1,
    intro: 'Kolade, the head of security, wants today\'s report.', pool: [
      { text: 'You notice one incident from this morning is missing from the report.', choices: [
        { label: 'Go back and add it properly', minutes: 10, energy: 2, quality: 1 },
        { label: 'Submit it as it is', minutes: 2, energy: 0, quality: 0.3 } ] },
    ] },
];

const teach: Task[] = [
  { id: 'plan', title: 'Prepare today\'s lesson', category: 'Lesson preparation', action: 'create', baseEnergy: 8, pick: 1,
    intro: 'JSS2 Basic Science, period 3: "States of matter".', pool: [
      { text: 'How will you open the lesson?', choices: [
        { label: 'Melt ice in front of the class and ask why', minutes: 15, energy: 3, quality: 1 },
        { label: 'Copy notes from the textbook onto the board', minutes: 10, energy: 2, quality: 0.5 },
        { label: 'Skip planning and improvise', minutes: 0, energy: 0, quality: 0.2 } ] },
    ] },
  { id: 'questions', title: 'Answer student questions', category: 'Student support', action: 'care', baseEnergy: 10, pick: 2,
    intro: 'Hands go up all over the room.', pool: [
      { text: 'Chidi asks the same question for the third time and the class laughs.', choices: [
        { label: 'Explain it a new way and stop the laughing kindly', minutes: 6, energy: 3, quality: 1 },
        { label: 'Tell him to see you after class', minutes: 1, energy: 1, quality: 0.6 },
        { label: 'Tell him he should have listened', minutes: 1, energy: 1, quality: 0.1 } ] },
      { text: 'A quiet student slips you a note: "I don\'t understand anything."', choices: [
        { label: 'Give the class a task and sit with her for 5 minutes', minutes: 8, energy: 3, quality: 1 },
        { label: 'Recommend extra lessons', minutes: 1, energy: 0, quality: 0.5 },
        { label: 'Ignore the note for now', minutes: 0, energy: 0, quality: 0.1 } ] },
    ] },
  { id: 'class', title: 'Manage the classroom', category: 'Classroom management', action: 'lead', baseEnergy: 10, pick: 1,
    intro: 'The back row is getting loud.', pool: [
      { text: 'A group is passing a phone around during the lesson.', choices: [
        { label: 'Calmly collect it and restart with a quick quiz', minutes: 5, energy: 3, quality: 1 },
        { label: 'Shout at the whole class', minutes: 2, energy: 4, quality: 0.3 },
        { label: 'Pretend not to see', minutes: 0, energy: 0, quality: 0.2 } ] },
    ] },
  { id: 'grade', title: 'Mark assignments', category: 'Marking', action: 'analyse', baseEnergy: 10, pick: 1,
    intro: '42 exercise books are waiting.', pool: [
      { text: 'Several answers look copied from the same source.', choices: [
        { label: 'Compare them, mark fairly and flag it to the HOD', minutes: 25, energy: 4, quality: 1 },
        { label: 'Give everyone the same mark', minutes: 10, energy: 1, quality: 0.4 },
        { label: 'Tick everything and move on', minutes: 5, energy: 0, quality: 0.1 } ] },
    ] },
  { id: 'favour2', title: 'Cover a colleague\'s class', category: 'Favours', action: 'care', baseEnergy: 0, optional: true, pick: 1,
    intro: 'Mr Okafor is sick and his SS1 class has no teacher.', pool: [
      { text: 'It\'s an extra period on top of your own.', choices: [
        { label: 'Cover the full period (+6 coins)', minutes: 40, energy: 12, quality: 1, coins: 6 },
        { label: 'Set them work and check in (+3 coins)', minutes: 15, energy: 5, quality: 1, coins: 3 },
        { label: 'Decline, you\'re behind on marking', minutes: 0, energy: 0, quality: 1, note: 'No penalty for declining.' } ] },
    ] },
  { id: 'admin', title: 'Admin request', category: 'Administration', action: 'organise', baseEnergy: 5, pick: 1,
    intro: 'The vice principal needs attendance figures by 2pm.', pool: [
      { text: 'Your register has two blank days.', choices: [
        { label: 'Check with the class captain and complete it', minutes: 10, energy: 2, quality: 1 },
        { label: 'Fill in "present" for everyone', minutes: 2, energy: 0, quality: 0.2 } ] },
    ] },
];

const sales: Task[] = [
  { id: 'greet', title: 'Help customers on the floor', category: 'Customer service', action: 'persuade', baseEnergy: 10, pick: 2,
    intro: 'Saturday rush at Eko Shopping Plaza.', pool: [
      { text: 'A customer can\'t decide between two blenders.', choices: [
        { label: 'Ask what they cook, then recommend one', minutes: 6, energy: 2, quality: 1 },
        { label: 'Point to the more expensive one', minutes: 2, energy: 1, quality: 0.5 },
        { label: '"Both are fine"', minutes: 1, energy: 0, quality: 0.2 } ] },
      { text: 'A man wants a discount on a phone case.', choices: [
        { label: 'Offer the bundle deal with a screen guard', minutes: 5, energy: 2, quality: 1 },
        { label: 'Give 10% off without asking the manager', minutes: 2, energy: 1, quality: 0.3 },
        { label: 'Say no and walk off', minutes: 1, energy: 0, quality: 0.1 } ] },
    ] },
  { id: 'restock', title: 'Restock the shelves', category: 'Stock', action: 'fix', baseEnergy: 12, pick: 1,
    intro: 'A pallet of noodles and drinks has arrived.', pool: [
      { text: 'The shelf bracket is loose.', choices: [
        { label: 'Fix the bracket, then stack by expiry date', minutes: 20, energy: 4, quality: 1 },
        { label: 'Stack it anyway', minutes: 10, energy: 2, quality: 0.4 },
        { label: 'Leave the pallet for the next shift', minutes: 0, energy: 0, quality: 0.1 } ] },
    ] },
  { id: 'till', title: 'Balance the till', category: 'Cash handling', action: 'organise', baseEnergy: 8, pick: 1,
    intro: 'End of the morning shift.', pool: [
      { text: 'The till is ₦1,500 short.', choices: [
        { label: 'Recount, check receipts and report it', minutes: 12, energy: 3, quality: 1 },
        { label: 'Cover it from your own pocket quietly', minutes: 2, energy: 1, quality: 0.3 },
        { label: 'Ignore it', minutes: 0, energy: 0, quality: 0.1 } ] },
    ] },
  { id: 'display', title: 'Refresh the window display', category: 'Display', action: 'create', baseEnergy: 8, pick: 1,
    intro: 'The manager wants a "back to school" display.', pool: [
      { text: 'You have bags, books and a few posters.', choices: [
        { label: 'Build a mini classroom scene with a price card', minutes: 20, energy: 3, quality: 1 },
        { label: 'Line the items up neatly', minutes: 10, energy: 1, quality: 0.6 },
        { label: 'Leave last month\'s display', minutes: 0, energy: 0, quality: 0.2 } ] },
    ] },
  { id: 'complaint', title: 'Handle a complaint', category: 'Customer care', action: 'care', baseEnergy: 6, pick: 1,
    intro: 'A woman is upset at the returns desk.', pool: [
      { text: 'She says the rice she bought had weevils.', choices: [
        { label: 'Apologise, replace it and log the batch number', minutes: 8, energy: 3, quality: 1 },
        { label: 'Tell her to come back when the manager is in', minutes: 2, energy: 1, quality: 0.4 },
        { label: 'Say it isn\'t your problem', minutes: 1, energy: 2, quality: 0.1 } ] },
    ] },
];

export const JOBS: Job[] = [
  { id: 'security', title: 'Security Officer', place: 'school', department: 'Non-academic staff · Security', salary: 120, shiftMinutes: 360, boss: 'Kolade', tasks: sec,
    summary: 'Keep the school safe: watch the gate, check visitors, patrol, handle incidents and report.',
    promotion: { title: 'Senior Security Officer', salary: 180, needs: '2 security courses at Compass University', courses: ['visitor', 'conflict'] } },
  { id: 'teacher', title: 'Junior Teacher', place: 'school', department: 'Academic staff · Sciences', salary: 130, shiftMinutes: 360, boss: 'Mrs Bello', tasks: teach,
    summary: 'Prepare lessons, support students, manage the class and mark work.',
    promotion: { title: 'Teacher II', salary: 200, needs: '2 teaching courses at Compass University', courses: ['lessonplan', 'classroom'] } },
  { id: 'sales', title: 'Sales Assistant', place: 'mall', department: 'Retail floor', salary: 110, shiftMinutes: 360, boss: 'Mama Nkechi', tasks: sales,
    summary: 'Help customers, keep shelves stocked, handle the till and complaints.',
    promotion: { title: 'Senior Sales Associate', salary: 170, needs: '2 retail courses at Compass University', courses: ['selling', 'stock'] } },
];

export const jobById = (id: string) => JOBS.find(j => j.id === id)!;

/** Security simulator salary bands. */
export function payMultiplier(perf: number) {
  if (perf >= 0.9) return 1;
  if (perf >= 0.8) return 0.85;
  if (perf >= 0.7) return 0.75;
  if (perf >= 0.6) return 0.65;
  if (perf >= 0.5) return 0.5;
  return 0.35;
}

/** Jobs you can see at company receptions but not yet apply for (explore-only in the preview). */
export interface Vacancy { title: string; needs: string; pay: number; type: string }
export const COMPANY: Record<'bank' | 'tech', { about: string; departments: { name: string; does: string }[]; vacancies: Vacancy[]; watch: string[] }> = {
  bank: {
    about: 'Oakline Bank serves 2 million customers across Nigeria. This quarter\'s target: 50,000 new savings accounts.',
    departments: [
      { name: 'Customer Service', does: 'Opens accounts, solves problems at the counter and on the phone.' },
      { name: 'Operations', does: 'Processes transfers, cash and cheques so the bank runs every day.' },
      { name: 'Risk and Compliance', does: 'Spots fraud and makes sure the bank follows CBN rules.' },
      { name: 'Information Technology', does: 'Keeps the app, ATMs and systems running.' },
      { name: 'Relationship Management', does: 'Looks after business customers and brings in new ones.' },
    ],
    vacancies: [
      { title: 'Customer Service Officer', needs: 'Junior rank · 2 lessons', pay: 220, type: 'The Carer · Sweet Mouth' },
      { title: 'Operations Assistant', needs: 'Junior rank · 2 lessons', pay: 210, type: 'Mr./Ms. Organized' },
      { title: 'Relationship Manager', needs: 'Mid-level rank · 6 lessons · phone', pay: 420, type: 'The Plug · Sweet Mouth' },
      { title: 'Fraud Analyst', needs: 'Associate rank · 4 lessons · laptop', pay: 380, type: 'Big Brain' },
    ],
    watch: [
      '8:00 · Customer Service Officer opens the counter. A queue is already out the door.',
      '8:20 · A customer\'s card was swallowed by the ATM. Calm explanation, new card ordered. (Carer task: felt light for them)',
      '10:05 · Operations reconciles 1,240 transfers. One is ₦50,000 off. Found in 12 minutes.',
      '12:30 · Power cut. Generator kicks in, queue grows. Energy drops across the floor.',
      '15:40 · Fraud alert: 9 small withdrawals in 3 minutes. Risk team freezes the account.',
      '17:00 · Branch hit 82% of its weekly account target. Manager praises two "team players" who covered lunch breaks.',
    ],
  },
  tech: {
    about: 'Bytehive Labs builds apps for Nigerian schools and small businesses. Goal this quarter: 10,000 active schools on its app.',
    departments: [
      { name: 'Software Development', does: 'Writes and fixes the code behind the apps.' },
      { name: 'Product Design', does: 'Designs how the app looks and feels, and tests it with real users.' },
      { name: 'Customer Support', does: 'Helps schools set up and solve problems.' },
      { name: 'Data', does: 'Finds patterns in usage to decide what to build next.' },
      { name: 'Sales and Partnerships', does: 'Brings new schools and partners on board.' },
    ],
    vacancies: [
      { title: 'Customer Support Associate', needs: 'Junior rank · phone · 2 lessons', pay: 200, type: 'The Carer · The Plug' },
      { title: 'Junior Product Designer', needs: 'Associate rank · laptop · proof of work', pay: 350, type: 'Creative Director' },
      { title: 'Data Analyst Intern', needs: 'Associate rank · laptop · 4 lessons', pay: 300, type: 'Big Brain' },
      { title: 'School Partnerships Officer', needs: 'Junior rank · phone · 3 lessons', pay: 260, type: 'Sweet Mouth · The Plug' },
    ],
    watch: [
      '9:00 · Stand-up meeting. Each team says yesterday\'s win and today\'s blocker.',
      '9:30 · A developer chases a bug that only happens on cheap Android phones. Three hours later: fixed. (Big Brain task: charged them up)',
      '11:00 · Designer tests a new screen with five teachers. Two get lost. Back to the drawing board.',
      '13:00 · Support handles 40 messages from schools. The same setup question comes up 12 times.',
      '15:00 · Data shows schools stop using the app in exam weeks. Product decides on an "exam mode".',
      '16:30 · Deadline drama: launch moved a week. The team lead takes the blame publicly. Morale holds.',
    ],
  },
};
