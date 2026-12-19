Deno.serve(() => new Response(JSON.stringify({ok:true, service:"after-hours-deployment-check"}), {headers:{"Content-Type":"application/json"}}));
