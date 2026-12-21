import {FONT_CATALOG,TYPOGRAPHY_DEFAULTS} from './profile-studio-fonts.js';
import {GRAPHICS_CATALOG,normalizeGraphic} from './profile-studio-graphics.js';
import {DEFAULT_SECTIONS,normalizeSections,moveSection,CONTENT_TYPES} from './profile-studio-sections.js';
import {PRESETS,MUSIC_PLAYERS} from './profile-studio-presets.js';
import {createStudioState} from './profile-studio-state.js';
import {createStudioStorage} from './profile-studio-storage.js';

const defaults={...TYPOGRAPHY_DEFAULTS,player:'vinyl record',musicAccent:'#a99c89',musicBackground:'#faf8f3',musicSize:'medium',musicTitle:true,musicArtist:true,musicProgress:true,musicAnimate:true,musicLoop:true,musicAutoplay:false,musicVolume:40,musicPlacement:'own section',backgroundMode:'solid',backgroundSecond:'#d9c6c7',backgroundAngle:45,photoSize:96,photoZoom:100,photoPosition:'center',photoRotation:0,photoFrame:'solid',photoFrameWidth:1,photoFrameColor:'#a99c89',shadowColor:'#393630',shadowBlur:14,shadowStrength:20,shadowX:0,shadowY:4,outer:'#e3ded5',panel:'#faf8f3',ink:'#393630',accent:'#a99c89',nameFont:'Plus Jakarta Sans',headingFont:'DM Sans',bodyFont:'Urbanist',photoShape:'rounded',borderStyle:'solid',borderWidth:1,radius:12,shadow:'none',opacity:100};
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
   const s=get();preview.replaceChildren();preview.style.background=s.backgroundMode==='gradient'?'linear-gradient('+clamp(s.backgroundAngle,0,360,45)+'deg,'+hex(s.outer,defaults.outer)+','+hex(s.backgroundSecond,defaults.backgroundSecond)+')':s.backgroundMode==='checker'?'repeating-conic-gradient('+hex(s.outer,defaults.outer)+' 0% 25%,'+hex(s.backgroundSecond,defaults.backgroundSecond)+' 0% 50%) 0 0 / 24px 24px':s.backgroundMode==='dots'?'radial-gradient('+hex(s.backgroundSecond,defaults.backgroundSecond)+' 1px,transparent 2px) 0 0 / 16px 16px '+hex(s.outer,defaults.outer):hex(s.outer,defaults.outer);
   const mock=node('div');mock.className='siStudioMock';mock.style.color=hex(s.ink,defaults.ink);mock.style.fontFamily=font(s.bodyFont,defaults.bodyFont)+', sans-serif';mock.style.fontSize=clamp(s.bodySize,12,24,14)+'px';mock.style.fontWeight=clamp(s.bodyWeight,100,900,400);mock.style.letterSpacing=clamp(s.bodySpacing,-3,8,0)+'px';mock.style.textShadow=s.bodyShadow?'1px 2px 3px #0004':'none';
   const title=node('h2',profile.name||'your name.');title.style.fontFamily=font(s.nameFont,defaults.nameFont)+', sans-serif';title.style.fontSize=clamp(s.nameSize,16,64,34)+'px';title.style.fontWeight=clamp(s.nameWeight,100,900,700);title.style.letterSpacing=clamp(s.nameSpacing,-3,8,0)+'px';title.style.textShadow=s.nameShadow?'1px 2px 3px #0004':'none';mock.append(title);
   if(profile.avatar&&/^https:\/\//i.test(profile.avatar)){const img=node('img');img.src=profile.avatar;img.alt='profile photo';img.style.cssText='width:96px;height:112px;object-fit:cover';img.style.borderRadius=({circle:'50%',oval:'50%',arch:'48% 48% 8px 8px',square:'0',rounded:'14px'})[s.photoShape]||'8px';img.style.width=clamp(s.photoSize,64,180,96)+'px';img.style.height=clamp(s.photoSize,64,180,96)+'px';img.style.objectPosition=['center','top','bottom','left','right'].includes(s.photoPosition)?s.photoPosition:'center';img.style.transform='rotate('+clamp(s.photoRotation,-15,15,0)+'deg)';img.style.border=clamp(s.photoFrameWidth,0,8,1)+'px '+(['none','solid','double','dotted','dashed'].includes(s.photoFrame)?s.photoFrame:'solid')+' '+hex(s.photoFrameColor,defaults.photoFrameColor);const frame=node('div');frame.style.cssText='display:inline-block;overflow:hidden;max-width:100%';frame.style.borderRadius=img.style.borderRadius;frame.append(img);img.style.scale=clamp(s.photoZoom,100,180,100)/100;mock.append(frame)}
   const sectionGrid=node('div');sectionGrid.className='siStudioSectionGrid';if(s.columns===2)sectionGrid.dataset.columns='2';mock.append(sectionGrid);
   for(const entry of normalizeSections(s.sections||DEFAULT_SECTIONS).filter(x=>x.visible)){const heading=entry.title;const content=({about:profile.bio||'a little about you.',music:'your profile song.',favorites:'your favorite people.',wall:'your posts go here.'})[entry.kind]||'make this space yours.';
     const section=node('section');const h=node('h3',heading);h.style.fontFamily=font(s.headingFont,defaults.headingFont)+', sans-serif';h.style.fontSize=clamp(s.headingSize,12,36,18)+'px';h.style.fontWeight=clamp(s.headingWeight,100,900,600);h.style.letterSpacing=clamp(s.headingSpacing,-3,8,0)+'px';h.style.textShadow=s.headingShadow?'1px 2px 3px #0004':'none';
     section.style.background=hex(s.panel,defaults.panel)+Math.round(clamp(s.opacity,0,100,100)*2.55).toString(16).padStart(2,'0');
     section.style.border=clamp(s.borderWidth,0,8,1)+'px '+(['none','solid','dashed','dotted','double'].includes(s.borderStyle)?s.borderStyle:'solid')+' '+hex(s.accent,defaults.accent);
     section.style.borderRadius=clamp(s.radius,0,36,12)+'px';section.style.boxShadow=({soft:'0 4px 14px #0002',offset:'4px 4px 0 '+hex(s.accent,defaults.accent),glow:'0 0 16px '+hex(s.accent,defaults.accent)+'88'})[s.shadow]||'none';
     if(s.shadow!=='none'){const c=hex(s.shadowColor,defaults.shadowColor)+Math.round(clamp(s.shadowStrength,0,100,20)*2.55).toString(16).padStart(2,'0');section.style.boxShadow=(s.shadow==='glow'?0:clamp(s.shadowX,-20,20,0))+'px '+(s.shadow==='glow'?0:clamp(s.shadowY,-20,20,4))+'px '+(s.shadow==='offset'?0:clamp(s.shadowBlur,0,40,14))+'px '+c;}section.append(h,node('p',content));if(entry.kind==='music'){const player=node('div');player.className='siStudioMusicMock';player.style.cssText='padding:12px;border-radius:12px;border:1px solid '+hex(s.musicAccent,defaults.musicAccent)+';background:'+hex(s.musicBackground,defaults.musicBackground)+';color:'+hex(s.ink,defaults.ink);player.style.maxWidth=({small:'180px',medium:'260px',large:'100%'})[s.musicSize]||'260px';const symbols=['◉','▣','◎','♫','▤','♡','▥','▷','▦','▂▅▇▃','▧','◇'];const icon=node('div',symbols[MUSIC_PLAYERS.indexOf(s.player)]||'♫');icon.style.fontSize='32px';icon.style.color=hex(s.musicAccent,defaults.musicAccent);player.append(icon,node('small',s.player||'vinyl record'));if(s.musicTitle)player.append(node('p',profile.songTitle||'song title'));if(s.musicArtist)player.append(node('small',profile.songArtist||'artist name'));if(s.musicProgress){const progress=node('progress');progress.max=100;progress.value=30;progress.setAttribute('aria-label','sample progress');player.append(progress)}player.append(node('p','visual preview · no audio'));section.append(player);if(s.musicPlacement==='under name')title.after(player);else if(s.musicPlacement==='mini profile player')mock.prepend(player)}section.dataset.sectionId=entry.id;if(entry.kind==='wall')section.style.gridColumn='1 / -1';sectionGrid.append(section);
   }
   for(const raw of (Array.isArray(s.graphics)?s.graphics.slice(0,30):[])){try{const g=normalizeGraphic(raw);const style=GRAPHICS_CATALOG.flatMap(c=>c.styles).find(x=>x.id===g.styleId);const placeholder=node('div','◇ '+style.name+' · artwork pending');placeholder.style.cssText='padding:6px;border:1px dashed currentColor;margin:6px 0';placeholder.style.textAlign=g.alignment;placeholder.style.opacity=g.opacity/100;placeholder.style.fontSize=({small:10,medium:12,large:16})[g.size]+'px';const sections=mock.querySelectorAll('section');if(g.placement==='under name')title.after(placeholder);else if(g.placement==='between sections')sections[0]?.after(placeholder);else (sections[Number(g.sectionId)]||sections[0])?.append(placeholder)}catch{}}preview.append(mock);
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
   if(category==='layouts'){
 const gallery=node('div');gallery.className='siStudioPresetGallery';for(const p of PRESETS){const tile=button('',()=>{state.replace({...state.settings,studioStyle:{...defaults,...p,player:({'cassette':'the mixtape','vinyl':'vinyl record','music box':'little music box','minimal':'less is more','cd':'compact disc'})[p.player]||p.player}});controls()});tile.className='siStudioPresetTile';tile.setAttribute('aria-pressed',get().name===p.name?'true':'false');const thumb=node('span');thumb.className='siStudioPresetThumb';thumb.style.background=p.outer;thumb.style.color=p.ink;thumb.style.setProperty('--tile-panel',p.panel);thumb.style.setProperty('--tile-accent',p.accent);const head=node('span','hello.');head.className='siStudioPresetHead';const photo=node('span');photo.className='siStudioPresetPhoto';photo.style.borderRadius=p.photoShape==='circle'?'50%':p.photoShape==='oval'?'50%':'3px';const line=node('span');line.className='siStudioPresetLine';thumb.append(head,photo,line,node('span'));tile.append(thumb,node('span',p.name));gallery.append(tile)}fields.append(gallery);
 const savedBox=node('div');savedBox.append(node('h3','your saved layouts.'));
 const name=node('input');name.placeholder='name your layout';name.maxLength=80;name.setAttribute('aria-label','layout name');
 const list=node('div');
 async function refresh(){try{const rows=await storage.listLayouts();list.replaceChildren();for(const row of rows){if(row.schema_version!==1)continue;const item=node('div');item.append(button(row.name,()=>{state.replace({...state.settings,studioStyle:{...defaults,...row.settings.studioStyle}});controls()}),button('delete',async()=>{if(!confirm('Delete this saved layout?'))return;try{await storage.deleteLayout(row.id);await refresh()}catch(e){status.textContent=e.message}}));list.append(item)}}catch(e){status.textContent=e.message}}
 savedBox.append(name,button('save this layout',async()=>{try{await storage.saveLayout(name.value,state.settings);name.value='';await refresh();status.textContent='layout saved.'}catch(e){status.textContent=e.message}}),list);fields.append(savedBox);refresh();
 }
   else if(category==='typography'){for(const [label,key] of [['name font','nameFont'],['heading font','headingFont'],['body font','bodyFont']])field(label,key,'select',fonts);field('text color','ink','color');const details=node('details');details.append(node('summary','the little details.'));fields.append(details);for(const k of ['name','heading','body']){for(const [suffix,min,max] of [['Size',k==='name'?16:12,k==='name'?64:k==='heading'?36:24],['Weight',100,900],['Spacing',-3,8]]){field(k+' '+suffix.toLowerCase(),k+suffix,'range',[min,max]);details.append(fields.lastElementChild)}const l=node('label',k+' shadow');const cb=node('input');cb.type='checkbox';cb.checked=!!s[k+'Shadow'];cb.onchange=()=>set(k+'Shadow',cb.checked);l.append(cb);details.append(l)}fields.append(node('p','Font availability is pending asset and license verification.'))}
   else if(category==='backgrounds'){field('outer background','outer','color');field('section background','panel','color');field('background type','backgroundMode','select',['solid','gradient','checker','dots']);field('second color','backgroundSecond','color');field('gradient angle','backgroundAngle','range',[0,360])}
   else if(category==='profile photo'){field('shape','photoShape','select',['circle','rounded','square','oval','arch']);field('size','photoSize','range',[64,180]);field('frame','photoFrame','select',['none','solid','double','dotted','dashed']);field('frame color','photoFrameColor','color');field('frame thickness','photoFrameWidth','range',[0,8]);field('zoom','photoZoom','range',[100,180]);field('position','photoPosition','select',['center','top','bottom','left','right']);field('rotation','photoRotation','range',[-15,15])}
   else if(category==='borders'){field('style','borderStyle','select',['none','solid','dashed','dotted','double']);field('thickness','borderWidth','range',[0,8]);field('roundness','radius','range',[0,36]);field('color','accent','color')}
   else if(category==='shadows'){field('shadow','shadow','select',['none','soft','offset','glow']);field('color','shadowColor','color');field('blur','shadowBlur','range',[0,40]);field('intensity','shadowStrength','range',[0,100]);field('horizontal offset','shadowX','range',[-20,20]);field('vertical offset','shadowY','range',[-20,20])}
   else if(category==='opacity')field('section background opacity','opacity','range',[0,100]);
   else if(category==='music'){
 field('player design','player','select',MUSIC_PLAYERS);field('accent','musicAccent','color');field('background','musicBackground','color');field('size','musicSize','select',['small','medium','large']);field('placement','musicPlacement','select',['under name','own section','mini profile player']);field('preferred volume','musicVolume','range',[0,100]);
 for(const [key,label] of [['musicTitle','show song title'],['musicArtist','show artist'],['musicProgress','show progress'],['musicAnimate','animate player'],['musicLoop','loop song'],['musicAutoplay','request autoplay']]){const l=node('label',label);const cb=node('input');cb.type='checkbox';cb.checked=!!s[key];cb.onchange=()=>set(key,cb.checked);l.append(cb);fields.append(l)}
 fields.append(node('p','Visual preview only. Song selection and playback depend on provider support. Autoplay is never guaranteed.'));
 }else if(category==='sections'){
 const entries=normalizeSections(s.sections||DEFAULT_SECTIONS);
 const update=next=>{set('sections',normalizeSections(next));controls()};
 fields.append(button('single column',()=>set('columns',1)),button('two columns',()=>set('columns',2)));
 for(const entry of entries){const wrap=node('fieldset');wrap.append(node('legend',entry.title));const label=node('label','show section');const cb=node('input');cb.type='checkbox';cb.checked=entry.visible;cb.onchange=()=>update(entries.map(x=>x.id===entry.id?{...x,visible:cb.checked}:x));label.append(cb);wrap.append(label,button('move up',()=>update(moveSection(entries,entry.id,-1))),button('move down',()=>update(moveSection(entries,entry.id,1))));
 if(entry.kind==='custom'){const input=node('input');input.value=entry.title;input.maxLength=80;input.setAttribute('aria-label','section title');input.onchange=()=>update(entries.map(x=>x.id===entry.id?{...x,title:input.value}:x));wrap.append(input,button('remove section',()=>{if(confirm('Remove this section from the draft?'))update(entries.filter(x=>x.id!==entry.id))}));}
 fields.append(wrap)}
 fields.append(button('add section',()=>{if(entries.length<24)update([...entries,{id:'custom-'+crypto.randomUUID(),title:'untitled section.',kind:'custom',visible:true}])}),button('reset arrangement',()=>update(DEFAULT_SECTIONS)),node('p','Planned content types: '+CONTENT_TYPES.join(', ')+'. Content editing is not connected yet.'));
 }else if(category==='graphics'){
 const search=node('input');search.type='search';search.placeholder='search graphics';search.setAttribute('aria-label','search graphics');
 const results=node('div');const group=node('select');group.setAttribute('aria-label','collection');for(const c of GRAPHICS_CATALOG){const o=node('option',c.name);o.value=c.id;group.append(o)}
 function list(){results.replaceChildren();const q=search.value.toLowerCase();const collection=GRAPHICS_CATALOG.find(c=>c.id===group.value);for(const item of collection.styles.filter(x=>x.name.includes(q)))results.append(button(item.name+' · preview placeholder',()=>{const items=Array.isArray(get().graphics)?get().graphics:[];if(items.length>=30)return;set('graphics',[...items,normalizeGraphic({styleId:item.id})]);controls()}))}
 search.oninput=list;group.onchange=list;fields.append(node('p','Artwork is pending. These controls preview placement only.'),search,group,results);list();
 const items=Array.isArray(s.graphics)?s.graphics:[];
 items.forEach((item,i)=>{const wrap=node('fieldset');wrap.append(node('legend',GRAPHICS_CATALOG.flatMap(c=>c.styles).find(x=>x.id===item.styleId)?.name||'graphic'));for(const [key,opts] of [['placement',['under name','inside section','between sections']],['size',['small','medium','large']],['alignment',['left','center','right']],['sectionId',['0','1','2','3']]]){const label=node('label',key);const select=node('select');for(const v of opts){const o=node('option',v);o.value=v;select.append(o)}select.value=item[key]||opts[0];select.onchange=()=>set('graphics',items.map((g,j)=>j===i?normalizeGraphic({...g,[key]:select.value}):g));label.append(select);wrap.append(label)}wrap.append(button('remove',()=>{set('graphics',items.filter((_,j)=>j!==i));controls()}));fields.append(wrap)})
 }else fields.append(node('p','This category is not connected yet.'));
 }
 async function close(discard=false){
   if(busy)return;if(discard&&!confirm('Discard your unfinished styling draft?'))return;busy=true;
   try{await state.close({discard});d.close();d.remove()}catch(e){status.textContent=e.message;busy=false}
 }
 d.dataset.theme='dark';try{if(localStorage.getItem('siStudioTheme')==='light')d.dataset.theme='light'}catch{}const themeBtn=button(d.dataset.theme==='dark'?'light mode':'dark mode',()=>{d.dataset.theme=d.dataset.theme==='dark'?'light':'dark';themeBtn.textContent=d.dataset.theme==='dark'?'light mode':'dark mode';try{localStorage.setItem('siStudioTheme',d.dataset.theme)}catch{}});const topTools=node('div');topTools.className='siStudioTopTools';topTools.append(themeBtn,button('close',()=>close()));top.append(node('h2','make it yours.'),topTools);
 for(const c of categories)tabs.append(button(c,()=>{category=c;if(drawer.dataset.size==='collapsed')drawer.dataset.size='half';controls()}));
 actions.append(button('reset styling',()=>{if(confirm('Reset studio styling? Your existing profile content will not be deleted.')){state.replace({...state.settings,studioStyle:{...defaults}});controls()}}),button('undo',()=>{state.undo();controls()}),button('redo',()=>{state.redo();controls()}),button('discard',()=>close(true)),button('save draft',async()=>{try{await state.flush();status.textContent='draft saved.'}catch(e){status.textContent=e.message}}));
 d.addEventListener('cancel',e=>{e.preventDefault();close()});
 drawer.append(grip,tabs,fields,status,actions);body.append(preview,drawer);d.append(top,body);document.body.append(d);paint();controls();d.showModal();
}
