// Initial preset metadata. Detailed decorative assets and renderers follow separately.
const rows=[
['classic y2k','#e9b9d3','#fff5fa','#8e416e','#c778a5','DynaPuff','DynaPuff','Urbanist','square','double',10,'cassette','none'],
['after dark','#141119','#25202c','#e8dfea','#b5a0c8','Sacramento','Josefin Sans','Space Grotesk','oval','solid',2,'vinyl','velvet'],
['hopeless romantic','#d9c6c7','#f9eeeb','#71515f','#ad8495','Parisienne','Cormorant Garamond','Urbanist','oval','double',8,'music box','floral'],
['less is more','#e3ded5','#faf8f3','#393630','#a99c89','Plus Jakarta Sans','DM Sans','Urbanist','rounded','solid',4,'minimal','none'],
['internet princess','#eac0e8','#fff2fc','#853c82','#d16dbb','DynaPuff','Quicksand','Nunito','circle','double',14,'cd','sparkles'],
['digital diary','#d5c7b2','#fff8e9','#5c4939','#a78c73','Borel','Courier Prime','Didact Gothic','polaroid','dashed',2,'cassette','notebook'],
['sweet escape','#cbd3be','#faf8ed','#52634b','#95a486','Cormorant Garamond','Fraunces','Quicksand','arch','solid',8,'vinyl','botanical'],
['emo forever','#161419','#252129','#f0e8ed','#df689d','Gochi Hand','Space Grotesk','DM Sans','square','dashed',0,'cd','checker'],
['cloud nine','#d7e3f5','#f8f7ff','#596789','#9da9d4','Comfortaa','Quicksand','Nunito','circle','solid',20,'minimal','clouds'],
['retro rewind','#d6a77c','#fff0d5','#70462f','#b76b43','Fraunces','Josefin Sans','DM Sans','rounded','double',12,'vinyl','retro'],
['main character','#d4d3d1','#f8f7f5','#252525','#77736e','Playfair Display','Space Grotesk','Urbanist','square','solid',0,'minimal','none'],
['pixel paradise','#c5b9e6','#f3eeff','#534477','#927ac2','Courier Prime','Space Grotesk','Courier Prime','square','solid',0,'cassette','pixel checker']
];
const design = {
 'classic y2k': {photoSide:'right',sidebarSide:'left',postDisplay:'tiles',postColumns:'3',backgroundMode:'checker',backgroundSecond:'#f8dcef',backgroundScale:24,player:'the mixtape'},
 'after dark': {photoSide:'banner',sidebarSide:'right',postDisplay:'masonry',postColumns:'2',backgroundMode:'gradient',backgroundSecond:'#3a2543',backgroundAngle:142,player:'vinyl record'},
 'hopeless romantic': {photoSide:'center',sidebarSide:'below',postDisplay:'cards',postColumns:'2',backgroundMode:'floral',backgroundSecond:'#bd8499',backgroundScale:38,player:'little music box'}
};
export const PRESETS=Object.freeze(rows.map(([name,outer,panel,ink,accent,nameFont,headingFont,bodyFont,photoShape,borderStyle,radius,player,pattern])=>Object.freeze({name,outer,panel,ink,accent,nameFont,headingFont,bodyFont,photoShape,borderStyle,radius,player,pattern,...design[name]})));
export const MUSIC_PLAYERS=Object.freeze(['vinyl record','the mixtape','compact disc','little music box','retro mp3','heart player','mini boombox','less is more','pixel player','soundwave','album artwork','floating glass']);

// Presentation defaults are separate from each look's structural identifier.
const lookRows = [
 ['minimal','simple','A centered profile with compact posts and quiet framing.','#171717','#171717','#f3f1eb','#c2b7a5','center','below','cards','Urbanist'],
 ['lovely','expressive','An asymmetrical diary with a right-hand sidebar.','#e4dcc3','#f5efdd','#4a342b','#8b7155','left','right','journal','Cormorant Garamond'],
 ['midnight','visual','A centered visual archive with a three-column gallery.','#101012','#19191c','#efedf0','#b6adb6','center','below','tiles','Space Grotesk'],
 ['throwback','nostalgic','A square portrait, contact panel and prominent favorites.','#ddd7eb','#faf8ff','#29223a','#aa9cc7','left','left','feed','Courier Prime'],
 ['personal','simple','A large portrait and a compact portfolio index.','#cecfc7','#f6f3e8','#262d33','#5d776c','left','right','cards','Manrope'],
 ['hub','interactive','A compact dashboard with shortcuts and one content view.','#e3dfd4','#f6f3eb','#272019','#92826b','left','below','cards','DM Sans'],
 ['cover','visual','A wide cover with identity overlaid above the content.','#e5e2d9','#f4f4ef','#263034','#617f82','banner','below','masonry','Playfair Display'],
 ['words','expressive','A publication masthead with uncluttered journal entries.','#191716','#211e1b','#f1e8de','#aa9680','center','below','journal','Fraunces'],
 ['offline','nostalgic','An oversized title, right-side portrait and numbered index.','#10130f','#151914','#eaeedc','#b7e266','right','left','feed','Space Grotesk'],
 ['daydream','interactive','A floating profile card and a single content window.','#dbe5d4','#f4f6ee','#2a4033','#69816b','center','below','cards','Quicksand']
];
export const LOOKS=Object.freeze(lookRows.map(([name,group,description,outer,panel,ink,accent,photoSide,sidebarSide,postDisplay,headingFont])=>Object.freeze({
 name,group,description,look:name,outer,panel,ink,accent,photoSide,sidebarSide,postDisplay,nameFont:headingFont,nameSize:({minimal:24,lovely:23,midnight:21,throwback:24,personal:30,hub:24,cover:30,words:29,offline:35,daydream:24})[name],headingFont,bodyFont:'Urbanist',
 photoShape:['throwback','offline'].includes(name)?'square':['minimal','midnight','daydream'].includes(name)?'circle':'rounded',photoSize:({minimal:72,lovely:110,midnight:58,throwback:112,personal:148,hub:64,cover:66,words:42,offline:80,daydream:68})[name],
 postColumns:name==='midnight'?'3':name==='words'?'2':'1',radius:['throwback','offline','words'].includes(name)?0:12,
 backgroundMode:['cover','daydream','midnight'].includes(name)?'gradient':'solid',backgroundSecond:panel,
 player:name==='throwback'?'the mixtape':'vinyl record'
})));
