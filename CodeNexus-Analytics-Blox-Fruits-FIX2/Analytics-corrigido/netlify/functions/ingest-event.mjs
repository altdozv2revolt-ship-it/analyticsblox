import {createClient} from '@supabase/supabase-js';

const db=()=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
const buckets=new Map();
const response=(statusCode,body,origin='')=>({
  statusCode,
  headers:{
    'content-type':'application/json',
    'cache-control':'no-store',
    'access-control-allow-origin':origin,
    'access-control-allow-headers':'content-type',
    'access-control-allow-methods':'POST,OPTIONS',
    'vary':'Origin'
  },
  body:statusCode===204?'':JSON.stringify(body)
});

export const handler=async event=>{
  const origin=event.headers?.origin||event.headers?.Origin||'';
  const allowed=(process.env.ALLOWED_SITE_ORIGINS||'').split(',').map(x=>x.trim().replace(/\/+$/,'')).filter(Boolean);
  if(event.httpMethod==='OPTIONS'){
    if(!origin||!allowed.includes(origin))return response(403,{error:'Origin not allowed'});
    return response(204,{},origin);
  }
  if(event.httpMethod==='GET'){
    const config={supabase_url:!!process.env.SUPABASE_URL,service_role_key:!!process.env.SUPABASE_SERVICE_ROLE_KEY,allowed_origins:allowed};
    if(!config.supabase_url||!config.service_role_key)return response(503,{ok:false,config});
    try{
      const {error}=await db().from('analytics_events').select('id').limit(1);
      return response(error?503:200,{ok:!error,config,database:error?{code:error.code||null,message:error.message}:'ok'});
    }catch(e){return response(503,{ok:false,config,database:{message:e?.message}})}
  }
  if(event.httpMethod!=='POST')return response(405,{error:'Method not allowed'},origin);
  if(!origin||!allowed.includes(origin))return response(403,{error:'Origin not allowed'});
  if(!process.env.SUPABASE_URL||!process.env.SUPABASE_SERVICE_ROLE_KEY)
    return response(503,{error:'Backend database is not configured'},origin);

  const ip=event.headers?.['x-nf-client-connection-ip']||'unknown';
  const now=Date.now(),bucket=buckets.get(ip);
  if(bucket&&now-bucket.start<60000&&bucket.count>=60)return response(429,{error:'Rate limit exceeded'},origin);
  if(!bucket||now-bucket.start>=60000)buckets.set(ip,{start:now,count:1});
  else bucket.count++;

  if(!event.body||event.body.length>5000)return response(413,{error:'Invalid body'},origin);
  let data;
  try{data=JSON.parse(event.isBase64Encoded?Buffer.from(event.body,'base64').toString('utf8'):event.body)}catch{return response(400,{error:'Invalid JSON'},origin)}
  if(!data||typeof data!=='object'||Array.isArray(data))return response(400,{error:'Invalid payload'},origin);
  const uuid=/^[0-9a-f-]{20,50}$/i;
  const eventNames=new Set(['page_view','stage','session_start','session_end','navigation']);
  const stages=new Set(['entrada','navegacao','escolha_fruta','formulario','concluido']);
  if(!uuid.test(data.session_id||'')||!eventNames.has(data.event_name)||
    !(data.stage==null||stages.has(data.stage))||typeof data.page_path!=='string'||
    data.page_path.length>180||!['desktop','mobile','tablet'].includes(data.device)||
    typeof data.browser!=='string'||data.browser.length>30)
    return response(400,{error:'Invalid event fields'},origin);
  const occurred=new Date(data.occurred_at||Date.now());
  if(Number.isNaN(+occurred)||Math.abs(Date.now()- +occurred)>86400000)
    return response(400,{error:'Invalid timestamp'},origin);
  try{
    const {error}=await db().from('analytics_events').insert({
      ...(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(data.event_id||'')?{id:data.event_id}:{}),
      session_id:data.session_id,event_name:data.event_name,stage:data.stage,
      page_path:data.page_path,device:data.device,browser:data.browser,
      created_at:occurred.toISOString()
    });
    if(error?.code==='23505')return response(202,{ok:true,duplicate:true},origin);
    if(error){console.error('analytics insert failed',error.code,error.message);return response(500,{error:'Could not store event'},origin)}
    return response(202,{ok:true},origin);
  }catch(error){
    console.error('analytics backend unavailable',error?.message||'unknown');
    return response(503,{error:'Backend temporarily unavailable'},origin);
  }
};
