// Feature controls stay on their original nodes. This module assigns their visual regions.
const headerLabels = {
  minimal:'', lovely:'a little corner of the internet', throwback:'my little space on the web.',
  personal:'my personal space', hub:'', cover:'', daydream:''
};
function region(className, ...children) {
  const element=document.createElement('div');
  element.className=className;
  element.append(...children.filter(Boolean));
  return element;
}
function text(tag, value) {
  const element=document.createElement(tag);
  element.textContent=value;
  return element;
}
function profileBar(look) {
  const label=headerLabels[look];
  return region('siLookSignature',text('span','socialish.'),label&&text('small',label));
}
export function composeProfileLook(look, parts) {
  const {identity,title,hero,portrait,photoColumn,personal,about,actions,dock,workspace,sidebar,cover,music}=parts;
  const alignNameWithPortrait=()=>{
    if(hero.dataset.photoSide==='center')identity.prepend(portrait);
  };
  identity.remove();
  if(sidebar.parentElement===workspace&&!sidebar.childElementCount)sidebar.remove();
  switch(look){
    case 'minimal': {
      alignNameWithPortrait();
      const wrap=region('siLookMinimalPage',profileBar(look),identity,dock,workspace);
      return [wrap];
    }
    case 'lovely': {
      sidebar.remove();
      const name=title.querySelector('h2')?.textContent.trim().replace(/\.$/,'').split(/\s+/)[0];
      if(name)cover.append(region('siLookDiaryLabel',text('strong','with love, '+name.toLowerCase()+'.'),text('small','the art of little things')));
      photoColumn.append(title);
      if(actions?.childElementCount)personal.append(actions);
      const diary=region('siLookDiary',text('h3','the diary.'),workspace);
      return [profileBar(look),cover,dock,region('siLookEditorial',diary,region('siLookDiarySidebar',identity,sidebar))];
    }
    case 'midnight':
      alignNameWithPortrait();
      return [identity,dock,region('siLookArchive',workspace)];
    case 'throwback':
      if(actions?.childElementCount)personal.append(region('siLookContact',text('strong','contacting.'),actions));
      if(music)identity.append(music);
      return [region('siLookRetroPage',profileBar(look),identity,dock,workspace)];
    case 'personal':
      personal.prepend(title);
      if(dock)personal.append(dock);
      hero.classList.remove('siProfilePhotoOnly');
      return [region('siLookPortfolio',profileBar(look),identity,workspace)];
    case 'hub':
      personal.prepend(title);
      if(about)personal.append(about);
      hero.classList.remove('siProfilePhotoOnly');
      return [profileBar(look),identity,region('siLookDashboard',dock,region('siLookWindow',workspace))];
    case 'cover':
      if(hero.dataset.photoSide==='banner'){
        const caption=region('siLookCoverCaption',title);
        cover.append(profileBar(look),caption);
        identity.prepend(cover);
      }
      return [identity,dock,workspace];
    case 'words':
      return [dock,region('siLookJournal',workspace),region('siLookMasthead',title,identity)];
    case 'offline':
      hero.prepend(title);
      if(music)identity.append(music);
      return [identity,region('siLookIndex',region('siLookIndexRail',text('h3','/ index'),dock),workspace)];
    case 'daydream':
      alignNameWithPortrait();
      cover.className='siLookWallpaper';
      cover.append(profileBar(look),identity);
      return [cover,region('siLookDaydreamDesk',dock,region('siLookWindow',workspace))];
    default:
      throw new Error('Unsupported profile composition');
  }
}
