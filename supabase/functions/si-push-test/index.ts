import {createClient} from "npm:@supabase/supabase-js@2.49.4";
import webpush from "npm:web-push@3.6.7";
Deno.serve(async req=>{
const reply=(status:number,data:unknown)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
if(req.method!=="POST")return reply(405,{error:"method"});
const token=req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
if(!token)return reply(401,{error:"authentication required"});
const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false}});
const {data:{user},error}=await db.auth.getUser(token);
if(error||!user)return reply(401,{error:"authentication required"});
const {data:pref,error:pe}=await db.from("si_push_preferences").select("enabled").eq("user_id",user.id).maybeSingle();
if(pe||!pref?.enabled)return reply(403,{error:"notifications disabled"});
const {data:subs,error:se}=await db.from("si_push_subscriptions").select("endpoint,p256dh,auth_secret").eq("user_id",user.id).limit(1);
if(se||!subs?.length)return reply(404,{error:"no registered device"});
try{
const s=subs[0],u=new URL(s.endpoint);
if(u.protocol!=="https:"||u.username||u.password||u.port||!(u.hostname==="fcm.googleapis.com"||u.hostname==="updates.push.services.mozilla.com"||u.hostname.endsWith(".push.apple.com")))return reply(400,{error:"unsupported provider"});
const vapidDetails={subject:Deno.env.get("VAPID_SUBJECT")!,publicKey:Deno.env.get("VAPID_PUBLIC_KEY")!.replace(/\s/g,""),privateKey:Deno.env.get("VAPID_PRIVATE_KEY")!.replace(/\s/g,"")};
const request=webpush.generateRequestDetails({endpoint:s.endpoint,keys:{p256dh:s.p256dh,auth:s.auth_secret}},JSON.stringify({title:"socialish.",body:"you have a new update."}),{TTL:60,vapidDetails});
const res=await fetch(request.endpoint,{method:"POST",headers:request.headers,body:request.body,redirect:"error",signal:AbortSignal.timeout(10000)});
if(res.status===404||res.status===410)await db.from("si_push_subscriptions").delete().eq("endpoint",s.endpoint).eq("user_id",user.id);
return reply(res.ok?200:502,{accepted:res.ok,provider_status:res.status});
}catch{return reply(502,{error:"delivery failed"})}
});