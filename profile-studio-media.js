const types={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','video/mp4':'mp4','video/webm':'webm'};
export function createStudioMedia(client,userId){
 const bucket=client.storage.from('si-studio-media');
 const cache=new Map();
 async function verify(){const {data,error}=await client.auth.getUser();if(error||data?.user?.id!==userId)throw Error('Session changed');}
 return {async upload(file,kind='image'){await verify();const ext=types[file?.type];if(!ext||!file.type.startsWith(kind+'/')||file.size> (kind==='image'?8:20)*1024*1024)throw Error('Unsupported file or file too large');const path=userId+'/'+crypto.randomUUID()+'.'+ext;const {error}=await bucket.upload(path,file,{contentType:file.type,upsert:false});if(error)throw error;return path;},async url(path){if(typeof path!=='string'||!path.startsWith(userId+'/')||!/^[-a-f0-9]+\/[-a-f0-9]+\.(jpg|png|webp|gif|mp4|webm)$/.test(path))throw Error('Invalid media reference');const old=cache.get(path);if(old&&old.until>Date.now())return old.url;await verify();const {data,error}=await bucket.createSignedUrl(path,600);if(error)throw error;cache.set(path,{url:data.signedUrl,until:Date.now()+540000});return data.signedUrl;}};
}
