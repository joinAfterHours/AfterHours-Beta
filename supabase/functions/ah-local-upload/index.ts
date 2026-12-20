import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { Image } from "https://deno.land/x/imagescript@1.3.0/mod.ts";

const origin = "https://joinafterhours.github.io";
const headers = {"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"};
const reply = (status:number, body:unknown) => new Response(JSON.stringify(body),{status,headers});
const MAX = 5 * 1024 * 1024;
Deno.serve(async req => {
  if(req.method==="OPTIONS") return new Response(null,{status:204,headers});
  if(req.method!=="POST") return reply(405,{error:"method not allowed"});
  try {
    const token = req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
    if(!token) return reply(401,{error:"sign in required"});
    const db = createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:{user},error:authError}=await db.auth.getUser(token);
    if(authError||!user) return reply(401,{error:"sign in required"});
    const memberClient=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:"Bearer "+token}},auth:{persistSession:false,autoRefreshToken:false}});
    const {data:admin,error:adminError}=await memberClient.rpc("ah_official_is_admin");
    if(adminError||admin!==true) return reply(403,{error:"admin testing only"});
    const attachment=new URL(req.url).searchParams.get("attachment");
    if(attachment!==null){
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(attachment))return reply(400,{error:"invalid attachment"});
      const {data:row,error}=await db.from("ah_local_media").select("storage_path").eq("id",attachment).eq("member_id",user.id).is("post_id",null).eq("status","pending").maybeSingle();
      if(error)return reply(503,{error:"retrieval unavailable"});
      if(!row)return reply(404,{error:"attachment not found"});
      if(new URL(req.url).searchParams.get("action")==="discard"){
        const {error:removeError}=await db.storage.from("ah-local-media").remove([row.storage_path]);
        if(removeError)return reply(503,{error:"discard unavailable"});
        const {error:updateError}=await db.from("ah_local_media").update({status:"removed"}).eq("id",attachment).eq("member_id",user.id).is("post_id",null).eq("status","pending");
        if(updateError)return reply(503,{error:"discard registration failed; retry"});
        return reply(200,{discarded:true});
      }
      const {data:file,error:downloadError}=await db.storage.from("ah-local-media").download(row.storage_path);
      if(downloadError||!file)return reply(503,{error:"retrieval unavailable"});
      const bytes=new Uint8Array(await file.arrayBuffer());
      const chunks:string[]=[];const view=new DataView(bytes.buffer);let pos=8,complete=false;
      if(bytes.length>=8&&[137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b)){
        while(pos+12<=bytes.length){const n=view.getUint32(pos);if(n>bytes.length-pos-12)break;const kind=String.fromCharCode(...bytes.slice(pos+4,pos+8));chunks.push(kind);pos+=12+n;if(kind==="IEND"){complete=pos===bytes.length;break;}}
      }
      return new Response(bytes,{status:200,headers:{...headers,"Content-Type":"image/png","X-Content-Type-Options":"nosniff","Access-Control-Expose-Headers":"X-PNG-Chunks, X-PNG-Complete","X-PNG-Chunks":chunks.join(","),"X-PNG-Complete":String(complete)}});
    }
    const {count,error:countError}=await db.from("ah_local_media").select("id",{count:"exact",head:true}).eq("member_id",user.id).is("post_id",null).neq("status","removed");
    if(countError) return reply(503,{error:"upload unavailable"});
    if((count??0)>=10) return reply(429,{error:"too many unfinished attachments"});
    const mime=req.headers.get("content-type")?.split(";")[0].trim();
    if(mime!=="image/jpeg"&&mime!=="image/png") return reply(415,{error:"JPEG or PNG required"});
    const reader=req.body?.getReader();
    if(!reader) return reply(400,{error:"missing image"});
    const chunks:Uint8Array[]=[];let total=0;
    while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>MAX){await reader.cancel();return reply(413,{error:"maximum 5 MB"});}chunks.push(value);}
    const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
    // Inspect dimensions before decoding to limit decompression bombs.
    let w=0,h=0;
    const v=new DataView(bytes.buffer);
    if(mime==="image/png"&&total>=24&&[137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b)&&v.getUint32(8)===13&&v.getUint32(12)===0x49484452){w=v.getUint32(16);h=v.getUint32(20);}
    else if(mime==="image/jpeg"&&total>4&&bytes[0]===255&&bytes[1]===216){
      let i=2;while(i+3<total){if(bytes[i++]!==255)break;while(i<total&&bytes[i]===255)i++;const marker=bytes[i++];if(marker===218||marker===217||i+2>total)break;const len=v.getUint16(i);if(len<2||i+len>total)break;if([192,193,194].includes(marker)&&len>=8){h=v.getUint16(i+3);w=v.getUint16(i+5);break;}i+=len;}
    }
    if(!w||!h||w>4096||h>4096||w*h>8000000) return reply(422,{error:"invalid image or dimensions too large"});
    let clean:Uint8Array;
    try{const decoded=await Image.decode(bytes);if(decoded.width!==w||decoded.height!==h) return reply(422,{error:"invalid dimensions"});const fresh=new Image(w,h);fresh.bitmap.set(decoded.bitmap);clean=await fresh.encode();}catch{return reply(422,{error:"could not decode image"});}
    if(clean.length>MAX) return reply(413,{error:"processed image too large"});
    const id=crypto.randomUUID(),path=id+".png";
    const {error:uploadError}=await db.storage.from("ah-local-media").upload(path,clean,{contentType:"image/png",upsert:false});
    if(uploadError) return reply(503,{error:"storage unavailable"});
    const {error:insertError}=await db.from("ah_local_media").insert({id,member_id:user.id,storage_path:path,media_kind:"image",status:"pending"});
    if(insertError){await db.storage.from("ah-local-media").remove([path]);return reply(503,{error:"could not register attachment"});}
    return reply(201,{id,kind:"image",status:"pending"});
  }catch{return reply(500,{error:"upload failed"});}
});
