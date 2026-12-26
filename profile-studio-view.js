import {arrangePrimaryPosts,composeProfileLook} from './profile-look-composition.js';
import {customProfilePanel} from './profile-studio-custom.js';
import {createStudioMedia} from './profile-studio-media.js';
import {FONT_CATALOG,TYPOGRAPHY_DEFAULTS} from './profile-studio-fonts.js';
import {
  GRAPHICS_CATALOG, GRAPHIC_AESTHETICS, GRAPHIC_LIMIT, GRAPHIC_PLACEMENTS, getGraphicStyle, normalizeGraphic,
  profileGraphics, graphicArt, graphicSectionId, placeProfileGraphics, visibleGraphicSections
} from './profile-studio-graphics.js?v=graphics-305';
import {DEFAULT_SECTIONS,normalizeSections,moveSection,CONTENT_TYPES} from './profile-studio-sections.js?v=homepage-3';
import {PRESETS,LOOKS,MUSIC_PLAYERS} from './profile-studio-presets.js';
import {createStudioState} from './profile-studio-state.js';
import {createStudioStorage} from './profile-studio-storage.js';

function studioFailure(operation,error,message) {
 if(['localhost','127.0.0.1'].includes(location.hostname))console.error('Profile Studio: '+operation,error);
 return message;
}

