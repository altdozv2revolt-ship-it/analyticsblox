import {createClient} from '@supabase/supabase-js';

const out=(statusCode,body,origin='')=>({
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
const buckets=new Map();

export const handler=async event=>{
  const origin=event.headers?.origin||event.headers?.Origin||'';
  const allowed=(process.env.ALLOWED_SITE_ORIGINS||'').split(',').map(x=>x.trim().replace(/\/+$/,'')).filter(Boolean);
  if(event.httpMethod==='OPTIONS'){
    if(!origin||!allowed.includes(origin))return out(403,{error:'Origin not allowed'});
    return out(204,{ok:true},origin);
  }
  if(event.httpMethod!=='POST')return out(405,{error:'Method not allowed'});
  if(!process.env.SUPABASE_URL||!process.env.SUPABASE_SERVICE_ROLE_KEY)
    return out(503,{error:'Backend database is not configured'});
  if(!origin||!allowed.includes(origin))return out(403,{error:'Origin not allowed'});
  const ip=event.headers?.['x-nf-client-connection-ip']||'unknown';
  const now=Date.now(),bucket=buckets.get(ip);
  if(bucket&&now-bucket.start<60000&&bucket.count>=8)return out(429,{error:'Rate limit exceeded'},origin);
  if(!bucket||now-bucket.start>=60000)buckets.set(ip,{start:now,count:1});
  else bucket.count++;
  if(!event.body||event.body.length>3000)return out(413,{error:'Invalid payload'},origin);
  let data;
  try{data=JSON.parse(event.body)}catch{return out(400,{error:'Invalid JSON'},origin)}
  if(!data||typeof data!=='object'||Array.isArray(data))return out(400,{error:'Invalid payload'},origin);
  const nick=typeof data.roblox_nick==='string'?data.roblox_nick.trim():'';
  const fruit=typeof data.fruit==='string'?data.fruit.trim():'';
  if(!/^[A-Za-z0-9_]{3,20}$/.test(nick)||fruit.length<1||fruit.length>60)
    return out(400,{error:'Invalid request fields'},origin);
  let avatar=null;
  if(typeof data.avatar_url==='string'){
    try{const u=new URL(data.avatar_url);if(u.protocol==='https:'&&u.hostname==='tr.rbxcdn.com'&&!u.username&&!u.password&&u.href.length<=1000)avatar=u.href}catch{}
  }
  const submission=typeof data.submission_id==='string'&&/^[A-Za-z0-9_-]{6,100}$/.test(data.submission_id)?data.submission_id:crypto.randomUUID();
  try{
    const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
    const {error}=await db.from('site_requests').upsert(
      {submission_id:submission,roblox_nick:nick,fruit,avatar_url:avatar,status:'recebida'},
      {onConflict:'submission_id',ignoreDuplicates:true}
    );
    if(error){console.error('request store failed',error.message);return out(500,{error:'Could not store request'},origin)}
    return out(202,{ok:true,submission_id:submission},origin);
  }catch(error){
    console.error('request backend unavailable',error?.message||'unknown');
    return out(503,{error:'Backend temporarily unavailable'},origin);
  }
};
