import {createClient} from "npm:@supabase/supabase-js@2.49.4";
Deno.serve(async request=>{
 const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Cache-Control":"no-store"};
 const result=(status:number,error?:string)=>Response.json(error?{error}:{ok:true},{status,headers});
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 const url=Deno.env.get("SUPABASE_URL");
 if(request.method!=="POST"||url!=="https://opomprhzssywgbwbninf.supabase.co")return result(403,"Development only");
 const token=request.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return result(401,"Sign in again");
 const options={auth:{persistSession:false,autoRefreshToken:false}};
 const admin=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,options);
 const {data:{user}}=await admin.auth.getUser(token);
 if(!user?.email||user.app_metadata.socialish_disposable!==true)return result(403,"Deletion is limited to disposable development accounts");
 let input;
 try{const raw=await request.text();if(raw.length>8192)return result(400,"Invalid request");input=JSON.parse(raw)}catch{return result(400,"Invalid request")}
 if(input?.confirm!=="DELETE"||typeof input.password!=="string"||!input.password||"user_id" in input)return result(400,"Confirm DELETE and enter your password");
 const auth=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,options);
 const {data,error}=await auth.auth.signInWithPassword({email:user.email,password:input.password});
 if(error||data.user?.id!==user.id||!data.session)return result(401,"Reauthentication failed");
 await admin.auth.admin.signOut(data.session.access_token,"local");
 for(let batch=0;batch<20;batch++){
  const {data:objects,error:loadError}=await admin.rpc("si_dev_delete_objects",{p_member:user.id});
  if(loadError)return result(503,"Could not check uploaded media. Try again.");
  if(!objects.length){
   const {error:deleteError}=await admin.rpc("si_dev_delete_account",{p_member:user.id});
   return deleteError?result(503,"Account cleanup could not finish. Try again."):result(200);
  }
  for(const bucket of [...new Set<string>(objects.map((o:{bucket:string})=>o.bucket))]){
   const paths=objects.filter((o:{bucket:string})=>o.bucket===bucket).map((o:{path:string})=>o.path);
   const {error:removeError}=await admin.storage.from(bucket).remove(paths);
   if(removeError)return result(503,"Uploaded media could not be fully removed. Try again.");
  }
 }
 return result(503,"More uploaded media remains. Try again.");
});