const defaults={...TYPOGRAPHY_DEFAULTS,player:'vinyl record',musicAccent:'#a99c89',musicBackground:'#faf8f3',musicSize:'medium',musicProvider:'',musicId:'',musicSongName:'',musicArtistName:'',musicTitle:true,musicArtist:true,musicProgress:true,musicAnimate:true,musicLoop:true,musicAutoplay:false,musicVolume:40,musicPlacement:'own section',backgroundMode:'solid',backgroundScale:32,panelMode:'solid',panelSecond:'#d9c6c7',panelAngle:45,panelScale:32,backgroundSecond:'#d9c6c7',backgroundAngle:45,photoSize:96,photoFilter:'original',photoShadow:'none',photoShadowColor:'#a99c89',photoShadowBlur:12,photoZoom:100,photoPosition:'center',photoRotation:0,photoFrame:'solid',photoFrameWidth:1,photoFrameColor:'#a99c89',shadowColor:'#393630',shadowBlur:14,shadowStrength:20,shadowX:0,shadowY:4,outer:'#e3ded5',panel:'#faf8f3',ink:'#393630',accent:'#a99c89',nameFont:'Plus Jakarta Sans',headingFont:'DM Sans',bodyFont:'Urbanist',photoShape:'rounded',borderStyle:'solid',borderWidth:1,radius:12,shadow:'none',opacity:100};
const fonts=FONT_CATALOG.map(f=>f.name);
const webFonts=["Quicksand","Plus Jakarta Sans","Urbanist","DM Sans","Outfit","Nunito","Comfortaa","Manrope","Delius","Englebert","Sacramento","Parisienne","Playfair Display","Cormorant Garamond","Fraunces","Josefin Sans","Poppins","Jost","Coming Soon","Satisfy","Cookie","Space Grotesk","Didact Gothic","Short Stack","Mali","Gaegu","Gochi Hand","Delius Swash Caps","Balsamiq Sans","Sniglet","DynaPuff","Pacifico","Bree Serif","Courier Prime","Borel","Playpen Sans","Klee One","Yomogi","Kiwi Maru","Young Serif","Hachi Maru Pop","Shadows Into Light"];const requestedFonts=new Set();function loadStudioFont(name){if(!webFonts.includes(name)||requestedFonts.has(name))return;requestedFonts.add(name);const link=document.createElement('link');link.rel='stylesheet';const weighted={'Quicksand':'300;400;500;600;700','Plus Jakarta Sans':'200;300;400;500;600;700;800','Urbanist':'100;200;300;400;500;600;700;800;900','DM Sans':'100;200;300;400;500;600;700;800;900','Outfit':'100;200;300;400;500;600;700;800;900','Nunito':'200;300;400;500;600;700;800;900','Playfair Display':'400;500;600;700;800;900','Cormorant Garamond':'300;400;500;600;700','Fraunces':'100;200;300;400;500;600;700;800;900','DynaPuff':'400;500;600;700','Space Grotesk':'300;400;500;600;700','Poppins':'100;200;300;400;500;600;700;800;900','Josefin Sans':'100;200;300;400;500;600;700'}[name];link.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(name).replace(/%20/g,'+')+(weighted?':wght@'+weighted:'')+'&display=swap';link.onerror=()=>requestedFonts.delete(name);document.head.append(link)}
const wallpaperCatalog=[['linen','#e9e1d5','#c6b8a5','linen'],['rose garden','#f8e5e7','#b77e91','floral'],['midnight lace','#25212d','#65566f','lace'],['bubblegum','#f8d0e7','#db81b4','hearts'],['cloud nine','#dce6fa','#ffffff','clouds'],['retro rewind','#f5dfb9','#bd7950','groovy'],['notebook','#fff8e8','#d8c6b0','grid'],['pixel paradise','#e4d9fa','#a38bc9','checker'],['pearl dust','#f8f1e7','#cbbca9','dots'],['velvet night','#19151f','#63516e','gradient'],['wild thing','#e6c8a6','#895d48','leopard'],['celestial','#22243c','#b9b4e0','stars']];
function studioBackground(mode,a,b,angle=45,size=24,opacity=100){a=hex(a,'#faf8f3');b=hex(b,'#a99c89');size=clamp(size,8,96,24);const alpha=Math.round(clamp(opacity,0,100,100)*2.55).toString(16).padStart(2,'0');a+=alpha;b+=alpha;const tile=(v)=>v.replace(/\),(?=(?:linear|radial|repeating)-)/g,') 0 0 / '+size+'px '+size+'px,')+' 0 0 / '+size+'px '+size+'px '+a;switch(mode){case 'gradient':return 'linear-gradient('+clamp(angle,0,360,45)+'deg,'+a+','+b+')';case 'checker':return 'repeating-conic-gradient('+a+' 0% 25%,'+b+' 0% 50%) 0 0 / '+size+'px '+size+'px';case 'dots':return tile('radial-gradient('+b+' 1.5px,transparent 2px)');case 'stripes':return 'repeating-linear-gradient('+clamp(angle,0,360,45)+'deg,'+a+' 0 '+size/2+'px,'+b+' '+size/2+'px '+size+'px)';case 'grid':return tile('linear-gradient('+b+' 1px,transparent 1px),linear-gradient(90deg,'+b+' 1px,transparent 1px)');case 'linen':return tile('repeating-linear-gradient(0deg,'+b+' 0 1px,transparent 1px 4px),repeating-linear-gradient(90deg,'+b+' 0 1px,transparent 1px 5px)');case 'clouds':return tile('radial-gradient(ellipse at 25% 65%,'+b+' 0 20%,transparent 23%),radial-gradient(ellipse at 65% 50%,'+b+' 0 28%,transparent 31%)');case 'lace':return tile('radial-gradient(circle,transparent 36%,'+b+' 38% 42%,transparent 44%),radial-gradient(circle at 0 0,transparent 36%,'+b+' 38% 42%,transparent 44%)');case 'floral':return tile('radial-gradient(circle at 50% 25%,'+b+' 0 12%,transparent 14%),radial-gradient(circle at 25% 50%,'+b+' 0 12%,transparent 14%),radial-gradient(circle at 75% 50%,'+b+' 0 12%,transparent 14%),radial-gradient(circle at 50% 75%,'+b+' 0 12%,transparent 14%)');case 'groovy':return tile('repeating-radial-gradient(circle at 0 0,'+b+' 0 12%,transparent 13% 25%)');case 'leopard':return tile('radial-gradient(ellipse at 30% 30%,transparent 8%,'+b+' 10% 17%,transparent 19%),radial-gradient(ellipse at 75% 70%,transparent 9%,'+b+' 11% 19%,transparent 21%)');case 'hearts':case 'stars':{const shape=mode==='hearts'?'M12 21 C-8 8 6 -3 12 6 C18 -3 32 8 12 21Z':'M12 1 L15 9 23 12 15 15 12 23 9 15 1 12 9 9Z';const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="'+b.slice(0,7)+'" fill-opacity="'+clamp(opacity,0,100,100)/100+'" d="'+shape+'"/></svg>';return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'") 0 0 / '+size+'px '+size+'px '+a}default:return a}}

function musicSource(raw){try{const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password)return null;const host=u.hostname.toLowerCase();if(host==='open.spotify.com'){const m=u.pathname.match(/^\/(?:intl-[a-z]+\/)?track\/([A-Za-z0-9]{22})\/?$/);if(m)return {provider:'Spotify',id:m[1],embed:'https://open.spotify.com/embed/track/'+m[1]}}if(['www.youtube.com','youtube.com','m.youtube.com','youtu.be'].includes(host)){const id=host==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v')||u.pathname.match(/^\/shorts\/([^/]+)$/)?.[1];if(/^[A-Za-z0-9_-]{11}$/.test(id||''))return {provider:'YouTube',id,embed:'https://www.youtube-nocookie.com/embed/'+id}}if(host==='music.apple.com'&&/^\/[a-z]{2}\/album\//.test(u.pathname)&&/^\d+$/.test(u.searchParams.get('i')||''))return {provider:'Apple Music',id:u.pathname+'?i='+u.searchParams.get('i'),embed:'https://embed.music.apple.com'+u.pathname+'?i='+u.searchParams.get('i')};if(host==='soundcloud.com'&&/^\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\/?$/.test(u.pathname))return {provider:'SoundCloud',id:u.pathname,embed:'https://w.soundcloud.com/player/?url='+encodeURIComponent('https://soundcloud.com'+u.pathname)+'&auto_play=false'};return null}catch{return null}}
function savedMusicSource(s){if(s.musicProvider==='Spotify')return musicSource('https://open.spotify.com/track/'+s.musicId);if(s.musicProvider==='YouTube')return musicSource('https://youtu.be/'+s.musicId);if(s.musicProvider==='Apple Music')return musicSource('https://music.apple.com'+s.musicId);if(s.musicProvider==='SoundCloud')return musicSource('https://soundcloud.com'+s.musicId);return null}
function customSections(style) {
 if(Array.isArray(style.customSections))return style.customSections.filter(section=>section&&typeof section.id==='string').slice(0,8);
 return style.customHtml||style.customCss?[{id:'legacy',title:'custom section',html:style.customHtml||'',css:style.customCss||''}]:[];
}
const categories=['structure','colors','layouts','typography','backgrounds','profile photo','borders','shadows','opacity','graphics','sections','music','advanced'];
const node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
const button=(text,fn)=>{const b=node('button',text);b.type='button';b.onclick=fn;return b};
const hex=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f;
const clamp=(v,min,max,f)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):f;
const font=(v,f)=>fonts.includes(v)||['Century Gothic','Arial','Verdana','Trebuchet MS','Tahoma','Georgia','Palatino','Courier New','Allura','Patrick Hand','Caveat'].includes(v)?v:f;
function musicArt(name){const i=Math.max(0,MUSIC_PLAYERS.indexOf(name));const a=node('div');a.className='siMusicArt';a.dataset.design=String(i);a.setAttribute('aria-hidden','true');for(let j=0;j<5;j++)a.append(node('span'));if(i===5)a.append(node('b','♥'));if(i===7)a.append(node('b','▷'));if(i===8)a.append(node('b','♫'));return a}
export function cloneProfileSlots(slots={}) {
 const copies={};
 for(const [key,source] of Object.entries(slots)){
   if(!source)continue;
   const copy=source.cloneNode(true);
   for(const el of [copy,...copy.querySelectorAll('*')]){
     for(const attr of [...el.attributes])if(/^on/i.test(attr.name)||attr.name==='id'||attr.name==='autofocus')el.removeAttribute(attr.name);
     if(el.matches('iframe,script,object,embed,input[type=file]')){el.remove();continue}
     if(el.matches('a')){el.removeAttribute('href');el.removeAttribute('target')}
     if(el.matches('video,audio'))el.removeAttribute('autoplay');
     if(el.matches('button'))el.type='button';
   }
   if(key==='wall'){copy.removeAttribute('data-owner');copy.dataset.preview='1';}
   if(['actions','tabs','meta','wall','wallHeading','content','studioAction','musicAction','notice','extras','aboutExtras','stamps','feedLink','pinned','editIdentity','favoritesEdit'].includes(key))copy.inert=true;
   copies[key]=copy;
 }
 return copies;
}

const lookNavigation={
 minimal:[['feed','posts.'],['page','about.'],['photos','photos.'],['circle','circle.']],
 lovely:[['feed','diary.'],['photos','photos.'],['page','about.']],
 midnight:[['page','All'],['photos','Photos'],['feed','Posts']],
 throwback:[['page','home'],['feed','blog'],['photos','photos'],['circle','friends']],
 personal:[['page','Home'],['feed','Journal'],['photos','Photography'],['circle','My people']],
 hub:[['page','home.','welcome in'],['feed','posts.','my thoughts'],['photos','photos.','little moments'],['circle','circle.','my people']],
 cover:[['feed','posts.'],['page','about.'],['photos','photos.'],['circle','circle.']],
 words:[['page','The latest'],['feed','Journal'],['photos','Photos']],
 offline:[['feed','feed'],['page','about'],['photos','photos'],['circle','circle'],['answers','answers']],
 daydream:[['page','home.'],['feed','posts.'],['photos','photos.'],['circle','circle.']]
};
export function lookStartsWithPosts(look){return ['minimal','lovely','midnight','words','cover','offline','personal','hub','daydream','throwback'].includes(look);}
export function profileLookTab(look,route){return lookNavigation[look]?.find(tab=>tab[0]===route);}
function styleSharedControls(slots,look){
 const actions=slots.actions,tabs=slots.tabs;
 if(actions){
   actions.classList.remove('ahProfileButtons');actions.classList.add('siSharedActions');
   for(const el of [actions,...actions.querySelectorAll('button,summary,svg')]){
     el.removeAttribute('style');el.classList.remove('ahEditPage');
     if(el.tagName==='SUMMARY'){el.textContent='⋯';}if(el.tagName==='BUTTON'&&el.textContent.trim()==='make it yours.')el.classList.add('siPrimaryProfileAction');
   }
   actions.dataset.owner=String(actions.dataset.owner==='true'||!!actions.querySelector('[onclick="siOpenStudio()"]')||Array.from(actions.querySelectorAll('button')).some(el=>el.textContent.trim()==='edit profile.'));
 }
 if(tabs){
   const previous=tabs.querySelector('.siLookMore');
   if(previous){tabs.append(...previous.querySelectorAll('button[data-profile-route]'));previous.remove();}
   for(const shortcut of tabs.querySelectorAll('[data-look-shortcut]'))shortcut.remove();
   tabs.classList.remove('myshortcuts','profiletabs');tabs.classList.add('siSharedTabs');
   for(const el of [tabs,...tabs.querySelectorAll('button,small,svg')])el.removeAttribute('style');
   for(const [route,label,description] of lookNavigation[look]||[]){
     const button=tabs.querySelector('[data-profile-route="'+route+'"]');
     if(!button)continue;
     const caption=button.querySelector('small');
     if(caption)caption.textContent=label;
     button.setAttribute('aria-label',label);
     button.querySelector('.siLookTabHint')?.remove();
     if(description){const hint=node('span',description);hint.className='siLookTabHint';button.append(hint);}
     tabs.append(button);
   }
   const supplemental=[...tabs.children].filter(button=>button.dataset.profileRoute&&!profileLookTab(look,button.dataset.profileRoute));
   if(look&&supplemental.length){
     const more=node('details');more.className='siLookMore';
     const summary=node('summary','more.');
     if(supplemental.some(button=>button.classList.contains('active')))summary.setAttribute('aria-current','page');
     const items=node('div');items.className='siLookMoreItems';items.append(...supplemental);
     more.append(summary,items);tabs.append(more);
   }
 }
}

// Measure the Studio viewport without causing document scrolling.
function bindProfileDock(preview,live){
 preview._siIdentityObserver?.disconnect();
 if(live)return;
 const measure=()=>{if(preview.isConnected)preview.style.setProperty('--profile-viewport-height',preview.clientHeight+'px')};
 const resize=new ResizeObserver(measure);resize.observe(preview);
 preview._siIdentityObserver=resize;requestAnimationFrame(measure);
}

const uploadedFontLoads=new WeakMap();
function loadUploadedFont(media,path,family){
 let fonts=uploadedFontLoads.get(media);
 if(!fonts){fonts=new Map();uploadedFontLoads.set(media,fonts);}
 if(!fonts.has(path)){
   const loading=media.url(path).then(url=>new FontFace(family,'url('+JSON.stringify(url)+')').load())
     .then(face=>{document.fonts.add(face);})
     .catch(error=>{fonts.delete(path);throw error;});
   fonts.set(path,loading);
 }
 return fonts.get(path);
}

function validProfileImage(url){return typeof url==='string'&&/^(https:\/\/|data:image\/(?:jpeg|png|webp|gif);base64,)/i.test(url)}

function compactFavorites(section,details){
 if(!section||!details)return;
 const summary=details.querySelector('summary'),heading=section.querySelector('h3');
 if(!summary)return;
 let label=summary.querySelector('.ahTopFriendsTitle');
 if(!label){label=node('strong',heading?.textContent||'favorites.');label.className='ahTopFriendsTitle';summary.prepend(label)}
 if(heading){label.style.cssText=heading.style.cssText;heading.remove()}
 summary.querySelector('.ahTopFriendsLabel')?.remove();
 summary.querySelector('.siFavoritePeek')?.remove();
 const peek=node('span');peek.className='siFavoritePeek';peek.setAttribute('aria-hidden','true');
 for(const friend of Array.from(details.querySelectorAll('.ahTopFriendLink')).slice(0,4)){
   const bubble=node('span');bubble.className='siFavoritePeekAvatar';
   const photo=friend.querySelector('img');
   if(photo){const image=node('img');image.src=photo.src;image.alt='';bubble.append(image)}
   else bubble.textContent=(friend.querySelector('small')?.textContent||'?').trim().slice(0,1).toUpperCase();
   peek.append(bubble);
 }
 if(peek.childElementCount)summary.insertBefore(peek,summary.lastElementChild);
 section.classList.add('siCompactFavorites');
}


export async function openProfileStudio({client,userId,initial={},profile={},slots={},getPreviewWidth,onApply,startCategory='layouts',defaultStyle,previousStyle}){
 const storage=createStudioStorage(client,userId);const media=createStudioMedia(client,userId);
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
 let activeUploads=0;let fontTarget='nameFont',fontSearch='';let category=categories.includes(startCategory)?startCategory:'layouts',busy=false,graphicCollection='collection-1',graphicQuery='',graphicAesthetic='';
 let paintFrame=0;const schedulePaint=()=>{if(!paintFrame)paintFrame=requestAnimationFrame(()=>{paintFrame=0;if(d.isConnected)paint()})};const state=createStudioState(stateInitial,storage,()=>{schedulePaint();status.textContent='draft updated.';syncHistory()},e=>{status.textContent=studioFailure('autosave',e,'your draft couldn’t sync. try saving it again.')});
 const get=()=>({...defaults,...state.settings.studioStyle});
 const set=(key,value)=>state.replace({...state.settings,studioStyle:{...get(),[key]:value}},key);
 function mediaPreview(block){const wrap=node('div');wrap.style.cssText='display:grid;gap:6px;min-width:0';const paths=Array.isArray(block.paths)?block.paths.slice(0,6):[];let index=0;const show=()=>{wrap.replaceChildren();const list=block.layout==='slideshow'?paths.slice(index,index+1):paths;if(block.layout==='collage')wrap.style.gridTemplateColumns='repeat(2,minmax(0,1fr))';for(const path of list){const el=node(block.type==='video'?'video':'img');el.style.cssText='width:100%;max-height:320px;object-fit:contain;border-radius:8px';if(block.type==='video'){el.controls=true;el.preload='metadata'}else el.alt='section photo';wrap.append(el);media.url(path).then(url=>{if(el.isConnected)el.src=url}).catch(()=>{if(el.isConnected)el.replaceWith(node('small','media unavailable'))})}if(block.layout==='slideshow'&&paths.length>1)wrap.append(button('‹',()=>{index=(index+paths.length-1)%paths.length;show()}),button('›',()=>{index=(index+1)%paths.length;show()}))};show();return wrap}
 function uploadControl(kind,multiple,onDone,context){const input=node('input');input.type='file';input.accept=kind==='font'?'.woff2,font/woff2':kind==='image'?'image/jpeg,image/png,image/webp,image/gif':'video/mp4,video/webm';input.multiple=multiple;input.onchange=async()=>{if(busy)return;const destination=context?.();activeUploads++;input.disabled=true;status.textContent='uploading media…';try{const paths=[];for(const file of Array.from(input.files).slice(0,multiple?6:1))paths.push(await media.upload(file,kind));if(paths.length)onDone(paths,destination);status.textContent='media uploaded to private draft.'}catch(e){status.textContent=studioFailure('upload',e,kind==='font'?'Choose a valid WOFF2 font under 1 MB.':'that media couldn’t be uploaded. check the file and try again.')}finally{activeUploads--;input.disabled=false;input.value=''}};return input}
 function paint(){
   const renderSlots=cloneProfileSlots(slots);
   for(const name of ['actions','studioAction','editIdentity','favoritesEdit','musicAction','feedLink','wallHeading']){
     delete renderSlots[name];
   }
   for(const selector of ['.siFeedComposer','.siWriteToggle','.siWallComposer','.siActivityTools']){
     renderSlots.wall?.querySelectorAll(selector).forEach(el=>el.remove());
   }
   renderProfileDesign({preview,settings:get(),profile:{...profile,view:'page',ownerControls:false,showFavorites:false,customPreviewOff},media,mediaPreview,slots:renderSlots});
 }
 let sectionStyleTarget='',lookFilter='all',activeCustomSection='',customPreviewOff=false;
 async function resetToDefault(){
   if(busy||activeUploads)return;
   if(!confirm('Switch to the default layout? Your current design will be saved in your saved layouts. Your photo, bio, song, favorites, pinned posts and feed will stay. Publish when ready.'))return;
   busy=true;const old=state.settings;
   const backupName='before reset · '+new Date().toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
   const btns=Array.from(d.querySelectorAll('button,input,select,textarea'));const prev=btns.map(b=>b.disabled);btns.forEach(b=>b.disabled=true);
   try{
     await storage.saveLayout(backupName,old);
     if(saved&&JSON.stringify(old.studioStyle)!==JSON.stringify(base))await storage.saveLayout('published before reset · '+new Date().toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}),{...initial,studioStyle:base});
     const music=get();const next={...defaults,...(defaultStyle||initial.studioStyle||{}),plainDefault:true,defaultProfile:true,name:'default layout',wallpaperPath:'',backgroundMode:'solid',panelMode:'solid',graphics:[],sections:DEFAULT_SECTIONS,sectionStyles:{},sectionContent:{},columns:1,musicProvider:music.musicProvider,musicId:music.musicId,musicSongName:music.musicSongName,musicArtistName:music.musicArtistName};
     state.replace({...old,studioStyle:next});category='layouts';sectionStyleTarget='';preview.scrollTop=0;status.textContent='default layout selected · publish to apply.';
   }catch(e){status.textContent=studioFailure('reset layout',e,'couldn’t reset your layout. try again.')}
   finally{busy=false;btns.forEach((b,i)=>b.disabled=prev[i]);controls()}
 }
 const scrollByCategory=new Map();
 function controls(){
   fields.replaceChildren();for(const b of tabs.querySelectorAll('[data-category]'))b.setAttribute('aria-pressed',String(b.dataset.category===category));
   const s=get();
   function field(label,key,type,options){
     const explanations={photoSide:'Move the portrait around the profile header.',sidebarSide:'Choose where favorites and supporting content sit on wide screens.',postDisplay:'Change how existing posts are arranged.',postColumns:'Set the number of columns where space allows.',pageWidth:'Limit how wide the profile can grow on larger screens.',wallpaperPosition:'Choose which part of the image stays in view.',wallpaperFit:'Fill the page, show the whole image, or repeat it.',wallpaperOpacity:'Adjust how strongly the image shows over the page color.'};
     const l=node('label',label);const input=node(type==='select'?'select':'input');
     if(type==='select'){for(const v of options){const o=node('option',v);o.value=v;input.append(o)}}else{input.type=type;if(type==='range'){input.min=options[0];input.max=options[1];input.step=1}}
     input.value=s[key]??({photoSide:'left',sidebarSide:'below',postDisplay:'feed',postColumns:'2',pageWidth:900,wallpaperPosition:'center',wallpaperFit:'cover',wallpaperOpacity:100})[key]??'';input.onchange=()=>set(key,type==='range'?Number(input.value):input.value);if(type==='range'||type==='color')input.oninput=input.onchange;
     if(type==='range'){const value=node('span',String(input.value));value.className='siStudioRangeValue';const update=input.oninput;input.oninput=()=>{value.textContent=input.value;update()};l.append(value)}l.append(input);if(explanations[key])l.append(node('small',explanations[key]));fields.append(l);
   }
   if(category==='graphics'){fields.append(node('p','graphics. — coming soon.'));}
   else if(category==='advanced'){
     fields.append(node('h3','custom code.'));
     const safeMode=node('a','open profile in safe mode');const safeUrl=new URL(location.href);safeUrl.searchParams.set('safe-profile','1');safeMode.href=safeUrl.href;safeMode.target='_blank';safeMode.rel='noopener';fields.append(safeMode);
     fields.append(node('p','Each section has its own HTML and CSS. Changes update the preview and save to your private draft.'));
     const toggleCode=button(customPreviewOff?'show code in Studio preview':'hide code in Studio preview',()=>{
       customPreviewOff=!customPreviewOff;
       toggleCode.textContent=customPreviewOff?'show code in Studio preview':'hide code in Studio preview';
       toggleCode.setAttribute('aria-pressed',String(customPreviewOff));
       paint();
     });
     toggleCode.setAttribute('aria-pressed',String(customPreviewOff));
     fields.append(toggleCode);
     const sections=customSections(s);
     function update(next,group=''){state.replace({...state.settings,studioStyle:{...get(),customSections:next}},group);}
     for(const [index,section] of sections.entries()){
       const group=node('details');group.open=section.id===activeCustomSection||(!activeCustomSection&&index===0);
       const summary=node('summary',section.title||'untitled section');group.append(summary);
       group.name='si-studio-custom-sections';
       group.ontoggle=()=>{if(group.open)activeCustomSection=section.id;};
       const edit=(key,value)=>{
         update(customSections(get()).map(item=>item.id===section.id?{...item,[key]:value}:item),section.id+'-'+key);
       };
       const name=node('input');name.value=section.title||'';name.maxLength=60;name.setAttribute('aria-label','section name');
       name.oninput=()=>{edit('title',name.value);summary.textContent=name.value||'untitled section';};
       const nameLabel=node('label','section name');nameLabel.append(name);group.append(nameLabel);
       const feedback=node('p');feedback.setAttribute('role','status');
       function validate(){
         const current=customSections(get()).find(item=>item.id===section.id);
         if(!current)return;
         const notes=customProfilePanel(current.html,current.css).notes;
         feedback.textContent=notes.join(' ')||(current.html.trim()?'Preview ready.':'Add HTML to show this section.');
         feedback.dataset.warning=String(notes.length>0);
       }
       for(const [key,label] of [['html','HTML'],['css','CSS']]){
         const wrap=node('label',label),input=node('textarea');
         input.maxLength=2000;input.rows=5;input.spellcheck=false;input.value=section[key]||'';input.className='siCustomSource';
         const inspect=node('details'),colored=node('pre');
         inspect.className='siCustomSyntax';inspect.append(node('summary','syntax preview'),colored);
         const highlight=()=>{
           const tokens=key==='html'?/(<[^>]*>)/g:/([.#]?[a-z-]+(?=\s*[:{])|#[a-f0-9]{3,8}|[{};])/gi;
           colored.replaceChildren(...input.value.split(tokens).map((value,i)=>i%2?node('mark',value):document.createTextNode(value)));
         };
         highlight();
         input.oninput=()=>{edit(key,input.value);validate();highlight();};
         wrap.append(input);group.append(wrap,inspect);
       }
       function move(delta){
         const next=[...customSections(get())], target=index+delta;
         if(target<0||target>=next.length)return;
         [next[index],next[target]]=[next[target],next[index]];update(next);controls();
       }
       const up=button('move up',()=>move(-1)),down=button('move down',()=>move(1));
       up.disabled=index===0;down.disabled=index===sections.length-1;
       validate();
       group.append(feedback,up,down,button('reset code',()=>{
         if(confirm('Clear the code in this section?')){update(customSections(get()).map(item=>item.id===section.id?{...item,html:'',css:''}:item));controls();}
       }),button('remove section',()=>{
         if(confirm('Remove this custom section from your draft?')){update(customSections(get()).filter(item=>item.id!==section.id));controls();}
       }));
       fields.append(group);
     }
     const add=button('add custom section',()=>{
       const id=crypto.randomUUID();activeCustomSection=id;
       update([...customSections(get()),{id,title:'new section',html:'',css:''}]);controls();
     });
     add.disabled=sections.length>=8;fields.append(add);
   }else if(category==='structure'){
     field('profile photo position','photoSide','select',['left','right','center','banner']);
     field('sidebar position','sidebarSide','select',['below','left','right']);
     field('post display','postDisplay','select',['feed','cards','tiles','masonry','journal']);
     field('post columns','postColumns','select',['1','2','3']);
     field('page width','pageWidth','range',[480,1080]);
   }else if(category==='colors'){
     for(const [label,key] of [['profile accent','accent'],['body text','bodyColor'],['headings','headingColor'],['display name','nameColor'],['username','usernameColor'],['links','linkColor'],['buttons','buttonColor'],['borders','borderColor'],['page background','outer'],['section surface','panel']]){
       field(label,key,'color');
       const wrap=node('label',label+' HEX');const input=node('input');
       input.setAttribute('aria-label',label+' HEX');input.value=hex(s[key],defaults[key]||s.ink);input.pattern='#[0-9a-fA-F]{6}';input.maxLength=7;
       input.oninput=()=>{if(input.validity.valid&&input.value)set(key,input.value)};
       wrap.append(input,button('reset '+label,()=>{
         const look=LOOKS.find(item=>item.look===s.look);
         set(key,look?.[key]||defaults[key]||'');controls();
       }));fields.append(wrap);
     }
   }else if(category==='layouts'){

 const defaultButton=button('default layout.',resetToDefault);defaultButton.className='siDefaultLayoutButton';defaultButton.setAttribute('aria-label','Return to default layout');const defaultHint=node('small','Start fresh with Socialish’s original layout. Your previous design will be saved.');defaultHint.className='siDefaultLayoutHint';fields.append(defaultButton,defaultHint);
 const filter=node('select');filter.setAttribute('aria-label','filter looks');
 for(const group of ['all','simple','nostalgic','visual','expressive','interactive']){
   const option=node('option',group==='all'?'all looks':group);option.value=group;filter.append(option);
 }
 filter.value=lookFilter;filter.onchange=()=>{lookFilter=filter.value;controls()};
 const keep=node('input');keep.type='checkbox';
 const keepLabel=node('label','keep compatible colors and fonts');keepLabel.prepend(keep);
 const review=node('a','browse populated looks');review.href='./profile-design-review.html';review.target='_blank';review.rel='noopener';
 const gallery=node('div');gallery.className='siStudioPresetGallery';
 for(const look of LOOKS.filter(item=>lookFilter==='all'||item.group===lookFilter)){
   const tile=button('',()=>{
     const current=get();
     const compatible=keep.checked?Object.fromEntries(['outer','panel','ink','accent','nameFont','headingFont','bodyFont','nameColor','headingColor','bodyColor','usernameColor','linkColor','buttonColor','borderColor'].map(k=>[k,current[k]])):null;
     state.replace({...state.settings,studioStyle:{...current,...look,...compatible,plainDefault:false}});
     controls();
   });
   tile.setAttribute('aria-pressed',String(get().look===look.look));
   const label=node('strong',look.name+'.');const description=node('small',look.description);tile.append(label,description);gallery.append(tile);
 }
 fields.append(node('h3','choose a look.'),filter,keepLabel,review,gallery);
 for(const [label,design] of [['restore last published design',initial.studioStyle],['recover previous published version',previousStyle]]) {
   if(design)fields.append(button(label,()=>{
     if(!confirm('Replace this draft with the selected published design?'))return;
     state.replace({...state.settings,studioStyle:design});controls();
   }));
 }
 if(get().look)fields.append(button('reset to look defaults',()=>{
   const look=LOOKS.find(item=>item.look===get().look);
   if(!look||!confirm('Reset styling to the current look’s defaults?'))return;
   const current=get();
   state.replace({...state.settings,studioStyle:{...current,...look,nameColor:'',headingColor:'',bodyColor:'',usernameColor:'',linkColor:'',buttonColor:'',borderColor:''}});
   controls();
 }));
 const savedBox=node('div');savedBox.className='siSavedLayouts';savedBox.append(node('h3','your saved layouts.'));
 const name=node('input');name.placeholder='name your layout';name.maxLength=80;name.setAttribute('aria-label','layout name');
 const list=node('div');let layoutBusy=false;const saveLayoutBtn=button('save this layout',async()=>{if(layoutBusy||!name.value.trim())return;layoutBusy=true;saveLayoutBtn.disabled=true;try{await storage.saveLayout(name.value.trim(),state.settings);name.value='';await refresh();status.textContent='layout saved.'}catch(e){status.textContent=studioFailure('save layout',e,'couldn’t save that layout. try again.')}finally{layoutBusy=false;saveLayoutBtn.disabled=!name.value.trim()}});
 saveLayoutBtn.disabled=true;name.oninput=()=>saveLayoutBtn.disabled=layoutBusy||!name.value.trim();
 async function refresh(){list.replaceChildren(node('small','loading saved layouts…'));try{const rows=await storage.listLayouts();if(!list.isConnected)return;list.replaceChildren();const valid=rows.filter(row=>row.schema_version===1&&row.settings?.studioStyle);if(!valid.length)list.append(node('small','no saved layouts yet.'));for(const row of valid){const item=node('div');item.className='siSavedLayoutRow';const swatch=node('span');swatch.className='siSavedLayoutSwatch';swatch.style.background=hex(row.settings.studioStyle.outer,defaults.outer);swatch.style.borderColor=hex(row.settings.studioStyle.accent,defaults.accent);const load=button(row.name,()=>{if(busy||activeUploads||!confirm('Load this saved design into your draft? Your published profile will not change.'))return;state.replace({...state.settings,studioStyle:{...defaults,...row.settings.studioStyle}});controls();status.textContent='saved layout loaded into draft.'});load.className='siSavedLayoutName';const del=button('delete',async()=>{if(layoutBusy||!confirm('Delete this saved layout?'))return;layoutBusy=true;del.disabled=true;try{await storage.deleteLayout(row.id);await refresh()}catch(e){status.textContent=studioFailure('delete layout',e,'couldn’t delete that layout. try again.');del.disabled=false}finally{layoutBusy=false}});item.append(swatch,load,del);list.append(item)}}catch(e){list.replaceChildren(node('small','could not load saved layouts.'));status.textContent=studioFailure('load layouts',e,'couldn’t load your saved layouts. try again.')}}
 savedBox.append(name,saveLayoutBtn,list);fields.append(savedBox);refresh();
 }
   else if(category==='typography'){const picker=node('div');picker.className='siStudioFontPicker';let target=fontTarget;const targets=node('div');targets.className='siStudioFontTargets';const search=node('input');search.type='search';search.placeholder='search fonts';search.setAttribute('aria-label','search fonts');search.value=fontSearch;const gallery=node('div');gallery.className='siStudioFontGallery';function drawFonts(){gallery.replaceChildren();for(const name of fonts.filter(n=>n.toLowerCase().includes(search.value.toLowerCase()))){const available=webFonts.includes(name);if(available)loadStudioFont(name);const tile=button('',()=>{set(target,name);drawFonts()});tile.disabled=!available;tile.setAttribute('aria-pressed',String(get()[target]===name));const sample=node('span',target==='nameFont'?(profile.name||'your name.'):target==='headingFont'?'about me.':'a little about myself.');sample.style.fontFamily=available?'"'+name+'",sans-serif':'inherit';sample.className='siStudioFontSample';tile.append(sample,node('small',name+(available?'':' · pending')));gallery.append(tile)}}for(const [label,key] of [['name','nameFont'],['headings','headingFont'],['body','bodyFont']]){const b=button(label,()=>{target=key;fontTarget=key;for(const el of targets.children)el.setAttribute('aria-pressed',String(el===b));drawFonts()});b.setAttribute('aria-pressed',String(key===target));targets.append(b)}search.oninput=()=>{fontSearch=search.value;drawFonts()};picker.append(targets,search,gallery);fields.append(picker);drawFonts();
 const uploadLabel=node('label','upload a custom font');
 uploadLabel.className='siStudioFontUpload';
 uploadLabel.append(node('small','Choose a WOFF2 file under 1 MB. It applies to the selected name, heading, or body text.'));
 uploadLabel.append(uploadControl('font',false,(paths,destination)=>{
   const current=get();set('uploadedFonts',{...current.uploadedFonts,[destination]:paths[0]});controls();
 },()=>target));
 fields.append(uploadLabel);
 if(s.uploadedFonts?.[target])fields.append(button('remove uploaded font',()=>{
   const next={...get().uploadedFonts};delete next[target];set('uploadedFonts',next);controls();
 }));
 field('text color','ink','color');const details=node('details');details.append(node('summary','the little details.'));fields.append(details);for(const k of ['name','heading','body']){for(const [suffix,min,max] of [['Size',k==='name'?16:12,k==='name'?64:k==='heading'?36:24],['Weight',100,900],['Spacing',-3,8]]){field(k+' '+suffix.toLowerCase(),k+suffix,'range',[min,max]);details.append(fields.lastElementChild)}const l=node('label',k+' shadow');const cb=node('input');cb.type='checkbox';cb.checked=!!s[k+'Shadow'];cb.onchange=()=>set(k+'Shadow',cb.checked);l.append(cb);details.append(l)}fields.append(node('p','Some fonts have fewer available weights. Fonts marked pending require asset or license verification.'))}
   else if(category==='backgrounds'){fields.append(node('h3','your wallpaper.'),uploadControl('image',false,paths=>set('wallpaperPath',paths[0])),button('remove wallpaper',()=>set('wallpaperPath','')));
 if(s.wallpaperPath){
   field('wallpaper position','wallpaperPosition','select',['center','top','bottom','left','right']);
   field('wallpaper fit','wallpaperFit','select',['cover','contain','repeat']);
   field('wallpaper opacity','wallpaperOpacity','range',[0,100]);
 }
 const modes=['solid','gradient','checker','dots','stripes','grid','linen','floral','lace','hearts','clouds','groovy','leopard','stars'];for(const target of ['outer','panel']){const outer=target==='outer',prefix=outer?'background':'panel';fields.append(node('h3',outer?'outer page.':'inner sections.'));const gallery=node('div');gallery.className='siWallpaperGallery';for(const [name,a,b,mode] of wallpaperCatalog){const tile=button('',()=>{state.replace({...state.settings,studioStyle:{...get(),[target]:a,[prefix+'Second']:b,[prefix+'Mode']:mode}});controls()});const swatch=node('span');swatch.style.background=studioBackground(mode,a,b,45,32);tile.append(swatch,node('small',name));gallery.append(tile)}fields.append(gallery);field('base color',target,'color');field('style',prefix+'Mode','select',modes);field('second color',prefix+'Second','color');field('angle',prefix+'Angle','range',[0,360]);field('pattern scale',prefix+'Scale','range',[8,96]);if(outer)fields.append(node('small',s.wallpaperPath?'Uploaded wallpaper overrides the outer pattern. Remove it to show the pattern.':'Choose a pattern or upload your own wallpaper.'));}}
   else if(category==='profile photo'){field('shape','photoShape','select',['circle','rounded','square','oval','arch','soft rectangle','polaroid']);field('size','photoSize','range',[64,180]);field('frame','photoFrame','select',['none','solid','double','dotted','dashed','pearls','polaroid']);field('frame color','photoFrameColor','color');field('frame thickness','photoFrameWidth','range',[0,8]);field('zoom','photoZoom','range',[100,180]);field('position','photoPosition','select',['center','top','bottom','left','right']);field('rotation','photoRotation','range',[-15,15]);field('filter','photoFilter','select',['original','monochrome','vintage','soft','warm','cool','vivid']);field('photo shadow','photoShadow','select',['none','soft','glow','offset']);field('shadow color','photoShadowColor','color');field('shadow blur','photoShadowBlur','range',[0,40])}
   else if(['borders','shadows','opacity'].includes(category)){const scope=node('select');scope.setAttribute('aria-label','style scope');const all=node('option','all sections');all.value='';scope.append(all);for(const entry of normalizeSections(s.sections||DEFAULT_SECTIONS)){const opt=node('option',entry.title);opt.value=entry.id;scope.append(opt)}if(!Array.from(scope.options).some(o=>o.value===sectionStyleTarget))sectionStyleTarget='';scope.value=sectionStyleTarget;scope.onchange=()=>{sectionStyleTarget=scope.value;controls()};fields.append(scope);const target=scope.value;const settings={...s,...(target?s.sectionStyles?.[target]||{}:{})};const apply=(key,value)=>{if(!target){set(key,value);return}const current=get().sectionStyles||{};set('sectionStyles',{...current,[target]:{...(current[target]||{}),[key]:value}})};const control=(label,key,type,options)=>{const l=node('label',label);const input=node(type==='select'?'select':'input');if(type==='select'){for(const v of options){const o=node('option',v);o.value=v;input.append(o)}}else{input.type=type;if(type==='range'){input.min=options[0];input.max=options[1];input.step=1}}input.value=settings[key];const val=node('span',type==='range'?String(input.value):'');if(type==='range')l.append(val);input.onchange=()=>{if(type==='range')val.textContent=input.value;apply(key,type==='range'?Number(input.value):input.value)};if(type==='range'||type==='color')input.oninput=input.onchange;l.append(input);fields.append(l)};const specs=category==='borders'?[['style','borderStyle','select',['none','solid','dashed','dotted','double']],['thickness','borderWidth','range',[0,8]],['roundness','radius','range',[0,36]],['color','accent','color']]:category==='shadows'?[['shadow','shadow','select',['none','soft','offset','glow']],['color','shadowColor','color'],['blur','shadowBlur','range',[0,40]],['intensity','shadowStrength','range',[0,100]],['horizontal offset','shadowX','range',[-20,20]],['vertical offset','shadowY','range',[-20,20]]]:[['section background opacity','opacity','range',[0,100]]];for(const spec of specs)control(...spec);if(!target)fields.append(button('reset this category',()=>{const next={...get()};for(const spec of specs)next[spec[1]]=defaults[spec[1]];state.replace({...state.settings,studioStyle:next});controls()}));if(target)fields.append(button('use global settings',()=>{const current={...(get().sectionStyles||{})};const next={...(current[target]||{})};for(const spec of specs)delete next[spec[1]];current[target]=next;set('sectionStyles',current);controls()}));}
   else if(category==='music'){
 const gallery=node('div');gallery.className='siMusicGallery';for(const name of MUSIC_PLAYERS){const b=button('',()=>{set('player',name);controls()});b.setAttribute('aria-pressed',String(s.player===name));b.style.setProperty('--music-accent',hex(s.musicAccent,defaults.musicAccent));b.style.setProperty('--music-bg',hex(s.musicBackground,defaults.musicBackground));b.append(musicArt(name),node('small',name));gallery.append(b)}fields.append(gallery);const url=node('input');url.type='url';url.placeholder='paste a song link';url.setAttribute('aria-label','song link');const message=node('small',savedMusicSource(s)?'connected: '+s.musicProvider:'Spotify, YouTube, Apple Music or SoundCloud');fields.append(url,button('connect song',()=>{const source=musicSource(url.value.trim());if(!source){message.textContent='Use a supported individual song or video link.';return}state.replace({...state.settings,studioStyle:{...get(),musicProvider:source.provider,musicId:source.id}});controls()}),message,button('remove song',()=>{state.replace({...state.settings,studioStyle:{...get(),musicProvider:'',musicId:'',musicSongName:'',musicArtistName:''}});controls()}));field('song title','musicSongName','text');field('artist','musicArtistName','text');field('accent','musicAccent','color');field('background','musicBackground','color');field('size','musicSize','select',['small','medium','large']);field('placement','musicPlacement','select',['under name','own section','mini profile player']);field('preferred volume','musicVolume','range',[0,100]);
 for(const [key,label] of [['musicTitle','show song title'],['musicArtist','show artist'],['musicProgress','show progress'],['musicAnimate','animate player'],['musicLoop','loop song'],['musicAutoplay','request autoplay']]){const l=node('label',label);const cb=node('input');cb.type='checkbox';cb.checked=!!s[key];cb.onchange=()=>set(key,cb.checked);l.append(cb);fields.append(l)}
 fields.append(node('p','Playback uses the official provider player after tapping play. Availability, volume, looping and autoplay depend on provider support.'));
 }else if(category==='sections'){
 const entries=normalizeSections(s.sections||DEFAULT_SECTIONS);
 const update=next=>{set('sections',normalizeSections(next));controls()};
 fields.append(button('single column',()=>set('columns',1)),button('two columns',()=>set('columns',2)));
 for(const entry of entries){const wrap=node('fieldset');wrap.append(node('legend',entry.title));const label=node('label','show section');const cb=node('input');cb.type='checkbox';cb.checked=entry.visible;cb.onchange=()=>update(entries.map(x=>x.id===entry.id?{...x,visible:cb.checked}:x));label.append(cb);wrap.append(label,button('move up',()=>update(moveSection(entries,entry.id,-1))),button('move down',()=>update(moveSection(entries,entry.id,1))));
 if(entry.kind==='custom'){const input=node('input');input.value=entry.title;input.maxLength=80;input.setAttribute('aria-label','section title');input.onchange=()=>update(entries.map(x=>x.id===entry.id?{...x,title:input.value}:x));wrap.append(input,button('remove section',()=>{if(confirm('Remove this section from the draft?'))update(entries.filter(x=>x.id!==entry.id))}));}
 const blocks=Array.isArray(s.sectionContent?.[entry.id])?s.sectionContent[entry.id]:[];const updateBlocks=next=>{set('sectionContent',{...(get().sectionContent||{}),[entry.id]:next});controls()};if(entry.kind!=='wall'&&entry.kind!=='music'){const contentBox=node('div');contentBox.className='siSectionContentEditor';for(const [i,block] of blocks.entries()){const item=node('div');item.append(node('small',block.type));if(['photos','video'].includes(block.type)){item.append(node('small',(block.paths||[]).length+' uploaded'));if(block.type==='photos'){const layout=node('select');for(const v of ['single','collage','slideshow']){const opt=node('option',v);opt.value=v;layout.append(opt)}layout.value=block.layout||'collage';layout.onchange=()=>updateBlocks((get().sectionContent?.[entry.id]||[]).map((x,j)=>j===i?{...x,layout:layout.value}:x));item.append(layout)}}else if(block.type!=='divider'){const input=node('textarea');input.value=block.text||'';input.maxLength=1500;input.setAttribute('aria-label',block.type+' content');input.oninput=()=>{const current=get().sectionContent?.[entry.id]||[];set('sectionContent',{...(get().sectionContent||{}),[entry.id]:current.map((x,j)=>j===i?{...x,text:input.value}:x)})};item.append(input)}const itemActions=node('div');itemActions.className='siStudioItemActions';const moveItem=direction=>{const current=[...(get().sectionContent?.[entry.id]||[])];const next=i+direction;if(next<0||next>=current.length)return;[current[i],current[next]]=[current[next],current[i]];updateBlocks(current)};const up=button('↑',()=>moveItem(-1));up.disabled=i===0;up.setAttribute('aria-label','move item up');const down=button('↓',()=>moveItem(1));down.disabled=i===blocks.length-1;down.setAttribute('aria-label','move item down');itemActions.append(up,down,button('remove item',()=>updateBlocks((get().sectionContent?.[entry.id]||[]).filter((_,j)=>j!==i))));item.append(itemActions);contentBox.append(item)}const type=node('select');type.setAttribute('aria-label','content type');for(const t of ['text','quote','link','little details','divider']){const opt=node('option',t);opt.value=t;type.append(opt)}const addItem=button('add content',()=>{const current=get().sectionContent?.[entry.id]||[];if(current.length<12)updateBlocks([...current,{type:type.value,text:''}])});addItem.disabled=blocks.length>=12;contentBox.append(type,addItem,node('small',blocks.length+' / 12 items'));contentBox.append(node('small','add photos (up to six)'),uploadControl('image',true,paths=>{const current=get().sectionContent?.[entry.id]||[];if(current.length<12)updateBlocks([...current,{type:'photos',paths,layout:paths.length>1?'collage':'single'}])}),node('small','add video'),uploadControl('video',false,paths=>{const current=get().sectionContent?.[entry.id]||[];if(current.length<12)updateBlocks([...current,{type:'video',paths}])}));wrap.append(contentBox)}
 fields.append(wrap)}
 fields.append(button('add section',()=>{if(entries.length<24)update([...entries,{id:'custom-'+crypto.randomUUID(),title:'untitled section.',kind:'custom',visible:true}])}),button('reset arrangement',()=>update([...DEFAULT_SECTIONS.map(x=>entries.find(e=>e.id===x.id)||x),...entries.filter(e=>!DEFAULT_SECTIONS.some(x=>x.id===e.id))])),node('p','Media stays private until you publish your profile.'));
 }else if(category==='graphics'){
   const search = node('input');
   search.type = 'search';
   search.placeholder = 'search graphics';
   search.setAttribute('aria-label', 'search graphics');
   const results = node('div');
   results.className = 'siGraphicGallery';
   const group = node('select');
   group.setAttribute('aria-label', 'collection');
   for (const collection of GRAPHICS_CATALOG) {
     const option = node('option', collection.name);
     option.value = collection.id;
     group.append(option);
   }

   const aesthetic = node('select');
   aesthetic.setAttribute('aria-label', 'aesthetic');
   for (const name of ['', ...GRAPHIC_AESTHETICS]) {
     const option = node('option', name || 'all aesthetics');
     option.value = name;
     aesthetic.append(option);
   }
   aesthetic.value = graphicAesthetic;
   group.value = graphicCollection;
   search.value = graphicQuery;
   function list() {
     graphicCollection = group.value;
     graphicQuery = search.value;
     graphicAesthetic = aesthetic.value;
     results.replaceChildren();
     const query = graphicQuery.trim().toLowerCase();
     const collection = GRAPHICS_CATALOG.find(collection => collection.id === graphicCollection);
     const matches = collection.styles.filter(style =>
       (!graphicAesthetic || style.aesthetic === graphicAesthetic) &&
       [style.name, style.text].some(value => value?.toLowerCase().includes(query))
     );
     if (!matches.length) {
       const empty = node('small', 'no graphics match these filters.');
       empty.setAttribute('role', 'status');
       results.append(empty);
     }
     for (const item of matches) {
       const tile = button('', () => {
         const items = profileGraphics(get().graphics);
         if (items.length >= GRAPHIC_LIMIT) return;
         set('graphics', [...items, normalizeGraphic({styleId: item.id, animated: item.animated})]);
         controls();
       });
       tile.append(graphicArt({styleId: item.id}, {gallery: true}), node('small', item.name));
       results.append(tile);
     }
   }
   search.oninput = list;
   group.onchange = list;
   aesthetic.onchange = list;
   const filters = node('div');
   filters.className = 'siGraphicFilters';
   filters.append(search, group, aesthetic);
   fields.append(filters, results);
   list();

   const items = profileGraphics(s.graphics);
   const sections = visibleGraphicSections(s.sections);
   items.forEach((item, index) => {
     const style = getGraphicStyle(item.styleId);
     const wrap = node('fieldset');
     wrap.append(node('legend', style.name));
     const update = (key, value) => set('graphics', profileGraphics(get().graphics).map((graphic, position) =>
       position === index ? normalizeGraphic({...graphic, [key]: value}) : graphic
     ));
     const sectionOptions = sections.map(({id, title}) => [id, title]);
     const sectionId = graphicSectionId(item, sections);
     if (sectionId && !sections.some(section => section.id === sectionId)) {
       sectionOptions.unshift([sectionId, 'hidden section']);
     }
     const selectFields = [
       ['placement', GRAPHIC_PLACEMENTS],
       ['size', ['small', 'medium', 'large']],
       ['alignment', ['left', 'center', 'right']],
       ['sectionId', sectionOptions, 'section', sectionId]
     ];
     if (style.alternate) {
       selectFields.push(['variant', [['original', 'original'], ['alternate', 'soft tones']], 'color', item.variant || 'original']);
     }
     for (const [key, options, title = key, value = item[key]] of selectFields) {
       const label = node('label', title);
       const select = node('select');
       select.setAttribute('aria-label', title);
       for (const option of options) {
         const [id, title] = Array.isArray(option) ? option : [option, option];
         const element = node('option', title);
         element.value = id;
         select.append(element);
       }
       select.disabled = !options.length;
       if (value) select.value = value;
       select.onchange = () => update(key, select.value);
       label.append(select);
       wrap.append(label);
     }
     if (style.editable) {
       const input = node('input');
       input.maxLength = 120;
       input.placeholder = 'your words';
       input.value = item.text;
       input.setAttribute('aria-label', 'graphic text');
       input.onchange = () => update('text', input.value);
       wrap.append(input);
     }
     if (style.animated) {
       const label = node('label', 'animate');
       const toggle = node('input');
       toggle.type = 'checkbox';
       toggle.checked = item.animated;
       toggle.onchange = () => update('animated', toggle.checked);
       label.append(toggle);
       wrap.append(label);
     }
     wrap.append(button('remove', () => {
       set('graphics', profileGraphics(get().graphics).filter((_, position) => position !== index));
       controls();
     }));
     fields.append(wrap);
   });
 }else fields.append(node('p','This category is not connected yet.'));
 }
 async function close(discard=false){
   if(busy)return;if(activeUploads){status.textContent='wait for uploads to finish first.';return}if(discard&&!confirm('Discard your unfinished styling draft?'))return;busy=true;
   try{await state.close({discard});d.close();d.remove();cleanupViewport()}catch(e){status.textContent=studioFailure('close studio',e,'your draft changes are still here. try closing again.');busy=false}
 }
 d.dataset.theme='dark';try{if(localStorage.getItem('siStudioTheme')==='light')d.dataset.theme='light'}catch{}const themeBtn=button(d.dataset.theme==='dark'?'light mode':'dark mode',()=>{d.dataset.theme=d.dataset.theme==='dark'?'light':'dark';themeBtn.textContent=d.dataset.theme==='dark'?'light mode':'dark mode';try{localStorage.setItem('siStudioTheme',d.dataset.theme)}catch{}});const topTools=node('div');topTools.className='siStudioTopTools';const visitorBtn=button('full preview',()=>{const enabled=d.dataset.visitorPreview!=='true';d.dataset.visitorPreview=String(enabled);visitorBtn.textContent=enabled?'back to editing':'full preview';visitorBtn.setAttribute('aria-pressed',String(enabled));drawer.inert=enabled;preview.scrollTop=0;});visitorBtn.setAttribute('aria-pressed','false');topTools.append(themeBtn,visitorBtn,button('close',()=>close()));top.append(node('h2','make it yours.'),topTools);
 const labels={structure:'page structure & posts',colors:'colors & surfaces',layouts:'layouts',typography:'typography',backgrounds:'backgrounds','profile photo':'profile card',borders:'borders',shadows:'shadows',opacity:'transparency',graphics:'graphics',sections:'profile sections',music:'music player',advanced:'advanced HTML / CSS'};
 function selectCategory(next){
   scrollByCategory.set(category,fields.scrollTop);category=next;
   if(drawer.dataset.size==='collapsed')drawer.dataset.size='half';
   controls();fields.scrollTop=scrollByCategory.get(category)||0;
   for(const control of tabs.querySelectorAll('[data-category]'))control.setAttribute('aria-pressed',String(control.dataset.category===category));
 }
 const tools=node('details');tools.className='siStudioTools';tools.append(node('summary','all design tools'));
 const search=node('input');search.type='search';search.placeholder='search design tools';search.setAttribute('aria-label','search design tools');
 const full=node('div');full.className='siStudioToolGrid';
 for(const key of categories){
   if(key==='graphics'){full.append(node('small','graphics. — coming soon.'));continue;}
   const control=button(labels[key],()=>selectCategory(key));control.dataset.category=key;full.append(control);
 }
 search.oninput=()=>{const q=search.value.trim().toLowerCase();for(const control of full.children)control.hidden=!control.textContent.includes(q)};
 tools.append(search,full);
 const quick=node('div');quick.className='siStudioToolGrid';quick.setAttribute('aria-label','quick edit');
 for(const [key,label] of [['layouts','layout'],['colors','accent color'],['typography','fonts'],['backgrounds','background'],['structure','post style']]){
   const control=button(label,()=>selectCategory(key));control.dataset.category=key;control.setAttribute('aria-pressed',String(key===category));quick.append(control);
 }
 tabs.append(quick,tools);
 const undoBtn=button('undo',()=>{state.undo();controls()}),redoBtn=button('redo',()=>{state.redo();controls()});function syncHistory(){undoBtn.disabled=!state.canUndo;redoBtn.disabled=!state.canRedo}syncHistory();actions.append(button('default layout',resetToDefault),undoBtn,redoBtn,button('discard',()=>close(true)),button('save draft',async()=>{try{await state.flush();status.textContent='draft saved.'}catch(e){status.textContent=studioFailure('save draft',e,'your draft couldn’t save. try again.')}}));
 if(typeof onApply==='function')actions.append(button('publish profile',async()=>{if(busy)return;if(activeUploads){status.textContent='wait for uploads to finish first.';return}if(!confirm('Publish this design to your profile?'))return;busy=true;const buttons=Array.from(d.querySelectorAll('button,input,select,textarea'));const previous=buttons.map(x=>x.disabled);buttons.forEach(x=>x.disabled=true);try{await state.flush();await onApply(state.settings.studioStyle);status.textContent='profile design published.'}catch(e){status.textContent=studioFailure('publish',e,e.code==='22023'?'check custom code for unsupported HTML or CSS. your draft is still here.':'your design couldn’t publish. your draft is still here.')}finally{busy=false;buttons.forEach((x,i)=>x.disabled=previous[i])}}));
 d.addEventListener('cancel',e=>{e.preventDefault();close()});
 const viewport=window.visualViewport;const syncViewport=()=>{const width=typeof getPreviewWidth==='function'?getPreviewWidth():0;if(width>0)preview.style.setProperty('--si-published-width',width+'px');if(!viewport)return;d.style.setProperty('--si-visible-height',Math.round(viewport.height)+'px');d.style.setProperty('--si-visible-top',Math.round(viewport.offsetTop)+'px')};const cleanupViewport=()=>{viewport?.removeEventListener('resize',syncViewport);viewport?.removeEventListener('scroll',syncViewport);if(paintFrame)cancelAnimationFrame(paintFrame);preview._siIdentityObserver?.disconnect()};viewport?.addEventListener('resize',syncViewport);viewport?.addEventListener('scroll',syncViewport);d.addEventListener('close',cleanupViewport,{once:true});syncViewport();drawer.append(grip,tabs,fields,status);body.append(preview,drawer);d.append(top,body,actions);document.body.append(d);paint();controls();if(saved)status.textContent='saved draft restored · may differ from published profile.';d.showModal();
}

// Readable controls over personalized palettes, without modifying the saved colors.
function controlPalette(panel,ink,accent){
 const lum=raw=>{const v=hex(raw,'#151518').slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2]};
 const ratio=(a,b)=>{const p=lum(a),q=lum(b);return (Math.max(p,q)+.05)/(Math.min(p,q)+.05)};
 const contrast=c=>ratio(c,'#151518')>=ratio(c,'#ffffff')?'#151518':'#ffffff';
 const controlInk=ratio(panel,ink)>=4.5?ink:contrast(panel);
 return {ink:controlInk,accent:ratio(panel,accent)>=4.5?accent:controlInk,send:contrast(accent)};
}
function renderProfileDesign({preview,settings,profile={},media,mediaPreview,live=false,slots={}}){
   const s={...defaults,...settings};[s.nameFont,s.headingFont,s.bodyFont].forEach(loadStudioFont);preview.replaceChildren();preview.dataset.wallpaperPath=s.wallpaperPath||'';preview.style.background=studioBackground(s.backgroundMode,s.outer,s.backgroundSecond,s.backgroundAngle,s.backgroundScale);
   const mock=node('div');mock.className='siStudioMock siHomepageLayout';mock.dataset.defaultProfile=String(!!s.defaultProfile);mock.style.setProperty('--preset-outer',hex(s.outer,defaults.outer));mock.style.setProperty('--profile-portrait-column',clamp(s.photoSize,64,180,96)+16+'px');mock.dataset.preset=PRESETS.some(p=>p.name===s.name)?s.name:'custom';mock.style.setProperty('--preset-accent',hex(s.accent,defaults.accent));mock.style.setProperty('--preset-panel',hex(s.panel,defaults.panel));mock.style.setProperty('--shared-ink',hex(s.ink,defaults.ink));const controls=controlPalette(hex(s.panel,defaults.panel),hex(s.ink,defaults.ink),hex(s.accent,defaults.accent));mock.style.setProperty('--si-control-ink',controls.ink);mock.style.setProperty('--si-control-accent',controls.accent);mock.style.setProperty('--si-send-ink',controls.send);mock.style.setProperty('--ah-lt-muted','color-mix(in srgb,var(--shared-ink) 72%,var(--preset-panel))');mock.style.setProperty('--ah-lt-ink','var(--shared-ink)');mock.style.setProperty('--profile-radius',clamp(s.radius,0,36,12)+'px');mock.style.setProperty('--profile-border',clamp(s.borderWidth,0,8,1)+'px '+(['none','solid','dashed','dotted','double'].includes(s.borderStyle)?s.borderStyle:'solid')+' '+hex(s.accent,defaults.accent));mock.style.color=hex(s.ink,defaults.ink);mock.style.fontFamily=font(s.bodyFont,defaults.bodyFont)+', sans-serif';mock.style.fontSize=clamp(s.bodySize,12,24,14)+'px';mock.style.fontWeight=clamp(s.bodyWeight,100,900,400);mock.style.letterSpacing=clamp(s.bodySpacing,-3,8,0)+'px';mock.style.textShadow=s.bodyShadow?'1px 2px 3px #0004':'none';
   const profileName=profile.name||'your name.';const title=node('h2',profileName.endsWith('.')?profileName:profileName+'.');{const chars=[...profileName.replace(/\.+$/,'')];const last=node('span',chars.pop()||'');if(s.defaultProfile)last.className='siHomepageTilt';const dot=node('span','.');dot.className='siHomepageDot';title.replaceChildren(document.createTextNode(chars.join('')),last,dot);title.setAttribute('aria-label',profileName.endsWith('.')?profileName:profileName+'.')}title.style.fontFamily=font(s.nameFont,defaults.nameFont)+', sans-serif';title.style.fontSize=clamp(s.nameSize,16,64,34)+'px';title.style.fontWeight=clamp(s.nameWeight,100,900,700);title.style.letterSpacing=clamp(s.nameSpacing,-3,8,0)+'px';title.style.textShadow=s.nameShadow?'1px 2px 3px #0004':'none';const hero=node('div');hero.className='siStudioHero';const heroText=node('div');heroText.className='siProfileHeroText siGraphicIdentity';heroText.append(title);hero.append(heroText);mock.append(hero);
   {const frame=node('div');frame.className='siStudioPortrait';const size=clamp(s.photoSize,64,180,96);const shape=({circle:'50%',oval:'50%',arch:'48% 48% 8px 8px',square:'0',rounded:'14px','soft rectangle':'24px'})[s.photoShape]||'8px';frame.style.cssText='display:inline-flex;align-items:center;justify-content:center;overflow:hidden;box-sizing:border-box;max-width:100%;flex-shrink:0';frame.style.setProperty('--si-portrait-size',size+'px');frame.style.width=size+'px';const photoRatio=s.photoShape==='oval'||s.photoShape==='arch'?1.25:s.photoShape==='soft rectangle'?.8:1;frame.style.aspectRatio='1 / '+(s.defaultProfile&&s.photoShape==='rounded'?1.095:photoRatio);frame.style.borderRadius=shape;frame.style.transform='rotate('+clamp(s.photoRotation,-15,15,0)+'deg)';const color=hex(s.photoFrameColor,defaults.photoFrameColor);const width=clamp(s.photoFrameWidth,0,8,1);frame.style.border=width+'px '+(['none','solid','double','dotted','dashed'].includes(s.photoFrame)?s.photoFrame:s.photoFrame==='pearls'?'dotted':'solid')+' '+color;if(s.photoFrame==='polaroid'){frame.style.borderWidth=width+'px '+width+'px '+Math.max(10,width*3)+'px';frame.style.background=color}const shadowColor=hex(s.photoShadowColor,defaults.photoShadowColor);const blur=clamp(s.photoShadowBlur,0,40,12);frame.style.boxShadow=({soft:'0 4px '+blur+'px '+shadowColor+'88',glow:'0 0 '+blur+'px '+shadowColor,offset:'4px 4px 0 '+shadowColor})[s.photoShadow]||'none';if(validProfileImage(profile.avatar)){const img=node('img');img.src=profile.avatar;img.alt='profile photo';img.style.cssText='width:100%;height:100%;object-fit:cover;display:block';img.style.objectPosition=['center','top','bottom','left','right'].includes(s.photoPosition)?s.photoPosition:'center';img.style.transform='scale('+clamp(s.photoZoom,100,180,100)/100+')';img.style.filter=({monochrome:'grayscale(1)',vintage:'sepia(.55) saturate(.85)',soft:'contrast(.85) brightness(1.1)',warm:'sepia(.2) saturate(1.25)',cool:'hue-rotate(12deg) saturate(.8)',vivid:'saturate(1.5) contrast(1.1)'})[s.photoFilter]||'none';frame.append(img)}else{frame.classList.add('siHomepageInitial');frame.style.background='color-mix(in srgb,var(--preset-panel) 90%,var(--shared-ink))';frame.append(node('span',Array.from(profileName)[0]?.toUpperCase()||'?'))}hero.append(frame)}
   const sectionGrid=node('div');sectionGrid.className='siStudioSectionGrid';if(s.columns===2)sectionGrid.dataset.columns='2';mock.append(sectionGrid);
   const graphics = profileGraphics(s.graphics);
   const graphicSections = normalizeSections(s.sections).filter(section=>section.visible);
   for(const entry of graphicSections){if(entry.kind==='about'&&profile.hideAbout||entry.kind==='music'&&profile.hideMusic||entry.kind==='favorites'&&(profile.hideFriends||live&&!slots.favorites&&!profile.showFavorites))continue;if(entry.kind==='wall'&&profile.view!=='feed'&&!profile.sampleLook&&!(lookStartsWithPosts(s.look)&&slots.wall))continue;if(entry.kind==='pinned'&&!slots.pinned)continue;if(entry.kind==='about'&&!profile.bio&&!slots.aboutExtras&&!(s.sectionContent?.[entry.id]?.length))continue;const heading=entry.title;const content=({about:profile.bio||'no bio yet.',music:'your profile song.',favorites:profile.friendCaption||'your favorite people.',wall:'wall posts are not shown in this draft preview.',pinned:'pin a special wall post to keep it here.'})[entry.kind]||'this section is optional! give it your own name, add text, photos, graphics & more, or remove it from your page completely.';
     const section=node('section');const h=node('h3',heading);h.style.fontFamily=font(s.headingFont,defaults.headingFont)+', sans-serif';h.style.fontSize=clamp(s.headingSize,12,36,18)+'px';h.style.fontWeight=clamp(s.headingWeight,100,900,600);h.style.letterSpacing=clamp(s.headingSpacing,-3,8,0)+'px';h.style.textShadow=s.headingShadow?'1px 2px 3px #0004':'none';
     const style={...s,...(s.sectionStyles?.[entry.id]||{})};section.style.setProperty('--homepage-card-bg',hex(style.panel,defaults.panel));section.style.background=studioBackground(style.panelMode,style.panel,style.panelSecond,style.panelAngle,style.panelScale,style.opacity);
     section.style.border=clamp(style.borderWidth,0,8,1)+'px '+(['none','solid','dashed','dotted','double'].includes(style.borderStyle)?style.borderStyle:'solid')+' '+hex(style.accent,defaults.accent);
     section.style.borderRadius=clamp(style.radius,0,36,12)+'px';section.style.boxShadow=({soft:'0 4px 14px #0002',offset:'4px 4px 0 '+hex(style.accent,defaults.accent),glow:'0 0 16px '+hex(style.accent,defaults.accent)+'88'})[style.shadow]||'none';
     if(style.shadow!=='none'){const c=hex(style.shadowColor,defaults.shadowColor)+Math.round(clamp(style.shadowStrength,0,100,20)*2.55).toString(16).padStart(2,'0');section.style.boxShadow=(style.shadow==='glow'?0:clamp(style.shadowX,-20,20,0))+'px '+(style.shadow==='glow'?0:clamp(style.shadowY,-20,20,4))+'px '+(style.shadow==='offset'?0:clamp(style.shadowBlur,0,40,14))+'px '+c;}section.append(h);if(slots[entry.kind])section.append(slots[entry.kind]);else if(entry.kind==='favorites'&&profile.showFavorites){const details=node('details');details.className='ahOwnTopFriends';const summary=node('summary');const label=node('strong',profile.friendTitle||'favorites.');label.className='ahTopFriendsTitle';summary.append(label,node('span','›'));details.append(summary,node('p',profile.favoritesLoading?'loading favorites…':'no favorites yet.'));section.append(details)}else if(entry.kind!=='custom'&&entry.kind!=='music'&&(!live||entry.kind==='about')){const copy=node('p',content);if(entry.kind==='about'&&!profile.bio)copy.className='siHomepageEmpty';section.append(copy)}const blocks=Array.isArray(s.sectionContent?.[entry.id])?s.sectionContent[entry.id]:[];for(const block of blocks){if(['photos','video'].includes(block.type)){section.append(mediaPreview(block));continue}if(block.type==='divider'){section.append(node('hr'));continue}const el=node(block.type==='quote'?'blockquote':'p',block.text||'');el.className='siSectionContentBlock';if(block.type==='link'){try{const u=new URL(block.text);if(['https:','http:'].includes(u.protocol)){const link=node('a',u.href);link.href=u.href;link.target='_blank';link.rel='noopener noreferrer';el.replaceChildren(link)}}catch{}}section.append(el)}if(entry.kind==='custom'){
 const hasGraphics=graphics.some(g=>graphicSectionId(g,graphicSections)===entry.id);
 if(!blocks.length&&!hasGraphics)continue;
 if(live&&profile.ownerControls&&slots.editIdentity){const edit=button('',()=>{slots.editSection?.(entry.id)});edit.className='siHomePencil';edit.setAttribute('aria-label','Edit '+entry.title);edit.title='Edit section';edit.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m4 16-1 5 5-1L21 7l-4-4ZM15 5l4 4"/></svg>';const row=node('div');row.className='siHomeSectionHead';h.before(row);row.append(h,edit)}
}if(entry.kind==='music'){if(profile.hideMusic===true)continue;const source=savedMusicSource(s)||(!s.musicProvider?musicSource(profile.songUrl||''):null);const songName=s.musicSongName||(!s.musicProvider?profile.songTitle:'');if(!source&&!songName){if(!slots.musicAction||s.look)continue;const empty=node('div');empty.className='siHomepageMusicEmpty';const note=node('span','♫');note.className='siHomepageMusicNote';const info=node('span');info.append(node('strong','no song yet.'));if(slots.musicAction)info.append(slots.musicAction);empty.append(note,info);section.append(empty)}else{const player=node('div');player.className='siStudioMusicMock';player.style.cssText='padding:12px;border-radius:12px;border:1px solid '+hex(s.musicAccent,defaults.musicAccent)+';background:'+hex(s.musicBackground,defaults.musicBackground)+';color:'+hex(s.ink,defaults.ink);player.style.setProperty('--music-player-width',({small:'180px',medium:'350px',large:'100%'})[s.musicSize]||'350px');player.style.maxWidth='100%';player.dataset.player=String(Math.max(0,MUSIC_PLAYERS.indexOf(s.player)));player.style.setProperty('--music-accent',hex(s.musicAccent,defaults.musicAccent));player.style.setProperty('--music-bg',hex(s.musicBackground,defaults.musicBackground));const minimal=s.player==='less is more';if(minimal)player.classList.add('siMusicMinimal');else player.append(musicArt(s.player));if(minimal&&['hub','offline'].includes(s.look))player.append(musicArt(s.player));const info=node('div');info.className='siMusicInfo';if(s.musicTitle)info.append(node('strong',songName||'profile song'));if(s.musicArtist&&(s.musicArtistName||profile.songArtist))info.append(node('small',s.musicArtistName||profile.songArtist));player.append(info);if(source){const play=button('▶',()=>{const iframe=node('iframe');iframe.src=source.embed;iframe.title='profile song on '+source.provider;iframe.allow='autoplay; encrypted-media; fullscreen';iframe.referrerPolicy='strict-origin-when-cross-origin';iframe.style.cssText='width:100%;height:'+ (source.provider==='YouTube'?180:152)+'px;border:0;border-radius:8px';const close=button('close player.',()=>{iframe.remove();close.replaceWith(play);player.classList.remove('siMusicExpanded')});close.className='siMusicClose';play.replaceWith(close,iframe);player.classList.add('siMusicExpanded')});play.className='siProfileMusicPlay';play.textContent='';play.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';play.setAttribute('aria-label','Play profile song on '+source.provider);player.append(play)}section.append(player);}}section.dataset.studioSection=entry.id;if(s.sectionStyles?.[entry.id])section.dataset.customStyle='true';if(entry.kind==='wall')section.style.gridColumn='1 / -1';sectionGrid.append(section);
   }
   placeProfileGraphics(graphics, {title, sectionGrid, sections: graphicSections});
   const identity=node('div');identity.className='siProfileIdentityArea';identity.style.background=studioBackground(s.panelMode,s.panel,s.panelSecond,s.panelAngle,s.panelScale,s.opacity);
   const titleRow=node('div');titleRow.className='siProfileTitleRow';titleRow.append(heroText);if(slots.editIdentity)titleRow.append(slots.editIdentity);identity.append(titleRow,hero);
   const avatarColumn=node('div');avatarColumn.className='siProfilePhotoColumn';const frame=hero.querySelector('.siStudioPortrait');avatarColumn.append(frame);
   if(slots.meta)avatarColumn.append(slots.meta);
   const personal=node('div');personal.className='siProfilePersonalContent';
   hero.replaceChildren(avatarColumn,personal);
   if(['right','center','banner'].includes(s.photoSide))hero.dataset.photoSide=s.photoSide;
   const findSection=kind=>Array.from(sectionGrid.children).find(el=>el.dataset.studioSection===graphicSections.find(e=>e.kind===kind)?.id);
   const about=findSection('about'),music=findSection('music'),favorites=s.look&&!profile.sampleLook&&!slots.favorites?.ahFavoriteIds?.length&&!slots.favorites?.querySelector('.ahTopFriendLink')?(findSection('favorites')?.remove(),null):findSection('favorites'),wall=findSection('wall'),pinned=findSection('pinned');
   const moveSectionWithGraphics=(section,destination)=>{if(!section)return;const after=section.nextElementSibling;destination.append(section);if(after?.classList.contains('siGraphicBetweenSections'))destination.append(after)};
   if(music&&s.musicPlacement==='under name')moveSectionWithGraphics(music,personal);
   if(about){moveSectionWithGraphics(about,personal);if(slots.aboutExtras&&(s.look!=='hub'||!profile.interests?.length))about.append(slots.aboutExtras)}
   if(music&&s.musicPlacement!=='under name')moveSectionWithGraphics(music,personal);
   if(music&&s.musicPlacement==='mini profile player')music.querySelector('.siStudioMusicMock')?.style.setProperty('--music-player-width','180px');
   if(!personal.childElementCount)hero.classList.add('siProfilePhotoOnly');
   if(slots.stamps&&!s.plainDefault)titleRow.append(slots.stamps);
   if(slots.actions)identity.append(slots.actions);
   styleSharedControls(slots,s.look);
   const studio=slots.studioAction||slots.actions?.querySelector('.siPrimaryProfileAction');
   const ownerBar=s.look&&live&&(profile.ownerControls||Array.from(slots.actions?.querySelectorAll('button')||[]).some(control=>control.textContent.trim().toLowerCase()==='exit preview.'))?node('div'):null;
   if(ownerBar){
     ownerBar.className='siProfileOwnerTools';
     ownerBar.setAttribute('role','group');
     ownerBar.setAttribute('aria-label','Profile owner controls');
     if(studio){studio.classList.add('siHomepageStudioAction');ownerBar.append(studio);}
     const menu=node('details');
     menu.className='siProfileOwnerMenu';
     const trigger=node('summary','profile options');
     const controls=node('div');
     const missingSong=!savedMusicSource(s)&&!profile.songUrl&&!s.musicSongName&&!profile.songTitle;
     controls.append(...[slots.editIdentity,slots.favoritesEdit,missingSong&&slots.musicAction,
       slots.actions?.childElementCount&&slots.actions].filter(Boolean));
     controls.addEventListener('click',event=>{
       if(event.target.closest('button'))menu.open=false;
     });
     menu.addEventListener('keydown',event=>{
       if(event.key==='Escape'&&menu.open){menu.open=false;trigger.focus();}
     });
     if(controls.childElementCount){menu.append(trigger,controls);ownerBar.append(menu);}
   }else if(studio){
     studio.classList.add('siHomepageStudioAction');titleRow.append(studio);
   }
   if(slots.actions&&!slots.actions.childElementCount)slots.actions.remove();
   const workspace=node('div');workspace.className='siProfileWorkspace';
   const sidebar=node('aside');sidebar.className='siProfileSidebar';
   const support=node('div');support.className='siLookSupport';
   const featured=node('div');featured.className='siLookFeatured';
   const named=LOOKS.some(look=>look.look===s.look);
   const openFavorites=(!profile.view||profile.view==='page')&&['minimal','throwback','personal'].includes(s.look);
   if(favorites){
     const details=slots.favorites||favorites.querySelector('details');
     if(openFavorites&&details){
       const rail=node('div');rail.className='siFriendPortraitRail';
       rail.append(...details.querySelectorAll('.ahTopFriendLink'));
       if(rail.childElementCount){
         if(s.look==='throwback')favorites.querySelector('h3').textContent='friend space.';
         favorites.classList.add('siLookOpenFavorites');details.remove();favorites.append(rail);
       }
     }else compactFavorites(favorites,details);if(slots.favoritesEdit&&!ownerBar){slots.favoritesEdit.classList.add('siFavoritesEdit');favorites.append(slots.favoritesEdit)}}
   if(slots.extras&&!s.plainDefault)sidebar.append(slots.extras);
   if(slots.notice)sidebar.append(slots.notice);
   if(slots.wallHeading&&wall){wall.querySelector('h3')?.replaceWith(slots.wallHeading)}
   if(slots.content)sectionGrid.append(slots.content);
   const view=profile.view||'page';
   mock.dataset.profileView=view;
   for(const [key,token] of [['nameColor','name'],['headingColor','heading'],['bodyColor','body'],['usernameColor','username'],['linkColor','link'],['buttonColor','button'],['borderColor','border']]){
     if(/^#[0-9a-f]{6}$/i.test(s[key]||''))mock.style.setProperty('--look-'+token,s[key]);
   }
   mock.dataset.sidebarSide=['left','right'].includes(s.sidebarSide)?s.sidebarSide:'below';
   mock.dataset.postDisplay=['cards','tiles','masonry','journal'].includes(s.postDisplay)?s.postDisplay:'feed';
   mock.dataset.postColumns=['1','2','3'].includes(s.postColumns)?s.postColumns:'2';
   mock.style.setProperty('--profile-post-cols',mock.dataset.postColumns);
   const approvedLook=LOOKS.find(look=>look.look===s.look);
   if(approvedLook){
     mock.dataset.look=s.look;
     if(s.look==='daydream'&&(s.wallpaperPath||!profile.sampleLook&&validProfileImage(profile.wallpaperUrl)))mock.dataset.memberWallpaper='true';
     if(mock.dataset.postDisplay!==approvedLook.postDisplay)mock.dataset.lookArrangement=mock.dataset.postDisplay;
   }
   if(s.pageWidth)mock.style.setProperty('--studio-profile-width',clamp(s.pageWidth,480,1080,900)+'px');
   if(view==='page'){
    workspace.append(identity);
    const hasFeedTab=mock.dataset.look&&slots.tabs?.querySelector('[data-profile-route="feed"]');
    if(slots.feedLink&&!hasFeedTab&&!(lookStartsWithPosts(s.look)&&slots.wall))workspace.append(slots.feedLink);
    if(pinned)moveSectionWithGraphics(pinned,sidebar);
    if(favorites)moveSectionWithGraphics(favorites,openFavorites?featured:sidebar);
    if(named&&sidebar.childElementCount)support.append(sidebar);
    if(!named&&sidebar.childElementCount)workspace.append(sidebar);
    if(!profile.customPreviewOff&&!new URLSearchParams(location.search).has('safe-profile')){
     for(const section of customSections(s)){
       if(!section.html)continue;
       const custom=node('section');custom.className='siCustomProfile';
       custom.append(node('h3',section.title||'custom section'),node('small','member-designed section'),customProfilePanel(section.html,section.css,
         ['personal','hub','cover','offline','daydream'].includes(s.look)?hex(s.bodyColor||s.ink,defaults.ink):null).frame);
       (named?support:sectionGrid).append(custom);
     }
    }
    if(sectionGrid.childElementCount){
      if(lookStartsWithPosts(s.look)&&wall?.parentElement===sectionGrid){
        wall.querySelector(':scope > h3')?.remove();
        sectionGrid.prepend(wall);
      }
      if(named){
        moveSectionWithGraphics(wall,workspace);
        if(sectionGrid.childElementCount)support.append(sectionGrid);
      }else workspace.append(sectionGrid);
    }
   }else if(view==='feed'){
    if(wall){wall.classList.add('siHomeActivitySection');wall.querySelector(':scope > h3')?.remove();workspace.append(wall)}
    else if(slots.wall)workspace.append(slots.wall);else if(!live)workspace.append(node('p','your feed activity.'));
   }else{
    sectionGrid.replaceChildren(...(slots.content?[slots.content]:[]));workspace.append(sectionGrid);
   }
   let dock=null;if(slots.tabs){dock=node('div');dock.className='siProfileDock';dock.append(slots.tabs)}
   let layout=[dock,workspace];
   if(mock.dataset.look){
     mock.classList.replace('siHomepageLayout','siComposedProfile');
     const cover=node('div');cover.className='siProfileCoverArt';cover.style.setProperty('min-height','var(--look-cover-min, 125px)');
     const useCover=url=>{
       if(!validProfileImage(url))return;
       const image='url('+JSON.stringify(url)+')';
       cover.style.backgroundImage=image;
     };
     if(['cover','lovely','personal','hub'].includes(s.look)){
       useCover(profile.wallpaperUrl);
       if(s.look==='lovely'&&!profile.wallpaperUrl&&!s.wallpaperPath)useCover(new URL('./profile-lovely-flowers.jpg',location.href).href);
       if(s.wallpaperPath&&media)media.url(s.wallpaperPath).then(useCover).catch(()=>{});
       if(!profile.wallpaperUrl&&!s.wallpaperPath)cover.classList.add('siLookNoPhoto');
     }
     layout=composeProfileLook(s.look,{
       identity,title:titleRow,hero,portrait:frame,personal,actions:slots.actions,dock,workspace,
       featured,support,cover,music,photoColumn:avatarColumn,about,meta:slots.meta,view,
       bio:profile.hideAbout?'':profile.bio,hideMusic:profile.hideMusic,
       interests:profile.hideAbout||!Array.isArray(profile.interests)?[]:profile.interests.filter(value=>typeof value==='string'&&value.trim()).slice(0,6),
       showMusic:!profile.hideMusic&&graphicSections.some(entry=>entry.kind==='music')
     });
   }
   mock.replaceChildren(...layout.filter(Boolean));if(ownerBar?.childElementCount)preview.append(ownerBar);preview.append(mock);if(slots.wall){slots.wall.siLookOpenPost=profile.openLookPost;arrangePrimaryPosts(slots.wall);}bindProfileDock(preview,live);
   const backdrop=node('div');backdrop.className='siFixedProfileBackdrop';backdrop.setAttribute('aria-hidden','true');const syncBackground=()=>{backdrop.style.background=preview.style.background;backdrop.style.backgroundSize=preview.style.backgroundSize;backdrop.style.backgroundPosition=preview.style.backgroundPosition;};syncBackground();preview.prepend(backdrop);if(!s.wallpaperPath&&(s.defaultProfile&&!s.plainDefault||s.look==='daydream')&&validProfileImage(profile.wallpaperUrl)){const paper=node('img');paper.src=profile.wallpaperUrl;paper.alt='';paper.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover';paper.style.opacity=clamp(profile.wallpaperOpacity,0,1,.35);paper.style.objectPosition=['top','center','bottom'].includes(profile.wallpaperPosition)?profile.wallpaperPosition:'center';backdrop.append(paper)}if(s.wallpaperPath)media.url(s.wallpaperPath).then(url=>{if(backdrop.isConnected&&preview.dataset.wallpaperPath===s.wallpaperPath){const layer=node('div');layer.className='siStudioWallpaperLayer';
 const fit=['contain','repeat'].includes(s.wallpaperFit)?s.wallpaperFit:'cover';
 layer.style.backgroundImage='url('+JSON.stringify(url)+')';
 layer.style.backgroundRepeat=fit==='repeat'?'repeat':'no-repeat';
 layer.style.backgroundSize=fit==='repeat'?'auto':fit;
 layer.style.backgroundPosition=['top','bottom','left','right'].includes(s.wallpaperPosition)?s.wallpaperPosition:'center';
 layer.style.opacity=clamp(s.wallpaperOpacity,0,100,100)/100;backdrop.append(layer);}}).catch(()=>{});
   for(const [key,selector] of [['nameFont','.siProfileHeroText h2'],['headingFont','.siStudioSectionGrid h3,.siProfileSidebar h3,.siProfilePersonalContent h3'],['bodyFont',null]]){
     const path=s.uploadedFonts?.[key];
     if(!media||typeof path!=='string'||!/^[-a-f0-9]+\/[-a-f0-9]+\.woff2$/.test(path))continue;
     const family='si-profile-'+path.split('/')[1].replace('.woff2','');
     loadUploadedFont(media,path,family).then(()=>{
       if(!mock.isConnected)return;
       for(const el of selector?mock.querySelectorAll(selector):[mock]){
         el.style.fontFamily='"'+family+'", '+el.style.fontFamily;
       }
     }).catch(()=>{});
   }
   return mock;
 }

export {studioBackground,loadStudioFont,savedMusicSource,musicArt,renderProfileDesign};

