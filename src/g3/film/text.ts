/** What is said in each film, shot by shot. The recorder and the player both read this, so words and pictures stay in step. */
export interface Beat { secs: number; who?: string; text?: string }
export const FILMS: Record<1 | 2, Beat[]> = {
  1: [
    { secs: 7, who: 'Oga Femi', text: 'Faster! Those blocks will not carry themselves.' },
    { secs: 6, who: 'You', text: 'I took this job because I love body building. So why am I always empty?' },
    { secs: 6, who: 'Musa', text: 'Same thing tomorrow.' },
    { secs: 7, who: 'You', text: 'Dayo? From school? This car is yours? How?' },
    { secs: 8, who: 'Dayo', text: 'Many people\'s careers look like this. The work drains them, so nothing is left to study, to grow, or to earn more.' },
    { secs: 8, who: 'Dayo', text: 'You love body building, but this job does not match your personality. Mine matches me. That is why I still have energy.' },
    { secs: 9, who: 'Dayo', text: 'Life is all about service. Find work that keeps you energised and pays enough to make an impact. Join me. Let\'s feed our colleagues.' },
  ],
  2: [
    { secs: 7, who: 'Dayo', text: 'Look at them. This is the meaning of life: work that gives you enough to impact society.' },
    { secs: 5, who: 'You', text: 'I want to do this every day. But that was your money.' },
    { secs: 8, who: 'Dayo', text: 'There are 14 major industries in this country and over 200 businesses. You can\'t find your place by trial and error.' },
    { secs: 7, who: 'Dayo', text: 'Go to iPlace Careers. Learn how to find a job that matches your personality, so you can make good money.' },
    { secs: 6, who: 'Dayo', text: 'Then buy your own car. And a phone, so we can reach each other.' },
    { secs: 6, who: 'Dayo', text: 'Keep doing good. Your reputation grows, and a good name brings better jobs.' },
  ],
};
export const beatAt = (n: 1 | 2, t: number) => { let a = 0; for (const b of FILMS[n]) { if (t < a + b.secs) return b; a += b.secs; } return null; };
export const lengthOf = (n: 1 | 2) => FILMS[n].reduce((a, b) => a + b.secs, 0);
