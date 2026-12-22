import { createClient } from '@supabase/supabase-js';
const url=import.meta.env.VITE_SUPABASE_URL as string|undefined;
const key=import.meta.env.VITE_SUPABASE_ANON_KEY as string|undefined;
export const configured=!!(url&&key);
export const supabase=configured?createClient(url!,key!,{auth:{persistSession:true,autoRefreshToken:true}}):null;
export type EventRow={id:string;session_id:string;event_name:string;stage:string|null;page_path:string|null;device:string|null;browser:string|null;created_at:string};
export type RequestRow={id:string;submission_id:string;roblox_nick:string;fruit:string;avatar_url:string|null;status:string;created_at:string};
export const fmt=(n:number)=>new Intl.NumberFormat('pt-BR').format(n);
export const dateLabel=(d:string)=>new Date(d).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
