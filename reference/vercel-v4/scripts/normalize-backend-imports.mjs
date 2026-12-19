import fs from 'node:fs';
import path from 'node:path';
for(const directory of ['server','shared','api']) for(const name of fs.readdirSync(directory).filter(name=>name.endsWith('.ts'))) {
  const file=path.join(directory,name),source=fs.readFileSync(file,'utf8');
  const updated=source.replace(/^([^\r\n]*?\bfrom\s+)(['"])(\.{1,2}\/[^'";\r\n]+)['"]?;/gm,(_match,prefix,quote,specifier)=>{
    const duplicated=specifier.indexOf('.js.');
    if(duplicated>=0) specifier=specifier.slice(0,duplicated+3);
    if(!path.extname(specifier)) specifier+='.js';
    return `${prefix}${quote}${specifier}${quote};`;
  });
  if(updated!==source)fs.writeFileSync(file,updated);
}
