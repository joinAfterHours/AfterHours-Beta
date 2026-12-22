/* Member suggestions use server-authorized discovery and never create fake profiles. */
(()=>{
  let owner='',rows=[],loadedAt=0,pending=null,failed=false,expandedCircle=false,dismissed=new Set(),sending=new Set(),sent=new Set();
  const valid=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  const current=()=>typeof ahUser!=='undefined'?ahUser?.id:null;
  const key=uid=>'siSuggestedDismissed:'+uid;
  function reset(uid){
    owner=uid;rows=[];loadedAt=0;pending=null;failed=false;expandedCircle=false;sending=new Set();sent=new Set();
    try{dismissed=new Set(JSON.parse(localStorage.getItem(key(uid))||'[]').filter(valid))}catch{dismissed=new Set()}
  }
  function make(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n}
  function button(cls,txt,fn,label){const b=make('button',cls,txt);b.type='button';b.onclick=fn;if(label)b.setAttribute('aria-label',label);return b}
  function excluded(){
    const ids=new Set([owner,...dismissed,...sent]);
    for(const f of (typeof fcRows!=='undefined'&&Array.isArray(fcRows)?fcRows:[]))ids.add(f.requester_id===owner?f.recipient_id:f.requester_id);
    return ids;
  }
  function paint(){
    const root=document.querySelector('#app .siSuggested');
    if(!root||owner!==current())return;
    const home=document.body.dataset.page==='Home',list=root.querySelector('.siSuggestedList'),status=root.querySelector('.siSuggestedStatus');
    const skip=excluded(),eligible=rows.filter(x=>!skip.has(x.id)),visible=eligible.slice(0,home||!expandedCircle?3:12);
    root.hidden=home&&!visible.length;list.replaceChildren();
    status.textContent=visible.length?'':pending?'Finding members…':failed?'Suggestions unavailable right now.':'No suggestions right now.';
    status.hidden=!!visible.length;const more=root.querySelector('.siSuggestedMore');if(more&&!home){more.hidden=eligible.length<=3;more.textContent=expandedCircle?'see fewer.':'see all.';more.setAttribute('aria-expanded',String(expandedCircle))}
    for(const m of visible){
      const card=make('div','siSuggestedCard'),avatar=make('span','siSuggestedAvatar',Array.from(m.display_name||m.username||'?')[0].toUpperCase());
      avatar.setAttribute('aria-hidden','true');
      const name=make('span','siSuggestedName',m.display_name||m.username),user=make('span','siSuggestedUser','@'+m.username);
      name.title=m.display_name||m.username;user.title='@'+m.username;
      const add=button('siSuggestedAdd',sending.has(m.id)?'sending…':'add.',()=>send(m,add),'Add '+(m.display_name||m.username));
      add.disabled=sending.has(m.id);
      const hide=button('siSuggestedDismiss','×',()=>{dismissed.add(m.id);try{localStorage.setItem(key(owner),JSON.stringify([...dismissed].slice(-500)))}catch{}paint()},'Dismiss '+(m.display_name||m.username));
      card.append(hide,avatar,name,user,add);list.append(card);
    }
  }
  async function send(m,b){
    const uid=current();if(!uid||uid!==owner||sending.has(m.id)||excluded().has(m.id))return;
    sending.add(m.id);paint();
    try{const r=await ahClient.rpc('send_friend_request',{target:m.id});if(r.error)throw r.error;if(current()!==uid||owner!==uid)return;sent.add(m.id);rows=rows.filter(x=>x.id!==m.id);if(typeof fcLoad==='function')void fcLoad()}
    catch{if(current()===uid&&owner===uid){alert('Could not send that request. Please try again.');loadedAt=0}}
    finally{if(current()===uid&&owner===uid){sending.delete(m.id);paint()}}
  }
  async function fetchRows(uid){
    if(pending||Date.now()-loadedAt<20000)return;
    const token={};pending=token;failed=false;paint();
    try{
      const r=await ahClient.rpc('si_suggested_members');
      if(current()!==uid||owner!==uid||pending!==token)return;
      if(r.error)throw r.error;
      rows=(Array.isArray(r.data)?r.data:[]).filter(x=>valid(x.id)&&x.id!==uid&&typeof x.username==='string'&&x.username.trim()&&typeof x.display_name==='string');
    }catch{if(current()===uid&&owner===uid&&pending===token){rows=[];failed=true}}
    finally{if(current()===uid&&owner===uid&&pending===token){pending=null;loadedAt=Date.now();paint()}}
  }
  window.siSuggestedMount=()=>{
    const uid=current(),view=document.body.dataset.page,app=document.getElementById('app');
    const circle=view==='My Circle'||(view==='My Page'&&typeof mySection!=='undefined'&&mySection==='friends'&&!ahGuestPreview);if(!uid||!app||!(view==='Home'||circle))return;
    if(owner!==uid)reset(uid);
    if(app.querySelector('.siSuggested')){paint();void fetchRows(uid);return}
    const anchor=view==='Home'?app.querySelector('.ahLoungeSticky'):app.querySelector('.siProfileCircle .siCircleSearch,.circlebody .ahCircleStats');
    if(!anchor)return;
    const section=make('section','siSuggested'),head=make('div','siSuggestedHead'),title=make('h2','',"suggested");
    title.append(make('span','sectiondot','.'));head.append(title,button('siSuggestedMore','see all.',()=>{if(view==='Home'){expandedCircle=true;go('My Circle')}else{expandedCircle=!expandedCircle;paint()}}));
    section.setAttribute('aria-label','Suggested members');section.append(head,make('div','siSuggestedList'),make('p','siSuggestedStatus','Finding members…'));
    anchor.after(section);paint();void fetchRows(uid);
  };
  window.siSuggestedMount();
})();