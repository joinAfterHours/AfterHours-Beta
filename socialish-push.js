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
 const {error}=await ahClient.functions.invoke('si-push-subscribe',{body:{action,...sub.toJSON(),...sub.toJSON().keys}});
 if(error)throw error;
}
async function siPushRegister() {
 const permission=await Notification.requestPermission();
 if(permission!=='granted')throw Error('Allow notifications on this device and try again.');
 const {data,error}=await ahClient.functions.invoke('si-push-public-key',{method:'GET'});
 if(error||!/^B[A-Za-z0-9_-]{86}$/.test(data?.publicKey||''))throw Error('Push setup is unavailable.');
 const reg=await navigator.serviceWorker.getRegistration();
 if(!reg?.active)throw Error('Reload the app and try again.');
 const existing=await reg.pushManager.getSubscription();
 const sub=existing||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:data.publicKey});
 try {await siPushCall('register',sub)} catch(e) {if(!existing)await sub.unsubscribe().catch(()=>{});throw e}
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
 await ahTapSettingsOpen('notifications');
 const tap=$('siTapSetting');
 if(uid!==ahUser?.id||!tap)return;
 const panel=document.createElement('div');
 panel.className='panel';
 panel.innerHTML=Object.entries(siPushOptions).map(([k,label])=>'<label class="ahPresenceToggle"><span>'+label+'</span><input type="checkbox" name="'+k+'" disabled><span class="ahToggleTrack"></span></label>').join('')+'<button type="button" disabled>enable on this device.</button><p role="status">loading…</p>';
 const container=tap.closest('.ahSettingsSub')||$('app');
 container.querySelector('.ahSettingNote')?.remove();
 container.append(panel);
 const status=panel.querySelector('[role=status]'), button=panel.querySelector('button');
 const fields=[...panel.querySelectorAll('input')];
 try {
  const prefs=await siPushPrefs(uid);
  if(uid!==ahUser?.id||!panel.isConnected)return;
  const supported='Notification' in window&&'PushManager' in window&&'serviceWorker' in navigator;
  const sync=()=>{for(const field of fields){field.checked=prefs[field.name];field.disabled=siPushBusy}button.disabled=siPushBusy||!supported||!prefs.enabled};
  const perform=async(work)=>{if(siPushBusy||uid!==ahUser?.id)return;siPushBusy=true;sync();try{await work();status.textContent='saved.'}catch{status.textContent='could not complete this change. try again.'}finally{siPushBusy=false;sync()}};
  for(const field of fields)field.onchange=()=>{const next=field.checked;void perform(async()=>{
   const {error}=await ahClient.from('si_push_preferences').upsert({user_id:uid,[field.name]:next},{onConflict:'user_id'});
   if(error)throw error;prefs[field.name]=next;
   if(field.name==='enabled'&&!next){siPushBadge(0);await siPushRemove()}
  })};
  button.onclick=()=>void perform(siPushRegister);
  status.textContent=supported?'':'to use push on iPhone, open Socialish from your home screen.';
  sync();
 }catch{status.textContent='notification settings unavailable.'}
}
function siPushBadge(count) {
 const result=count?navigator.setAppBadge?.(count):navigator.clearAppBadge?.();
 result?.catch(()=>{});
}
async function siPushOpenLink() {
 const url=new URL(location.href), id=url.searchParams.get('notification');
 if(!id||!ahUser||ahNeedsProfile)return;
 url.searchParams.delete('notification');history.replaceState(history.state,'',url);
 const uid=ahUser.id;
 await ahLatestLoad();
 if(uid!==ahUser?.id)return;
 if(ahLatestRows.some(row=>row.id===id))await ahLatestOpen(id);
 else go('The Latest');
}
