import {quiz, collections} from './wavelength-questions.js';

const make = (tag, value, parent) => {
  const el = document.createElement(tag);
  if (value) el.textContent = value;
  parent?.append(el);
  return el;
};
const button = (parent, label, action) => {
  const el = make('button', label, parent);
  el.type = 'button';
  el.onclick = action;
  return el;
};
const genders = ['woman', 'man', 'nonbinary', 'another identity'];
const defaults = {mode:'friendly', scope:'anywhere', min_age:18, max_age:120, radius:50, languages:['en'], genders:[]};
let owner, surface, state, busy = false, resultMode, questionIndex = 0;
const rpc = async (method, args = {}) => {
  const uid = ahUser?.id;
  const {data, error} = await ahClient.rpc('si_wave_' + method, args);
  if (uid !== ahUser?.id) throw Error('Session changed.');
  if (error) throw error;
  return data;
};
function status(value) {
  if (surface?.isConnected) surface.querySelector('[role=status]').textContent = value;
}
async function run(action) {
  if (busy || !surface?.isConnected || ahUser?.id !== owner) return;
  busy = true;
  status('saving…');
  try {
    await action();
    if (surface?.querySelector('[role=status]')?.textContent === 'saving…') status('');
  } catch (error) {
    status(error.code === 'PGRST202' ? 'Same Wavelength is temporarily unavailable.' :
      'Couldn’t complete that. Check your settings or try again.');
  } finally {
    busy = false;
  }
}
function view(title) {
  const body = surface.querySelector('.siWaveBody');
  body.replaceChildren();
  body.classList.remove('siWaveWelcome');
  const heading = make('h2', title, body);
  heading.tabIndex = -1;
  body.dataset.editorial=title==='same wavelength.'?'cover':title.includes('people.')||title.includes('chemistry.')?'matches':'inside';
  heading.focus({preventScroll:true});
  document.getElementById('app').scrollTop = 0;
  return body;
}
function field(form, label, name, value, options) {
  const wrap = make('label', '', form);
  make('span',label,wrap);
  const input = make(options ? 'select' : 'input', '', wrap);
  input.name = name;
  if (options) for (const choice of options) {
    const item = make('option', choice || 'any / unspecified', input);
    item.value = choice;
  }
  input.value = value ?? '';
  return input;
}
function check(form, label, name, checked) {
  const wrap = make('label', '', form);
  const input = make('input', '', wrap);
  input.type = 'checkbox';
  input.name = name;
  input.checked = Boolean(checked);
  make('span',label,wrap);
  return input;
}
const displayLanguage = new Intl.DisplayNames(['en'],{type:'language',fallback:'none'});
const languageOptions = [...new Set([
  ...Array.from({length:676},(_,i)=>String.fromCharCode(97+Math.floor(i/26),97+i%26)),
  'fil','yue','haw','sco','gsw','nan','cmn'
])].map(code=>[code,displayLanguage.of(code)]).filter(([,name])=>name).sort((a,b)=>a[1].localeCompare(b[1]));
const scopeNames = {local:'local',international:'international',anywhere:'anywhere'};
const disclaimer = 'hey, just a little heads-up. we’re not a dating site. we’re a place for genuine connections. if something more happens naturally, that’s pretty cool too. respect boundaries. read the room. let things happen naturally.';
function required(input) {
  input.required = true;
  input.closest('label').classList.add('siWaveRequired');
}
function choose(parent, legend, name, choices, value, change) {
  const group=make('fieldset','',parent);
  make('legend',legend,group);
  group.className='siWaveCards';
  for(const [key,label,description] of choices) {
    const card=make('label','',group);
    const option=make('input','',card);
    Object.assign(option,{type:'radio',name,value:key,checked:key===value,required:true});
    make('strong',label,card);
    make('small',description,card);
    option.onchange=()=>change(key);
  }
}
function preferences(firstStep=0) {
  const existing = state.preferences;
  const draft = {...defaults,...existing};
  let step=firstStep;
  let consent=false;
  const pages=['how do you want to connect?','where should we look?','who’s on your wavelength?'];
  function paint() {
    const body=view(pages[step]);
    make('p',`matching setup · ${step+1} of 3`,body).className='siWaveMeta';
    make('p','highlighted fields are required.',body).className='siWaveMeta';
    const form=make('form','',body);
    if(step===0) {
      choose(form,'connection type','mode',[
        ['friendly','friendly.','find people you’d want to call a friend.'],
        ['romantic','romantic.','meet people who also choose romantic matching.'],
        ['both','both.','see friendly and romantic matches separately.']
      ],draft.mode,value=>{draft.mode=value;consent=false;paint();body.querySelector('[name="mode"]:checked')?.focus();});
      if(draft.mode!=='friendly') {
        make('p',disclaimer,form);
        const opt=check(form,'include me in romantic matching with other members who opt in.','romantic_consent',consent);
        required(opt);
        opt.onchange=()=>{consent=opt.checked;};
        field(form,'your gender (optional)','gender',draft.gender,['',...genders]).onchange=e=>{draft.gender=e.target.value;};
        const group=make('fieldset','',form);
        make('legend','romantic gender preferences (optional)',group);
        for(const name of genders) check(group,name,name,draft.genders.includes(name)).onchange=e=>{
          draft.genders=genders.filter(item=>group.elements.namedItem(item).checked);
        };
      }
    }
    if(step===1) {
      choose(form,'matching area','scope',[
        ['local','local.','look near your approximate location.'],
        ['international','international.','look outside your country.'],
        ['anywhere','anywhere.','connect across locations.']
      ],draft.scope,value=>{draft.scope=value;paint();body.querySelector('[name="scope"]:checked')?.focus();});
      if(draft.scope==='international') {
        const country=field(form,'your country code (e.g. US)','country',draft.country);
        Object.assign(country,{maxLength:2,pattern:'[A-Za-z]{2}',autocomplete:'country'});
        required(country);
        country.oninput=()=>{draft.country=country.value;};
      }
      if(draft.scope==='local') {
        const radius=field(form,'distance (km)','radius',draft.radius,['25','50','100','150','250']);
        required(radius);
        radius.onchange=()=>{draft.radius=+radius.value;};
        const locate=button(form,draft.lat!=null?'approximate location ready · update':'use approximate location',()=>{
          if(!navigator.geolocation) return status('location is unavailable on this device.');
          navigator.geolocation.getCurrentPosition(({coords})=>{
            if(!locate.isConnected)return;
            draft.lat=Math.round(coords.latitude*10)/10;
            draft.lng=Math.round(coords.longitude*10)/10;
            locate.textContent='approximate location ready · update';
            status('');
          },()=>status('allow location access to use local matching.'));
        });
        make('small','only an approximate location is stored for matching. other members never see it.',form);
      }
    }
    if(step===2) {
      const age=field(form,'your age (18+)','age',draft.age);
      Object.assign(age,{type:'number',min:18,max:120,inputMode:'numeric'});
      required(age);
      age.oninput=()=>{draft.age=age.value;};
      const range=make('fieldset','',form);
      make('legend','match age range',range);
      const number=make('output','',range);
      const min=field(range,'youngest','min_age',18);
      const max=field(range,'oldest','max_age',120);
      for(const item of [min,max]) Object.assign(item,{type:'range',min:18,max:120});
      min.value=draft.min_age;
      max.value=draft.max_age;
      const sync=()=>{number.textContent=`${draft.min_age}–${draft.max_age}`;};
      min.oninput=()=>{draft.min_age=+min.value; if(+max.value<+min.value) max.value=min.value; draft.max_age=+max.value;sync();};
      max.oninput=()=>{draft.max_age=+max.value; if(+min.value>+max.value) min.value=max.value; draft.min_age=+min.value;sync();};
      sync();
      const language=field(form,'languages','language','');
      language.type='search';
      language.closest('label').classList.add('siWaveRequired');
      language.setAttribute('aria-required','true');
      language.setAttribute('aria-describedby','wave-language-help');
      const help=make('small','choose at least one language.',form);
      help.id='wave-language-help';
      const choices=make('div','',form);
      choices.className='siWaveChips';
      const draw=()=>{
        choices.replaceChildren();
        const selected=draft.languages.map(code=>[code,displayLanguage.of(code)||code]);
        const query=language.value.trim().toLowerCase();
        const found=languageOptions.filter(([code,name])=>!draft.languages.includes(code)&&name.toLowerCase().includes(query));
        for(const [code,name] of [...selected,...found.slice(0,8)]) {
          const chip=button(choices,name,()=>{
            const index=draft.languages.indexOf(code);
            if(index>=0) draft.languages.splice(index,1);
            else if(draft.languages.length<12) draft.languages.push(code);
            draw();
            language.focus();
          });
          chip.setAttribute('aria-pressed',String(draft.languages.includes(code)));
        }
      };
      draft.languages=[...draft.languages];
      language.oninput=draw;
      draw();
    }
    const controls=make('div','',form);
    controls.className='siWaveControls';
    button(controls,'back.',()=>{if(step>firstStep) {step--;paint();} else void home();});
    const submit=make('button',step===2||firstStep===1&&step===1&&existing?'save preferences.':'next.',controls);
    submit.type='submit';
    submit.className='siWavePrimary';
    form.onsubmit=event=>{
      event.preventDefault();
      if(step===1&&draft.scope==='local'&&draft.lat==null) return status('add an approximate location to continue.');
      if(step===2&&!draft.languages.length) return status('choose at least one language.');
      if(step<2 && !(firstStep===1&&step===1&&existing)) {step++;paint();return;}
      run(async()=>{
        await rpc('preferences',{p:{...draft,
          country:draft.scope==='anywhere'?null:draft.country,
          lat:draft.scope==='local'?draft.lat:null,lng:draft.scope==='local'?draft.lng:null,
          gender:draft.mode==='friendly'?null:draft.gender,
          genders:draft.mode==='friendly'?[]:draft.genders,
          romantic_consent:consent||Boolean(firstStep===1&&existing&&existing.mode!=='friendly')}});
        state=await rpc('state');
        if(existing) await home();
        else {questionIndex=0;coreQuiz();}
      });
    };
  }
  draft.languages=[...draft.languages];
  paint();
}
function settings() {
  const body=view('matching settings.');
  button(body,'connection and matching preferences. ›',()=>preferences()).className='siWaveNavRow';
  const form=make('form','',body);
  const p=state.preferences;
  for(const [key,label] of [['paused','pause matching'],['match_notices','notify me about new matches'],['mutual_notices','notify me about mutual connections']]) {
    check(form,label,key,p[key]);
  }
  const save=make('button','save settings.',form);
  save.className='siWavePrimary';
  save.type='submit';
  form.onsubmit=event=>{
    event.preventDefault();
    const data=new FormData(form);
    run(async()=>{
      await rpc('preferences',{p:{...p,romantic_consent:p.mode!=='friendly',
        paused:data.has('paused'),match_notices:data.has('match_notices'),mutual_notices:data.has('mutual_notices')}});
      await load();
    });
  };
  button(body,'delete my Same Wavelength data.',()=>{
    if(!confirm('Delete your quiz answers, preferences, saved matches and connections?')) return;
    run(async()=>{await rpc('disable');await load();});
  }).className='siWaveDelete';
  button(body,'back.',()=>void home());
}
function question(q, title, next, back, progress) {
  const body = view(q.prompt);
  const meta=make('div','',body);
  meta.className='siWaveProgress';
  if(progress) {
    const bar=make('progress','',meta);
    Object.assign(bar,{max:progress.total,value:progress.current});
    bar.setAttribute('aria-label','quiz progress');
  }
  make('small',title,meta);
  body.dataset.editorial='quiz';
  body.prepend(meta);
  const saved = state.answers[q.id];
  const selected = new Set(saved?.values || []);
  const multiple = ['many','favorites'].includes(q.format);
  let pending = Promise.resolve();
  const persist = values => {
    const hiddenValue = hidden.checked;
    const uid = owner;
    pending = pending.catch(()=>{}).then(async()=>{
      if (uid !== ahUser?.id || uid !== owner) return;
      await rpc('answer',{p_question:q.id,p_values:values,p_hidden:hiddenValue});
      state.answers[q.id]={values,hidden:hiddenValue};
    });
    pending.catch(()=>status('Couldn’t autosave this answer. Try saving again.'));
    return pending;
  };
  const list = make('div','',body);
  list.className='siWaveChoices';
  function option(label) {
    const el = button(list,label,()=>{
      if (selected.has(label)) selected.delete(label);
      else if (!multiple) {selected.clear(); selected.add(label);}
      else if (selected.size < 8) selected.add(label);
      for (const item of list.children) item.setAttribute('aria-pressed',String(selected.has(item.textContent)));
      void persist([...selected]);
    });
    el.setAttribute('aria-pressed',String(selected.has(label)));
  }
  const options = new Set([...q.options,...selected]);
  options.forEach(option);
  if (q.format === 'favorites') {
    const search=field(body,'search favorites','search','');
    search.type='search';
    body.insertBefore(search.parentElement,list);
    search.oninput=()=>{
      const filter=search.value.trim().toLowerCase();
      for(const item of list.children) item.hidden=!selected.has(item.textContent)&&!item.textContent.toLowerCase().includes(filter);
    };
    const form = make('form','',body);
    const input = field(form,'Add your own favorite','favorite','');
    input.maxLength=100;
    const submit = make('button','add.',form);
    submit.type='submit';
    form.onsubmit = event => {
      event.preventDefault();
      const label = input.value.trim();
      if (!label || selected.size >= 8) return;
      if (!options.has(label)) {options.add(label); option(label);}
      selected.add(label);
      for (const item of list.children) item.setAttribute('aria-pressed',String(selected.has(item.textContent)));
      void persist([...selected]);
      input.value='';
    };
  }
  const hidden = check(body,'Keep this answer out of matching','hidden',saved?.hidden);
  hidden.onchange=()=>void persist([...selected]);
  const save = skip => run(async()=>{
    const values = skip ? [] : [...selected];
    await persist(values);
    await next();
  });
  const controls=make('div','',body);
  controls.className='siWaveControls';
  button(controls,'back.',()=>run(async()=>{await pending;await back();}));
  button(controls,'skip.',()=>save(true));
  button(controls,'next.',()=>save(false)).className='siWavePrimary';
}
function coreQuiz() {
  const steps = quiz(state.answers);
  question(steps[questionIndex],`question ${questionIndex+1} of ${steps.length}.`,async()=>{
    if (questionIndex+1 < steps.length) {questionIndex++; coreQuiz(); return;}
    await rpc('finish');
    state = await rpc('state');
    await home();
  },()=>{if (questionIndex) {questionIndex--; coreQuiz();} else return home();},{current:questionIndex+1,total:steps.length});
}
function extras() {
  const body = view('a little deeper.');
  for (const [name, questions] of collections) {
    const group = make('details','',body);
    make('summary',name,group);
    for (const q of questions) button(group,q.prompt,()=>question(q,name,extras,extras));
  }
  button(body,'back.',home);
}
function matchDetails(row,mode,savedOnly) {
  const body=view('@'+row.username);
  const details=make('div','',body);
  details.className='siWaveMatchDetail';
  make('p',`${row.similarity}% compatible${row.mutual?' · mutual connection':''}`,details);
  if(row.uncommon?.length) {
    const reveal=make('details','',details);
    reveal.className='siWaveReveal';
    make('summary','wait, you too?',reveal);
    make('p',row.uncommon.join(' · '),reveal);
  }
  if(row.shared?.length) make('p','shared favorites · '+row.shared.join(' · '),details);
  if(row.mutual) {
    const favorite=row.uncommon?.[0]||row.shared?.[0];
    make('p',favorite?`try starting with “what got you into ${favorite}?”`:'try starting with “what’s something you’ve been into lately?”',details);
  }
  const change=(action,value)=>run(async()=>{
    await rpc('action',{p_target:row.id,p_mode:mode,p_action:action,p_value:value});
    await matches(mode,savedOnly);
  });
  const actions=make('div','',details);
  actions.className='siWaveControls';
  button(actions,row.mutual?'view profile & message.':'view profile.',()=>void fcOpen(row.id));
  button(actions,row.saved?'unsave.':'save.',()=>change('saved',!row.saved));
  button(actions,row.interested?'withdraw interest.':'connect.',()=>change('interested',!row.interested)).className='siWavePrimary';
  button(details,'dismiss.',()=>change('dismissed',true));
  button(details,'report.',()=>siSafetyReport('profile',row.id));
  button(details,'block.',()=>{
    if(!confirm('Block this member and remove any friendship?')) return;
    run(async()=>{
      const {error}=await ahClient.rpc('block_member',{target:row.id});
      if(error) throw error;
      await matches(mode,savedOnly);
    });
  });
  button(body,'back.',()=>run(()=>matches(mode,savedOnly)));
}
function matchRow(parent,row,mode,savedOnly) {
  const item=button(parent,'',()=>matchDetails(row,mode,savedOnly));
  item.className='siWaveMember';
  const portrait=make('span',row.username.charAt(0),item);
  portrait.className='siWaveAvatar';
  const showPhoto=url=>{
    if(!url || !item.isConnected) return;
    const avatar=make('img','',portrait);
    avatar.alt='';
    avatar.loading='lazy';
    avatar.referrerPolicy='no-referrer';
    avatar.onerror=()=>avatar.remove();
    avatar.src=url;
  };
  const images=fcProfiles[row.id]?.images;
  if(images?.avatar) showPhoto(images.avatar);
  else if(/^https:\/\//i.test(row.avatar||'')) showPhoto(row.avatar);
  else void fcFetch(row.id).then(profile=>showPhoto(profile?.images?.avatar)).catch(()=>{});
  const copy=make('span','',item);
  make('strong','@'+row.username,copy);
  if(row.shared?.length) make('small',row.shared.slice(0,2).join(' · '),copy);
  else if(row.mutual) make('small','mutual connection.',copy);
  make('span',`${row.similarity}%`,item).className='siWaveScore';
}
function startQuiz() {
  const unanswered=quiz(state.answers).findIndex(q=>!state.answers[q.id]);
  questionIndex=Math.max(0,unanswered);
  coreQuiz();
}
async function matches(mode,savedOnly=false) {
  const p=state.preferences;
  if(p.mode!=='both') mode=p.mode;
  resultMode=mode;
  const body=view(savedOnly?'saved matches.':mode==='friendly'?'your kind of people.':'a little chemistry.');
  if(p.mode==='both') {
    const tabs=make('div','',body);
    tabs.className='siWaveTabs';
    tabs.setAttribute('aria-label','match type');
    for(const type of ['friendly','romantic']) {
      button(tabs,type+'.',()=>run(()=>matches(type,savedOnly))).setAttribute('aria-pressed',String(mode===type));
    }
  }
  button(body,`matching ${scopeNames[p.scope]}${p.scope==='local'?` · ${p.radius} km`:''} · change.`,
    ()=>preferences(1)).className='siWaveNavRow';
  const list=make('div','',body);
  list.className='siWaveMatchList';
  const loading=make('p',p.paused?'matching is paused.':'looking for your people…',list);
  if(!p.paused) {
    try {
      const results=await rpc('matches',{p_mode:mode});
      if(!body.isConnected||!loading.isConnected) return;
      loading.remove();
      const rows=savedOnly?results.filter(row=>row.saved):results;
      if(!rows.length) {
        make('h3',savedOnly?'no saved matches yet.':'your people are out there.',list);
        if(!savedOnly) {
          make('p','just not on your wavelength yet. we’ll keep looking as more people join.',list);
          button(list,'answer more questions.',extras);
          button(list,'adjust matching preferences.',()=>preferences());
        }
      }
      for(const row of rows) matchRow(list,row,mode,savedOnly);
    } catch {
      loading.textContent='couldn’t load matches.';
      button(list,'try again.',()=>run(()=>matches(mode,savedOnly)));
    }
  }
  const nav=make('div','',body);
  nav.className='siWaveDashboardNav';
  for(const [label,action] of [
    ['a little deeper.',extras],['edit answers.',startQuiz],
    [savedOnly?'all matches.':'saved matches.',()=>run(()=>matches(mode,!savedOnly))],
    ['matching settings.',settings]
  ]) button(nav,label+' ›',action).className='siWaveNavRow';
}
const waves='<svg class="siWaveArt" viewBox="0 0 160 54" aria-hidden="true"><path d="M2 36 Q40 -17 80 27 T158 19"/><path d="M2 18 Q40 70 80 27 T158 36"/></svg>';
async function home() {
  const p=state.preferences;
  if(p?.complete) return matches(resultMode);
  const body=view(p?'pick up where you left off.':'same wavelength.');
  if(!p) {
    body.classList.add('siWaveWelcome');
    body.insertAdjacentHTML('afterbegin',waves);
    const headline=make('h3','different lives.',body);
    headline.append(document.createElement('br'),document.createTextNode('similar vibes.'));
    const intro=make('p','a few oddly specific questions.',body);
    intro.append(document.createElement('br'),document.createTextNode('a chance to meet someone who just gets you.'));
    make('small','about 2 minutes · completely optional',body);
    button(body,'find my people.',()=>preferences()).className='siWavePrimary';
    button(body,'skip for now.',exit);
  } else {
    button(body,'continue quiz.',startQuiz).className='siWavePrimary';
    button(body,'matching settings.',settings);
  }
}
async function load(mode) {
  state=await rpc('state');
  resultMode=mode==='wave_romantic'||state.preferences?.mode==='romantic'?'romantic':'friendly';
  await home();
}
function exit() {
  surface=null;
  if(page==='Explore') render();
}
function mount(root) {
  root.hidden=false;
  root.closest('.siWaveExplore').querySelectorAll('.siWaveHero,.siWaveDirectory').forEach(el=>{el.hidden=true;});
  root.append(surface);
}
async function open(mode) {
  if(!ahUser?.id||busy) return;
  if(page!=='Explore') go('Explore');
  const root=document.querySelector('.siWaveRoute');
  if(!root)return;
  owner=ahUser.id;
  surface=make('section','');
  surface.className='siWaveExperience';
  surface.setAttribute('aria-label','Same Wavelength');
  button(surface,'‹ explore.',exit).className='siWaveExit';
  make('div','',surface).className='siWaveBody';
  make('p','',surface).setAttribute('role','status');
  mount(root);
  await run(()=>load(mode));
  if(surface?.isConnected&&!surface.querySelector('.siWaveBody').childElementCount) {
    button(surface.querySelector('.siWaveBody'),'try again.',()=>run(()=>load(mode)));
  }
}
window.siWaveOpen = open;

const tabs=[['suggested','suggested.'],['new','new here.'],['all','all members.']];
let directoryRevision=0;
window.siWaveDirectory = async (tab='suggested', offset=0) => {
  const root=document.querySelector('.siWaveDirectory');
  if (!root) return;
  const rev=++directoryRevision;
  const output=root.querySelector('.siWaveMembers');
  const input=root.querySelector('input');
  const query=input.value.trim();
  root.querySelectorAll('[data-tab]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.tab===tab)));
  if (!offset) output.replaceChildren();
  const message=make('p','loading members…',output);
  try {
    const rows=await rpc('discover',{p_tab:tab,p_query:query,p_offset:offset});
    if(!root.isConnected || rev!==directoryRevision) return;
    message.remove();
    if(!offset && !rows.length) make('p','No members found.',output);
    for(const row of rows) button(output,'@'+row.username,()=>void fcOpen(row.id));
    if(rows.length===25) {
      const more=button(output,'load more.',()=>{more.remove(); void window.siWaveDirectory(tab,offset+25);});
    }
  } catch {
    if(rev===directoryRevision) message.textContent='Member discovery is temporarily unavailable.';
  }
};
window.siWaveExplore = () => `<section class="siWaveExplore"><div class="siWaveHero"><svg viewBox="0 0 160 54" aria-hidden="true"><path d="M2 36 Q40 -17 80 27 T158 19"/><path d="M2 18 Q40 70 80 27 T158 36"/></svg><button onclick="siWaveOpen()"><strong>same wavelength.</strong><span>different lives. similar vibes.</span></button></div><div class="siWaveRoute" hidden></div><section class="siWaveDirectory" aria-label="Discover members"><div>${tabs.map(([key,label])=>`<button data-tab="${key}" onclick="siWaveDirectory('${key}')">${label}</button>`).join('')}</div><form onsubmit="event.preventDefault();siWaveDirectory(this.parentElement.querySelector('[aria-pressed=true]')?.dataset.tab)"><input aria-label="Search members" placeholder="search usernames." maxlength="40"><button>search.</button></form><div class="siWaveMembers"></div></section></section>`;
const observer=new MutationObserver(()=>{
  if(surface && ahUser?.id!==owner) {surface=null;state=null;}
  const route=document.querySelector('.siWaveRoute');
  if(surface && route && !surface.isConnected) mount(route);
  const directory=document.querySelector('.siWaveDirectory');
  if(directory && !directory.hidden && !directory.dataset.initialized) {
    directory.dataset.initialized='true';
    void window.siWaveDirectory();
  }

});
observer.observe(document.getElementById('app'),{childList:true});
if(document.querySelector('.ahExplorePaused') && ahUser?.id) render();
