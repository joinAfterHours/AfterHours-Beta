import { createClient } from "npm:@supabase/supabase-js@2.49.4";
Deno.serve(async req => {
 const headers={"Content-Type":"application/json","Cache-Control":"no-store","Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 const reply=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers});
 if(req.method!=="POST")return reply(405,{error:"method"});
 const token=req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return reply(401,{error:"authentication required"});
 const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false}});
 const {data:{user},error}=await db.auth.getUser(token);
 if(error||!user)return reply(401,{error:"authentication required"});
 let b;try{const raw=await req.text();if(raw.length>8192)return reply(413,{error:"too large"});b=JSON.parse(raw)}catch{return reply(400,{error:"invalid request"})}
 if(!b||typeof b.endpoint!=="string"||b.endpoint.length>2048)return reply(400,{error:"invalid endpoint"});
 let u;try{u=new URL(b.endpoint)}catch{return reply(400,{error:"invalid endpoint"})}
 if(u.protocol!=="https:"||u.username||u.password||u.port||!(u.hostname==="fcm.googleapis.com"||u.hostname==="updates.push.services.mozilla.com"||u.hostname.endsWith(".push.apple.com")||u.hostname==="web.push.apple.com"))return reply(400,{error:"unsupported push provider"});
 if(b.action==="status"){
  const {data,error}=await db.from("si_push_subscriptions").select("user_id").eq("endpoint",b.endpoint).eq("user_id",user.id).maybeSingle();
  return error?reply(500,{error:"unable to check registration"}):reply(200,{ok:true,registered:!!data});
 }
 if(b.action==="remove"){
 const {error}=await db.from("si_push_subscriptions").delete().eq("endpoint",b.endpoint).eq("user_id",user.id);
 return error?reply(500,{error:"unable to remove"}):reply(200,{ok:true});
 }
 if(b.action!=="register"||typeof b.p256dh!=="string"||typeof b.auth!=="string"||! /^[A-Za-z0-9_-]{87}$/.test(b.p256dh)||! /^[A-Za-z0-9_-]{22}$/.test(b.auth))return reply(400,{error:"invalid subscription"});
 const {data:pref,error:pe}=await db.from("si_push_preferences").select("enabled").eq("user_id",user.id).maybeSingle();
 if(pe)return reply(500,{error:"unable to check notification preferences"});
 if(!pref?.enabled)return reply(403,{error:"enable notifications first"});
 const {error:insertError}=await db.from("si_push_subscriptions").insert({endpoint:b.endpoint,user_id:user.id,p256dh:b.p256dh,auth_secret:b.auth});
 if(insertError?.code==="23505"){
 const {data,error}=await db.from("si_push_subscriptions").update({p256dh:b.p256dh,auth_secret:b.auth}).eq("endpoint",b.endpoint).eq("user_id",user.id).select("endpoint");
 return error||!data?.length?reply(409,{error:"subscription unavailable"}):reply(200,{ok:true,registered:true});
 }
 return insertError?reply(500,{error:"unable to register"}):reply(200,{ok:true,registered:true});
});