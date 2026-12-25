// Compose presentation from existing profile nodes. Moving these nodes preserves their handlers.
export function composeProfileLook(look, parts) {
  const {identity, title, hero, portrait, personal, actions, dock, workspace, sidebar, cover, music} = parts;
  const region = (className, ...children) => {
    const element = document.createElement('div');
    element.className = className;
    element.append(...children.filter(Boolean));
    return element;
  };
  const centerIdentity = () => {
    if (hero.dataset.photoSide === 'center') identity.prepend(portrait);
  };
  const poster = () => {
    cover.append(title);
    identity.prepend(cover);
  };

  identity.remove();
  if (sidebar.parentElement === workspace && !sidebar.childElementCount) sidebar.remove();
  switch (look) {
    case 'minimal':
      centerIdentity();
      return [identity, dock, workspace];
    case 'lovely':
      sidebar.remove();
      return [cover, dock, region('siLookEditorial', workspace, region('siLookDiarySidebar', identity, sidebar))];
    case 'midnight':
      centerIdentity();
      return [identity, dock, workspace];
    case 'throwback':
      if (actions?.childElementCount) personal.append(actions);
      if (music) identity.append(music);
      return [identity, dock, workspace];
    case 'personal':
      personal.prepend(title);
      if (dock) personal.append(dock);
      hero.classList.remove('siProfilePhotoOnly');
      return [identity, workspace];
    case 'hub':
      return [identity, dock, region('siLookWindow', workspace)];
    case 'cover':
      if (hero.dataset.photoSide === 'banner') poster();
      return [identity, dock, workspace];
    case 'words':
      return [region('siLookMasthead', title, identity), dock, workspace];
    case 'offline':
      if (music) identity.append(music);
      return [identity, region('siLookIndex', dock, workspace)];
    case 'daydream':
      centerIdentity();
      cover.className='siLookWallpaper';
      cover.append(identity);
      return [cover, dock, region('siLookWindow', workspace)];
    default:
      throw new Error('Unsupported profile composition');
  }
}
