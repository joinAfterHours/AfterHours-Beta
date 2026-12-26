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

function welcomePanel(title,bio){
  const heading=text('h3',title);
  return region('siLookWelcome',heading,bio&&text('p',bio));
}

function supportPanel(support){
  if(!support.childElementCount)return null;
  support.classList.add('siLookMemberSections');
  return support;
}

export function composeProfileLook(look,parts){
  const {identity,title,hero,portrait,photoColumn,personal,about,actions,dock,workspace,
    featured,support,cover,music,meta,view,bio,hideMusic,showMusic,interests=[]}=parts;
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
      const favorites=supporting?.querySelector('[data-studio-section="favorites"]');
      return [profileBar(look),cover,dock,region('siLookEditorial',diary,
        region('siLookDiarySidebar',identity,favorites)),supporting];
    }
    case 'midnight':
      centered();
      return [identity,dock,region('siLookArchive',workspace),supporting];
    case 'throwback':
      if(actions?.childElementCount)personal.append(region('siLookContact',text('strong','contacting.'),actions));
      if(music){music.classList.add('siLookRetroMusic');identity.append(music);}
      else if(showMusic)identity.append(region('siLookRetroTrackStatus',text('span','♫ profile music'),text('small','no track selected')));
      return [region('siLookRetroPage',profileBar(look),identity,dock,rail,supporting,workspace)];
    case 'personal':
    case 'hub':
    case 'cover': {
      const favorites=supporting?.querySelector('[data-studio-section="favorites"]');
      personal.prepend(title);
      if(meta)title.after(meta);
      if(look==='cover')cover.append(text('span','cover.'));
      if(look==='hub'&&music)music.remove();
      hero.classList.remove('siProfilePhotoOnly');
      identity.classList.add('siApprovedPhotoIdentity');
      identity.prepend(cover);
      if(look==='personal')return [region('siApprovedPhotoProfile siScrapbookProfile',identity,dock,rail,workspace,supporting)];
      if(look==='hub'){
        if(favorites){
          const summary=favorites.querySelector('summary');
          if(summary)summary.setAttribute('aria-label','My Circle favorites');
        }
        const interestsPanel=interests.length?region('siHubInterests',text('h3','interests.'),...interests.slice(0,6).map(value=>text('span',value))):null;
        const widgets=music||interestsPanel?region('siApprovedHubWidgets',music,interestsPanel):null;
        const circle=favorites?region('siHubCircle',text('h3','my circle.'),favorites):null;
        if(circle){
          const faces=Array.from(favorites.querySelectorAll('.ahTopFriendLink'));
          if(faces.length){const rail=region('siFriendPortraitRail',...faces);favorites.remove();circle.append(rail);}
        }
        return [region('siApprovedPhotoProfile siModularProfile',identity,dock,widgets,circle,workspace,supporting)];
      }
      return [region('siApprovedPhotoProfile siEditorialCover',identity,dock,workspace,supporting)];
    }
    case 'words':
      return [region('siLookMasthead',title,identity),dock,region('siLookJournal',workspace),supporting];
    case 'offline':
      personal.prepend(title);
      if(meta)title.after(meta);
      if(music)identity.append(music);
      return [identity,region('siLookIndex',region('siLookIndexRail',text('h3','/ index'),dock),workspace),supporting];
    case 'daydream': {
      centered();
      cover.className='siLookWallpaper';
      identity.append(dock);
      cover.append(text('span','daydream.'),identity);
      const welcome=primary&&welcomePanel('stay a little while.',null);
      return [cover,region('siLookDaydreamDesk',welcome,workspace,supporting)];
    }
    default:
      throw new Error('Unsupported profile composition');
  }
}


function postData(article){
  const clip=article.querySelector('.siRepostClipping');
  const image=article.querySelector('.ahSharedMedia img, :scope > img');
  const copy=article.querySelector(':scope > p')?.textContent.trim()||'';
  const title=article.querySelector(':scope > strong, :scope > h3')?.textContent.trim()||'';
  const stamp=article.querySelector('time')?.getAttribute('datetime');
  const date=stamp?new Date(stamp):null;
  return {
    id:article.dataset.wallPost, kind:clip?'clipping':image?'photo':'note',
    image, copy, title, date:date&&Number.isFinite(date.getTime())?date:null, clip
  };
}

function writeDate(post,terminal=false){
  if(!post.date)return null;
  const date=post.date.toLocaleDateString(undefined,terminal?
    {year:'2-digit',month:'2-digit',day:'2-digit'}:{month:'short',day:'numeric'});
  const el=text('time',date);
  el.dateTime=post.date.toISOString();
  return el;
}

function splitHeadline(post){
  if(post.title)return [post.title,post.copy];
  const sentence=post.copy.match(/^(.{12,82}?[.!?])(?:\s|$)/)?.[1];
  if(sentence)return [sentence,post.copy.slice(sentence.length).trim()];
  const words=post.copy.split(/\s+/);
  if(words.length<=9)return [post.copy,''];
  return [words.slice(0,9).join(' ')+'…',post.copy];
}

function figure(post){
  if(!post.image?.getAttribute('src'))return null;
  const image=document.createElement('img');
  image.src=post.image.getAttribute('src');
  image.alt=post.image.alt||'Profile photograph';
  return region('siLookEntryMedia',image);
}

function clipping(post){
  if(!post.clip)return null;
  const author=post.clip.querySelector('.siRepostByline')?.textContent.trim();
  const copy=post.clip.querySelector('p')?.textContent.trim()||post.clip.textContent.trim();
  const quote=text('blockquote',copy);
  quote.className='siLookClipping';
  if(author)quote.prepend(text('cite',author));
  return quote;
}

