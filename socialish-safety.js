const siLegalLinks = '<nav class="siLegalLinks" aria-label="legal"><a href="/community-guidelines.html">community guidelines.</a><a href="/terms-of-service.html">terms of service.</a><a href="/privacy-policy.html">privacy policy.</a></nav>';
const siSafetyCategories=['explicit imagery','exploitation','harassment','doxxing','underage account','spam','other'];
function siSafetyDialog(title,body,action,submit){
 const dialog=document.createElement('dialog');dialog.className='ahSheet siSafetyDialog';
 dialog.innerHTML='<form><h2>'+title+'</h2>'+body+'<p role="status"></p><div class="row"><button type="button" data-cancel>close.</button><button type="submit">'+submit+'</button></div></form>';
 const form=dialog.querySelector('form'),status=dialog.querySelector('[role=status]');
 dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 form.onsubmit=async event=>{event.preventDefault();const button=form.querySelector('[type=submit]');button.disabled=true;
  try{await action(new FormData(form),status);if(dialog.open)dialog.close()}
  catch(error){status.textContent=error.message||'could not finish. try again.';button.disabled=false}
 };
 document.body.append(dialog);dialog.showModal();
}
function siSafetyReport(kind,id){
 const viewer=ahUser?.id;if(!viewer)return;
 siSafetyDialog('report '+kind+'.','<label>reason<select name="category">'+siSafetyCategories.map(x=>'<option>'+x+'</option>').join('')+'</select></label><label>details <small>optional</small><textarea name="details" maxlength="500"></textarea></label><small>the reported member won’t see who submitted this report.</small>',async form=>{
  if(viewer!==ahUser?.id)throw Error('sign in again.');
  const {error}=await ahClient.rpc('si_safety_report',{p_kind:kind,p_target:id,p_category:form.get('category'),p_details:form.get('details')});
  if(error)throw Error('could not report this item. it may no longer be available.');
 },'send report.');
}
function siSafetyDelete(){
 if(!ahUser)return;
 siSafetyDialog('leaving us?','<p>delete your account and profile immediately. People you messaged may still see your messages without your name.</p><label>reason for leaving <small>optional · discarded in this preview</small><textarea name="reason" maxlength="500"></textarea></label><label>type DELETE<input name="confirm" required pattern="DELETE" autocomplete="off"></label><label>current password<input name="password" type="password" required autocomplete="current-password"></label><small>available only for designated disposable development accounts.</small>',async form=>{
  const {error}=await ahClient.functions.invoke('si-delete-dev-account',{body:{confirm:form.get('confirm'),password:form.get('password')}});
  if(error){const data=await error.context?.json?.().catch(()=>null);throw Error(data?.error||'could not delete this account.')}
  const uid=ahUser?.id;try{await siPushRemove()}catch{}
  await ahClient.auth.signOut({scope:'local'}).catch(()=>{});
  const localKeys=Object.keys(localStorage);
  for(const key of localKeys)if(uid&&(key.endsWith(':'+uid)||key.includes(':'+uid+':')))localStorage.removeItem(key);
  ahUser=null;ahNeedsProfile=false;siPushResetBadge();login=false;step=0;go('Welcome');
 },'delete account.');
}
function siSafetyRow(icon,label,route,danger=false){
 const content='<span class="siSafetyIcon" aria-hidden="true">'+(glyph[icon]||glyph.flag)+'</span><span>'+label+'</span><span class="siSafetyChevron" aria-hidden="true">›</span>';
 const className='siSafetyRow'+(danger?' siSafetyDanger':'');
 return route.startsWith('/')?'<a class="'+className+'" href="'+route+'">'+content+'</a>':'<button type="button" class="'+className+'" onclick="'+route+'">'+content+'</button>';
}
function siSafetyConcern(){
 const dialog=document.createElement('dialog');
 dialog.className='ahSheet siSafetyDialog';
 dialog.setAttribute('aria-labelledby','siSafetyConcernTitle');
 dialog.innerHTML='<form method="dialog"><h2 id="siSafetyConcernTitle">report a concern.</h2><p>Open the profile, post, comment, message or Ask Me question and choose report. Pick the reason and add any details you want the safety team to review.</p><p>The reported member won’t see who submitted the report. General support tickets aren’t available in this preview.</p><button>close.</button></form>';
 document.body.append(dialog);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.showModal();
}
async function siSafetyBlocked(backToSafety=false){
 const uid=ahUser?.id;
 if(!uid)return;
 $('app').innerHTML=ahSettingsSub('blocked members.','<div class="panel" id="siSafetyBlockedList" role="status">loading blocked members…</div>');
 if(backToSafety)$('app').querySelector('.siPageHeading button').onclick=()=>void siSafetyCenter();
 const list=$('siSafetyBlockedList');
 const {data,error}=await ahClient.from('member_blocks').select('blocked_id,created_at').eq('blocker_id',uid).order('created_at',{ascending:false}).limit(101);
 if(uid!==ahUser?.id||!list.isConnected)return;
 if(error){list.textContent='could not load blocked members. try reopening this page.';return;}
 if(!data.length){list.textContent='you haven’t blocked any members.';return;}
 list.removeAttribute('role');
 list.replaceChildren();
 const rows=document.createElement('ul');rows.className='siSafetyBlockedRows';
 for(const item of data.slice(0,100)){
  const row=document.createElement('li');
  const date=new Date(item.created_at).toLocaleDateString();
  row.textContent='blocked member · '+date;
  rows.append(row);
 }
 list.append(rows);
 const note=document.createElement('small');
 note.textContent=(data.length>100?'showing the 100 most recent blocks. ':'')+'Member names and unblocking aren’t available here yet.';
 list.append(note);
}
async function siSafetyCenter(){
 const uid=ahUser?.id;if(!uid)return;
 const safetyRows=siSafetyRow('people','community guidelines.','/community-guidelines.html')+
  siSafetyRow('accountGear','terms of service.','/terms-of-service.html')+
  siSafetyRow('vaultIcon','privacy policy.','/privacy-policy.html')+
  siSafetyRow('people','blocked members.','siSafetyBlocked(true)')+
  siSafetyRow('flag','report a concern.','siSafetyConcern()');
 $('app').innerHTML=ahSettingsSub('safety center.',
  '<div class="siSafetyCenter"><section aria-labelledby="siSafetyMatters"><h2 id="siSafetyMatters">your safety matters.</h2><div class="siSafetyRows">'+safetyRows+'</div></section>'+
  '<section aria-labelledby="siAccountSafety"><h2 id="siAccountSafety">account safety.</h2><div class="siSafetyRows">'+siSafetyRow('flag','delete account.','siSafetyDelete()',true)+'</div></section>'+
  '<div class="panel" id="siSafetyNotices"></div><div class="panel" id="siSafetyOwner"></div></div>');
 const notices=$('siSafetyNotices'), owner=$('siSafetyOwner');
 const results=await Promise.all([ahClient.rpc('si_safety_my_actions'),ahClient.rpc('si_safety_review')]);
 if(uid!==ahUser?.id||!owner.isConnected)return;
 const actions=results[0].data||[];
 for(const a of actions){
  const item=document.createElement('p');item.textContent=a.action+': '+a.note;
  if(!a.appealed){
   const b=document.createElement('button');b.textContent='appeal.';
   b.onclick=()=>siSafetyDialog('appeal.','<label>why should we reconsider?<textarea name="reason" required maxlength="500"></textarea></label>',async form=>{
    const {error}=await ahClient.rpc('si_safety_appeal',{p_action:a.id,p_reason:form.get('reason')});
    if(error)throw Error('could not submit appeal.');void siSafetyCenter();
   },'send appeal.');item.append(b);
  }
  notices.append(item);
 }
 if(results[1].error)return;
 const data=results[1].data;
 owner.innerHTML='<h2>moderation.</h2><h3>reports.</h3><div data-reports></div><h3>resolution history.</h3><div data-actions></div><h3>appeals.</h3><div data-appeals></div>';
 for(const r of data.reports){
  const item=document.createElement('details'), heading=document.createElement('summary'), info=document.createElement('p');
  heading.textContent=r.state+' · '+r.kind+' · '+r.category;
  info.textContent=r.target+' · '+(r.details||'no additional details');
  item.append(heading,info);
  if(r.state==='pending'){
   const b=document.createElement('button');b.textContent='resolve.';
   b.onclick=()=>siSafetyDialog('resolve report.','<label>action<select name="action"><option>dismiss</option><option>warning</option><option>remove content</option></select></label><label>resolution<textarea name="note" required maxlength="500"></textarea></label>',async form=>{
    const {error}=await ahClient.rpc('si_safety_resolve',{p_report:r.id,p_action:form.get('action'),p_note:form.get('note')});
    if(error)throw Error('could not resolve this report.');void siSafetyCenter();
   },'record resolution.');item.append(b);
  }
  owner.querySelector('[data-reports]').append(item);
 }
 for(const [name,rows] of [['actions',data.actions],['appeals',data.appeals]])for(const row of rows){
  const item=document.createElement('p');item.textContent=(row.action||'')+' · '+(row.note||row.reason)+' · '+row.created_at;
  owner.querySelector('[data-'+name+']').append(item);
 }
}

document.addEventListener('DOMContentLoaded',()=>{
 const app=document.getElementById('app');
 const add=(host,label,action)=>{
  if(!host||host.querySelector(':scope > [data-safety-entry]'))return;
  const b=document.createElement('button');b.type='button';b.dataset.safetyEntry='';b.textContent=label;b.onclick=action;host.append(b);
 };
 const sync=()=>{
  const welcome=app.querySelector('.siApprovedWelcome,.siAuthApproved');
  if(welcome&&!welcome.querySelector('.siLegalLinks'))welcome.insertAdjacentHTML('beforeend',siLegalLinks);
  if(document.body.dataset.page==='Friend Profile')add(app.querySelector('.siProfileIdentityMeta,.myprofile'), 'report profile.',()=>{if(fcViewing?.id)siSafetyReport('profile',fcViewing.id)});
  for(const post of app.querySelectorAll('[data-report-post]'))add(post,'report post.',()=>siSafetyReport('post',post.dataset.reportPost));
 };
 let queued=false;
 new MutationObserver(()=>{if(!queued){queued=true;queueMicrotask(()=>{queued=false;sync()})}}).observe(app,{childList:true,subtree:true});
 sync();
});
