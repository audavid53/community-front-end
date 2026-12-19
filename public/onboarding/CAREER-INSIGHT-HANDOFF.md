# Update: reflective questions, polish and desktop layout (v5)

Career-direction questions, in order. Each one shows a short coach reaction above Continue to prompt reflection:
1. Which skills have you spent real time on? (7)
2. How many times have you started over with a new skill or course? (9)
3. What made you keep changing direction? (8). Shown only to students who switched; after one switch it reads "What made you change direction?"
4. What led you to these skills? (10). Trending, advice, money stories, ads, hobby, natural strengths, employer demand. It replaces "what feels natural or fulfilling".
5. Before you started, what did you find out? (11)
6. What matters most to you? (12). Mastery, income, stability or impact.
Then 14 (switching chart and hints), 14b (the illustrated study) and 15 (plan). Students who haven't started yet see 1, 4 and 6.
The order is set by `careerOrder` in pdf-flow.js. Screens 6 and 13 stay hidden.

UI changes:
- Desktop (1000px and wider): an intro panel on the left (stage kicker, "Find your path. Build your career.", numbered stage list, "Your pace. Your journey."). On the right is the question card, with a slim progress bar, an "x/y" count for the current stage, a stage kicker and numbered option tiles.
- Mobile: the four-stage row stays, and the current stage fills as you progress.
- Everywhere: Continue looks inactive until an option is chosen, the footer sticks to the bottom, and picking an option no longer jumps the page to the top.
- Scholarship: screens 16 and 18 show 200 places and 4,000+ applicants this cohort, with a 1-in-20 people graphic on 18. Change the numbers in `COHORT` at the top of pdf-flow.js, or connect them to live data.
- Screen 14's hints now also use why they switched and how they chose. Screen 15 reflects their chosen priority.

# Update: simplified career stage (v4)

Same design as before. Changes:
- Career questions cut from 8 to 4: fields explored (7), how many times they switched skills or courses (9, new), what kind of work feels natural (10), and what they knew about the market (11). Students who haven't started yet skip 9 and 11.
- Screens 6, 8, 12 and 13 are hidden from the flow and the reviewer menu, but kept in pdf-flow.js (`skip:true`).
- Questions now use a coach speech-bubble header: the stage illustration beside a bubble with a short encouragement line and the question.
- Screen 14 no longer diagnoses a mismatch. It gently hints that switching often, or not checking the market, may mean they are missing out. Then it shows the Oxford study and the iPlace belief: "Career success comes from excellence in a field that matches your personality and strengths."
- Screen 14 is now "Where does your effort go?". An animated chart compares building in one field that fits (a purple line that rises past "Where people start paying you") with starting over (a pink line that resets each time and stays below that point). The number of resets follows the student's answer to "How many times have you switched?". Below the chart, three tiles show what each restart can cost (months relearning, new fees, work and contacts left behind), followed by the gentle hints. The chart can be replayed, and it appears without animation for users who turn motion off.
- Screen 14b, "What happened when people knew their strengths?", is new (id 31 in pdf-flow.js, and it sits between 14 and 15). It illustrates the Oxford-summarised study with three stat tiles (4,389 jobseekers, South Africa, about 3.5 months later), two groups of people (told their strengths vs. not told), three steps (learned their strengths, aimed at better-matched jobs, earned more) and an animated bar chart where the told group is about 25% higher. It ends with the caveat, the source link and "What we believe". Screen 14 now holds only the switching chart, restart costs and hints.
- Screen 15 no longer shows the commitment/support note, because those questions were removed.

# Current edition: four stages, thirty screens, connected career insight

Open index.html. Current local preview: http://localhost:5190/ . The 30-screen flow and four shared stage illustrations are retained. Numbered “Screen X of 30” and “Stage X of 4” text has been removed from the main screens. The small numbered four-stage progress navigation remains; the reviewer dropdown still identifies screens for handoff.

## Questions updated before the insight

6. Reasons for choosing previous fields.
7. Fields explored, including Other and a mutually exclusive not-started option.
8. Per-field active practice duration, practical experience, and earnings frequency. Required selections before continuing; Other asks for a name. No experience bypasses these details.
9. Reasons for pausing or changing direction, including financial and resource constraints.
10. Types of work that feel natural or fulfilling.
11. Market research already done, including who pays, entry requirements, beginner earnings and conversations with professionals.
12. Realistic weekly commitment to the four-week programme.
13. Support needed to follow through.

These describe readiness and support needs; they do not calculate an admission score, innate aptitude or future earnings. No entertainment/doom-scrolling questions were introduced.

## Screen 14

career-insight.js and career-insight.css create a responsive, replayable animation of separate stacks connecting into a shared foundation. Labels use selected fields; up to three stacks appear, with strengths/next-skill placeholders for shorter histories. The summary uses the number of fields explored and fields with reported earnings. Squares are explicitly illustrative, not time or money units. Reduced-motion preferences remove transitions while preserving the two states.

The research card links to the Oxford team's summary of Kiss, Garlick, Orkin and Hensel, Jobseekers’ Beliefs about Comparative Advantage and (Mis)Directed Search. It reports the larger South African experiment: 4,389 participants; survey after approximately 3.5 months; weekly earnings and hourly wages roughly 25% higher with feedback. It identifies these as study-specific findings, not a Nigerian income forecast, personality-test claim or iPlace outcome guarantee.

Source: https://mbrg.bsg.ox.ac.uk/mind-and-behaviour-projects/jobseekers-beliefs-about-comparative-advantage-and-misdirected-search

## Screen 15

The former mastery chart and unapproved quotation placeholder have been replaced by a three-part follow-through plan: understand strengths, explore where they are valued, and choose skills with a purpose. It reflects weekly commitment and requested support. It does not promise mastery in six years or imply that never changing fields guarantees success.

## Files

index.html and pdf-index.html load pdf-style.css, four-stages.css and career-insight.css, then career-insight.js before pdf-flow.js. Both JavaScript files are required. assets/ includes the supplied iPlace logo, stage illustrations and attributed Twemoji option PNGs. No external runtime images or libraries are needed; the research link is external.

## Verification

Both JavaScript syntax checks passed. Browser tested selecting two fields, completing their practice/experience/earnings responses, advancing through validation, seeing “2 fields and earned from 1” in the insight, activating the connected animation, and opening the updated follow-through screen. The main screen no longer shows the numerical screen/stage phrases. The stage illustration and animation were visually inspected. Live signup, identity, consent and messaging services remain unconnected preview states; no actual application or video is uploaded.

The previous PDF-only and shortened editions are historical snapshots, not the current implementation.
