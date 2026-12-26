const subtitles={
  lovely:'a little corner of the internet',throwback:'my little space on the web.',
  personal:'my personal space'
};

function text(tag,value){
  const element=document.createElement(tag);
  element.textContent=value;
  return element;
}

function region(className,...children){
  const element=document.createElement('div');
  element.className=className;
  element.append(...children.filter(Boolean));
  return element;
}

function profileBar(look){
  const label=subtitles[look];
  return region('siLookSignature',text('span','socialish.'),label&&text('small',label));
}

function prependShortcut(dock,target,icon,caption,description,position){
  const tabs=dock?.querySelector('.siSharedTabs');
  if(!tabs)return;
  const button=text('button','');
  const glyph=text('span',icon);
  glyph.className='siLookSampleIcon';
  glyph.setAttribute('aria-hidden','true');
  const label=text('small',caption);
  button.type='button';
  button.dataset.lookShortcut='true';
  button.append(glyph,label);
  if(description){
    const hint=text('span',description);
    hint.className='siLookTabHint';
    button.append(hint);
  }
  button.disabled=!target;
  button.onclick=()=>target?.scrollIntoView({block:'nearest'});
  tabs.insertBefore(button,tabs.children[position]||null);
}

function welcomePanel(title,bio){
  const heading=text('h3',title);
  return region('siLookWelcome',heading,bio&&text('p',bio));
}

function supportPanel(support){
  if(!support.childElementCount)return null;
  const details=document.createElement('details');
  details.className='siLookSupporting';
  details.append(text('summary','more on this page.'),support);
  return details;
}

export function composeProfileLook(look,parts){
  const {identity,title,hero,portrait,photoColumn,personal,about,actions,dock,workspace,
    featured,support,cover,music,meta,view,bio,hideMusic,showMusic}=parts;
  const primary=view==='page';
  const supporting=primary?supportPanel(support):null;
  const centered=()=>{if(hero.dataset.photoSide==='center')identity.prepend(portrait);};
  const rail=featured.childElementCount?featured:null;
  if(primary)workspace.dataset.lookPrimary=look;
  identity.remove();

  switch(look){
    case 'minimal':
      centered();
      return [region('siLookMinimalPage',profileBar(look),identity,dock,rail,workspace,supporting)];
    case 'lovely': {
      const name=title.querySelector('h2')?.textContent.trim().replace(/\.$/,'').split(/\s+/)[0];
      if(name)cover.append(region('siLookDiaryLabel',text('strong','with love, '+name.toLowerCase()+'.'),text('small','the art of little things')));
      photoColumn.append(title);
      if(actions?.childElementCount)personal.append(actions);
      const diary=region('siLookDiary',primary&&text('h3','the diary.'),workspace);
      return [profileBar(look),cover,dock,region('siLookEditorial',diary,region('siLookDiarySidebar',identity)),supporting];
    }
    case 'midnight':
      centered();
      return [identity,dock,region('siLookArchive',workspace),supporting];
    case 'throwback':
      if(actions?.childElementCount)personal.append(region('siLookContact',text('strong','contacting.'),actions));
      if(music){music.classList.add('siLookRetroMusic');identity.append(music);}
      else if(showMusic)identity.append(region('siLookRetroTrackStatus',text('span','♫ profile music'),text('small','no track selected')));
      return [region('siLookRetroPage',profileBar(look),identity,dock,rail,workspace,supporting)];
    case 'personal':
      personal.prepend(region('siLookIntro',text('small','hello, i’m'),title));
      if(dock){
        prependShortcut(dock,about,'','About me','',1);
        personal.append(dock);
      }
      hero.classList.remove('siProfilePhotoOnly');
      return [region('siLookPortfolio',profileBar(look),identity,
        primary&&region('siLookJournalLabel',text('h3','life, lately.')),workspace,supporting)];
    case 'hub': {
      personal.prepend(title);
      hero.classList.remove('siProfilePhotoOnly');
      prependShortcut(dock,about,'○','about.','get to know me',1);
      if(!hideMusic)prependShortcut(dock,music,'♫','music.','on repeat',5);
      const window=region('siLookWindow',primary&&welcomePanel('hey, you found me.',bio),workspace);
      return [profileBar(look),identity,region('siLookDashboard',dock,window),supporting];
    }
    case 'cover':
      if(hero.dataset.photoSide==='banner'){
        cover.append(profileBar(look),region('siLookCoverCaption',title,meta));
        identity.prepend(cover);
      }
      return [identity,dock,workspace,supporting];
    case 'words':
      return [dock,region('siLookJournal',workspace),region('siLookMasthead',title,identity),supporting];
    case 'offline':
      hero.prepend(title);
      if(music)identity.append(music);
      return [identity,region('siLookIndex',region('siLookIndexRail',text('h3','/ index'),dock),workspace),supporting];
    case 'daydream': {
      centered();
      cover.className='siLookWallpaper';
      cover.append(profileBar(look),identity);
      const window=region('siLookWindow',primary&&welcomePanel('stay a little while.',bio),workspace);
      return [cover,region('siLookDaydreamDesk',dock,window),supporting];
    }
    default:
      throw new Error('Unsupported profile composition');
  }
}

export function arrangePrimaryPosts(container){
  const rows=container.querySelector('.ahSharedRows');
  if(!rows)return;
  const type=container.closest('[data-look-primary]')?.dataset.lookPrimary;
  if(!['midnight','words','cover','lovely'].includes(type))return;
  const items=Array.from(rows.querySelectorAll(':scope > article'));
  for(const post of items){
    const clipping=post.querySelector('.siRepostClipping');
    const photo=post.querySelector('.ahWallGallery img, :scope > img, .ahSharedMedia img');
    post.dataset.lookEntry=clipping?'clipping':photo?'photo':'note';
    delete post.dataset.lookLead;
  }
  if(type==='words'){
    const notes=items.filter(post=>post.dataset.lookEntry==='note');
    const lead=notes[0]||items[0];
    if(lead){lead.dataset.lookLead='true';rows.prepend(lead,...notes.slice(1,3));}
  }else if(type==='cover'||type==='midnight'){
    const photos=items.filter(post=>post.dataset.lookEntry==='photo'||post.querySelector('.ahSharedMedia img'));
    if(photos.length)rows.prepend(...photos);
  }
}
