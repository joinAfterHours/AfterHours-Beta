import {createClient} from "npm:@supabase/supabase-js@2.49.4";
import webpush from "npm:web-push@3.6.7";
const categories:Record<string,string>={nf_question:"ask_questions",nf_answer:"ask_answers",nf_reaction:"reactions",nf_comment:"comments",friend_request:"friend_requests",friend_accepted:"accepted_requests",wall_reaction:"reactions",wall_comment:"comments",wall_reply:"comments",wall_post:"comments",dm_message:"messages",dm_request:"message_requests"};
Deno.serve(async req=>{
const secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const scheduler=Deno.env.get("SI_PUSH_WORKER_SECRET");
if(req.method!=="POST"||!secret||!scheduler||scheduler.length<32||req.headers.get("x-si-worker-secret")!==scheduler)return new Response(null,{status:403});
const db=createClient(Deno.env.get("SUPABASE_URL")!,secret,{auth:{persistSession:false}});
const vapidDetails={subject:Deno.env.get("VAPID_SUBJECT")!,publicKey:Deno.env.get("VAPID_PUBLIC_KEY")!.replace(/\s/g,""),privateKey:Deno.env.get("VAPID_PRIVATE_KEY")!.replace(/\s/g,"")};
const {error:recoveryError}=await db.rpc("si_recover_push_jobs");if(recoveryError)return Response.json({error:"recovery failed"},{status:500});
const {data:jobs,error}=await db.rpc("si_claim_push_jobs");if(error)return Response.json({error:"claim failed"},{status:500});
const results=[];
for(const j of jobs||[]){
let outcome="retry";
try{
const category=categories[j.event_type];
const {data:pref,error:pe}=await db.from("si_push_preferences").select("*").eq("user_id",j.recipient_id).maybeSingle();
if(pe)throw Error();
const {data:notice,error:ne}=await db.from("ah_notifications").select("read_at").eq("id",j.notification_id).eq("recipient_id",j.recipient_id).maybeSingle();
if(ne)throw ne;
if(!notice||notice.read_at||!category||!pref?.enabled||!pref[category])outcome="skipped";
else{
const {data:subs,error:se}=await db.rpc("si_push_pending_devices",{job:j.notification_id,attempt:j.attempts});
if(se)throw Error();
const {count,error:ce}=await db.from("ah_notifications").select("id",{count:"exact",head:true}).eq("recipient_id",j.recipient_id).is("read_at",null);
if(ce||count===null)throw ce||new Error("Unread count unavailable");
let failed=0;
for(const s of subs||[]){try{
const u=new URL(s.endpoint);if(u.protocol!=="https:"||u.username||u.password||u.port||!(u.hostname==="fcm.googleapis.com"||u.hostname==="updates.push.services.mozilla.com"||u.hostname.endsWith(".push.apple.com")))continue;
const r=webpush.generateRequestDetails({endpoint:s.endpoint,keys:{p256dh:s.p256dh,auth:s.auth_secret}},JSON.stringify({notificationId:j.notification_id,badge:count}),{TTL:120,vapidDetails});
const res=await fetch(r.endpoint,{method:"POST",headers:r.headers,body:r.body,redirect:"error",signal:AbortSignal.timeout(5000)});
if(res.ok){const {error}=await db.rpc("si_push_record_device",{job:j.notification_id,attempt:j.attempts,device:s.endpoint,outcome:"sent"});if(error)throw Error();}else if(res.status===404||res.status===410)await db.from("si_push_subscriptions").delete().eq("endpoint",s.endpoint).eq("user_id",j.recipient_id);else failed++;
}catch{failed++}}
outcome=failed?"retry":"sent";
}
}catch{}
const {error:finishError}=await db.rpc("si_finish_push_job",{job:j.notification_id,attempt:j.attempts,outcome});results.push(finishError?"finish_error":outcome);
}
return Response.json({processed:results.length,outcomes:results});
});