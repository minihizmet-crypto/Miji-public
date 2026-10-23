import type { SiteRow } from "../types";
import { getTursoHistoryV2, putTursoHistoryV2, wipeTursoHistoryV2 } from "../services/tursoHistoryClientV2";
const keys=["mini_ai_sites","mini_sites","mini_history"];
const isHistory=(k:string|null)=>!!k&&(keys.some(p=>k.startsWith(p))||k.includes("sites_user_")||k==="mini_ai_sites_guest");
const current=()=>{try{const g=JSON.parse(localStorage.getItem("mini_ai_google_user")||"null");if(g?.id)return `mini_ai_sites_user_${g.id}`}catch{}return "mini_ai_sites_guest"};
let syncing=false;
export async function hydrateTursoHistory(){if(syncing)return;syncing=true;try{const chats=await getTursoHistoryV2();if(chats.length)localStorage.setItem(current(),JSON.stringify(chats))}catch(e){console.warn("Turso history hydration skipped:",e)}finally{syncing=false}}
export function installTursoHistoryBridge(){if(typeof window==="undefined")return;const s=Storage.prototype,set=s.setItem,remove=s.removeItem,clear=s.clear;s.setItem=function(k:string,v:string){set.call(this,k,v);if(!syncing&&isHistory(k)){try{const rows=JSON.parse(v) as SiteRow[];if(Array.isArray(rows))void putTursoHistoryV2(rows)}catch{}}};s.removeItem=function(k:string){remove.call(this,k);if(!syncing&&isHistory(k))void wipeTursoHistoryV2()};s.clear=function(){clear.call(this);if(!syncing)void wipeTursoHistoryV2()}}
if(typeof window!=="undefined"){installTursoHistoryBridge();void hydrateTursoHistory()}
