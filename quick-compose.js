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