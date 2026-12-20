/* Storage adapter for the new studio. Explicitly allow styling fields only.
   The caller supplies the authenticated Supabase client and current user ID. */
export const STYLE_KEYS = Object.freeze([
 'accent','accentMode','accentSecond','accentAngle','profileColor','profileFont',
 'profileSize','profileOpacity','profilePhotoSide','profilePhotoShape',
 'backdropOpacity','backdropPosition','profilePlayer','studioStyle'
]);
const forbidden = /^(?:data:|blob:|https?:)/i;
function clean(value, depth = 0) {
 if (depth > 12) throw new Error('Style nesting is too deep');
 if (value === null || typeof value === 'boolean') return value;
 if (typeof value === 'number' && Number.isFinite(value)) return value;
 if (typeof value === 'string') {
   if (value.length > 2048 || forbidden.test(value.trim())) throw new Error('Use stored asset references, not media URLs');
   return value;
 }
 if (Array.isArray(value)) {
   if (value.length > 200) throw new Error('Too many style items');
   return value.map(v => clean(v, depth + 1));
 }
 if (value && Object.getPrototypeOf(value) === Object.prototype) {
   return Object.fromEntries(Object.entries(value).filter(([k,v]) => !['__proto__','constructor','prototype'].includes(k) && v !== undefined).map(([k,v]) => [k,clean(v,depth+1)]));
 }
 throw new Error('Unsupported style value');
}
export function styleSnapshot(settings) {
 const result = Object.fromEntries(STYLE_KEYS.filter(k => settings[k] !== undefined).map(k => [k,clean(settings[k])]));
 if (new TextEncoder().encode(JSON.stringify(result)).length > 240000) throw new Error('Style is too large');
 return result;
}
export function createStudioStorage(client, userId) {
 if (!client || !userId) throw new Error('Sign in to use the profile studio');
 async function verify() {
   const {data,error} = await client.auth.getUser();
   if (error || data?.user?.id !== userId) throw new Error('Your session changed. Reopen the studio.');
 }
 async function result(query) {
   const {data,error} = await query;
   if (error) throw error;
   return data;
 }
 return Object.freeze({
   async loadDraft() {
     await verify();
     const row = await result(client.from('si_profile_studio_drafts').select('settings,schema_version,updated_at').eq('user_id',userId).maybeSingle());
     if (row && row.schema_version !== 1) throw new Error('Unsupported draft version');
     return row ? {...row,settings:styleSnapshot(row.settings)} : null;
   },
   async saveDraft(settings) {
     const snapshot = styleSnapshot(settings);
     await verify();
     return result(client.from('si_profile_studio_drafts').upsert({user_id:userId,schema_version:1,settings:snapshot,updated_at:new Date().toISOString()},{onConflict:'user_id'}));
   },
   async discardDraft() {
     await verify();
     return result(client.from('si_profile_studio_drafts').delete().eq('user_id',userId));
   },
   async listLayouts() {
     await verify();
     return result(client.from('si_profile_studio_layouts').select('id,name,schema_version,settings,updated_at').eq('user_id',userId).order('updated_at',{ascending:false}));
   },
   async saveLayout(name,settings) {
     name = String(name).trim();
     if (!name || name.length > 80) throw new Error('Choose a name of 1–80 characters');
     const snapshot = styleSnapshot(settings);
     await verify();
     return result(client.from('si_profile_studio_layouts').insert({user_id:userId,name,schema_version:1,settings:snapshot}).select('id').single());
   },
   async deleteLayout(id) {
     await verify();
     return result(client.from('si_profile_studio_layouts').delete().eq('user_id',userId).eq('id',id));
   }
 });
}
