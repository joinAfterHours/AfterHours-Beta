/* Reuse the production wall composer; never fetch a second timeline on the
   landing page. Its publishing handler redirects only after a successful save. */
(()=>{
 let last=null;
 const snapshot=el=>el?{
   owner:el.dataset.owner,uid:el.dataset.writer,
   text:el.querySelector('textarea')?.value||'',
   kind:el.querySelector('.siFeedKind')?.value||'wall',
   layout:el.querySelector('.ahSharedPhotoTools select')?.value||'collage',
   files:el.ahPhotos||[],
   open:el.querySelector('.siWriteToggle')?.getAttribute('aria-expanded')==='true'
 }:null;
 window.siQC=async(root,owner)=>{
   const uid=ahUser?.id;
   if(!uid||!owner||root.dataset.profileView!=='page'||ahGuestPreview){last=null;return}
   const link=root.querySelector('.siProfileWorkspace>.siHomeFeedLink');
   if(!link||root.querySelector('.siQuickCompose'))return;
   const previous=snapshot(last),keep=previous?.owner===owner&&previous?.uid===uid?previous:null;
   const temp=document.createElement('div');temp.innerHTML=ahSharedWall(owner,false,true);
   const el=temp.firstElementChild;if(!el)return;
   el.classList.add('siQuickCompose');el.dataset.quick='1';el.dataset.writer=uid;el.dataset.loaded='1';
   el.hidden=true;el.setAttribute('aria-label','Write something');
   link.before(el);
   try{
     const [read,write]=await Promise.all([
       ahClient.rpc('ah_wall_can_access',{target_owner:owner,require_posting:false}),
       ahClient.rpc('ah_wall_can_access',{target_owner:owner,require_posting:true})
     ]);
     if(!root.isConnected||!el.isConnected||ahUser?.id!==uid)return;
     if(read.error||write.error||read.data!==true||write.data!==true){el.remove();return}
     el.ahCanWrite=true;
     siConfigureFeed(el,{});
     el.querySelector('.siFeedControls')?.remove();
     const rows=el.querySelector('.ahSharedRows');if(rows){rows.hidden=true;rows.replaceChildren()}
     if(keep){
       const area=el.querySelector('textarea'),kind=el.querySelector('.siFeedKind'),layout=el.querySelector('.ahSharedPhotoTools select');
       if(area)area.value=keep.text;if(kind)kind.value=keep.kind;
       if(layout)layout.value=keep.layout;el.ahPhotos=keep.files;
       if(keep.files.length)ahSharedPreview(el);
       if(keep.open)siFeedSetOpen(el,true)
     }
     last=el;el.hidden=false;
   }catch(e){if(el.isConnected)el.remove()}
 };
 const root=document.querySelector('.myprofile.siSharedPublished');
 if(root&&root.dataset.profileOwner)window.siQC(root,root.dataset.profileOwner)
})();
/* Prevent stale restoration and focus reveal from fighting native touch scrolling. */
(()=>{
 let movedAt=-Infinity;
 window.siScrollEpoch=0;
 const isProfile=()=>['My Page','Friend Profile'].includes(document.body.dataset.page);
 const editable=el=>el?.matches?.('textarea,input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=file]):not([type=button]):not([type=submit]),[contenteditable=true]');
 const scrollSurface=el=>el?.closest?.('.siProfileWorkspace,.siFeedStream');
 const move=e=>{
   if(!isProfile()||!scrollSurface(e.target))return;
   movedAt=performance.now();window.siScrollEpoch++;
   const focus=document.activeElement;
   if(editable(focus)&&scrollSurface(focus)&&!document.body.classList.contains('siProfileKeyboard'))focus.blur();
 };
 document.addEventListener('touchmove',move,{passive:true,capture:true});
 document.addEventListener('wheel',move,{passive:true,capture:true});
 window.siScrollMoving=()=>isProfile()&&performance.now()-movedAt<900;
 window.siRestoreScroll=(root,area)=>{
   if(!root?.isConnected||!area||root.dataset.resumeScroll===undefined)return;
   const y=Number(root.dataset.resumeScroll),epoch=root.scrollEpoch||0;
   delete root.dataset.resumeScroll;
   if(!Number.isFinite(y)||epoch!==window.siScrollEpoch)return;
   requestAnimationFrame(()=>{
     if(root.isConnected&&area.isConnected&&epoch===window.siScrollEpoch)area.scrollTop=Math.max(0,y);
   });
 };
})();
