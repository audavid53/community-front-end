/* These helpers use the onboarding answers defined in pdf-flow.js at render time. */
let careerConnected=false;
const careerDurations=['Less than a month','1–3 months','4–12 months','More than a year'];
const careerPractice=['Lessons only','Practised independently','Completed a project','Worked with clients or employers'];
const careerEarnings=['Not yet','Once or twice','Occasionally','Regularly'];
function exploredFields(){return (answers[7]||[]).filter(v=>v!=='I haven’t started yet');}
function careerSelect(label,key,values){return `<label class="career-field">${label}<select name="${key}" aria-label="${label}"><option value="">Choose an option</option>${values.map(v=>`<option ${answers[key]===v?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`;}
function renderFieldHistory(){const fields=exploredFields();if(!fields.length)return `<div class="career-note"><strong>You can start here.</strong>No previous earnings or career experience are needed. We’ll help you explore a direction.</div>`;return fields.map((f,i)=>`<article class="history-card"><h3><img src="assets/options/${screens[7].icons[screens[7].options.indexOf(f)]}.png" alt="">${esc(f)}</h3>${f==='Other'?`<label class="career-field">Name the field<input name="history_${i}_name" value="${esc(answers['history_'+i+'_name'])}" maxlength="70" placeholder="Your field or skill"></label>`:''}${careerSelect('How long did you actively practise?',`history_${i}_duration`,careerDurations)}${careerSelect('How far did you get?',`history_${i}_practice`,careerPractice)}${careerSelect('Have you earned money from it?',`history_${i}_earnings`,careerEarnings)}</article>`).join('');}
function validateCareerAnswers(){if(true)return '';for(let i=0;i<exploredFields().length;i++){if(!answers[`history_${i}_duration`]||!answers[`history_${i}_practice`]||!answers[`history_${i}_earnings`])return 'Choose practice time, experience and earnings for each field.';if(exploredFields()[i]==='Other'&&!answers[`history_${i}_name`]?.trim())return 'Add a name for the other field.';}return '';}
function fieldDisplay(f,i){return f==='Other'?(answers[`history_${i}_name`]||'Another field'):f;}
function renderCareerInsight(){const fields=exploredFields();return `${switchChart(fields)}${careerHints(fields)}`;}
/* How students chose: outside signals vs. their own strengths / real demand. */
const NONE_MARKET='I didn’t check any of these';
const OUTSIDE_PICKS=['It was trending — everyone was doing it','Friends or family suggested it','I saw people making money from it','An ad or course caught my eye'];
const INNER_PICKS=['I noticed I’m naturally good at it','I checked what employers pay for'];
function choseFromOutside(){const p=answers[10]||[];return p.some(v=>OUTSIDE_PICKS.includes(v))&&!p.some(v=>INNER_PICKS.includes(v));}
/* Short coach reactions under each pre-study question: a pause to reflect, not a verdict. */
function careerReaction(n){
 const a=answers[n];
 if(n===7&&a?.length){if(a.includes('I haven’t started yet'))return 'Everyone starts somewhere. Choosing well first saves a lot of time.';const k=exploredFields().length;return k>=3?`${k} skills — that’s a lot of effort. Has it been adding up?`:k===2?'Two skills — real effort. Did the second build on the first?':'One focus. Let’s look at how you got there.';}
 if(n===9&&a){return {'Once':'One restart is common. Think about why you moved on.','2–3 times':'That’s 2–3 fresh starts. Each one meant beginning again.','4 or more times':'4 or more fresh starts — a lot of time spent at the beginning.'}[a]||'Sticking with one skill takes real commitment.';}
 if(n===10&&a?.length){const inner=a.filter(v=>INNER_PICKS.includes(v)).length;return inner===2?'Strengths plus real demand — that’s a strong way to choose.':inner===1?'Good instinct. The strongest choices use both your strengths and real demand.':'Notice what’s missing: your own strengths, and what the market needs.';}
 if(n===8&&a?.length){if(a.some(v=>['I lost interest in the daily work','Progress felt too slow or hard'].includes(v)))return 'Losing interest or stalling is often a sign the work didn’t fit how you’re wired — not a lack of effort.';if(a.some(v=>['I needed income sooner','I lacked resources or support','I couldn’t find opportunities'].includes(v)))return 'Pressure to earn, or too few openings, pushes many people to switch. Knowing where demand is helps.';return 'Every reason is valid. Notice if any of them keeps coming back.';}
 if(n===12&&a){return {'Getting really good at a skill':'Excellence grows fastest in a field that fits you.','Earning a good income':'Income grows fastest where your strengths meet real demand.','Building financial stability':'Stability comes from skills that keep building, not restarting.','Making a positive impact':'Your impact is biggest where your strengths are.'}[a];}
 if(n===11&&a?.length){if(a.includes(NONE_MARKET))return 'Most people skip this step. It’s exactly what the research looked at.';return a.length>=3?'You did your homework — that puts you ahead.':'You checked part of the picture. Keep that in mind.';}
 return '';
}
/* A gentle hint, not a diagnosis. */
function careerHints(fields){
 const notStarted=(answers[7]||[]).includes('I haven’t started yet');
 const outside=choseFromOutside();
 if(notStarted)return `<div class="career-reflection"><h3>Your career story is just beginning.</h3>${outside?'<ul class="hint-list"><li><img src="assets/options/social.png" alt="">Right now, outside signals — trends, advice or other people’s success — are guiding your choice more than your own strengths.</li></ul>':''}<p>Choosing a field that fits your personality and strengths — before you spend time and money — is the best head start you can give yourself.</p></div>`;
 const sw=answers[9]||'';
 const switched=['Once','2–3 times','4 or more times'].includes(sw)||fields.length>=2;
 const checked=(answers[11]||[]).filter(v=>v!==NONE_MARKET);
 const lowMarket=checked.length<2;
 const swText=sw==='2–3 times'||sw==='4 or more times'?`started over ${sw.replace(' times','')} times`:sw==='Once'?'started over once':`spent time on ${fields.length} skills`;
 const hints=[];
 if(switched)hints.push(['paths',`You’ve ${swText}. Each fresh start can quietly reset your progress — even when your effort is real.`]);
 const why=answers[8]||[];
 if(switched&&why.some(v=>['I lost interest in the daily work','Progress felt too slow or hard'].includes(v)))hints.push(['heart','You moved on when the work stopped feeling right or progress stalled — often a sign the fit wasn’t there.']);
 if(outside)hints.push(['social','You chose mostly from outside signals — trends, advice or other people’s success — rather than your own strengths.']);
 if(lowMarket)hints.push(['search',checked.length?'You checked part of the market, but not the full picture of who pays, what it takes and what beginners earn.':'You started without checking who pays for the work or what beginners earn.']);
 hints.splice(3);
 const h=hints.length>=2?'You’ve put in real effort — you may be missing out.':switched?'Starting over can quietly cost you.':outside?'Your strengths may not be steering your choices.':lowMarket?'You may be missing where your skills are valued.':'You’re asking the right questions.';
 return `<div class="career-reflection"><h3>${h}</h3>${hints.length?`<ul class="hint-list">${hints.map(x=>`<li><img src="assets/options/${x[0]}.png" alt="">${esc(x[1])}</li>`).join('')}</ul><p>Next: what happened when jobseekers learned where their strengths fit.</p>`:'<p>Knowing where your strengths are valued helps every new skill build on the last.</p>'}</div>`;
}
function renderDirectionPlan(){const researched=(answers[11]||[]).filter(v=>v!==NONE_MARKET);const usedStrengths=(answers[10]||[]).includes('I noticed I’m naturally good at it');return `<div class="direction-summary"><div><span>01</span><section><strong>Understand your strengths</strong><p>${usedStrengths?'Build on what you’ve noticed you’re naturally good at.':'Discover the kinds of work that fit your personality — not just what’s trending.'}</p></section></div><div><span>02</span><section><strong>Explore where they are valued</strong><p>${researched.length?'Build on your market research with real conversations and assignments.':'Start by learning who pays for this work and what beginners actually do.'}</p></section></div><div><span>03</span><section><strong>Choose skills with a purpose</strong><p>Test a suitable direction, then build skills that support ${answers[12]?'what matters most to you: '+esc(answers[12].toLowerCase())+'.':'it.'}</p></section></div></div><p class="career-closing">You don’t need to commit blindly to one field forever. You need a clearer reason for your next step.</p>`;}
function bindCareerExtras(s){if(s.n===31){const st=document.querySelector('.study-visual');requestAnimationFrame(()=>st.classList.add('play'));document.getElementById('replayStudy')?.addEventListener('click',()=>{st.classList.remove('play');void st.offsetWidth;st.classList.add('play');});return;}if(s.n!==14)return;const card=document.querySelector('.switch-chart');const play=()=>{card.classList.remove('play');void card.offsetWidth;card.classList.add('play');};requestAnimationFrame(play);document.getElementById('replayChart')?.addEventListener('click',play);}

/* Screen 14 chart: starting over in a new field each time vs. building in one field that fits.
   Illustrative only. The number of restarts follows the student's own answer to "How many times have you switched?". */
function switchChart(fields){
 const sw=answers[9];
 const segs={'Once':2,'2–3 times':3,'4 or more times':4}[sw]||3;
 const x0=28,x1=300,base=170,pay=78,peak=120,w=(x1-x0)/segs;
 let d=`M${x0},${base}`;const drops=[];
 for(let i=0;i<segs;i++){const xs=x0+i*w,xe=xs+w;d+=` C${(xs+w*.45).toFixed(1)},${base-2} ${(xs+w*.8).toFixed(1)},${peak+18} ${(xe-2).toFixed(1)},${peak}`;if(i<segs-1){d+=` L${(xe-2).toFixed(1)},${base} L${xe.toFixed(1)},${base}`;drops.push(xe-2);}}
 return `<section class="switch-chart" aria-label="Illustration: starting over in new fields keeps progress below the point where people get paid, while building in one field that fits keeps rising past it.">
 <svg viewBox="0 0 320 200" role="img" aria-hidden="true">
  <line class="axis" x1="${x0}" y1="14" x2="${x0}" y2="${base}"/><line class="axis" x1="${x0}" y1="${base}" x2="${x1}" y2="${base}"/>
  <text class="axis-label" x="${x0+4}" y="14">Skill &amp; value</text><text class="axis-label" x="${x1}" y="188" text-anchor="end">Time →</text>
  <rect class="pay-zone" x="${x0}" y="14" width="${x1-x0}" height="${pay-14}"/>
  <line class="pay-line" x1="${x0}" y1="${pay}" x2="${x1}" y2="${pay}"/>
  <text class="pay-label" x="${x0+6}" y="${pay-6}">Where people start paying you</text>
  <path class="line-switch" pathLength="1" d="${d}"/>
  ${drops.map((x,i)=>`<g class="restart" style="--d:${(0.5+(i+1)*(2.2/segs)).toFixed(2)}s"><circle cx="${x.toFixed(1)}" cy="${base}" r="8"/><path class="restart-icon" d="M${(x+3.2).toFixed(1)},${base-1.5} A3.6,3.6 0 1 1 ${(x+1).toFixed(1)},${base-3.4}"/><path class="restart-icon" d="M${(x-.4).toFixed(1)},${base-5.4} L${(x+1.4).toFixed(1)},${base-3.3} L${(x-.9).toFixed(1)},${base-2}"/></g>`).join('')}
  <path class="line-fit" pathLength="1" d="M${x0},${base} C110,166 196,118 ${x1},26"/>
  <g class="end-tag"><circle cx="${x1}" cy="26" r="5"/><text x="${x1-8}" y="22" text-anchor="end">Paid for your strengths</text></g>
 </svg>
 <ul class="chart-legend">
  <li><i class="sw-fit"></i>One field that fits you — skill keeps building</li>
  <li><i class="sw-switch"></i>Starting over — progress resets each time</li>
 </ul>
 <button id="replayChart" class="connect-button">Replay ↻</button>
 </section>
 <p class="illustration-note">Illustration only — not a measure of your time, ability or income.</p>
 <div class="restart-cost"><p>Every restart can cost you</p><div>
  <span><img src="assets/options/clock.png" alt="">Months relearning the basics</span>
  <span><img src="assets/options/money.png" alt="">New course and tool fees</span>
  <span><img src="assets/options/network.png" alt="">Work and contacts left behind</span>
 </div></div>`;
}

/* Screen 14b: the Kiss, Garlick, Orkin & Hensel study, illustrated. Relative figures only. */
function renderStudy(){
 const people=n=>Array.from({length:n},(_,i)=>`<i style="--i:${i}"></i>`).join('');
 return `<section class="study-visual">
  <div class="study-stats">
   <span><img src="assets/options/friends.png" alt=""><b>4,389</b>jobseekers</span>
   <span><img src="assets/options/explore.png" alt=""><b>South</b>Africa</span>
   <span><img src="assets/options/clock.png" alt=""><b>~3.5</b>months later</span>
  </div>
  <div class="study-groups" aria-hidden="true">
   <div class="group fb"><div class="crowd">${people(12)}</div><strong>Told their strengths</strong></div>
   <div class="vs">vs</div>
   <div class="group cmp"><div class="crowd">${people(12)}</div><strong>Not told</strong></div>
  </div>
  <ol class="study-steps">
   <li><img src="assets/options/search.png" alt=""><section><strong>Learned their relative strengths</strong><p>Each person found out which skills they were stronger in compared with others.</p></section></li>
   <li><img src="assets/options/purpose.png" alt=""><section><strong>Aimed at better-matched jobs</strong><p>They applied for roles that suited those strengths, not just whatever was available.</p></section></li>
   <li><img src="assets/options/money.png" alt=""><section><strong>Earned more</strong><p>About 3.5 months later, their weekly earnings and hourly wages were higher.</p></section></li>
  </ol>
  <div class="study-bars" role="img" aria-label="Weekly earnings about 3.5 months later: the group told their strengths earned roughly 25% more than the comparison group.">
   <p class="bars-title">Weekly earnings, about 3.5 months later</p>
   <div class="bars">
    <div class="bar-col cmp"><div class="bar" style="--h:64%"><span>Baseline</span></div><small>Not told</small></div>
    <div class="bar-col fb"><div class="bar" style="--h:80%"><em>+25%</em></div><small>Told their strengths</small></div>
   </div>
   <button id="replayStudy" class="connect-button">Replay ↻</button>
  </div>
  <p class="study-caveat">A research result in one setting, not a prediction of your income, a personality-test result or an iPlace guarantee. <a href="https://mbrg.bsg.ox.ac.uk/mind-and-behaviour-projects/jobseekers-beliefs-about-comparative-advantage-and-misdirected-search" target="_blank" rel="noopener">Kiss, Garlick, Orkin &amp; Hensel · Oxford summary ↗</a></p>
 </section>
 <div class="philosophy"><img src="assets/options/purpose.png" alt=""><section><strong>What we believe</strong><p>Career success comes from excellence in a field that matches your personality and strengths.</p></section></div>`;
}
