export interface Food { id: string; name: string; price: number; energy: number; where: ('cafe' | 'mall')[]; drink?: boolean; cap?: number }
export const FOODS: Food[] = [
  { id: 'puff', name: 'Puff-puff (5 pieces)', price: 5, energy: 5, where: ['mall', 'cafe'] },
  { id: 'meatpie', name: 'Meat pie', price: 10, energy: 8, where: ['mall', 'cafe'] },
  { id: 'zobo', name: 'Chilled zobo', price: 8, energy: 5, where: ['cafe'], drink: true },
  { id: 'coffee', name: 'Coffee', price: 10, energy: 6, where: ['cafe'], drink: true },
  { id: 'smallchops', name: 'Small chops platter', price: 20, energy: 12, where: ['cafe'] },
  { id: 'jollof', name: 'Jollof rice and chicken', price: 25, energy: 20, where: ['mall', 'cafe'] },
  { id: 'energy', name: 'Energy drink', price: 40, energy: 30, where: ['mall'], drink: true, cap: 2 },
];
export const MEALS_PER_DAY = 3;

export interface Item { id: string; name: string; price: number; kind: 'gadget' | 'outfit'; desc: string; outfit?: string; flex?: boolean }
export const ITEMS: Item[] = [
  { id: 'phone', name: 'Basic smartphone', price: 500, kind: 'gadget', desc: 'Get an in-game number, save contacts, send friend requests and chat with anyone, anywhere. Join a Trybe once admitted.' },
  { id: 'phone_pro', name: 'Pro phone', price: 1500, kind: 'gadget', desc: 'Better camera for creative jobs later. Mostly for looks for now.' },
  { id: 'laptop', name: 'Laptop', price: 3000, kind: 'gadget', desc: 'Remote gigs at the Cafe and senior roles that need one. (Remote gigs arrive in a later build.)' },
  { id: 'ankara', name: 'Ankara shirt', price: 150, kind: 'outfit', outfit: 'ankara', desc: 'Bright wax-print shirt.' },
  { id: 'blazer', name: 'Work blazer', price: 400, kind: 'outfit', outfit: 'blazer', desc: 'Smart look for interviews and office jobs.' },
  { id: 'agbada', name: 'Agbada (events)', price: 700, kind: 'outfit', outfit: 'agbada', desc: 'For owambes, award nights and big events.' },
  { id: 'designer', name: 'Designer drip set', price: 900, kind: 'outfit', outfit: 'designer', flex: true, desc: 'Looks amazing. Gives no energy and opens no doors. Worth it before your phone?' },
];

export const COIN_BUNDLES = [
  { coins: 300, naira: 200 },
  { coins: 1000, naira: 500 },
  { coins: 2500, naira: 1000 },
  { coins: 6000, naira: 2000 },
];

export const STREAK_COINS = (streak: number) => (streak >= 30 ? 150 : streak >= 14 ? 125 : streak >= 7 ? 100 : streak >= 3 ? 75 : 50);