function openControl(post,activate,caption='read post.'){
  if(!post.id||!activate)return null;
  const button=text('button',caption);
  button.type='button';
  button.className='siLookPostLink';
  button.onclick=()=>activate(post.id);
  return button;
}

function entry(post,activate,mode='standard'){
  const article=document.createElement('article');
  article.className='siLookEntry siLookEntry-'+mode;
  article.dataset.kind=post.kind;
  const [headline,remainder]=splitHeadline(post);
  const editorial=mode==='lead'||mode==='short';
  const heading=editorial&&headline?text(mode==='lead'?'h3':'h4',headline):post.title?text('h4',post.title):null;
  const copy=editorial?remainder:post.copy;
  const media=figure(post);
  const content=mode==='feature'?[media,heading]:[heading,media];
  const date=writeDate(post,mode==='terminal');
  const action=openControl(post,activate,mode==='terminal'?'open ↗':undefined);
  const metadata=mode==='terminal'&&(date||action)?region('siLookTerminalMeta',date,action):null;
  article.append(...[mode!=='terminal'&&date,...content,copy&&text('p',copy),
    clipping(post),mode==='terminal'?metadata:action].filter(Boolean));
  return article;
}

function archive(posts,activate){
  const photos=posts.filter(post=>post.image);
  const notes=posts.filter(post=>!post.image);
  const queue=[];
  while(photos.length||notes.length){
    queue.push(...[photos.shift(),notes.shift(),photos.shift()].filter(Boolean));
  }
  return region('siLookPhotoArchive',...queue.map(post=>{
    const media=figure(post);
    const label=post.title||post.copy||'Open photograph';
    const button=text('button','');
    button.type='button';
    button.className='siLookArchiveTile';
    button.setAttribute('aria-label',label);
    button.append(media||text('p',label));
    button.onclick=()=>{
      if(post.id&&activate){activate(post.id);return;}
      const dialog=document.createElement('dialog');
      dialog.className='siLookPreviewLightbox';
      const close=text('button','close.');
      close.type='button';
      close.onclick=()=>dialog.close();
      dialog.append(close,figure(post)||text('p',label));
      if(post.image&&post.copy)dialog.append(text('p',post.copy));
      dialog.addEventListener('close',()=>dialog.remove(),{once:true});
      button.closest('dialog')?.append(dialog);
      if(!dialog.isConnected)document.body.append(dialog);
      dialog.showModal();
    };
    return button;
  }));
}

function magazine(posts,activate){
  const notes=posts.filter(post=>post.kind==='note');
  const lead=notes[0]||posts[0];
  const briefs=notes.slice(1,3);
  const features=posts.filter(post=>post!==lead&&!briefs.includes(post));
  return region('siLookMagazine',
    region('siLookLeadStory',text('small','from the editor'),entry(lead,activate,'lead')),
    briefs.length&&region('siLookBriefs',...briefs.map(post=>entry(post,activate,'short'))),
    region('siLookFeatures',...features.map(post=>entry(post,activate,'feature')))
  );
}

function photoStrip(posts,title){
  const photos=posts.filter(post=>post.image).slice(0,5).map(figure);
  return photos.length?region('siApprovedPhotoShelf',title&&text('h3',title),region('siApprovedPhotoStrip',...photos)):null;
}

function presentedPosts(look,posts,activate){
  switch(look){
    case 'midnight': return archive(posts,activate);
    case 'words': return magazine(posts,activate);
    case 'lovely': {
      const first=posts.find(post=>post.image)||posts[0];
      return region('siLookDiaryEntries',entry(first,activate,'feature'),
        ...posts.filter(post=>post!==first).map(post=>entry(post,activate,post.image?'feature':'short')));
    }
    case 'cover': {
      const featured=posts.find(post=>post.image);
      return region('siLookContactSheet',featured&&region('siApprovedCoverFeature',figure(featured),region('siApprovedFeatureCopy',text('small','featured'),text('strong',featured.title||'life lately…'),openControl(featured,activate))),...posts.map(post=>entry(post,activate,'feature')));
    }
    case 'personal': return region('siLookPortfolioJournal',photoStrip(posts),...posts.map(post=>entry(post,activate,'feature')));
    case 'offline': return region('siLookTerminalEntries',...posts.map(post=>entry(post,activate,'terminal')));
    case 'throwback': return region('siLookRetroBulletins',text('h3','recent bulletins.'),...posts.map(post=>entry(post,activate)));
    case 'hub': return region('siLookDashboardEntries',photoStrip(posts,'featured photos.'),text('h3','latest posts.'),...posts.map(post=>entry(post,activate,'feature')));
    case 'daydream': return region('siLookDesktopEntries',text('h3','little moments.'),...posts.map(post=>entry(post,activate,'feature')));
    default: return region('siLookMinimalEntries',...posts.map(post=>entry(post,activate)));
  }
}

export function arrangePrimaryPosts(container){
  const rows=container.querySelector('.ahSharedRows');
  if(!rows)return;
  container.querySelector(':scope > .siLookPostPresentation')?.remove();
  const look=container.closest('[data-look-primary]')?.dataset.lookPrimary;
  if(!look){
    rows.classList.remove('siLookSourceRows');
    return;
  }
  const posts=Array.from(rows.querySelectorAll(':scope > article'),postData);
  rows.classList.toggle('siLookSourceRows',posts.length>0);
  if(!posts.length)return;
  const presentation=region('siLookPostPresentation',presentedPosts(look,posts,container.siLookOpenPost));
  rows.after(presentation);
}

