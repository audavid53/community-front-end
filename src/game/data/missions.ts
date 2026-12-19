import type { PlaceId } from '../types';

export interface Mission { id: string; flag: string; title: string; hint: string; place?: PlaceId; npc?: string; xp: number; coins: number; chapter: 1 | 0 }

/** Chapter 1: Get Connected. Order matters; the tracker shows the first incomplete one. */
export const MISSIONS: Mission[] = [
  { id: 'm1', flag: 'met_tobi', title: 'Meet your guide', hint: 'Talk to Tobi near the fountain in Career Plaza.', npc: 'tobi', xp: 20, coins: 0, chapter: 1 },
  { id: 'm2', flag: 'saw_phone_price', title: 'Price a phone', hint: 'Visit Eko Shopping Plaza (south-east) and check the phone shop.', place: 'mall', xp: 20, coins: 0, chapter: 1 },
  { id: 'm3', flag: 'took_job', title: 'Find work', hint: 'Lagoonview College (west) is hiring. Go to reception and pick a job.', place: 'school', xp: 30, coins: 0, chapter: 1 },
  { id: 'm4', flag: 'first_shift', title: 'First day at work', hint: 'Finish one full shift.', place: 'school', xp: 50, coins: 0, chapter: 1 },
  { id: 'm5', flag: 'ate', title: 'Refuel', hint: 'Eat something at Brew & Buka Cafe or the food court.', place: 'cafe', xp: 20, coins: 0, chapter: 1 },
  { id: 'm6', flag: 'recovered', title: 'Recharge', hint: 'Rest on a bench in Unity Park, or sit and socialise at the Cafe.', place: 'park', xp: 20, coins: 0, chapter: 1 },
  { id: 'm7', flag: 'second_job', title: 'Try another job', hint: 'Work a shift in a different job and compare how much energy it took.', xp: 40, coins: 20, chapter: 1 },
  { id: 'm8', flag: 'checkin', title: 'Daily Energy Check-in', hint: 'Tap the flame at the top to log today\'s energy and claim coins.', xp: 20, coins: 0, chapter: 1 },
  { id: 'm9', flag: 'visited_uni', title: 'Visit Compass University', hint: 'Walk north to the university and see the four areas.', place: 'university', xp: 20, coins: 0, chapter: 1 },
  { id: 'm10', flag: 'phone', title: 'Get connected', hint: 'Buy the basic smartphone (500 coins) at Eko Shopping Plaza.', place: 'mall', xp: 100, coins: 0, chapter: 1 },
];

/** Side missions: optional, discovered around the world. */
export const SIDE: Mission[] = [
  { id: 's1', flag: 'visited_bank', title: 'Look inside a bank', hint: 'Visit Oakline Bank reception.', place: 'bank', xp: 20, coins: 10, chapter: 0 },
  { id: 's2', flag: 'watched_shift', title: 'Shadow a job', hint: 'Watch a shift at Oakline Bank or Bytehive Labs.', place: 'tech', xp: 30, coins: 10, chapter: 0 },
  { id: 's3', flag: 'trivia', title: 'Play with Baba Femi', hint: 'Play a trivia round at the park table.', place: 'park', xp: 20, coins: 0, chapter: 0 },
  { id: 's4', flag: 'coffee_gift', title: 'Buy someone a coffee', hint: 'At the Cafe, treat someone sitting nearby.', place: 'cafe', xp: 20, coins: 0, chapter: 0 },
  { id: 's5', flag: 'saved_contact', title: 'Save a contact', hint: 'With a phone, talk to someone and save their number.', xp: 20, coins: 10, chapter: 0 },
];

export const RANKS = [
  { name: 'Intern', xp: 0, needs: '' },
  { name: 'Junior', xp: 500, needs: '' },
  { name: 'Associate', xp: 1500, needs: 'Week 1 assignment passed by peers (needs admission)' },
  { name: 'Mid-level', xp: 3500, needs: 'Week 2 assignment passed, reputation 50+' },
  { name: 'Senior', xp: 7000, needs: 'Week 3 assignment passed, one verified skill' },
  { name: 'Lead', xp: 12000, needs: 'Career Blueprint passed, reputation 70+' },
  { name: 'Expert', xp: 20000, needs: 'A Season 2 checkpoint' },
];
