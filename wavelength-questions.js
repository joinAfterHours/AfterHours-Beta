const choices = (id, group, format, prompt, options) => ({id, group, format, prompt, options});
const favorites = (id, prompt, titles) => choices(id, 'interests', 'favorites', prompt, titles);
const yn = ['yes', 'no', 'sometimes'];
const agree = ['strongly disagree','disagree','in the middle','agree','strongly agree'];

export const baseline = [
  choices('lanes','interests','many','What could you lose an entire evening talking about?', ['movies','shows','books','music','games','hobbies']),
  choices('friendship','style','one','You finally have a free Saturday. What are you inviting a friend to?', ['thrift store and a snack run','co-op on the couch','a long walk and a real talk','a spontaneous day trip','a quiet hang at home']),
  choices('friendcheck','style','scale','A good friend can go quiet for a bit and pick up right where we left off.', agree),
  choices('humor','humor','many','Which kind of joke gets an actual out-loud laugh from you?', ['deadpan one-liners','an absurdly specific callback','a terrible pun','a perfectly timed reaction image','silly physical comedy']),
  choices('bits','humor','yes','Do you and your friends keep a running joke alive long after everyone else has forgotten it?', yn),
  choices('message','communication','either','Your friend just had the weirdest day. How do you want the story?', ['a long voice note','a wall of texts','both']),
  choices('plans','habits','either','Pick your ideal weekend pace.', ['a plan by Thursday','decide that morning','both']),
];
export const lanes = {
  movies: favorites('movies','What movie would make you say “wait, you’ve actually seen that?”',['Coherence (2013)','The Fall (2006)','The Fall (2024)','The Vast of Night (2019)','Jennifer’s Body (2009)','Coraline (2009)','Before Sunrise (1995)','Bottoms (2023)','The Goonies (1985)','Moonlight (2016)']),
  shows: favorites('shows','What series would you happily rewatch with someone?',['The OA (2016)','Station Eleven (2021)','Derry Girls (2018)','Yellowjackets (2021)','Twin Peaks (1990)','Severance (2022)','Freaks and Geeks (1999)','Abbott Elementary (2021)','Gravity Falls (2012)']),
  books: favorites('books','Which book or author would make you stop and ask “what did you think of the ending?”',['Pretty Girls — Karin Slaughter','I Who Have Never Known Men — Jacqueline Harpman','The Last House on Needless Street — Catriona Ward','Home Before Dark — Riley Sager','Piranesi — Susanna Clarke','The Secret History — Donna Tartt','Octavia E. Butler','Shirley Jackson','Tana French']),
  music: favorites('music','Who’s on your “play this for someone who gets me” list?',['Ethel Cain','Japanese Breakfast','SZA','Turnstile','Fiona Apple','The Cranberries','Cocteau Twins','Paramore','Solange','Mitski']),
  games: favorites('games','Which game would you actually want to talk about after midnight?',['SOMA (2015)','Outer Wilds (2019)','The Outer Worlds (2019)','Night in the Woods (2017)','Stardew Valley (2016)','Portal 2 (2011)','Silent Hill 2 (2001)','Silent Hill 2 (2024)','Hades (2020)']),
  hobbies: favorites('hobbies','What oddly specific hobby could you make a whole afternoon out of?',['35 mm film photography','junk journaling','miniature room kits','mending vintage denim','mushroom photography','geocaching','restoring old handheld consoles','making polymer clay charms','library book sales']),
};
export const collections = [
  ['oddly specific.', [
    favorites('odd-rewatch','Which cult favorite would you plan a whole movie night around?',['But I’m a Cheerleader (1999)','House (1977)','Drop Dead Gorgeous (1999)','The Craft (1996)','Perfect Blue (1997)','Velvet Goldmine (1998)']),
    choices('odd-trip','style','one','One oddly specific friend date. Which one are you picking?',['a graveyard history tour','an estate sale with a ten-dollar limit','a map of the best gas station snacks','a tiny museum nobody talks about']),
    choices('odd-collection','habits','yes','Would you keep a movie ticket or a receipt just because the night meant something?',yn),
    favorites('odd-crafts','What would be on the table at your dream craft night?',['linocut stamps','visible mending','cyanotype prints','needle felting','handmade zines','air-dry clay trinket dishes']),
  ]],
  ['one more episode.', [
    favorites('tv-hidden','Which show would make you immediately trust someone’s watchlist?',['Halt and Catch Fire (2014)','Rectify (2013)','Lodge 49 (2018)','Somebody Somewhere (2022)','Reservation Dogs (2021)','The Leftovers (2014)']),
    choices('tv-habit','habits','either','When a finale drops, are we watching it together or debriefing after?', ['same couch, same time','watch separately and debrief','both']),
    choices('tv-spoil','communication','scale','A spoiler needs a warning even when the episode aired ten years ago.',agree),
    favorites('tv-animation','Which animated series did you actually finish?',['Over the Garden Wall (2014)','Infinity Train (2019)','Steven Universe (2013)','BoJack Horseman (2014)','Scavengers Reign (2023)']),
  ]],
  ['on repeat.', [
    favorites('music-deep','Pick the record that deserves a full front-to-back listen.',['Dummy — Portishead','Preacher’s Daughter — Ethel Cain','The Miseducation of Lauryn Hill — Lauryn Hill','Disintegration — The Cure','Titanic Rising — Weyes Blood']),
    favorites('music-gigs','Whose concert would you plan a little road trip around?',['Bikini Kill','Slowdive','The Mountain Goats','Caroline Polachek','Noname','Lucy Dacus','Alvvays']),
    choices('music-share','communication','either','A friend wants to show you music. How should they do it?',['three specific tracks','a long playlist for later','both']),
    choices('music-ritual','habits','yes','Do you ever listen to the same song on repeat for most of a day?',yn),
  ]],
  ['the nostalgia files.', [
    favorites('retro-games','Which older game would you pull out on a rainy night?',['The Sims 2 (2004)','SSX Tricky (2001)','Tony Hawk’s Underground (2003)','Katamari Damacy (2004)','Animal Crossing: Wild World (2005)','Pokémon Emerald (2004)']),
    favorites('retro-films','Which movie takes you straight back to a sleepover?',['Matilda (1996)','Matilda the Musical (2022)','The Pagemaster (1994)','Halloweentown (1998)','A Goofy Movie (1995)','The Princess Diaries (2001)']),
    choices('retro-web','humor','many','Which internet artifact still makes you smile?',['glitter profile graphics','old forum signatures','the dramatic hamster clip','Badger Badger Badger','Homestar Runner']),
    choices('retro-style','style','yes','Would you turn a childhood favorite into a yearly hangout tradition?',yn),
  ]],
  ['just one more chapter.', [
    favorites('book-hidden','Which book would you press into a friend’s hands?',['We Have Always Lived in the Castle — Shirley Jackson','Fingersmith — Sarah Waters','The Vegetarian — Han Kang','My Sister, the Serial Killer — Oyinkan Braithwaite','The Employees — Olga Ravn','Mexican Gothic — Silvia Moreno-Garcia']),
    favorites('book-authors','Which author sends you straight to the new-release shelf?',['Tananarive Due','Gillian Flynn','Riley Sager','Carmen Maria Machado','N. K. Jemisin','Helen Oyeyemi']),
    choices('book-hang','style','either','An ideal bookish hangout?', ['swap annotated paperbacks','read quietly together','both']),
    choices('book-end','communication','scale','I want to tell a friend my ending theory before I finish the book.',agree),
  ]],
  ['chronically online.', [
    favorites('online-rabbits','Which rabbit hole would you send a friend at 1 a.m.?',['lost media archives','restoration videos','theme park history','internet mystery explainers','obsolete tech reviews','Wikipedia talk pages']),
    choices('online-jokes','humor','many','What earns a send to the group chat?', ['an overly specific starter pack','a chaotic cooking clip','a screenshot with zero context','a niche fandom reference','a perfect animal reaction']),
    choices('online-chat','communication','one','What makes a group chat feel good?', ['a steady little trickle','a burst once a week','mostly plans and updates','quiet until someone sends a gem']),
    favorites('online-games','What low-stakes game would you share a link to?',['GeoGuessr','Connections (NYT)','Semantle','Gartic Phone','A Little to the Left (2022)']),
  ]],
  ['the little things.', [
    choices('little-support','style','many','Your friend is having a rough day. What kind of support feels natural?', ['bring food','listen without fixing it','offer a practical favor','send a distraction','check in the next morning']),
    choices('little-reply','communication','scale','If I’m slow to reply, a gentle check-in feels good.',agree),
    choices('little-habit','habits','either','Pick the kind of quiet you like best.', ['an early coffee before anyone’s awake','a late-night drive with the windows cracked','both']),
    favorites('little-hobbies','What small ritual would you happily share?',['a Sunday library trip','collaborative playlists','making tiny birthday cakes','saving seeds from the garden','a weekly crossword','birdwatching from the porch']),
  ]],
];
export const quiz = answers => {
  const preferred = (answers.lanes?.values || []).filter(name=>lanes[name]);
  const order = [...new Set([...preferred, ...Object.keys(lanes)])];
  return [baseline[0], ...baseline.slice(1), ...order.slice(0,3).map(name=>lanes[name])];
};
