import {FONT_CATALOG,TYPOGRAPHY_DEFAULTS} from './profile-studio-fonts.js';
import {PRESETS} from './profile-studio-presets.js';
import {createStudioState} from './profile-studio-state.js';
import {createStudioStorage} from './profile-studio-storage.js';

const defaults={...TYPOGRAPHY_DEFAULTS,outer:'#e3ded5',panel:'#faf8f3',ink:'#393630',accent:'#a99c89',nameFont:'Plus Jakarta Sans',headingFont:'DM Sans',bodyFont:'Urbanist',photoShape:'rounded',borderStyle:'solid',borderWidth:1,radius:12,shadow:'none',opacity:100};
const fonts=FONT_CATALOG.map(f=>f.name);
const categories=['layouts','typography','backgrounds','profile photo','borders','shadows','opacity','graphics','sections','music'];
const node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
const button=(text,fn)=>{const b=node('button',text);b.type='button';b.onclick=fn;return b};
const hex=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f;
const clamp=(v,min,max,f)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):f;
const font=(v,f)=>fonts.includes(v)?v:f;
export async function openProfileStudio({client,userId,initial={},profile={},onApply}){
 const storage=createStudioStorage(client,userId);
 const saved=await storage.loadDraft();
 const base={...defaults,...initial.studioStyle};
 const stateInitial={...initial,studioStyle:saved?{...base,...saved.settings.studioStyle}:base};
 const d=node('dialog');d.className='siStudioShell';d.setAttribute('aria-label','make it yours');
 const top=node('div');top.className='siStudioTop';
 const body=node('div');body.className='siStudioBody';
 const preview=node('div');preview.className='siStudioPreview';
 const drawer=node('div');drawer.className='siStudioDrawer';drawer.dataset.size='half';
 const grip=node('div');grip.className='siStudioGrip';
 for(const [size,label] of [['collapsed','collapse'],['half','half'],['expanded','expand']])grip.append(button(label,()=>drawer.dataset.size=size));
 const tabs=node('div');tabs.className='siStudioTabs';
 const fields=node('div');fields.className='siStudioFields';
 const actions=node('div');actions.className='siStudioActions';
 const status=node('p');status.className='siStudioStatus';status.setAttribute('role','status');
 let category='layouts',busy=false;
 const state=createStudioState(stateInitial,storage,()=>{paint();status.textContent='draft updated.'},e=>{status.textContent='draft could not sync: '+e.message});
 const get=()=>({...defaults,...state.settings.studioStyle});
 const set=(key,value)=>state.replace({...state.settings,studioStyle:{...get(),[key]:value}});
 function paint(){
   const s=get();preview.replaceChildren();preview.style.background=hex(s.outer,defaults.outer);
   const mock=node('div');mock.className='siStudioMock';mock.style.color=hex(s.ink,defaults.ink);mock.style.fontFamily=font(s.bodyFont,defaults.bodyFont)+', sans-serif';mock.style.fontSize=clamp(s.bodySize,12,24,14)+'px';mock.style.fontWeight=clamp(s.bodyWeight,100,900,400);mock.style.letterSpacing=clamp(s.bodySpacing,-3,8,0)+'px';mock.style.textShadow=s.bodyShadow?'1px 2px 3px #0004':'none';
   const title=node('h2',profile.name||'your name.');title.style.fontFamily=font(s.nameFont,defaults.nameFont)+', sans-serif';title.style.fontSize=clamp(s.nameSize,16,64,34)+'px';title.style.fontWeight=clamp(s.nameWeight,100,900,700);title.style.letterSpacing=clamp(s.nameSpacing,-3,8,0)+'px';title.style.textShadow=s.nameShadow?'1px 2px 3px #0004':'none';mock.append(title);
   if(profile.avatar&&/^https:\/\//i.test(profile.avatar)){const img=node('img');img.src=profile.avatar;img.alt='profile photo';img.style.cssText='width:96px;height:112px;object-fit:cover';img.style.borderRadius=({circle:'50%',oval:'50%',arch:'48% 48% 8px 8px',square:'0',rounded:'14px'})[s.photoShape]||'8px';mock.append(img)}
   for(const [heading,content] of [['about me.',profile.bio||'a little about you.'],['sample section 1.','make this space yours.'],['favorites.','your favorite people.'],['my wall.','your posts go here.']]){
     const section=node('section');const h=node('h3',heading);h.style.fontFamily=font(s.headingFont,defaults.headingFont)+', sans-serif';h.style.fontSize=clamp(s.headingSize,12,36,18)+'px';h.style.fontWeight=clamp(s.headingWeight,100,900,600);h.style.letterSpacing=clamp(s.headingSpacing,-3,8,0)+'px';h.style.textShadow=s.headingShadow?'1px 2px 3px #0004':'none';
     section.style.background=hex(s.panel,defaults.panel)+Math.round(clamp(s.opacity,0,100,100)*2.55).toString(16).padStart(2,'0');
     section.style.border=clamp(s.borderWidth,0,8,1)+'px '+(['none','solid','dashed','dotted','double'].includes(s.borderStyle)?s.borderStyle:'solid')+' '+hex(s.accent,defaults.accent);
     section.style.borderRadius=clamp(s.radius,0,36,12)+'px';section.style.boxShadow=({soft:'0 4px 14px #0002',offset:'4px 4px 0 '+hex(s.accent,defaults.accent),glow:'0 0 16px '+hex(s.accent,defaults.accent)+'88'})[s.shadow]||'none';
     section.append(h,node('p',content));mock.append(section);
   }
   preview.append(mock);
 }
 function controls(){
   fields.replaceChildren();for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.textContent===category));
   const s=get();
   function field(label,key,type,options){
     const l=node('label',label);const input=node(type==='select'?'select':'input');
     if(type==='select'){for(const v of options){const o=node('option',v);o.value=v;input.append(o)}}else{input.type=type;if(type==='range'){input.min=options[0];input.max=options[1];input.step=1}}
     input.value=s[key];input.onchange=()=>set(key,type==='range'?Number(input.value):input.value);if(type==='range'||type==='color')input.oninput=input.onchange;
     l.append(input);fields.append(l);
   }
   if(category==='layouts')for(const p of PRESETS)fields.append(button(p.name,()=>{state.replace({...state.settings,studioStyle:{...defaults,...p}});controls()}));
   else if(category==='typography'){for(const [label,key] of [['name font','nameFont'],['heading font','headingFont'],['body font','bodyFont']])field(label,key,'select',fonts);field('text color','ink','color');const details=node('details');details.append(node('summary','the little details.'));fields.append(details);for(const k of ['name','heading','body']){for(const [suffix,min,max] of [['Size',k==='name'?16:12,k==='name'?64:k==='heading'?36:24],['Weight',100,900],['Spacing',-3,8]]){field(k+' '+suffix.toLowerCase(),k+suffix,'range',[min,max]);details.append(fields.lastElementChild)}const l=node('label',k+' shadow');const cb=node('input');cb.type='checkbox';cb.checked=!!s[k+'Shadow'];cb.onchange=()=>set(k+'Shadow',cb.checked);l.append(cb);details.append(l)}fields.append(node('p','Font availability is pending asset and license verification.'))}
   else if(category==='backgrounds'){field('outer background','outer','color');field('section background','panel','color')}
   else if(category==='profile photo')field('shape','photoShape','select',['circle','rounded','square','oval','arch']);
   else if(category==='borders'){field('style','borderStyle','select',['none','solid','dashed','dotted','double']);field('thickness','borderWidth','range',[0,8]);field('roundness','radius','range',[0,36]);field('color','accent','color')}
   else if(category==='shadows')field('shadow','shadow','select',['none','soft','offset','glow']);
   else if(category==='opacity')field('section background opacity','opacity','range',[0,100]);
   else fields.append(node('p','This category is not connected yet.'));
 }
 async function close(discard=false){
   if(busy)return;if(discard&&!confirm('Discard your unfinished styling draft?'))return;busy=true;
   try{await state.close({discard});d.close();d.remove()}catch(e){status.textContent=e.message;busy=false}
 }
 top.append(node('h2','make it yours.'),button('close',()=>close()));
 for(const c of categories)tabs.append(button(c,()=>{category=c;if(drawer.dataset.size==='collapsed')drawer.dataset.size='half';controls()}));
 actions.append(button('undo',()=>{state.undo();controls()}),button('redo',()=>{state.redo();controls()}),button('discard',()=>close(true)),button('save draft',async()=>{try{await state.flush();status.textContent='draft saved.'}catch(e){status.textContent=e.message}}));
 d.addEventListener('cancel',e=>{e.preventDefault();close()});
 drawer.append(grip,tabs,fields,status,actions);body.append(preview,drawer);d.append(top,body);document.body.append(d);paint();controls();d.showModal();
}
