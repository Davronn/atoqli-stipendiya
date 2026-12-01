import {readFile,access} from 'node:fs/promises';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';

for(const path of ['public/index.html','public/app.js','netlify/database/migrations/0001_create_tkti.sql','netlify/functions/api.mjs'])await access(path);
const html=await readFile('public/index.html','utf8');
if(html.includes('tkti2026')||html.includes('__firebase_config')||html.includes('type="module"'))throw Error('Legacy configuration remained.');
for(const [,attributes,script] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
  if(!attributes.includes('src='))new vm.Script(script);
}
for(const file of ['public/app.js','lib/handler.mjs','lib/repository.mjs','netlify/functions/api.mjs'])execFileSync(process.execPath,['--check',file]);
console.log('Build ready: public assets, API function, Postgres migration.');
