import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import sharp from 'sharp';
const root='public/assets/generated/community-v3';
const manifest=JSON.parse(await fs.readFile(`${root}/manifest.json`,'utf8'));
for(const action of manifest.actions){const meta=await sharp(`${root}/${action.file}`).metadata();assert.equal(meta.width,manifest.cell.w*action.frames);assert.equal(meta.height,manifest.cell.h);assert(meta.hasAlpha);assert(action.fps>0);for(let frame=0;frame<4;frame++)await fs.access(`handoff/asset-kit/community-v3/frames/${action.id}-${frame}.png`);}
for(const prop of manifest.props){const meta=await sharp(`${root}/${prop.file}`).metadata();assert.equal(meta.width,512);assert.equal(meta.height,512);assert(meta.hasAlpha);}
for(const file of ['preview.html','README.md','registration-guide.svg','character-brief.template.json','prop.template.json','seat.template.json','environment-layout.template.json'])await fs.access(`handoff/asset-kit/community-v3/${file}`);
const result={at:new Date().toISOString(),actions:manifest.actions.length,uniqueActions:manifest.actions.filter(action=>action.id!=='walk-blocking').length,facings:['SE'],props:manifest.props.length,frames:manifest.actions.length*4,alpha:true,approvedForProduction:false,reason:'Generated motion and contacts require artist review; walk alternation remains unresolved.'};
await fs.writeFile('art-work/community-v3/art-validation.json',JSON.stringify(result,null,2));console.log(result);
