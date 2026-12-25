/* Account preferences and this browser's Web Push subscription. */
const siPushOptions = {
 enabled: 'push notifications', messages: 'messages', message_requests: 'message requests',
 friend_requests: 'friend requests', accepted_requests: 'accepted friend requests',
 reactions: 'reactions', comments: 'comments and replies', mentions: 'mentions',
 ask_questions: 'ask me questions', ask_answers: 'ask me answers', local_tea: 'local tea'
};
let siPushBusy = false;
async function siPushPrefs(uid) {
 const {data,error}=await ahClient.from('si_push_preferences').select(Object.keys(siPushOptions).join(',')).eq('user_id',uid).maybeSingle();
 if(error)throw error;
 return data || Object.fromEntries(Object.keys(siPushOptions).map(k=>[k,k!=='enabled'&&k!=='local_tea']));
}
async function siPushCall(action,sub) {
 const payload=sub.toJSON();
 const {data,error}=await ahClient.functions.invoke('si-push-subscribe',{body:{action,endpoint:sub.endpoint,...(action==='register'?payload.keys:{})}});
 if(error){
  const response=error.context;
  const body=await response?.json?.().catch(()=>null);
  if(response?.status===401)throw Error('Your session expired. Sign in again.');
  if(body?.error==='enable notifications first')throw Error('Turn on push notifications first.');
  if(response?.status===409)throw Error('This subscription belongs to another account. Reinstall this preview to register it here.');
  throw Error('Could not '+(action==='status'?'check':'update')+' device registration'+(response?.status?' (HTTP '+response.status+')':'')+'. Try again.');
 }
 if(!data?.ok)throw Error('The server did not confirm device registration.');
 return data;
}
async function siPushRegister() {
 const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
 if(permission!=='granted')throw Error('Allow notifications on this device and try again.');
 const {data,error}=await ahClient.functions.invoke('si-push-public-key',{method:'GET'});
 if(error||!/^B[A-Za-z0-9_-]{86}$/.test(data?.publicKey||''))throw Error('Push setup is unavailable.');
 const reg=await navigator.serviceWorker.getRegistration();
 if(!reg?.active)throw Error('Reload the app and try again.');
 const existing=await reg.pushManager.getSubscription();
 const sub=existing||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:data.publicKey});
 try {const result=await siPushCall('register',sub);if(!result.registered)throw Error('The server did not confirm registration.')} catch(e) {if(!existing)await sub.unsubscribe().catch(()=>{});throw e}
}
async function siPushRemove() {
 const reg=await navigator.serviceWorker?.getRegistration();
 const sub=await reg?.pushManager?.getSubscription();
 if(!sub)return;
 let removed=false;
 try {await siPushCall('remove',sub);removed=true} finally {
  if(!await sub.unsubscribe() && await reg.pushManager.getSubscription() && !removed)throw Error('Could not disconnect push on this device.');
 }
}
async function siPushSettings() {
 const uid=ahUser?.id;
 if(!uid)return;
 void ahTapSettingsOpen('notifications');
 const tap=$('siTapSetting');
 if(!tap)return;
 const container=tap.closest('.ahSettingsSub');
 container.classList.add('siPushSettings');
 container.querySelector('.ahSettingNote')?.remove();
 const tapPanel=tap.closest('.panel');
 const panel=document.createElement('div');
 const row=([k,label])=>'<label class="ahPresenceToggle"><span>'+label+'</span><input type="checkbox" name="'+k+'" disabled><span class="ahToggleTrack"></span></label>';
 panel.innerHTML='<div class="panel siPushMaster">'+row(['enabled',siPushOptions.enabled])+
 '<button type="button" disabled>checking this device…</button><p role="status" aria-live="polite">loading…</p></div>'+
 '<div class="panel siPushCategories">'+Object.entries(siPushOptions).filter(([k])=>k!=='enabled').map(row).join('')+'</div>';
 tapPanel.before(panel);
 const status=panel.querySelector('[role=status]'),button=panel.querySelector('button');
 const fields=[...panel.querySelectorAll('input')];
 try {
  const prefs=await siPushPrefs(uid);
  if(uid!==ahUser?.id||!panel.isConnected)return;
  const supported='Notification' in window&&'PushManager' in window&&'serviceWorker' in navigator;
  let registered=false, checking=supported&&prefs.enabled;
  const sync=()=>{
   for(const field of fields){field.checked=prefs[field.name];field.disabled=siPushBusy||checking}
   button.disabled=siPushBusy||checking||!supported||!prefs.enabled||registered;
   button.textContent=checking?'checking this device…':registered&&prefs.enabled?'enabled on this device.':'enable on this device.';
  };
  const perform=async(work,success)=>{
   if(siPushBusy||checking||uid!==ahUser?.id)return;
   siPushBusy=true;sync();
   try{await work();status.textContent=success}catch(e){status.textContent=e instanceof Error?e.message:'Could not save. Try again.'}
   finally{siPushBusy=false;sync()}
  };
  for(const field of fields)field.onchange=()=>{const next=field.checked;void perform(async()=>{
   const {error}=await ahClient.from('si_push_preferences').upsert({user_id:uid,[field.name]:next},{onConflict:'user_id'});
   if(error)throw Error('Could not save this preference. Try again.');
   prefs[field.name]=next;
   if(field.name==='enabled'&&!next){registered=false;siPushBadge(0);await siPushRemove()}
  },'Preference saved.')};
  button.onclick=()=>void perform(async()=>{await siPushRegister();registered=true},'Notifications are enabled on this device.');
  status.textContent=supported?'':'On iPhone, open Socialish from your home screen to enable push.';
  sync();
  if(checking){
   try{
    const reg=await navigator.serviceWorker.getRegistration();
    const sub=await reg?.pushManager?.getSubscription();
    if(sub&&Notification.permission==='granted')registered=(await siPushCall('status',sub)).registered===true;
    if(registered)status.textContent='Notifications are enabled on this device.';
   }catch(e){status.textContent=e.message||'Could not check this device. Try again.'}
   finally{checking=false;sync()}
  }
 }catch{button.textContent='enable on this device.';status.textContent='Could not load notification preferences.'}
}
function siPushBadge(count) {
 const result=count?navigator.setAppBadge?.(count):navigator.clearAppBadge?.();
 result?.catch(()=>{});
}
const siPushId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let siPushLinkNotice = '';
let siPushCount = null, siPushOwner = null, siPushCountRequest = 0, siPushOpenRequest = 0;
function siPushResetBadge() {
 ++siPushCountRequest;siPushOwner=null;siPushCount=null;siPushBadge(0);
}
function siPushUnread() {
 return ahUser ? (siPushOwner===ahUser.id?siPushCount:null) : 0;
}
async function siPushRefreshBadge() {
 const uid=ahUser?.id, request=++siPushCountRequest;
 if(!uid)return;
 const {data,error}=await ahClient.rpc('si_push_unread_count');
 if(error||uid!==ahUser?.id||request!==siPushCountRequest||!Number.isSafeInteger(data)||data<0)return;
 siPushOwner=uid;siPushCount=data;ahLatestBadge();
 const mark=document.querySelector('.siLatestActions button');
 if(page==='The Latest'&&mark)mark.disabled=!data&& !ahLatestRows.some(row=>!row.is_read);
}
function siPushFocus(id) {
 const target=document.querySelector('[data-notification-target="'+CSS.escape(id)+'"]');
 if(!target)return false;
 target.scrollIntoView({block:'nearest'});
 target.tabIndex=-1;
 target.focus({preventScroll:true});
 return true;
}
async function siPushOpenActivity(id) {
 const uid=ahUser?.id, token=++siPushOpenRequest;
 let expected=page;
 const active=()=>uid===ahUser?.id&&token===siPushOpenRequest&&page===expected;
 const navigate=route=>{go(route);expected=page};
 const unavailable=()=>{
  if(!active())return;
  navigate('The Latest');
  siPushLinkNotice='This activity is no longer available.';
  render();
 };
 if(!uid)return;
 const row=ahLatestOwner===uid&&siPushId.test(id)&&ahLatestRows.find(x=>x.id===id);
 if(!row||!siPushId.test(row.reference_id))return unavailable();
 const type=row.event_type, ref=row.reference_id;
 try{
  const result=await ahClient.rpc(type==='dm_tap'?'si_mark_tap_read':'ah_mark_notification_read',{notification_id:id});
  if(!active())return;
  if(result.error)return unavailable();
  row.is_read=true;void siPushRefreshBadge();
  if(type.startsWith('wave_')){
   if(!window.siWaveOpen)return unavailable();
   navigate('Explore');
   await window.siWaveOpen(type);
   return;
  }
  if(type.startsWith('wall_')){
   if(!await ahOpenWallActivity(row,uid))unavailable();
   return;
  }
  let parent=ref;
  if(type==='dm_message'||type==='nf_comment'){
   const {data,error}=await ahClient.rpc('si_notification_parent',{notification_id:id});
   if(!active())return;
   if(error||!siPushId.test(data||''))return unavailable();
   parent=data;
  }
  if(['dm_message','dm_request','dm_tap'].includes(type)){
   dmTab=type==='dm_request'?'Requests':'All';
   realDMReset();navigate('Inbox');await realDMList();
   if(!active())return;
   const status=type==='dm_request'?'pending':'accepted';
   if(rdOwner!==uid||!rdRows.some(item=>item.id===parent&&item.member_status===status))return unavailable();
   await rdOpen(parent);
   if(active()&&(rdError||rdChat?.id!==parent))unavailable();
   return;
  }
  if(type==='nf_answer'){
   dmTab='Ask Me';realDMReset();navigate('Inbox');await nfInboxLoad();
   if(active()&&!await nfInboxOpen(ref))unavailable();
   return;
  }
  if(['nf_question','nf_reaction','nf_comment'].includes(type)){
   askAwayTab=type==='nf_question'?'Received':'Answered';
   navigate('Ask Me');await nfLoad();
   if(!active())return;
   if(nfOwner!==uid||!nfRows.some(item=>item.id===parent&&(type==='nf_question'||item.visibility==='public')))return unavailable();
   if(type==='nf_comment'){
    nfCommentReset();nfCommentOpen=parent;await nfCommentLoad(parent,uid);
    if(!active())return;
    if(!nfCommentRows.get(parent)?.some(comment=>comment.id===ref))return unavailable();
    render();
   }
   if(!siPushFocus(type==='nf_comment'?ref:parent))unavailable();
   return;
  }
  if(type==='friend_request'||type==='friend_accepted'){
   const pending=type==='friend_request';
   const {data,error}=await ahClient.from('friendships').select('id,status,recipient_id,requester_id').eq('id',ref).maybeSingle();
   if(!active())return;
   if(error||!data||(pending?data.status!=='pending'||data.recipient_id!==uid:data.status!=='accepted'||data.requester_id!==uid))return unavailable();
   fcTab=pending?1:0;navigate('My Circle');await fcLoad();
   if(active()&&(fcError||!siPushFocus(ref)))unavailable();
   return;
  }
  unavailable();
 }catch{unavailable()}
}
async function siPushOpenLink() {
 const url=new URL(location.href), id=url.searchParams.get('notification');
 if(id===null||!ahUser||ahNeedsProfile)return;
 url.searchParams.delete('notification');history.replaceState(history.state,'',url);
 const uid=ahUser.id, origin=page;
 await ahLatestLoad();
 if(uid===ahUser?.id&&page===origin){
  go('The Latest');
  await siPushOpenActivity(id);
 }
}
