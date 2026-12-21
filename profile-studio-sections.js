export const CONTENT_TYPES=Object.freeze(['text','photos','graphics','quotes','links','dividers','little details','video']);
export const DEFAULT_SECTIONS=Object.freeze([
 {id:'about',title:'about me.',kind:'about',visible:true},
 {id:'music',title:'on repeat.',kind:'music',visible:true},
 {id:'pinned',title:'pinned.',kind:'pinned',visible:true},
 {id:'favorites',title:'favorites.',kind:'favorites',visible:true},
 {id:'sample-1',title:'sample section 1.',kind:'custom',visible:true},
 {id:'sample-2',title:'sample section 2.',kind:'custom',visible:false},
 {id:'wall',title:'my feed.',kind:'wall',visible:true}
].map(Object.freeze));
export function normalizeSections(input){
 const seen=new Set();
 const original=Array.isArray(input)?input:DEFAULT_SECTIONS;
 const list=original.some(x=>x?.id==='pinned')?original:[...original.slice(0,2),DEFAULT_SECTIONS.find(x=>x.id==='pinned'),...original.slice(2)];
 return list.slice(0,24).flatMap(x=>{
 if(!x||typeof x.id!=='string'||!/^[a-z0-9-]{1,80}$/.test(x.id)||seen.has(x.id))return [];
 seen.add(x.id);
 const fixed=DEFAULT_SECTIONS.find(s=>s.id===x.id&&s.kind!=='custom');
 return [{id:x.id,title:fixed?.title||String(x.title||'untitled section.').trim().slice(0,80)||'untitled section.',kind:fixed?.kind||'custom',visible:x.visible!==false}];
 });
}
export function moveSection(sections,id,direction){
 const next=normalizeSections(sections);const i=next.findIndex(s=>s.id===id);const j=i+Math.sign(direction);
 if(i>=0&&j>=0&&j<next.length)[next[i],next[j]]=[next[j],next[i]];
 return next;
}
