import type { PersonLook } from '../core/person';

const S = ['#c68a5d', '#a56a42', '#8a5533', '#6f4126', '#54311d'];
const K = '#1b1210';
export const PLAYERS: { name: string; tag: string; look: PersonLook }[] = [
  { name: 'Kene', tag: 'Green shirt', look: { body: 'a', skin: S[3], hair: 'lowcut', hairColor: K, top: '#2f9e63', legs: '#2f3f63' } },
  { name: 'Tobi', tag: 'Orange jacket', look: { body: 'a', skin: S[2], hair: 'afro', hairColor: K, top: '#ef8a2c', top2: '#fff3e0', legs: '#38343f' } },
  { name: 'Amara', tag: 'Braids', look: { body: 'b', skin: S[2], hair: 'braids', hairColor: K, top: '#7a45e8', legs: '#30406a' } },
  { name: 'Zainab', tag: 'Hijab', look: { body: 'b', skin: S[1], hair: 'hijab', hairColor: '#c5a5e8', top: '#c5a5e8', legs: '#5b4a78' } },
];
export const CAST: Record<string, { name: string; role: string; look: PersonLook }> = {
  dayo: { name: 'Dayo', role: 'Your mentor', look: { body: 'a', skin: S[1], hair: 'lowcut', hairColor: K, top: '#14a3a0', top2: '#ffffff', legs: '#f0e4cf', shoes: '#7a4a2a' } },
  boss: { name: 'Oga Femi', role: 'Loading yard', look: { body: 'a', skin: S[4], hair: 'cap', hairColor: '#d64545', top: '#5b6472', legs: '#2b2b33' } },
  ada: { name: 'Dr Ada', role: 'Compass University', look: { body: 'b', skin: S[3], hair: 'puff', hairColor: K, top: '#1f6f8b', top2: '#f4efe6', legs: '#2b3347' } },
  okafor: { name: 'Mrs Okafor', role: 'BrightPath, head of branch', look: { body: 'b', skin: S[1], hair: 'long', hairColor: K, top: '#24324f', top2: '#ffffff', legs: '#24324f' } },
  uche: { name: 'Uche', role: 'BrightPath, colleague', look: { body: 'a', skin: S[3], hair: 'lowcut', hairColor: K, top: '#f2c94c', legs: '#2b2b33' } },
  ngozi: { name: 'Ngozi', role: 'BrightPath, colleague', look: { body: 'b', skin: S[2], hair: 'afro', hairColor: '#3b2418', top: '#ef6f6c', legs: '#30304a' } },
  basira: { name: 'Iya Basira', role: 'Buka', look: { body: 'b', skin: S[4], hair: 'gele', hairColor: '#2f9e8f', top: '#f2b544', legs: '#2f9e8f' } },
};
/** The people you carry blocks with. */
export const CREW: { id: string; look: PersonLook }[] = [
  { id: 'Musa', look: { body: 'a', skin: S[4], hair: 'cap', hairColor: '#e0a92c', top: '#6d7684', legs: '#3b3f4d', shoes: '#2b2b33' } }, { id: 'Bisi', look: { body: 'b', skin: S[2], hair: 'puff', hairColor: K, top: '#b4553c', legs: '#3b3f4d', shoes: '#2b2b33' } },
  { id: 'Chidi', look: { body: 'a', skin: S[1], hair: 'afro', hairColor: K, top: '#5f7a55', legs: '#4b4038', shoes: '#2b2b33' } }, { id: 'Sade', look: { body: 'b', skin: S[3], hair: 'braids', hairColor: K, top: '#4a6fa5', legs: '#3b3f4d', shoes: '#2b2b33' } },
];
/** Practice players: computer-run stand-ins for real players until multiplayer is connected. */
export const PEERS: { id: string; line: string; good: 'fix' | 'talk' | 'plan' }[] = [
  { id: 'Kene', line: 'Give me a ruler and a quiet desk and I forget to eat. Meetings? Those drain me.', good: 'fix' },
  { id: 'Tobi', line: 'I know somebody in every street here. What do you need?', good: 'talk' },
  { id: 'Amara', line: 'I am planning a tutorial for the younger ones. Planning calms me.', good: 'plan' },
  { id: 'Zainab', line: 'Sitting with people recharges me more than sleeping!', good: 'talk' },
];
const TOPS = ['#e0542f', '#2f7dd1', '#4f9d5b', '#d9a441', '#9b59b6', '#e4e0d6', '#1f8a8a', '#c94f7c', '#5b6472', '#f2b544'];
const LEGS = ['#2b2b33', '#30406a', '#5a4a3a', '#444a55', '#7a5c3c'];
export function passer(i: number): PersonLook {
  const b = i % 2 ? 'b' : 'a'; const ha = ['lowcut', 'afro', 'cap', 'lowcut'] as const, hb = ['braids', 'puff', 'long', 'gele', 'hijab', 'afro'] as const;
  const hair = b === 'a' ? ha[(i >> 1) % 4] : hb[(i >> 1) % 6]; const cloth = hair === 'gele' || hair === 'hijab' || hair === 'cap';
  return { body: b, skin: S[(i * 3) % 5], hair, hairColor: cloth ? TOPS[(i * 7 + 2) % 10] : K, top: TOPS[(i * 3 + 1) % 10], legs: LEGS[(i * 2) % 5], shoes: i % 3 ? '#f1ece3' : '#2b2b33' };
}
export const child = (i: number): PersonLook => ({ ...passer(i + 40), top: '#f4f1ea', legs: i % 2 ? '#3d1499' : '#1f4e79' });
