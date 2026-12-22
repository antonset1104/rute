import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const source = fs.readFileSync(path.join(root,'assets/data/transit-data.js'),'utf8');
const start = source.indexOf('const TRANSIT_DATA = {') + 'const TRANSIT_DATA = '.length;
const end = source.indexOf('\n};',start);
if (start < 20 || end < start) throw new Error('Transit data format changed');
const d = JSON.parse(source.slice(start,end+2));
const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stations = new Map(d.stations.map(s=>[s.id,s]));
const systems = new Map(d.systems.map(s=>[s.id,s.name]));
const article=(name,body)=>'<article class="hub-card"><h2 class="hub-name">'+esc(name)+'</h2>'+body+'</article>';
const p=v=>'<p>'+esc(v)+'</p>';
const pages = [
  ['lines.html','lines-directory-list',d.lines.map(l=>article(l.name,p((systems.get(l.system)||l.system)+' · '+l.code)+p(l.from+' – '+l.to)+p('Stasiun/halte dalam peta: '+l.stations.map(id=>stations.get(id)?.name||id).join(' · '))))],
  ['stations.html','stations-directory-grid',d.stations.map(s=>article(s.name,p(s.city)+p((s.modes||[]).join(' · '))))],
  ['tourism.html','tourism-cards-grid',d.landmarks.map(s=>article(s.name,p(s.category)+p(s.accessMode)))],
];
let changed = 0;
for(const [name,id,items] of pages){
  if(!items.length) throw new Error('Empty directory: '+name);
  const file=path.join(root,name), old=fs.readFileSync(file,'utf8');
  const pattern=new RegExp('(<div\\b[^>]*\\bid="'+id+'"[^>]*>)(?:<!-- static-directory:start -->[\\s\\S]*?<!-- static-directory:end -->)?(</div>)','g');
  if([...old.matchAll(pattern)].length!==1) throw new Error('Expected one container: '+id);
  const body='<!-- static-directory:start -->\n'+items.join('\n')+'\n<!-- static-directory:end -->';
  const next=old.replace(pattern,(_m,a,b)=>a+body+b);
  if(process.argv.includes('--check')) {
    if(next!==old) throw new Error('Static directory stale: '+name);
  } else if(next!==old){fs.writeFileSync(file,next);changed++;}
  console.log(name+': '+items.length+' static entries');
}
console.log(process.argv.includes('--check')?'All generated directories current':changed+' HTML files updated');
