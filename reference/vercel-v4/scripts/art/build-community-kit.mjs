import fs from 'node:fs/promises';
import sharp from 'sharp';
const output = 'public/assets/generated/community-v3';
await fs.mkdir(output, { recursive: true });
const load = async file => sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
function bounds(raw, box, threshold = 220) {
  const { data, info } = raw; let x0 = box.left + box.width, y0 = box.top + box.height, x1 = box.left, y1 = box.top;
  for (let y = box.top; y < box.top + box.height; y++) for (let x = box.left; x < box.left + box.width; x++) if (data[(y * info.width + x) * 4 + 3] > threshold) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 <= x0 || y1 <= y0) throw Error('Empty asset cell');
  return { left: Math.max(box.left, x0 - 2), top: Math.max(box.top, y0 - 2), width: Math.min(box.left + box.width - 1, x1 + 2) - Math.max(box.left, x0 - 2) + 1, height: Math.min(box.top + box.height - 1, y1 + 2) - Math.max(box.top, y0 - 2) + 1 };
}
const groups = [
  { file: 'amara-core-source.png', rows: [0,274,528,784,1014,1262,1536], cols: [0,280,520,760,1024], names: ['idle','walk-blocking','sit-down','seated-work','stand-up','wave'], scale: .95 },
  { file: 'amara-social-source.png', rows: [0,319,631,945,1254], cols: [0,313,627,940,1254], names: ['present','celebrate','phone','carry-laptop'], scale: .78 },
  { file: 'amara-walk-source.png', rows: [0,724], cols: [0,543,1086,1629,2172], names: ['walk'], scale: .34 },
];
const actions = [];
for (const group of groups) {
  const source = 'art-work/community-v3/' + group.file, raw = await load(source);
  const centres = group.cols.slice(0, -1).map((left, index) => {
    const b = bounds(raw, { left, top: 0, width: group.cols[index+1]-left, height: group.rows[1] });
    const feet = bounds(raw, { left: b.left, top: b.top + Math.floor(b.height * .92), width: b.width, height: Math.ceil(b.height * .08) });
    return feet.left + feet.width / 2;
  });
  for (const [row, name] of group.names.entries()) {
    const frames = [], registration = [];
    for (let col = 0; col < 4; col++) {
      const box = { left: group.cols[col], top: group.rows[row], width: group.cols[col+1]-group.cols[col], height: group.rows[row+1]-group.rows[row] };
      const b = bounds(raw, box), w = Math.round(b.width * group.scale), h = Math.round(b.height * group.scale);
      const left = Math.max(0, Math.min(200-w, Math.round(100 + (b.left-centres[col]) * group.scale)));
      const top = 292-h;
      const input = await sharp(source).extract(b).resize(w,h).png().toBuffer();
      frames.push({ input, left: col*200+left, top });
      registration.push({ source: b, sourceScale: group.scale, destination: { x:left,y:top } });
    }
    await sharp({ create: { width:800,height:300,channels:4,background:'#00000000' } }).composite(frames).webp({ quality:92 }).toFile(`${output}/${name}.webp`);
    const transition = ['sit-down','stand-up','wave','celebrate'].includes(name);
    actions.push({ id:name, label:name.replaceAll('-',' '), file:`${name}.webp`, frames:4, fps: ['idle','phone','carry-laptop','seated-work'].includes(name)?3:6, loop:!transition, next:name==='sit-down'?'seated-work':transition?'idle':null, direction:'SE', status:name.startsWith('walk')?'blocking-needs-rig-pass':'generated-keyframes-needs-motion-review', registration });
  }
}
const propsRaw = await load('art-work/community-v3/office-props-source.png');
const props = [];
for (const [index,id] of ['oak-desk','cream-chair','glass-partition','broadleaf-plant','cream-sofa','whiteboard'].entries()) {
  const left=(index%3)*512,top=Math.floor(index/3)*512;
  const b=bounds(propsRaw,{left,top,width:512,height:512});
  await sharp('art-work/community-v3/office-props-source.png').extract(b).resize(512,512,{fit:'contain',background:'#00000000'}).webp({quality:92}).toFile(`${output}/${id}.webp`);
  props.push({id,file:`${id}.webp`,sourceCrop:b,status:'authoring-cutout-scale-and-anchor-review-required', footprint:{w:id==='glass-partition'?3:id==='cream-sofa'||id==='oak-desk'?2:1,h:1},collider:'author explicitly in map',seat:id==='cream-chair'?{facing:'SE',anchor:{x:256,y:270},status:'measure-against-character-before-use'}:null});
}
await fs.writeFile(`${output}/manifest.json`,JSON.stringify({version:3,character:'Amara',scope:'single-facing authoring prototype, not an eight-direction runtime atlas',cell:{w:200,h:300},feet:{x:100,y:292},seatGuide:{x:75,y:210},actions,props},null,2));
await fs.mkdir('handoff/asset-kit/community-v3/assets',{recursive:true});
await fs.cp(output,'handoff/asset-kit/community-v3/assets',{recursive:true});
const kit = 'handoff/asset-kit/community-v3';
await fs.mkdir(`${kit}/sources`, {recursive:true});
for (const file of ['amara-core-source.png','amara-social-source.png','amara-walk-source.png','office-props-source.png','hub-concept.png']) await fs.copyFile(`art-work/community-v3/${file}`,`${kit}/sources/${file}`);
await fs.mkdir(`${kit}/frames`,{recursive:true});
for (const action of actions) {
  await sharp(`${output}/${action.file}`).png().toFile(`${kit}/frames/${action.id}-strip.png`);
  for(let frame=0;frame<4;frame++) await sharp(`${output}/${action.file}`).extract({left:frame*200,top:0,width:200,height:300}).png().toFile(`${kit}/frames/${action.id}-${frame}.png`);
}
const json = async(name,value)=>fs.writeFile(`${kit}/${name}`,JSON.stringify(value,null,2));
await json('character-brief.template.json',{id:'replace-character-id',name:'',status:'brief',identity:{skinTone:'',face:'',hair:'',outfit:'',shoes:'',asymmetricDetails:[],accessories:[]},camera:{projection:'orthographic',elevationDegrees:35.264,worldAzimuthDegrees:45,light:'upper-left'},export:{cell:{w:200,h:300},feet:{x:100,y:292},directions:['S','SE','E','NE','N','NW','W','SW'],actions:actions.filter(action=>action.id!=='walk-blocking').map(action=>({id:action.id,targetFrames:action.id==='walk'?8:action.frames,fps:action.fps,loop:action.loop,sourceRigOrLayers:'',approvedDirections:[],status:'to-author'}))},approval:{identity:false,motion:false,contacts:false,allDirections:false,sourceRightsRecorded:false}});
await json('prop.template.json',{id:'replace-prop-id',category:'furniture',source:'',camera:{projection:'orthographic',elevationDegrees:35.264,light:'upper-left'},footprint:{w:1,h:1},origin:{x:0,y:0},collider:{authorInMap:true,solid:true},facings:['SE','SW','NE','NW'],layers:['rear','front'],seat:null,approachClearanceTiles:2,status:'draft',approvals:{silhouette:false,scale:false,anchor:false,walkway:false}});
await json('seat.template.json',{id:'replace-seat-id',propId:'cream-chair',facing:'SE',localPixels:{seat:{x:75,y:210},feet:{x:100,y:292},status:'provisional-preview-markers-measure-against-prop'},world:{seat:{x:0,y:0},approach:{x:0,y:1},exit:{x:1,y:1}},capacity:1,occupancyAuthority:'server',states:['free','reserved','approaching','sit-down','seated-idle','seated-work','stand-up'],releaseOn:['disconnect','cancel','failed-path','stand-up-complete'],depthLayers:['chair-back','character','chair-front','desk-front']});
await json('environment-layout.template.json',{id:'team-hub-v3-proposal',status:'design-only-not-current-runtime-map',units:'tiles',size:{w:28,h:24},minimumWalkway:2,zones:[{id:'reception',x:1,y:15,w:9,h:8,access:'public',floor:'cream-terrazzo'},{id:'training',x:3,y:1,w:21,h:14,access:'assigned-team',floor:'light-oak'},{id:'break',x:24,y:8,w:4,h:14,access:'shared',floor:'cream-terrazzo'}],passages:[{from:'reception',to:'training',x:8,y:14,w:3,h:2},{from:'training',to:'break',x:23,y:10,w:2,h:3}],workstations:[{id:'seat-1',x:7,y:5,facing:'SE'},{id:'seat-2',x:12,y:3,facing:'SE'},{id:'seat-3',x:17,y:5,facing:'SW'},{id:'seat-4',x:7,y:10,facing:'SE'},{id:'seat-5',x:17,y:10,facing:'SW'}],reviewArea:{x:11,y:8,w:4,h:4,capacity:5},layers:['floor','rear-walls','glass-rear','furniture-back','characters','furniture-front','glass-front','labels'],checks:['all-five-seat-approaches-clear','break-nook-has-open-door','reception-route-clear','wall-cutaway-hides-no-player','seat-occupancy-replicates']});
await fs.writeFile(`${kit}/registration-guide.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1200" viewBox="0 0 200 300"><rect width="200" height="300" fill="#f5f4ee"/><g stroke="#c7c9ce" stroke-width=".5"><path d="M100 0V300M0 150H200"/></g><path d="M8 292H192" stroke="#6b9678" stroke-width="1"/><path d="M65 210H85M75 200V220" stroke="#5c6ad6" stroke-width="1"/><g font-family="sans-serif" font-size="6" fill="#555e70"><text x="8" y="12">200 × 300 · SE authoring guide</text><text x="8" y="286">Feet baseline y292 · root x100</text><text x="8" y="199">Provisional pelvis marker (75,210)</text><text x="8" y="24">Keep one scale across all actions</text></g></svg>`);
const html=(await fs.readFile('community-assets.template.html','utf8')).replace('/*MANIFEST*/null',await fs.readFile(`${output}/manifest.json`,'utf8'));
await fs.writeFile('community-assets.html',html);await fs.writeFile(`${kit}/preview.html`,html);
console.log(`Exported ${actions.length} action strips and ${props.length} prop cutouts with measured source registration.`);
