import {readFile,writeFile} from 'node:fs/promises';
const pkg=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
const file=new URL('../dist/index.html',import.meta.url);
let html=await readFile(file,'utf8');
if(!html.includes('@guestop89'))throw Error('Attribution GitHub manquante.');
html=html.replace(/\d+\.\d+\.\d+-alpha\.\d+/gi,pkg.version);
await writeFile(file,html);
