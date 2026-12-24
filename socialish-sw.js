// Network-only worker: never persist member content or authentication responses.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const r=event.request;
 if(r.mode!=='navigate'||new URL(r.url).origin!==self.location.origin)return;
 event.respondWith(fetch(r).catch(()=>new Response('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>socialish.</title><body style="background:#09090b;color:#f1ede5;font:18px system-ui;padding:32px"><h1>socialish.</h1><p>you’re offline. reconnect to keep in touch.</p><button onclick="location.reload()">try again.</button></body>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});
self.addEventListener('push',event=>{
 let payload={};
 try {payload=event.data?.json()||{}} catch {}
 const url=new URL('/',self.location.origin);
 url.searchParams.set('notification',/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.notificationId||'')?payload.notificationId:'');
 event.waitUntil(Promise.all([
  self.registration.showNotification('socialish.',{body:'you have a new update.',icon:'/socialish-home-icon.png',data:{url:url.href}}),
  Number.isSafeInteger(payload.badge)&&payload.badge>=0
   ? (payload.badge ? self.navigator.setAppBadge?.(payload.badge) : self.navigator.clearAppBadge?.())?.catch(()=>{}) : undefined
 ]));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  let destination=new URL('/?notification=',self.location.origin);
  try {const candidate=new URL(event.notification.data?.url,destination);if(candidate.origin===destination.origin&&candidate.pathname==='/')destination=candidate} catch {}
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const client of windows){
   if(new URL(client.url).origin!==destination.origin)continue;
   const opened=client.url===destination.href?client:await client.navigate(destination.href).catch(()=>null);
   if(opened)return opened.focus();
  }
  return self.clients.openWindow(destination.href);
 })());
});
