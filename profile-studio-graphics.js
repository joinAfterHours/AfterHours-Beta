import {GRAPHICS_DETAILS, GRAPHIC_AESTHETICS} from './profile-studio-graphics-catalog.js?v=graphics-305';
import {normalizeSections} from './profile-studio-sections.js';

export {GRAPHIC_AESTHETICS};

// Collection and style order defines the IDs stored in profile customization.
const collections = [
  ["glitter graphics", [
    "glitter hearts",
    "sparkly butterflies",
    "angel wings",
    "glitter bows",
    "sparkly cherries",
    "glitter roses",
    "crowns & tiaras",
    "glitter lips",
    "celestial moons"
  ]],
  ["blinkies and stamps", [
    ["personality badges", "one of a kind", "bubblegum"],
    ["music lover", "music is life", "equalizer"],
    ["zodiac signs", "written in the stars", "stardust"],
    ["relationship status", "love looks good", "valentine"],
    ["internet nostalgia", "internet kid", "terminal"],
    ["cute & girly", "pretty little things", "coquette"],
    ["sarcastic sayings", "not today", "scene"],
    ["mood badges", "in my feelings", "indigo"],
    ["gaming & hobbies", "game on", "arcade"],
    ["coffee & caffeine", "coffee first", "coffee"],
    ["book lovers", "one more chapter", "library"],
    ["custom name blinkies", "your name", "cherries"]
  ]],
  ["decorative dividers", [
    "minimal hearts",
    "ribbons & bows",
    "sparkly stars",
    "butterflies",
    "floral vines",
    "lace",
    "pearls & beads",
    "glitter lines",
    "celestial",
    "hand-drawn swirls",
    "pixel hearts",
    "scalloped edges",
    "torn paper",
    "gothic & grunge",
    "music notes"
  ]],
  ["pixel graphics", [
    "pixel hearts",
    "tiny animals",
    "retro computers",
    "pixel flowers",
    "stars & moons",
    "pixel food & drinks",
    "handheld games",
    "tiny ghosts",
    "pixel bows",
    "music & headphones",
    "pixel butterflies",
    "weather & clouds",
    "pixel books",
    "tiny fashion accessories"
  ]],
  ["quotes and sayings", [
    ["sarcastic & sassy", "professionally unimpressed", "sassy"],
    ["unbothered", "peace looks good on me", "quiet"],
    ["chaotic humor", "currently buffering", "buffer"],
    ["soft & sentimental", "keep the little moments", "postcard"],
    ["friendship", "my people, my peace", "friendship"],
    ["love & romance", "you feel like home", "valentine"],
    ["heartbreak", "some chapters end", "heartbreak"],
    ["self-love", "be your own favorite", "self-love"],
    ["introvert energy", "social battery: low", "battery"],
    ["mom life", "tiny humans, big feelings", "notebook"],
    ["nostalgia", "take me back to dial-up", "dial-up"],
    ["petty & playful", "cute but not convinced", "petty"],
    ["late night thoughts", "the moon knows", "nocturne"],
    ["music & feelings", "feelings on repeat", "mixtape"],
    ["dark humor", "laughing through the chaos", "dark-humor"],
    ["custom quotes", "your words here", "your-quote"]
  ]],
  ["animated graphics", [
    "fluttering butterflies",
    "twinkling stars",
    "beating hearts",
    "floating bubbles",
    "falling petals",
    "dancing animals",
    "spinning records",
    "glowing moons",
    "floating kisses",
    "shooting stars",
    "floating bows"
  ]],
  ["little doodles", [
    "scribbled hearts",
    "hand-drawn stars",
    "little bows",
    "messy arrows",
    "hand-drawn flowers",
    "little smiley faces",
    "sun & moon",
    "swirls & squiggles",
    "little butterflies",
    "handwritten annotations",
    "little sparkles",
    "lipstick kisses",
    "scribbled clouds",
    "tiny botanical doodles",
    "hand-drawn frames"
  ]],
  ["decorative lettering", [
    ["glitter lettering", "star girl", "glitter-type"],
    ["chrome & metallic", "angel", "chrome"],
    ["bubble lettering", "too cute", "bubble-type"],
    ["handwritten script", "lovely.", "script"],
    ["retro groovy lettering", "daydream", "groovy-type"],
    ["rhinestone lettering", "princess", "rhinestone"],
    ["pixel lettering", "level up", "pixel-type"],
    ["neon lettering", "after dark", "neon-type"],
    ["outlined lettering", "main character", "outlined-type"],
    ["cutout magazine letters", "scene queen", "cutout-type"],
    ["soft gradient lettering", "soft heart", "gradient-type"],
    ["gothic lettering", "emo forever", "gothic-type"],
    ["puffy 3D lettering", "sweet talk", "puffy-type"],
    ["heart embellished lettering", "babygirl", "heart-type"],
    ["vintage typewriter", "love notes", "typewriter"],
    ["decorative initials", "A", "initial"]
  ]]
];

const imageSizes = {1: [240, 184], 3: [576, 88], 4: [160, 144], 6: [240, 184], 7: [200, 160]};
const STYLE_COUNTS = [25, 40, 35, 50, 60, 30, 40, 25];
export const GRAPHICS_CATALOG = collections.map(([name, styles], collectionIndex) => {
  const group = collectionIndex + 1;
  return {
    id: 'collection-' + group,
    name,
    styles: Array.from({length: STYLE_COUNTS[collectionIndex]}, (_, index) => {
      const entry = styles[index];
      const [name, text, finish] = typeof entry === 'string' ? [entry] : entry || [];
      const id = 'g' + group + '-' + (index + 1);
      const details = GRAPHICS_DETAILS[id];
      return {
        id,
        group,
        name,
        text,
        finish,
        ...details,
        imageSize: details.asset ? (group === 3 ? [320, 54] : [80, 68]) : imageSizes[group],
        animated: group === 6,
        editable: group === 5 || group === 8 || (group === 2 && index === 11)
      };
    })
  };
});

