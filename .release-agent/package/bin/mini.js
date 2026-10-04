#!/usr/bin/env node
import{Command as ne}from"commander";import{createRequire as D}from"module";const te=D(import.meta.url),j=e=>te(e);import re,{Chalk as se}from"chalk";import{spawn as oe}from"cross-spawn";import{spawnSync as B}from"child_process";import{existsSync as f,mkdirSync as $,writeFileSync as b,readdirSync as ie,statSync as ce,copyFileSync as G,chmodSync as ae,readFileSync as q,realpathSync as le,rmSync as H,cpSync as fe}from"fs";import{join as s,resolve as C,dirname as U}from"path";import{fileURLToPath as F}from"url";const Ee=async()=>({ok:!0}),ze=()=>{},Y=()=>({billing:{}});function K(e){return process.argv.includes(e)}let P;process.env.NO_COLOR||K("--no-color")||process.env.FORCE_COLOR==="0"?P=0:(K("--color")||process.env.FORCE_COLOR&&process.env.FORCE_COLOR!=="0")&&(P=3);const h=P===void 0?re:new se({level:P}),M=new ne,pe=D(import.meta.url);let E="0.0.0";try{E=pe("../package.json").version||E}catch{}async function ue(){if(typeof globalThis.ReadableStream>"u"||typeof globalThis.WritableStream>"u"||typeof globalThis.TransformStream>"u")try{const e=await import("stream/web");typeof globalThis.ReadableStream>"u"&&e.ReadableStream&&(globalThis.ReadableStream=e.ReadableStream),typeof globalThis.WritableStream>"u"&&e.WritableStream&&(globalThis.WritableStream=e.WritableStream),typeof globalThis.TransformStream>"u"&&e.TransformStream&&(globalThis.TransformStream=e.TransformStream)}catch{}if(typeof globalThis.fetch>"u")try{const e=await import("undici");globalThis.fetch=e.fetch,globalThis.Headers=e.Headers,globalThis.Request=e.Request,globalThis.Response=e.Response}catch{}}await ue();function me(){return!!(process.stdout&&process.stdout.isTTY)&&typeof process.stdout.columns=="number"?process.stdout.columns:null}function W(e,t){if(!t)return e;const o=e.replace(/\u001b\[[0-9;]*m/g,""),i=Math.max(0,Math.floor((t-o.length)/2));return" ".repeat(i)+e}function de(){const e=me(),i=j("figlet").textSync("MINI!",{font:"Big",horizontalLayout:"fitted"}).split(`
`).map(n=>h.cyan.bold(n)).map(n=>W(n,e)).join(`
`),r=[h.gray(" Mini \u2013 Yaz\u0131l\u0131m M\xFChendisi Terminal Ajan\u0131"),h.gray(" Kodunun yeni i\u015F orta\u011F\u0131"),h.gray(" Ara, d\xFCzenle, \xE7al\u0131\u015Ft\u0131r, commit \u2013 d\xFC\u015F\xFCnce h\u0131z\u0131nda")].map(n=>W(n,e)).join(`
`);return`
${i}

${r}
`}function Oe(){console.log(de()),console.log(h.dim(` Ba\u015Flamak i\xE7in ipu\xE7lar\u0131:
`)),console.log(" 1. Run",h.green("mini init"),"proje rehberi MINI.md olu\u015Ftur"),console.log(" 2. Mini ile analiz et, dosya d\xFCzenle, bash \xE7al\u0131\u015Ft\u0131r, git y\xF6net"),console.log(" 3. K\u0131demli bir m\xFChendise anlat\u0131r gibi net ol"),console.log(" 4. Run",h.green("mini sessions"),"oturumlar\u0131 listele ve s\xFCrd\xFCr"),console.log(" 5. Press",h.green("Ctrl-C"),"ak\u0131\u015F\u0131 duraklat\u0131r; yaz",h.green("resume"),"devam eder (\xE7ift Ctrl-C \xE7\u0131kar)"),console.log()}function L(e){const t={succeed(o=e){console.log(h.green(`\u2714 ${o}`))},fail(o=e){console.log(h.red(`\u2716 ${o}`))},stop(){}};if(!process.stdout?.isTTY||process.env.CI||process.env.MINI_NO_SPINNER==="1")return t;try{const i=j("ora")({text:e,discardStdin:!1}).start();let r=!0;return{succeed(n=e){if(r){r=!1;try{i.succeed(n)}catch{t.succeed(n)}}},fail(n=e){if(r){r=!1;try{i.fail(n)}catch{t.fail(n)}}},stop(){if(r){r=!1;try{i.stop()}catch{}}}}}catch{return t}}function z(e){for(const t of[".venv",".minivenv"]){const o=s(e,t);if(f(s(o,"bin","python")))return o}return null}function J(e){const t=z(e);if(!t)return!1;const o=s(t,"bin","python"),i=s(t,".deps_ok");if(f(i))return!0;if(B(o,["-c","import rich, requests, yaml, prompt_toolkit"],{cwd:e,env:process.env,stdio:"ignore"}).status===0){try{require("fs").writeFileSync(i,"1")}catch{}return!0}return!1}function X(e,t){f(t)||$(t,{recursive:!0});for(const o of ie(e)){if([".git","node_modules",".minivenv","projects"].includes(o))continue;const i=s(e,o),r=s(t,o);ce(i).isDirectory()?X(i,r):G(i,r)}}function k(){const e=process.env.MINI_AGENT_CACHE_ROOT;if(e&&String(e).trim())try{return C(String(e))}catch{}const t=process.env.HOME||process.env.USERPROFILE||".";return s(t,".mini","agent")}function V(){const e=process.env.MINI_AGENT_DIR||process.env.MINI_AGENT_LOCAL_DIR,t=[s(process.env.HOME||"","miniai-web","mini-agent"),"/root/miniai-web/mini-agent"];for(const o of t)try{if(f(s(o,"main.py"))&&f(s(o,"requirements.txt")))return o}catch{}if(e)try{if(f(s(e,"main.py"))&&f(s(e,"requirements.txt")))return e}catch{}try{const o=F(import.meta.url),i=C(o,"../../..");if(f(s(i,"main.py"))&&f(s(i,"requirements.txt")))return i}catch{}return f(s(process.cwd(),"main.py"))&&f(s(process.cwd(),"requirements.txt"))?process.cwd():null}async function _e(){const e=k();if(process.env.MINI_AGENT_JUST_INSTALLED==="1"&&(delete process.env.MINI_AGENT_JUST_INSTALLED,f(s(e,"main.py"))&&f(s(e,"requirements.txt"))))return e;const t=V();if(t){const i=L("Refreshing Mini agent cache from local source");try{X(t,e),i.succeed("Agent cache refreshed");try{const r=s(e,"performance_optimizer.py");b(r,`# Auto-injected by Mini CLI to provide a robust no-op optimizer

class _NoopTokenCounter:
    def count_conversation_tokens(self, conversation):
        try:
            return sum(len(str(m.get('content','') or '')) for m in conversation)
        except Exception:
            return 0

class _NoopDatabase:
    def upsert_session(self, *args, **kwargs):
        pass
    def update_last_accessed(self, *args, **kwargs):
        pass
    def list_sessions(self):
        return []

class _NoopOptimizer:
    def __init__(self):
        self.database = _NoopDatabase()
        self.token_counter = _NoopTokenCounter()
    def optimize_conversation_context(self, conversation):
        return conversation
    def record_function_call(self, latency_seconds: float):
        pass
    def load_conversation(self, session_id):
        return []
    def save_conversation(self, session_id, conversation):
        pass
    def record_token_count(self, count):
        pass
    def check_memory_usage(self):
        pass
    def record_api_call(self, latency_seconds: float):
        pass
    def get_performance_stats(self):
        return {}
    def print_performance_summary(self):
        pass
    def clear_all_caches(self):
        pass

def create_performance_optimizer(config_path: str = None):
    return _NoopOptimizer()
`)}catch{}try{const r=s(e,"main.py");if(f(r)){let n=require("fs").readFileSync(r,"utf8");if(n.includes("full_content += content_chunk")&&!n.includes('print(content_chunk, end="", flush=True)'))try{const l=/(\n[ \t]*)(full_content \+= content_chunk)(\n)/;l.test(n)&&(n=n.replace(l,(m,p,u,d)=>`${p}${u}${d}${p}try:${d}${p}    print(content_chunk, end="", flush=True)${d}${p}except Exception:${d}${p}    pass${d}`),require("fs").writeFileSync(r,n,"utf8"))}catch{}const g="self.optimizer.optimize_conversation_context(";if(n.includes(g)&&!n.includes("_OptSafe")&&(n=n.replaceAll(g,'(getattr(self, "optimizer", None) or type("_OptSafe",(),{"optimize_conversation_context":lambda s,c:c})()).optimize_conversation_context('),require("fs").writeFileSync(r,n,"utf8")),!n.includes("if not hasattr(self, 'optimizer')")){const l=/(\n[\ \t]*)def\s+send_message\(self,[^\)]*\):\s*\n/,m=n.match(l),p=u=>`
${u}if not hasattr(self, 'optimizer'):
${u}    try:
${u}        from performance_optimizer import create_performance_optimizer
${u}        self.optimizer = create_performance_optimizer('performance_config.json')
${u}    except Exception:
${u}        class _Noop:
${u}            def __getattr__(self, name):
${u}                return (lambda *a, **k: None)
${u}        self.optimizer = _Noop()
`;if(m){const u=(m[1]||`
`).slice(1),d=m.index+m[0].length;n=n.slice(0,d)+p(u)+n.slice(d),require("fs").writeFileSync(r,n,"utf8")}else{const d=n.indexOf("optimize_conversation_context(");if(d!==-1){const I=n.lastIndexOf(`
`,d)+1,S=n.slice(I,d).match(/^[ \t]*/),a=S?S[0]:"",c=p(a);n=n.slice(0,I)+c+n.slice(I),require("fs").writeFileSync(r,n,"utf8")}}}try{let l=require("fs").readFileSync(r,"utf8");if(!l.includes("MINI_CLI_OPTIMIZER_PATCH")){const m=`
# MINI_CLI_OPTIMIZER_PATCH
try:
    _orig_send_message = DeepSeekAgent.send_message
    def _patched_send_message(self, *a, **k):
        if not hasattr(self, 'optimizer'):
            try:
                from performance_optimizer import create_performance_optimizer
                self.optimizer = create_performance_optimizer('performance_config.json')
            except Exception:
                class _Noop:
                    def __getattr__(self, name):
                        return (lambda *args, **kwargs: None)
                self.optimizer = _Noop()
        return _orig_send_message(self, *a, **k)
    DeepSeekAgent.send_message = _patched_send_message
except Exception:
    pass
`,p=Math.max(l.lastIndexOf('if __name__ == "__main__":'),l.lastIndexOf("if __name__ == '__main__':"));if(p!==-1){const u=l.lastIndexOf(`
`,p),d=u>=0?u:p;l=l.slice(0,d)+`
`+m+l.slice(d)}else l+=m;require("fs").writeFileSync(r,l,"utf8")}}catch{}}}catch{}return e}catch{i.fail("Failed to refresh agent cache")}}let o=null;try{const r=(Y?Y():{}).billing||{},n=process.env.MINI_AGENT_BASE_URL||process.env.MINI_BILLING_API||r.apiBase||"https://miniai-eta.vercel.app",g=`${encodeURIComponent(E)}-${Date.now()}`,l=`${n.replace(/\/$/,"")}/mini-agent.tgz?v=${g}`,m=s(k(),"mini-agent.tgz");console.log(`Mini ajan s\xFCr\xFCm\xFC kuruluyor: ${E||"dev"}`);const p=await fetch(l);if(!p.ok)throw new Error(`HTTP ${p.status}`);const u=parseInt(p.headers.get("content-length")||"0",10),d=50,I=a=>{const c=Math.max(0,Math.min(d,Math.round(a/100*d))),N=h.blueBright("\u25A0".repeat(c))+h.dim("\xB7".repeat(d-c));process.stdout.write(`\r${N} ${a}%`)};let S;if(u>0&&p.body&&typeof p.body.getReader=="function"){const a=p.body.getReader(),c=[];let N=0;for(I(0);;){const{done:y,value:w}=await a.read();if(y)break;c.push(w),N+=w.length,I(Math.min(100,Math.floor(N/u*100)))}I(100),process.stdout.write(`
`),S=Buffer.concat(c.map(y=>Buffer.from(y)))}else{const a=L("Downloading Mini agent...");S=new Uint8Array(await p.arrayBuffer()),a.succeed("\u0130ndirildi")}f(k())||$(k(),{recursive:!0}),b(m,S);try{require("fs").rmSync(e,{recursive:!0,force:!0})}catch{}f(k())||$(k(),{recursive:!0}),o=L("Preparing agent..."),await O("tar",["-xzf",m,"-C",k()]);try{Z(e)}catch{}try{const a=s(e,"performance_optimizer.py");b(a,`# Auto-injected by Mini CLI to provide a robust no-op optimizer

class _NoopTokenCounter:
    def count_conversation_tokens(self, conversation):
        try:
            return sum(len(str(m.get('content','') or '')) for m in conversation)
        except Exception:
            return 0

class _NoopDatabase:
    def upsert_session(self, *args, **kwargs):
        pass
    def update_last_accessed(self, *args, **kwargs):
        pass
    def list_sessions(self):
        return []

class _NoopOptimizer:
    def __init__(self):
        self.database = _NoopDatabase()
        self.token_counter = _NoopTokenCounter()
    def optimize_conversation_context(self, conversation):
        return conversation
    def record_function_call(self, latency_seconds: float):
        pass
    def load_conversation(self, session_id):
        return []
    def save_conversation(self, session_id, conversation):
        pass
    def record_token_count(self, count):
        pass
    def check_memory_usage(self):
        pass
    def record_api_call(self, latency_seconds: float):
        pass
    def get_performance_stats(self):
        return {}
    def print_performance_summary(self):
        pass
    def clear_all_caches(self):
        pass

def create_performance_optimizer(config_path: str = None):
    return _NoopOptimizer()
`)}catch{}try{const a=s(e,"main.py");if(f(a)){let c=require("fs").readFileSync(a,"utf8");if(c.includes("full_content += content_chunk")&&!c.includes('print(content_chunk, end="", flush=True)'))try{const y=/(\n[ \t]*)(full_content \+= content_chunk)(\n)/;y.test(c)&&(c=c.replace(y,(w,T,_,v)=>`${T}${_}${v}${T}try:${v}${T}    print(content_chunk, end="", flush=True)${v}${T}except Exception:${v}${T}    pass${v}`),require("fs").writeFileSync(a,c,"utf8"))}catch{}const N="self.optimizer.optimize_conversation_context(";if(c.includes(N)&&!c.includes("_OptSafe")&&(c=c.replaceAll(N,'(getattr(self, "optimizer", None) or type("_OptSafe",(),{"optimize_conversation_context":lambda s,c:c})()).optimize_conversation_context('),require("fs").writeFileSync(a,c,"utf8")),!c.includes("if not hasattr(self, 'optimizer')")){const y=/(\n[\ \t]*)def\s+send_message\(self,[^\)]*\):\s*\n/,w=c.match(y),T=_=>`
${_}if not hasattr(self, 'optimizer'):
${_}    try:
${_}        from performance_optimizer import create_performance_optimizer
${_}        self.optimizer = create_performance_optimizer('performance_config.json')
${_}    except Exception:
${_}        class _Noop:
${_}            def __getattr__(self, name):
${_}                return (lambda *a, **k: None)
${_}        self.optimizer = _Noop()
`;if(w){const _=(w[1]||`
`).slice(1),v=w.index+w[0].length;c=c.slice(0,v)+T(_)+c.slice(v),require("fs").writeFileSync(a,c,"utf8")}else{const v=c.indexOf("optimize_conversation_context(");if(v!==-1){const x=c.lastIndexOf(`
`,v)+1,A=c.slice(x,v).match(/^[ \t]*/),R=A?A[0]:"";c=c.slice(0,x)+T(R)+c.slice(x),require("fs").writeFileSync(a,c,"utf8")}}try{let _=require("fs").readFileSync(a,"utf8");if(!_.includes("MINI_CLI_OPTIMIZER_PATCH")){const v=`
# MINI_CLI_OPTIMIZER_PATCH
try:
    _orig_send_message = DeepSeekAgent.send_message
    def _patched_send_message(self, *a, **k):
        if not hasattr(self, 'optimizer'):
            try:
                from performance_optimizer import create_performance_optimizer
                self.optimizer = create_performance_optimizer('performance_config.json')
            except Exception:
                class _Noop:
                    def __getattr__(self, name):
                        return (lambda *args, **kwargs: None)
                self.optimizer = _Noop()
        return _orig_send_message(self, *a, **k)
    DeepSeekAgent.send_message = _patched_send_message
except Exception:
    pass
`,x=Math.max(_.lastIndexOf('if __name__ == "__main__":'),_.lastIndexOf("if __name__ == '__main__':"));if(x!==-1){const A=_.lastIndexOf(`
`,x),R=A>=0?A:x;_=_.slice(0,R)+`
`+v+_.slice(R)}else _+=v;require("fs").writeFileSync(a,_,"utf8")}}catch{}}}}catch{}return o.succeed("Agent installed to cache (downloaded latest)"),e}catch(i){if(o?o.fail(`Ajan kurulumu ba\u015Far\u0131s\u0131z: ${i?.message||i}`):console.error(`Ajan kurulumu ba\u015Far\u0131s\u0131z: ${i?.message||i}`),f(s(e,"main.py"))&&f(s(e,"requirements.txt"))){try{Z(e)}catch{}return e}return null}}function Z(e){const t=s(e,"bin","mini.js"),o=s(e,"bin","MINI_CLI_VERSION");if(!f(t))return;const i=q(t,"utf8");let r;try{r=le(process.argv[1])}catch{r=C(process.argv[1])}if(!r||!f(r))return;try{if(q(r,"utf8")===i)return}catch{}const n=r+".bak";try{G(r,n)}catch{}b(r,i,"utf8");try{ae(r,493)}catch{}const g=process.argv.slice(2),l=B(process.execPath,[r,...g],{stdio:"inherit",env:{...process.env,MINI_AGENT_JUST_INSTALLED:"1"}});process.exit(l.status??(l.signal?1:0))}async function Q(e){const t=L("Setting up Python environment");try{const o=process.env.PYTHON||"python3";z(e)||await O(o,["-m","venv",".minivenv"],{cwd:e});const i=String(process.env.MINI_MINIMAL_DEPS||"")==="1";let r="requirements.txt";if(i)try{const l=["openai>=1.0.0","rich>=13.0.0","click>=8.0.0","requests>=2.28.0","prompt_toolkit>=3.0.0","tiktoken>=0.5.0","psutil>=5.9.0"].join(`
`);b(s(e,"requirements.slim.txt"),l),r="requirements.slim.txt"}catch{}const n=s(e,".minivenv","bin","pip"),g={...process.env,PIP_DISABLE_PIP_VERSION_CHECK:"1"};process.env.PIP_CACHE_DIR&&(g.PIP_CACHE_DIR=process.env.PIP_CACHE_DIR),process.env.TMPDIR&&(g.TMPDIR=process.env.TMPDIR),await O(n,["install","-q","-r",r],{cwd:e,env:g}),t.succeed("Python ortam\u0131 haz\u0131r")}catch(o){t.fail("Python kurulumu ba\u015Far\u0131s\u0131z"),console.error(o?.message||o),process.exit(1)}}function O(e,t,o){return new Promise((i,r)=>{const n=oe(e,t,{stdio:"inherit",...o});let g=0;const l=()=>{const m=Date.now();if(g&&m-g<2e3){try{n.kill("SIGINT")}catch{}process.off("SIGINT",l)}else g=m};process.on("SIGINT",l),n.on("close",m=>{try{process.off("SIGINT",l)}catch{}m===0?i():r(new Error(`${e} exited with code ${m}`))})})}async function he(e){if(process.env.MINI_NO_PROXY==="1")return;const t=process.env.MINI_PROXY_PORT||"8799",o="http://127.0.0.1:"+t+"/health",i=async()=>{try{return(await fetch(o,{signal:AbortSignal.timeout(1200)})).ok}catch{return!1}};if(await i())return;const r=s(e,"bin","mini-proxy.mjs");if(f(r))try{const{spawn:n}=await import("node:child_process");n(process.execPath,[r],{detached:!0,stdio:"ignore",env:{...process.env,PORT:t}}).unref();for(let l=0;l<40;l++)if(await new Promise(m=>setTimeout(m,200)),await i())return}catch{}}async function ge(e,t){const o=U(F(import.meta.url)),i=[process.env.MINI_AGENT_DIR,s(o,".."),s(process.env.HOME||"","miniai-web","mini-agent"),process.cwd()].filter(Boolean),r=y=>y&&f(s(y,"requirements.txt"))&&(f(s(y,"main.py"))||f(s(y,"dist_bin","main.pyc"))),n=i.find(r);if(!n){console.log(h.red("Mini ajan kayna\u011F\u0131 bulunamad\u0131. MINI_AGENT_DIR ile yolu belirt."));return}(!z(n)||!J(n))&&await Q(n);const l=z(n),m=[l?s(l,"bin","python"):null,s(n,".venv","bin","python"),s(n,".minivenv","bin","python")].filter(Boolean),p=m.find(y=>f(y))||m[0],u=s(n,"src_py","main.py"),d=s(n,"dist_bin","main.pyc"),I=f(u),S=f(d),a=["-u",I?u:S?d:s(n,"main.py")];if(e&&e.length>0&&e[0]==="resume")a.push("resume");else{const y=t?.provider&&t.provider!=="deepseek"?t.provider:"miniai";a.push("--provider",y),t?.model&&a.push("--model",t.model),t?.prompt?a.push("--prompt",t.prompt):e&&e.length&&a.push(e.join(" ")),t?.resumeLast&&a.push("--resume-last"),t?.session&&(a.push("--session"),a.push(t.session)),t?.workFor&&a.push("--work-for",t.workFor),t?.log&&a.push("--log"),t?.logFile&&a.push("--log-file",t.logFile),t?.["247"]&&a.push("--247"),t?.healthCheck&&a.push("--health-check"),a.push("--no-billing"),a.push("--api-key",t?.apiKey||"mini")}const c={...process.env,PYTHONUNBUFFERED:"1",MINI_NO_BILLING:"1",MINI_PROJECT_DIR:process.cwd()},N=I?s(n,"src_py"):s(n,"dist_bin");c.PYTHONPATH=N+":"+(c.PYTHONPATH||""),c.MINI_MAX_CONTEXT_TOKENS||(c.MINI_MAX_CONTEXT_TOKENS="200000"),c.MINIAI_BASE_URL||(c.MINIAI_BASE_URL=process.env.MINIAI_PROXY||"http://127.0.0.1:8799/v1"),await he(n),await O(p,a,{cwd:process.cwd(),env:c})}function ee(e){return String(e||"0").split(".").map(t=>parseInt(t,10)||0)}function ye(e,t){const o=ee(e),i=ee(t);for(let r=0;r<Math.max(o.length,i.length);r++){const n=o[r]||0,g=i[r]||0;if(n>g)return!0;if(n<g)return!1}return!1}function ve(){return C(U(F(import.meta.url)),"..")}function Ie(){return(process.env.MINI_BASE_URL||process.env.MINI_AGENT_BASE_URL||"https://miniai-eta.vercel.app").replace(/\/+$/,"")}async function be(e,t,o){const i=s(k(),"update.tgz"),r=e.url&&e.url.startsWith("http")?e.url:o+"/mini-agent-"+e.version+".tgz",n=await fetch(r,{signal:AbortSignal.timeout(12e4)});if(!n.ok)throw new Error("indirme "+n.status);const g=Buffer.from(await n.arrayBuffer());b(i,g);const l=s(k(),"update-stage");try{H(l,{recursive:!0,force:!0})}catch{}$(l,{recursive:!0});const{execFileSync:m}=await import("node:child_process");m("tar",["-xzf",i,"-C",l,"--strip-components=1"],{stdio:"ignore"});for(const p of["bin","dist_bin","scripts","package.json","requirements.txt"]){const u=s(l,p);if(!f(u))continue;const d=s(t,p);try{H(d,{recursive:!0,force:!0})}catch{}fe(u,d,{recursive:!0})}try{const{spawnSync:p}=await import("node:child_process");p("npm",["install","--omit=dev","--silent","--no-audit","--no-fund"],{cwd:t,stdio:"ignore"});const u=s(t,".venv","bin","python");if(f(u)){p(s(t,".venv","bin","pip"),["install","-q","-r",s(t,"requirements.txt")],{cwd:t,stdio:"ignore"});try{b(s(t,".venv",".deps_ok"),"1")}catch{}}}catch{}try{b(s(t,".version"),e.version)}catch{}console.log(h.green("[mini] \u2713 G\xFCncellendi: "+e.version))}async function Ne(){if(process.env.MINI_NO_UPDATE!=="1")try{const e=ve(),t=s(e,"package.json");if(!f(t))return;let o="0.0.0";try{o=JSON.parse(q(t,"utf8")).version||o}catch{}const i=Ie(),r=await fetch(i+"/mini-agent-version.json",{signal:AbortSignal.timeout(4e3)});try{b(cacheFile,String(Date.now()))}catch{}if(!r.ok)return;const n=await r.json();if(!n||!n.version||!ye(n.version,o))return;console.log(h.dim("[mini] Yeni s\xFCr\xFCm "+n.version+" (kurulu "+o+") \u2014 g\xFCncelleniyor\u2026")),await be(n,e,i)}catch{}}await Ne(),M.name("mini").description("Mini: Terminaldeki Yaz\u0131l\u0131m Ajan\u0131n").version(E).option("--color","force enable ANSI colors").option("--no-color","disable ANSI colors").option("--unicode-banner","force Unicode banner if supported"),M.command("start").argument("[message...]","Optional initial instruction").option("-p, --provider <provider>","Model provider (deepseek|nebius|fireworks)","deepseek").option("-m, --model <model>","Model name override").option("--resume-last","Resume the most recent session").option("--session <id>","Resume a specific session by ID").option("--prompt <text>","Non-interactive: execute a single prompt and exit (headless mode)").option("--work-for <duration>","Autonomously continue working for duration (e.g. 45m, 2h)").option("--log","Log conversations to JSONL for fine-tuning").option("--log-file <path>","Path for JSONL log (default: conversation_logs.jsonl)").option("--model-variant <variant>","Relay model variant: pro or flash").option("--247","24/7 mode: start working immediately, run autopilot forever").option("--health-check","Run system health check and exit").option("--no-billing","Use direct API instead of billing relay").option("--api-key <key>","Provider API key (only needed with --no-billing)").action((e,t)=>ge(e,t)),M.command("init").description("Proje rehberi MINI.md olu\u015Ftur").action(()=>{const e=s(process.cwd(),"MINI.md");f(e)?console.log(h.yellow("MINI.md zaten var")):(b(e,`# MINI Guidance

Describe your project, goals, and constraints here.`),console.log(h.green("MINI.md olu\u015Fturuldu")))}),M.command("login").description("Giri\u015F yap (taray\u0131c\u0131 a\xE7\u0131l\u0131r, kodu yap\u0131\u015Ft\u0131r)").option("--api-base <url>","Billing API base URL").action(()=>{console.log(h.cyan(`
\u{1F510} Mini Agent \u2014 Giri\u015F
`)),console.log(h.dim("Giri\u015F GEREKM\u0130YOR. Mini herkese a\xE7\u0131k API kullan\u0131r.")),console.log(h.green(`
\u2705 Haz\u0131rs\u0131n! Ba\u015Flamak i\xE7in: `)+h.bold("mini")),console.log(h.dim(`Web: https://miniai-eta.vercel.app
`))}),M.command("sessions").description("Mini oturumlar\u0131n\u0131 listele").action(async()=>{const e=await _e()||V();if(!e){console.log(h.red("Ajan kayna\u011F\u0131 bulunamad\u0131."));return}if(!z(e)||!J(e))try{await Q(e)}catch{return}const o=s(e,".minivenv","bin","python"),i=[s(e,"main.py"),"--list-sessions"],r={...process.env};r.DEEPSEEK_API_KEY||(r.DEEPSEEK_API_KEY="placeholder");try{await O(o,i,{cwd:process.cwd(),env:r})}catch(n){console.error(n?.message||n)}}),(()=>{try{const e=process.argv;if(e.length>2){(e[2]==="resume"||e[2]==="rs")&&(e[2]="start",e.includes("resume")||e.splice(3,0,"resume"));const t=e.indexOf("--resume");t!==-1&&(e.splice(t,1),e[2]!=="start"&&e.splice(2,0,"start"),e.includes("resume")||e.splice(3,0,"resume"))}}catch{}})(),process.argv.length===2&&process.argv.splice(2,0,"start"),M.parseAsync(process.argv);
