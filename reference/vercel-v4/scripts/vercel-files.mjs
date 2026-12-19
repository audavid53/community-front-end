// A strict source whitelist for the Vercel connector upload. Never includes local saves,
// credentials, handoff archives, extracted references or working artwork.
import fs from 'node:fs';
import crypto from 'node:crypto';
const walk = directory => fs.readdirSync(directory,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(`${directory}/${entry.name}`):[`${directory}/${entry.name}`]);
const names=[...['src','shared','server','api','public/assets/generated/maps','public/assets/generated/characters','public/assets/generated/tools'].flatMap(walk),'package.json','package-lock.json','index.html','vite.config.ts','tailwind.config.js','postcss.config.js','tsconfig.json','vercel.json'];
if (process.argv[2]==='manifest') console.log(JSON.stringify(names.map(file=>({file,sha:crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex'),size:fs.statSync(file).size}))));
else if(process.argv[2]==='chunk') {const file=names[Number(process.argv[3])]; if(!file)throw Error('Invalid file index'); const data=fs.readFileSync(file).toString('base64');const start=Number(process.argv[4]??0);console.log(JSON.stringify({file,total:data.length,data:data.slice(start,start+60000)}));}