const stylesById = new Map(GRAPHICS_CATALOG.flatMap(({styles}) => styles.map(style => [style.id, style])));
export const getGraphicStyle = id => stylesById.get(id);
export const GRAPHIC_PLACEMENTS = ['under name', 'inside section', 'between sections'];
export const GRAPHIC_LIMIT = 30;

export function normalizeGraphic(item) {
  const style = getGraphicStyle(item?.styleId);
  if (!style) throw new Error('Unknown graphic style');
  const opacity = Number(item.opacity);
  return {
    styleId: style.id,
    placement: GRAPHIC_PLACEMENTS.includes(item.placement) ? item.placement : 'inside section',
    sectionId: String(item.sectionId || '').slice(0, 80),
    size: ['small', 'medium', 'large'].includes(item.size) ? item.size : 'medium',
    alignment: ['left', 'center', 'right'].includes(item.alignment) ? item.alignment : 'center',
    opacity: Math.max(0, Math.min(100, Number.isFinite(opacity) ? opacity : 100)),
    animated: item.animated === true,
    ...(style.alternate && item.variant === 'alternate' ? {variant: 'alternate'} : {}),
    text: typeof item.text === 'string' ? item.text.slice(0, 120) : ''
  };
}

export function profileGraphics(items) {
  return Array.isArray(items) ? items.slice(0, GRAPHIC_LIMIT)
    .filter(item => getGraphicStyle(item?.styleId))
    .map(normalizeGraphic) : [];
}

export function visibleGraphicSections(sections) {
  return normalizeSections(sections).filter(section => section.visible);
}

// Older drafts store an index into the visible sections. New selections store the section ID.
export function graphicSectionId(graphic, sections) {
  if (/^\d+$/.test(graphic.sectionId)) return (sections[Number(graphic.sectionId)] || sections[0])?.id;
  return graphic.sectionId || sections[0]?.id;
}

export function graphicSectionTargets(graphics, sections) {
  return new Set(graphics.filter(graphic => graphic.placement !== 'under name')
    .map(graphic => graphicSectionId(graphic, sections))
    .filter(Boolean));
}

export function graphicArt(graphic, {gallery = false} = {}) {
  const style = getGraphicStyle(graphic.styleId);
  const art = document.createElement('span');
  art.className = 'siGraphicArt';
  art.dataset.art = style.id;
  art.dataset.group = style.group;
  if (style.motion) art.dataset.animation = style.motion;
  if (style.palette) art.dataset.palette = style.palette;
  if (gallery) art.setAttribute('aria-hidden', 'true');
  if (style.animated || style.group === 2) {
    art.dataset.motion = gallery ? 'preview' : style.group === 2 || graphic.animated ? 'on' : 'off';
  }

  if (style.imageSize) {
    const img = document.createElement('img');
    img.className = 'siGraphicImage';
    [img.width, img.height] = style.imageSize;
    img.alt = gallery ? '' : style.name;
    img.loading = 'lazy';
    img.decoding = 'async';
    const asset = (graphic.variant === 'alternate' && style.alternate) || style.asset || style.id + '.webp';
    img.src = new URL('./assets/profile-graphics/' + asset, import.meta.url).href;
    art.append(img);
  } else {
    art.dataset.finish = style.finish;
    const text = document.createElement('span');
    text.className = 'siGraphicText';
    text.dir = 'auto';
    const value = graphic.text || style.text;
    text.textContent = value;
    if (style.finish === 'cutout-type') {
      art.setAttribute('role', 'img');
      art.setAttribute('aria-label', value);
      text.setAttribute('aria-hidden', 'true');
      text.replaceChildren();
      const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : null;
      for (const word of value.split(/(\s+)/)) {
        if (!word.trim()) {
          text.append(word);
          continue;
        }
        const block = document.createElement('span');
        block.className = 'siGraphicCutoutWord';
        const letters = segmenter ? Array.from(segmenter.segment(word), part => part.segment) : Array.from(word);
        for (const letter of letters) {
          const piece = document.createElement('span');
          piece.className = 'siGraphicCutoutLetter';
          piece.textContent = letter;
          block.append(piece);
        }
        text.append(block);
      }
    }
    art.append(text);
  }
  return art;
}

export function placeProfileGraphics(graphics, {title, sectionGrid, sections}) {
  const sectionElements = new Map(Array.from(sectionGrid.children, element => [element.dataset.studioSection, element]));
  const afterSections = new Map();
  let nameSlot;
  for (const graphic of graphics) {
    let slot;
    if (graphic.placement === 'under name') {
      if (!title) continue;
      if (!nameSlot) {
        nameSlot = document.createElement('div');
        nameSlot.className = 'siGraphicUnderName';
        title.after(nameSlot);
      }
      slot = nameSlot;
    } else {
      const sectionId = graphicSectionId(graphic, sections);
      const target = sectionElements.get(sectionId);
      if (!target) continue;
      slot = target;
      if (graphic.placement === 'between sections') {
        if (!afterSections.has(sectionId)) {
          const row = document.createElement('div');
          row.className = 'siGraphicBetweenSections';
          target.after(row);
          afterSections.set(sectionId, row);
        }
        slot = afterSections.get(sectionId);
      }
    }

    const placement = document.createElement('div');
    placement.className = 'siGraphicPlacement';
    placement.dataset.size = graphic.size;
    placement.style.textAlign = graphic.alignment;
    placement.style.opacity = graphic.opacity / 100;
    placement.append(graphicArt(graphic));
    slot.append(placement);
  }
}
