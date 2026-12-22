import {createClient} from '@supabase/supabase-js';
const out=(s,b)=>({statusCode:s,headers:{'content-type':'application/json','cache-control':'no-store'},body:JSON.stringify(b)});
export const handler=async e=>{
 if(e.httpMethod!=='POST')return out(405,{error:'Method not allowed'});
 const token=(e.headers?.authorization||e.headers?.Authorization||'').replace(/^Bearer\s+/i,'');if(!token)return out(401,{error:'Unauthorized'});
 if(!process.env.SUPABASE_URL||!process.env.SUPABASE_SERVICE_ROLE_KEY)return out(503,{ok:false,error:'Supabase não configurado no backend.'});
 const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
 const {data:{user},error}=await db.auth.getUser(token);if(error||!user||user.app_metadata?.role!=='admin')return out(403,{error:'Admin access required'});
 const url=process.env.DISCORD_WEBHOOK_URL;if(!url)return out(503,{ok:false,error:'Webhook não configurada no backend.'});
 try{const parsed=new URL(url);if(parsed.hostname!=='discord.com'||!parsed.pathname.startsWith('/api/webhooks/'))throw new Error('invalid');const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({content:'✅ Teste de conexão CodeNexus Analytics — webhook operacional.'}),signal:AbortSignal.timeout(10000)});if(!r.ok)return out(502,{ok:false,error:`Discord respondeu HTTP ${r.status}.`});return out(200,{ok:true})}catch{return out(502,{ok:false,error:'Falha ao conectar ao Discord.'})}
};