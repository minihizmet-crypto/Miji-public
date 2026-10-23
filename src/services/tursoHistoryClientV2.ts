import type { SiteRow } from "../types";
const KEY="mini_turso_history_owner";
function id(){let v=localStorage.getItem(KEY);if(!v){v=`${Date.now()}-${Math.random().toString(36).slice(2)}`;localStorage.setItem(KEY,v)}return v}
async function call(q="",init={}){const r=await fetch(`/api/turso-history-v2?ownerId=${encodeURIComponent(id())}${q?`&${q}`:""}`,{...init,headers:{"Content-Type":"application/json",...(init.headers||{})}});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d?.error||"Turso history unavailable");return d}
export async function getTursoHistoryV2(){const d=await call();return Array.isArray(d.chats)?d.chats as SiteRow[]:[]}
export async function putTursoHistoryV2(chats:SiteRow[]){await call("",{method:"POST",body:JSON.stringify({chats:chats.slice(0,50)})})}
export async function wipeTursoHistoryV2(){await call("all=1",{method:"DELETE"})}
