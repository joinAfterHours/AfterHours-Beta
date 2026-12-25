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
const modes = ['friendly', 'romantic', 'both'];
const genders = ['woman', 'man', 'nonbinary', 'another identity'];
const defaults = {mode:'friendly', scope:'anywhere', min_age:18, max_age:120, radius:50, languages:['en'], genders:[]};
let owner, dialog, state, busy = false, resultMode, questionIndex = 0;
const rpc = async (method, args = {}) => {
  const uid = ahUser?.id;
  const {data, error} = await ahClient.rpc('si_wave_' + method, args);
  if (uid !== ahUser?.id) throw Error('Session changed.');
  if (error) throw error;
  return data;
};
function status(value) {
  if (dialog?.isConnected) dialog.querySelector('[role=status]').textContent = value;
}
async function run(action) {
  if (busy || !dialog?.isConnected || ahUser?.id !== owner) return;
  busy = true;
  status('saving…');
  try {
    await action();
    if (dialog?.querySelector('[role=status]')?.textContent === 'saving…') status('');
  } catch (error) {
    status(error.code === 'PGRST202' ? 'Same Wavelength is temporarily unavailable.' :
      'Couldn’t complete that. Check your settings or try again.');
  } finally {
    busy = false;
  }
}
function view(title) {
  const body = dialog.querySelector('.siWaveBody');
  body.replaceChildren();
  make('h3', title, body);
  return body;
}
function field(form, label, name, value, options) {
  const wrap = make('label', label, form);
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
  wrap.append(document.createTextNode(label));
  return input;
}
function preferences() {
  const body = view('your matching settings.');
  const p = {...defaults, ...state.preferences};
  make('p','Participation is optional and free. Your settings and answers stay private. Visible overlaps can appear to eligible matches.',body);
  const form = make('form','',body);
  const mode = field(form,'Connection type','mode',p.mode,modes);
  const consent = check(form,'I want to be included in romantic matches with members who also opt in.','romantic_consent',false);
  const scope = field(form,'Where to look','scope',p.scope,['anywhere','local','international']);
  const country = field(form,'Country code (for example, US)','country',p.country);
  country.maxLength = 2;
  const radius = field(form,'Local radius (km)','radius',p.radius,['25','50','100','150','250']);
  let location = {lat:p.lat ?? null,lng:p.lng ?? null};
  const locate = button(form, location.lat == null ? 'use approximate location' : 'update approximate location', () => {
    if (!navigator.geolocation) return status('Location is unavailable on this device.');
    navigator.geolocation.getCurrentPosition(({coords}) => {
      location = {lat:Math.round(coords.latitude*10)/10,lng:Math.round(coords.longitude*10)/10};
      locate.textContent = 'approximate location ready';
      status('');
    }, () => status('Location permission is needed for Local matching.'));
  });
  for (const [label,key] of [['Your age (18+)','age'],['Minimum match age','min_age'],['Maximum match age','max_age']]) {
    const input = field(form,label,key,p[key]);
    input.type='number'; input.min=18; input.max=120; input.required=true;
  }
  field(form,'Language codes, separated by commas (en, es, fr)','languages',p.languages.join(', ')).required=true;
  const gender = field(form,'Your gender (optional)','gender',p.gender,['',...genders]);
  const group = make('fieldset','',form);
  make('legend','Romantic gender preferences (optional)',group);
  for (const name of genders) check(group,name,name,p.genders.includes(name));
  for (const [label,key] of [['Pause matching','paused'],['Notify me about new matches','match_notices'],['Notify me about mutual connections','mutual_notices']]) check(form,label,key,p[key]);
  function visibility() {
    const romantic = mode.value !== 'friendly';
    for (const el of [consent.parentElement,gender.parentElement,group]) el.hidden = !romantic;
    country.parentElement.hidden = scope.value === 'anywhere';
    radius.parentElement.hidden = locate.hidden = scope.value !== 'local';
  }
  mode.onchange = scope.onchange = visibility;
  visibility();
  const submit = make('button','save settings.',form);
  submit.type = 'submit';
  form.onsubmit = event => {
    event.preventDefault();
    run(async () => {
      const data = Object.fromEntries(new FormData(form));
      if (data.mode !== 'friendly' && !consent.checked) return status('Confirm romantic opt-in to continue.');
      if (data.scope === 'local' && location.lat == null) return status('Add your approximate location for Local matching.');
      if (data.scope === 'international' && !/^[a-z]{2}$/i.test(data.country)) return status('Enter a two-letter country code.');
      if (+data.min_age > +data.max_age) return status('Minimum age must be at or below maximum age.');
      await rpc('preferences',{p:{...data, ...data.scope === 'local' ? location : {lat:null,lng:null},
        country:data.scope === 'anywhere' ? null : data.country,
        languages:data.languages.toLowerCase().split(',').map(value=>value.trim()),
        genders:data.mode === 'friendly' ? [] : genders.filter(name=>data[name]),
        gender:data.mode === 'friendly' ? null : data.gender,
        romantic_consent:consent.checked,
        paused:!!data.paused,match_notices:!!data.match_notices,mutual_notices:!!data.mutual_notices}});
      await load();
    });
  };
  if (state.preferences) {
    button(body,'back.',home);
    button(body,'delete my Same Wavelength data.',()=> {
      if (!confirm('Delete your quiz answers, preferences, saved matches and connections?')) return;
      run(async()=>{await rpc('disable'); await load();});
    }).className='siWaveDelete';
  }
}
function question(q, title, next, back) {
  const body = view(title);
  make('p',q.prompt,body);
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
  button(body,'save & continue.',()=>save(false));
  button(body,'skip.',()=>save(true));
  button(body,'back.',back);
}
function coreQuiz() {
  const steps = quiz(state.answers);
  question(steps[questionIndex],`question ${questionIndex+1} of ${steps.length}.`,async()=>{
    if (questionIndex+1 < steps.length) {questionIndex++; coreQuiz(); return;}
    await rpc('finish');
    state = await rpc('state');
    if (state.preferences.paused) home(); else await matches(resultMode);
  },()=>{if (questionIndex) {questionIndex--; coreQuiz();} else home();});
}
function extras() {
  const body = view('more to connect over.');
  for (const [name, questions] of collections) {
    const group = make('details','',body);
    make('summary',name,group);
    for (const q of questions) button(group,q.prompt,()=>question(q,name,extras,extras));
  }
  button(body,'back.',home);
}
async function matches(mode) {
  resultMode = mode;
  const rows = await rpc('matches',{p_mode:mode});
  const body = view(mode + ' matches.');
  if (state.preferences.mode==='both') button(body,mode==='friendly'?'romantic matches.':'friendly matches.',()=>run(()=>matches(mode==='friendly'?'romantic':'friendly')));
  if (!rows.length) make('p','No matches yet. Try answering more questions or updating your preferences.',body);
  for (const row of rows) {
    const card = make('article','',body);
    card.className='siWaveMatch';
    const label=row.similarity>=80?'strong wavelength':row.similarity>=60?'similar wavelength':'some things in common';
    make('h4','@'+row.username,card);
    make('p', row.mutual ? 'mutual connection.' : label, card);
    if (row.shared?.length) make('p','Shared favorites · '+row.shared.join(' · '),card);
    if (row.uncommon?.length) make('p','Rare overlap · '+row.uncommon.join(' · '),card);
    if (row.mutual) {
      const favorite=row.uncommon?.[0] || row.shared?.[0];
      make('p',favorite ? 'Try starting with “What got you into '+favorite+'?”' : 'Try starting with “What’s something you’ve been into lately?”',card);
    }
    const change = (action,value) => run(async()=>{
      await rpc('action',{p_target:row.id,p_mode:mode,p_action:action,p_value:value});
      await matches(mode);
    });
    if (row.mutual) button(card,'view profile & message.',()=>{dialog.close(); void fcOpen(row.id);});
    button(card,row.saved?'unsave.':'save.',()=>change('saved',!row.saved));
    button(card,row.interested?'withdraw interest.':'connect.',()=>change('interested',!row.interested));
    button(card,'dismiss.',()=>change('dismissed',true));
    if (!row.mutual) button(card,'view profile.',()=>{dialog.close(); void fcOpen(row.id);});
    button(card,'report.',()=>{dialog.close(); siSafetyReport('profile',row.id);});
    button(card,'block.',()=>{
      if (!confirm('Block this member and remove any friendship?')) return;
      run(async()=>{
        const {error}=await ahClient.rpc('block_member',{target:row.id});
        if(error) throw error;
        await matches(mode);
      });
    });
  }
  button(body,'back.',home);
}
function home() {
  const body = view('different lives. similar vibes.');
  const p = state.preferences;
  if (!p) {
    make('p','Find people with overlapping interests, humor and conversation styles.',body);
    button(body,'get started.',preferences);
    return;
  }
  if (p.paused) make('p','Matching is paused.',body);
  if (p.complete && !p.paused) button(body,'see matches.',()=>run(()=>matches(resultMode)));
  button(body,p.complete?'edit my answers.':'continue quiz.',()=>{
    const unanswered=quiz(state.answers).findIndex(q=>!state.answers[q.id]);
    questionIndex=Math.max(0,unanswered); coreQuiz();
  });
  if (p.complete) button(body,'answer more.',extras);
  button(body,'matching settings.',preferences);
}
async function load() {
  state = await rpc('state');
  resultMode = state.preferences?.mode === 'romantic' ? 'romantic' : 'friendly';
  home();
}
async function open(mode) {
  if (!ahUser?.id || busy) return;
  dialog?.remove();
  owner = ahUser.id;
  dialog = make('dialog','',document.body);
  dialog.className='siWaveDialog';
  dialog.setAttribute('aria-label','Same Wavelength');
  dialog.addEventListener('cancel',event=>{if(busy) event.preventDefault();});
  dialog.addEventListener('close',event=>event.currentTarget.remove());
  const header=make('header','',dialog);
  make('h2','same wavelength.',header);
  button(header,'close',()=>{if(!busy) dialog.close();});
  const body=make('div','',dialog);
  body.className='siWaveBody';
  make('p','',dialog).setAttribute('role','status');
  dialog.showModal();
  await run(async()=>{await load(); if(mode && state.preferences?.complete) await matches(mode==='wave_romantic'?'romantic':resultMode);});
  if(!body.childElementCount) button(body,'retry.',()=>run(load));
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
window.siWaveExplore = () => `<section class="siWaveExplore"><div class="siWaveHero"><svg viewBox="0 0 160 54" aria-hidden="true"><path d="M2 36 Q40 -17 80 27 T158 19"/><path d="M2 18 Q40 70 80 27 T158 36"/></svg><button onclick="siWaveOpen()"><strong>same wavelength.</strong><span>different lives. similar vibes.</span></button></div><section class="siWaveDirectory" aria-label="Discover members"><div>${tabs.map(([key,label])=>`<button data-tab="${key}" onclick="siWaveDirectory('${key}')">${label}</button>`).join('')}</div><form onsubmit="event.preventDefault();siWaveDirectory(this.parentElement.querySelector('[aria-pressed=true]')?.dataset.tab)"><input aria-label="Search members" placeholder="search usernames." maxlength="40"><button>search.</button></form><div class="siWaveMembers"></div></section></section>`;
const observer=new MutationObserver(()=>{
  const directory=document.querySelector('.siWaveDirectory');
  if(directory && !directory.dataset.initialized) {
    directory.dataset.initialized='true';
    void window.siWaveDirectory();
  }
  if(dialog?.isConnected && ahUser?.id!==owner) dialog.close();
});
observer.observe(document.getElementById('app'),{childList:true});
if(document.querySelector('.ahExplorePaused') && ahUser?.id) render();
