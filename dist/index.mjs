import{randomUUID as Hi}from"node:crypto";import{appendFileSync as ho}from"node:fs";import{EOL as Ge}from"node:os";function qi(e){return e.replace(/%/g,"%25").replace(/\r/g,"%0D").replace(/\n/g,"%0A")}function Wi(e){return e.replace(/^[ \t]*::/gm,t=>` ${t}`)}function Tr(e,t){process.stdout.write(`::${e}::${qi(t)}${Ge}`)}function je(e,t={}){let r=(process.env[`INPUT_${e.replace(/ /g,"_").toUpperCase()}`]??"").trim();if(t.required&&r==="")throw new Error(`Input required and not supplied: ${e}`);return r}function Me(e){process.stdout.write(Wi(e)+Ge)}function Ye(e){Tr("debug",e)}function ge(e){Tr("warning",e)}function Vi(e){Tr("error",e)}function Rr(e){process.exitCode=1,Vi(e)}function Ki(e,t,r){let n=`tfdv_${Hi()}`;if(t.includes(n)||r.includes(n))throw new Error("Refusing to write a value that contains the output delimiter.");if(/[\r\n]/.test(t))throw new Error(`Invalid output name: ${JSON.stringify(t)}`);ho(e,`${t}<<${n}${Ge}${r}${Ge}${n}${Ge}`,"utf8")}function K(e,t){let r=process.env.GITHUB_OUTPUT;if(!r){Ye(`GITHUB_OUTPUT is not set; dropping output "${e}".`);return}let n=typeof t=="string"?t:t==null?"":JSON.stringify(t);Ki(r,e,n)}function go(e){let t=process.env.GITHUB_STEP_SUMMARY;if(!t)throw new Error("GITHUB_STEP_SUMMARY is not set.");ho(t,e.endsWith(`
`)?e:`${e}${Ge}`,"utf8")}var Ji="https://api.github.com",Gi="2022-11-28";var ct=class extends Error{constructor(r,n){super(r);this.status=n;this.name="GitHubApiError"}status};function Yi(e){let t;try{t=new URL(e)}catch{throw new Error(`GITHUB_API_URL is not a valid URL: ${e}`)}let r=t.hostname==="localhost"||t.hostname==="127.0.0.1";if(t.protocol!=="https:"&&!(t.protocol==="http:"&&r))throw new Error(`Refusing to send a token to a non-HTTPS API URL: ${t.origin}`);if(t.username||t.password)throw new Error("GITHUB_API_URL must not contain credentials.");return`${t.origin}${t.pathname.replace(/\/+$/,"")}`}var Or=class{#e;#t;constructor(t,r=process.env.GITHUB_API_URL||Ji){if(/[\r\n]/.test(t))throw new Error("The GitHub token contains a line break.");this.#e=t,this.#t=Yi(r)}async request(t,r,n={}){let o=r.map(u=>encodeURIComponent(String(u))).join("/"),s=new URL(`${this.#t}/${o}`);for(let[u,c]of Object.entries(n.query??{}))c!==void 0&&s.searchParams.set(u,String(c));let a={accept:"application/vnd.github+json",authorization:`Bearer ${this.#e}`,"user-agent":"tf-diff-viz","x-github-api-version":Gi},i={method:t,headers:a,redirect:"error",signal:AbortSignal.timeout(3e4)};n.body!==void 0&&(a["content-type"]="application/json",i.body=JSON.stringify(n.body));let l;try{l=await fetch(s,i)}catch(u){let c=u instanceof Error?u.message:String(u);throw new ct(`${t} /${o} failed: ${c}`,0)}let d=await l.text();if(!l.ok){let u=l.statusText;try{let c=JSON.parse(d);typeof c.message=="string"&&(u=c.message)}catch{}throw new ct(`${t} /${o} returned ${l.status}: ${u}`,l.status)}if(d!=="")try{return JSON.parse(d)}catch{throw new ct(`${t} /${o} returned a body that is not JSON.`,l.status)}}async*paginate(t,r={},n=100){for(let o=1;o<=100;o++){let s=await this.request("GET",t,{query:{...r,per_page:n,page:o}});if(!Array.isArray(s)||(yield s,s.length<n))return}}};function mo(e){return new Or(e)}import{mkdir as zp,writeFile as Bi}from"node:fs/promises";import{basename as Fp,join as dt,resolve as zi}from"node:path";import{constants as _o}from"node:fs";import{open as bl}from"node:fs/promises";var zt=["create","update","replace","delete","forget","read"],Er=["touched","untouched","unplanned","deleted-create","deleted-unplanned","planned-other","incomplete","cut","other"];var ut=["create","update","replace","delete","forget"];function pt(){return{create:0,update:0,replace:0,delete:0,forget:0,read:0,"no-op":0}}function bo(e,t){let r=pt();for(let n of Object.keys(r))r[n]=e[n]+t[n];return r}function ue(e){return e.create+e.update+e.replace+e.delete+e.forget}function re(e){return e.delete+e.replace}function z(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}function $e(e,t){if(e===t)return!0;if(e===null||t===null||e===void 0||t===void 0||typeof e!=typeof t)return!1;if(Array.isArray(e)||Array.isArray(t))return!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length?!1:e.every((r,n)=>$e(r,t[n]));if(typeof e=="object"){let r=e,n=t,o=Object.keys(r),s=Object.keys(n);return o.length!==s.length?!1:o.every(a=>Object.hasOwn(n,a)&&$e(r[a],n[a]))}return!1}var Xi=/^[A-Za-z_][A-Za-z0-9_]*$/;function Z(e){let t="";for(let r of e)typeof r=="number"?t+=`[${r}]`:Xi.test(r)?t+=t===""?r:`.${r}`:t+=`[${JSON.stringify(r)}]`;return t}function ft(e){return e.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80)||"workspace"}function se(e){if(typeof e!="string"||e.length>2048)return;let t;try{t=new URL(e.trim())}catch{return}if(!(t.protocol!=="https:"&&t.protocol!=="http:")&&!(t.username||t.password))return t.href.replace(/[()<>[\]\s"'`]/g,r=>encodeURIComponent(r).replace(/[()']/g,n=>`%${n.charCodeAt(0).toString(16).toUpperCase()}`))}function ae(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function Q(e,t){return e.length<=t?e:`${e.slice(0,Math.max(0,t-1))}\u2026`}var Ze=4*1024*1024,vo=1e5,Zi=2e3,Mr=32,Lr=1e5,Ft=1024,_r=256;function ze(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}var So=/^[\p{ID_Start}_][\p{ID_Continue}-]*$/u;function Qi(e){return e!==""&&e.length<=Ft&&e.split(".").every(t=>So.test(t))}function wo(e,t){return t.has(e)?"module":e.startsWith("test.")?"test":Qi(e)?"module":"odd"}function Fe(e){return e.split(".").map(t=>`module.${t}`).join(".")}var W=class extends Error{constructor(t){super(t),this.name="ModulesFileError"}},ht=e=>JSON.stringify(e.length>80?`${e.slice(0,80)}\u2026`:e);function Ao(e,t){let r;try{r=JSON.parse(e)}catch(a){throw new W(`${t} is not valid JSON: ${a.message}`)}let n=ze(r)?r.Modules:void 0;if(!Array.isArray(n))throw new W(`${t} has no \`Modules\` array. Expected the .terraform/modules/modules.json that \`terraform init\` writes.`);if(n.length>vo)throw new W(`${t} has ${n.length} entries; at most ${vo} are read.`);let o=new Map,s=!1;return n.forEach((a,i)=>{let l=`${t}: entry ${i+1}`;if(!ze(a))throw new W(`${l} is not an object.`);let d=a.Key;if(typeof d!="string")throw new W(`${l} has no string \`Key\`.`);if(d===""){if(s)throw new W(`${t} has two entries for the root module (\`Key\` "").`);s=!0;return}if(d.length>Ft)throw new W(`${l}: \`Key\` is longer than ${Ft} characters.`);if(o.has(d))throw new W(`${t} has two entries for key ${ht(d)}; terraform writes one per module.`);let u=a.Source;if(typeof u!="string")throw new W(`${l} (${ht(d)}) has no string \`Source\`.`);if(u.length>4096)throw new W(`${l} (${ht(d)}): \`Source\` is longer than ${4096} characters.`);let c=a.Version;if(c!==void 0&&typeof c!="string")throw new W(`${l} (${ht(d)}): \`Version\` is not a string.`);if(c!==void 0&&c.length>_r)throw new W(`${l} (${ht(d)}): \`Version\` is longer than ${_r} characters.`);o.set(d,c?{source:u,version:c}:{source:u})}),o}function el(e){let t={};for(let[r,n]of[["source","source"],["version_constraint","constraint"]]){let o=e[r];typeof o!="string"||o===""||(o.length>4096?t.long=!0:t[n]=o)}return t}function tl(e){let t=new Map,r=ze(e)?e.root_module:void 0;if(!ze(r))return{calls:t,present:!1,cut:!1,odd:0};let n=!1,o=0,s=[{module:r,key:"",depth:0}];for(;s.length>0;){let{module:a,key:i,depth:l}=s.pop(),d=ze(a)?a.module_calls:void 0;if(ze(d))for(let[u,c]of Object.entries(d)){if(!So.test(u)||!ze(c)){o+=1;continue}let p=i===""?u:`${i}.${u}`;if(l+1>Mr||t.size>=Lr||p.length>Ft){n=!0;continue}t.set(p,el(c)),s.push({module:c.module,key:p,depth:l+1})}}return{calls:t,present:!0,cut:n,odd:o}}var rl=/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/,yo=/^[0-9A-Za-z](?:[0-9A-Za-z_-]{0,62}[0-9A-Za-z])?$/,nl=/^[0-9a-z]{1,64}$/;function ol(e){let[t,r,n]=e.split(":");if(n!==void 0||t===void 0||t.length>253||r!==void 0&&!/^[0-9]{1,5}$/.test(r))return!1;let o=t.split(".");return o.length>=2&&o.every(s=>rl.test(s))}function Co(e){let t=e.indexOf("//"),r=t===-1?e:e.slice(0,t),n=t===-1?void 0:e.slice(t+2);if(n==="")return;let o=r.split("/"),s;if(o.length===4&&(s=o.shift(),!ol(s))||o.length!==3)return;let[a,i,l]=o;if(!(!yo.test(a)||!yo.test(i)||!nl.test(l)))return{...s!==void 0?{host:s}:{},namespace:a,name:i,system:l,...n!==void 0?{subdir:n}:{}}}function Ht(e){return e.startsWith("./")||e.startsWith("../")?"local":e.startsWith("git::")||e.startsWith("git@")||e.startsWith("github.com/")||e.startsWith("bitbucket.org/")?"git":Co(e)?"registry":"other"}function To(e){let t=e.indexOf("?");return t===-1?void 0:{head:e.slice(0,t),args:e.slice(t+1).split("&")}}function qt(e){let t=To(e),r=t?t.args.filter(o=>o.startsWith("ref=")):[];if(r.length!==1)return;let n=r[0].slice(4);return n===""?void 0:n}function sl(e,t){if(Ht(e)!=="git"||Ht(t)!=="git")return!1;let[r,n]=[qt(e),qt(t)];if(r===void 0||n===void 0||r===n)return!1;let o=s=>{let a=To(s);return`${a.head}?${a.args.map(i=>i.startsWith("ref=")?"ref=":i).join("&")}`};return o(e)===o(t)}var xo="registry.terraform.io";function Ro(e){let t=e?.version;if(e===void 0||t===void 0||!jr(t))return;let r=Co(e.source);if(!r||r.host!==xo||r.subdir!==void 0)return;let n=[r.namespace,r.name,r.system,t.startsWith("v")?t.slice(1):t].map(encodeURIComponent).join("/");return se(`https://${xo}/modules/${n}`)}var al=/^(?:0|[1-9][0-9]*)$/,il=/^(?:0|[1-9][0-9]*|[0-9]*[A-Za-z-][0-9A-Za-z-]*)$/,ll=/^[0-9A-Za-z-]+$/;function jr(e){if(e.length>_r)return;let t=e.startsWith("v")?e.slice(1):e,r,n=t.indexOf("+");if(n!==-1&&(r=t.slice(n+1),t=t.slice(0,n),!r.split(".").every(u=>ll.test(u))))return;let o,s=t.indexOf("-");if(s!==-1&&(o=t.slice(s+1),t=t.slice(0,s),!o.split(".").every(u=>il.test(u))))return;let a=t.split(".");if(a.length!==3||!a.every(u=>al.test(u)))return;let[i,l,d]=a;return{major:i,minor:l,patch:d,...o!==void 0?{pre:o}:{},...r!==void 0?{build:r}:{}}}function dl(e,t){return e.length-t.length||(e<t?-1:e>t?1:0)}function cl(e,t){if(e===void 0||t===void 0)return;let[r,n]=[jr(e),jr(t)];if(!(!r||!n))for(let o of["major","minor","patch"]){let s=dl(n[o],r[o]);if(s!==0)return s>0?o:`${o}-down`}}var ko=/[\p{ID_Start}_][\p{ID_Continue}-]*/uy,$o=/[0-9]+/y;function Nr(e){if(e==="")return[];let t=[],r=0;for(;;){if(!e.startsWith("module.",r))return;r+=7,ko.lastIndex=r;let n=ko.exec(e)?.[0];if(n===void 0)return;if(t.push(n),r+=n.length,e[r]==="["){if(r+=1,e[r]==='"'){for(r+=1;r<e.length&&e[r]!=='"';)r+=e[r]==="\\"?2:1;if(e[r]!=='"')return;r+=1}else{$o.lastIndex=r;let o=$o.exec(e)?.[0];if(o===void 0)return;r+=o.length}if(e[r]!=="]")return;r+=1}if(r===e.length)return t;if(e[r]!==".")return;r+=1}}function ul(){return{create:0,update:0,replace:0,delete:0,forget:0}}function Oo(e){return ut.reduce((t,r)=>t+e[r],0)}var gt=class{root={children:new Map};values=new Map;constructor(t,r){for(let n of t){let o=this.root;for(let s of n.split(".")){let a=o.children.get(s);a||o.children.set(s,a={children:new Map}),o=a}o.value=r(n),this.values.set(n,o.value)}}walk(t,r){let n=this.root;for(let o of t){if(n=n.children.get(o),!n)return;n.value!==void 0&&r(n.value)}}};function pl(e,t){let r=new gt(e,ul);for(let n of t){let o=n.action;if(!ut.includes(o)||n.module.length>=4096)continue;let s=Nr(n.module);s&&r.walk(s,a=>a[o]+=1)}return r.values}function Ir(e){if(e.call?.source)return{text:e.call.source,from:"configuration"};if(e.installed?.source)return{text:e.installed.source,from:"modules.json"};if(e.base?.source)return{text:e.base.source,from:"base"}}function fl(e){let{installed:t,base:r}=e;return t?r?t.source!==r.source?sl(r.source,t.source)&&t.version===r.version?"ref-changed":"source-changed":t.version===r.version?"same":"version-changed":"added":r&&!e.call?"removed":void 0}function hl(e,t){for(let r=0;r<Math.min(e.length,t.length);r++)if(e[r]!==t[r])return e[r]<t[r]?-1:1;return e.length-t.length}var gl=e=>!e.installed&&!e.call;function ml(e,t,r,n={total:0,baseOnly:0}){let o=e.map(c=>({row:c,names:c.key.split(".")})).sort((c,p)=>hl(c.names,p.names)).map(({row:c})=>c),s=o.slice(0,Zi),a=pl(s.map(c=>c.key),r),i=s.map(c=>{let p=Ir(c),f=p?Ht(p.text):void 0,g=f==="git"?qt(p.text):void 0,h=t.base&&c.base&&Ht(c.base.source)==="git"?qt(c.base.source):void 0,b=t.base?fl(c):void 0,x=b==="version-changed"?cl(c.base.version,c.installed.version):void 0;return{key:c.key,...c.installed?{installed:{...c.installed}}:{},...c.call?{call:{...c.call}}:{},...t.base&&c.base?{base:{...c.base}}:{},...f?{form:f}:{},...g!==void 0?{ref:g}:{},...h!==void 0?{baseRef:h}:{},...b?{status:b}:{},...x?{bump:x}:{},changing:a.get(c.key)}}),l=Math.max(o.length,n.total),d=t.base?o.filter(gl).length:0,u=t.base?Math.min(Math.max(d,n.baseOnly),d+(l-o.length)):0;return{rows:i,total:l,...u>0?{baseOnly:u}:{},base:t.base,configuration:t.configuration,...t.configCut?{configCut:!0}:{},...t.oddCalls>0?{oddCalls:t.oddCalls}:{},...t.testEntries>0?{testEntries:t.testEntries}:{},...t.oddEntries>0?{oddEntries:t.oddEntries}:{}}}function Eo(e,t,r){let n=tl(e),o={test:0,odd:0,module:0},s=new Map;for(let[d,u]of t.manifest){let c=wo(d,n.calls);o[c]+=1,c==="module"&&s.set(d,u)}let a=t.base&&new Map([...t.base].filter(([d])=>wo(d,n.calls)==="module")),i=new Set([...s.keys(),...n.calls.keys(),...a?.keys()??[]]),l=[];for(let d of i){let u=s.get(d),c=n.calls.get(d),p=a?.get(d);l.push({key:d,...u?{installed:u}:{},...c?{call:c}:{},...p?{base:p}:{}})}return ml(l,{base:a!==void 0,configuration:n.present,configCut:n.cut,oddCalls:n.odd,testEntries:o.test,oddEntries:o.odd},r)}async function Pr(e,t){let r=await bl(e,_o.O_RDONLY|(_o.O_NONBLOCK??0)).catch(n=>{throw n.code==="ENOENT"?new W(`${t}: file not found: ${e}`):n.code==="EACCES"?new W(`${t}: cannot read ${e} (permission denied).`):new W(`${t}: cannot open ${e}: ${n.message}`)});try{let n=await r.stat();if(!n.isFile())throw new W(`${t}: ${e} is not a file.`);if(n.size>Ze)throw new W(`${t}: ${e} is ${n.size} bytes; a modules.json is read only up to ${Ze} bytes (4 MiB).`);let o=Buffer.alloc(Ze+1),s=0;for(;;){let{bytesRead:a}=await r.read(o,s,o.length-s,s);if(a===0)break;if(s+=a,s>Ze)throw new W(`${t}: ${e} is larger than ${Ze} bytes (4 MiB), the most a modules.json is read up to.`)}return Ao(o.toString("utf8",0,s),`${t} (${e})`)}catch(n){throw n instanceof W?n:new W(`${t}: cannot read ${e}: ${n.message}`)}finally{await r.close()}}var wl=12,yl=500;function Se(e,t){return e===!0?!0:e===!1||e===null||e===void 0?!1:Array.isArray(e)?typeof t=="number"?e[t]??!1:!1:z(e)&&Object.hasOwn(e,String(t))?e[String(t)]:!1}var xl=64;function ie(e,t=0){return e===!0?!0:e===!1||e===null||e===void 0?!1:t>=xl?!0:Array.isArray(e)?e.some(r=>ie(r,t+1)):z(e)?Object.values(e).some(r=>ie(r,t+1)):!1}function jo(e){return z(e)||Array.isArray(e)}function kl(e,t){let r=e===void 0,n=t===void 0;return r&&!n?"add":!r&&n?"remove":"update"}function $l(e,t){return t.some(r=>{if(r.length===0)return!1;let n=Math.min(r.length,e.length);for(let o=0;o<n;o++)if(String(r[o])!==String(e[o]))return!1;return!0})}function Wt(e,t,r,n,o,s={}){let a=s.replacePaths??[],i=s.maxDepth??wl,l=s.maxAttrs??yl,d=s.showSensitive===!0,u=[],c=!1,p=($,S,T,O,v,L,N)=>{if(u.length>=l){c=!0;return}let P=ie(L),B=ie(N),j=!O&&ie(v);u.push({path:Z($),segments:[...$],kind:O?S===void 0?"add":"update":kl(S,T),before:P&&!d?void 0:S,after:O||B&&!d?void 0:T,beforeSensitive:P,afterSensitive:B,unknown:O,...j?{partlyUnknown:!0}:{},forcesReplacement:$l($,a),...d&&(P||B)?{unmasked:!0}:{}})},f=($,S,T,O,v,L,N)=>{if(c)return;let P=O===!0,B=v===!0,j=L===!0;if(P){p($,S,T,!0,O,v,L);return}if(B||j){$e(S,T)||p($,S,T,!1,O,v,L);return}if(!jo(S)&&!jo(T)||N>=i){$e(S,T)||p($,S,T,!1,O,v,L);return}let X=Array.isArray(S),fe=Array.isArray(T),H=z(S),A=z(T),R=(X||S==null)&&(fe||T==null)&&(X||fe),E=(H||S==null)&&(A||T==null)&&(H||A);if(R){let M=X?S:[],I=fe?T:[],y=Math.max(M.length,I.length);for(let w=0;w<y;w++){if(c)return;f([...$,w],w<M.length?M[w]:void 0,w<I.length?I[w]:void 0,Se(O,w),Se(v,w),Se(L,w),N+1)}return}if(E){let M=H?S:{},I=A?T:{},y=new Set([...Object.keys(M),...Object.keys(I)]);if(z(O))for(let w of Object.keys(O))y.add(w);for(let w of[...y].sort()){if(c)return;f([...$,w],Object.hasOwn(M,w)?M[w]:void 0,Object.hasOwn(I,w)?I[w]:void 0,Se(O,w),Se(v,w),Se(L,w),N+1)}return}$e(S,T)||p($,S,T,!1,O,v,L)},g=z(e)?e:{},h=z(t)?t:{},b=new Set([...Object.keys(g),...Object.keys(h)]);if(z(r))for(let $ of Object.keys(r))b.add($);let x=0,m=[];for(let $ of[...b].sort()){let S=u.length;f([$],Object.hasOwn(g,$)?g[$]:void 0,Object.hasOwn(h,$)?h[$]:void 0,Se(r,$),Se(n,$),Se(o,$),1),u.length===S&&!c&&(x++,m.length<50&&m.push($))}return{attrs:u,unchangedCount:x,unchangedPaths:m,truncated:c}}function Ur(e){return e.length<4096}function Br(e){let t=new Map,r=new Set;for(let n of e)if(!(n.mode!=="managed"||!Ur(n.address))){if(n.deposed!==void 0){r.add(n.address);continue}t.set(n.address,t.has(n.address)?null:n)}return{byAddress:t,deposed:r}}function zr(e,t){return Ur(t)?e.byAddress.get(t):void 0}function Vt(e){return e.segments.length>0&&Z(e.segments)===e.path}var Lo=e=>JSON.stringify(e);function Fr(e,t){let r=t.get(e);if(r)return r;let n={root:{next:new Map},exact:new Map,unread:0,partial:e.attrsTruncated};for(let o of e.attrs){if(!Vt(o)){n.unread+=1,n.partial=!0;continue}let s=n.root;for(let i of o.segments){let l=String(i),d=s.next.get(l);d||(d={next:new Map},s.next.set(l,d)),s=d}s.end=o.path;let a=Lo(o.segments);n.exact.set(a,n.exact.has(a)?null:o)}return t.set(e,n),n}function No(e,t){let r=e.root,n;for(let o of t){r.end!==void 0&&(n=r.end);let s=r.next.get(String(o));if(!s)return n;r=s}return!0}function Mo(e){return e.action==="delete"?"deleted-unplanned":"unplanned"}function Sl(e,t,r,n){if(e.mode!=="managed"||e.deposed!==void 0||e.action!=="update"&&e.action!=="delete"||!Ur(e.address))return"other";let o=zr(t,e.address);if(o===null)return"other";if(o===void 0)return t.deposed.has(e.address)?"other":r(e)==="cut"?"cut":Mo(e);if(o.action==="no-op")return Mo(e);if(e.action==="delete")return o.action==="create"?"deleted-create":"planned-other";if(o.action!=="update"&&o.action!=="replace")return"planned-other";if(e.attrs.length===0)return"other";let s=Fr(o,n),a=s.partial||e.attrsTruncated;for(let i of e.attrs){if(!Vt(i)){a=!0;continue}if(No(s,i.segments)!==void 0)return"touched"}return a?"incomplete":"untouched"}var Al=64;function Dr(e,t,r=0){if(r>=Al)return!1;if(e===null||t===null)return e===t;if(typeof e=="number"||typeof t=="number")return typeof e=="number"&&typeof t=="number"&&Number.isSafeInteger(e)&&e===t;if(typeof e!="object"||typeof t!="object")return e===t;if(Array.isArray(e)||Array.isArray(t)){if(!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length)return!1;for(let o=0;o<e.length;o++)if(!Dr(e[o],t[o],r+1))return!1;return!0}let n=Object.keys(e);if(n.length!==Object.keys(t).length)return!1;for(let o of n)if(!Object.hasOwn(t,o)||!Dr(e[o],t[o],r+1))return!1;return!0}function Cl(e,t){if(e.beforeSensitive||e.unknown||e.partlyUnknown===!0||t.afterSensitive||t.unknown||t.partlyUnknown===!0)return!1;let r=e.before,n=t.after;return r===void 0!=(e.kind==="add")||n===void 0!=(t.kind==="remove")?!1:r===void 0||n===void 0?r===n:Dr(r,n)}function Io(e,t,r){let n=Fr(t,r),o=[],s=[],a=new Map,i=[];for(let l of e.attrs){if(!Vt(l))continue;let d=No(n,l.segments);if(d===void 0)continue;if(d!==!0){let c=a.get(d);c||(c=[],a.set(d,c),s.push({path:d,attrs:c})),c.push(l);continue}o.push(l);let u=n.exact.get(Lo(l.segments));u&&Cl(l,u)&&i.push(l)}return{changed:o,held:s,restored:i}}function Po(e,t,r){return{driftCut:e.attrsTruncated,plannedCut:t.attrsTruncated,driftUnread:e.attrs.filter(n=>!Vt(n)).length,plannedUnread:Fr(t,r).unread}}function Do(e,t,r){let n=Br(t),o=new Map;return e.map(s=>Sl(s,n,r,o))}var Tl=/(secret|password|passwd|token|credential|private|auth|api[_-]?key|access[_-]?key|client[_-]?secret|session|signature|certificate)/i,Rl=200;function Ol(e,t){if(Tl.test(e))return{name:e,redacted:!0,computed:!1};if(z(t)){let r=t;if(Object.hasOwn(r,"constant_value")){let n=r.constant_value,o=typeof n=="string"?n:JSON.stringify(n);return o!==void 0&&o.length>Rl?{name:e,redacted:!1,computed:!0}:{name:e,redacted:!1,computed:!1,value:n??null}}if(Array.isArray(r.references)&&r.references.length>0)return{name:e,redacted:!1,computed:!0,references:r.references}}return{name:e,redacted:!1,computed:!0}}function Uo(e,t,r){if(e){for(let n of e.resources??[])!n.address||!n.provider_config_key||r.set(`${t}${n.address}`,n.provider_config_key);for(let[n,o]of Object.entries(e.module_calls??{}))Uo(o?.module,`${t}module.${n}.`,r)}}function El(e){return e.replace(/\[[^\]]*\]$/,"")}function _l(e,t){return t?`${e}.${t}`:e}function Bo(e,t){let r=z(e)?e:{},n=r.provider_config??{},o=t,s=new Map;for(let[l,d]of Object.entries(n)){let u=d.name??l.split(":").pop()?.split(".")[0]??l,c={key:l,name:u,label:_l(u,d.alias),fullName:d.full_name??"",module:d.module_address??"",settings:Object.entries(d.expressions??{}).map(([p,f])=>Ol(p,f)).sort((p,f)=>p.name.localeCompare(f.name)),resourceCount:0,changeCount:0,inferred:!1};d.alias&&(c.alias=d.alias),d.version_constraint&&(c.versionConstraint=d.version_constraint),s.set(l,c)}let a=new Map;Uo(r.root_module,"",a);let i=l=>{for(let[d,u]of s)if(u.name===l&&!u.alias&&u.module==="")return d;for(let[d,u]of s)if(u.name===l)return d};for(let l of o){let d=l.address;if(!d)continue;let u=(l.provider_name??"").split("/").pop()??"",c=a.get(El(d)),p=c&&s.has(c)?c:void 0;p??=i(u),p===void 0&&(p=u||"(unknown)",s.has(p)||s.set(p,{key:p,name:u||"(unknown)",label:u||"(unknown)",fullName:l.provider_name??"",module:"",settings:[],resourceCount:0,changeCount:0,inferred:!0}));let f=s.get(p);!f.fullName&&l.provider_name&&(f.fullName=l.provider_name),f.resourceCount+=1;let g=l.change?.actions??[];g.length===0||g.length===1&&g[0]==="no-op"||(f.changeCount+=1)}return[...s.values()].sort((l,d)=>d.changeCount-l.changeCount||l.module.localeCompare(d.module)||l.label.localeCompare(d.label))}import{createHash as jl}from"node:crypto";var Jt=5,mt=2,Hr=1e6,Ho=50,Ml=500,Ll=100,Nl=64,Il=256;function qo(e,t){let r=(e??"").trim();if(r==="")return Jt;let n=/^\d{1,16}$/.test(r)?Number(r):NaN;if(n===0||n>=mt&&n<=Hr)return n;throw new Error(`${t} must be 0 (off) or a whole number from ${mt} to ${Hr}, got "${e??""}".`)}function Wo(e){return e===0?0:typeof e=="number"&&Number.isSafeInteger(e)&&e>=mt&&e<=Hr?e:Jt}function Kt(e,t=0){if(t>=Nl)return;if(e===null||typeof e!="object")return JSON.stringify(e);let r=[];if(Array.isArray(e)){for(let n of e){let o=Kt(n??null,t+1);if(o===void 0)return;r.push(o)}return`[${r.join(",")}]`}for(let n of Object.keys(e).sort()){let o=e[n];if(o===void 0)continue;let s=Kt(o,t+1);if(s===void 0)return;r.push(`${JSON.stringify(n)}:${s}`)}return`{${r.join(",")}}`}var zo="-";function qr(e){let t=e.before===void 0?zo:Kt(e.before),r=e.after===void 0?zo:Kt(e.after);if(t===void 0||r===void 0)return;let n=`${JSON.stringify(e.path)}${e.kind}
${t}
${r}`;return n.length<=Il?`=${n}`:`#${jl("sha256").update(n,"utf8").digest("base64")}`}function Vo(e){return e.action==="update"||e.action==="replace"}function Ko(e){return!e.beforeSensitive&&!e.afterSensitive&&!e.unknown&&e.partlyUnknown!==!0&&!e.forcesReplacement}function Wr(e,t){return e<t?-1:e>t?1:0}function Fo(e,t){for(let r=0;r<e.length;r++){let n=e[r];if(Vo(n))for(let o of n.attrs)Ko(o)&&t(r,o)}}function Jo(e,t){if(!(t>=mt))return[];let r=new Map;Fo(e,(s,a)=>{let i=r.get(a.path);i?i.last!==s&&(i.count+=1,i.last=s):r.set(a.path,{count:1,last:s})});let n=new Map;Fo(e,(s,a)=>{if((r.get(a.path)?.count??0)<t)return;let i=qr(a);if(i===void 0)return;let l=n.get(i);l?l.members[l.members.length-1]!==s&&l.members.push(s):n.set(i,{attr:a,members:[s]})});let o=[];for(let s of n.values())s.members.length>=t&&o.push(s);return o.sort((s,a)=>a.members.length-s.members.length||Wr(s.attr.path,a.attr.path)||Wr(s.attr.kind,a.attr.kind)||s.members[0]-a.members[0]),o.slice(0,Ho).map(s=>Pl(s,e))}function Pl(e,t){let r=new Set;for(let n of e.members)r.add(t[n].module);return{path:e.attr.path,kind:e.attr.kind,before:e.attr.before,after:e.attr.after,addresses:e.members.slice(0,Ml).map(n=>t[n].address),modules:[...r].sort(Wr).slice(0,Ll),resourceCount:e.members.length,moduleCount:r.size}}function Go(e,t){let r=new Map,n=new Set,o=t.slice(0,Ho);o.forEach((d,u)=>{let c=qr(d);c===void 0||r.has(c)||(r.set(c,u),n.add(d.path))});let s=o.map(()=>[]),a=[];for(let d=0;d<e.length;d++){let u=e[d],c;Vo(u)&&u.attrs.forEach((p,f)=>{if(!n.has(p.path)||!Ko(p))return;let g=qr(p),h=g===void 0?void 0:r.get(g);if(h===void 0)return;c??=new Array(u.attrs.length).fill(-1),c[f]=h;let b=s[h];b[b.length-1]!==d&&b.push(d)}),a.push(c)}let i=new Map,l=[];return o.forEach((d,u)=>{let c=s[u];c.length<mt||(i.set(u,l.length),l.push({change:d,members:c}))}),{patterns:l,rows:a.map(d=>{if(!d)return;let u=d.map(c=>i.get(c)??-1);return u.some(c=>c>=0)?u:void 0})}}var Kr=64;function Yt(e){if(e.length<=256)return e;let t=255,r=e.charCodeAt(t-1);return r>=55296&&r<=56319&&t--,`${e.slice(0,t)}\u2026`}function et(e){let t=[[e,0]];for(;t.length>0;){let[r,n]=t.pop();if(r===null||typeof r!="object")continue;if(n>=64)return!0;let o=Array.isArray(r)?r:Object.values(r);for(let s of o)s!==null&&typeof s=="object"&&t.push([s,n+1])}return!1}var Xo=1e4,Dl=/^[\x20\x21\x23-\x5b\x5d-\x7e]*$/;function Zo(e){if(Dl.test(e))return e.length+2;let t=2;for(let r=0;r<e.length;r++){let n=e.charCodeAt(r);if(n===34||n===92)t+=2;else if(n<32)t+=n===8||n===9||n===10||n===12||n===13?2:6;else if(n<128)t+=1;else if(n<2048)t+=2;else if(n>=55296&&n<=56319){let o=r+1<e.length?e.charCodeAt(r+1):0;o>=56320&&o<=57343?(t+=4,r++):t+=6}else n>=56320&&n<=57343?t+=6:t+=3}return t}function tt(e){let t=0,r=[e];for(;r.length>0;){let n=r.pop();if(n===null)t+=4;else if(typeof n=="string")t+=Zo(n);else if(typeof n=="number")t+=String(n).length;else if(typeof n=="boolean")t+=n?4:5;else if(Array.isArray(n)){t+=2+Math.max(0,n.length-1);for(let o=n.length-1;o>=0;o--)r.push(n[o])}else{let o=Object.keys(n);t+=2+Math.max(0,o.length-1)+o.length;for(let s of o)t+=Zo(s),r.push(n[s])}}return t}function be(e){return e===null?"null":Array.isArray(e)?"array":typeof e=="object"?"object":typeof e=="boolean"?"bool":typeof e=="number"?"number":"string"}function Jr(e){if(Array.isArray(e))return e.length;if(e!==null&&typeof e=="object")return Object.keys(e).length}function bt(e){let t=String(e);return e<1e3&&e>-1e3?t:t.replace(/\B(?=(\d{3})+(?!\d))/g,",")}function D(e,t){return`${bt(e)} ${t}${e===1?"":"s"}`}var Vr={object:"JSON object",array:"JSON array",string:"JSON string",number:"JSON number",bool:"JSON boolean",null:"JSON null"};function vt(e,t){return e==="object"&&t!==void 0?`${Vr.object} \xB7 ${D(t,"key")}`:e==="array"&&t!==void 0?`${Vr.array} \xB7 ${D(t,"item")}`:Vr[e]}function wt(e){return vt(be(e),Jr(e))}var Ul=/^[A-Za-z_][A-Za-z0-9_-]*$/,Bl=new Set(["string","number","bool","dynamic"]),Gt=class extends Error{},He=class extends Error{};function yt(e,t=512){let r=[],n=0,o=a=>{if(r.push(a),n+=a.length,n>t)throw new Gt},s=(a,i)=>{if(i>Kr)throw new He;if(typeof a=="string"){if(!Bl.has(a))throw new He;o(a);return}if(!Array.isArray(a)||typeof a[0]!="string")throw new He;let[l,d]=a;if((l==="list"||l==="set"||l==="map")&&a.length===2){o(`${l}(`),s(d,i+1),o(")");return}if(l==="tuple"&&a.length===2&&Array.isArray(d)){o("tuple(["),d.forEach((u,c)=>{c>0&&o(", "),s(u,i+1)}),o("])");return}if(l==="object"&&(a.length===2||a.length===3)&&d!==null&&typeof d=="object"&&!Array.isArray(d)){let u=Object.keys(d);if(u.length===0){o("object({})");return}o("object({ "),u.forEach((c,p)=>{p>0&&o(", "),o(`${Ul.test(c)?c:JSON.stringify(c)} = `),s(d[c],i+1)}),o(" })");return}throw new He};try{s(e,1)}catch(a){if(a instanceof Gt)return Q(r.join(""),t);if(a instanceof He)return;throw a}return r.join("")}function Qo(e){let t="",r=0;for(;r<e.length;){let n=e.startsWith("object(",r)?"object":e.startsWith("tuple(",r)?"tuple":"";if(n===""){t+=e[r],r++;continue}t+=n;let o=0,s=r+n.length;for(;s<e.length;s++){let a=e[s];if(a==='"')for(s++;s<e.length&&e[s]!=='"';s++)e[s]==="\\"&&s++;else if(a==="("||a==="{"||a==="[")o++;else if((a===")"||a==="}"||a==="]")&&(o--,o===0))break}if(s>=e.length)return`${t}\u2026`;r=s+1}return t}function es(e){let t=0,r=(o,s)=>{if(o===!0)return!0;if(s>Kr||o===null||typeof o!="object")return!1;let a=Array.isArray(o)?o:Object.values(o);for(let i of a)if(++t>Xo*2||r(i,s+1))return!0;return!1},n=(o,s)=>{if(o===!0)return!0;if(o===null||typeof o!="object")return;if(s>=Kr||t>=Xo)return r(o,s)?!0:void 0;if(t++,Array.isArray(o)){let l=[],d=-1;for(let u=0;u<o.length;u++){let c=n(o[u],s+1);l.push(c??!1),c!==void 0&&(d=u)}return d===-1?void 0:l.slice(0,d+1)}let a=Object.create(null),i=!1;for(let l of Object.keys(o)){let d=n(o[l],s+1);d!==void 0&&(a[l]=d,i=!0)}return i?{...a}:void 0};return n(e,0)}var xt=class extends Error{};function Gr(e){let t=e??[];if(t.length===0||t.length===1&&t[0]==="no-op")return{action:"no-op",createBeforeDestroy:!1};if(t.length===1){let o=t[0];if(o==="create"||o==="read"||o==="update"||o==="delete"||o==="forget")return{action:o,createBeforeDestroy:!1}}let r=t.includes("create"),n=t.includes("delete");return r&&n?{action:"replace",createBeforeDestroy:t[0]==="create"}:n?{action:"delete",createBeforeDestroy:!1}:r?{action:"create",createBeforeDestroy:!1}:t.includes("forget")?{action:"forget",createBeforeDestroy:!1}:{action:"update",createBeforeDestroy:!1}}function Hl(e){if(!e)return"";let t=e.split("/");return t[t.length-1]??""}function ts(e,t,r){let n=e.change??{},{action:o,createBeforeDestroy:s}=Gr(n.actions),{attrs:a,unchangedCount:i,unchangedPaths:l,truncated:d}=Wt(n.before,n.after,n.after_unknown,n.before_sensitive,n.after_sensitive,{replacePaths:n.replace_paths??[],maxAttrs:t,...r?{showSensitive:r}:{}}),u=e.module_address??"",c={address:e.address??"(unknown)",module:u,type:e.type??"",name:e.name??"",mode:e.mode==="data"?"data":"managed",provider:Hl(e.provider_name),action:o,createBeforeDestroy:s,attrs:a,unchangedCount:i,unchangedPaths:l,attrsTruncated:d,forcesReplacementPaths:a.filter(p=>p.forcesReplacement).map(p=>p.path)};return e.index!==void 0&&(c.index=e.index),e.action_reason&&(c.actionReason=e.action_reason),e.previous_address&&e.previous_address!==e.address&&(c.previousAddress=e.previous_address),n.importing?.id&&(c.importId=n.importing.id),e.deposed&&(c.deposed=e.deposed),c}function rs(e,t){if(!z(e)||!Object.hasOwn(e,t))return;let r=e[t];return z(r)?r:void 0}function ql(e,t,r,n){let{action:o}=Gr(t.actions),s=ie(t.before_sensitive)||ie(t.after_sensitive)||r.planned?.sensitive===!0||r.prior?.sensitive===!0,a=s&&!n,i=t.after_unknown===!0,l={name:Yt(e),action:o,before:a?void 0:t.before,after:a||i?void 0:t.after,sensitive:s,unknown:i};if(a)return l;s&&(l.unmasked=!0);let d=yt(r.planned?.type,512),u=yt(r.prior?.type,512);if(d&&(l.type=d),u&&(l.priorType=u),(et(l.before)||et(l.after))&&(l.tooDeep=!0),!i){let c=es(t.after_unknown);c!==void 0&&(l.afterUnknown=c)}return l}function Wl(e,t,r,n){let o=ie(t.before_sensitive)||ie(t.after_sensitive)||r.planned?.sensitive===!0||r.prior?.sensitive===!0;if(o&&!n)return{name:Yt(e),sensitive:!0};let s={name:Yt(e),sensitive:o};o&&(s.unmasked=!0);let a=yt(r.planned?.type,512)??yt(r.prior?.type,512);if(a&&(s.type=a),t.after_unknown===!0||ie(t.after_unknown))return s;let i=t.after!==void 0?t.after:t.before;if(i===void 0)return s;s.kind=be(i);let l=Jr(i);return l!==void 0&&(s.count=l),s.size=tt(i),s}var ns={delete:0,replace:1,forget:2,update:3,create:4,read:5,"no-op":6};function os(e,t){let r=ns[e.action]-ns[t.action];return r!==0?r:e.address.localeCompare(t.address)}function Yr(e,t){if(!z(e))throw new xt("Plan JSON root is not an object.");let r=e;if(!Array.isArray(r.resource_changes))throw r.values!==void 0?new xt("This file looks like terraform state, not a plan. Run `terraform show -json <planfile>` against a saved plan (`terraform plan -out=tfplan`), not `terraform show -json` with no argument."):new xt("Plan JSON has no `resource_changes` array. Expected the output of `terraform show -json <planfile>`.");let n=t.maxAttrsPerResource??500,o=t.maxResources??2e3,s=t.includeDataSources??!1,a=Wo(t.repeatThreshold??Jt),i=t.showSensitive===!0,l=pt(),d=[],u=[];for(let m of r.resource_changes){let $=ts(m,n,i);l[$.action]+=1,$.action!=="no-op"&&($.mode==="data"||$.action==="read"?u.push($):d.push($))}d.sort(os),u.sort(os);let c=d.slice(0,o),p=u.slice(0,o),f=[];if((t.includeDrift??!0)&&Array.isArray(r.resource_drift)){for(let S of r.resource_drift){let T=ts(S,n,i);T.action!=="no-op"&&f.push(T)}let m=new Set(d.slice(c.length).map(S=>S.address)),$=Do(f,c,S=>m.has(S.address)?"cut":"unplanned");f.forEach((S,T)=>S.outcome=$[T])}let g=[],h=[];if(z(r.output_changes)){let m=z(r.planned_values)?r.planned_values.outputs:void 0,$=z(r.prior_state)&&z(r.prior_state.values)?r.prior_state.values.outputs:void 0;for(let[S,T]of Object.entries(r.output_changes)){let O=z(T)?T:{},v={planned:rs(m,S),prior:rs($,S)};if(Gr(O.actions).action==="no-op"){h.push(Wl(S,O,v,i));continue}g.push(ql(S,O,v,i))}g.sort((S,T)=>S.name.localeCompare(T.name)),h.sort((S,T)=>S.name.localeCompare(T.name))}let b=(t.now??(()=>new Date))(),x={schema:2,label:t.label,slug:t.slug??ft(t.label),terraformVersion:r.terraform_version??"unknown",formatVersion:r.format_version??"unknown",generatedAt:b.toISOString(),errored:r.errored===!0,counts:l,resources:c,dataReads:p,repeated:Jo(c,a),repeatThreshold:a,drift:f,outputs:g,providers:Bo(r.configuration,r.resource_changes),meta:t.meta??{}};return h.length>0&&(x.unchangedOutputs={total:h.length,outputs:h.slice(0,2e3)}),s&&(x.dataReadsInMarkdown=!0),t.directory&&(x.directory=t.directory),t.workspace&&(x.workspace=t.workspace),i&&(x.unmasked=!0),r.timestamp&&(x.planTimestamp=r.timestamp),d.length>c.length&&(x.resourcesTruncated={shown:c.length,total:d.length}),t.modules&&(x.modules=Eo(r.configuration,t.modules,c)),x}var ss=["none","error","destroy","changes"];function as(e){let t=(e??"").trim().toLowerCase();if(t==="")return"error";if(ss.includes(t))return t;throw new Error(`Invalid fail-on value "${e}". Expected one of: ${ss.join(", ")}.`)}function is(e,t,r){if(r==="none")return{conclusion:"success",reason:"fail-on is set to none, so this check never fails."};if(t)return{conclusion:"failure",reason:"Terraform reported an error while planning."};let n=re(e),o=ue(e);return r==="destroy"&&n>0?{conclusion:"failure",reason:`${n} resource(s) would be destroyed or replaced and fail-on is set to destroy.`}:r==="changes"&&o>0?{conclusion:"failure",reason:`${o} resource(s) would change and fail-on is set to changes.`}:{conclusion:"success",reason:"No condition matched the configured fail-on policy."}}import{createHash as yu}from"node:crypto";import{createHash as ls}from"node:crypto";var Zr="tf-diff-viz:review:",Vl=/^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/,Kl=/^[0-9a-f]{7,64}$/i,Jl=/^[A-Za-z0-9._-]{1,100}$/,ds=16;function Xr(e){return ls("sha256").update(e,"utf8").digest("hex").slice(0,ds)}function cs(e){return Xr(JSON.stringify(e))}function us(e){let t=ls("sha256");for(let r of e)t.update(JSON.stringify(r)??"null","utf8");return t.digest("hex").slice(0,ds)}var Zt=class{constructor(t){this.from=t}from;marks=new Map;storageKey;mark(t,r){let n=this.from?this.from.marks.get(t):r();if(n===void 0)throw new Error("A card of the unmasked report is not in the masked one.");return this.marks.set(t,n),n}key(t){let r=this.from?this.from.storageKey:t();if(r===void 0)throw new Error("A workspace of the unmasked report has no review key in the masked one.");return this.storageKey=r,r}};function ps(e,t,r){let n=typeof e.repo=="string"&&Vl.test(e.repo)&&typeof e.sha=="string"&&Kl.test(e.sha),o=n?e.repo:"~",s=n?e.sha.toLowerCase():`~${Xr(r())}`,a=Jl.test(t)?t:`~${Xr(t)}`;return`${Zr}${o}:${s}:${a}`}var kt=["terraform","github","aws"],rt="github",gs={terraform:"Terraform",github:"GitHub",aws:"AWS"};function ms(e){let t=(e??"").trim().toLowerCase();if(t==="")return rt;if(kt.includes(t))return t;throw new Error(`Invalid theme "${e}". Expected one of: ${kt.join(", ")}.`)}var bs='ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',vs='-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif',ws={"font-ui":vs,"font-mono":bs,bg:"#ffffff","bg-sunken":"#fafafa",surface:"#ffffff","surface-alt":"#f1f2f3",border:"#dedfe3","border-strong":"#b1b2b7",text:"#0c0c0e","text-muted":"#3b3d45","text-faint":"#656a76",accent:"#1060ff","accent-contrast":"#ffffff",focus:"#1060ff",link:"#1060ff",create:"#00781e",update:"#9e4b00",delete:"#c00005",replace:"#911ced",read:"#0c56e9",forget:"#656a76","create-bg":"#f2fbf6",ok:"#00781e","ok-bg":"#f2fbf6","update-bg":"#fff9e8","delete-bg":"#fff5f5","replace-bg":"#f9f2ff","read-bg":"#f2f8ff","forget-bg":"#f1f2f3","rep-bg":"#fafafa","rep-border":"#b1b2b7","topbar-bg":"#0c0c0e","topbar-text":"#efeff1","topbar-muted":"#b2b6bd","topbar-border":"#3b3d45","topbar-link":"#8ac5ff",mark:"#a067da",shadow:"0 1px 1px rgba(101, 106, 118, 0.05), 0 2px 2px rgba(101, 106, 118, 0.05)",radius:"6px","radius-sm":"5px","radius-btn":"5px"},Gl={...ws,bg:"#15181e","bg-sunken":"#0d0e12",surface:"#15181e","surface-alt":"#1e2128",border:"#373a42","border-strong":"#656a76",text:"#efeff1","text-muted":"#c2c5cb","text-faint":"#8c909c",accent:"#2b89ff","accent-contrast":"#0d0e12",focus:"#2b89ff",link:"#6aa9ff",create:"#4cc45a",update:"#f0a030",delete:"#ff6b70",replace:"#c18bff",read:"#6aa9ff",forget:"#8c909c","create-bg":"rgba(76, 196, 90, 0.12)",ok:"#4cc45a","ok-bg":"rgba(76, 196, 90, 0.06)","update-bg":"rgba(240, 160, 48, 0.12)","delete-bg":"rgba(255, 107, 112, 0.12)","replace-bg":"rgba(193, 139, 255, 0.12)","read-bg":"rgba(106, 169, 255, 0.12)","forget-bg":"rgba(140, 144, 156, 0.16)","rep-bg":"#0d0e12","rep-border":"#656a76","topbar-bg":"#000000","topbar-border":"#373a42","topbar-link":"#6aa9ff",shadow:"0 1px 2px rgba(0, 0, 0, 0.5)"},ys={"font-ui":vs,"font-mono":bs,bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f6f8fa",border:"#d1d9e0","border-strong":"#818b98",text:"#1f2328","text-muted":"#59636e","text-faint":"#6e7781",accent:"#0969da","accent-contrast":"#ffffff",focus:"#0969da",link:"#0969da",create:"#1a7f37",update:"#9a6700",delete:"#d1242f",replace:"#8250df",read:"#0969da",forget:"#59636e","create-bg":"#dafbe1",ok:"#1a7f37","ok-bg":"#dafbe1","update-bg":"#fff8c5","delete-bg":"#ffebe9","replace-bg":"#fbefff","read-bg":"#ddf4ff","forget-bg":"#f6f8fa","rep-bg":"#f6f8fa","rep-border":"#afb8c1","topbar-bg":"#f6f8fa","topbar-text":"#1f2328","topbar-muted":"#59636e","topbar-border":"#d1d9e0","topbar-link":"#0969da",mark:"#1f2328",shadow:"0 1px 0 rgba(31, 35, 40, 0.04)",radius:"6px","radius-sm":"6px","radius-btn":"6px"},Yl={...ys,bg:"#0d1117","bg-sunken":"#0d1117",surface:"#0d1117","surface-alt":"#151b23",border:"#3d444d","border-strong":"#656c76",text:"#f0f6fc","text-muted":"#9198a1","text-faint":"#7d8590",accent:"#4493f8",focus:"#1f6feb",link:"#4493f8",create:"#3fb950",update:"#d29922",delete:"#f85149",replace:"#ab7df8",read:"#4493f8",forget:"#9198a1","create-bg":"rgba(46, 160, 67, 0.15)",ok:"#3fb950","ok-bg":"rgba(46, 160, 67, 0.15)","update-bg":"rgba(187, 128, 9, 0.15)","delete-bg":"rgba(248, 81, 73, 0.15)","replace-bg":"rgba(171, 125, 248, 0.15)","read-bg":"rgba(56, 139, 253, 0.15)","forget-bg":"rgba(101, 108, 118, 0.2)","rep-bg":"#010409","rep-border":"#3d444d","topbar-bg":"#010409","topbar-text":"#f0f6fc","topbar-muted":"#9198a1","topbar-border":"#3d444d","topbar-link":"#4493f8",mark:"#f0f6fc",shadow:"0 0 0 transparent"},xs={"font-ui":'"Amazon Ember", "Open Sans", "Helvetica Neue", Roboto, Arial, sans-serif',"font-mono":'Monaco, Menlo, Consolas, "Courier Prime", Courier, "Courier New", monospace',bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f9f9fa",border:"#c6c6cd","border-strong":"#8c8c94",text:"#0f141a","text-muted":"#424650","text-faint":"#656871",accent:"#006ce0","accent-contrast":"#ffffff",focus:"#006ce0",link:"#006ce0",create:"#00802f",update:"#855900",delete:"#db0000",replace:"#7300e5",read:"#006ce0",forget:"#656871","create-bg":"#effff1",ok:"#00802f","ok-bg":"#effff1","update-bg":"#fffef0","delete-bg":"#fff5f5","replace-bg":"#f7f0ff","read-bg":"#f0fbff","forget-bg":"#f3f3f7","rep-bg":"#f6f6f9","rep-border":"#b4b4bb","topbar-bg":"#161d26","topbar-text":"#dedee3","topbar-muted":"#a4a4ad","topbar-border":"#424650","topbar-link":"#75cfff",mark:"#ff9900",shadow:"0 0 0 transparent",radius:"16px","radius-sm":"8px","radius-btn":"20px"},Xl={...xs,bg:"#161d26","bg-sunken":"#161d26",surface:"#161d26","surface-alt":"#1b232d",border:"#424650","border-strong":"#656871",text:"#dedee3","text-muted":"#c6c6cd","text-faint":"#8c8c94",accent:"#42b4ff","accent-contrast":"#0f141a",focus:"#42b4ff",link:"#42b4ff",create:"#2bb534",update:"#fbd332",delete:"#ff7a7a",replace:"#bf80ff",read:"#42b4ff",forget:"#a4a4ad","create-bg":"rgba(43, 181, 52, 0.12)",ok:"#2bb534","ok-bg":"rgba(43, 181, 52, 0.06)","update-bg":"rgba(251, 211, 50, 0.1)","delete-bg":"rgba(255, 122, 122, 0.12)","replace-bg":"rgba(191, 128, 255, 0.12)","read-bg":"rgba(66, 180, 255, 0.12)","forget-bg":"rgba(164, 164, 173, 0.12)","rep-bg":"#0f141a","rep-border":"#656871","topbar-bg":"#0f141a"},fs={terraform:{light:ws,dark:Gl},github:{light:ys,dark:Yl},aws:{light:xs,dark:Xl}},Zl=String.raw`
[data-skin="terraform"] .tab .n { opacity: 1; background: var(--forget-bg); border-radius: 5px; padding: 1px 6px; }
[data-skin="terraform"] .tag { font-family: var(--font-ui); font-size: 12px; font-weight: 500; letter-spacing: 0; text-transform: capitalize; border-radius: 5px; }
[data-skin="terraform"] .pill, [data-skin="terraform"] .stat { border-radius: 5px; }
[data-skin="terraform"] .icon-btn { font-weight: 500; }
[data-skin="terraform"] .banner { border-left-width: 1px; border-radius: 6px; border-color: rgba(187, 90, 0, 0.35); }
[data-skin="terraform"] .banner.danger { border-color: rgba(229, 34, 40, 0.35); }
[data-skin="terraform"] .module > h3 { border-bottom-style: solid; }
[data-skin="terraform"] .badge { border-color: transparent; background: var(--forget-bg); border-radius: 5px; }
[data-skin="terraform"] .seg { border-radius: 5px; }
[data-skin="terraform"] .seg button[aria-pressed="true"] { background: var(--accent); color: var(--accent-contrast); font-weight: 500; }
`,Ql=String.raw`
[data-skin="github"] .ws-head h1 { font-weight: 600; letter-spacing: 0; }
[data-skin="github"] .tab { font-size: 14px; font-weight: 400; color: var(--text); border-radius: 0; }
[data-skin="github"] .tab:hover { background: none; border-bottom-color: var(--border); }
[data-skin="github"] .tab[aria-selected="true"] { color: var(--text); font-weight: 600; background: none; border-bottom-color: #fd8c73; }
[data-skin="github"][data-theme="dark"] .tab[aria-selected="true"] { border-bottom-color: #f78166; }
[data-skin="github"] .tab .n { opacity: 1; display: inline-block; min-width: 20px; padding: 0 6px; font-size: 12px; font-weight: 500; line-height: 18px; text-align: center; color: var(--text); background: rgba(129, 139, 152, 0.12); border-radius: 2em; }
[data-skin="github"] .tag { font-family: var(--font-ui); font-size: 12px; font-weight: 500; letter-spacing: 0; text-transform: capitalize; line-height: 18px; padding: 0 7px; border: 1px solid currentColor; border-radius: 2em; background: transparent; }
[data-skin="github"] .flag { border-radius: 2em; font-weight: 500; }
[data-skin="github"] .res, [data-skin="github"] .prov { border-left: 1px solid var(--border); }
/* Reviewed rows keep this grey header rather than the green tint, which
   would take the faint text below 4.5:1; the green edge and box remain. */
[data-skin="github"] .res > summary { background: var(--surface-alt); }
[data-skin="github"] .res > summary:hover { background: var(--surface-alt); }
[data-skin="github"] .res .addr { font-weight: 600; }
[data-skin="github"] .dl { grid-template-columns: 28px minmax(0, 1fr); gap: 0; padding: 0; border-radius: 0; font-size: 12px; line-height: 20px; }
[data-skin="github"] .dl + .dl { margin-top: 0; }
[data-skin="github"] .dl-g { padding: 1px 0; }
[data-skin="github"] .dl-body { padding: 1px 10px; }
[data-skin="github"] .dl-add .dl-g { background: #aceebb; }
[data-skin="github"] .dl-remove .dl-g { background: #ffcecb; }
[data-skin="github"] .dl-update .dl-g { background: #fae17d; }
[data-skin="github"][data-theme="dark"] .dl-add .dl-g { background: rgba(46, 160, 67, 0.4); }
[data-skin="github"][data-theme="dark"] .dl-remove .dl-g { background: rgba(248, 81, 73, 0.4); }
[data-skin="github"][data-theme="dark"] .dl-update .dl-g { background: rgba(187, 128, 9, 0.4); }
[data-skin="github"] .stat { border-radius: 6px; background: var(--surface-alt); }
[data-skin="github"] .pill, [data-skin="github"] .icon-btn { border-radius: 6px; background: var(--surface-alt); color: var(--text); font-weight: 500; }
[data-skin="github"] .pill:hover, [data-skin="github"] .icon-btn:hover { border-color: var(--border-strong); }
[data-skin="github"] .pill[aria-pressed="true"] { background: var(--read-bg); border-color: var(--accent); color: var(--accent); font-weight: 600; }
[data-skin="github"] button.stat[aria-pressed="true"] { background: var(--read-bg); color: var(--accent); }
/* Faint text on a row measures 4.27:1 in the light theme here; muted keeps 4.5:1. */
[data-skin="github"] .res .kind { color: var(--text-muted); }
[data-skin="github"] .banner { border-left-width: 1px; border-color: rgba(212, 167, 44, 0.4); }
[data-skin="github"] .banner.danger { border-color: rgba(255, 129, 130, 0.4); }
[data-skin="github"] .sidebar { background: var(--surface); }
[data-skin="github"] .sidebar h2 { font-size: 12px; text-transform: none; letter-spacing: 0; color: var(--text-muted); }
[data-skin="github"] .ws-link { position: relative; }
[data-skin="github"] .ws-link:hover { background: rgba(129, 139, 152, 0.1); }
[data-skin="github"] .ws-link.active { background: rgba(129, 139, 152, 0.1); border-color: transparent; box-shadow: none; }
[data-skin="github"] .ws-link.active::before { content: ""; position: absolute; left: -1px; top: 8px; bottom: 8px; width: 4px; border-radius: 6px; background: var(--accent); }
[data-skin="github"] .module > h3 { font-family: var(--font-ui); font-size: 14px; color: var(--text); border-bottom: 1px solid var(--border); }
[data-skin="github"] .grp > summary, [data-skin="github"] .grp > summary:hover { background: var(--surface-alt); }
[data-skin="github"] .rep-card > summary:hover { background: rgba(129, 139, 152, 0.12); }
/* On the card's grey ground faint text falls under 4.5:1 in the light theme, and an action
   colour on its tinted gutter does in both; GitHub draws a diff marker in the text colour. */
[data-skin="github"] .rep-card { --text-faint: var(--text-muted); }
[data-skin="github"] .rep-card .dl-g { color: var(--text); }
[data-skin="github"] .badge { border: none; background: rgba(129, 139, 152, 0.12); color: var(--text); font-weight: 500; border-radius: 2em; }
[data-skin="github"] .seg { border-radius: 6px; background: var(--surface-alt); }
[data-skin="github"] .seg button { color: var(--text); font-weight: 500; }
[data-skin="github"] .chip { border-radius: 6px; background: var(--surface); }
`,ed=String.raw`
[data-skin="aws"] .ws-head h1 { font-size: 24px; font-weight: 700; letter-spacing: 0; }
[data-skin="aws"] .tab { position: relative; font-size: 16px; font-weight: 700; border-bottom-width: 4px; border-radius: 0; }
[data-skin="aws"] .tab:hover { background: none; color: var(--accent); }
[data-skin="aws"] .tab[aria-selected="true"] { background: none; color: var(--accent); border-bottom-color: var(--accent); }
[data-skin="aws"] .tab + .tab::before { content: ""; position: absolute; left: 0; top: 25%; height: 50%; border-left: 1px solid var(--border); }
[data-skin="aws"] .tab .n { opacity: 1; font-size: 14px; font-weight: 400; color: var(--text-faint); }
[data-skin="aws"] .tag { font-family: var(--font-ui); font-size: 14px; font-weight: 400; letter-spacing: 0; text-transform: capitalize; padding: 0; border-radius: 0; background: transparent; }
[data-skin="aws"] .res, [data-skin="aws"] .prov { border-left: 1px solid var(--border); }
[data-skin="aws"] .res .addr { font-weight: 700; }
[data-skin="aws"] .stat { border-radius: 8px; }
[data-skin="aws"] .pill, [data-skin="aws"] .icon-btn { border: 2px solid var(--accent); background: var(--surface); color: var(--accent); font-weight: 700; border-radius: 20px; }
[data-skin="aws"] .pill { padding: 3px 14px; font-size: 13px; }
[data-skin="aws"] .pill:hover, [data-skin="aws"] .icon-btn:hover { background: var(--read-bg); }
[data-skin="aws"] .pill[aria-pressed="true"],
[data-skin="aws"] .icon-btn.rep-list[aria-pressed="true"] { background: var(--accent); color: var(--accent-contrast); }
[data-skin="aws"] .topbar .icon-btn { border: 1px solid var(--topbar-border); background: transparent; color: var(--topbar-text); border-radius: 8px; }
[data-skin="aws"] .topbar .icon-btn:hover { background: transparent; border-color: var(--topbar-muted); }
[data-skin="aws"] .search { border-color: var(--border-strong); }
[data-skin="aws"] .banner { border: 2px solid var(--update); border-radius: 12px; }
[data-skin="aws"] .banner.danger { border-color: var(--delete); }
[data-skin="aws"] .sidebar h2 { font-size: 18px; font-weight: 700; text-transform: none; letter-spacing: 0; color: var(--text); padding-bottom: 12px; margin-bottom: 8px; border-bottom: 1px solid var(--border); }
[data-skin="aws"] .ws-link, [data-skin="aws"] .ws-link.active { background: none; border-color: transparent; box-shadow: none; }
[data-skin="aws"] .ws-link:hover .name { color: var(--accent); }
[data-skin="aws"] .ws-link.active .name { color: var(--accent); font-weight: 700; }
[data-skin="aws"] .module > h3 { font-family: var(--font-ui); font-size: 18px; font-weight: 700; color: var(--text); border-bottom: none; }
[data-skin="aws"] .tree > .grp > summary .grp-name { font-family: var(--font-ui); font-size: 16px; font-weight: 700; }
[data-skin="aws"] .rep-title { font-size: 16px; font-weight: 700; }
[data-skin="aws"] .badge { border: none; background: none; padding: 0; color: var(--text-faint); font-size: 14px; font-weight: 400; }
[data-skin="aws"] .seg { border: 2px solid var(--border-strong); border-radius: 20px; }
/* 12px sides, not 14: with Hide reviewed beside Fold repeated changes the
   views still share one row at 1440px. */
[data-skin="aws"] .seg button { font-size: 13px; font-weight: 700; padding: 3px 12px; color: var(--text); }
[data-skin="aws"] .seg button[aria-pressed="true"] { background: var(--accent); color: var(--accent-contrast); }
[data-skin="aws"] .chip { border-radius: 8px; }
`;function ks(){return[Zl,Ql,ed].map(e=>e.trim()).join(`

`)}var td=String.raw`
[data-skin="terraform"] .unmasked { border-left-width: 1px; border-radius: 6px; }
[data-skin="terraform"] .sens { border-radius: 5px; font-weight: 500; }
[data-skin="github"] .unmasked { border-left-width: 1px; border-radius: 6px; }
[data-skin="aws"] .unmasked { border-width: 2px; border-radius: 12px; padding: 8px 14px; }
[data-skin="aws"] .sens { border-radius: 4px; font-weight: 700; }
`;function $s(){return td.trim()}function hs(e,t){let r=Object.entries(t).map(([n,o])=>`  --${n}: ${o};`).join(`
`);return`${e} {
${r}
}`}function Ss(){let e=[],t=[rt,...kt.filter(r=>r!==rt)];for(let r of t){let n=r===rt?`:root, [data-skin="${r}"]`:`[data-skin="${r}"]`;e.push(hs(n,fs[r].light)),e.push(hs(`[data-skin="${r}"][data-theme="dark"]`,fs[r].dark))}return e.join(`

`)}function rd(e){if(e.unmasked!==!0)return e;let{unmasked:t,...r}=e;return{...r,before:r.beforeSensitive?void 0:r.before,after:r.afterSensitive?void 0:r.after}}function Qr(e){return{...e,attrs:e.attrs.map(rd)}}function nd(e){if(e.unmasked!==!0)return e;let{name:t,action:r,sensitive:n,unknown:o}=e;return{name:t,action:r,before:void 0,after:void 0,sensitive:n,unknown:o}}function od(e){return e.unmasked===!0?{name:e.name,sensitive:!0}:e}function sd(e){if(e.unmasked!==!0)return e;let{unmasked:t,...r}=e,n={...r,resources:e.resources.map(Qr),drift:e.drift.map(Qr),outputs:e.outputs.map(nd)};return e.dataReads&&(n.dataReads=e.dataReads.map(Qr)),e.unchangedOutputs&&(n.unchangedOutputs={...e.unchangedOutputs,outputs:e.unchangedOutputs.outputs.map(od)}),n}function As(e){return{...e,workspaces:e.workspaces.map(sd)}}var Ae="(known after apply)",Ce="(sensitive value)",ne={create:"+",update:"~",delete:"-",replace:"\xB1",read:"<=",forget:"\u2298","no-op":" "},Le={create:"to add",update:"to change",delete:"to destroy",replace:"to replace",read:"to read",forget:"to forget","no-op":"unchanged"},Ne={create:"create",update:"update",delete:"destroy",replace:"replace",read:"read",forget:"forget","no-op":"no change"},Cs={replace_because_tainted:"the resource instance is tainted",replace_because_cannot_update:"the provider cannot update this resource in place",replace_by_request:"replacement was requested",replace_by_triggers:"replacement was triggered by replace_triggered_by",delete_because_no_resource_config:"no configuration exists for this resource instance",delete_because_no_module:"no module instance is declared for it any more",delete_because_wrong_repetition:"wrong repetition (count or for_each) for this instance",delete_because_count_index:"because of its count index",delete_because_each_key:"because of its for_each key",delete_because_no_move_target:"there is no move target for it",read_because_config_unknown:"its configuration is unknown",read_because_dependency_pending:"a dependency is pending",read_because_check_nested:"it is nested in a check block"};function en(e){return e&&Object.hasOwn(Cs,e)?Cs[e]:void 0}function Ts(e){if(e)return en(e)??e.replace(/_/g," ")}var ad=2e4;function id(e){return e.length<=ad&&e.includes(`
`)?e:void 0}function Y(e,t={}){let r=t.maxLength??400;if(e===void 0||e===null)return"null";let n;return typeof e=="string"?n=(t.expand?id(e):void 0)??JSON.stringify(e):n=t.pretty?JSON.stringify(e,null,2):JSON.stringify(e),Q(n,r)}function ld(e,t){return e.beforeSensitive?Ce:Y(e.before,t)}function dd(e,t){return e.unknown?Ae:e.afterSensitive?Ce:Y(e.after,t)}function Qt(e,t){let r=ld(e,t),n=dd(e,t);return e.kind==="add"?n:e.kind==="remove"?r:`${r} -> ${n}`}function ve(e){return e.kind==="add"?"+":e.kind==="remove"?"-":"~"}var nt=class extends Error{},tn=new Set([" ","	",`
`,"\r"]);function Rs(e,t){return e<t?-1:e>t?1:0}function cd(e){let t=0,r=()=>{for(;t<e.length&&tn.has(e[t]);)t++},n=s=>{let a=s+1;for(;a<e.length;){let i=e[a];if(i==="\\")a+=2;else{if(i==='"')return a+1;a++}}return a},o=s=>{if(s>64)throw new nt;r();let a=e[t];if(a==="{"){t++;let l=[];if(r(),e[t]==="}")return t++,{t:"object",entries:l};for(;;){r();let d=n(t),u=e.slice(t,d);t=d,r(),t++;let c=o(s+1),p=u.includes("\\")?JSON.parse(u):u.slice(1,-1);if(l.push({key:p,raw:u,value:c}),r(),e[t]===","){t++;continue}return t++,{t:"object",entries:l}}}if(a==="["){t++;let l=[];if(r(),e[t]==="]")return t++,{t:"array",items:l};for(;;){if(l.push(o(s+1)),r(),e[t]===","){t++;continue}return t++,{t:"array",items:l}}}if(a==='"'){let l=n(t),d=e.slice(t,l);return t=l,{t:"scalar",raw:d}}let i=t;for(;t<e.length&&!tn.has(e[t])&&e[t]!==","&&e[t]!=="]"&&e[t]!=="}";)t++;return{t:"scalar",raw:e.slice(i,t)}};return o(1)}function rn(e,t,r,n,o){if(e.t==="scalar"){o.push(`${t}${r}${e.raw}${n}`);return}let s=`${t}  `;if(e.t==="array"){if(e.items.length===0){o.push(`${t}${r}[]${n}`);return}o.push(`${t}${r}[`),e.items.forEach((i,l)=>rn(i,s,"",l<e.items.length-1?",":"",o)),o.push(`${t}]${n}`);return}if(e.entries.length===0){o.push(`${t}${r}{}${n}`);return}let a=[...e.entries].sort((i,l)=>Rs(i.key,l.key));o.push(`${t}${r}{`),a.forEach((i,l)=>rn(i.value,s,`${i.raw}: `,l<a.length-1?",":"",o)),o.push(`${t}}${n}`)}function nn(e){return Number.isFinite(e)?Object.is(e,-0)?"-0":String(e):"null"}var er=class extends Error{};function Os(e,t){let r=[],n=0,o=i=>{if(r.push(i),n+=i.length,r.length>t.lines||n>t.chars)throw new er},s=i=>typeof i=="number"?nn(i):i==null?"null":JSON.stringify(i),a=(i,l,d,u,c)=>{if(i===null||typeof i!="object"){o(`${l}${d}${s(i)}${u}`);return}if(c>64)throw new nt;let p=`${l}  `;if(Array.isArray(i)){if(i.length===0){o(`${l}${d}[]${u}`);return}o(`${l}${d}[`);for(let h=0;h<i.length;h++)a(i[h],p,"",h<i.length-1?",":"",c+1);o(`${l}]${u}`);return}let f=Object.keys(i).sort(Rs);if(f.length===0){o(`${l}${d}{}${u}`);return}o(`${l}${d}{`);let g=i;for(let h=0;h<f.length;h++){let b=f[h];a(g[b],p,`${JSON.stringify(b)}: `,h<f.length-1?",":"",c+1)}o(`${l}}${u}`)};try{a(e,"","","",1)}catch(i){if(i instanceof nt||i instanceof er||i instanceof RangeError)return;throw i}return r}function on(e){let t=0;for(;t<e.length&&tn.has(e[t]);)t++;if(e[t]!=="{"&&e[t]!=="[")return;let r;try{r=JSON.parse(e)}catch{return}if(typeof r!="object"||r===null)return;let n;try{n=cd(e)}catch(s){if(s instanceof nt||s instanceof RangeError)return;throw s}let o=[];return rn(n,"","","",o),o}function Es(e){let t=e.split(`
`),r=t.length>1&&t[t.length-1]==="";return r&&t.pop(),{lines:t,finalNewline:r}}var ud=1e3,pd=1e7,$t=0,_s=1,fd=2;function hd(e,t,r,n){let o=e.length,s=t.length,a=Math.min(o+s,r),i=a+1,l=new Int32Array(2*a+3),d=[],u=0;for(let c=0;c<=a;c++){for(let p=-c;p<=c;p+=2){let g=p===-c||p!==c&&l[i+p-1]<l[i+p+1]?l[i+p+1]:l[i+p-1]+1,h=g-p,b=g;for(;g<o&&h<s&&e[g]===t[h];)g++,h++;if(u+=g-b+1,l[i+p]=g,g>=o&&h>=s)return d.push(l.slice(i-c,i+c+1)),gd(d,o,s)}if(d.push(l.slice(i-c,i+c+1)),u>n)return}}function gd(e,t,r){let n=new Uint8Array(t+r),o=n.length,s=t,a=r;for(let i=e.length-1;i>0;i--){let l=e[i-1],d=b=>l[b+i-1],u=s-a,c=u===-i||u!==i&&d(u-1)<d(u+1),p=c?u+1:u-1,f=d(p),g=f-p,h=c?f:f+1;for(;s>h;)n[--o]=$t,s--,a--;n[--o]=c?fd:_s,s=f,a=g}for(;s>0;)n[--o]=$t,s--,a--;return n.subarray(o)}function Te(e,t,r,n,o){if(o<=0)return;let s=e[e.length-1];if(s&&s.op===t&&s.a+(t==="insert"?0:s.n)===r&&s.b+(t==="delete"?0:s.n)===n){s.n+=o;return}e.push({op:t,a:r,b:n,n:o})}function md(e,t,r,n){let o=t,s=r,a=0;for(;a<e.length;){if(e[a]===$t){let d=0;for(;a<e.length&&e[a]===$t;)d++,a++;Te(n,"equal",o,s,d),o+=d,s+=d;continue}let i=0,l=0;for(;a<e.length&&e[a]!==$t;)e[a]===_s?i++:l++,a++;Te(n,"delete",o,s,i),Te(n,"insert",o+i,s,l),o+=i,s+=l}}function js(e,t,r={}){let n=Math.max(0,Math.floor(r.maxEdits??ud)),o=Math.max(0,r.maxCost??pd),s=e.length,a=t.length,i=0;for(;i<s&&i<a&&e[i]===t[i];)i++;let l=0;for(;l<s-i&&l<a-i&&e[s-1-l]===t[a-1-l];)l++;let d=[];Te(d,"equal",0,0,i);let u=s-i-l,c=a-i-l,p=!0;if(u===0||c===0)Te(d,"delete",i,i,u),Te(d,"insert",i+u,i,c);else{let f=new Map,g=m=>{let $=f.get(m);return $===void 0&&($=f.size,f.set(m,$)),$},h=new Int32Array(u),b=new Int32Array(c);for(let m=0;m<u;m++)h[m]=g(e[i+m]);for(let m=0;m<c;m++)b[m]=g(t[i+m]);let x=hd(h,b,n,o);x?md(x,i,i,d):(p=!1,Te(d,"delete",i,i,u),Te(d,"insert",i+u,i,c))}return Te(d,"equal",s-l,a-l,l),{ops:d,aligned:p}}function sn(e,t=3,r=2){let n=[],o=e.map(i=>i.op!=="equal"),s=o.indexOf(!0),a=o.lastIndexOf(!0);for(let i=0;i<e.length;i++){let l=e[i];if(l.op!=="equal"){let p=n[n.length-1];p&&p.kind==="change"&&p.a+p.del===l.a&&p.b+p.ins===l.b?l.op==="delete"?p.del+=l.n:p.ins+=l.n:n.push({kind:"change",a:l.a,b:l.b,del:l.op==="delete"?l.n:0,ins:l.op==="insert"?l.n:0});continue}let d=s!==-1&&i>s?t:0,u=a!==-1&&i<a?t:0,c=l.n-d-u;if(c<Math.max(1,r)){n.push({kind:"context",a:l.a,b:l.b,n:l.n});continue}d>0&&n.push({kind:"context",a:l.a,b:l.b,n:d}),n.push({kind:"fold",a:l.a+d,b:l.b+d,n:c}),u>0&&n.push({kind:"context",a:l.a+d+c,b:l.b+d+c,n:u})}return n}var bd=40,vd=8,an=3,wd=2,ln=["create","update","replace","delete","forget"];function ot(e){return e==="delete"||e==="replace"}function Ms(e){let t={create:0,update:0,replace:0,delete:0,forget:0};for(let r of e)ln.includes(r.action)&&(t[r.action]+=1);return t}function Ls(e){return e.delete+e.replace>0}function yd(e,t){let r=t[0];return r===void 0?e:Z([r])}function dn(e){let t=[],r=[];for(let n of e.attrs){let o=yd(n.path,n.segments);o!==""&&(n.forcesReplacement?t.includes(o)||t.push(o):r.includes(o)||r.push(o))}return[...t.map(n=>({path:n,forces:!0})),...r.filter(n=>!t.includes(n)).map(n=>({path:n,forces:!1}))]}function Ns(e){let t={update:0,add:0,remove:0};for(let r of e.attrs)t[r.kind]+=1;return t}function Is(e){return e.forcesReplacementPaths.length>0||e.attrs.some(t=>t.forcesReplacement)}function xd(e,t=wd){if(e.length<2)return[];let r=new Map;for(let n of e)if(!(n.action!=="update"&&n.action!=="replace"))for(let{path:o}of dn(n))r.set(o,(r.get(o)??0)+1);return[...r.entries()].filter(([,n])=>n>=2).sort(([n,o],[s,a])=>a-o||(n<s?-1:n>s?1:0)).slice(0,t)}function kd(e){return e.length===0?"":`most changed: ${e.map(([t,r])=>`${t} (${r})`).join(", ")}`}function tr(e){return e===""?"root module":e}function $d(e,t){return e.localeCompare(t)}function Ps(e,t){let r=new Map;for(let n of e){let o=t(n),s=r.get(o);s?s.push(n):r.set(o,[n])}return[...r.entries()].sort(([n],[o])=>$d(n,o))}function St(e){return Ps(e,t=>t.module||"")}function Sd(e){return Ps(e,t=>t.res.type)}function Ds(e,t,r=n=>kd(xd(n))){let n=e.length<=bd,o=new Map,s=new Map;for(let{res:i}of e){let l=o.get(i.type)??new Set;l.add(i.module||""),o.set(i.type,l);let d=s.get(i.type)??[];d.push(i),s.set(i.type,d)}let a=new Set;return St(e.map(i=>({module:i.res.module,p:i}))).map(([i,l])=>{let d=l.map(f=>f.p),u=Ms(d.map(f=>f.res)),c=t(`group-${i||"root"}`),p=Sd(d).map(([f,g])=>{let h=Ms(g.map(x=>x.res)),b={type:f,id:t(`group-${i||"root"}--${f}`),members:g,tally:h,open:g.length<=vd||Ls(h),hint:r(g.map(x=>x.res))};return(o.get(f)?.size??0)>1&&!a.has(f)&&(a.add(f),b.typeHint=r(s.get(f)??[])),b});return{module:i,id:c,types:p,size:d.length,tally:u,open:n||Ls(u)}})}var At=110,Re=ae,F=e=>`<span class="sr">${Re(e)}</span>`;function rr(e){let t=e.module&&e.address.startsWith(`${e.module}.`)?`${e.module}.`:"",r=`<span class="addr-own">${Re(e.address.slice(t.length))}</span>`;return`<span class="addr">${t?`<span class="addr-mod">${Re(t)}</span>`:""}${r}</span>`}function nr(e,t){let r=dn(e);if(r.length===0)return"";let n=r.slice(0,an).map(({path:s,forces:a})=>`<span class="chip${a?" chip-forces":""}">${Re(s)}</span>`),o=r.length-an;return o>0&&n.push(`<span class="chip chip-more">+${o}${F(" more")}</span>`),t&&n.push('<span class="chip chip-rep">only repeated changes</span>'),`<span class="chips">${n.join("")}</span>`}function we(e,t,r){return`<span class="val ${r?"val-special":t}">${Re(e)}</span>`}function or(e){return e.beforeSensitive&&e.unmasked!==!0}function sr(e){return e.afterSensitive&&e.unmasked!==!0}var Ct='<span class="sens">sensitive</span>';function cn(e){return e.unmasked===!0&&(e.beforeSensitive||e.afterSensitive)}function st(e){return cn(e)?Ct:""}function Ie(e){return e.kind==="add"?"dl-add":e.kind==="remove"?"dl-remove":"dl-update"}function un(e,t,r,n,o,s=""){let a=or(e),i=e.unknown||sr(e),l=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",d=`<span class="dl-g">${Re(ve(e))}</span>`,u=`<span class="dl-p">${o??Re(e.path)}</span>${st(e)}`,c;return e.kind==="add"?c=we(r,"val-after",i):e.kind==="remove"?c=we(t,"val-before",a):c=we(t,"val-before",a)+'<span class="arrow">\u2192</span>'+we(r,"val-after",i),`<div class="dl ${Ie(e)}${n}">${d}<div class="dl-body">${u}<span class="dl-eq">=</span>${c}${l}</div>${s}</div>`}function Tt(e,t=!1,r,n,o={}){let s=t?" dl-rep":"",a=or(e),i=e.unknown||sr(e),l=b=>({before:a?Ce:Y(e.before,{pretty:!0,expand:b,maxLength:r}),after:e.unknown?Ae:i?Ce:Y(e.after,{pretty:!0,expand:b,maxLength:r})}),d=l(!1);if(d.before.length+d.after.length<=At&&!d.before.includes(`
`)&&!d.after.includes(`
`))return un(e,d.before,d.after,s,n,o.note);let c=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",p=`<span class="dl-g">${Re(ve(e))}</span>`,f=`<span class="dl-p">${n??Re(e.path)}</span>${st(e)}`,g=l(!0),h=[];return e.kind!=="add"&&h.push(we(`- ${g.before}`,"val-before",a)),e.kind!=="remove"&&h.push(we(`+ ${g.after}`,"val-after",i)),`<div class="dl ${Ie(e)}${s}">${p}<div class="dl-body">${f}${c}</div><pre>${h.join(`
`)}</pre>${o.note??""}</div>`}var ce=ae,Et=2e6,Ad=1e3,Fs=1e5,Hs=2e3,qs=2e5,Ws=1e5,Vs=1e7,Ot=1e4,Cd=1e5,at=20,Td=3,Ks=2;function Js(){return{rows:Hs,chars:qs}}function Gs(){return{rows:Ws,chars:Vs}}var Rd=/\u0000|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;function Od(e){return!Rd.test(e)}function Ed(e){let t=e.includes(`\r
`),r=/(?:^|[^\r])\n/.test(e);return t?r?"mixed":"CRLF":r?"LF":"none"}function ar(e){let{lines:t,finalNewline:r}=Es(e);return{text:e,lines:t,finalNewline:r,eol:Ed(e)}}function Ys(e){return!(e.beforeSensitive||e.afterSensitive||e.unknown||e.partlyUnknown===!0)}function _d(e){return!(or(e)||sr(e)||e.unknown||e.partlyUnknown===!0)}function ir(e){if(!_d(e)||[e.before,e.after].some(u=>u!=null&&typeof u!="string"))return;let r=typeof e.before=="string"&&e.kind!=="add"?e.before:void 0,n=typeof e.after=="string"&&e.kind!=="remove"?e.after:void 0,o=[r,n].filter(u=>u!==void 0);if(o.length===0||o.some(u=>u.length>Et))return;let s=o.some(u=>u.includes(`
`));if(!s&&Y(e.before,{pretty:!0}).length+Y(e.after,{pretty:!0}).length<=At)return;let a=u=>u===""?void 0:u,i={before:a(r),after:a(n)},l={before:i.before===void 0?void 0:on(i.before),after:i.after===void 0?void 0:on(i.after)};if((i.before!==void 0||i.after!==void 0)&&(i.before===void 0||l.before!==void 0)&&(i.after===void 0||l.after!==void 0)){let u=(f,g)=>f===void 0||g===void 0?void 0:{text:f,lines:g,finalNewline:!1,eol:"none"},c={before:u(i.before,l.before),after:u(i.after,l.after)};return c.before!==void 0&&c.after!==void 0&&c.before.lines.length===c.after.lines.length&&c.before.lines.every((f,g)=>f===c.after.lines[g])?{format:"text",sameJson:!0,...pn({before:ar(r),after:ar(n)})}:{format:"json",sameJson:!1,...pn(c)}}if(s)return{format:"text",sameJson:!1,...pn({before:r===void 0?void 0:ar(r),after:n===void 0?void 0:ar(n)})}}function pn(e){return{...e.before?{before:e.before}:{},...e.after?{after:e.after}:{}}}function C(e){let t=String(e);return e<1e3&&e>-1e3?t:t.replace(/\B(?=(\d{3})+(?!\d))/g,",")}function We(e){return e<1e3?`${e} B`:e<1e6?`${(e/1e3).toFixed(1)} kB`:`${(e/1e6).toFixed(1)} MB`}function Rt(e){return We(e.bytes??Buffer.byteLength(e.text,"utf8"))}function qe(e,t){return`${C(e)} ${t}${e===1?"":"s"}`}function fn(e){return ce(e).replace(/\r/g,"&#13;").replace(/\u0000/g,"\uFFFD")}function jd(e){return`
${fn(e)}`}function Us(e){return e.length<=Ot?fn(e):`<span>${fn(e.slice(0,Ot))}<span class="lcut">\u2026 ${qe(e.length-Ot,"more character")}</span></span>`}var ye=e=>Math.min(e.length,Ot);function Bs(e,t,r){return e===t?`(${C(e+1)}\u2013${C(e+r)})`:`(${C(e+1)}\u2013${C(e+r)} before, ${C(t+1)}\u2013${C(t+r)} after)`}function Md(e){return e-at<Ks?[{kind:"context",a:0,b:0,n:e}]:[{kind:"context",a:0,b:0,n:at},{kind:"fold",a:at,b:at,n:e-at}]}function Ld(e,t){let r=0,n=0;for(;r<e.length&&r<t.rows;){let o=ye(e[r]);if(n+o>t.chars)break;n+=o,r++}return r}function Nd(e){let t=[e.del>0?`${C(e.del)} removed`:"",e.ins>0?`${C(e.ins)} added`:"",e.same>0?`${C(e.same)} unchanged`:""].filter(o=>o!==""),r=e.del+e.ins+e.same;return`${t.length>1?`${t.slice(0,-1).join(", ")} and ${t[t.length-1]}`:t.join("")} line${r===1?"":"s"}`}function zs(e,t,r,n,o){let s={rows:0,chars:0};for(let m of e)if(m.kind==="context"){s.rows+=m.n;for(let $=0;$<m.n;$++)s.chars+=ye(t[m.a+$])}else if(m.kind==="change"){s.rows+=m.del+m.ins;for(let $=0;$<m.del;$++)s.chars+=ye(t[m.a+$]);for(let $=0;$<m.ins;$++)s.chars+=ye(r[m.b+$])}let a={rows:o.rows-s.rows,chars:o.chars-s.chars},i=[],l=0,d=0,u=0,c=!0,p=!1,f={del:0,ins:0,same:0},g=m=>l+1<=o.rows&&d+m<=o.chars,h=m=>{l++,d+=ye(m),m.length>Ot&&(c=!1)},b=(m,$,S,T)=>{h(T);let O=$===void 0?"":` data-o="${$+1}"`,v=S===void 0?"":` data-n="${S+1}"`;return`<li class="${m}"${O}${v}>${Us(T)}</li>`},x=(m,$)=>n?b("ls",m,void 0,t[m]):b("lc",m,$,t[m]);for(let m of e){if(p){m.kind==="change"?(f.del+=m.del,f.ins+=m.ins):f.same+=m.n;continue}if(m.kind==="fold"){let v=0;for(let N=0;N<m.n;N++)v+=ye(t[m.a+N]);let L=n?`\u22EF ${qe(m.n,"more line")} ${Bs(m.a,m.b,m.n)}`:`\u22EF ${qe(m.n,"unchanged line")} ${Bs(m.a,m.b,m.n)}`;if(m.n<=a.rows&&v<=a.chars){a.rows-=m.n,a.chars-=v;let N=[];for(let B=0;B<m.n;B++){let j=t[m.a+B];h(j),N.push(Us(j))}let P=n?` data-o="${m.a+1}"`:` data-o="${m.a+1}" data-n="${m.b+1}"`;i.push(`<li class="lf"${P}><details><summary>${ce(L)}</summary><pre class="lfp">
${N.join(`
`)}</pre></details></li>`),u++}else i.push(`<li class="lf lf-x">${ce(L)}, not included in this page</li>`),c=!1;continue}if(m.kind==="context"){for(let v=0;v<m.n;v++){if(!g(ye(t[m.a+v]))){p=!0,f.same+=m.n-v;break}i.push(x(m.a+v,m.b+v))}continue}let $=m.del,S=m.ins,T=0;for(let v=0;v<m.del;v++)T+=ye(t[m.a+v]);for(let v=0;v<m.ins;v++)T+=ye(r[m.b+v]);if(l+$+S>o.rows||d+T>o.chars){p=!0;let v=l,L=d,N=0,P=0,B=N<m.del,j=P<m.ins;for(;B||j;){if(j){let U=ye(r[m.b+P]);v+1<=o.rows&&L+U<=o.chars?(v++,L+=U,P++,j=P<m.ins):j=!1}if(B){let U=ye(t[m.a+N]);v+1<=o.rows&&L+U<=o.chars?(v++,L+=U,N++,B=N<m.del):B=!1}}f.del+=m.del-N,f.ins+=m.ins-P,$=N,S=P}let O=[];for(let v=0;v<$;v++)O.push(b("ld",m.a+v,void 0,t[m.a+v]));for(let v=0;v<S;v++)O.push(b("la",void 0,m.b+v,r[m.b+v]));O.length>0&&i.push(`<li class="lh"><ul>${O.join("")}</ul></li>`)}if(p){c=!1;let m=n?qe(f.same,"more line"):Nd(f);i.push(`<li class="lf lf-x">${ce(`${m} of this value not included in this page`)}</li>`)}return{html:i.join(""),rows:l,chars:d,folds:u,complete:c}}function Id(e){return`lw${Math.min(7,Math.max(1,String(e).length))}`}function hn(e){let t=e==="page"?`No line diff: this page reached its budget for long values (${C(Ws)} lines, ${C(Vs)} characters) before this one.`:`No line diff: this card reached its budget for long values (${C(Hs)} lines, ${C(qs)} characters) before this one.`;return`<p class="lv-note">${ce(t)}</p>`}var Pd=400;function _t(e,t,r,n,o){if(!cn(e))return Tt(e,t,void 0,r,{note:o});let s=p=>Y(p,{pretty:!0,expand:!0,maxLength:1/0}).length,a=[...e.kind==="add"?[]:[{name:"before",chars:s(e.before)}],...e.kind==="remove"||e.unknown?[]:[{name:"after",chars:s(e.after)}]],i=a.reduce((p,f)=>p+f.chars,0),l=n.some(p=>p.rows<=0)?0:Math.min(Fs,...n.map(p=>p.chars)),d=i<=l?1/0:Math.max(Pd,Math.floor(l/Math.max(1,a.length)));for(let p of n)p.chars-=a.reduce((f,g)=>f+Math.min(g.chars,d),0);let u=a.filter(p=>p.chars>d).map(p=>`the first ${C(d-1)} of ${C(p.chars)} characters of the value${a.length>1?` ${p.name}`:""}`),c=u.length===0?"":`<p class="lv-note">${ce(`Cut: ${u.join(" and ")} are shown.${a.length>1?" The two may differ in what is left out.":""}`)}</p>`;return Tt(e,t,d,r,{note:`${o??""}${c}`})}function Dd(e){let t=e.map(n=>n.eol).filter(n=>n!=="none");if(t.length===2&&t[0]!==t[1])return`line endings ${t[0]} \u2192 ${t[1]}`;let r=t[0];if(r==="CRLF")return"CRLF line endings";if(r==="mixed")return"mixed line endings"}function jt(e,t,r,n,o,s){let{before:a,after:i}=t,l=a!==void 0&&i!==void 0,d=i??a,u={rows:Math.min(Ad,...r.map(j=>j.rows)),chars:Math.min(Fs,...r.map(j=>j.chars))},c,p=0,f=0,g=!0;if(l){let j=(H,A)=>H.finalNewline===A.finalNewline||H.finalNewline||H.lines.length===0?H.lines:[...H.lines.slice(0,-1),`${H.lines[H.lines.length-1]}
`],U=js(j(a,i),j(i,a));g=U.aligned;let X=0;for(let H of U.ops)X+=H.n,H.op==="delete"&&(p+=H.n),H.op==="insert"&&(f+=H.n);let fe=X<=at?sn(U.ops,0,1/0):sn(U.ops,Td,Ks);c=zs(fe,a.lines,i.lines,!1,u)}else{let j=d.lines.length,U=Ld(d.lines,u);c=zs(Md(U),d.lines,d.lines,!0,u),U<j&&(c.html+=`<li class="lf lf-x">${ce(`${qe(j-U,"more line")} of this value not included in this page`)}</li>`,c.complete=!1)}let h="",b=!1;if(t.origin==="value")b=c.complete;else if(Od(d.text))if(t.format==="json"){let j=d.text.length,U=Math.min(...r.map(X=>X.chars))-c.chars;j<=Cd&&j<=U&&(c.chars+=j,h=`<details class="lv-raw"><summary>${l?"After, as in the plan":"Value as in the plan"}</summary><pre class="lv-orig">${jd(d.text)}</pre></details>`)}else b=c.complete;for(let j of r)j.rows-=c.rows,j.chars-=c.chars;let x=[];t.format==="json"&&x.push("formatted, keys sorted"),x.push(l?`${C(a.lines.length)} \u2192 ${qe(i.lines.length,"line")}`:qe(d.lines.length,"line")),x.push(l&&Rt(a)!==Rt(i)&&(a.text!==i.text||t.origin==="value")?`${Rt(a)} \u2192 ${Rt(i)}`:Rt(d));let m=Dd(l?[a,i]:[d]);m&&x.push(m);let $=[];t.sameJson&&$.push("Both values are the same JSON once formatted with sorted keys; this is how their text differs."),l&&a.finalNewline!==i.finalNewline&&$.push(`The ${a.finalNewline?"after":"before"} value has no line break at the end.`),g||$.push("Too many lines differ to pair them up: the changed part is shown removed, then added.");let S=s===void 0?F(` of ${e.path}`):"",T=s===void 0?"":` aria-describedby="${ce(s)}"`,O=[];if(c.folds>0&&O.push(`<button type="button" class="icon-btn js-lv-all" aria-pressed="false"${T}>Expand all${S}</button>`),(h!==""||b)&&!e.beforeSensitive&&!e.afterSensitive){let j=b&&d.finalNewline?' data-nl="1"':"";O.push(`<button type="button" class="icon-btn js-lv-copy"${j}${T}><span class="btl">${l?"Copy after":"Copy value"}</span>${S}</button>`)}let v=!l&&e.kind==="update"?i===void 0?"after":"before":"",L=v===""?"":ce(Y(v==="before"?e.before:e.after)),N=[`<span class="dl-g">${ce(n)}</span>`,'<div class="dl-body">',`<span class="dl-p">${o}</span>${st(e)}`,v==="before"?`<span class="val val-before">${L}</span><span class="arrow">\u2192</span>`:"",`<span class="lv-fmt">${t.format==="json"?"JSON":"text"}</span>`,`<span class="lv-meta">${ce(x.join(" \xB7 "))}</span>`,l?`<span class="lv-n"><span class="c-delete">-${C(p)}</span><span class="c-create">+${C(f)}</span></span>`:"",v==="after"?`<span class="arrow">\u2192</span><span class="val val-after">${L}</span>`:"",e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",O.length>0?`<span class="lv-acts dv-js">${O.join("")}</span>`:"","</div>"].join(""),P=l?Math.max(a.lines.length,i.lines.length):d.lines.length,B=['<div class="lv">',$.map(j=>`<p class="lv-note">${ce(j)}</p>`).join(""),`<div class="ldv ${Id(P)}${l?"":" ldv1"}" role="group" aria-label="${ce(`${l?"Line diff":"Lines"}${s===void 0?` of ${e.path}`:""}`)}"${T}>`,`<ul class="ldi">${c.html}</ul></div>`,h,"</div>"].join("");return N+B}var pe=ae,Ud=10;function lr(e){return e.kind==="row"?[e.index]:e.rows}var Zs=e=>`${typeof e}:${e}`;function Bd(e){let t=[],r=new Map;return e.forEach((n,o)=>{let s=n.segments[0];if(n.segments.length<2||s===void 0){t.push({kind:"row",index:o});return}let a=Zs(s),i=r.get(a);i||(i={kind:"group",name:s,rows:[]},r.set(a,i),t.push(i)),i.rows.push(o)}),t.map(n=>n.kind==="group"&&n.rows.length===1?{kind:"row",index:n.rows[0]}:n)}function Xs(e,t){return[...e.filter(r=>!t[r].unknown),...e.filter(r=>t[r].unknown)]}function dr(e,t,r){return r===0?e:`<span class="n-all">${e}</span><span class="n-fold">${t}</span>`}function cr(e,t,r,n){let o=e.attrs,s=Js(),a=new Map,i=(A,R)=>{if(a.has(A))return a.get(A);let E=o[A],M=ir(E),I;if(M){let y=w=>w!==void 0&&(w.rows<=0||w.chars<=0);y(n)?I={note:hn("page")}:y(s)?I={note:hn("card")}:I={html:jt(E,M,n?[s,n]:[s],ve(E),R)}}return a.set(A,I),I},l=(A,R)=>{if(R===0)return pe(A.path);let E=Z(A.segments.slice(0,R));return E===""||A.path.length<=E.length||!A.path.startsWith(E)?pe(A.path):`<span class="dl-pp">${pe(E)}</span>${pe(A.path.slice(E.length))}`},d=(A,R,E,M)=>{let I=o[A],y=l(I,R),w=i(A,y);return w!==void 0&&M?`<lv ${A}>`:w!==void 0&&"html"in w?`<div class="dl ${Ie(I)} dl-lv${E?" dl-rep":""}">${w.html}</div>`:_t(I,E,y,n?[s,n]:[s],w?.note)},u=A=>A.some(R=>o[R].forcesReplacement),c=(A,R)=>A.length>0&&A.every(R),p=Bd(o),f=p.filter(A=>u(lr(A))),g=p.filter(A=>!u(lr(A))),h=A=>lr(A).every(R=>o[R].unknown),b=[...g.filter(A=>!h(A)),...g.filter(h)],x=e.action==="update"||e.action==="replace",m=(A,R)=>{let E=A.length,M=A.filter(R).length;return x?dr(`${E} changed`,`${E-M} changed, ${M} folded`,M):dr(`${E} attribute${E===1?"":"s"}`,`${E-M} shown, ${M} folded`,M)},$=(A,R,E,M,I)=>{let y=Xs(A.rows,o),w=[],q=new Map,oe=[];for(let G of y){let de=o[G].segments;if(de.length<3){oe.push({row:G});continue}let he=Zs(de[1]),Be=q.get(he);if(!Be){let Fi=Z(de.slice(0,1));Be={label:Z(de.slice(0,2)).slice(Fi.length),rows:[]},q.set(he,Be),oe.push({sub:he})}Be.rows.push(G)}for(let G of oe){if("row"in G){w.push(d(G.row,1,R(G.row),I));continue}let de=q.get(G.sub),he=Xs(de.rows,o);if(he.length===1){w.push(d(he[0],1,R(he[0]),I));continue}w.push(`<div class="nb-sub${c(he,R)?" dl-rep":""}"><div class="nb-sh">${pe(de.label)}</div>${he.map(Be=>d(Be,2,R(Be),I)).join("")}</div>`)}let le=M||E||A.rows.length<=Ud,te=Z([A.name]);return[`<details class="nb${c(A.rows,R)?" dl-rep":""}${le?"":" nb-c"}"${le?" open":""}>`,`<summary><span class="nb-name">${pe(te)}</span>`,`<span class="nb-n">${m(A.rows,R)}</span>`,u(A.rows)?'<span class="flag flag-forces">forces replacement</span>':"","</summary>",`<div class="nb-body">${w.join("")}</div>`,"</details>"].join("")},S=(A,R,E)=>{let M=A.length,I=A.filter(R).length,y=E?A.filter(q=>o[q].forcesReplacement).length:M;if(y===M)return dr(`${M}`,`${M-I} shown, ${I} folded`,I);let w=`${y} forcing \xB7 `;return dr(`${w}${M} row${M===1?"":"s"}`,`${w}${M-I} shown, ${I} folded`,I)},T=(A,R,E,M,I,y)=>{if(R.length===0)return"";let w=R.flatMap(lr),q=R.map(le=>le.kind==="row"?d(le.index,0,E(le.index),y):$(le,E,R.length===1,M,y)).join(""),oe=I?`<div class="cs-h">${pe(A)} <span class="badge">${S(w,E,M)}</span></div>`:"";return`<div class="cs${M?" cs-forces":""}${c(w,E)?" dl-rep":""}">${oe}${q}</div>`},O=f.length>0?"Other changes":x?"Changed attributes":"Attributes",v=f.length>0&&b.length>0,L=(A,R)=>T("Forces replacement",f,A,!0,v,R)+T(O,b,A,!1,v,R),N=L(A=>t[A]===!0,!1),P=[...a.values()].some(A=>A!==void 0),B=e.actionReason,j=en(B),U=B?j?`${pe(j)} <code class="rcode">${pe(B)}</code>`:`<code class="rcode">${pe(B)}</code>`:"",X="";e.action==="replace"?X=`<div class="rsum">${[U?`<div class="rsum-i"><span class="rsum-k">Why replaced</span><span class="rsum-v">${U}</span></div>`:"",`<div class="rsum-i"><span class="rsum-k">Order</span><span class="rsum-v">${e.createBeforeDestroy?"create before destroy":"destroy then create"}</span></div>`].join("")}</div>`:U&&(X=`<p class="reason">${U}</p>`);let fe="";if(e.unchangedCount>0){let A=e.unchangedPaths;if(x&&A&&A.length>0){let R=e.unchangedCount-A.length,E=A.map(M=>Z([M])).join(", ");fe=`<details class="un"><summary>Unchanged attributes <span class="badge">${e.unchangedCount}</span></summary><div class="un-list">${pe(E)}${R>0?pe(` and ${R} more`):""}</div></details>`}else fe=`<div class="hidden-note"># (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)</div>`}let H=[];return e.attrsTruncated&&H.push('<div class="hidden-note"># attribute list truncated \u2014 see the full plan output</div>'),e.attrs.length===0&&e.unchangedCount===0&&H.push('<div class="hidden-note"># no attribute level diff available</div>'),{html:X+N+r+fe+H.join(""),get fingerprint(){if(o.some(E=>E.unmasked===!0))throw new Error("A review mark cannot be taken on a card that shows sensitive values.");let A=t.some(E=>E)||P?L(()=>!1,!0):N,R=us(o.flatMap((E,M)=>Ys(E)?[[M,E.kind,E.before,E.after]]:[]));return[X,A,fe,...H,R]}}}var V=ae,ur=1e7,Qs=5e4,ea=3e6,zd=4e3,gn=10,Fd=200,Hd=["touched","not-touched","deleted","other"],mn={touched:"touched",untouched:"not-touched",unplanned:"not-touched","deleted-create":"deleted","deleted-unplanned":"deleted","planned-other":"other",incomplete:"other",cut:"other",other:"other"},qd={touched:"Planned change touches this","not-touched":"No planned change to the drifted attributes",deleted:"Deleted outside terraform",other:"Other outcomes"},Wd={touched:"\u25CF",untouched:"\u25CB",unplanned:"\u25CB","deleted-create":"+","deleted-unplanned":"\u2212","planned-other":"\u25C6",incomplete:"?",cut:"?",other:"\xB7"};function Vd(e){return e.driftCut&&e.plannedCut?"both":e.driftCut?"drift":e.plannedCut?"planned":"paths"}var Kd={drift:"Drifted attributes not all in this report",planned:"Planned change not fully in this report (attributes cut)",both:"Drifted and planned attributes not all in this report",paths:"Overlap not known"};function ra(e,t,r,n="planned"){switch(e){case"touched":return"Planned change touches this";case"untouched":return"Planned change does not touch these attributes";case"unplanned":return"No change planned for this resource";case"deleted-create":return"Deleted outside terraform; create planned";case"deleted-unplanned":return"Deleted outside terraform; no change planned";case"planned-other":return t?`Planned change: ${Ne[t]}`:"Other planned change";case"incomplete":return Kd[n];case"cut":return`Planned change not in this report (list cut at ${C(r)})`;case"other":return"Drift detected"}}var Jd={drift:"An update or replace is planned and no drifted path this report lists overlaps a path it changes, but the list of drifted attributes was cut, so the rest cannot be ruled out.",planned:"An update or replace is planned and no drifted path overlaps a path this report lists for it, but the planned change's attribute list was cut, so the rest cannot be ruled out.",both:"An update or replace is planned and no drifted path this report lists overlaps a path it lists for that change, but both attribute lists were cut, so the rest cannot be ruled out.",paths:"An update or replace is planned and no drifted path compared overlaps a path it changes, but an attribute row's path text does not match its path segments, so that row is not compared and an overlap cannot be ruled out."};function Gd(e,t,r){switch(e){case"touched":return"The plan has an update or replace for this address in its resource changes, and at least one drifted attribute path equals, contains or lies inside a path that change changes. Where a planned path equals or lies inside the drifted one, the row says the planned change also changes that attribute; where only a planned path above it holds it, the row names that path, and this report does not say which part of it changes. The planned value may be a third one; a row says where it is the value from before the drift.";case"untouched":return"The plan has an update or replace for this address, and no drifted attribute path overlaps a path it changes.";case"unplanned":return"The address is not in the plan's resource changes, or is a no-op there.";case"deleted-create":return"Refresh found the resource deleted, and the plan creates the same address.";case"deleted-unplanned":return"Refresh found the resource deleted, and the plan has no change for the address.";case"planned-other":return"The plan has a change of another kind for this address; the label names it.";case"incomplete":return Jd[r]+(r==="paths"?"":" The row's sentence names every reason that holds.");case"cut":return`The resource list in this report was cut at ${C(t)} and this address is not in what is left.`;case"other":return`Terraform reports drift here, and this report does not relate it to a planned change: drift other than a change or a deletion, a data source, drift of a deposed object, a planned change at this address that is for a deposed object, an address two planned changes claim, an address of ${C(4096)} characters or more (one that long may be cut in a model, so it is never matched), a drifted change with no attribute rows, or a model written before outcomes were kept.`}}function Yd(e){let t=e==="update"?"changed":e==="delete"?"deleted":Ne[e];return`<span class="tag tag-${e}">${V(ne[e])} ${V(t)}</span>`}var na=e=>`<code>${V(Q(e,Fd))}</code>`;function oa(e){return e.length<=1?e.join(""):`${e.slice(0,-1).join(", ")} and ${e[e.length-1]}`}function bn(e){let t=e.slice(0,gn).map(n=>na(n.path)),r=e.length-t.length;return r>0&&t.push(V(`${D(r,"more attribute")}`)),oa(t)}function Xd(e,t){let r=t.slice(0,gn).map(o=>` The planned ${e} changes ${na(o.path)}, which holds ${o.attrs.length===1?"the drifted":"drifted"} ${bn(o.attrs)}.`),n=t.length-gn;return n>0&&r.push(V(` It changes ${D(n,"more attribute")} that ${n===1?"holds":"hold"} drifted ones.`)),r.join("")}function Zd(e,t){let r=[];e.driftCut&&r.push("the list of drifted attributes was cut"),e.plannedCut&&r.push(`the planned ${t}'s attribute list was cut`);let n=(o,s)=>o===1?`1 ${s} row is not compared, as its path text does not match its segments`:`${C(o)} ${s} rows are not compared, as their path text does not match their segments`;return e.driftUnread>0&&r.push(n(e.driftUnread,"drifted")),e.plannedUnread>0&&r.push(n(e.plannedUnread,"planned")),oa(r)}function Qd(e,t,r,n,o,s){let a=r?.action==="replace"?"replacement":"update";switch(t){case"touched":{if(!n||n.changed.length===0&&n.held.length===0)return`The planned ${a} also changes drifted attributes.`;let i=[];n.changed.length>0&&i.push(`The planned ${a} also changes ${bn(n.changed)}.`),i.push(Xd(a,n.held));let l=n.restored;return l.length>0&&l.length===n.changed.length&&n.held.length===0?i.push(l.length===1?" Its planned value is the value from before the drift.":" Each one's planned value is its value from before the drift."):l.length>0&&i.push(` The planned value of ${bn(l)} is the value from before the drift.`),i.join("").trimStart()}case"untouched":return`The planned ${a} changes none of the drifted attributes.`;case"unplanned":return"The plan has no change for this resource: it is not in the plan's resource changes, or is a no-op there.";case"deleted-create":return"Deleted outside terraform. The plan creates this address.";case"deleted-unplanned":return"Deleted outside terraform. The plan has no change for this address.";case"planned-other":return r?V(`The plan's change for this resource: ${Ne[r.action]}.`):"The plan has another kind of change for this resource.";case"incomplete":{let i=o?Zd(o,a):"";return i===""?`No drifted path compared here overlaps a path the planned ${a} changes, but this report cannot rule an overlap out.`:V(`No drifted path compared here overlaps a path the planned ${a} changes, but ${i}, so this report cannot rule an overlap out.`)}case"cut":return V(`The resource list in this report was cut at ${C(s)} and this resource is not in what is left: any planned change for it is not in this report.`);case"other":return e.outcome===void 0?"The model this report was built from does not say what the plan does about this drift.":"This report does not relate this drift to a planned change."}}function vn(e){let t=e.outcome;return t!==void 0&&Er.includes(t)?t:"other"}function sa(e=1){let t=Math.max(1,e),r=n=>Math.floor(n/t);return{long:{rows:Qs,chars:ea},chars:ur,waiting:t,share:{long:{rows:r(Qs),chars:r(ea)},chars:r(ur)}}}function ta(e,t,r){let n=r*t;e.long.rows-=n*e.share.long.rows,e.long.chars-=n*e.share.long.chars,e.chars-=n*e.share.chars}var ec=`this page reached its budget for drift (${C(ur)} characters)`,wn=`what is left of this page's budget for drift (${C(ur)} characters)`,yn=`<p class="lv-note">${V(`No detail drawn: it does not fit in ${wn}.`)}</p>`,tc=64;function rc(e,t,r){return`#${encodeURIComponent(e)}/${t}/${encodeURIComponent(r)}`}function nc(e,t,r){let n=Br(e.resources),o=new Map;for(let c of r)o.set(c.res,c.anchor);let s=new Map,a=e.resources.length,i=c=>zr(n,c.address)??void 0,l=(c,p,f)=>p==="incomplete"&&f?Po(c,f,s):void 0,d=new Map;for(let c of t){let p=vn(c.res),f=l(c.res,p,i(c.res));p==="incomplete"&&d.set(c,f?Vd(f):"planned")}return{ws:e,placed:t,rowOf:c=>{let p=c.res,f=vn(p),g=i(p),h=f==="touched"&&g?Io(p,g,s):void 0,b=l(p,f,g),x=h!==void 0&&!p.attrsTruncated&&p.attrs.length>0&&h.restored.length===p.attrs.length?`<span class="flag dr-back">${p.attrs.length===1?"back to the value before the drift":"back to the values before the drift"}</span>`:"",m=ra(f,g?.action,a,d.get(c)),$=[`<details class="res res-${V(p.action)} dr-row" id="${V(c.anchor)}" data-dr="${mn[f]}">`,"<summary>",'<span class="chev">\u25B6</span>',Yd(p.action),rr(p),nr(p,!1),x,`<span class="kind">${V(p.provider)}${p.provider&&p.type?" \xB7 ":""}${V(p.type)}</span>`,`<span class="dr-badge dr-${f}"><span class="dr-g" aria-hidden="true">${V(Wd[f])}</span>${V(m)}</span>`,"</summary>"].join(""),S=g?o.get(g):void 0,T=S?` <a class="dr-link js-jump" href="${V(rc(e.slug,"changes",S))}">See planned change in Changes${F(` for ${p.address}`)}</a>`:"",O=`<p class="dr-fact">${Qd(p,f,g,h,b,a)}${T}</p>`;return{placed:c,outcome:f,head:$,fact:O}},kinds:d,rows:[],bodies:[],tried:[]}}function aa(e,t){for(;e.rows.length<e.placed.length;){let r=e.rowOf(e.placed[e.rows.length]),n=r.head.length+r.fact.length+tc+yn.length;if(n>t.chars)break;t.chars-=n,e.rows.push(r),e.bodies.push(void 0),e.tried.push(0)}e.rows.forEach((r,n)=>{if(e.bodies[n]!==void 0)return;let o=t.chars+yn.length;if(o<zd||o<e.tried[n])return;let s=r.placed.res,a=cr(s,s.attrs.map(()=>!1),"",t.long);a.html.length<=o?(e.bodies[n]=a.html,t.chars=o-a.html.length):e.tried[n]=a.html.length})}function oc(e,t){t.waiting=Math.max(0,t.waiting-1);let r=t.waiting;ta(t,r,1),aa(e,t),ta(t,r,-1)}function sc(e){let{ws:t,placed:r,rows:n}=e,o=t.resources.length,s=e.bodies.filter(f=>f===void 0).length,a=r.length-n.length,i=new Map;for(let f of n)i.set(mn[f.outcome],(i.get(mn[f.outcome])??0)+1);let l=(f,g,h,b)=>`<button type="button" class="pill" data-dr-f="${f}" aria-pressed="${b}">${V(g)}<span class="n">${h}</span></button>`,d=Hd.filter(f=>f!=="other"||(i.get("other")??0)>0),u=n.length>0?'<div class="dr-tools dv-js"><div class="pills dr-bar" role="group" aria-label="Filter drift by outcome">'+l("all","All",n.length,!0)+d.map(f=>l(f,qd[f],i.get(f)??0,!1)).join("")+'</div><button type="button" class="icon-btn dr-all" aria-expanded="false">Expand all</button></div>':"",c=[];for(let f of Er){let g=r.filter(b=>vn(b.res)===f);if(g.length===0)continue;let h=f==="incomplete"?ac.filter(b=>g.some(x=>e.kinds.get(x)===b)):["planned"];for(let b of h)c.push(`<li><b>${V(ra(f,void 0,o,b))}</b><span>${V(Gd(f,o,b))}</span></li>`)}let p=r.length;return['<section class="block">',`<h2>Drift detected outside terraform (${p})</h2>`,`<p class="panel-note">${V(`${D(p,"resource")} changed outside terraform, as terraform's refresh found ${p===1?"it":"them"}. Each row says what this plan's own changes do at the same address, as the plan states it. The plan does not say why a change is or is not planned, and neither does this tab.`)}</p>`,`<details class="dr-defs"><summary>How each outcome is decided</summary><ul class="dr-defs-l">${c.join("")}</ul></details>`,u,a>0?`<div class="banner">${V(`${D(a,"more drifted resource")} not drawn: ${ec}.`)}</div>`:"",s>0?`<div class="banner">${V(s===1?`No detail drawn for 1 drifted resource: it does not fit in ${wn}. Its row still says what the plan does about it.`:`No detail drawn for ${D(s,"drifted resource")}: they do not fit in ${wn}. Their rows still say what the plan does about them.`)}</div>`:"",`<div class="dr-list">${n.map((f,g)=>`${f.head}<div class="res-body cb">${f.fact}${e.bodies[g]??yn}</div></details>`).join("")}</div>`,'<p class="dr-none" hidden>No drifted resource listed here has this outcome.</p>','<div class="sr dr-live" role="status"></div>',"</section>"].join("")}var ac=["drift","planned","both","paths"];function ia(e,t){let r=e.map(n=>nc(n.ws,n.placed,n.changes));for(let n of r)oc(n,t);for(let n of r)aa(n,t);return r.map(sc)}var J=ae,xn=4e6,la=5,ic=8,lc=["changed","major","unversioned"],dc={changed:"Changed vs base",major:"Major",unversioned:"No version"},cc={same:"same","version-changed":"version changed","ref-changed":"ref changed","source-changed":"source changed",added:"added",removed:"removed"},kn={major:"major",minor:"minor",patch:"patch","major-down":"major down","minor-down":"minor down","patch-down":"patch down"},Lt=e=>e.bump==="major"||e.bump==="major-down";function ca(e){let t=[];return e.status!==void 0&&e.status!=="same"&&t.push("changed"),Lt(e)&&t.push("major"),e.installed&&e.installed.version===void 0&&t.push("unversioned"),t}function ua(e=1){let t=Math.max(1,e);return{chars:xn,waiting:t,share:Math.floor(xn/t)}}function da(e,t,r){e.chars-=r*t*e.share}var uc=`this page reached its budget for module rows (${C(xn)} characters)`;function pa(e,t,r){return`#${encodeURIComponent(e)}/${t}/${encodeURIComponent(r)}`}var pr=e=>`<span class="mr-none" aria-hidden="true">\u2014</span>${F(e)}`;function pc(e){let t=ut.filter(r=>e[r]>0).map(r=>`<span class="c-${r}">${J(ne[r])}${C(e[r])}${F(` ${Le[r]}`)}</span>`);return t.length===0?'<span class="mr-none">0</span>':`<span class="mr-tally">${t.join(" ")}</span>`}function Mt(e){if(!e.status)return"";let t=e.bump??e.status,r=e.bump?kn[e.bump]:cc[e.status];return`<span class="mb mb-${t}">${J(r)}</span>`}var Oe=(e,t="")=>`<code${t?` class="${t}"`:""}>${J(e)}</code>`;function fc(e,t){let r=new gt(e,o=>({key:o,own:void 0,first:void 0}));for(let o of t){if(o.module.length>=4096)continue;let s=Nr(o.module);if(!s||s.length===0)continue;let a=s.join(".");r.walk(s,i=>{i.first??=o.id,i.key===a&&o.module===Fe(a)&&(i.own??=o.id)})}let n=new Map;for(let[o,s]of r.values){let a=s.own??s.first;a!==void 0&&n.set(o,a)}return n}function hc(e){let t=[],r=[];return e.forEach((n,o)=>{let s=n.key.split("."),a=i=>i.names.length<s.length&&i.names.every((l,d)=>s[d]===l);for(;r.length>0&&!a(r[r.length-1]);)r.pop();t.push(r.length>0?r[r.length-1].index:void 0),r.push({names:s,index:o})}),t}function gc(e,t){let r=e.rows[t],n=e.parents[t],o=Fe(r.key),s=n===void 0?"":`${Fe(e.rows[n].key)}.`,a=o.slice(s.length),i=`<span class="mr-anc">${J(s)}</span><span class="mr-own">${J(a)}</span>`,l=e.targets.get(r.key),d=l?`<a class="mr-addr js-jump" href="${J(pa(e.ws.slug,"changes",l))}">${i}${F(" (open in Changes)")}</a>`:`<span class="mr-addr">${i}</span>`,u=e.ws.modules,c=[];return!r.installed&&!r.call?c.push("only in the base modules.json"):r.installed?!r.call&&u.configuration&&c.push(u.configCut?"not in the part of the plan's configuration read":"not in the plan's configuration"):c.push("not in modules.json"),r.call?.long&&c.push(`its configuration source or constraint is over ${C(4096)} characters, not shown`),`<th scope="row" class="mr-mod">${e.depths[t]>0?'<span class="mr-tree" aria-hidden="true">\u2514</span>':""}${d}`+c.map(p=>`<span class="mr-note">${J(p)}</span>`).join("")+"</th>"}function mc(e){let t=Ir(e);if(!t)return`<td class="mr-src">${pr("no source")}</td>`;let r=[];return e.form&&r.push(`<span class="mr-form">${F("form: ")}${J(e.form)}</span>`),e.ref!==void 0&&r.push(`<span class="mr-ref">ref ${Oe(e.ref)}</span>`),t.from!=="configuration"&&r.push(`<span class="mr-from">${t.from==="base"?"from the base modules.json":"from modules.json"}</span>`),`<td class="mr-src">${Oe(t.text,"mr-code")}${r.length>0?`<span class="mr-meta">${r.join("")}</span>`:""}</td>`}function bc(e){let t=e.base,r=t?.version!==void 0?Oe(t.version):'<span class="mr-none">no version</span>',n=[];switch(e.status){case void 0:n.push(t?`${r}<span class="mr-note">not compared: not in modules.json</span>`:pr("not compared"));break;case"added":n.push(`${Mt(e)}<span class="mr-note">not in base</span>`);break;case"ref-changed":n.push(e.baseRef!==void 0?`<span class="mr-ref">ref ${Oe(e.baseRef)}</span>`:"",Mt(e));break;case"source-changed":n.push(`<span class="mr-bsrc">base source ${Oe(t.source)}</span>`,r,Mt(e));break;default:n.push(r,Mt(e))}return`<td class="mr-base">${n.filter(o=>o!=="").join(" ")}</td>`}function vc(e,t){let r=e.rows[t],n=e.ws.modules.base,o=ca(r),s=Math.min(e.depths[t],ic),a=e.parents[t],i=r.installed?r.installed.version!==void 0?Oe(r.installed.version,"mr-ver"):'<span class="mr-none">no version in modules.json</span>':pr("not in modules.json");return[`<tr class="mr${s>0?` mr-d${s}`:""}"${o.length>0?` data-mf="${o.join(" ")}"`:""}${a!==void 0?` data-mp="${a}"`:""}>`,gc(e,t),mc(r),`<td class="mr-con">${r.call?.constraint!==void 0?Oe(r.call.constraint):pr("none")}</td>`,`<td class="mr-v">${i}</td>`,n?bc(r):"",`<td class="mr-res">${pc(r.changing)}</td>`,"</tr>"].join("")}function fa(e){let t=e.resourcesTruncated;return t?` (of the ${C(t.shown)} resources this report lists; the plan changes ${C(t.total)})`:""}function fr(e){return e.total-(e.baseOnly??0)}var wc=e=>e.installed!==void 0||e.call!==void 0;function yc(e){let t=e.modules,r=fr(t),n=t.rows.filter(wc),o=new Map,s=0;for(let d of n)d.form?o.set(d.form,(o.get(d.form)??0)+1):s+=1;let a=["registry","git","local","other"].filter(d=>o.has(d)).map(d=>`${C(o.get(d))} ${d}`);s>0&&a.push(`${C(s)} without a source`);let i=`<b>${C(r)}</b> ${r===1?"module":"modules"}${r>n.length?`; of the ${C(n.length)} listed`:""}`,l=a.length>0?`${i}: ${a.join(" \xB7 ")}`:i;if(t.baseOnly&&(l+=`, and ${C(t.baseOnly)} only in base`),t.base){let d=t.rows.filter(c=>c.status!==void 0&&c.status!=="same").length,u=t.rows.filter(Lt).length;l+=` \xB7 <b>${C(d)}</b> changed vs base, ${D(u,"major version change")}`}return`<p class="mt-sum">${l}</p>`}function xc(e){let t=e.rows.filter(Lt);if(t.length===0)return"";let r=t.slice(0,la).map(o=>{let s=Oo(o.changing),a=e.targets.get(o.key),i=Fe(o.key),l=Ro(o.installed);return["<li>",`<code class="mt-addr">${J(i)}</code>`,`<span class="mt-ver">${Oe(o.base.version)}<span aria-hidden="true"> \u2192 </span>${F(" to ")}${Oe(o.installed.version)}</span>`,Mt(o),`<span class="mt-n">${J(`${D(s,"resource")} changing${fa(e.ws)}`)}</span>`,a?`<a class="icon-btn js-jump" href="${J(pa(e.ws.slug,"changes",a))}">Open in Changes${F(` for ${i}`)}</a>`:"",l?`<a class="icon-btn" href="${J(l)}" rel="noopener noreferrer">Registry page${F(` for ${i} ${o.installed.version}`)}</a>`:"","</li>"].join("")}),n=t.length-la;return['<div class="banner danger mt-major">',`<strong>${t.length===1?"Major version change":`${C(t.length)} major version changes`}</strong>`,`<ul class="mt-major-l">${r.join("")}</ul>`,n>0?`<p class="mt-more">${J(`${C(n)} more in the table, marked major.`)}</p>`:"","</div>"].join("")}function kc(e,t){let r=e.modules,n=[];if(r.configuration||n.push("The plan has no configuration block, so no module call is read from it: sources come from modules.json, and no constraint is shown."),r.configCut&&n.push(`The plan's configuration was read to ${Mr} levels of nested module calls and ${C(Lr)} calls; a module past that is marked as not in the part read.`),r.oddCalls&&n.push(`${C(r.oddCalls)} ${r.oddCalls===1?"entry":"entries"} of the configuration's module_calls not listed: a name terraform does not allow, or not an object.`),r.testEntries){let o=r.testEntries;n.push(`${C(o)} \`modules.json\` ${o===1?"entry with a":"entries with"} \`test.\u2026\` ${o===1?"key":"keys"} left out (written for \`terraform test\` runs).`)}if(r.oddEntries){let o=r.oddEntries;n.push(`${C(o)} \`modules.json\` ${o===1?"entry":"entries"} left out: ${o===1?"its key is":"their keys are"} not module call names joined by dots.`)}return r.total>r.rows.length&&n.push(`Showing ${C(r.rows.length)} of ${C(r.total)} rows, in module path order; the rest are only counted.`),t<r.rows.length&&n.push(`${D(r.rows.length-t,"more module row")} not drawn: ${uc}.`),n.map(o=>`<div class="banner">${ha(o)}</div>`).join("")}function ha(e){return e.split("`").map((t,r)=>r%2===1?`<code>${J(t)}</code>`:J(t)).join("")}function $c(e){let t=e.modules,r=[["Module","a key of `modules.json`, which `terraform init` writes in `.terraform/modules/`, as a module address. A module call of the plan's configuration (`configuration.root_module.module_calls`, and the calls nested in each module) that `modules.json` has no key for is listed too"+(t.base?", and so is a key only the base `modules.json` has, as removed. The count of modules leaves out those only in base; the All filter lists them. ":". ")+(t.configuration?"An entry whose key starts with `test.` is left out, unless the plan's configuration has a module call at that path (a module call may be named `test`): `terraform init` writes those for `terraform test` runs.":"Without the plan's configuration, entries whose key starts with `test.` are left out: `terraform init` writes those for `terraform test` runs, and a module call named `test` cannot be told from them.")+" An entry whose key is not module call names joined by dots is left out too. A note above the table counts both, when there are any"+(t.base?"; in the base `modules.json`, such entries are left out the same way, without a count.":".")],["Source","as written in the plan's configuration; for a module not in it, `modules.json`'s `Source`, which terraform may have written in another form."],["Form","by the source's syntax alone: local starts with `./` or `../`; git starts with `git::`, `git@`, `github.com/` or `bitbucket.org/`; registry is `<namespace>/<name>/<provider>`, optionally after a hostname and before `//<subdirectory>`; anything else is other."],["ref","the value of the one `ref=` argument in a git source's query string, as written. A git reference, never read as a version."],["Constraint","the call's `version_constraint` in the plan's configuration, as written."],["Version","`modules.json`'s `Version` for the key, as written, or no version in modules.json when its entry has none. No version lists those modules; a git source's `ref` is not a `Version`."]];return t.base&&r.push(["On base","the same key in the base `modules.json` given at generation time. Its `Source` and `Version` are compared with this `modules.json`'s, as text: same; version changed; source changed; ref changed, when the sources differ only in their `ref=` value; added, when the base has no such key; removed, when only the base has it and the plan's configuration has no such call."],["major, minor, patch","the first of MAJOR.MINOR.PATCH that differs, when both versions are strict semver (an optional v, then MAJOR.MINOR.PATCH, with an optional -pre-release and +build); down when the new number is lower. Any other version change has no class; a ref is never classed."]),r.push(["Resources changing",`resources in this report's Changes tab whose module address is this module's, one of its instances (\`module.a[0]\`, \`module.a["k"]\`), or a module nested in either, counted by action${fa(e)}.`],["Open in Changes","opens the module's group in the Changes tab; for a module whose resources are all in instances or nested modules, the first of their groups."],["Registry page","the module's page on `registry.terraform.io`, built from `modules.json`'s `Source` and `Version` alone, only when that `Source` is exactly `registry.terraform.io/<namespace>/<name>/<provider>` (no other host, no subdirectory) and that `Version` strict semver: `https://registry.terraform.io/modules/<namespace>/<name>/<provider>/<version>`, without a leading v."]),`<ul class="mt-foot">${r.map(([n,o])=>`<li><b>${J(n)}:</b> ${ha(o)}</li>`).join("")}</ul>`}function Sc(e,t){let r=e.modules.rows,n=hc(r),o=[];n.forEach(a=>o.push(a===void 0?0:o[a]+1));let s=fc(r.map(a=>a.key),t);return{facts:{ws:e,rows:r,parents:n,depths:o,targets:s},drawn:[]}}function ga(e,t){for(;e.drawn.length<e.facts.rows.length;){let r=vc(e.facts,e.drawn.length);if(r.length>t.chars)break;t.chars-=r.length,e.drawn.push(r)}}function Ac(e,t){t.waiting=Math.max(0,t.waiting-1);let r=t.waiting;da(t,r,1),ga(e,t),da(t,r,-1)}function Cc(e){let{ws:t}=e.facts,r=t.modules,n=e.facts.rows.slice(0,e.drawn.length),o=new Map;for(let d of n)for(let u of ca(d))o.set(u,(o.get(u)??0)+1);let s=(d,u,c,p)=>`<button type="button" class="pill" data-mf-f="${d}" aria-pressed="${p}">${J(u)}<span class="n">${C(c)}</span></button>`,a=lc.filter(d=>d==="unversioned"?(o.get(d)??0)>0:r.base),i=`Modules of ${t.label}`,l=n.length>0?'<div class="mt-tools dv-js"><div class="pills mt-bar" role="group" aria-label="Filter modules">'+s("all","All",n.length,!0)+a.map(d=>s(d,dc[d],o.get(d)??0,!1)).join("")+'</div><span class="seg" role="group" aria-label="Module layout"><button type="button" data-mv="tree" aria-pressed="true">Tree</button><button type="button" data-mv="flat" aria-pressed="false">Flat</button></span></div>':"";return['<section class="block">',`<h2>Modules (${C(fr(r))})</h2>`,yc(t),xc(e.facts),kc(t,e.drawn.length),l,`<div class="mt-scroll" role="region" tabindex="0" aria-label="${J(i)}">`,'<table class="mt-table">',`<caption class="sr">${J(i)}</caption>`,"<thead><tr>",'<th scope="col">Module</th><th scope="col">Source</th><th scope="col">Constraint</th><th scope="col">Version</th>',r.base?'<th scope="col">On base</th>':"",'<th scope="col">Resources changing</th>',"</tr></thead>",`<tbody>${e.drawn.join("")}</tbody></table></div>`,'<p class="mt-none" hidden>No module listed here matches this filter.</p>','<div class="sr mt-live" role="status"></div>',$c(t),"</section>"].join("")}function ma(e,t){let r=e.map(n=>Sc(n.ws,n.groups));for(let n of r)Ac(n,t);for(let n of r)ga(n,t);return r.map(Cc)}var _=ae,ba=100,Mn=500,Tn=2e4,va=12,Tc=60,Rc=40,Rn=200,Oc=2e4,Ec=2e5,Ta=300,Ra=3e4,On=5e4,En=3e6,_n=6e6,_c=4e3,jc=64,gr=`nested deeper than ${64} levels`,wa={delete:0,replace:1,forget:2,update:3,create:4,read:5,"no-op":6};function Oa(e,t){let r=new Map,n=s=>{let a=r.get(s)??1,i=a===1?s:`${s}-${a}`;for(;t.has(i);)i=`${s}-${++a}`;return t.add(i),r.set(s,a+1),i},o=s=>{let a=s.replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,jc);return`${e.slug}--output${a?`-${a}`:""}`};return[...e.outputs.map(s=>{let a=n(o(s.name)),i=s.sensitive&&s.unmasked!==!0;return{name:s.name,action:s.action,sensitive:s.sensitive,masked:i,change:s,id:a,heading:n(`${a}-h`)}}),...(e.unchangedOutputs?.outputs??[]).map(s=>({name:s.name,action:"no-op",sensitive:s.sensitive,masked:s.sensitive&&s.unmasked!==!0,unchanged:s,id:n(o(s.name))}))]}function Ln(e){return{beforeSensitive:e.sensitive,afterSensitive:e.sensitive,...e.unmasked===!0?{unmasked:!0}:{}}}function Nt(e){return e.action==="create"?{before:void 0,after:e.after??null}:e.action==="delete"?{before:e.before??null,after:void 0}:{before:e.before??null,after:e.after??null}}function Mc(e){return e.tooDeep===!0||et(e.before)||et(e.after)}function $n(e,t){return typeof t=="number"?Array.isArray(e)&&t<e.length?e[t]:void 0:z(e)&&Object.hasOwn(e,t)?e[t]:void 0}function hr(e,t){return typeof t=="number"?Array.isArray(e)&&t<e.length:z(e)&&Object.hasOwn(e,t)}var jn=(e,t)=>e<t?-1:e>t?1:0;function Lc(e){let{before:t,after:r}=Nt(e),n=[t,r].filter(c=>c!==void 0).map(c=>be(c));if(n.some(c=>c!==n[0])||n[0]!=="object"&&n[0]!=="array")return;let o=n[0],s=e.afterUnknown,a,i=0,l=[0,0];if(o==="array"){l[0]=Array.isArray(t)?t.length:0,l[1]=Array.isArray(r)?r.length:0,i=Math.min(l[0],l[1]);let c=Math.max(l[0],l[1]);a=Array.from({length:c},(p,f)=>f)}else{let c=new Set;for(let p of[t,r])if(z(p))for(let f of Object.keys(p))c.add(f);if(z(s))for(let p of Object.keys(s))c.add(p);a=[...c].sort(jn)}let d={changed:0,added:0,removed:0,unknown:0,partly:0,same:0},u=a.map(c=>{let p=$n(t,c),f=$n(r,c),g=$n(s,c),h;return g===!0?h="unknown":!hr(t,c)&&hr(r,c)?h=ie(g)?"partly":"added":hr(t,c)&&!hr(r,c)?h="removed":ie(g)?h="partly":h=$e(p,f)?"same":"changed",d[h]++,{key:c,status:h,before:p,after:f,shadow:g}});return{flags:Ln(e),container:o,keys:u,counts:d,common:i,lengths:l}}function mr(e){return`Terraform plans ${e==="update"?"an update":"this change"}; before and after read as the same JSON value in this report.`}function Nc(e,t,r){let n=e.filter(([o])=>o>0);return n.length===0?mr(r):n.map(([o,s],a)=>a===0?`${D(o,t)} ${s}`:`${C(o)} ${s}`).join(", ")}function Ic(e,t){let r=e.counts;return Nc([[r.changed,"changed"],[r.added,"added"],[r.removed,"removed"],[r.unknown,"known after apply"],[r.partly,"partly known after apply"]],"key",t)}function Pc(e,t){let r=e.counts,n=[];r.changed>0&&n.push(`${C(r.changed)} of ${D(e.common,"position")} differ${r.changed===1?"s":""}`);let o=(s,a)=>{s>0&&n.push(n.length===0?`${D(s,"item")} ${a}`:`${C(s)} ${a}`)};return o(r.added,"added at the end"),o(r.removed,"removed from the end"),o(r.unknown,"known after apply"),o(r.partly,"partly known after apply"),n.length===0?mr(t):n.join(", ")}function ya(e){if(typeof e=="string")return e.length<=Rc&&!e.includes(`
`)?JSON.stringify(e):void 0;if(typeof e=="number")return nn(e);if(typeof e=="boolean"||e===null)return String(e)}function xa(e){let t=1;for(let r=e.indexOf(`
`);r!==-1;r=e.indexOf(`
`,r+1))t++;return t}function ka(e,t){return t?vt(be(e)):wt(e)}function Dc(e,t,r){let n=e.change;if(!n)return e.masked?Ce:"no change";if(e.masked)return Ce;if(n.unknown)return n.action==="create"?Ae:`\u2192 ${Ae}`;let o=n.afterUnknown!==void 0;if(n.action==="create")return o?"new output, partly known after apply":"new output";if(n.action==="delete")return"output removed";if(r)return`${gr}: not compared`;let{before:s,after:a}=Nt(n),i=s??null,l=a??null;if(t)return t.container==="object"?Ic(t,n.action):Pc(t,n.action);if(be(i)!==be(l))return`${wt(i)} \u2192 ${o?"partly known after apply":wt(l)}`;if($e(i,l))return mr(n.action);let d=ya(i),u=ya(l);return d!==void 0&&u!==void 0?`${d} \u2192 ${u}`:typeof i=="string"&&typeof l=="string"&&(i.includes(`
`)||l.includes(`
`))?`string changed, ${C(xa(i))} \u2192 ${D(xa(l),"line")}`:`${vt(be(l))} changed`}function $a(e,t,r=!1){let n=c=>`<code class="ty">${_(r?Qo(c):c)}</code>`;if(e.masked)return"sensitive";let o=e.unchanged;if(o)return o.type?n(o.type):o.kind?_(vt(o.kind,o.count)):"";let s=e.change,{before:a,after:i}=Nt(s),l=s.afterUnknown!==void 0,d=s.unknown?_(Ae):l?_("partly known after apply"):s.type?n(s.type):_(ka(i??null,t));if(s.action==="create")return d;let u=s.priorType?n(s.priorType):_(ka(a??null,t));if(s.action==="delete")return u;if(!s.unknown&&!l){if(s.type&&s.priorType){if(s.type===s.priorType)return d}else if(be(a??null)===be(i??null))return d}return r&&u===d?d:`${u} \u2192 ${d}`}function Uc(e,t){if(e.masked)return{why:"sensitive"};let r=e.unchanged;if(r)return r.size!==void 0?{bytes:r.size}:{why:"not recorded"};let n=e.change;if(n.unknown)return{why:"known after apply"};if(t)return{why:gr};if(n.afterUnknown!==void 0)return{why:"partly known after apply"};let o=n.action==="delete"?n.before:n.after;return o===void 0?{why:"not recorded"}:{bytes:tt(o)}}function Ea(e){return e.sensitive&&!e.masked?Ct:""}function _a(e){return e==="no-op"?'<span class="tag tag-no-op">no change</span>':`<span class="tag tag-${e}">${_(ne[e])} ${_(Ne[e])}</span>`}function ja(e=1){let t=Math.max(1,e),r=n=>Math.floor(n/t);return{long:{rows:On,chars:En},rows:Tn,chars:_n,waiting:t,share:{long:{rows:r(On),chars:r(En)},rows:r(Tn),chars:r(_n)}}}function Sa(e,t,r){let n=r*t;e.long.rows-=n*e.share.long.rows,e.long.chars-=n*e.share.long.chars,e.rows-=n*e.share.rows,e.chars-=n*e.share.chars}var Aa=e=>e.rows<=0||e.chars<=0,De=`this page reached its budget for outputs (${C(_n)} characters)`;function Ma(e){let t=e.page.chars<=0?`No line diff: ${De} before this one.`:Aa(e.page.long)?`No line diff: this page reached its budget for long values in outputs (${C(On)} lines, ${C(En)} characters) before this one.`:Aa(e.long)?`No line diff: this output reached its budget for long values (${C(Ta)} lines, ${C(Ra)} characters) before this one.`:void 0;return t===void 0?void 0:`<p class="lv-note">${_(t)}</p>`}function Ca(e){if(e==null||typeof e!="object")return;let t=tt(e);return t>Oc?`${wt(e)}, ${We(t)} as JSON: too large for a row`:void 0}function La(e,t,r,n){let o=[Ca(e.before),e.unknown?void 0:Ca(e.after)];if(o[0]!==void 0||o[1]!==void 0){let i=o[0]??Y(e.before),l=e.unknown?Ae:o[1]??Y(e.after),d=e.unknown||o[1]!==void 0,u=e.kind==="add"?we(l,"val-after",d):e.kind==="remove"?we(i,"val-before",o[0]!==void 0):`${we(i,"val-before",o[0]!==void 0)}<span class="arrow">\u2192</span>${we(l,"val-after",d)}`;return`<div class="dl ${Ie(e)}"><span class="dl-g">${_(ve(e))}</span><div class="dl-body"><span class="dl-p">${t}</span>${st(e)}<span class="dl-eq">=</span>${u}</div></div>`}let s=ir(e),a=[r.long,r.page.long];if(s){let i=Ma(r);return i?_t(e,!1,t,a,i):`<div class="dl ${Ie(e)} dl-lv">${jt(e,s,a,ve(e),t,n)}</div>`}return _t(e,!1,t,a)}var Bc=2e3,Na='<span class="dl-pp">value</span>';function zc(e,t,r){let{before:n,after:o}=Nt(e),s={path:"value",segments:["value"],kind:e.action==="create"?"add":e.action==="delete"?"remove":"update",before:n,after:e.unknown?void 0:o,...Ln(e),unknown:e.unknown,...e.afterUnknown!==void 0?{partlyUnknown:!0}:{},forcesReplacement:!1};t.rows--,t.page.rows--;let a=La(s,Na,t,r);return a.length<=t.page.chars?a:`<p class="hidden-note">${_(`# The value's row is not shown: ${De}.`)}</p>`}function Ia(e){if(e.page.chars<=0)return De;if(e.page.rows<=0)return`this page reached its budget of ${C(Tn)} rows for output details`;if(e.rows<=0)return`this output reached its budget of ${C(Mn)} rows`}function Fc(e,t,r){let n=typeof e.key=="number"?String(e.key):e.key,o=c=>c===void 0?{}:{[n]:c},s=Math.min(r.rows,r.page.rows),a=Wt(o(e.before),o(e.after),e.shadow===void 0?{}:{[n]:e.shadow},!1,!1,{maxAttrs:Math.max(1,s)}),i=Z([e.key]),l="",d=0,u;for(let c of a.attrs){let p=typeof e.key=="number"?[e.key,...c.segments.slice(1)]:c.segments,f=typeof e.key=="number"?Z(p):c.path,g=Q(f,Rn),h=f.length<=Rn&&f.length>i.length&&f.startsWith(i)?`<span class="dl-pp">${_(i)}</span>${_(f.slice(i.length))}`:_(g),b=La({...c,...t,segments:p,path:g},h,r);if(l.length+b.length+Bc>r.page.chars){u=De;break}l+=b,d++}return r.rows-=d,r.page.rows-=d,u===void 0&&a.truncated&&(u=Ia(r)??`this output reached its budget of ${C(Mn)} rows`),{html:l,rows:d,...u!==void 0?{cut:u}:{}}}var Hc={changed:"~",added:"+",removed:"-",unknown:"~",partly:"~"};function qc(e,t,r,n){if(e.status==="added")return n?"new position":"new key";if(e.status==="removed")return n?"removed position":"removed key";if(e.status==="unknown")return Ae;let o=`${C(t)}${r?"+":""} changed`;return e.status==="partly"?`${o}, partly known after apply`:o}function Wc(e){let t=e.counts;return[D(e.keys.length,e.container==="object"?"key":"position"),...[[t.changed,e.container==="object"?"changed":"differ"],[t.added,"added"],[t.removed,"removed"],[t.unknown,"known after apply"],[t.partly,"partly known after apply"],[t.same,"unchanged"]].filter(([n])=>n>0).map(([n,o])=>`${C(n)} ${o}`)].join(" \xB7 ")}function Vc(e,t){let r=[],n=e.keys.filter(d=>d.status!=="same"),o=e.container==="array",s=0,a;for(let d of n){if(a=s>=ba?`this view draws at most ${C(ba)}`:Ia(t),a!==void 0)break;let u=Fc(d,e.flags,t);if(u.rows===0&&u.cut!==void 0){a=u.cut;break}let c=d.status,p=u.rows===1&&u.cut===void 0?u.html:`<details class="nb os-k os-${c}" open><summary><span class="os-g">${_(Hc[c])}</span><span class="nb-name">${_(Q(Z([d.key]),Rn))}</span><span class="nb-n">${_(qc(d,u.rows,u.cut!==void 0,o))}</span></summary><div class="nb-body">${u.html}${u.cut!==void 0?`<div class="hidden-note">${_(`# more rows under this ${o?"position":"key"} not shown: ${u.cut}`)}</div>`:""}</div></details>`;t.page.chars-=p.length,r.push(p),s++}let i=a===void 0?void 0:`# ${D(n.length-s,`more ${o?"changed position":"changed key"}`)} not shown: ${a}.`,l=e.keys.filter(d=>d.status==="same");if(l.length>0){let d=l.slice(0,va).map(c=>Q(Z([c.key]),Tc)),u=l.length>va?", \u2026":"";r.push(`<p class="os-un">${_(`${C(l.length)} unchanged: ${d.join(", ")}${u}`)}</p>`)}return{html:r.join(""),...i!==void 0?{stopped:i}:{}}}var Pe=e=>`<p class="od-note">${_(e)}</p>`;function Kc(e,t,r){let n=b=>({html:b,drawn:!1});if(e.unknown)return n(Pe("The value after apply is not known yet, so there is nothing to compare."));if(e.afterUnknown!==void 0)return n(Pe("No line diff: parts of the value after apply are not known yet, and the plan leaves them out of it. Structure marks them."));let{before:o,after:s}=Nt(e),a=[["before",o],["after",s]].filter(([,b])=>b!==void 0),i=a.map(([,b])=>tt(b));if(i.some(b=>b>Et))return n(Pe(`No line diff: the value is ${We(Math.max(...i))} as JSON, over the ${We(Et)} a line diff takes.`));let l=Ma(t);if(l)return n(l);let d=[];for(let b=0;b<a.length;b++){let x=Os(a[b][1],{lines:Ec,chars:Et});if(!x)return n(Pe("No line diff: the value runs to too many lines to format."));d.push({text:"",lines:x,finalNewline:!1,eol:"none",bytes:i[b]})}let u=d.length===2,c={format:"json",sameJson:!1,origin:"value",...a[0][0]==="before"?{before:d[0]}:{},...u?{after:d[1]}:a[0][0]==="after"?{after:d[0]}:{}},p={path:"value",segments:["value"],kind:u?"update":a[0][0]==="after"?"add":"remove",before:o,after:s,...Ln(e),unknown:!1,forcesReplacement:!1},h=`${u&&d[0].lines.length===d[1].lines.length&&d[0].lines.every((b,x)=>b===d[1].lines[x])?Pe(mr(e.action)):""}<div class="dl ${Ie(p)} dl-lv">${jt(p,c,[t.long,t.page.long],ve(p),Na,r)}</div>`;return h.length>t.page.chars?n(Pe(`No line diff: ${De} before this one.`)):{html:h,drawn:!0}}function Jc(e){let t=e.change,r=t!==void 0&&!e.masked&&Mc(t),n=t&&!e.masked&&!t.unknown&&!r?Lc(t):void 0;return{entry:e,deep:r,split:n,size:Uc(e,r),summary:Dc(e,n,r),type:e.change?$a(e,r):"",shortType:$a(e,r,!0)}}function Gc(e,t){let{entry:r}=e,n=r.change,o=r.heading,s=['<div class="od-head">',`<h3 class="od-name" id="${_(o)}" tabindex="-1">${F("Output ")}${_(r.name)}</h3>`,_a(r.action),Ea(r),e.type?`<span class="od-ty">${e.type}</span>`:"",e.size.bytes!==void 0?`<span class="od-chip">${_(We(e.size.bytes))}${F(" as JSON")}</span>`:"","</div>"].join(""),a=t.page.chars,i;if(r.masked)i=`<div class="od-v od-vn">${Pe(`${Ce} Terraform marks this output sensitive, so the report holds nothing of its value: no size, shape or comparison.`)}</div>`;else if(e.deep)i=`<div class="od-v od-vn">${Pe(`The value is ${gr}: not compared, measured or counted. A report keeps no value that deep.`)}</div>`;else{let l,d;if(e.split){let p=Vc(e.split,t);l=`<p class="od-sum">${_(Wc(e.split))}</p>${p.html}`,d=p.stopped}else l=`<p class="od-sum">${_(e.summary)}</p>${zc(n,t,o)}`;t.page.chars=a-s.length-l.length;let u=Kc(n,t,o),c=d===void 0?"":`<p class="hidden-note">${_(`${d}${u.drawn?" See Raw JSON.":""}`)}</p>`;i=`<div class="od-v od-vs"><div class="od-vh">Structure</div>${l}${c}</div><div class="od-v od-vr"><div class="od-vh">Raw JSON</div>${u.html}</div>`}return`<section class="od" id="${_(r.id)}" aria-labelledby="${_(o)}">${s}${i}</section>`}function Sn(e,t){let r=Array.from({length:e},(o,s)=>s).sort((o,s)=>t(o,s)||o-s),n=new Array(e);return r.forEach((o,s)=>n[o]=s),n}function Yc(e,t){let r=e.map(o=>o.name.toLowerCase()),n=(o,s)=>jn(r[o],r[s])||jn(e[o].name,e[s].name);return{size:Sn(e.length,(o,s)=>{let a=t[o],i=t[s];return a===void 0||i===void 0?a===i?n(o,s):a===void 0?1:-1:i-a||n(o,s)}),name:Sn(e.length,n),change:Sn(e.length,(o,s)=>wa[e[o].action]-wa[e[s].action]||n(o,s))}}function An(e,t,r,n){return`<th scope="col" class="oc-${e}" data-os-col="${r}"${r!==n?"":r==="size"?' aria-sort="descending"':r==="name"?' aria-sort="ascending"':' aria-sort="other"'}><button type="button" class="ot-sort dv-js" data-os="${r}">${_(t)}</button><span class="ot-nojs">${_(t)}</span></th>`}function Cn(e,t,r,n,o){let{entry:s,size:a,summary:i,shortType:l}=t,d=`${s.sensitive?' data-sens="1"':""}${s.action==="no-op"?' data-noop="1"':""}`,u=a.bytes!==void 0?_(We(a.bytes)):`<span aria-hidden="true">\u2014</span>${F(`no size: ${a.why??""}`)}`,c=o?` data-od="${_(s.id)}"`:` id="${_(s.id)}"`,p=o?`<a class="or-link" href="#${_(encodeURIComponent(e.slug))}/outputs/${_(encodeURIComponent(s.id))}">${_(s.name)}</a>`:`<span class="or-nm">${_(s.name)}</span>`,f=s.change&&!o?`<span class="or-nd">No detail: ${_(De)}.</span>`:"";return`<tr class="or"${c} data-rs="${r.size[n]}" data-rn="${r.name[n]}" data-rc="${r.change[n]}"${d}><th scope="row" class="or-name">${p}${Ea(s)}${l?`<span class="or-ty">${l}</span>`:""}</th><td class="or-act">${_a(s.action)}</td><td class="or-size">${u}</td><td class="or-sum">${_(i)}${f}</td></tr>`}function Pa(e,t,r){r.waiting=Math.max(0,r.waiting-1);let n=r.waiting;Sa(r,n,1);let o=r.chars,s=t.map(Jc),a=Yc(t,s.map(v=>v.size.bytes)),i=s.map((v,L)=>L).sort((v,L)=>a.size[v]-a.size[L]),l=[];for(let v of i){let L=Math.max(Cn(e,s[v],a,v,!1).length,s[v].entry.change?Cn(e,s[v],a,v,!0).length:0);if(L>r.chars)break;r.chars-=L,l.push(v)}let d=new Map;for(let v of l){let L=s[v];if(!L.entry.change||r.chars<_c)continue;let N=r.chars,P=Gc(L,{long:{rows:Ta,chars:Ra},rows:Mn,page:r});r.chars=N-P.length,d.set(v,P)}let u=i.length-l.length,c=l.filter(v=>s[v].entry.change&&!d.has(v)).length,p=e.outputs.length,f=t.length-p,g=l.filter(v=>s[v].entry.sensitive&&s[v].entry.change).length,h=l.some(v=>s[v].entry.sensitive),b=[];f>0&&b.push(`<span class="seg" role="group" aria-label="Outputs shown"><button type="button" data-of="changed" aria-pressed="true">Changed <span class="n">${p}</span></button><button type="button" data-of="all" aria-pressed="false">All <span class="n">${t.length}</span></button></span>`),h&&b.push(`<span class="seg"><button type="button" class="fold-btn js-osens" aria-pressed="false"${g===0?" disabled":""}>Sensitive only <span class="n">${g}</span></button></span>`);let x=b.length>0?`<div class="ot-bar dv-js" role="group" aria-label="Filter outputs">${b.join("")}</div>`:"",m=['<div class="ot-scroll"><table class="ot-table">',`<caption class="sr">${_(`Outputs of ${e.label}`)}</caption>`,"<thead><tr>",An("name","Output","name","size"),An("act","Change","change","size"),An("size","Size (JSON)","size","size"),'<th scope="col" class="oc-sum">Summary</th>',"</tr></thead>",`<tbody>${l.map(v=>Cn(e,s[v],a,v,d.has(v))).join("")}</tbody></table></div>`,'<p class="ot-none" hidden>No output matches these filters.</p>'].join(""),$=e.unchangedOutputs?.total??0,S=[$>f?`<div class="banner">Showing ${C(f)} of ${C($)} unchanged outputs; the rest are only counted.</div>`:"",u>0?`<div class="banner">${_(`${D(u,"more output")} not drawn: ${De}.`)}</div>`:"",c>0?`<div class="banner">${_(`No detail drawn for ${D(c,"changed output")}: ${De}. Their rows still say what changed.`)}</div>`:"",`<p class="panel-note ot-note">Size (JSON) is the value's UTF-8 bytes, written as compact JSON; ${e.unmasked?"a value":"a sensitive value, one"} not known until apply, or one ${gr} has none. A type set as code, like <code class="ty">map(string)</code>, is terraform's own, from the plan; where the plan states none, plain text names the JSON value, like "JSON object \xB7 3 keys". Lists are compared position by position. An output this plan leaves alone is listed with its type and size, never its value${e.unmasked?". A sensitive output is shown like any other, and marked sensitive.":"; a sensitive one by name only."}</p>`].join(""),T=['<div class="od-pane">','<div class="od-bar dv-js">','<span class="seg" role="group" aria-label="Detail view">','<button type="button" data-ov="structure" aria-pressed="true">Structure</button>','<button type="button" data-ov="raw" aria-pressed="false">Raw JSON</button></span>','<span class="od-nav">','<button type="button" class="icon-btn js-ostep" data-step="-1">Previous output <span class="kbd" aria-hidden="true">k</span></button>','<button type="button" class="icon-btn js-ostep" data-step="1">Next output <span class="kbd" aria-hidden="true">j</span></button>','<button type="button" class="icon-btn js-oback">Back to table</button>',"</span></div>",'<p class="od-note od-empty dv-js" hidden>The selected output has no detail: its row is all this page shows of it.</p>',`<div class="od-list">${l.filter(v=>d.has(v)).map(v=>d.get(v)).join("")}</div>`,"</div>"].join(""),O=[x,'<div class="ot-host"><div class="ot">',`<div class="ot-main">${m}${S}</div>`,T,"</div></div>",'<div class="sr ot-live" role="status"></div>'].join("");return r.chars=o-O.length,Sa(r,n,-1),O}var Xc=1024*1024,Da=65535,Fa="tf-diff-viz";function Bn(e){return`<!-- ${e} -->`}var Ha=e=>e.length,Ue=e=>Buffer.byteLength(e,"utf8"),qa={comment:Ha,job:Ue,check:Ue},Zc={comment:"a comment",job:"the job summary",check:"a check run"};function it(e,t,r){return e.length>t?!1:r===Ha||e.length*3<=t?!0:r(e)<=t}var Qc=/\r\n|[\n\v\f\r\u0085\u2028\u2029]/g;function xe(e){return e.replace(Qc,"\u23CE")}var Ve="\u2060";function eu(e){return e.replace(/@(?=[0-9A-Za-z])/g,`@${Ve}`).replace(/#(?=[0-9])/g,`#${Ve}`).replace(/GH-(?=[0-9])/gi,`$&${Ve}`).replace(/:(?=\/\/)/g,`:${Ve}`).replace(/www(?=\.)/gi,`$&${Ve}`).replace(/:(?=[0-9A-Za-z_+-]+:)/g,`:${Ve}`).replace(/[0-9A-Fa-f]{7,}/g,t=>t.replace(/[0-9A-Fa-f]{6}(?=[0-9A-Fa-f])/g,`$&${Ve}`))}var tu={"&":"&amp;","<":"&lt;",">":"&gt;","\\":"&#92;","`":"&#96;","*":"&#42;",_:"&#95;","[":"&#91;","]":"&#93;","~":"&#126;",$:"&#36;","#":"&#35;","|":"\\|"},ru={html:/[&<>]/g,cell:/[&<>\\`*\[\]~$|]|(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu,inline:/[&<>\\`*\[\]~$#]|(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu};function zn(e,t){return eu(xe(e)).replace(ru[t],r=>tu[r]??r)}var Ua=new WeakMap;function Fn(e,t){let r=Ua.get(e);return r?.label!==e.label&&Ua.set(e,r={label:e.label,text:{}}),r.text[t]??=zn(e.label,t)}function Hn(e){let t=0;for(let r of e.match(/`+/g)??[])t=Math.max(t,r.length);return t}function Pt(e){let t=xe(e),r="`".repeat(Hn(t)+1),n=t.startsWith("`")||t.endsWith("`")?" ":"";return`${r}${n}${t}${n}${r}`}function ke(e){let t=zt.filter(r=>r!=="read"&&e[r]>0).map(r=>`${e[r]} ${Le[r]}`);return t.length>0?t.join(", "):"no changes"}function qn(e){return e.errored?"\u274C":re(e.counts)>0?"\u26A0\uFE0F":ue(e.counts)>0?"\u{1F4DD}":"\u2705"}function Wn(e){let t=ve(e);return t==="~"?"!":t}function Vn(e,t=xe){let r=[`${ne[e.action]} ${e.action}`,t(e.address)];return e.action==="replace"&&r.push(e.createBeforeDestroy?"(create before destroy)":"(destroy then create)"),e.importId&&r.push(`(import ${t(e.importId)})`),e.previousAddress&&r.push(`(moved from ${t(e.previousAddress)})`),`@@ ${r.join("  ")} @@`}function Ba(e,t){let r=[Vn(e)],n=Ts(e.actionReason);if(n&&r.push(`# ${xe(n)}`),t){for(let o of e.attrs){let s=xe(Qt(o,{maxLength:160})),a=o.forcesReplacement?"  # forces replacement":"";r.push(`${Wn(o)} ${xe(o.path)} = ${s}${a}`)}e.unchangedCount>0&&r.push(`# (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)`),e.attrsTruncated&&r.push("# attribute list truncated")}return r.join(`
`)}var Kn=e=>"`".repeat(Math.max(3,e+1));function Nn(e){if(e.trim()==="")return"";let t=Kn(Hn(e));return[`${t}diff`,e,t].join(`
`)}function Dn(e,t,r){if(t==="summary")return"";let n=[],o=Jn(e);if(o.length===0)n.push("_No resource changes._");else{let a=o.map(i=>Ba(i,t==="full"));n.push(Nn(a.join(`

`)))}e.resourcesTruncated&&n.push(`_Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources._`);let s=(e.dataReads??[]).length;if(e.dataReadsInMarkdown&&e.counts.read>s&&n.push(`_Showing ${s} of ${e.counts.read} data source reads._`),t==="full"&&e.outputs.length>0){let a=e.outputs.map(i=>{let l={path:i.name,segments:[i.name],kind:i.action==="create"?"add":i.action==="delete"?"remove":"update",before:i.before,after:i.after,beforeSensitive:i.sensitive,afterSensitive:i.sensitive,unknown:i.unknown,forcesReplacement:!1};return`${Wn(l)} ${xe(i.name)} = ${xe(Qt(l,{maxLength:160}))}`});n.push(`**Outputs**

${Nn(a.join(`
`))}`)}if(t==="full"&&(r.includeDrift??!0)&&e.drift.length>0){let a=e.drift.map(i=>Ba(i,!0));n.push(`**Drift detected outside terraform**

${Nn(a.join(`

`))}`)}return n.filter(Boolean).join(`

`)}function Jn(e){return e.dataReadsInMarkdown?[...e.resources,...e.dataReads??[]]:e.resources}function Wa(e){let t=Math.max(e.resources.length,e.resourcesTruncated?.total??0),r=e.dataReadsInMarkdown?Math.max(e.counts.read,(e.dataReads??[]).length):0;return t+r}function Un(e){return e?`| | Workspace | Add | Change | Replace | Destroy | Report |
|:--:|---|--:|--:|--:|--:|---|`:`| | Workspace | Add | Change | Replace | Destroy |
|:--:|---|--:|--:|--:|--:|`}function Va(e,t){let r=[qn(e),Fn(e,"cell"),String(e.counts.create),String(e.counts.update),String(e.counts.replace),String(e.counts.delete)],n=se(e.reportUrl)?.replace(/\|/g,"%7C");return t&&r.push(n?`[open](${n})`:"\u2013"),`| ${r.join(" | ")} |`}function nu(e){let t=e.workspaces.some(r=>r.reportUrl);return[Un(t),...e.workspaces.map(r=>Va(r,t))].join(`
`)}function Ka(e){let t=re(e.counts)>0?" open":"",r=`${qn(e)} <b>${Fn(e,"html")}</b> \u2014 ${ke(e.counts)}`;return`<details${t}><summary>${r}</summary>`}function Ja(e,t){let r=[`**${ke(e.counts)}.**`],n=re(e.counts);n>0&&r.push(`> [!WARNING]
> ${n} resource${n===1?"":"s"} will be destroyed or replaced.`),e.workspaces.some(s=>s.errored)&&r.push(`> [!CAUTION]
> At least one plan errored, so the diff below may be incomplete.`);let o=t.missingWorkspaces??[];return o.length>0&&r.push(`> [!CAUTION]
> No plan was reported for ${o.map(Pt).join(", ")}. Those jobs most likely failed, so this summary is incomplete.`),r}function Ga(e,t){let r=[];return se(t.runUrl)&&r.push(`[workflow run](${se(t.runUrl)})`),e.meta.sha&&r.push(Pt(e.meta.sha.slice(0,7))),r.push(`updated ${e.generatedAt.replace("T"," ").slice(0,19)} UTC`),`<sub>${r.join(" \xB7 ")} \xB7 generated by tf-diff-viz</sub>`}var Ya="_No terraform plans were found for this run._";function wr(e,t){let r=t==="resources"?"each change is listed without its attributes":"this is a summary",n=e==="job"?"Open the full report for the rest.":"Open the full report or the job summary for the rest.";return`_The full diff is too large for ${Zc[e]}, so ${r}. ${n}_`}function ou(e,t,r,n){let o=r.marker??Fa,s=r.title??"Terraform plan",a=e.workspaces.length>1,i=[];(r.includeMarker??!0)&&i.push(Bn(o)),i.push(`### \u25C8 ${zn(s,"inline")}`,"");let l=r.missingWorkspaces??[];if(e.workspaces.length===0&&l.length===0)return i.push(Ya),i.join(`
`);for(let d of Ja(e,r))i.push(d,"");t==="resources"&&i.push(wr(n,t),""),a&&i.push(nu(e),"");for(let d of e.workspaces){let u=Dn(d,t,r);a?i.push(`${Ka(d)}

${u}

</details>`,""):(se(d.reportUrl)&&i.push(`[Open the full report](${se(d.reportUrl)})`,""),i.push(u,""))}return i.push("---",Ga(e,r)),i.join(`
`)}function Xa(e,t={}){return su(e,t,t.maxLength??Xc-4096,["full","resources"],"job").body}function su(e,t,r,n,o){for(let s of n){let a=ou(e,s,t,o);if(it(a,r,qa[o]))return{body:a,level:s}}return{body:fu(e,t,r,o),level:"summary"}}function au(e,t,r=""){if(e.length<=t)return e;let n=e.startsWith(r)?r.length:0;if(n>t)throw new RangeError(`the comment marker alone is longer than ${t} characters`);let o=Math.max(n,t-1);return o>n&&/[\uD800-\uDBFF]/.test(e.charAt(o-1))&&o--,o===n?e.slice(0,n):`${e.slice(0,o)}\u2026`}var iu=300;function Ee(e){return au(xe(e),iu)}function lu(e){let t=[`${ne[e.action]} ${e.action}`,Ee(e.address)];return e.action==="replace"&&(e.forcesReplacementPaths.length>0&&t.push(`# forces replacement: ${Ee(e.forcesReplacementPaths.join(", "))}`),e.actionReason&&t.push(`# ${Ee(e.actionReason)}`)),t.join("  ")}function du(e){let t={path:e.path,segments:[],kind:e.kind,before:e.before,after:e.after,beforeSensitive:!1,afterSensitive:!1,unknown:!1,forcesReplacement:!1},r=`${D(e.resourceCount,"resource")} in ${D(e.moduleCount,"module")}`;return`${Wn(t)} ${Ee(e.path)} = ${xe(Qt(t,{maxLength:160}))}  # ${r}`}function Gn(e,t){let r=[0],n=[0];for(let o of e)r.push(r[r.length-1]+t(o)),n.push(Math.max(n[n.length-1],Hn(o)));return{lines:e,sum:r,run:n}}function Yn(e,t){return t===0?0:2*Kn(e.run[t]).length+6+e.sum[t]+(t-1)}function Xn(e,t){if(t===0)return"";let r=Kn(e.run[t]);return`${r}diff
${e.lines.slice(0,t).join(`
`)}
${r}`}function br(e){return{size:e.reduce((t,r)=>t+r.size,0)+2*Math.max(0,e.length-1),text:()=>e.map(t=>t.text()).join(`

`)}}function In(e,t,r){if(e.total<=0)return;let n=Math.min(t,e.lines.lines.length),o=e.total-n,s=[{size:e.heading.length,text:()=>e.heading}];if(n>0&&s.push({size:Yn(e.lines,n),text:()=>Xn(e.lines,n)}),o>0){let a=`_+${bt(o)} ${e.more}._`;s.push({size:r(a),text:()=>a})}return br(s)}function cu(e,t){let r=Wa(e);return{open:`<details><summary>All ${D(r,"resource")}</summary>`,lines:Gn(Jn(e).map(n=>Vn(n,Ee)),t),total:r}}function uu(e,t,r){let n=Math.min(t,e.lines.lines.length);if(n===0)return;let o=e.total-n,s=o>0?`_+${D(o,"more resource")}._`:"";return{size:r(e.open)+2+Yn(e.lines,n)+(s?2+s.length:0)+2+10,text:()=>[e.open,Xn(e.lines,n),...s?[s]:[],"</details>"].join(`

`)}}function Pn(e,t,r,n,o){return{heading:`**${e}**`,lines:Gn(t,o),total:r,more:n}}function pu(e,t){let r=e.resources.filter(s=>s.action==="delete"||s.action==="replace"),n=e.modules?.base?e.modules.rows.filter(Lt):[],o=Ka(e);return{ws:e,heading:o,headingSize:t(o),lists:[Pn("Destroyed or replaced",r.map(lu),Math.max(re(e.counts),r.length),"more destroyed or replaced",t),Pn("Repeated changes",e.repeated.map(du),e.repeated.length,"more repeated changes",t),Pn("Major module version changes",n.map(s=>{let a=s.bump==="major-down"?`  # ${kn["major-down"]}`:"";return`! ${Ee(Fe(s.key))}  ${Ee(s.base?.version??"")} -> ${Ee(s.installed?.version??"")}${a}`}),n.length,"more major module version changes",t)]}}var It=Number.MAX_SAFE_INTEGER;function vr(e,t,r){if(t<=e||r(t))return Math.max(e,t);for(;t-e>1;){let n=e+Math.floor((t-e)/2);r(n)?e=n:t=n}return e}function za(e){let t=r=>r.errored?0:re(r.counts)>0?1:2;return e.map((r,n)=>({item:r,index:n})).sort((r,n)=>t(r.item.ws)-t(n.item.ws)||r.index-n.index).map(({item:r})=>r)}function fu(e,t,r,n){let o=qa[n],s=t.includeMarker??!0?Bn(t.marker??Fa):"";if(s&&o(s)>r)throw new RangeError(`the comment marker alone is longer than ${r} characters`);let a=y=>({size:o(y),text:()=>y}),i=y=>(s?o(s)+(y.length>0?1:0):0)+br(y).size,l=y=>{let w=br(y).text();return s?y.length>0?`${s}
${w}`:s:w},d=y=>{let w=[];for(let q of y)it(l([...w,q]),r,o)&&w.push(q);return l(w)},u=y=>{if(i(y)>r)return;let w=l(y);return it(w,r,o)?w:void 0},c=a(`### \u25C8 ${zn(t.title??"Terraform plan","inline")}`),p=e.workspaces;if(p.length===0&&(t.missingWorkspaces??[]).length===0)return d([c,a(Ya)]);let f=p.length>1,g=[c,...Ja(e,t).map(a),a(wr(n,"summary"))],h=f?void 0:se(p[0]?.reportUrl),b=[...h?[a(`[Open the full report](${h})`)]:[],a(`---
${Ga(e,t)}`)],x=(y,w,q)=>[...g,...y,...w,...q,...b],m=za(p.map(y=>pu(y,o))),$=y=>y.addresses??=cu(y.ws,o),S=(y,w)=>{let[q,oe,le]=y.lists,te=[In(q,w.destroyed,o),In(oe,w.others,o),In(le,w.others,o),w.addresses>0?uu($(y),w.addresses,o):void 0].filter(de=>de!==void 0);if(te.length===0)return;let G=br(te);return f?{size:y.headingSize+2+G.size+2+10,text:()=>`${y.heading}

${G.text()}

</details>`}:G},T=y=>m.map(w=>S(w,y)).filter(w=>w!==void 0),O=p.some(y=>y.reportUrl),v=f?p.map(y=>Va(y,O)):[],L=f?[a([Un(O),...v].join(`
`))]:[],N=y=>i(x(L,T(y),[]))<=r,P=y=>y.reduce((w,q)=>Math.max(w,q),0),B,j={destroyed:It,others:It,addresses:0};if(N(j)){let y=P(m.map(w=>$(w).lines.lines.length));B=y>0&&N({...j,addresses:1})?{...j,addresses:vr(1,y,w=>N({...j,addresses:w}))}:j}else if(N({destroyed:It,others:0,addresses:0})){let y=P(m.flatMap(w=>[w.lists[1].lines.lines.length,w.lists[2].lines.lines.length]));B={destroyed:It,others:vr(0,y,w=>N({destroyed:It,others:w,addresses:0})),addresses:0}}else if(N({destroyed:1,others:1,addresses:0})){let y=P(m.flatMap(q=>q.lists.map(oe=>oe.lines.lines.length))),w=vr(1,y,q=>N({destroyed:q,others:q,addresses:0}));B={destroyed:w,others:w,addresses:0}}if(B){let y=u(x(L,T(B),[]));if(y!==void 0)return y}let U=T({destroyed:1,others:1,addresses:0}),X=y=>a(`_+${D(y,"more workspace")} with changes to list: see the table above and the full report._`),H=i(x(L,[],[])),A=-1;for(let y=0;y<=U.length;y++){y>0&&(H+=U[y-1].size+2);let w=U.length-y;H+(f&&w>0?X(w).size+2:0)<=r&&(A=y)}if(A>=0){let y=U.length-A,w=u(x(L,U.slice(0,A),f&&y>0?[X(y)]:[]));if(w!==void 0)return w}let R=za(p.map((y,w)=>({ws:y,row:a(v[w]??"")}))),E=new Array(R.length+1).fill(0),M=new Array(R.length+1).fill(0);for(let y=R.length-1;y>=0;y--){let{ws:w}=R[y];E[y]=E[y+1]+(re(w.counts)>0?1:0),M[y]=M[y+1]+(w.errored?1:0)}let I=y=>{let w=M[y];return a(`_+${D(R.length-y,"more workspace")} not in the table (destroying or replacing resources: ${bt(E[y])}${w>0?`; errored: ${bt(w)}`:""}). See the full report._`)};if(f){let y=Un(O),w=i(x([],[],[])),q=o(y)+2,oe=-1,le;for(let te=0;te<=R.length;te++){te>0&&(q+=R[te-1].row.size+1);let G=te<R.length?I(te):void 0;if(w+(te>0?q:0)+(G?G.size+2:0)<=r)oe=te,le=G;else if(te>0)break}if(oe>=0){let te=R.slice(0,oe).map(({row:he})=>he.text()),G=oe>0?[a([y,...te].join(`
`))]:[],de=u(x(G,[],le?[le]:[]));if(de!==void 0)return de}}return d(x([],[],f?[I(0)]:[]))}function Za(e,t={}){let r=e.errored?`Plan errored \u2014 ${ke(e.counts)}`:ke(e.counts),n=[`### ${qn(e)} ${Fn(e,"inline")}`,""];return e.directory&&n.push(`Directory: ${Pt(e.directory)}`),e.workspace&&n.push(`Workspace: ${Pt(e.workspace)}`),n.push(`Terraform: ${Pt(e.terraformVersion)}`,"",`**${ke(e.counts)}.**`),se(e.reportUrl)&&n.push("",`[Open the full visual diff](${se(e.reportUrl)})`),re(e.counts)>0&&n.push("","> [!WARNING]",`> ${re(e.counts)} resource(s) will be destroyed or replaced.`),{title:Q(r,255),summary:Qa(n.join(`
`),Da),text:hu(e,t,Da-500)}}function hu(e,t,r){let n=Dn(e,"full",t);if(it(n,r,Ue))return n;let o=`${wr("check","resources")}

${Dn(e,"resources",t)}`;if(it(o,r,Ue))return o;let s=wr("check","summary"),a=Gn(Jn(e).map(p=>Vn(p,Ee)),Ue),i=Wa(e),l=p=>i>p?`_+${D(i-p,"more change")} not listed._`:"",d=p=>[s,Xn(a,p),l(p)].filter(Boolean),u=p=>{let f=[Ue(s),Yn(a,p),l(p).length].filter(g=>g>0);return f.reduce((g,h)=>g+h,0)+2*(f.length-1)},c=u(0)>r?0:vr(0,a.lines.length,p=>u(p)<=r);return Qa(d(c).join(`

`),r)}function Qa(e,t){if(it(e,t,Ue))return e;let r=3,n=0;for(let o of e){let s=Ue(o);if(r+s>t)break;r+=s,n+=o.length}return`${e.slice(0,n)}\u2026`}function Ke(e,t){let r=e.split(`
`),n=[];for(let o=0;o<r.length;o++){let s=(r[o]??"").trimStart();if(s.trim()===""||t&&s.startsWith("//"))continue;if(s.startsWith("/*")){let i=o,l=s.indexOf("*/",2);for(;l===-1&&i+1<r.length;)i++,l=(r[i]??"").indexOf("*/");let d=i===o?s:r[i]??"";if(l!==-1&&d.slice(l+2).trim()===""){o=i;continue}for(let u=o;u<=i;u++)n.push((r[u]??"").trimStart());o=i;continue}n.push(s);let a=s.lastIndexOf("/*");if(a!==-1&&s.indexOf("*/",a+2)===-1){n.push(...r.slice(o+1));break}}return n.join(`
`)+`
`}var ei=String.raw`
(function () {
  "use strict";

  var STORAGE_KEY = "tf-diff-viz:theme";
  var root = document.documentElement;

  /* ---------- theme ---------- */

  function preferredTheme() {
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch (e) { /* private browsing */ }
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    var btn = document.getElementById("theme-toggle");
    if (btn) {
      btn.textContent = theme === "dark" ? "☀ Light" : "☾ Dark";
      btn.setAttribute("aria-label", "Switch to " + (theme === "dark" ? "light" : "dark") + " theme");
    }
  }

  applyTheme(preferredTheme());

  /* ---------- colour theme ---------- */

  var SKIN_KEY = "tf-diff-viz:skin";
  var skinSelect = document.getElementById("skin-select");

  function knownSkin(name) {
    if (!skinSelect) return false;
    for (var i = 0; i < skinSelect.options.length; i++) {
      if (skinSelect.options[i].value === name) return true;
    }
    return false;
  }

  function applySkin(name) {
    if (!knownSkin(name)) return;
    root.setAttribute("data-skin", name);
    skinSelect.value = name;
  }

  // The report opens with the theme its author picked; a reader who has
  // chosen another one before keeps their choice.
  try {
    var savedSkin = localStorage.getItem(SKIN_KEY);
    if (savedSkin) applySkin(savedSkin);
  } catch (e) { /* private browsing */ }

  if (skinSelect) {
    skinSelect.addEventListener("change", function () {
      applySkin(skinSelect.value);
      try { localStorage.setItem(SKIN_KEY, skinSelect.value); } catch (e) { /* ignore */ }
      syncTopbarHeight();
    });
  }

  /* ---------- sticky offsets ---------- */

  // Every sticky element sits below the top bar, whose height changes when its
  // contents wrap on a narrow screen. Measure it instead of guessing.
  function syncTopbarHeight() {
    var bar = document.querySelector(".topbar");
    if (!bar) return;
    var height = Math.round(bar.getBoundingClientRect().height);
    if (height > 0) root.style.setProperty("--topbar-h", height + "px");
  }

  syncTopbarHeight();
  window.addEventListener("resize", syncTopbarHeight);
  window.addEventListener("orientationchange", syncTopbarHeight);
  if (typeof ResizeObserver === "function") {
    var observed = document.querySelector(".topbar");
    if (observed) new ResizeObserver(syncTopbarHeight).observe(observed);
  }

  var themeToggle = document.getElementById("theme-toggle");
  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      try { localStorage.setItem(STORAGE_KEY, next); } catch (e) { /* ignore */ }
    });
  }

  /* ---------- filtering within one workspace ---------- */

  var AUTO_OPEN_LIMIT = 12;

  // Search, the action filter, Group by and Expand to only ever act on the
  // Changes panel; outputs, drift and data reads are not what they arrange.
  function changesPanel(section) {
    return section.querySelector('[role="tabpanel"][data-panel="changes"]');
  }

  // Whether a list of tokens separated by spaces holds this one.
  function hasToken(list, token) {
    return (" " + (list || "") + " ").indexOf(" " + token + " ") !== -1;
  }

  // The filter is "all" or tokens, sorted and separated by spaces: the actions
  // to show, and at most one "rep:<n>", a repeated change whose resources to
  // show. A card has to pass both. Pure string work, so the test suite can run
  // these on their own.
  function filterHas(filter, action) {
    var list = !filter || filter === "all" ? [] : filter.split(" ");
    var any = false;
    for (var i = 0; i < list.length; i++) {
      if (!list[i] || list[i].indexOf("rep:") === 0) continue;
      if (list[i] === action) return true;
      any = true;
    }
    return !any;
  }

  // The repeated change a filter lists, as its index, or "".
  function filterRep(filter) {
    var list = !filter || filter === "all" ? [] : filter.split(" ");
    for (var i = 0; i < list.length; i++) {
      if (list[i].indexOf("rep:") === 0) return list[i].slice(4);
    }
    return "";
  }

  // The same filter listing another repeated change; "" lists none.
  function withRep(filter, rep) {
    var list = !filter || filter === "all" ? [] : filter.split(" ");
    var out = [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].indexOf("rep:") !== 0) out.push(list[i]);
    }
    if (rep !== "") out.push("rep:" + rep);
    out.sort();
    return out.length === 0 ? "all" : out.join(" ");
  }

  // An action's count adds the action to the filter or takes it out again;
  // with none left, everything shows.
  function toggleFilter(filter, action) {
    var list = !filter || filter === "all" ? [] : filter.split(" ");
    var out = [];
    var had = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i] === action) had = true;
      else if (list[i]) out.push(list[i]);
    }
    if (!had) out.push(action);
    out.sort();
    return out.length === 0 ? "all" : out.join(" ");
  }

  // Open every fold between an element and the panel holding it.
  function openAncestors(el, stop) {
    for (var node = el.parentNode; node && node !== stop; node = node.parentNode) {
      if (node.tagName === "DETAILS" && !node.open) node.open = true;
    }
  }

  function applyFilters(section) {
    var panel = changesPanel(section);
    if (!panel) return;
    var input = panel.querySelector(".search");
    var query = input ? input.value.trim().toLowerCase() : "";
    var filter = section.getAttribute("data-filter") || "all";
    var rep = filterRep(filter);
    var resources = panel.querySelectorAll(".res");
    var rv = reviewOf(section);
    var hits = [];
    var i;

    for (i = 0; i < resources.length; i++) {
      var res = resources[i];
      var show = filterHas(filter, res.getAttribute("data-action")) &&
        (rep === "" || hasToken(res.getAttribute("data-rep"), rep)) &&
        (query === "" || (res.getAttribute("data-search") || "").indexOf(query) !== -1);
      if (res.hidden === show) res.hidden = !show;
      if (show) hits.push(res);
      if (rv && rv.byId["k" + res.id]) rv.byId["k" + res.id].pass = show;
    }
    // Hide reviewed works on what the filter left: see recount.
    if (rv) recount(rv);

    // A group with nothing left to show goes too. Counts in its summary stay
    // the totals: they describe the plan, not the filter.
    var groups = panel.querySelectorAll(".grp");
    for (i = 0; i < groups.length; i++) {
      var empty = !groups[i].querySelector(".res:not([hidden])");
      if (groups[i].hidden !== empty) groups[i].hidden = empty;
    }

    // Searching is usually a hunt for a specific attribute, so open the hits
    // and the groups around them - but only when the result set is small
    // enough to stay readable.
    if (query !== "" && hits.length > 0 && hits.length <= AUTO_OPEN_LIMIT) {
      for (i = 0; i < hits.length; i++) {
        hits[i].open = true;
        openAncestors(hits[i], panel);
      }
    }

    var none = panel.querySelector(".no-results");
    if (none) none.style.display = hits.length === 0 ? "block" : "none";

    // A search pauses folding, so a hit on a repeated row shows; the Fold
    // toggle keeps its state and folding resumes once the box is empty.
    panel.classList.toggle("fold-paused", query !== "");
  }

  // A diff line as words: "tags.CostCenter = "platform"", with the spaces
  // that only the layout puts between its parts.
  function lineText(line) {
    var parts = [];
    var body = line ? line.querySelector(".dl-body") : null;
    for (var node = body ? body.firstElementChild : null; node; node = node.nextElementSibling) {
      parts.push(node.textContent);
    }
    return parts.join(" ");
  }

  // The counts under the workspace title say what the reader is looking at:
  // an action is pressed while the Changes tab shows it, and a count that
  // opens a tab is pressed while that tab is open. Only one of the two can
  // hold, so a filter left behind on Changes does not read as the view.
  function syncStats(section) {
    var tab = currentTab(section);
    var filter = section.getAttribute("data-filter") || "all";
    var stats = section.querySelectorAll(".stats button.stat");
    for (var i = 0; i < stats.length; i++) {
      var opens = stats[i].getAttribute("data-open-tab");
      var on = opens
        ? tab === opens
        : tab === DEFAULT_TAB && hasToken(filter, stats[i].getAttribute("data-filter"));
      stats[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function setFilter(section, filter) {
    section.setAttribute("data-filter", filter);
    var panel = changesPanel(section);
    var i;
    syncStats(section);
    // The List button of the repeated change being listed stays pressed, and
    // the toolbar names that change in the words of its row.
    var rep = filterRep(filter);
    var lists = panel ? panel.querySelectorAll(".js-rep-list") : [];
    var listed = null;
    for (i = 0; i < lists.length; i++) {
      var listing = rep !== "" && lists[i].getAttribute("data-rep-list") === rep;
      lists[i].setAttribute("aria-pressed", listing ? "true" : "false");
      if (listing) listed = lists[i].closest(".rep-row");
    }
    var active = panel ? panel.querySelector(".rep-active") : null;
    if (active) {
      var what = active.querySelector(".rep-active-what");
      if (what) what.textContent = listed ? lineText(listed.querySelector(".rep-line")) : "";
      active.hidden = !listed;
    }
    applyFilters(section);
  }

  function clearFilters(section) {
    var panel = changesPanel(section);
    var input = panel ? panel.querySelector(".search") : null;
    if (input) input.value = "";
    setFilter(section, "all");
  }

  /* ---------- Group by and Expand to ---------- */

  // The page arrives grouped module > type. Any other grouping moves the same
  // cards into groups built here, and going back puts every card where it was,
  // so ids, open state and filters travel with the cards.
  var ACTION_ORDER = ["delete", "replace", "forget", "update", "create"];
  var ACTION_LABEL = { "delete": "destroy", "replace": "replace", "forget": "forget", "update": "update", "create": "create" };
  // Glyph and verb per action, in the order the server writes group counts.
  var TALLY = [
    ["create", "+", "to add"],
    ["update", "~", "to change"],
    ["replace", "±", "to replace"],
    ["delete", "-", "to destroy"],
    ["forget", "⊘", "to forget"]
  ];
  // Built groups open like a type group does on arrival.
  var TYPE_OPEN_LIMIT = 8;

  function actionRank(action) {
    for (var i = 0; i < ACTION_ORDER.length; i++) {
      if (ACTION_ORDER[i] === action) return i;
    }
    return ACTION_ORDER.length;
  }

  // Plan order, as in the PR comment: destroys first, then by address. Rows
  // are plain objects ({ type, action, address, i }), so the test suite can
  // run this and bucketRows without a page.
  function planOrder(rows) {
    var sorted = rows.slice();
    sorted.sort(function (a, b) {
      return actionRank(a.action) - actionRank(b.action) || a.address.localeCompare(b.address) || a.i - b.i;
    });
    return sorted;
  }

  // Rows for a Group by mode other than "module", as [{ key, rows }] in
  // display order: types by name, actions destroys first, "flat" one group.
  function bucketRows(rows, mode) {
    var sorted = planOrder(rows);
    if (mode === "flat") return [{ key: "", rows: sorted }];
    var groups = [];
    var byKey = {};
    for (var i = 0; i < sorted.length; i++) {
      var key = mode === "type" ? sorted[i].type : sorted[i].action;
      // Prefixed, so a type named "__proto__" stays an ordinary key.
      var slot = byKey["k" + key];
      if (!slot) {
        slot = { key: key, rows: [] };
        byKey["k" + key] = slot;
        groups.push(slot);
      }
      slot.rows.push(sorted[i]);
    }
    groups.sort(mode === "type"
      ? function (a, b) { return a.key.localeCompare(b.key); }
      : function (a, b) { return actionRank(a.key) - actionRank(b.key); });
    return groups;
  }

  // Whether an Expand to level opens a fold: "mod" is a module group, "group"
  // any other group, "res" a resource card.
  function levelOpens(level, kind) {
    if (level === "attributes") return true;
    if (level === "resources") return kind !== "res";
    if (level === "types") return kind === "mod";
    return false;
  }

  var states = [];

  function stateOf(section) {
    for (var i = 0; i < states.length; i++) {
      if (states[i].section === section) return states[i];
    }
    var panel = changesPanel(section);
    var st = {
      section: section,
      panel: panel,
      tree: panel ? panel.querySelector(".tree") : null,
      alt: null,
      rows: null,
      hints: {},
      mode: "module",
      level: "",
      // Review state, set up the first time the workspace shows: null when
      // its Changes tab has no cards.
      rv: undefined
    };
    states.push(st);
    return st;
  }

  // Every card of the server-rendered tree in its order, with the group it
  // lives in there. Read once, before anything has moved.
  function rowsOf(st) {
    if (st.rows) return st.rows;
    var rows = [];
    var groups = st.tree ? st.tree.querySelectorAll(".grp-type") : [];
    for (var g = 0; g < groups.length; g++) {
      var type = groups[g].getAttribute("data-type") || "";
      if (st.hints["k" + type] === undefined) {
        // The first group of a type that spans several modules carries the
        // hint over all of them; a type in one module has only its own.
        var own = groups[g].querySelector(".hint");
        st.hints["k" + type] = groups[g].hasAttribute("data-type-hint")
          ? groups[g].getAttribute("data-type-hint")
          : own ? own.textContent : "";
      }
      var body = groups[g].querySelector(".grp-body");
      var cards = body ? body.children : [];
      for (var c = 0; c < cards.length; c++) {
        var addr = cards[c].querySelector(".addr");
        rows.push({
          el: cards[c],
          home: body,
          type: type,
          action: cards[c].getAttribute("data-action") || "",
          address: addr ? addr.textContent : "",
          i: rows.length
        });
      }
    }
    st.rows = rows;
    return rows;
  }

  function addSpan(parent, cls, text) {
    var el = document.createElement("span");
    el.className = cls;
    el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  // Same markup as a server-rendered group, written with textContent only;
  // "counted" adds the "x of N reviewed" the review state keeps current.
  function buildGroup(kind, name, nameClass, rows, hint, counted) {
    var group = document.createElement("details");
    group.className = "grp grp-" + kind;
    var summary = document.createElement("summary");
    summary.className = "grp-sum";
    addSpan(summary, "chev", "▶");
    addSpan(summary, "grp-name" + nameClass, name);
    addSpan(addSpan(summary, "badge", String(rows.length)), "sr", rows.length === 1 ? " resource" : " resources");
    var counts = {};
    var i;
    for (i = 0; i < rows.length; i++) counts["k" + rows[i].action] = (counts["k" + rows[i].action] || 0) + 1;
    var mini = document.createElement("span");
    mini.className = "mini";
    for (i = 0; i < TALLY.length; i++) {
      var n = counts["k" + TALLY[i][0]] || 0;
      if (n > 0) addSpan(addSpan(mini, "c-" + TALLY[i][0], TALLY[i][1] + n), "sr", " " + TALLY[i][2]);
    }
    if (mini.firstChild) summary.appendChild(mini);
    if (hint) addSpan(summary, "hint", hint);
    if (counted) addSpan(summary, "rv-n rv-ui", "");
    var body = document.createElement("div");
    body.className = "grp-body";
    for (i = 0; i < rows.length; i++) body.appendChild(rows[i].el);
    group.appendChild(summary);
    group.appendChild(body);
    return group;
  }

  function holdsOpenCard(rows) {
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].el.open) return true;
    }
    return false;
  }

  function defaultOpen(rows) {
    if (rows.length <= TYPE_OPEN_LIMIT || holdsOpenCard(rows)) return true;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].action === "delete" || rows[i].action === "replace") return true;
    }
    return false;
  }

  function pressOnly(panel, attr, value) {
    var buttons = panel.querySelectorAll("[" + attr + "]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute(attr) === value ? "true" : "false");
    }
  }

  function regroup(section, mode) {
    var st = stateOf(section);
    if (!st.tree || mode === st.mode) return;
    var rows = rowsOf(st);
    var rv = reviewOf(section);
    // Display order of the cards, for j, k and Next unreviewed.
    var order = mode === "module" ? rows : [];
    var alts = [];
    var i;
    // Cards only move between containers that are off screen at the time,
    // so the page is laid out once rather than per card.
    st.tree.hidden = true;
    if (st.alt) {
      st.alt.parentNode.removeChild(st.alt);
      st.alt = null;
    }
    if (mode === "module") {
      for (i = 0; i < rows.length; i++) rows[i].home.appendChild(rows[i].el);
      var groups = st.tree.querySelectorAll(".grp");
      for (i = 0; i < groups.length; i++) {
        if (st.level) groups[i].open = levelOpens(st.level, groups[i].classList.contains("grp-mod") ? "mod" : "group");
      }
      // Regrouping never buries a card that is open.
      if (!st.level) {
        for (i = 0; i < rows.length; i++) {
          if (rows[i].el.open) openAncestors(rows[i].el, st.tree);
        }
      }
      st.tree.hidden = false;
    } else {
      var alt = document.createElement("div");
      alt.className = "tree tree-alt";
      var buckets = bucketRows(rows, mode);
      for (i = 0; i < buckets.length; i++) {
        var bucket = buckets[i];
        for (var o = 0; o < bucket.rows.length; o++) order.push(bucket.rows[o]);
        if (mode === "flat") {
          for (var r = 0; r < bucket.rows.length; r++) alt.appendChild(bucket.rows[r].el);
          continue;
        }
        var group = mode === "type"
          ? buildGroup("type", bucket.key, "", bucket.rows, st.hints["k" + bucket.key] || "", !!rv)
          : buildGroup("act", ACTION_LABEL.hasOwnProperty(bucket.key) ? ACTION_LABEL[bucket.key] : bucket.key, " c-" + bucket.key, bucket.rows, "", !!rv);
        group.open = st.level ? levelOpens(st.level, "group") : defaultOpen(bucket.rows);
        alt.appendChild(group);
        alts.push({ el: group, rows: bucket.rows });
      }
      st.tree.parentNode.insertBefore(alt, st.tree.nextSibling);
      st.alt = alt;
    }
    st.mode = mode;
    if (rv) regroupReview(rv, mode, order, alts);
    pressOnly(st.panel, "data-group", mode);
    applyFilters(section);
  }

  function setLevel(st, level) {
    st.level = level;
    pressOnly(st.panel, "data-level", level);
  }

  // Expand to: every fold of the current grouping, filtered or not, so the
  // level still holds once the filter is cleared. Attributes opens every
  // fold and nested block; Modules closes every fold and puts the nested
  // blocks back as they arrived.
  function applyLevel(section, level) {
    var st = stateOf(section);
    var root = st.alt || st.tree;
    if (!root) return;
    var groups = root.querySelectorAll(".grp");
    var i;
    for (i = 0; i < groups.length; i++) {
      groups[i].open = levelOpens(level, groups[i].classList.contains("grp-mod") ? "mod" : "group");
    }
    var open = levelOpens(level, "res");
    var cards = root.querySelectorAll(".res");
    for (i = 0; i < cards.length; i++) {
      if (cards[i].open !== open) cards[i].open = open;
    }
    setBlocks(root.querySelectorAll("details.nb"), level === "attributes");
    setLevel(st, level);
  }

  // Nested blocks inside cards: every one open, or each as it arrived
  // (the ones that arrive closed are marked nb-c).
  function setBlocks(blocks, all) {
    for (var i = 0; i < blocks.length; i++) {
      var open = all || !blocks[i].classList.contains("nb-c");
      if (blocks[i].open !== open) blocks[i].open = open;
    }
  }

  /* ---------- section tabs ---------- */

  // Every workspace renders Changes; any other tab exists only when its
  // section has something in it.
  var DEFAULT_TAB = "changes";

  function findTab(section, name) {
    var tabs = section.querySelectorAll('[role="tab"]');
    for (var i = 0; i < tabs.length; i++) {
      if (tabs[i].getAttribute("data-tab") === name) return tabs[i];
    }
    return null;
  }

  function currentTab(section) {
    var tab = section.querySelector('[role="tab"][aria-selected="true"]');
    return tab ? tab.getAttribute("data-tab") : DEFAULT_TAB;
  }

  // The tab row scrolls sideways on a narrow screen; bring the selected tab
  // into it without scrolling the page.
  function revealTab(tab) {
    var row = tab.parentNode;
    if (!row || row.scrollWidth <= row.clientWidth) return;
    var left = tab.offsetLeft;
    var right = left + tab.offsetWidth;
    if (left < row.scrollLeft) row.scrollLeft = left;
    else if (right > row.scrollLeft + row.clientWidth) row.scrollLeft = right - row.clientWidth;
  }

  // Show one panel. A tab this workspace does not have - a stale link, or a
  // section that is empty in this plan - falls back to Changes, so the page is
  // never left without a panel. Returns the tab actually shown.
  function selectTab(section, name) {
    var chosen = findTab(section, name) || findTab(section, DEFAULT_TAB);
    if (!chosen) return currentTab(section);
    var wanted = chosen.getAttribute("data-tab");
    var tabs = section.querySelectorAll('[role="tab"]');
    var i;
    for (i = 0; i < tabs.length; i++) {
      var on = tabs[i] === chosen;
      tabs[i].setAttribute("aria-selected", on ? "true" : "false");
      tabs[i].setAttribute("tabindex", on ? "0" : "-1");
    }
    var panels = section.querySelectorAll('[role="tabpanel"]');
    for (i = 0; i < panels.length; i++) {
      panels[i].hidden = panels[i].getAttribute("data-panel") !== wanted;
    }
    revealTab(chosen);
    syncStats(section);
    return wanted;
  }

  /* ---------- links: #<workspace>/<tab>/<anchor> ---------- */

  function hashFor(slug, tab, anchor) {
    var hash = "#" + encodeURIComponent(slug) + "/" + encodeURIComponent(tab);
    return anchor ? hash + "/" + encodeURIComponent(anchor) : hash;
  }

  function writeHash(section) {
    if (!window.history || !window.history.replaceState) return;
    window.history.replaceState(null, "", hashFor(section.getAttribute("data-ws"), currentTab(section)));
  }

  // Split a location hash into workspace, tab and anchor. Pure string work
  // with no DOM access, so the test suite can run it on its own. The longest
  // workspace slug that matches whole wins, so a slug containing "/" survives.
  // A hash that names no workspace comes back as a bare anchor: older reports
  // linked "#<resource-anchor>".
  function parseHash(hash, slugs) {
    var raw = String(hash || "").replace(/^#/, "");
    try { raw = decodeURIComponent(raw); } catch (e) { /* malformed escape: keep it raw */ }
    var ws = "";
    for (var i = 0; i < slugs.length; i++) {
      var slug = slugs[i];
      if (slug && slug.length > ws.length && (raw === slug || raw.indexOf(slug + "/") === 0)) ws = slug;
    }
    if (!ws) return { ws: "", tab: "", anchor: raw };
    var rest = raw.slice(ws.length + 1);
    var cut = rest.indexOf("/");
    if (cut === -1) return { ws: ws, tab: rest, anchor: "" };
    return { ws: ws, tab: rest.slice(0, cut), anchor: rest.slice(cut + 1) };
  }


  /* ---------- wiring ---------- */

  function onTabKey(section, event) {
    var tabs = section.querySelectorAll('[role="tab"]');
    var index = 0;
    for (var i = 0; i < tabs.length; i++) {
      if (tabs[i] === event.currentTarget) index = i;
    }
    var next;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    tabs[next].focus();
    tabs[next].click();
  }

  /* ---------- the counts under the workspace title ---------- */

  // The page draws the counts as text and marks those that can act: an
  // action the Changes list holds, and reads when the Data reads tab exists.
  // Those become buttons here, so a page without the script shows text and
  // no control that does nothing.
  function statButton(stat, name) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = stat.className;
    var keys = ["data-filter", "data-open-tab"];
    for (var i = 0; i < keys.length; i++) {
      if (stat.hasAttribute(keys[i])) button.setAttribute(keys[i], stat.getAttribute(keys[i]));
    }
    while (stat.firstChild) button.appendChild(stat.firstChild);
    // The parts sit apart by layout alone, and the glyph reads as noise: the
    // name spells out the count, the verb and what a click does.
    button.setAttribute("aria-label", name);
    stat.parentNode.replaceChild(button, stat);
    return button;
  }

  // "32 to add": the count and its verb, as the page shows them.
  function statText(stat) {
    var count = stat.querySelector("b");
    var verb = count ? count.nextElementSibling : null;
    return (count ? count.textContent : "") + " " + (verb ? verb.textContent : "");
  }

  // An action's count toggles that action in the Changes filter, with the
  // tokens toggleFilter keeps, so it combines with search, List, Show only
  // these and the other counts. From another tab it opens
  // Changes filtered to the action, leaving it in if it already was.
  // "to read" opens the Data reads tab.
  function wireStats(section) {
    var stats = section.querySelectorAll(".stats .stat[data-filter], .stats .stat[data-open-tab]");
    for (var i = 0; i < stats.length; i++) {
      var tabName = stats[i].getAttribute("data-open-tab");
      if (tabName) {
        var tab = findTab(section, tabName);
        if (!tab) continue;
        var label = tab.firstChild && tab.firstChild.nodeType === 3 ? tab.firstChild.nodeValue : tabName;
        var opener = statButton(stats[i], statText(stats[i]) + ": open the " + label + " tab");
        opener.addEventListener("click", function (event) {
          selectTab(section, event.currentTarget.getAttribute("data-open-tab"));
          writeHash(section);
        });
        continue;
      }
      var chip = statButton(stats[i], statText(stats[i]) + ": show only these");
      chip.addEventListener("click", function (event) {
        var value = event.currentTarget.getAttribute("data-filter");
        var filter = section.getAttribute("data-filter") || "all";
        if (currentTab(section) !== "changes") {
          selectTab(section, "changes");
          writeHash(section);
          if (hasToken(filter, value)) return;
        }
        setFilter(section, toggleFilter(filter, value));
      });
    }
    syncStats(section);
  }

  function wireSection(section) {
    var panel = changesPanel(section);
    var input = panel ? panel.querySelector(".search") : null;
    if (input) {
      input.addEventListener("input", function () { applyFilters(section); });
      input.addEventListener("keydown", function (event) {
        if (event.key === "Escape") { input.value = ""; applyFilters(section); }
      });
    }

    wireStats(section);

    var modes = panel ? panel.querySelectorAll("[data-group]") : [];
    for (var m = 0; m < modes.length; m++) {
      modes[m].addEventListener("click", function (event) {
        regroup(section, event.currentTarget.getAttribute("data-group"));
      });
    }

    var levels = panel ? panel.querySelectorAll("[data-level]") : [];
    for (var l = 0; l < levels.length; l++) {
      levels[l].addEventListener("click", function (event) {
        applyLevel(section, event.currentTarget.getAttribute("data-level"));
      });
    }

    var tabs = section.querySelectorAll('[role="tab"]');
    for (var t = 0; t < tabs.length; t++) {
      tabs[t].addEventListener("click", function (event) {
        selectTab(section, event.currentTarget.getAttribute("data-tab"));
        writeHash(section);
      });
      tabs[t].addEventListener("keydown", function (event) { onTabKey(section, event); });
    }

    // Fold repeated changes: one class on the panel hides every marked row
    // and shows each card's folded line, in whatever grouping the cards are.
    var fold = panel ? panel.querySelector(".js-fold") : null;
    if (fold) {
      fold.addEventListener("click", function () {
        var on = fold.getAttribute("aria-pressed") !== "true";
        fold.setAttribute("aria-pressed", on ? "true" : "false");
        panel.classList.toggle("fold-rep", on);
      });
    }
  }

  var sections = document.querySelectorAll(".ws");
  for (var s = 0; s < sections.length; s++) wireSection(sections[s]);

  /* ---------- outline ---------- */

  // Which outline nodes a filter keeps: a module that matches keeps all its
  // types, a type that matches keeps its module, and "expand" says a type
  // matched by name, so a folded type list has to show. Pure, for the tests.
  function outlineMatch(query, moduleName, typeNames) {
    var q = query.trim().toLowerCase();
    var moduleHit = q === "" || moduleName.toLowerCase().indexOf(q) !== -1;
    var types = [];
    var any = false;
    for (var i = 0; i < typeNames.length; i++) {
      var hit = q !== "" && typeNames[i].toLowerCase().indexOf(q) !== -1;
      if (hit) any = true;
      types.push(moduleHit || hit);
    }
    return { module: moduleHit || any, types: types, expand: any };
  }

  function nameOf(el) {
    var name = el ? el.querySelector(".ol-name") : null;
    return name ? name.textContent : "";
  }

  function outlineQuery() {
    var input = document.querySelector(".ol-filter");
    return input ? input.value.trim() : "";
  }

  // A module's type list and its toggle always agree. "data-open" keeps the
  // reader's own choice outside filtering; while a filter is typed, a type it
  // matches opens the list, unless the reader toggles that module, which
  // holds ("data-pick") until the filter is cleared and "data-open" applies
  // again.
  function showTypes(mod, open) {
    var toggle = mod.querySelector(".ol-toggle");
    var list = mod.querySelector(".ol-types");
    if (toggle) toggle.setAttribute("aria-expanded", open ? "true" : "false");
    if (list) list.hidden = !open;
  }

  function readerOpen(mod) {
    if (!mod.hasAttribute("data-open")) {
      var toggle = mod.querySelector(".ol-toggle");
      mod.setAttribute("data-open", toggle && toggle.getAttribute("aria-expanded") === "true" ? "true" : "false");
    }
    return mod.getAttribute("data-open") === "true";
  }

  function filterOutline() {
    var query = outlineQuery();
    var modules = document.querySelectorAll(".outline .ol-mod");
    for (var i = 0; i < modules.length; i++) {
      var mod = modules[i];
      var items = mod.querySelectorAll(".ol-types > li");
      var names = [];
      for (var j = 0; j < items.length; j++) names.push(nameOf(items[j]));
      var match = outlineMatch(query, nameOf(mod.querySelector(".ol-row")), names);
      mod.hidden = !match.module;
      for (j = 0; j < items.length; j++) items[j].hidden = !match.types[j];
      var open = readerOpen(mod);
      if (query === "") mod.removeAttribute("data-pick");
      else if (mod.hasAttribute("data-pick")) open = mod.getAttribute("data-pick") === "true";
      else open = open || match.expand;
      showTypes(mod, open);
    }
  }

  function toggleOutline(toggle) {
    var mod = toggle.closest(".ol-mod");
    if (!mod) return;
    readerOpen(mod);
    var open = toggle.getAttribute("aria-expanded") !== "true";
    mod.setAttribute(outlineQuery() === "" ? "data-open" : "data-pick", open ? "true" : "false");
    showTypes(mod, open);
  }

  var outlineFilter = document.querySelector(".ol-filter");
  if (outlineFilter) {
    outlineFilter.addEventListener("input", filterOutline);
    outlineFilter.addEventListener("keydown", function (event) {
      if (event.key === "Escape") { outlineFilter.value = ""; filterOutline(); }
    });
  }

  // The outline of the workspace on screen; a workspace with no changes has none.
  function syncOutline(slug) {
    var trees = document.querySelectorAll(".outline");
    var found = false;
    for (var i = 0; i < trees.length; i++) {
      var on = trees[i].getAttribute("data-ws") === slug;
      trees[i].hidden = !on;
      if (on) found = true;
    }
    var box = document.querySelector(".outline-box");
    if (box) box.hidden = !found;
  }

  /* ---------- workspace navigation ---------- */

  function sectionFor(slug) {
    for (var i = 0; i < sections.length; i++) {
      if (sections[i].getAttribute("data-ws") === slug) return sections[i];
    }
    return null;
  }

  function selectWorkspace(slug, updateHash) {
    // Resolve first: a stale or unknown hash must not hide every section and
    // leave the reader staring at a blank page.
    var target = sectionFor(slug);
    if (!target) return false;

    for (var k = 0; k < sections.length; k++) {
      sections[k].hidden = sections[k] !== target;
    }

    var links = document.querySelectorAll(".ws-link");
    for (var j = 0; j < links.length; j++) {
      var active = links[j].getAttribute("data-ws") === slug;
      links[j].classList.toggle("active", active);
      links[j].setAttribute("aria-current", active ? "true" : "false");
    }

    var picker = document.getElementById("ws-picker");
    if (picker && picker.value !== slug) picker.value = slug;
    syncOutline(slug);
    syncReview(target);
    // Each workspace keeps the tab it was left on.
    if (updateHash) writeHash(target);
    return true;
  }

  var navLinks = document.querySelectorAll(".ws-link");
  for (var n = 0; n < navLinks.length; n++) {
    navLinks[n].addEventListener("click", function (event) {
      selectWorkspace(event.currentTarget.getAttribute("data-ws"), true);
      window.scrollTo(0, 0);
    });
  }

  var picker = document.getElementById("ws-picker");
  if (picker) {
    picker.addEventListener("change", function () {
      selectWorkspace(picker.value, true);
      window.scrollTo(0, 0);
    });
  }

  /* ---------- bringing a card or group into view ---------- */

  function isFiltered(el, stop) {
    for (var node = el; node && node !== stop; node = node.parentNode) {
      if (node.hidden) return true;
    }
    return false;
  }

  // The top bar and the Changes toolbar stay pinned over the page wherever
  // they are sticky (not on a phone), so a target has to land below them.
  function pinnedHeight(section) {
    var total = 0;
    var bars = [document.querySelector(".topbar"), section.querySelector('[role="tabpanel"]:not([hidden]) .toolbar')];
    for (var i = 0; i < bars.length; i++) {
      if (bars[i] && window.getComputedStyle(bars[i]).position === "sticky") {
        total += bars[i].getBoundingClientRect().height;
      }
    }
    return total;
  }

  // Show one card or group: its tab, the module tree if it is a group of that
  // tree, no filter hiding it, every fold around it open, scrolled to the top.
  function reveal(section, target) {
    var panel = target.closest('[role="tabpanel"]');
    if (panel) selectTab(section, panel.getAttribute("data-panel"));
    if (panel && panel.getAttribute("data-panel") === "changes") {
      var st = stateOf(section);
      if (st.mode !== "module" && target.classList.contains("grp")) regroup(section, "module");
      if (isFiltered(target, panel)) clearFilters(section);
      // Nor Hide reviewed, for a card or group it would hide.
      var rv = reviewOf(section);
      if (rv && rv.hide && target.closest(".is-rv, .rv-full")) setHide(rv, false);
    }
    // A drift row a filter hides comes back with every row.
    var dv = panel && panel.getAttribute("data-panel") === "drift" ? driftOf(section) : null;
    if (dv && isFiltered(target, panel)) setDriftFilter(dv, "all", false);
    if (dv && target.classList.contains("dr-row")) setDriftCurrent(dv, target);
    // An output's detail shows only while its row is selected; beside the
    // table, the row is what to scroll to.
    var ot = panel && panel.getAttribute("data-panel") === "outputs" ? outputsOf(section) : null;
    var od = ot ? target.closest(".od, tr.or") : null;
    if (od) {
      var row = revealOutput(ot, od);
      if (row && !outputsStacked(ot)) target = row;
    }
    if (target.tagName === "DETAILS") target.open = true;
    openAncestors(target, panel || section);
    var top = target.getBoundingClientRect().top + window.pageYOffset - pinnedHeight(section) - 8;
    window.scrollTo(0, Math.max(0, top));
  }

  /* ---------- review state ---------- */

  // Marks live in localStorage under one key per workspace, worked out by the
  // server (data-rv-key); the script reads and writes only keys under this
  // prefix. A mark is a card's fingerprint (data-rv). Any report on the same
  // origin can write there too, so what comes back is only ever compared with
  // this workspace's own fingerprints.
  var REVIEW_PREFIX = ${JSON.stringify(Zr)};
  // Keys unused this long go, and past this many the oldest go first.
  var REVIEW_MAX_AGE = 90 * 24 * 3600 * 1000;
  var REVIEW_MAX_KEYS = 200;
  var KEYS_KEY = "tf-diff-viz-keys";
  var rvLive = document.querySelector(".rv-live");
  var rvPruned = false;

  function reviewOf(section) {
    return stateOf(section).rv || null;
  }

  function setText(el, text) {
    if (el && el.textContent !== text) el.textContent = text;
  }

  function setPressed(el, on) {
    var value = on ? "true" : "false";
    if (el.getAttribute("aria-pressed") !== value) el.setAttribute("aria-pressed", value);
  }

  // Polite read-out for what has no control of its own to announce it.
  function announce(text) {
    if (!rvLive) return;
    // The same words twice still count as a change.
    rvLive.textContent = rvLive.textContent === text ? text + " " : text;
  }

  // What is stored under a key: the write time first, which pruning reads
  // without parsing the rest, then the fingerprints of the reviewed cards.
  function marksValue(ids, now) {
    return JSON.stringify({ t: now, ids: ids });
  }

  // The write time at the head of a stored value; 0 when there is none.
  function writeTime(raw) {
    var head = /^\{"t":(\d{1,16})[,}]/.exec(String(raw).slice(0, 32));
    return head ? Number(head[1]) : 0;
  }

  // The fingerprints in a stored value: only the strings of an array, and []
  // for anything else, as any page on the origin can write there.
  function marksIn(raw) {
    var data = null;
    try { data = JSON.parse(raw); } catch (err) { /* someone else's junk */ }
    var ids = data && typeof data === "object" ? data.ids : null;
    var out = [];
    if (Object.prototype.toString.call(ids) !== "[object Array]") return out;
    for (var i = 0; i < ids.length; i++) {
      if (typeof ids[i] === "string") out.push(ids[i]);
    }
    return out;
  }

  // The marks stored under a key: [] for none, null when storage is out of
  // reach (private mode, blocked cookies, a sandbox).
  function readMarks(key) {
    var raw;
    try {
      raw = window.localStorage.getItem(key);
    } catch (err) {
      return null;
    }
    return raw === null ? [] : marksIn(raw);
  }

  // The review keys of other reports, newest first, with their write times.
  function otherKeys(store, keep) {
    var found = [];
    for (var i = 0; i < store.length; i++) {
      var key = store.key(i);
      if (typeof key !== "string" || key.indexOf(REVIEW_PREFIX) !== 0 || key === keep) continue;
      found.push({ key: key, t: writeTime(store.getItem(key)) });
    }
    found.sort(function (a, b) { return b.t - a.t; });
    return found;
  }

  // Of those, the ones to drop: unused for REVIEW_MAX_AGE, or past
  // REVIEW_MAX_KEYS counting this report's own.
  function staleKeys(found, now) {
    var out = [];
    for (var j = 0; j < found.length; j++) {
      if (j >= REVIEW_MAX_KEYS - 1 || now - found[j].t > REVIEW_MAX_AGE) out.push(found[j].key);
    }
    return out;
  }

  // Once a page.
  function pruneMarks(keep) {
    if (rvPruned) return;
    rvPruned = true;
    try {
      var store = window.localStorage;
      var stale = staleKeys(otherKeys(store, keep), Date.now());
      for (var i = 0; i < stale.length; i++) store.removeItem(stale[i]);
    } catch (err) { /* storage out of reach: nothing to tidy */ }
  }

  // Storage full: the older half of the other reports' marks goes. False
  // when there was nothing to drop.
  function dropOldest(keep) {
    try {
      var store = window.localStorage;
      var found = otherKeys(store, keep);
      var from = Math.floor(found.length / 2);
      for (var i = from; i < found.length; i++) store.removeItem(found[i].key);
      return found.length > 0;
    } catch (err) {
      return false;
    }
  }

  function isQuota(err) {
    return !!err && (err.name === "QuotaExceededError" || err.name === "NS_ERROR_DOM_QUOTA_REACHED" || err.code === 22 || err.code === 1014);
  }

  // Null once written, else what the browser threw.
  function writeMarks(key, ids) {
    try {
      if (ids.length === 0) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, marksValue(ids, Date.now()));
      return null;
    } catch (err) {
      return err || {};
    }
  }

  function saveMarks(rv) {
    if (!rv.stored) return;
    var ids = [];
    for (var i = 0; i < rv.cards.length; i++) {
      if (rv.cards[i].done && rv.cards[i].fp) ids.push(rv.cards[i].fp);
    }
    pruneMarks(rv.key);
    var err = writeMarks(rv.key, ids);
    if (!err) return;
    // The last copy that did get stored must not come back on a reload.
    try { window.localStorage.removeItem(rv.key); } catch (err2) { /* blocked */ }
    if (isQuota(err) && dropOldest(rv.key) && !writeMarks(rv.key, ids)) return;
    // Full or blocked: the marks stay for as long as the page does.
    rv.stored = false;
    noteMemoryOnly(rv);
  }

  function noteMemoryOnly(rv) {
    for (var i = 0; i < rv.boxes.length; i++) {
      if (rv.boxes[i].querySelector(".rv-mem")) continue;
      var note = document.createElement("p");
      note.className = "rv-note rv-mem";
      note.textContent = "This browser is not keeping these marks: they last until the page is closed.";
      rv.boxes[i].appendChild(note);
    }
  }

  function boxesOf(slug) {
    var out = [];
    var boxes = document.querySelectorAll(".rv-box");
    for (var i = 0; i < boxes.length; i++) {
      if (boxes[i].getAttribute("data-ws") === slug) out.push(boxes[i]);
    }
    return out;
  }

  function groupEntry(el, cards) {
    var summary = el.firstElementChild;
    var tog = summary ? summary.querySelector(".rv-mod") : null;
    var label = tog ? tog.querySelector(".rv-bl") : null;
    return {
      el: el,
      cards: cards,
      count: summary ? summary.querySelector(".rv-n") : null,
      tog: tog,
      label: label,
      text: label ? label.textContent : "",
      done: 0
    };
  }

  // Everything review needs about one workspace, read once, the first time
  // it shows; null when its Changes tab has no cards.
  function setUpReview(section) {
    var st = stateOf(section);
    if (st.rv !== undefined) return st.rv;
    st.rv = null;
    var key = section.getAttribute("data-rv-key") || "";
    if (key.indexOf(REVIEW_PREFIX) !== 0 || !st.tree) return null;
    var rows = rowsOf(st);
    var slug = section.getAttribute("data-ws");
    var rv = {
      section: section,
      panel: st.panel,
      key: key,
      stored: true,
      cards: [],
      byId: {},
      order: [],
      tree: [],
      mods: [],
      alts: [],
      groups: [],
      links: [],
      pats: [],
      heads: [],
      boxes: boxesOf(slug),
      hide: false,
      head: null,
      hideBtn: st.panel.querySelector(".js-hide-rv"),
      empty: st.panel.querySelector(".rv-empty"),
      cur: null,
      at: -1,
      done: 0
    };
    var i, j;

    for (i = 0; i < rows.length; i++) {
      var el = rows[i].el;
      var input = el.firstElementChild ? el.firstElementChild.querySelector(".rvl input") : null;
      if (!input || !el.id) continue;
      var card = {
        el: el,
        id: el.id,
        fp: el.getAttribute("data-rv") || "",
        input: input,
        risky: rows[i].action === "delete" || rows[i].action === "replace",
        pass: !el.hidden,
        done: false,
        pos: rv.cards.length,
        mod: null,
        alt: null
      };
      rv.cards.push(card);
      rv.order.push(card);
      rv.byId["k" + card.id] = card;
    }
    if (rv.cards.length === 0) return null;

    // The server-rendered groups, module and type, with their cards.
    var byGroup = {};
    var groups = st.tree.querySelectorAll(".grp");
    for (i = 0; i < groups.length; i++) {
      var members = [];
      var inside = groups[i].querySelectorAll(".res");
      for (j = 0; j < inside.length; j++) {
        if (rv.byId["k" + inside[j].id]) members.push(rv.byId["k" + inside[j].id]);
      }
      var entry = groupEntry(groups[i], members);
      rv.tree.push(entry);
      if (groups[i].id) byGroup["k" + groups[i].id] = entry;
      if (groups[i].classList.contains("grp-mod")) {
        entry.first = members.length > 0 ? members[0].pos : 0;
        rv.mods.push(entry);
        for (j = 0; j < members.length; j++) members[j].mod = entry;
      }
    }
    rv.groups = rv.tree;

    // Outline nodes point at those groups.
    var outlines = document.querySelectorAll(".outline");
    for (i = 0; i < outlines.length; i++) {
      if (outlines[i].getAttribute("data-ws") !== slug) continue;
      var links = outlines[i].querySelectorAll(".ol-link");
      for (j = 0; j < links.length; j++) {
        var target = byGroup["k" + links[j].getAttribute("data-target")];
        var num = links[j].querySelector(".ol-rv");
        if (target && num && num.firstChild) rv.links.push({ el: links[j], group: target, num: num.firstChild });
      }
    }

    // A repeated change's Mark reviewed covers its "only repeated changes"
    // cards: the ones listing it whose every row is a repeated change.
    var pats = st.panel.querySelectorAll(".rv-pat");
    var patBy = {};
    for (i = 0; i < pats.length; i++) {
      var label = pats[i].querySelector(".rv-bl");
      var pat = { el: pats[i], label: label, text: label ? label.textContent : "", cards: [] };
      rv.pats.push(pat);
      patBy["k" + pats[i].getAttribute("data-rep-mark")] = pat;
    }
    for (i = 0; i < rv.cards.length; i++) {
      var tokens = (rv.cards[i].el.getAttribute("data-rep") || "").split(" ");
      if (tokens[0] === "" || !rv.cards[i].el.firstElementChild.querySelector(".chip-rep")) continue;
      for (j = 0; j < tokens.length; j++) {
        if (patBy["k" + tokens[j]]) patBy["k" + tokens[j]].cards.push(rv.cards[i]);
      }
    }

    var heads = [section.querySelector(".rv-head")].concat(rv.boxes);
    for (i = 0; i < heads.length; i++) {
      if (!heads[i]) continue;
      var plans = heads[i].querySelectorAll(".js-rv-plan");
      var planned = [];
      for (j = 0; j < plans.length; j++) {
        var planLabel = plans[j].querySelector(".rv-bl");
        planned.push({ el: plans[j], label: planLabel, text: planLabel ? planLabel.textContent : "" });
      }
      rv.heads.push({
        el: heads[i],
        counts: heads[i].querySelectorAll(".rv-d"),
        bar: heads[i].querySelector(".rv-bar"),
        mods: heads[i].querySelector(".rv-mods"),
        risky: heads[i].querySelector(".rv-dn"),
        reset: heads[i].querySelector(".js-rv-reset"),
        plans: planned
      });
    }

    st.rv = rv;
    var stored = readMarks(key);
    if (stored === null) {
      rv.stored = false;
      noteMemoryOnly(rv);
    } else {
      applyStored(rv, stored);
    }
    recount(rv);
    return rv;
  }

  function applyStored(rv, ids) {
    var want = {};
    var limit = Math.min(ids.length, rv.cards.length * 2 + 1000);
    for (var i = 0; i < limit; i++) {
      if (typeof ids[i] === "string") want["k" + ids[i]] = true;
    }
    // A mark counts only for a card that reads as it did when it was marked.
    for (var j = 0; j < rv.cards.length; j++) markCard(rv.cards[j], rv.cards[j].fp !== "" && want["k" + rv.cards[j].fp] === true);
  }

  function markCard(card, on) {
    if (card.done === on) return;
    card.done = on;
    card.el.classList.toggle("is-rv", on);
    card.input.checked = on;
  }

  // Mark or clear some cards, then bring every count, button and the stored
  // copy up to date.
  function setMarks(rv, cards, on) {
    for (var i = 0; i < cards.length; i++) markCard(cards[i], on);
    recount(rv);
    saveMarks(rv);
  }

  function allDone(cards) {
    for (var i = 0; i < cards.length; i++) {
      if (!cards[i].done) return false;
    }
    return cards.length > 0;
  }

  function plural(n, word) {
    return n + " " + word + (n === 1 ? "" : "s");
  }

  function setToggle(btn, label, text, on, pressedText) {
    if (!btn) return;
    setPressed(btn, on);
    setText(label, on ? pressedText : text);
  }

  // A group or plan mark covers only the cards the filter shows. While it
  // hides some unreviewed ones, the label says how many it would mark.
  function markText(text, left, shownLeft) {
    if (left === shownLeft) return text;
    return shownLeft > 0 ? "Mark " + shownLeft + " shown reviewed" : "All shown reviewed";
  }

  function recount(rv) {
    var i, j, g;
    var done = 0, riskLeft = 0, passing = 0, passDone = 0;
    for (i = 0; i < rv.cards.length; i++) {
      var card = rv.cards[i];
      if (card.done) done++;
      else if (card.risky) riskLeft++;
      if (card.pass) {
        passing++;
        if (card.done) passDone++;
      }
    }
    rv.done = done;

    var modsDone = 0;
    for (i = 0; i < rv.groups.length; i++) {
      g = rv.groups[i];
      var d = 0, p = 0, pd = 0;
      for (j = 0; j < g.cards.length; j++) {
        if (g.cards[j].done) d++;
        if (g.cards[j].pass) {
          p++;
          if (g.cards[j].done) pd++;
        }
      }
      g.done = d;
      var full = d === g.cards.length && d > 0;
      if (g.count) {
        setText(g.count, d + " of " + g.cards.length + " reviewed");
        g.count.classList.toggle("rv-all", full);
      }
      setToggle(g.tog, g.label, markText(g.text, g.cards.length - d, p - pd), full, "Reviewed");
      // Hide reviewed takes a group once all it shows is reviewed.
      g.el.classList.toggle("rv-full", p > 0 && pd === p);
    }
    for (i = 0; i < rv.mods.length; i++) {
      if (rv.mods[i].done === rv.mods[i].cards.length && rv.mods[i].done > 0) modsDone++;
    }

    for (i = 0; i < rv.links.length; i++) {
      var link = rv.links[i];
      var n = String(link.group.done);
      if (link.num.nodeValue !== n) link.num.nodeValue = n;
      link.el.classList.toggle("rv-all", link.group.done === link.group.cards.length && link.group.done > 0);
    }

    for (i = 0; i < rv.pats.length; i++) {
      var pat = rv.pats[i];
      // Its row stays on screen whatever the filter shows, and the row is
      // what gets reviewed: the mark covers every card, shown or not.
      var left = 0;
      for (j = 0; j < pat.cards.length; j++) {
        if (!pat.cards[j].done) left++;
      }
      setToggle(pat.el, pat.label, pat.text, pat.cards.length > 0 && left === 0, "Reviewed");
    }

    var total = rv.cards.length;
    for (i = 0; i < rv.heads.length; i++) {
      var head = rv.heads[i];
      for (j = 0; j < head.counts.length; j++) setText(head.counts[j], String(done));
      if (head.bar && head.bar.value !== done) head.bar.value = done;
      if (head.mods) setText(head.mods, modsDone + " of " + plural(rv.mods.length, "module") + " fully reviewed");
      if (head.risky) setText(head.risky, String(riskLeft));
      if (head.reset) head.reset.disabled = done === 0;
      for (j = 0; j < head.plans.length; j++) {
        setToggle(head.plans[j].el, head.plans[j].label, markText(head.plans[j].text, total - done, passing - passDone), done === total, "Plan reviewed");
      }
    }

    rv.panel.classList.toggle("hide-rv", rv.hide);
    if (rv.hideBtn) setPressed(rv.hideBtn, rv.hide);
    // Cards match, but Hide reviewed hides every one of them.
    if (rv.empty) {
      var empty = rv.hide && passing > 0 && passDone === passing;
      if (rv.empty.hidden === empty) rv.empty.hidden = !empty;
    }
  }

  function regroupReview(rv, mode, order, alts) {
    var i, j;
    rv.order = [];
    for (i = 0; i < order.length; i++) {
      var card = rv.byId["k" + order[i].el.id];
      if (!card) continue;
      card.pos = rv.order.length;
      card.alt = null;
      rv.order.push(card);
    }
    rv.alts = [];
    for (i = 0; i < alts.length; i++) {
      var cards = [];
      for (j = 0; j < alts[i].rows.length; j++) {
        var member = rv.byId["k" + alts[i].rows[j].el.id];
        if (member) cards.push(member);
      }
      var entry = groupEntry(alts[i].el, cards);
      entry.first = cards.length > 0 ? cards[0].pos : 0;
      for (j = 0; j < cards.length; j++) cards[j].alt = entry;
      rv.alts.push(entry);
    }
    for (i = 0; i < rv.mods.length; i++) {
      rv.mods[i].first = rv.mods[i].cards.length > 0 ? rv.mods[i].cards[0].pos : 0;
    }
    rv.groups = rv.tree.concat(rv.alts);
    rv.at = rv.cur ? rv.cur.pos : -1;
  }

  function setHide(rv, on) {
    rv.hide = on;
    recount(rv);
  }

  // Shown means matched by the filter and not hidden by Hide reviewed.
  function shown(rv, card) {
    return card.pass && !(rv.hide && card.done);
  }

  function changesShown(rv) {
    return !!rv.panel && !rv.panel.hidden;
  }

  // The cursor is a card, or the head of a group after "[" or "]", which
  // puts it just before that group's first card.
  function setCurrent(rv, card) {
    rv.head = null;
    if (rv.cur === card) return;
    if (rv.cur) rv.cur.el.classList.remove("kb-cur");
    rv.cur = card;
    if (card) {
      card.el.classList.add("kb-cur");
      rv.at = card.pos;
    }
  }

  // Scroll only as far as it takes to have the element below the pinned bars.
  function bringIntoView(section, el) {
    var rect = el.getBoundingClientRect();
    var top = pinnedHeight(section) + 8;
    if (rect.top < top || rect.bottom > window.innerHeight) window.scrollBy(0, rect.top - top);
  }

  function focusCard(rv, card) {
    setCurrent(rv, card);
    openAncestors(card.el, rv.panel);
    var summary = card.el.firstElementChild;
    bringIntoView(rv.section, summary);
    summary.focus({ preventScroll: true });
  }

  // The next or previous shown card from where the reader is.
  function step(rv, forward) {
    var i = forward ? rv.at + 1 : (rv.cur ? rv.at - 1 : rv.at);
    for (; i >= 0 && i < rv.order.length; i += forward ? 1 : -1) {
      if (shown(rv, rv.order[i])) return rv.order[i];
    }
    return null;
  }

  // Next card for which "test" holds, wrapping around: among the shown ones
  // first, then any, which reveal brings back by clearing what hides it.
  function seek(rv, test) {
    var count = rv.order.length;
    var start = rv.at + 1;
    var fallback = null;
    for (var k = 0; k < count; k++) {
      var card = rv.order[(start + k) % count];
      if (!test(card)) continue;
      if (shown(rv, card)) return card;
      if (!fallback) fallback = card;
    }
    return fallback;
  }

  function jump(rv, test, none) {
    var card = seek(rv, test);
    if (!card) {
      announce(none);
      return;
    }
    // Opened as well: the point is to read it.
    reveal(rv.section, card.el);
    setCurrent(rv, card);
    card.el.firstElementChild.focus({ preventScroll: true });
  }

  function nextUnreviewed(rv) {
    jump(rv, function (card) { return !card.done; }, "Every resource is reviewed.");
  }

  // Leave focus somewhere sensible when the card holding it is hidden.
  function afterHide(rv, card) {
    if (!rv.hide || !card || !card.done) return;
    setCurrent(rv, card);
    var next = step(rv, true) || step(rv, false);
    if (next) focusCard(rv, next);
    else if (rv.empty && !rv.empty.hidden) rv.empty.querySelector("button").focus();
  }

  function toggleCard(rv, card) {
    setMarks(rv, [card], !card.done);
    announce((card.done ? "Reviewed. " : "Not reviewed. ") + rv.done + " of " + rv.cards.length + ".");
    afterHide(rv, card);
  }

  // The unreviewed cards the filter shows: what a group or plan mark covers.
  function shownLeft(cards) {
    var out = [];
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].pass && !cards[i].done) out.push(cards[i]);
    }
    return out;
  }

  function riskyIn(cards) {
    var n = 0;
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].risky) n++;
    }
    return n;
  }

  function unreviewed(cards) {
    var out = [];
    for (var i = 0; i < cards.length; i++) {
      if (!cards[i].done) out.push(cards[i]);
    }
    return out;
  }

  // Clears a fully reviewed group; otherwise marks what the filter shows of
  // it, after a confirm when that includes a destroy or replace. A repeated
  // change ("whole") is marked in full: the filter does not hide its row.
  function toggleGroup(rv, entry, whole) {
    if (allDone(entry.cards)) {
      setMarks(rv, entry.cards, false);
      announce("Cleared " + plural(entry.cards.length, "resource") + ". " + rv.done + " of " + rv.cards.length + " reviewed.");
      return;
    }
    var cards = whole ? unreviewed(entry.cards) : shownLeft(entry.cards);
    if (cards.length === 0) {
      announce("Every resource shown here is reviewed.");
      return;
    }
    var risky = riskyIn(cards);
    var where = whole ? "with this repeated change" : "in this module";
    if (risky > 0 && !window.confirm(risky + " destroy/replace not reviewed yet " + where + ". Mark them reviewed?")) return;
    setMarks(rv, cards, true);
    announce("Marked " + plural(cards.length, "resource") + ". " + rv.done + " of " + rv.cards.length + " reviewed.");
  }

  // A mark that hid the element holding focus moves focus on, as Shift+V
  // does: to the next shown card after "cards", else to a control that stays.
  function keepFocus(rv, el, cards) {
    if (!el || el.getClientRects().length > 0) return;
    var last = -1;
    for (var i = 0; i < cards.length; i++) last = Math.max(last, cards[i].pos);
    setCurrent(rv, null);
    rv.at = last;
    var next = step(rv, true) || step(rv, false);
    if (next) focusCard(rv, next);
    else if (rv.empty && !rv.empty.hidden) rv.empty.querySelector("button").focus();
    else if (rv.hideBtn) rv.hideBtn.focus();
  }

  function clearAll(rv) {
    if (rv.done === 0) return;
    if (!window.confirm("Clear all " + rv.done + " review marks in this workspace?")) return;
    setMarks(rv, rv.cards, false);
    announce("All marks cleared.");
  }

  function markPlan(rv) {
    if (rv.done === rv.cards.length) {
      clearAll(rv);
      return;
    }
    // Like a group: only what the filter shows.
    var cards = shownLeft(rv.cards);
    if (cards.length === 0) {
      announce("Every resource shown is reviewed.");
      return;
    }
    var all = cards.length === rv.cards.length - rv.done;
    var risky = riskyIn(cards);
    var ask = all ? "Mark everything reviewed?" : "Mark the " + cards.length + " shown reviewed?";
    if (risky > 0 && !window.confirm(risky + " destroy/replace not reviewed yet. " + ask)) return;
    setMarks(rv, cards, true);
    announce(all ? "Every resource is marked reviewed." : "Marked " + plural(cards.length, "resource") + ". " + rv.done + " of " + rv.cards.length + " reviewed.");
  }

  function cardOf(el) {
    var res = el && el.closest ? el.closest(".res") : null;
    var section = res ? res.closest(".ws") : null;
    var rv = section ? reviewOf(section) : null;
    var card = rv ? rv.byId["k" + res.id] : null;
    return card && card.el === res ? { rv: rv, card: card } : null;
  }

  function reviewFor(el) {
    var box = el.closest(".rv-box");
    var section = box ? sectionFor(box.getAttribute("data-ws")) : el.closest(".ws");
    return section ? reviewOf(section) : null;
  }

  function syncReview(section) {
    var slug = section.getAttribute("data-ws");
    var boxes = document.querySelectorAll(".rv-box");
    for (var i = 0; i < boxes.length; i++) {
      var on = boxes[i].getAttribute("data-ws") === slug;
      if (boxes[i].hidden === on) boxes[i].hidden = !on;
    }
    setUpReview(section);
  }

  document.addEventListener("click", function (event) {
    var origin = event.target;
    if (!origin || !origin.closest) return;
    // The Reviewed label sits in a summary: a click on its text would also
    // fold the card. Click the box instead, which leaves the fold alone.
    var label = origin.closest(".rvl");
    if (label) {
      event.stopPropagation();
      if (origin.tagName !== "INPUT") {
        event.preventDefault();
        var box = label.querySelector("input");
        if (box) box.click();
      }
      return;
    }
    var control = origin.closest(".rv-tog, .js-rv-next, .js-rv-risky, .js-rv-reset, .js-hide-rv, .js-show-rv");
    if (!control) return;
    var rv = reviewFor(control);
    if (!rv) return;
    // Buttons in a group's summary must not fold it either.
    event.preventDefault();
    // Safari leaves focus where it was on a click; the control then.
    var focused = document.activeElement && document.activeElement !== document.body ? document.activeElement : control;
    if (control.classList.contains("rv-mod")) {
      var group = control.closest(".grp");
      for (var i = 0; i < rv.mods.length; i++) {
        if (rv.mods[i].el !== group) continue;
        toggleGroup(rv, rv.mods[i]);
        keepFocus(rv, focused, rv.mods[i].cards);
      }
    } else if (control.classList.contains("rv-pat")) {
      for (var j = 0; j < rv.pats.length; j++) {
        if (rv.pats[j].el !== control) continue;
        toggleGroup(rv, rv.pats[j], true);
        keepFocus(rv, focused, rv.pats[j].cards);
      }
    } else if (control.classList.contains("js-rv-plan")) {
      markPlan(rv);
      keepFocus(rv, focused, rv.cards);
    } else if (control.classList.contains("js-rv-reset")) {
      clearAll(rv);
    } else if (control.classList.contains("js-rv-next")) {
      nextUnreviewed(rv);
    } else if (control.classList.contains("js-rv-risky")) {
      jump(rv, function (card) { return card.risky && !card.done; }, "Every destroy and replace is reviewed.");
    } else if (control.classList.contains("js-hide-rv")) {
      setHide(rv, !rv.hide);
    } else if (control.classList.contains("js-show-rv")) {
      setHide(rv, false);
      if (rv.hideBtn) rv.hideBtn.focus();
    }
  });

  document.addEventListener("change", function (event) {
    var input = event.target;
    if (!input || !input.closest || !input.closest(".rvl")) return;
    var found = cardOf(input);
    if (!found) return;
    if (found.card.done === input.checked) return;
    toggleCard(found.rv, found.card);
  });

  // j and k carry on from whatever card the reader last focused.
  document.addEventListener("focusin", function (event) {
    var found = cardOf(event.target);
    if (found && event.target.closest(".res") === found.card.el) setCurrent(found.rv, found.card);
  });

  // Another tab of the same report changed the marks.
  window.addEventListener("storage", function (event) {
    for (var i = 0; i < states.length; i++) {
      var rv = states[i].rv;
      if (!rv || !rv.stored || (event.key !== null && event.key !== rv.key)) continue;
      var ids = readMarks(rv.key);
      if (ids === null) continue;
      applyStored(rv, ids);
      recount(rv);
    }
  });

  /* ---------- Outputs tab ---------- */

  // One table per workspace with its detail pane beside or under it. The
  // server draws every row and every output's detail; the script shows the
  // rows that pass the filters, in the chosen order, and one detail at a time.
  var outputTables = [];
  var SORT_STATE = { size: "descending", name: "ascending", change: "other" };
  var SORT_WORDS = { size: "size, largest first", name: "name", change: "change, most consequential first" };

  function outputsOf(section) {
    for (var i = 0; i < outputTables.length; i++) {
      if (outputTables[i].section === section) return outputTables[i];
    }
    return null;
  }

  function shownRows(ot) {
    var out = [];
    for (var i = 0; i < ot.rows.length; i++) if (!ot.rows[i].hidden) out.push(ot.rows[i]);
    return out;
  }

  function outputAnnounce(ot, text) {
    if (!ot.live) return;
    ot.live.textContent = ot.live.textContent === text ? text + " " : text;
  }

  function rowDetail(row) {
    return document.getElementById(row.getAttribute("data-od") || "");
  }

  function rowLink(row) {
    return row.querySelector(".or-link");
  }

  // Show one row's detail; the old one goes. Null shows none.
  function selectOutput(ot, row) {
    if (ot.sel === row) return;
    if (ot.sel) {
      ot.sel.classList.remove("sel");
      var oldLink = rowLink(ot.sel);
      if (oldLink) oldLink.removeAttribute("aria-current");
      var oldDetail = rowDetail(ot.sel);
      if (oldDetail) oldDetail.classList.remove("sel");
    }
    ot.sel = row;
    var shown = row ? rowDetail(row) : null;
    // A row with no detail (an output left alone, or one the page had no
    // room for): a note in the pane says so.
    if (ot.empty) ot.empty.hidden = !row || !!shown;
    // Structure and Raw JSON switch a detail's two views; with none to
    // switch (no detail, or one that is only a note) they are off.
    var views = !!(shown && shown.querySelector(".od-vr"));
    for (var i = 0; i < ot.ovButtons.length; i++) {
      ot.ovButtons[i].disabled = !views;
      if (views) ot.ovButtons[i].removeAttribute("aria-disabled");
      else ot.ovButtons[i].setAttribute("aria-disabled", "true");
    }
    if (row) {
      row.classList.add("sel");
      var link = rowLink(row);
      if (link) link.setAttribute("aria-current", "true");
      if (shown) shown.classList.add("sel");
    }
    // A new detail starts at its top, where the pane scrolls on its own.
    if (ot.pane) ot.pane.scrollTop = 0;
  }

  // The selected output in the address bar, so a copied link opens on it.
  function writeOutputHash(ot) {
    if (!window.history || !window.history.replaceState || !ot.sel) return;
    window.history.replaceState(null, "", hashFor(ot.section.getAttribute("data-ws"), "outputs", ot.sel.getAttribute("data-od") || ot.sel.id));
  }

  // The table and the detail sit side by side only when the panel is wide
  // enough; otherwise the detail is under the table.
  function outputsStacked(ot) {
    return window.getComputedStyle(ot.wrap).display !== "grid";
  }

  // Bring a row into view inside the page, clear of the pinned bars.
  function showRow(ot, row) {
    var box = row.getBoundingClientRect();
    var top = pinnedHeight(ot.section) + 8;
    if (box.top < top) window.scrollBy(0, box.top - top);
    else if (box.bottom > window.innerHeight) window.scrollBy(0, box.bottom - window.innerHeight + 8);
  }

  function applyOutputFilters(ot) {
    var sensitive = 0;
    var i;
    for (i = 0; i < ot.rows.length; i++) {
      if ((ot.all || !ot.rows[i].hasAttribute("data-noop")) && ot.rows[i].hasAttribute("data-sens")) sensitive++;
    }
    // The count on Sensitive only is of the rows the other filter lists. At
    // none it has nothing to narrow to, so it is off and cannot be pressed.
    if (sensitive === 0) ot.sens = false;
    if (ot.sensButton) {
      setPressed(ot.sensButton, ot.sens);
      ot.sensButton.disabled = sensitive === 0;
      if (sensitive === 0) ot.sensButton.setAttribute("aria-disabled", "true");
      else ot.sensButton.removeAttribute("aria-disabled");
    }
    if (ot.sensCount) setText(ot.sensCount, String(sensitive));
    for (i = 0; i < ot.rows.length; i++) {
      var row = ot.rows[i];
      var show = (ot.all || !row.hasAttribute("data-noop")) && (!ot.sens || row.hasAttribute("data-sens"));
      if (row.hidden === show) row.hidden = !show;
    }
    var shown = shownRows(ot);
    if (ot.none) ot.none.hidden = shown.length > 0;
    if (!ot.sel || ot.sel.hidden) selectOutput(ot, shown[0] || null);
    return shown.length;
  }

  // What a row is called, as the table shows it.
  function rowName(row) {
    var name = rowLink(row) || row.querySelector(".or-nm");
    return name ? name.textContent : "";
  }

  function setOutputFilter(ot, all, sens) {
    var was = ot.sel;
    ot.all = all;
    ot.sens = sens;
    for (var i = 0; i < ot.ofButtons.length; i++) {
      setPressed(ot.ofButtons[i], (ot.ofButtons[i].getAttribute("data-of") === "all") === all);
    }
    var n = applyOutputFilters(ot);
    var text = n === 0 ? "No output matches these filters." : plural(n, "output") + " shown.";
    // The filter hid the selected row, so the first one shown is selected
    // now: the address names it and the read-out says so.
    if (ot.sel && ot.sel !== was) {
      writeOutputHash(ot);
      text += " Selected: " + rowName(ot.sel) + ".";
    }
    outputAnnounce(ot, text);
  }

  // Order the rows by one of the server's precomputed ranks.
  function sortOutputs(ot, by) {
    var attr = by === "name" ? "data-rn" : by === "change" ? "data-rc" : "data-rs";
    var rows = ot.rows.slice();
    rows.sort(function (a, b) { return Number(a.getAttribute(attr)) - Number(b.getAttribute(attr)); });
    for (var i = 0; i < rows.length; i++) ot.body.appendChild(rows[i]);
    ot.rows = rows;
    ot.sort = by;
    for (var h = 0; h < ot.heads.length; h++) {
      var col = ot.heads[h].getAttribute("data-os-col");
      if (col === by) ot.heads[h].setAttribute("aria-sort", SORT_STATE[col] || "other");
      else ot.heads[h].removeAttribute("aria-sort");
    }
    outputAnnounce(ot, "Sorted by " + (SORT_WORDS[by] || by) + ".");
  }

  function setOutputView(ot, raw) {
    ot.wrap.classList.toggle("ov-raw", raw);
    for (var i = 0; i < ot.ovButtons.length; i++) {
      setPressed(ot.ovButtons[i], (ot.ovButtons[i].getAttribute("data-ov") === "raw") === raw);
    }
  }

  // Select the next or previous shown row. Says so at either end.
  function stepOutput(ot, forward, focusLink) {
    var shown = shownRows(ot);
    if (shown.length === 0) return;
    var at = shown.indexOf(ot.sel);
    var next = at === -1 ? shown[0] : shown[at + (forward ? 1 : -1)];
    if (!next) {
      outputAnnounce(ot, forward ? "Last output." : "First output.");
      return;
    }
    selectOutput(ot, next);
    writeOutputHash(ot);
    showRow(ot, next);
    var link = rowLink(next);
    if (focusLink && link) link.focus({ preventScroll: true });
    else outputAnnounce(ot, rowName(next) + ", " + (shown.indexOf(next) + 1) + " of " + shown.length + ".");
  }

  // From the detail back to its row: focus on the row's link, or on the row
  // itself when it has none.
  function backToTable(ot) {
    var row = ot.sel;
    if (!row) {
      ot.panel.focus();
      return;
    }
    var target = rowLink(row);
    if (!target) {
      target = row.querySelector(".or-name");
      target.setAttribute("tabindex", "-1");
    }
    target.focus({ preventScroll: true });
    showRow(ot, row);
  }

  // A link or the keyboard reached an output: make sure no filter hides its
  // row, then select it. The target is an output's detail, or the row of
  // one without a detail.
  function revealOutput(ot, target) {
    var row = null;
    for (var i = 0; i < ot.rows.length; i++) {
      if (ot.rows[i] === target || ot.rows[i].getAttribute("data-od") === target.id) row = ot.rows[i];
    }
    if (!row) return null;
    // Selected first, so lifting the filter keeps it rather than move on.
    selectOutput(ot, row);
    if (row.hidden) setOutputFilter(ot, ot.all || row.hasAttribute("data-noop"), ot.sens && row.hasAttribute("data-sens"));
    return row;
  }

  function wireOutputs(section) {
    var panel = section.querySelector('[role="tabpanel"][data-panel="outputs"]');
    var wrap = panel ? panel.querySelector(".ot") : null;
    var body = wrap ? wrap.querySelector(".ot-table tbody") : null;
    if (!body) return;
    var ot = {
      section: section,
      panel: panel,
      wrap: wrap,
      body: body,
      rows: [].slice.call(body.querySelectorAll("tr.or")),
      heads: [].slice.call(wrap.querySelectorAll("th[data-os-col]")),
      ofButtons: [].slice.call(panel.querySelectorAll("[data-of]")),
      ovButtons: [].slice.call(panel.querySelectorAll("[data-ov]")),
      sensButton: panel.querySelector(".js-osens"),
      sensCount: null,
      none: wrap.querySelector(".ot-none"),
      pane: wrap.querySelector(".od-pane"),
      empty: wrap.querySelector(".od-empty"),
      live: panel.querySelector(".ot-live"),
      all: false,
      sens: false,
      sort: "size",
      sel: null,
    };
    ot.sensCount = ot.sensButton ? ot.sensButton.querySelector(".n") : null;
    // Without the Changed / All pair the table only holds changed outputs.
    ot.all = ot.ofButtons.length === 0;
    outputTables.push(ot);
    wrap.classList.add("md");
    root.classList.add("ko-on");
    applyOutputFilters(ot);

    for (var i = 0; i < ot.ofButtons.length; i++) {
      ot.ofButtons[i].addEventListener("click", function (event) {
        setOutputFilter(ot, event.currentTarget.getAttribute("data-of") === "all", ot.sens);
      });
    }
    if (ot.sensButton) {
      ot.sensButton.addEventListener("click", function () {
        setOutputFilter(ot, ot.all, !ot.sens);
      });
    }
    var sorts = panel.querySelectorAll("[data-os]");
    for (var s = 0; s < sorts.length; s++) {
      sorts[s].addEventListener("click", function (event) {
        sortOutputs(ot, event.currentTarget.getAttribute("data-os"));
      });
    }
    for (var v = 0; v < ot.ovButtons.length; v++) {
      ot.ovButtons[v].addEventListener("click", function (event) {
        setOutputView(ot, event.currentTarget.getAttribute("data-ov") === "raw");
      });
    }
    var steps = panel.querySelectorAll(".js-ostep");
    for (var t = 0; t < steps.length; t++) {
      steps[t].addEventListener("click", function (event) {
        stepOutput(ot, event.currentTarget.getAttribute("data-step") === "1", false);
      });
    }
    var back = panel.querySelector(".js-oback");
    if (back) {
      back.addEventListener("click", function () {
        backToTable(ot);
      });
    }
    // A click anywhere on a row selects it; its link also keeps the address.
    body.addEventListener("click", function (event) {
      var row = event.target.closest ? event.target.closest("tr.or") : null;
      if (!row || row.parentNode !== body) return;
      var link = event.target.closest("a");
      if (link && (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0)) return;
      if (link) event.preventDefault();
      selectOutput(ot, row);
      writeOutputHash(ot);
      var detail = link ? rowDetail(row) : null;
      if (!detail) return;
      // Followed, the link takes focus to the detail's heading, as an
      // anchor would: the keyboard reaches it without passing every row.
      var heading = detail.querySelector(".od-name");
      if (heading) heading.focus({ preventScroll: true });
      // Under the table, the detail is out of sight: take the reader there.
      if (outputsStacked(ot)) {
        var top = detail.getBoundingClientRect().top + window.pageYOffset - pinnedHeight(section) - 8;
        window.scrollTo(0, Math.max(0, top));
      }
    });
  }

  for (var o = 0; o < sections.length; o++) wireOutputs(sections[o]);

  /* ---------- drift ---------- */

  // The server draws every drift row it has room for; the script filters
  // them by outcome and steps through them with j and k.
  var driftPanels = [];

  function driftOf(section) {
    for (var i = 0; i < driftPanels.length; i++) {
      if (driftPanels[i].section === section) return driftPanels[i];
    }
    return null;
  }

  function driftShown(dv) {
    var out = [];
    for (var i = 0; i < dv.rows.length; i++) if (!dv.rows[i].hidden) out.push(dv.rows[i]);
    return out;
  }

  function driftAnnounce(dv, text) {
    if (!dv.live) return;
    dv.live.textContent = dv.live.textContent === text ? text + " " : text;
  }

  function setDriftCurrent(dv, row) {
    if (dv.cur === row) return;
    if (dv.cur) dv.cur.classList.remove("kb-cur");
    dv.cur = row;
    if (row) row.classList.add("kb-cur");
  }

  // The shown row holding focus, if any.
  function focusedDrift(dv) {
    var el = document.activeElement;
    var row = el && el.closest ? el.closest(".dr-row") : null;
    return row && !row.hidden && dv.rows.indexOf(row) !== -1 ? row : null;
  }

  // Show the rows of one outcome filter, or every row ("all").
  function setDriftFilter(dv, value, say) {
    var holder = document.activeElement;
    var lost = false;
    var shown = 0;
    for (var i = 0; i < dv.rows.length; i++) {
      var row = dv.rows[i];
      var hide = value !== "all" && row.getAttribute("data-dr") !== value;
      if (hide && holder && row.contains(holder)) lost = true;
      if (row.hidden !== hide) row.hidden = hide;
      if (!hide) shown++;
    }
    var pressed = null;
    for (var b = 0; b < dv.buttons.length; b++) {
      var on = dv.buttons[b].getAttribute("data-dr-f") === value;
      setPressed(dv.buttons[b], on);
      if (on) pressed = dv.buttons[b];
    }
    if (dv.none) dv.none.hidden = shown > 0;
    if (dv.cur && dv.cur.hidden) setDriftCurrent(dv, null);
    syncDriftAll(dv);
    // Focus does not go down with a row the filter hides.
    if (lost && pressed) pressed.focus();
    if (say) driftAnnounce(dv, shown + (shown === 1 ? " drifted resource shown." : " drifted resources shown."));
  }

  // Move to the next or previous shown row, from the one holding focus or
  // else the current one. Says so at either end.
  function stepDrift(dv, forward) {
    var shown = driftShown(dv);
    if (shown.length === 0) {
      driftAnnounce(dv, "No drifted resource shown.");
      return;
    }
    var from = focusedDrift(dv) || (dv.cur && !dv.cur.hidden ? dv.cur : null);
    var at = from ? shown.indexOf(from) : -1;
    var next = at === -1 ? shown[forward ? 0 : shown.length - 1] : shown[at + (forward ? 1 : -1)];
    if (!next) {
      driftAnnounce(dv, forward ? "Last drifted resource." : "First drifted resource.");
      return;
    }
    setDriftCurrent(dv, next);
    var summary = next.firstElementChild;
    bringIntoView(dv.section, summary);
    summary.focus({ preventScroll: true });
  }

  function toggleDrift(dv) {
    var row = focusedDrift(dv) || (dv.cur && !dv.cur.hidden ? dv.cur : null);
    if (row) row.open = !row.open;
  }

  // Expand all / Collapse all acts on the rows the filter shows, and says
  // Collapse all once every one of them is open.
  function syncDriftAll(dv) {
    if (!dv.all) return;
    var shown = driftShown(dv);
    var open = shown.length > 0;
    for (var i = 0; i < shown.length && open; i++) if (!shown[i].open) open = false;
    dv.all.setAttribute("aria-expanded", open ? "true" : "false");
    dv.all.textContent = open ? "Collapse all" : "Expand all";
  }

  function driftAll(dv) {
    var open = dv.all.getAttribute("aria-expanded") !== "true";
    var shown = driftShown(dv);
    for (var i = 0; i < shown.length; i++) if (shown[i].open !== open) shown[i].open = open;
    syncDriftAll(dv);
  }

  function wireDrift(section) {
    var panel = section.querySelector('[role="tabpanel"][data-panel="drift"]');
    var list = panel ? panel.querySelector(".dr-list") : null;
    if (!list) return;
    var dv = {
      section: section,
      panel: panel,
      rows: [].slice.call(list.querySelectorAll(".dr-row")),
      buttons: [].slice.call(panel.querySelectorAll("[data-dr-f]")),
      none: panel.querySelector(".dr-none"),
      live: panel.querySelector(".dr-live"),
      all: panel.querySelector(".dr-all"),
      syncing: false,
      cur: null,
    };
    driftPanels.push(dv);
    if (dv.rows.length > 0) root.classList.add("kd-on");
    for (var i = 0; i < dv.buttons.length; i++) {
      dv.buttons[i].addEventListener("click", function (event) {
        setDriftFilter(dv, event.currentTarget.getAttribute("data-dr-f"), true);
      });
    }
    if (dv.all) {
      dv.all.addEventListener("click", function () { driftAll(dv); });
      // A row opened or closed any other way: toggle does not bubble, so
      // listen on the way down, and look once for a burst of them.
      list.addEventListener("toggle", function () {
        if (dv.syncing) return;
        dv.syncing = true;
        setTimeout(function () {
          dv.syncing = false;
          syncDriftAll(dv);
        }, 30);
      }, true);
    }
  }

  for (var d = 0; d < sections.length; d++) wireDrift(sections[d]);

  /* ---------- keyboard ---------- */

  // Single keys, so they can be turned off (and are remembered off), and
  // never while typing.
  var keysOn = true;
  try { keysOn = localStorage.getItem(KEYS_KEY) !== "off"; } catch (err) { /* default on */ }

  function applyKeys() {
    root.classList.toggle("kb-off", !keysOn);
    var boxes = document.querySelectorAll(".js-keys");
    for (var i = 0; i < boxes.length; i++) boxes[i].checked = keysOn;
  }

  document.addEventListener("change", function (event) {
    if (!event.target || !event.target.classList || !event.target.classList.contains("js-keys")) return;
    keysOn = event.target.checked;
    try {
      if (keysOn) localStorage.removeItem(KEYS_KEY);
      else localStorage.setItem(KEYS_KEY, "off");
    } catch (err) { /* this page only */ }
    applyKeys();
  });

  function typing(el) {
    if (!el || !el.tagName) return false;
    if (el.isContentEditable || el.tagName === "TEXTAREA" || el.tagName === "SELECT") return true;
    if (el.tagName !== "INPUT") return false;
    var type = (el.getAttribute("type") || "text").toLowerCase();
    return type !== "checkbox" && type !== "radio" && type !== "button";
  }

  function visibleSection() {
    for (var i = 0; i < sections.length; i++) {
      if (!sections[i].hidden) return sections[i];
    }
    return null;
  }

  // The group of the current grouping that j and k are in, and its siblings:
  // modules, types or actions; Flat has none.
  function groupsNow(rv) {
    return stateOf(rv.section).mode === "module" ? rv.mods : rv.alts;
  }

  function stepGroup(rv, forward) {
    var mode = stateOf(rv.section).mode;
    var groups = groupsNow(rv);
    if (groups.length === 0) {
      announce("Flat has no groups.");
      return;
    }
    var from = rv.head || (rv.cur ? (mode === "module" ? rv.cur.mod : rv.cur.alt) : null);
    var at = -1;
    for (var i = 0; i < groups.length; i++) {
      if (groups[i] === from) at = i;
    }
    // Before any group, only forward goes anywhere.
    if (at === -1 && !forward) at = 0;
    for (var k = at + (forward ? 1 : -1); k >= 0 && k < groups.length; k += forward ? 1 : -1) {
      var g = groups[k];
      if (g.cards.length === 0 || g.el.hidden || (rv.hide && g.el.classList.contains("rv-full"))) continue;
      setCurrent(rv, null);
      rv.head = g;
      rv.at = g.first - 1;
      g.el.open = true;
      openAncestors(g.el, rv.panel);
      bringIntoView(rv.section, g.el.firstElementChild);
      g.el.firstElementChild.focus({ preventScroll: true });
      return;
    }
    announce(forward ? "No next group." : "No previous group.");
  }

  function focusedSummary(rv) {
    var el = document.activeElement;
    if (!el || el.tagName !== "SUMMARY" || !rv.panel.contains(el)) return null;
    return el.parentNode;
  }

  // The module Shift+V marks: the one whose summary, or a type of which, has
  // focus, else the one of the current card.
  function moduleNow(rv) {
    var focused = focusedSummary(rv);
    var el = focused ? focused.closest(".grp-mod") : null;
    for (var i = 0; el && i < rv.mods.length; i++) {
      if (rv.mods[i].el === el) return rv.mods[i];
    }
    return rv.cur ? rv.cur.mod : null;
  }

  // The shortcut a key press stands for, or "" for none. A letter goes with
  // no modifier but Shift, and only v with that. "[", "]" and "/" are typed
  // with Option or AltGr (which reports Ctrl+Alt) on some layouts, so only
  // Cmd, and Ctrl without Alt, rule them out.
  function shortcutOf(event) {
    var key = event.key;
    if (event.isComposing || event.metaKey) return "";
    if (key === "[" || key === "]" || key === "/") return event.ctrlKey && !event.altKey ? "" : key;
    if (event.ctrlKey || event.altKey) return "";
    if (["j", "k", "J", "K", "o", "O", "v", "V", "n", "N"].indexOf(key) === -1) return "";
    return event.shiftKey && key !== "v" && key !== "V" ? "" : key;
  }

  document.addEventListener("keydown", function (event) {
    if (!keysOn || event.defaultPrevented || typing(event.target)) return;
    var key = shortcutOf(event);
    if (key === "") return;
    var section = visibleSection();
    var lower = key.toLowerCase();
    // In the Outputs tab, j and k step through its table.
    var ot = section ? outputsOf(section) : null;
    if (ot && !ot.panel.hidden && (lower === "j" || lower === "k")) {
      event.preventDefault();
      root.classList.add("kb-used");
      stepOutput(ot, lower === "j", true);
      return;
    }
    // In the Drift tab, j and k step through its rows and o opens one.
    var dv = section ? driftOf(section) : null;
    if (dv && !dv.panel.hidden && (lower === "j" || lower === "k" || lower === "o")) {
      event.preventDefault();
      root.classList.add("kb-used");
      if (lower === "o") toggleDrift(dv);
      else stepDrift(dv, lower === "j");
      return;
    }
    var rv = section ? reviewOf(section) : null;
    if (!rv) return;
    if (!changesShown(rv)) {
      // Only these reach for the Changes tab from another one.
      if (lower !== "n" && key !== "/") return;
      selectTab(section, "changes");
      writeHash(section);
    }
    event.preventDefault();
    root.classList.add("kb-used");

    if (key === "/") {
      var search = rv.panel.querySelector(".search");
      if (search) {
        search.focus();
        search.select();
      }
    } else if (lower === "j" || lower === "k") {
      var next = step(rv, lower === "j");
      if (next) focusCard(rv, next);
      else announce(lower === "j" ? "Last resource." : "First resource.");
    } else if (key === "[" || key === "]") {
      stepGroup(rv, key === "]");
    } else if (lower === "o") {
      var fold = focusedSummary(rv) || (rv.cur ? rv.cur.el : null);
      if (fold) fold.open = !fold.open;
    } else if (lower === "n") {
      nextUnreviewed(rv);
    } else if (lower === "v" && event.shiftKey) {
      var mod = moduleNow(rv);
      if (!mod) return;
      var holder = document.activeElement;
      toggleGroup(rv, mod);
      if (rv.cur) afterHide(rv, rv.cur);
      keepFocus(rv, document.activeElement === holder ? holder : null, mod.cards);
    } else if (lower === "v" && rv.cur) {
      toggleCard(rv, rv.cur);
    }
  });

  applyKeys();
  // Review controls show from here on; without the script they never do.
  for (var w = 0; w < sections.length; w++) {
    if ((sections[w].getAttribute("data-rv-key") || "").indexOf(REVIEW_PREFIX) === 0) root.classList.add("rv-on");
  }

  /* ---------- deep links ---------- */

  function openFromHash() {
    var slugs = [];
    for (var i = 0; i < sections.length; i++) slugs.push(sections[i].getAttribute("data-ws"));
    var link = parseHash(window.location.hash, slugs);
    if (!link.ws && !link.anchor) return;

    var section = link.ws ? sectionFor(link.ws) : null;
    // An anchor names one card or group, and the panel holding it decides the
    // tab whatever the link says. It must sit in the workspace the link
    // names, if it names one.
    var target = link.anchor ? document.getElementById(link.anchor) : null;
    var owner = target && target.closest ? target.closest(".ws") : null;
    if (!owner || (section && owner !== section)) target = null;
    if (!section) section = target ? owner : null;
    // Nothing on this page matches: keep showing what is already there.
    if (!section) return;

    selectWorkspace(section.getAttribute("data-ws"), false);
    if (target) reveal(section, target);
    else selectTab(section, link.tab);
  }

  if (sections.length > 0) {
    selectWorkspace(sections[0].getAttribute("data-ws"), false);
    openFromHash();
    // An older "#<anchor>" link is also a plain element id, so once the page
    // has loaded the browser scrolls to it on its own, flush with the top
    // edge and under the sticky bars. Scroll again after that, unless the
    // reader has gone somewhere else in the meantime.
    var landing = window.location.hash;
    if (landing) {
      window.addEventListener("load", function () {
        setTimeout(function () {
          if (window.location.hash === landing) openFromHash();
        }, 0);
      });
    }
  }
  window.addEventListener("hashchange", openFromHash);

  /* ---------- outline, risk banner, repeated changes and skip link ---------- */

  document.addEventListener("click", function (event) {
    var origin = event.target;
    if (!origin || !origin.closest) return;

    // The skip link only moves focus. Its "#main" is no workspace or card,
    // so it never becomes the location hash the links here are read from.
    var skip = origin.closest(".skip-link");
    if (skip) {
      event.preventDefault();
      var main = document.getElementById((skip.getAttribute("href") || "").slice(1));
      if (main) main.focus();
      return;
    }

    var toggle = origin.closest(".ol-toggle");
    if (toggle) {
      toggleOutline(toggle);
      return;
    }

    var node = origin.closest(".ol-link");
    if (node) {
      var id = node.getAttribute("data-target");
      var group = id ? document.getElementById(id) : null;
      var owner = group ? group.closest(".ws") : null;
      if (!owner) return;
      reveal(owner, group);
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, "", hashFor(owner.getAttribute("data-ws"), "changes", id));
      }
      return;
    }

    // Banner links are ordinary hash links; following the same one twice
    // changes nothing, so resolve it here instead.
    var jump = origin.closest(".js-jump");
    if (jump) {
      event.preventDefault();
      var before = window.location.hash;
      window.location.hash = jump.getAttribute("href");
      if (window.location.hash === before) openFromHash();
      return;
    }

    var only = origin.closest(".js-only-risky");
    if (only) {
      var section = only.closest(".ws");
      if (!section) return;
      var panel = changesPanel(section);
      var input = panel ? panel.querySelector(".search") : null;
      if (input) input.value = "";
      selectTab(section, "changes");
      writeHash(section);
      setFilter(section, "delete replace");
      return;
    }

    // List, on a repeated change: like "Show only these", it replaces the
    // filter with the resources that share the change. Pressed again, or
    // Clear in the toolbar, takes the change out of the filter.
    var list = origin.closest(".js-rep-list, .js-rep-clear");
    if (list) {
      var listed = list.closest(".ws");
      if (!listed) return;
      var current = listed.getAttribute("data-filter") || "all";
      var rep = list.getAttribute("data-rep-list") || "";
      if (rep === "" || filterRep(current) === rep) {
        setFilter(listed, withRep(current, ""));
        return;
      }
      var changes = changesPanel(listed);
      var search = changes ? changes.querySelector(".search") : null;
      if (search) search.value = "";
      setFilter(listed, withRep("all", rep));
    }
  });

  /* ---------- copy a link to a single resource ---------- */

  document.addEventListener("click", function (event) {
    var button = event.target.closest && event.target.closest(".js-anchor");
    if (!button) return;
    event.preventDefault();
    var anchor = button.getAttribute("data-anchor");
    var section = button.closest(".ws");
    var panel = button.closest('[role="tabpanel"]');
    var hash = section && panel
      ? hashFor(section.getAttribute("data-ws"), panel.getAttribute("data-panel"), anchor)
      : "#" + anchor;
    var url = window.location.href.split("#")[0] + hash;
    var restore = button.textContent;
    function done(text) {
      button.textContent = text;
      setTimeout(function () { button.textContent = restore; }, 1200);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { done("copied"); }, function () { done("press ⌘C"); });
    } else {
      done("press ⌘C");
    }
  });

  /* ---------- inside an open card ---------- */

  // Unified or Split, and wrapping, are one choice for the whole page, kept
  // like the theme and drawn by classes on the root: switching never walks
  // the cards. A card's bar only shows and sets that choice.
  var LAYOUT_KEY = "tf-diff-viz:diff-layout";
  var WRAP_KEY = "tf-diff-viz:diff-wrap";

  function savedChoice(key) {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function saveChoice(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* private browsing */ }
  }

  root.classList.toggle("ld-split", savedChoice(LAYOUT_KEY) === "split");
  root.classList.toggle("ld-wrap", savedChoice(WRAP_KEY) === "on");
  root.classList.add("dv-on");

  function cardButton(className, text) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = text;
    return button;
  }

  // The bars of open cards say what the page shows; nothing else changes.
  function syncCardBars(only) {
    var split = root.classList.contains("ld-split") ? "true" : "false";
    var wrap = root.classList.contains("ld-wrap") ? "true" : "false";
    var bars = only ? [only] : document.querySelectorAll(".ct");
    for (var i = 0; i < bars.length; i++) {
      var modes = bars[i].querySelectorAll("[data-ld]");
      for (var j = 0; j < modes.length; j++) {
        modes[j].setAttribute("aria-pressed", modes[j].getAttribute("data-ld") === "split" ? split : split === "true" ? "false" : "true");
      }
      var wrapButton = bars[i].querySelector(".js-ld-wrap");
      if (wrapButton) wrapButton.setAttribute("aria-pressed", wrap);
    }
  }

  function cardBody(card) {
    for (var el = card.firstElementChild; el; el = el.nextElementSibling) {
      if (el.classList.contains("cb")) return el;
    }
    return null;
  }

  // A card gets its bar the first time it is open: layout only with a line
  // diff of two sides, wrapping with any long value, and always Copy address
  // and Link.
  function addCardBar(card) {
    var body = cardBody(card);
    if (!body || (body.firstElementChild && body.firstElementChild.classList.contains("ct"))) return;
    var bar = document.createElement("div");
    bar.className = "ct";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "Card");
    if (body.querySelector(".ldv")) {
      if (body.querySelector(".ldv:not(.ldv1)")) {
        var modes = document.createElement("span");
        modes.className = "seg ct-lay";
        modes.setAttribute("role", "group");
        modes.setAttribute("aria-label", "Diff layout");
        var unified = cardButton("", "Unified");
        unified.setAttribute("data-ld", "unified");
        var split = cardButton("", "Split");
        split.setAttribute("data-ld", "split");
        modes.appendChild(unified);
        modes.appendChild(split);
        bar.appendChild(modes);
      }
      var wrapFrame = document.createElement("span");
      wrapFrame.className = "seg";
      wrapFrame.appendChild(cardButton("fold-btn js-ld-wrap", "Wrap long lines"));
      bar.appendChild(wrapFrame);
    }
    var end = document.createElement("span");
    end.className = "ct-end";
    end.appendChild(cardButton("icon-btn js-copy-addr", "Copy address"));
    var link = cardButton("icon-btn js-anchor", "Link");
    link.setAttribute("data-anchor", card.id);
    end.appendChild(link);
    bar.appendChild(end);
    body.insertBefore(bar, body.firstChild);
    syncCardBars(bar);
  }

  // A folded run arrives as one text, its first line's numbers on the fold;
  // opened, it becomes numbered lines like the rest. Text nodes are split at
  // line breaks, and a cut line's marker goes with its line.
  function numberFold(fold) {
    var text = fold.querySelector("pre.lfp");
    if (!text) return;
    var o = Number(fold.getAttribute("data-o"));
    var n = fold.hasAttribute("data-n") ? Number(fold.getAttribute("data-n")) : -1;
    var list = document.createElement("ul");
    function nextLine() {
      var li = document.createElement("li");
      li.className = n < 0 ? "ls" : "lc";
      li.setAttribute("data-o", String(o));
      o++;
      if (n >= 0) {
        li.setAttribute("data-n", String(n));
        n++;
      }
      list.appendChild(li);
      return li;
    }
    var line = nextLine();
    for (var node = text.firstChild; node; node = node.nextSibling) {
      if (node.nodeType !== 3) {
        line.appendChild(node.cloneNode(true));
        continue;
      }
      var parts = node.nodeValue.split("\n");
      for (var k = 0; k < parts.length; k++) {
        if (k > 0) line = nextLine();
        if (parts[k] !== "") line.appendChild(document.createTextNode(parts[k]));
      }
    }
    text.parentNode.replaceChild(list, text);
  }

  // Expand all says whether every fold of its value is open.
  function syncExpandAll(value) {
    var button = value.querySelector(".js-lv-all");
    if (!button) return;
    var folds = value.querySelectorAll(".lf > details");
    var all = folds.length > 0;
    for (var i = 0; i < folds.length; i++) {
      if (!folds[i].open) all = false;
    }
    button.setAttribute("aria-pressed", all ? "true" : "false");
  }

  // Toggle does not bubble: listen on the way down. Only the card or value
  // that changed is looked at.
  document.addEventListener("toggle", function (event) {
    var el = event.target;
    if (!el || !el.classList) return;
    if (el.classList.contains("res")) {
      if (el.open) addCardBar(el);
      return;
    }
    if (el.parentNode && el.parentNode.classList && el.parentNode.classList.contains("lf")) {
      if (el.open) numberFold(el.parentNode);
      var value = el.closest(".dl-lv");
      if (value) syncExpandAll(value);
    }
  }, true);

  var openCards = document.querySelectorAll(".res[open]");
  for (var oc = 0; oc < openCards.length; oc++) addCardBar(openCards[oc]);

  // Copy, saying on the button what happened, as Link does.
  function copyText(button, label, text) {
    var restore = label.textContent;
    function done(said) {
      label.textContent = said;
      setTimeout(function () { label.textContent = restore; }, 1200);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done("Copied"); }, function () { done("Press ⌘C"); });
    } else {
      done("Press ⌘C");
    }
  }

  // The value as the plan has it: the original text kept for a formatted
  // value, or else the lines of the side shown, which the page then holds
  // whole.
  function valueText(value, button) {
    var original = value.querySelector(".lv-orig");
    if (original) return original.textContent;
    // A fold not opened yet holds its lines as one text, already joined.
    var rows = value.querySelectorAll(".ldi .lc, .ldi .la, .ldi .ls, .ldi .lfp");
    var lines = [];
    for (var i = 0; i < rows.length; i++) lines.push(rows[i].textContent);
    return lines.join("\n") + (button.getAttribute("data-nl") === "1" ? "\n" : "");
  }

  // Keep the pressed button where it was while every open card reflows.
  function keepInPlace(button, change) {
    var before = button.getBoundingClientRect().top;
    change();
    var after = button.getBoundingClientRect().top;
    if (after !== before) window.scrollBy(0, after - before);
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var mode = target.closest(".ct [data-ld]");
    if (mode) {
      var split = mode.getAttribute("data-ld") === "split";
      keepInPlace(mode, function () {
        root.classList.toggle("ld-split", split);
        syncCardBars();
      });
      saveChoice(LAYOUT_KEY, split ? "split" : "unified");
      return;
    }
    var wrapButton = target.closest(".js-ld-wrap");
    if (wrapButton) {
      var wrap = !root.classList.contains("ld-wrap");
      keepInPlace(wrapButton, function () {
        root.classList.toggle("ld-wrap", wrap);
        syncCardBars();
      });
      saveChoice(WRAP_KEY, wrap ? "on" : "off");
      return;
    }
    var expand = target.closest(".js-lv-all");
    if (expand) {
      var value = expand.closest(".dl-lv");
      var open = expand.getAttribute("aria-pressed") !== "true";
      var folds = value ? value.querySelectorAll(".lf > details") : [];
      for (var i = 0; i < folds.length; i++) folds[i].open = open;
      expand.setAttribute("aria-pressed", open ? "true" : "false");
      return;
    }
    var copyAddress = target.closest(".js-copy-addr");
    if (copyAddress) {
      var card = copyAddress.closest(".res");
      var address = card ? card.querySelector(".addr") : null;
      if (address) copyText(copyAddress, copyAddress, address.textContent);
      return;
    }
    var copyValue = target.closest(".js-lv-copy");
    if (copyValue) {
      var holder = copyValue.closest(".dl-lv");
      var label = copyValue.querySelector(".btl") || copyValue;
      if (holder) copyText(copyValue, label, valueText(holder, copyValue));
    }
  });

  /* ---------- print ---------- */

  // Paper shows everything: every closed fold opens for printing, and the
  // ones this opened close again after. The stylesheet unfolds the rows.
  var openedForPrint = [];
  window.addEventListener("beforeprint", function () {
    var closed = document.querySelectorAll("details:not([open])");
    for (var i = 0; i < closed.length; i++) {
      closed[i].open = true;
      openedForPrint.push(closed[i]);
    }
  });
  window.addEventListener("afterprint", function () {
    for (var i = 0; i < openedForPrint.length; i++) openedForPrint[i].open = false;
    openedForPrint = [];
  });
})();
`,yr=Ke(ei,!0),gu=String.raw`
  /* ---------- modules ---------- */

  // The server draws the module rows it has room for, in tree order. The
  // script shows the rows of one filter, by a token on each row, and draws
  // them as a tree or flat, by a class on the table: nothing is re-rendered.
  function wireModules(section) {
    var panel = section.querySelector('[role="tabpanel"][data-panel="modules"]');
    var table = panel ? panel.querySelector(".mt-table") : null;
    if (!table) return;
    var rows = [].slice.call(table.querySelectorAll("tbody > tr.mr"));
    var buttons = [].slice.call(panel.querySelectorAll("[data-mf-f]"));
    var views = [].slice.call(panel.querySelectorAll("[data-mv]"));
    var none = panel.querySelector(".mt-none");
    var live = panel.querySelector(".mt-live");

    // A row whose nearest ancestor row the filter hides spells out its
    // whole address, in the tree too. data-mp is that row's index.
    var markOrphans = function () {
      for (var i = 0; i < rows.length; i++) {
        var at = rows[i].getAttribute("data-mp");
        var parent = at === null ? null : rows[Number(at)];
        rows[i].classList.toggle("mr-up", !!parent && parent.hidden);
      }
    };

    var setFilter = function (value, say) {
      var holder = document.activeElement;
      var lost = false;
      var shown = 0;
      for (var i = 0; i < rows.length; i++) {
        var hide = value !== "all" && !hasToken(rows[i].getAttribute("data-mf"), value);
        if (hide && holder && rows[i].contains(holder)) lost = true;
        if (rows[i].hidden !== hide) rows[i].hidden = hide;
        if (!hide) shown++;
      }
      var pressed = null;
      for (var b = 0; b < buttons.length; b++) {
        var on = buttons[b].getAttribute("data-mf-f") === value;
        setPressed(buttons[b], on);
        if (on) pressed = buttons[b];
      }
      markOrphans();
      if (none) none.hidden = shown > 0;
      // Focus does not go down with a row the filter hides.
      if (lost && pressed) pressed.focus();
      if (say && live) {
        var text = shown + (shown === 1 ? " module shown." : " modules shown.");
        live.textContent = live.textContent === text ? text + " " : text;
      }
    };

    var setView = function (view) {
      table.classList.toggle("mt-flat", view === "flat");
      for (var v = 0; v < views.length; v++) setPressed(views[v], views[v].getAttribute("data-mv") === view);
    };

    for (var f = 0; f < buttons.length; f++) {
      buttons[f].addEventListener("click", function (event) {
        setFilter(event.currentTarget.getAttribute("data-mf-f"), true);
      });
    }
    for (var w = 0; w < views.length; w++) {
      views[w].addEventListener("click", function (event) {
        setView(event.currentTarget.getAttribute("data-mv"));
      });
    }
  }

  for (var mo = 0; mo < sections.length; mo++) wireModules(sections[mo]);
`,Zn=`  for (var d = 0; d < sections.length; d++) wireDrift(sections[d]);
`;function mu(e){let t=e.indexOf(Zn);if(t===-1||e.indexOf(Zn,t+1)!==-1)throw new Error("client: no single place for the Modules part");let r=t+Zn.length;return e.slice(0,r)+gu+e.slice(r)}var xr=Ke(mu(ei),!0);var bu=Ss(),vu=ks(),wu=$s(),Dt=Ke(String.raw`
*, *::before, *::after { box-sizing: border-box; }

:root {
  color-scheme: light dark;

  /* Kept in sync with the real element by the client script: the top bar grows
     when its contents wrap, and every sticky offset below depends on it. */
  --topbar-h: 54px;
  --main-pad: 28px;
}

${bu}

body {
  margin: 0;
  font-family: var(--font-ui);
  font-size: 14px;
  line-height: 1.5;
  background: var(--bg-sunken);
  color: var(--text);
  -webkit-font-smoothing: antialiased;
}

a { color: var(--link); }
:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; border-radius: 4px; }

/* Read out by a screen reader, never drawn. */
.sr {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}

/* First stop for the keyboard, past the sidebar: hidden like .sr until it
   has focus, then drawn over the top bar. */
.skip-link:not(:focus) {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
.skip-link:focus {
  position: fixed;
  top: 8px;
  left: 8px;
  z-index: 40;
  padding: 8px 14px;
  background: var(--surface);
  color: var(--link);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-btn);
  font-weight: 600;
}
/* The skip link's target takes focus only so Tab carries on from there. */
main:focus { outline: none; }

/* Counts coloured by the action they count. */
.c-create { color: var(--create); }
.c-update { color: var(--update); }
.c-replace { color: var(--replace); }
.c-delete { color: var(--delete); }
.c-read { color: var(--read); }
.c-forget { color: var(--forget); }

/* ---------- top bar ---------- */

.topbar {
  display: flex;
  align-items: center;
  /* Must wrap: on a 320px screen the wordmark, metadata and theme button do
     not fit on one line, and the sticky offsets below track the real height. */
  flex-wrap: wrap;
  gap: 16px;
  padding: 12px 20px;
  background: var(--topbar-bg);
  color: var(--topbar-text);
  border-bottom: 1px solid var(--topbar-border);
  position: sticky;
  top: 0;
  z-index: 30;
}
.brand { display: flex; align-items: baseline; gap: 8px; font-weight: 600; letter-spacing: -0.01em; white-space: nowrap; }
.brand .mark { color: var(--mark); font-family: var(--font-mono); font-size: 16px; }
.topbar .meta { color: var(--topbar-muted); font-size: 12px; display: flex; gap: 14px; flex-wrap: wrap; }
.topbar .meta code { font-family: var(--font-mono); }
.topbar .meta a { color: var(--topbar-link); }
.topbar .spacer { margin-left: auto; }
.topbar .controls { display: flex; align-items: center; gap: 8px; }
.topbar .icon-btn {
  background: transparent;
  color: var(--topbar-text);
  border-color: var(--topbar-border);
  border-radius: var(--radius-btn);
}
.topbar .icon-btn:hover { background: rgba(127, 127, 127, 0.18); color: var(--topbar-text); }
.topbar select.icon-btn option { background: var(--surface); color: var(--text); }

.icon-btn {
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-muted);
  border-radius: var(--radius-sm);
  padding: 5px 10px;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  line-height: 1.4;
}
.icon-btn:hover { background: var(--surface-alt); color: var(--text); }

/* ---------- layout ---------- */

.app { display: grid; grid-template-columns: 264px minmax(0, 1fr); align-items: start; }

/* Compact workspace switcher, used wherever the sidebar does not fit. */
.ws-picker-wrap { display: none; align-items: center; gap: 8px; margin-bottom: 16px; }
.ws-picker-wrap label { font-size: 12px; color: var(--text-muted); white-space: nowrap; }
.ws-picker {
  flex: 1 1 auto;
  min-width: 0;
  font: inherit;
  font-size: 13px;
  padding: 7px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text);
}


.sidebar {
  position: sticky;
  top: var(--topbar-h);
  max-height: calc(100vh - var(--topbar-h));
  overflow-y: auto;
  padding: 16px 12px 32px;
  border-right: 1px solid var(--border);
  background: var(--bg-sunken);
}
.sidebar h2 {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-faint);
  margin: 0 8px 8px;
  font-weight: 600;
}
.ws-link {
  display: block;
  width: 100%;
  text-align: left;
  border: 1px solid transparent;
  background: none;
  border-radius: var(--radius-sm);
  padding: 8px 10px;
  margin-bottom: 2px;
  cursor: pointer;
  font: inherit;
  color: var(--text);
}
.ws-link:hover { background: var(--surface-alt); }
.ws-link.active { background: var(--surface); border-color: var(--border); box-shadow: var(--shadow); }
.ws-link .name { font-weight: 600; font-size: 13px; display: block; word-break: break-word; }
.ws-link .dir { font-family: var(--font-mono); font-size: 11px; color: var(--text-faint); display: block; word-break: break-all; }
.ws-link .mini { display: flex; gap: 8px; margin-top: 4px; font-size: 11px; font-family: var(--font-mono); }
.ws-link .mini .zero { color: var(--text-faint); }

/* Outline: module › type tree of the workspace on screen. */
.outline-box { margin-top: 22px; }
.sidebar > .outline-box:first-child { margin-top: 0; }
.ol-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin: 0 8px 8px; }
.sidebar .ol-head h2 { margin: 0; }
.ol-sub { font-size: 11px; color: var(--text-faint); white-space: nowrap; }
.ol-filter {
  width: 100%;
  font: inherit;
  font-size: 12.5px;
  padding: 6px 9px;
  margin-bottom: 8px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text);
}
.ol-filter::placeholder { color: var(--text-faint); }
.outline ul { list-style: none; margin: 0; padding: 0; }
.outline .ol-types { padding-left: 20px; }
.ol-row { display: flex; align-items: flex-start; }
.ol-toggle {
  flex: none;
  width: 20px;
  height: 26px;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  color: var(--text-faint);
}
.ol-toggle:focus-visible { outline-offset: -2px; }
.ol-toggle[aria-expanded="true"] .chev { transform: rotate(90deg); }
.ol-link {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: 6px;
  width: 100%;
  padding: 4px 6px;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  font: inherit;
  font-size: 12px;
  text-align: left;
  color: var(--text);
  cursor: pointer;
}
.ol-link:hover { background: var(--surface-alt); }
.ol-types .ol-link { color: var(--text-muted); }
.ol-name { font-family: var(--font-mono); min-width: 0; word-break: break-word; overflow-wrap: anywhere; }
.ol-mark { font-family: var(--font-mono); font-size: 11px; flex: none; }
.ol-n { margin-left: auto; padding-left: 4px; color: var(--text-faint); font-size: 11px; font-variant-numeric: tabular-nums; flex: none; }
.ol-note { font-size: 11px; color: var(--text-faint); margin: 10px 8px 0; }

main { padding: 24px var(--main-pad) 96px; max-width: 1180px; min-width: 0; }

/* ---------- workspace header ---------- */

/* The title shares its line with review progress when there is room. */
.ws-head { margin-bottom: 18px; display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 14px; }
.ws-head h1 { font-size: 22px; margin: 0 0 6px; letter-spacing: -0.02em; flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.ws-head .sub { color: var(--text-muted); font-size: 12.5px; display: flex; gap: 14px; flex-wrap: wrap; flex: 1 1 100%; }
.ws-head .sub code { font-family: var(--font-mono); }

.stats { display: flex; gap: 8px; flex-wrap: wrap; margin: 14px 0 18px; }
.stat {
  display: flex;
  align-items: baseline;
  gap: 7px;
  padding: 7px 13px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  font-size: 12.5px;
}
.stat b { font-size: 15px; font-variant-numeric: tabular-nums; }
.stat.is-zero { opacity: 0.5; }
.stat .glyph { font-family: var(--font-mono); font-weight: 700; }
.stat-create .glyph, .stat-create b { color: var(--create); }
.stat-update .glyph, .stat-update b { color: var(--update); }
.stat-delete .glyph, .stat-delete b { color: var(--delete); }
.stat-replace .glyph, .stat-replace b { color: var(--replace); }
.stat-read .glyph, .stat-read b { color: var(--read); }
.stat-forget .glyph, .stat-forget b { color: var(--forget); }
/* The counts that can act become buttons once the script runs (wireStats):
   an action's count filters Changes, "to read" opens Data reads. They look
   as the text does until hovered or pressed. */
button.stat {
  font-family: inherit;
  line-height: inherit;
  letter-spacing: inherit;
  color: inherit;
  text-align: inherit;
  margin: 0;
  cursor: pointer;
}
button.stat:hover { border-color: var(--border-strong); }
/* Pressed as a filter pill is: the accent behind the contrast colour, which
   every part takes, a second ring and a heavier verb. */
button.stat[aria-pressed="true"] {
  background: var(--accent);
  border-color: var(--accent);
  box-shadow: inset 0 0 0 1px var(--accent);
  color: var(--accent-contrast);
}
button.stat[aria-pressed="true"] .glyph, button.stat[aria-pressed="true"] b { color: inherit; }
button.stat[aria-pressed="true"] span { font-weight: 600; }

.banner {
  border: 1px solid var(--border);
  border-left: 3px solid var(--update);
  background: var(--update-bg);
  border-radius: var(--radius);
  padding: 10px 14px;
  margin-bottom: 16px;
  font-size: 13px;
}
.banner.danger { border-left-color: var(--delete); background: var(--delete-bg); }
.banner strong { font-weight: 600; }

/* Destroys and replaces: what they are, a few links, and a filter to see all. */
.risk { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; }
.risk-text { flex: 1 1 100%; }
.risk-list { flex: 1 1 auto; min-width: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; font-size: 12.5px; }
.risk-link { font-family: var(--font-mono); word-break: break-all; }
.risk-sep { color: var(--text-faint); }
.risk-more { color: var(--text-muted); white-space: nowrap; }
.risk-only { margin-left: auto; flex: none; }

/* ---------- tabs ---------- */

/* Six sections do not fit across a phone, so the row scrolls sideways rather
   than widening the page. A scrolling box clips whatever hangs over its edge,
   which rules out the usual negative margin over a bottom border: the rule
   under the row is an inset shadow, and the selected tab's border covers it. */
.tabs {
  display: flex;
  gap: 4px;
  box-shadow: inset 0 -1px 0 var(--border);
  margin: 18px 0 0;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: thin;
  /* Offset parent of the tabs, for the script that scrolls one into view. */
  position: relative;
}
.tab {
  flex: none;
  white-space: nowrap;
  border: none;
  background: none;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-muted);
  padding: 8px 14px;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  border-radius: var(--radius-sm) var(--radius-sm) 0 0;
}
/* Drawn inside: the scrolling row would clip a ring around the button. */
.tab:focus-visible { outline-offset: -2px; }
.tab:hover { color: var(--text); background: var(--surface-alt); }
.tab[aria-selected="true"] { color: var(--accent); border-bottom-color: var(--accent); }
.tab .n {
  font-variant-numeric: tabular-nums;
  font-weight: 500;
  opacity: 0.7;
  margin-left: 6px;
  font-size: 12px;
}
/* Read out between label and count, but takes no room. */
.tab-sep { font-size: 0; }
.tabpanel { padding-top: 4px; }
/* A panel that opens with a heading or a note needs air under the tab row;
   the Changes toolbar brings its own. */
.tabpanel > section.block:first-child,
.tabpanel > .prov-note:first-child { margin-top: 18px; }

/* ---------- providers ---------- */

.prov {
  background: var(--surface);
  border: 1px solid var(--border);
  border-left: 3px solid var(--accent);
  border-radius: var(--radius);
  padding: 12px 14px;
  margin-bottom: 8px;
}
.prov-head { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.prov-name { font-family: var(--font-mono); font-size: 14px; font-weight: 600; }
.prov-badge {
  font-size: 10.5px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 999px;
  font-family: var(--font-mono);
  background: var(--surface-alt);
  color: var(--text-muted);
  border: 1px solid var(--border);
}
.prov-badge.alias { color: var(--accent); border-color: var(--accent); }
.prov-count { margin-left: auto; color: var(--text-muted); font-size: 12px; white-space: nowrap; }
.prov-source {
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--text-faint);
  margin-top: 3px;
  word-break: break-all;
}
.prov-settings { margin-top: 10px; display: grid; gap: 2px; }
.ps {
  display: flex;
  gap: 7px;
  align-items: baseline;
  flex-wrap: wrap;
  font-family: var(--font-mono);
  font-size: 12.5px;
  padding: 2px 8px;
  border-radius: 4px;
  background: var(--surface-alt);
}
.ps-k { font-weight: 600; }
.prov-none { color: var(--text-faint); font-style: italic; font-size: 12.5px; margin-top: 8px; }
.prov-note {
  color: var(--text-muted);
  font-size: 12px;
  margin: 0 0 14px;
}

/* ---------- toolbar ---------- */

.toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
  position: sticky;
  top: var(--topbar-h);
  z-index: 20;
  /* Bleed into the page gutters so nothing scrolls past it at the edges. */
  margin: 0 calc(var(--main-pad) * -1) 16px;
  padding: 10px var(--main-pad);
  background: var(--bg-sunken);
  border-bottom: 1px solid var(--border);
}
.search {
  flex: 1 1 260px;
  min-width: 200px;
  padding: 7px 11px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text);
  font: inherit;
  font-size: 13px;
}
.search::placeholder { color: var(--text-faint); }
.pills { display: flex; gap: 6px; flex-wrap: wrap; }
.pill {
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-muted);
  border-radius: 999px;
  padding: 5px 12px;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}
.pill:hover { border-color: var(--border-strong); color: var(--text); }
.pill[aria-pressed="true"] { background: var(--accent); border-color: var(--accent); color: var(--accent-contrast); font-weight: 600; }
/* The count is set apart by weight, not opacity: in the pill's own colour it
   keeps the label's contrast, pressed or not. */
.pill .n { font-variant-numeric: tabular-nums; font-weight: 400; margin-left: 4px; }

/* Group by and Expand to: segmented rows of toggle buttons, on a line of their own. */
.views { flex: 1 1 100%; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 18px; }
.seg-wrap { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; min-width: 0; }
.seg-label { font-size: 12px; color: var(--text-muted); white-space: nowrap; }
.seg {
  display: inline-flex;
  flex-wrap: wrap;
  max-width: 100%;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  overflow: hidden;
}
.seg button {
  border: none;
  border-left: 1px solid var(--border);
  background: none;
  font: inherit;
  font-size: 12px;
  line-height: 1.4;
  padding: 5px 10px;
  color: var(--text-muted);
  cursor: pointer;
  white-space: nowrap;
}
.seg button:first-child { border-left: none; }
.seg button:hover { background: var(--surface-alt); color: var(--text); }
/* The row clips anything drawn outside it, so the focus ring goes inside. */
.seg button:focus-visible { outline-offset: -2px; }
.seg button[aria-pressed="true"] { background: var(--read-bg); color: var(--accent); font-weight: 600; }
/* Fold repeated changes: a lone toggle in a segmented frame, with a box that
   is ticked while it is on. currentColor keeps the box legible on every skin. */
.fold-btn::before {
  content: "";
  display: inline-block;
  box-sizing: border-box;
  width: 12px;
  height: 12px;
  margin-right: 6px;
  vertical-align: -2px;
  border: 1px solid currentColor;
  border-radius: 3px;
  font-size: 10px;
  font-weight: 700;
  line-height: 10px;
  text-align: center;
}
.fold-btn[aria-pressed="true"]::before { content: "\2713"; content: "\2713" / ""; }
/* Which repeated change a List button filtered the cards down to. */
.rep-active {
  flex: 1 1 100%;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  min-width: 0;
  font-size: 12px;
  color: var(--text-muted);
}
.rep-active-what {
  font-family: var(--font-mono);
  color: var(--text);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 1px 6px;
  min-width: 0;
  overflow-wrap: anywhere;
}

/* ---------- module and type groups ---------- */

.grp {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  margin-bottom: 12px;
  overflow: hidden;
}
.grp > summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
  padding: 10px 14px;
  cursor: pointer;
  list-style: none;
  user-select: none;
}
.grp > summary::-webkit-details-marker { display: none; }
.grp > summary:hover { background: var(--surface-alt); }
.grp > summary:focus-visible, .res > summary:focus-visible { outline-offset: -2px; }
.grp[open] > summary { border-bottom: 1px solid var(--border); }
.grp[open] > summary > .chev { transform: rotate(90deg); }
.grp-name { font-family: var(--font-mono); font-size: 13.5px; font-weight: 600; min-width: 0; word-break: break-all; }
.badge {
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
  padding: 0 7px;
  border-radius: 999px;
  background: var(--surface-alt);
  border: 1px solid var(--border);
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
  flex: none;
}
.grp-sum .mini { display: inline-flex; flex-wrap: wrap; gap: 0 8px; font-family: var(--font-mono); font-size: 12px; }
.hint { color: var(--text-muted); font-size: 12px; min-width: 0; overflow-wrap: anywhere; }
.grp-body { padding: 10px 10px 2px; }
.grp .grp { border-radius: var(--radius-sm); margin-bottom: 8px; }
.grp .grp > summary { padding: 7px 12px; }
.grp .grp .grp-name { font-size: 12.5px; }
.grp .grp > .grp-body { padding: 8px 8px 0; }

/* ---------- repeated changes ---------- */

/* A view of the plan, not a part of it: a recessed panel with a dashed
   edge and no header bar, set apart from the solid groups and cards below. */
.rep-card {
  background: var(--rep-bg);
  border: 1px dashed var(--rep-border);
  border-radius: var(--radius);
  margin-bottom: 24px;
  overflow: hidden;
}
.rep-card > summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
  padding: 10px 14px;
  cursor: pointer;
  list-style: none;
  user-select: none;
}
.rep-card > summary::-webkit-details-marker { display: none; }
.rep-card > summary:hover { background: var(--surface-alt); }
.rep-card > summary:focus-visible { outline-offset: -2px; }
.rep-card[open] > summary { border-bottom: 1px solid var(--border); }
.rep-card[open] > summary > .chev { transform: rotate(90deg); }
.rep-kicker {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-muted);
}
.rep-title { font-weight: 600; font-size: 13.5px; }
.rep-cap { margin: 0; padding: 8px 14px; font-size: 12px; color: var(--text-muted); }
.rep-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
  padding: 8px 14px;
  border-top: 1px solid var(--border);
}
.rep-body > .rep-row:first-child { border-top: none; }
.rep-diff { flex: 1 1 360px; min-width: 0; }
.rep-n { font-size: 12px; color: var(--text-muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
.rep-n b { color: var(--text); font-weight: 600; }
.rep-acts { display: flex; gap: 6px; margin-left: auto; flex: none; }
.icon-btn.rep-list[aria-pressed="true"] { background: var(--read-bg); border-color: var(--accent); color: var(--accent); font-weight: 600; }
.rep-full { margin-top: 2px; }
.rep-full > summary, .rep-more > summary {
  cursor: pointer;
  font-size: 12px;
  color: var(--link);
}
.rep-full > summary { padding: 2px 8px; width: max-content; max-width: 100%; }
.rep-full[open] > summary { margin-bottom: 4px; }
.rep-more > summary { padding: 8px 14px; border-top: 1px solid var(--border); }
.rep-same { display: block; margin-top: 2px; font-size: 12px; color: var(--text-muted); }

/* ---------- resource cards ---------- */

.module { margin-bottom: 26px; }
.module > h3 {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-muted);
  font-weight: 600;
  margin: 0 0 8px;
  padding-bottom: 6px;
  border-bottom: 1px dashed var(--border);
}

.res {
  background: var(--surface);
  border: 1px solid var(--border);
  border-left-width: 3px;
  border-radius: var(--radius);
  margin-bottom: 8px;
  overflow: hidden;
}
.res-create { border-left-color: var(--create); }
.res-update { border-left-color: var(--update); }
.res-delete { border-left-color: var(--delete); }
.res-replace { border-left-color: var(--replace); }
.res-read { border-left-color: var(--read); }
.res-forget { border-left-color: var(--forget); }

.res > summary {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 14px;
  cursor: pointer;
  list-style: none;
  user-select: none;
  /* The type badge drops to its own line rather than overflowing a narrow card. */
  flex-wrap: wrap;
}
.res > summary::-webkit-details-marker { display: none; }
.res > summary:hover { background: var(--surface-alt); }
.res[open] > summary { border-bottom: 1px solid var(--border); }

.chev { display: inline-block; color: var(--text-faint); font-size: 10px; transition: transform 0.12s ease; flex: none; }
.res[open] .chev { transform: rotate(90deg); }

.tag {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  padding: 2px 8px;
  border-radius: 999px;
  flex: none;
  font-family: var(--font-mono);
}
.tag-create { color: var(--create); background: var(--create-bg); }
.tag-update { color: var(--update); background: var(--update-bg); }
.tag-delete { color: var(--delete); background: var(--delete-bg); }
.tag-replace { color: var(--replace); background: var(--replace-bg); }
.tag-read { color: var(--read); background: var(--read-bg); }
.tag-forget { color: var(--forget); background: var(--forget-bg); }

.res .addr { font-family: var(--font-mono); font-size: 13px; word-break: break-all; min-width: 0; }
.addr-mod { color: var(--text-faint); font-weight: 400; }
.addr-own { font-weight: 600; }
.chips { display: flex; flex-wrap: wrap; gap: 4px; min-width: 0; }
.chip {
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 16px;
  padding: 1px 6px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--surface-alt);
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 240px;
}
.chip-forces { color: var(--replace); border-color: currentColor; background: var(--replace-bg); }
.chip-more { border-style: dashed; background: none; }
.chip-rep { border-style: dashed; background: none; font-family: var(--font-ui); }
.acnt { margin-left: auto; display: flex; gap: 6px; font-family: var(--font-mono); font-size: 11.5px; flex: none; }
.res .kind { color: var(--text-faint); font-size: 11.5px; font-family: var(--font-mono); flex: none; }
.acnt + .kind { margin-left: 4px; }
.res > summary > .kind:first-of-type { margin-left: auto; }
.flag {
  font-size: 10.5px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 4px;
  border: 1px solid currentColor;
  flex: none;
}
.flag-replace, .flag-forces { color: var(--replace); }
.flag-import { color: var(--read); }
.flag-move { color: var(--text-muted); }

.res-body { padding: 10px 14px 12px; }
.reason { font-size: 12px; color: var(--text-muted); margin: 0 0 10px; font-style: italic; }

/* ---------- diff lines ---------- */

.dl {
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr);
  gap: 8px;
  padding: 3px 8px;
  border-radius: 4px;
  font-family: var(--font-mono);
  font-size: 12.5px;
  line-height: 1.6;
}
.dl + .dl { margin-top: 1px; }
.dl-add { background: var(--create-bg); }
.dl-remove { background: var(--delete-bg); }
.dl-update { background: var(--update-bg); }
.dl-g { font-weight: 700; text-align: center; }
.dl-add .dl-g { color: var(--create); }
.dl-remove .dl-g { color: var(--delete); }
.dl-update .dl-g { color: var(--update); }

.dl-body { display: flex; flex-wrap: wrap; gap: 6px; align-items: baseline; min-width: 0; }
.dl-p { font-weight: 600; word-break: break-all; }
.dl-eq { color: var(--text-faint); }
.val { word-break: break-all; }
.val-before { color: var(--delete); }
.val-after { color: var(--create); }
.val-only { color: var(--text); }
.val-special { color: var(--text-faint); font-style: italic; }
.arrow { color: var(--text-faint); }
.forces {
  color: var(--replace);
  font-weight: 600;
  font-size: 11px;
  white-space: nowrap;
}
.dl pre {
  grid-column: 2;
  margin: 4px 0 0;
  padding: 8px 10px;
  background: var(--bg-sunken);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  overflow-x: auto;
  font-size: 12px;
  line-height: 1.45;
  max-height: 320px;
}
.dl pre .val-before { display: block; }
.dl pre .val-after { display: block; }

.hidden-note {
  color: var(--text-faint);
  font-family: var(--font-mono);
  font-size: 12px;
  padding: 4px 8px;
  font-style: italic;
}

/* ---------- inside an open card ---------- */

/* Layout, wrapping, Copy address and Link: the script adds this bar to a
   card as it opens, and the controls of long values once it runs, so a page
   without the script draws no dead buttons. */
:root:not(.dv-on) .dv-js { display: none !important; }
.ct { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin: 0 0 10px; }
.ct-end { display: inline-flex; flex-wrap: wrap; gap: 6px; margin-left: auto; }
.ct .seg button, .ct .icon-btn { padding: 3px 9px; }

.rsum {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 3px 12px;
  margin: 0 0 12px;
  padding: 8px 12px;
  border: 1px solid var(--border);
  border-left: 3px solid var(--replace);
  border-radius: var(--radius-sm);
  background: var(--surface-alt);
  font-size: 12.5px;
}
.rsum-i { display: contents; }
.rsum-k { color: var(--text-muted); font-weight: 600; }
.rsum-v { min-width: 0; overflow-wrap: anywhere; }
.rcode {
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--text-muted);
  overflow-wrap: anywhere;
}
.reason .rcode { font-style: normal; }

.cs + .cs { margin-top: 12px; }
.cs-h {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 6px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--text-muted);
}
.cs-forces > .cs-h { color: var(--replace); }

/* The rows under one top-level name, and under one index or key in it. */
.nb { border: 1px solid var(--border); border-radius: var(--radius-sm); margin: 4px 0; background: var(--surface); }
.nb > summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  padding: 4px 10px;
  cursor: pointer;
  list-style: none;
  font-size: 12px;
}
.nb > summary::-webkit-details-marker { display: none; }
.nb > summary::before { content: "\25B6"; content: "\25B6" / ""; font-size: 9px; color: var(--text-faint); transition: transform 0.12s ease; }
.nb[open] > summary::before { transform: rotate(90deg); }
.nb[open] > summary { border-bottom: 1px solid var(--border); }
.nb-name { font-family: var(--font-mono); font-weight: 600; min-width: 0; overflow-wrap: anywhere; }
.nb-n { color: var(--text-muted); }
.nb-body { padding: 6px; }
.nb-sub + .nb-sub, .dl + .nb-sub, .nb-sub + .dl { margin-top: 4px; }
.nb-sh {
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-muted);
  padding: 2px 8px;
  overflow-wrap: anywhere;
}
.nb-sub > .dl { margin-left: 12px; }
.dl-pp { color: var(--text-muted); font-weight: 400; }

.un { margin-top: 10px; font-size: 12px; }
.un > summary { cursor: pointer; color: var(--text-muted); display: inline-flex; align-items: center; gap: 6px; }
.un-list { margin-top: 4px; padding: 6px 10px; font-family: var(--font-mono); color: var(--text-muted); overflow-wrap: anywhere; }

/* A long value: what it is on one line, then its lines. */
.dl-lv > .lv { grid-column: 2; min-width: 0; }
.lv-fmt {
  font-family: var(--font-ui);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 16px;
  padding: 0 6px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--surface);
  color: var(--text-muted);
}
.lv-meta { font-family: var(--font-ui); font-size: 11.5px; color: var(--text-muted); }
.lv-n { display: inline-flex; gap: 6px; font-size: 11.5px; font-weight: 700; }
.lv-acts { display: inline-flex; flex-wrap: wrap; gap: 6px; margin-left: auto; }
.lv-acts .icon-btn { padding: 1px 8px; font-size: 11.5px; }
.lv-note { margin: 2px 0 4px; font-family: var(--font-ui); font-size: 12px; font-style: italic; color: var(--text-muted); }

/* The lines: numbers and signs are drawn here, out of the text, so neither
   a selection nor Copy picks them up; a screen reader hears each line as
   "removed line 12: …". Unified by default; Split and Wrap are classes on
   the root, so switching never touches a card. */
.ldv {
  margin-top: 4px;
  overflow-x: auto;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
}
.ldv ul { list-style: none; margin: 0; padding: 0; }
.ldi { min-width: 100%; width: max-content; font-size: 12px; line-height: 1.5; }
.lw1 { --lw: 1ch; } .lw2 { --lw: 2ch; } .lw3 { --lw: 3ch; } .lw4 { --lw: 4ch; }
.lw5 { --lw: 5ch; } .lw6 { --lw: 6ch; } .lw7 { --lw: 7ch; }
.ldv .lc, .ldv .ld, .ldv .la, .ldv .ls {
  display: grid;
  grid-template-columns: calc(var(--lw) + 1.5ch) calc(var(--lw) + 3ch) minmax(0, 1fr);
  white-space: pre;
  padding-right: 10px;
}
.ldv .ls { grid-template-columns: calc(var(--lw) + 2ch) minmax(0, 1fr); }
.ldv .lc::before, .ldv .ld::before, .ldv .la::before, .ldv .ls::before,
.ldv .lc::after, .ldv .ld::after, .ldv .la::after {
  text-align: right;
  padding-right: 1ch;
  color: var(--text-muted);
  user-select: none;
  -webkit-user-select: none;
}
.ldv .lc::after, .ldv .ld::after, .ldv .la::after { grid-column: 2; grid-row: 1; }
/* The first declaration is for a browser without alternative text. */
.ldv .lc::before { content: attr(data-o); content: attr(data-o) / "line " attr(data-n) ": "; }
.ldv .ld::before { content: attr(data-o); content: attr(data-o) / "removed line " attr(data-o) ": "; }
.ldv .la::before { content: ""; content: "" / "added line " attr(data-n) ": "; }
.ldv .ls::before { content: attr(data-o); content: attr(data-o) / "line " attr(data-o) ": "; }
.ldv .lc::after { content: attr(data-n) "\a0\a0"; content: attr(data-n) "\a0\a0" / ""; }
.ldv .ld::after { content: "-"; content: "-" / ""; }
.ldv .la::after { content: attr(data-n) "\a0+"; content: attr(data-n) "\a0+" / ""; }
.ldv .ld { background: var(--delete-bg); box-shadow: inset 3px 0 0 var(--delete); }
.ldv .la { background: var(--create-bg); box-shadow: inset 3px 0 0 var(--create); }
.lcut { color: var(--text-faint); font-style: italic; white-space: nowrap; }
.lf > details > summary, .lf-x {
  padding: 1px 10px 1px calc(2 * var(--lw) + 5.5ch);
  font-family: var(--font-ui);
  font-size: 11.5px;
  color: var(--text-muted);
  background: var(--surface-alt);
  white-space: nowrap;
}
.ldv1 .lf > details > summary, .ldv1 .lf-x { padding-left: calc(var(--lw) + 2ch); }
.lf > details > summary { cursor: pointer; list-style: none; }
.lf > details > summary::-webkit-details-marker { display: none; }
.lf > details > summary:hover { color: var(--text); }
.lf > details[open] > summary { border-bottom: 1px dashed var(--border); }
.lf-x { font-style: italic; }
/* A fold's lines as one text, until the script numbers them as it opens. */
.ldv .lfp {
  margin: 0;
  padding: 0 10px 0 calc(2 * var(--lw) + 5.5ch);
  border: 0;
  border-radius: 0;
  background: none;
  max-height: none;
  overflow: visible;
  font: inherit;
  white-space: pre;
}
.ldv1 .lfp { padding-left: calc(var(--lw) + 2ch); }
:root.ld-wrap .ldv .lfp { white-space: pre-wrap; overflow-wrap: anywhere; }
/* A row that says why it has no line diff. */
.dl > .lv-note { grid-column: 2; }
.lv-raw { margin-top: 6px; font-family: var(--font-ui); font-size: 12px; }
.lv-raw > summary { cursor: pointer; color: var(--text-muted); }
.lv-raw > pre { margin: 4px 0 0; max-height: 320px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; }

:root.ld-wrap .ldi { width: auto; }
:root.ld-wrap .ldv .lc, :root.ld-wrap .ldv .ld, :root.ld-wrap .ldv .la, :root.ld-wrap .ldv .ls {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
/* Split: removed lines on the left, added ones on the right, paired row by
   row; unchanged lines run across both. Too narrow a screen stays Unified. */
@media screen and (min-width: 721px) {
  :root.ld-split .lh > ul { display: grid; grid-template-columns: 1fr 1fr; grid-auto-flow: row dense; }
  :root.ld-split.ld-wrap .lh > ul { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  :root.ld-split .lh .ld { grid-column: 1; grid-template-columns: calc(var(--lw) + 1.5ch) 2ch minmax(0, 1fr); }
  :root.ld-split .lh .la { grid-column: 2; grid-template-columns: calc(var(--lw) + 3.5ch) minmax(0, 1fr); }
  :root.ld-split .lh .la::before { display: none; }
  :root.ld-split .lh .la::after { grid-column: 1; }
}
@media (max-width: 720px) {
  .ct-lay { display: none; }
  .dl-lv > .lv { grid-column: 1 / -1; }
}

/* Fold repeated changes: the panel's class hides the rows the Repeated
   changes card already shows, and each card says what it left out. A search
   pauses folding so a hit can show, and paper always shows every row. */
.rep-note, .n-fold { display: none; }
@media screen {
  .fold-rep:not(.fold-paused) .rep-note { display: block; }
  .fold-rep:not(.fold-paused) .dl-rep { display: none; }
  .fold-rep:not(.fold-paused) .n-fold { display: inline; }
  .fold-rep:not(.fold-paused) .n-all { display: none; }
}

/* ---------- review ---------- */

/* Review controls work only with the script, which marks the page once they
   are wired; until then, and with scripting off, none of them is drawn. */
:root:not(.rv-on) .rv-ui, :root:not(.rv-on) .rvl { display: none !important; }

/* The Reviewed checkbox ends the row, after the attribute counts. */
.rvl {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: none;
  margin-left: auto;
  font-size: 12px;
  color: var(--text-muted);
  cursor: pointer;
  white-space: nowrap;
}
.acnt ~ .rvl { margin-left: 0; }
.rvl input, .keys-on input { margin: 0; width: 14px; height: 14px; accent-color: var(--ok); cursor: pointer; }
/* Native boxes follow the page's light or dark theme, not the system's. */
[data-theme="dark"] .rvl input, [data-theme="dark"] .keys-on input { color-scheme: dark; }
[data-theme="light"] .rvl input, [data-theme="light"] .keys-on input { color-scheme: light; }

/* Screen only: on paper nothing is dimmed or hidden for being reviewed. */
@media screen {
  /* Reviewed reads from the checked box, a green edge and tint, and dimmed
     chips; the address, tags and counts keep their colours and contrast. */
  .res.is-rv > summary { background: var(--ok-bg); box-shadow: inset 3px 0 0 var(--ok); }
  .res.is-rv > summary:hover { background: var(--surface-alt); }
  .res.is-rv > summary > .chips { opacity: 0.7; }
  /* The box ends a Changes row in the room its tighter gaps and right edge
     give back, so a row is no wider than it was without it. */
  :root.rv-on .tree .res > summary { column-gap: 6px; padding-right: 8px; }
  /* Hide reviewed is a class on the panel; a group goes once every card of
     it that the filter shows is reviewed. */
  .hide-rv .res.is-rv, .hide-rv .grp.rv-full { display: none; }
  /* Where j and k are, kept while focus is elsewhere; drawn once the
     keyboard has been used to move. */
  :root.kb-used:not(.kb-off) .kb-cur > summary { box-shadow: inset 3px 0 0 var(--focus); }
}

/* "14 of 87 reviewed" in a group summary, green once the group is done. */
.rv-n { margin-left: auto; font-size: 12px; color: var(--text-muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
.rv-n.rv-all { color: var(--ok); font-weight: 600; }
.grp-sum > .rv-tog { flex: none; }
/* Mark module / plan / repeated change reviewed: pressed once all are. */
.icon-btn.rv-tog[aria-pressed="true"] { background: var(--ok-bg); border-color: var(--ok); color: var(--ok); font-weight: 600; }
.rv-tog[aria-pressed="true"] .rv-bl::before { content: "\2713\00a0"; content: "\2713\00a0" / ""; }
.rep-acts { flex-shrink: 1; flex-wrap: wrap; align-items: center; justify-content: flex-end; min-width: 0; }
.rep-skip { font-size: 12px; color: var(--text-muted); }

/* Outline nodes read "6/24", drawn as one word: the link's gap is taken back.
   "24/24" already says done, so the colour adds no check mark and no width
   for the long type names the sidebar barely fits. */
.ol-rv { margin-left: auto; padding-left: 4px; color: var(--text-faint); font-size: 11px; font-variant-numeric: tabular-nums; flex: none; }
.rv-on .ol-rv + .ol-n { margin-left: -6px; padding-left: 0; }
.ol-link.rv-all .ol-rv, .ol-link.rv-all .ol-n { color: var(--ok); font-weight: 600; }

/* Next to the workspace title: count and Mark plan reviewed. */
.rv-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin: 0 0 6px auto; font-size: 12px; color: var(--text-muted); }
.rv-count b { color: var(--text); font-weight: 600; font-variant-numeric: tabular-nums; }
.rv-narrow { display: none; }

/* Sidebar Review box. */
.rv-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 18px;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
}
.sidebar > .rv-box:first-child { margin-top: 0; }
.rv-top { display: flex; align-items: baseline; gap: 6px; }
.sidebar .rv-box .rv-top > h2 { margin: 0; padding: 0; border: none; }
.rv-top .rv-count { margin-left: auto; font-size: 12px; color: var(--text-muted); white-space: nowrap; }
.rv-bar {
  display: block;
  width: 100%;
  height: 8px;
  border: none;
  border-radius: 4px;
  background: var(--border);
  overflow: hidden;
  -webkit-appearance: none;
  appearance: none;
}
.rv-bar::-webkit-progress-bar { background: var(--border); border-radius: 4px; }
.rv-bar::-webkit-progress-value { background: var(--ok); border-radius: 4px; }
.rv-bar::-moz-progress-bar { background: var(--ok); border-radius: 4px; }
.rv-mods { margin: 0; font-size: 12px; color: var(--text-muted); }
.rv-acts { display: flex; flex-wrap: wrap; gap: 6px; }
.rv-box > .rv-tog { width: 100%; }
.rv-note { margin: 0; font-size: 11px; color: var(--text-faint); }
.link-btn { padding: 0; border: none; background: none; font: inherit; color: var(--link); text-decoration: underline; cursor: pointer; }
.link-btn:disabled { color: var(--text-faint); text-decoration: none; cursor: default; }
.kbd {
  display: inline-block;
  padding: 0 5px;
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 16px;
  color: var(--text);
  background: var(--surface-alt);
  border: 1px solid var(--border);
  border-bottom-width: 2px;
  border-radius: 4px;
}
.icon-btn .kbd { margin-left: 6px; }
:root.kb-off .kb-hint { display: none; }

/* Hide reviewed left nothing to show, though cards do match. */
.rv-empty { padding: 28px; text-align: center; color: var(--text-muted); }

/* Shortcut legend and its switch, at the end of the page. */
.keys { margin-top: 32px; padding-top: 12px; border-top: 1px solid var(--border); font-size: 12px; color: var(--text-muted); }
.keys > summary { cursor: pointer; width: max-content; max-width: 100%; font-weight: 600; color: var(--text); }
.keys-on { display: inline-flex; align-items: center; gap: 6px; margin: 10px 0 8px; cursor: pointer; }
.keys-list { display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 0; padding: 0; list-style: none; }
:root.kb-off .keys-list { opacity: 0.55; }
/* The legend shows once the script runs a tab it serves: review in Changes,
   an Outputs table or drift rows. */
:root:not(.rv-on):not(.ko-on):not(.kd-on) .kb-ui { display: none !important; }

/* ---------- Drift tab ---------- */
.dr-defs { margin: 0 0 14px; font-size: 12px; color: var(--text-muted); }
.dr-defs > summary { cursor: pointer; width: max-content; max-width: 100%; color: var(--text); font-weight: 600; }
.dr-defs-l { margin: 8px 0 0; padding: 0; list-style: none; }
.dr-defs-l > li { display: grid; grid-template-columns: 18em minmax(0, 1fr); gap: 2px 16px; margin-bottom: 6px; }
.dr-defs-l b { font-weight: 600; color: var(--text); }
.dr-row > summary > .kind { margin-left: auto; flex: 0 1 auto; min-width: 0; overflow-wrap: anywhere; }
.dr-tools { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 8px 12px; margin: 0 0 14px; }
.dr-tools > .dr-bar { flex: 0 1 auto; min-width: 0; }
.dr-all { margin-left: auto; flex: none; }
.dr-row > summary > .dr-badge { margin-left: 8px; }
/* The badge says the outcome in words; colour and glyph only repeat it. A
   dashed edge marks the outcomes that say the report cannot tell. */
.dr-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  padding: 0 8px;
  border: 1px solid currentColor;
  border-radius: 2em;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  overflow-wrap: anywhere;
}
.dr-g { flex: none; }
.dr-touched, .flag.dr-back { color: var(--update); }
.dr-deleted-create, .dr-deleted-unplanned { color: var(--delete); }
.dr-incomplete, .dr-cut, .dr-other { border-style: dashed; }
.dr-fact { margin: 0 0 10px; font-size: 13px; color: var(--text); overflow-wrap: anywhere; }
.dr-fact code { font-family: var(--font-mono); font-size: 12px; }
.dr-link { white-space: nowrap; }
.dr-none { padding: 28px; text-align: center; color: var(--text-muted); }
@media (max-width: 720px) {
  .dr-defs-l > li { grid-template-columns: minmax(0, 1fr); margin-bottom: 8px; }
}

/* ---------- Outputs tab ---------- */

.ot-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 16px; }
.ot-bar .n { font-variant-numeric: tabular-nums; opacity: 0.8; margin-left: 2px; }
.ot { margin-top: 14px; }
.ot-main { min-width: 0; }
/* A narrow screen scrolls the table inside its frame, never the page. The
   frame holds the table's screen-reader text too, which is positioned. */
.ot-scroll { position: relative; overflow-x: auto; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); }
.ot-table { width: 100%; min-width: 520px; border-collapse: collapse; font-size: 13px; }
.ot-table th, .ot-table td { padding: 8px 10px; text-align: left; vertical-align: top; border-bottom: 1px solid var(--border); }
.ot-table tbody tr:last-child > * { border-bottom: none; }
.ot-table thead th { font-size: 12px; font-weight: 600; color: var(--text-muted); background: var(--surface-alt); white-space: nowrap; }
.ot-table .oc-size, .ot-table .or-size { text-align: right; }
.ot-sort { border: none; background: none; padding: 0; font: inherit; color: inherit; cursor: pointer; }
.ot-sort:hover { color: var(--text); text-decoration: underline; }
th[aria-sort] .ot-sort, th[aria-sort] .ot-nojs { color: var(--text); }
th[aria-sort="descending"] .ot-sort::after { content: " \2193"; content: " \2193" / ""; }
th[aria-sort="ascending"] .ot-sort::after { content: " \2191"; content: " \2191" / ""; }
th[aria-sort="other"] .ot-sort::after { content: " \2193"; content: " \2193" / ""; }
:root.dv-on .ot-nojs { display: none; }
/* The cell is set in mono, as its name and type are, so the floor counts their
   characters: names up to 20 stay whole (the padding is on top, the box being
   border-box), and only a longer one breaks. */
.or-name { font-weight: 400; font-family: var(--font-mono); min-width: calc(20ch + 20px); }
/* The name of an output with no detail is plain text, set as the link is. */
.or-link, .or-nm { font-family: var(--font-mono); font-weight: 600; color: var(--text); text-decoration: none; overflow-wrap: anywhere; }
.or-link:hover { text-decoration: underline; }
.or-nd { display: block; margin-top: 2px; font-size: 11.5px; color: var(--text-muted); }
.or-ty { display: block; margin-top: 2px; font-family: var(--font-mono); font-size: 11.5px; color: var(--text-muted); overflow-wrap: anywhere; }
.or-ty code, .od-ty code { font: inherit; color: inherit; }
.or-act { white-space: nowrap; }
.or-size { white-space: nowrap; font-variant-numeric: tabular-nums; }
.or-sum { color: var(--text-muted); overflow-wrap: anywhere; }
.or.sel > * { background: var(--read-bg); }
.or.sel > th { box-shadow: inset 3px 0 0 var(--accent); }
.tag-no-op { color: var(--text-muted); background: var(--surface-alt); }
.ot-none { padding: 20px; text-align: center; color: var(--text-muted); }
.ot-note { margin: 10px 0 0; }

.od-pane { min-width: 0; margin-top: 16px; }
.od { margin-bottom: 12px; padding: 12px 14px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); min-width: 0; }
.od-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
.od-name { margin: 0; font-family: var(--font-mono); font-size: 14px; overflow-wrap: anywhere; min-width: 0; }
.od-chip { font-family: var(--font-mono); font-size: 11.5px; padding: 1px 6px; border: 1px solid var(--border); border-radius: 4px; color: var(--text-muted); overflow-wrap: anywhere; min-width: 0; }
.od-sum { margin: 10px 0 8px; font-size: 12px; color: var(--text-muted); }
.od-vh { margin: 14px 0 0; font-size: 12px; font-weight: 600; color: var(--text); }
.od-note { margin: 10px 0 0; font-size: 12.5px; color: var(--text-muted); }
.od-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
.od-nav { display: inline-flex; flex-wrap: wrap; gap: 6px; }
.os-k > summary { gap: 8px; }
.os-g { font-family: var(--font-mono); font-weight: 700; color: var(--update); }
.os-added .os-g { color: var(--create); }
.os-removed .os-g { color: var(--delete); }
.os-un { margin: 8px 0 0; padding: 6px 10px; font-family: var(--font-mono); font-size: 12px; color: var(--text-muted); background: var(--surface-alt); border-radius: var(--radius-sm); overflow-wrap: anywhere; }

/* With the script: the selected output beside the table, one view at a time.
   The panel is a container, so the two sit side by side only where there is
   room for both, whatever the sidebar takes: the table's 520px, a gap, and a
   detail column about as wide. Below that the detail goes under the table,
   which is always the case under 1000px of viewport. */
.ot-host { container-type: inline-size; }
:root.dv-on .ot.md .od { display: none; }
:root.dv-on .ot.md .od.sel { display: block; margin: 0; }
:root.dv-on .ot.md .od-vh { display: none; }
:root.dv-on .ot.md.ov-raw .od-vs, :root.dv-on .ot.md:not(.ov-raw) .od-vr { display: none; }
@container (min-width: 1000px) {
  :root.dv-on .ot.md { display: grid; grid-template-columns: minmax(520px, 1.15fr) minmax(0, 1fr); gap: 16px; align-items: start; }
  :root.dv-on .ot.md .od-pane {
    margin-top: 0;
    position: sticky;
    top: calc(var(--topbar-h) + 8px);
    max-height: calc(100vh - var(--topbar-h) - 16px);
    overflow: auto;
  }
}

/* ---------- outputs, drift, empty ---------- */

section.block { margin-top: 32px; }
section.block > h2 {
  font-size: 14px;
  margin: 0 0 10px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border);
  letter-spacing: -0.01em;
}
.panel-note {
  color: var(--text-muted);
  font-size: 12px;
  margin: 0 0 14px;
}
.empty {
  text-align: center;
  padding: 44px 20px;
  color: var(--text-muted);
  background: var(--surface);
  border: 1px dashed var(--border);
  border-radius: var(--radius);
}
.empty .big { font-size: 28px; margin-bottom: 6px; }
.no-results { display: none; padding: 28px; text-align: center; color: var(--text-muted); }

footer {
  padding: 20px 28px 40px;
  color: var(--text-faint);
  font-size: 12px;
  border-top: 1px solid var(--border);
  margin-top: 32px;
}

[hidden] { display: none !important; }

/* ---------- per-theme shapes ---------- */

${vu}

/* ---------- responsive ---------- *
 * These must come last: the overrides below share their specificity with the
 * base rules, so source order is what decides the winner.
 */
@media (max-width: 900px) {
  .app { grid-template-columns: minmax(0, 1fr); }
  .sidebar { display: none; }
  /* Without the sidebar this is the only way to reach the other workspaces. */
  .ws-picker-wrap { display: flex; }
  /* Nor to the Review box's Next unreviewed. */
  .rv-narrow { display: inline-block; }
}

@media (max-width: 620px) {
  :root { --main-pad: 14px; }
  /* The bar wraps to three lines at this width; pinning it would eat a fifth
     of the screen. Nothing below is sticky here either, so let it scroll away. */
  .topbar { position: static; padding: 10px 14px; gap: 10px; }
  main { padding-top: 16px; }
  /* The search box plus Group by and Expand to wrap to several rows here;
     pinning that would permanently cost a quarter of a phone screen. */
  .toolbar { position: static; margin-bottom: 12px; }
  .ws-head h1 { font-size: 19px; }
  .stat { padding: 6px 11px; font-size: 12px; }
  .res > summary { padding: 9px 10px; }
  .res-body { padding: 10px; }
  .grp > summary { padding: 9px 10px; }
  .grp-body, .grp .grp > .grp-body { padding: 8px 6px 0; }
  .risk-only { margin-left: 0; }
  /* Long addresses fill a line each here, which would strand the dots
     between them on lines of their own. */
  .risk-list { flex-direction: column; align-items: flex-start; }
  .risk-sep { display: none; }
  .dl { padding: 3px 6px; }
}


@media print {
  .sidebar, .toolbar, .topbar .spacer, .icon-btn { display: none; }
  /* Review state is the reader's own: paper shows the plan, not the marks. */
  .rv-ui, .rvl, .keys { display: none !important; }
  /* Paper has no tabs: print every section of the workspace in turn. */
  .tabs { display: none; }
  .tabpanel[hidden] { display: block !important; }
  .app { grid-template-columns: 1fr; }
  .res { break-inside: avoid; }
  .res-body, .grp-body { display: block !important; }
  /* Every line the page holds, wrapped to the paper; the raw copy of a
     formatted value would only repeat it. */
  .ct, .lv-acts, .lv-raw { display: none !important; }
  .ldi { width: auto; }
  .ldv { overflow: visible; }
  .ldv .lc, .ldv .ld, .ldv .la, .ldv .ls, .ldv .lfp { white-space: pre-wrap; overflow-wrap: anywhere; }
  /* The client opens every closed fold before printing; without it, a
     browser that draws closed content through this pseudo-element shows it. */
  details::details-content { content-visibility: visible; }
  /* Outputs: every row, then every output's detail with both views, one
     after another; no filters, no selection. */
  .ot-bar, .od-bar, .od-empty { display: none !important; }
  .ot-table tr[hidden] { display: table-row !important; }
  .or.sel > * { background: none; box-shadow: none; }
  :root .ot.md { display: block !important; }
  :root .ot.md .od-pane { position: static !important; max-height: none !important; overflow: visible !important; margin-top: 16px !important; }
  :root .ot.md .od, :root .ot.md .od-vs, :root .ot.md .od-vr, :root .ot.md .od-vh { display: block !important; }
  :root .ot.md .od { margin: 0 0 12px !important; break-inside: avoid; }
  .ot-scroll { overflow: visible; }
  .ot-none { display: none !important; }
  /* Drift: every row the page holds, whatever the filter; no controls. */
  .dr-list > .dr-row[hidden] { display: block !important; }
  .dr-tools, .dr-bar, .dr-all, .dr-none, .dr-link { display: none !important; }
}
`,!1),ti=Ke(String.raw`
/* ---------- Modules tab ---------- */

.mt-sum { margin: 0 0 12px; font-size: 13px; color: var(--text-muted); }
.mt-sum b { color: var(--text); font-weight: 600; }
.mt-major-l { margin: 6px 0 0; padding: 0; list-style: none; }
.mt-major-l > li { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin-top: 6px; min-width: 0; }
.mt-major code, .mt-table code { font-family: var(--font-mono); font-size: 12px; overflow-wrap: anywhere; }
.mt-addr { font-weight: 600; }
.mt-ver { overflow-wrap: anywhere; min-width: 0; }
.mt-more { margin: 6px 0 0; }
.mt-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin: 0 0 14px; }
.mt-tools > .mt-bar { flex: 0 1 auto; min-width: 0; }
.mt-tools > .seg { margin-left: auto; flex: none; }
/* A narrow screen scrolls the table inside its frame, never the page. The
   frame holds the table's screen-reader text too, which is positioned. */
.mt-scroll { position: relative; overflow-x: auto; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); }
.mt-table { width: 100%; min-width: 760px; border-collapse: collapse; font-size: 13px; }
.mt-table th, .mt-table td { padding: 8px 10px; text-align: left; vertical-align: top; border-bottom: 1px solid var(--border); }
.mt-table tbody tr:last-child > * { border-bottom: none; }
.mt-table thead th { font-size: 12px; font-weight: 600; color: var(--text-muted); background: var(--surface-alt); white-space: nowrap; }
.mr-mod { font-weight: 400; font-family: var(--font-mono); font-size: 12.5px; min-width: calc(18ch + 20px); }
.mr-addr { font-weight: 600; overflow-wrap: anywhere; }
a.mr-addr { color: var(--link); }
span.mr-addr { color: var(--text); }
.mr-tree { margin-right: 6px; color: var(--text-muted); }
.mr-note { display: block; margin-top: 3px; font-family: var(--font-ui); font-size: 11.5px; font-weight: 400; color: var(--text-muted); }
.mr-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin-top: 4px; font-size: 11.5px; color: var(--text-muted); }
.mr-form { padding: 0 7px; border: 1px solid var(--border-strong); border-radius: 2em; line-height: 16px; }
.mr-meta code { font-size: 11.5px; color: var(--text); }
.mr-none { color: var(--text-muted); }
.mr-code { color: var(--text); }
.mr-ver { font-weight: 600; }
.mr-bsrc { display: block; margin-bottom: 4px; font-size: 11.5px; color: var(--text-muted); }
.mr-base .mr-ref { font-size: 11.5px; color: var(--text-muted); }
.mr-res { white-space: nowrap; }
.mr-tally { display: inline-flex; flex-wrap: wrap; gap: 0 8px; font-family: var(--font-mono); font-size: 12px; }
/* A status in words; the colour only repeats it. */
.mb {
  display: inline-block;
  padding: 0 7px;
  border: 1px solid currentColor;
  border-radius: 2em;
  color: var(--text-muted);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 16px;
  white-space: nowrap;
}
.mb-major, .mb-major-down, .mb-removed { color: var(--delete); }
.mb-minor, .mb-minor-down { color: var(--update); }
.mb-patch, .mb-patch-down { color: var(--read); }
.mb-added { color: var(--create); }
.mb-version-changed, .mb-ref-changed, .mb-source-changed { color: var(--replace); }
.mt-none { padding: 20px; text-align: center; color: var(--text-muted); }
.mt-foot { margin: 14px 0 0; padding: 12px 14px; list-style: none; font-size: 12px; color: var(--text-muted); background: var(--surface-alt); border-radius: var(--radius); overflow-wrap: anywhere; }
.mt-foot > li + li { margin-top: 4px; }
.mt-foot b { color: var(--text); font-weight: 600; }
.mt-foot code { font-family: var(--font-mono); font-size: 11.5px; color: var(--text); overflow-wrap: anywhere; }
.mr-con { min-width: calc(17ch + 20px); }
.mr-v .mr-none { white-space: nowrap; }
/* The tree: a level of indent per level of nesting, and the address of the
   module a row is nested in read out but not drawn, as the row above it
   says it. Flat, or a row whose ancestor a filter hides, draws it whole. */
.mt-table:not(.mt-flat) .mr:not(.mr-up) .mr-anc {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}
.mt-table.mt-flat .mr-tree, .mt-table .mr-up .mr-tree { display: none; }
.mt-table:not(.mt-flat) .mr-d1:not(.mr-up) > .mr-mod { padding-left: 26px; }
.mt-table:not(.mt-flat) .mr-d2:not(.mr-up) > .mr-mod { padding-left: 42px; }
.mt-table:not(.mt-flat) .mr-d3:not(.mr-up) > .mr-mod { padding-left: 58px; }
.mt-table:not(.mt-flat) .mr-d4:not(.mr-up) > .mr-mod { padding-left: 74px; }
.mt-table:not(.mt-flat) .mr-d5:not(.mr-up) > .mr-mod { padding-left: 90px; }
.mt-table:not(.mt-flat) .mr-d6:not(.mr-up) > .mr-mod { padding-left: 106px; }
.mt-table:not(.mt-flat) .mr-d7:not(.mr-up) > .mr-mod { padding-left: 122px; }
.mt-table:not(.mt-flat) .mr-d8:not(.mr-up) > .mr-mod { padding-left: 138px; }

@media print {
  /* Modules: every row the page holds, whatever the filter; no controls. */
  .mt-tools, .mt-none { display: none !important; }
  .mt-table tr[hidden] { display: table-row !important; }
  .mt-scroll { overflow: visible; }
  .mt-table { min-width: 0; }
}
`,!1),Qn=Ke(String.raw`
/* ---------- sensitive values shown ---------- */

/* Says so on a row of its own in the top bar: in view while the page scrolls
   wherever the bar is pinned, and the first thing on a phone, where the bar
   scrolls away and each value's own mark still says so. It takes the page's
   colours, not the bar's, which some themes make dark in light mode. */
.unmasked {
  flex: 1 1 100%;
  padding: 6px 12px;
  border: 1px solid var(--delete);
  border-left-width: 4px;
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text);
  font-size: 13px;
  line-height: 1.45;
}
.unmasked strong { color: var(--delete); font-weight: 600; }

/* A value shown although terraform marked it sensitive: on a surface of its
   own, so it reads the same on every row colour. */
.sens {
  display: inline-block;
  padding: 0 6px;
  border: 1px solid currentColor;
  border-radius: 999px;
  background: var(--surface);
  color: var(--delete);
  font-family: var(--font-ui);
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
  white-space: nowrap;
}
.or-name .sens { margin-left: 6px; vertical-align: 1px; }

${wu}
`,!1);var xu=10,ku=encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#7b42bc" d="M8 1l6 7-6 7-6-7z"/></svg>'),k=ae,$u=`<div class="unmasked" role="note"><strong>This report shows sensitive values unmasked.</strong> Values terraform marked sensitive are shown as they are, each marked ${Ct}. Keep it where only the people allowed to see those secrets can open it: never in a workflow artifact, a pull request or public hosting.</div>`;function Su(e){let t=[e.address,e.type,e.name,e.module,e.provider,e.action];for(let r of e.attrs.slice(0,80)){t.push(r.path);for(let n of[r.beforeSensitive?void 0:r.before,r.afterSensitive?void 0:r.after])typeof n=="string"&&n.length<=60?t.push(n):(typeof n=="number"||typeof n=="boolean")&&t.push(String(n))}return t.join(" ").toLowerCase().slice(0,4e3)}function kr(e,t,r){let n=`${e}--${t.replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"")}`;if(!r.has(n))return r.add(n),n;for(let o=2;;o++){let s=`${n}-${o}`;if(!r.has(s))return r.add(s),s}}var ri=3;function Au(e){let t=e.length,r=e.slice(0,ri).map(n=>n.path);return t>ri&&r.push("\u2026"),`<div class="hidden-note rep-note">+${t} repeated change${t===1?"":"s"} folded (${k(r.join(", "))})</div>`}function Cu(e){let t=Ns(e),r=[["update","~",t.update],["create","+",t.add],["delete","-",t.remove]].filter(([,,n])=>n>0).map(([n,o,s])=>`<span class="c-${n}">${o}${s}</span>`);return r.length===0?"":`<span class="acnt">${r.join("")}</span>`}function di(e,t){return e.action!=="update"||e.attrsTruncated||e.attrs.length===0||!t?!1:e.attrs.every((r,n)=>(t[n]??-1)>=0)}function Tu(e){return`<label class="rvl" title="Reviewed"><input type="checkbox" aria-label="Reviewed: ${k(e.address)}"></label>`}function ci(e,t,r,n=!1,o,s,a){let i=[];Is(e)&&i.push('<span class="flag flag-forces">forces replacement</span>'),e.action==="replace"&&i.push(`<span class="flag flag-replace">${e.createBeforeDestroy?"create before destroy":"destroy then create"}</span>`),e.importId&&i.push(`<span class="flag flag-import">import ${k(e.importId)}</span>`),e.previousAddress&&i.push(`<span class="flag flag-move">moved from ${k(e.previousAddress)}</span>`),e.deposed&&i.push('<span class="flag flag-replace">deposed</span>');let l=b=>o?.[b]??-1,d=b=>e.action==="update"&&l(b)>=0,u=e.attrs.filter((b,x)=>d(x)),c=[...new Set(e.attrs.map((b,x)=>l(x)).filter(b=>b>=0))].sort((b,x)=>b-x),p=di(e,o),f=cr(e,e.attrs.map((b,x)=>d(x)),u.length>0?Au(u):"",a),g=`<div class="res-body cb">${f.html}</div>`,h=s?` data-rv="${k(s.mark(t,()=>cs([e.address,e.action,i.join(""),...f.fingerprint])))}"`:"";return[`<details class="res res-${e.action}" id="${k(t)}" data-action="${k(e.action)}" data-search="${k(Su(e))}"${c.length>0?` data-rep="${c.join(" ")}"`:""}${h}${r?" open":""}>`,"<summary>",'<span class="chev">\u25B6</span>',`<span class="tag tag-${e.action}">${k(ne[e.action])} ${k(Ne[e.action])}</span>`,rr(e),nr(e,p),i.join(""),Cu(e),n?`<span class="kind">${k(e.provider)}${e.provider&&e.type?" \xB7 ":""}${k(e.type)}</span>`:"",s?Tu(e):"","</summary>",g,"</details>"].join("")}function Ru(e){let t;return e.redacted?t='<span class="val val-special">(withheld \u2014 the key name looks like a credential)</span>':e.references&&e.references.length>0?t=`<span class="val val-special">from ${k(e.references.join(", "))}</span>`:e.computed?t='<span class="val val-special">(set by an expression or a nested block)</span>':t=`<span class="val val-only">${k(Y(e.value,{maxLength:200}))}</span>`,`<div class="ps"><span class="ps-k">${k(e.name)}</span><span class="dl-eq">=</span>${t}</div>`}function Ou(e){let t=[];e.alias&&t.push(`<span class="prov-badge alias">alias ${k(e.alias)}</span>`),e.module&&t.push(`<span class="prov-badge">${k(e.module)}</span>`),e.versionConstraint&&t.push(`<span class="prov-badge">${k(e.versionConstraint)}</span>`),e.inferred&&t.push('<span class="prov-badge">inferred</span>');let r=e.resourceCount===0?"no resources":`${e.resourceCount} resource${e.resourceCount===1?"":"s"}`+(e.changeCount>0?` \xB7 ${e.changeCount} changing`:" \xB7 unchanged"),n=e.settings.length>0?`<div class="prov-settings">${e.settings.map(Ru).join("")}</div>`:'<div class="prov-none">No configuration in the provider block.</div>';return['<div class="prov">',`<div class="prov-head"><span class="prov-name">${k(e.label)}</span>`,t.join(""),`<span class="prov-count">${k(r)}</span></div>`,e.fullName?`<div class="prov-source">${k(e.fullName)}</div>`:"",n,"</div>"].join("")}function Eu(e){let t=e.providers??[];return t.length===0?'<div class="empty"><div class="big">\u2205</div><div>This plan declares no providers.</div></div>':(t.some(o=>o.inferred)?'<p class="prov-note">This plan carries no configuration block, so the list was reconstructed from the resources: aliases and provider settings are unavailable.</p>':`<p class="prov-note">Read from the plan's provider blocks. A root can configure several providers, aliased or not, across different clouds \u2014 region and cloud are properties of these blocks, never of the directory.</p>`)+t.map(Ou).join("")}function _u(e,t){let r=e.counts,n=new Set(e.resources.map(a=>a.action)),o=a=>r[a]===0?"":a==="read"?t?' data-open-tab="data-reads"':"":n.has(a)?` data-filter="${a}"`:"";return`<div class="stats">${zt.filter(a=>a!=="read"||r.read>0).map(a=>{let i=r[a];return[`<div class="stat stat-${a}${i===0?" is-zero":""}"${o(a)}>`,`<span class="glyph">${k(ne[a])}</span>`,`<b>${i}</b>`,`<span>${k(Le[a])}</span>`,"</div>"].join("")}).join("")}</div>`}var ju=[["module","Module \u203A type"],["type","Type"],["action","Action"],["flat","Flat"]],Mu=[["modules","Modules"],["types","Types"],["resources","Resources"],["attributes","Attributes"]];function ni(e,t,r,n){let o=r.map(([s,a])=>`<button type="button" ${t}="${s}" aria-pressed="${s===n}">${k(a)}</button>`).join("");return`<span class="seg-wrap"><span class="seg-label" aria-hidden="true">${k(e)}</span><span class="seg" role="group" aria-label="${k(e)}">${o}</span></span>`}var ui=!0;function Lu(e){return['<div class="toolbar">','<input type="search" class="search" placeholder="Filter by address, type or attribute\u2026" aria-label="Filter resources">','<div class="views">',ni("Group by","data-group",ju,"module"),ni("Expand to","data-level",Mu,""),`<span class="seg${e?"":" rv-ui"}">`,e?`<button type="button" class="fold-btn js-fold" aria-pressed="${ui}">Fold repeated changes</button>`:"",'<button type="button" class="fold-btn js-hide-rv rv-ui" aria-pressed="false">Hide reviewed</button></span>',"</div>",e?'<div class="rep-active" role="status" hidden><span class="rep-active-label">Only resources with</span><code class="rep-active-what"></code><button type="button" class="icon-btn js-rep-clear">Clear</button></div>':"","</div>"].join("")}function Nu(e){let t=ln.filter(r=>e[r]>0).map(r=>`<span class="c-${r}">${k(ne[r])}${e[r]}${F(` ${Le[r]}`)}</span>`);return t.length===0?"":`<span class="mini">${t.join("")}</span>`}function pi(e,t,r,n,o=!1){return['<summary class="grp-sum">','<span class="chev">\u25B6</span>',`<span class="grp-name">${k(e)}</span>`,`<span class="badge">${t}${F(t===1?" resource":" resources")}</span>`,Nu(r),n?`<span class="hint">${k(n)}</span>`:"",`<span class="rv-n rv-ui">0 of ${t} reviewed</span>`,o?Iu(e):"","</summary>"].join("")}function Iu(e){return`<button type="button" class="icon-btn rv-tog rv-mod rv-ui" aria-pressed="false"><span class="rv-bl">Mark module reviewed</span>${F(` ${e}`)}</button>`}function Pu(e,t,r,n){let o=e.members.map(a=>ci(a.res,a.anchor,a.open,!1,t.rows[a.index],n,r)).join(""),s=e.typeHint===void 0?"":` data-type-hint="${k(e.typeHint)}"`;return[`<details class="grp grp-type" id="${k(e.id)}" data-type="${k(e.type)}"${s}${e.open?" open":""}>`,pi(e.type,e.members.length,e.tally,e.hint),`<div class="grp-body">${o}</div>`,"</details>"].join("")}function Du(e,t,r,n){return[`<details class="grp grp-mod" id="${k(e.id)}"${e.open?" open":""}>`,pi(tr(e.module),e.size,e.tally,"",!0),`<div class="grp-body">${e.types.map(o=>Pu(o,t,r,n)).join("")}</div>`,"</details>"].join("")}function Uu(e,t){return St(e.map(r=>({module:r.res.module,p:r}))).map(([r,n])=>{let o=n.map(({p:s})=>ci(s.res,s.anchor,s.open,!0,void 0,void 0,t)).join("");return`<div class="module" data-module="${k(r)}"><h3>${k(tr(r))}</h3>${o}</div>`}).join("")}function Bu(e){return e.length<=1?e.join(""):`${e.slice(0,-1).join(", ")} and ${e[e.length-1]}`}function zu(e,t,r,n){if(ue(e.counts)===0&&e.resources.length===0){let o=[["outputs",e.outputs.length],["drift",e.drift.length],["data-reads",so(e)]].filter(([,a])=>a>0).map(([a,i])=>`${hi[a]} (${i})`),s=o.length===0?"No changes. Infrastructure matches the configuration.":`No resource changes. See ${Bu(o)}.`;return`<div class="empty"><div class="big">\u2713</div><div>${k(s)}</div></div>`}return Lu(t.repeat.patterns.length>0)+Vu(e,t.repeat)+`<div class="tree">${t.groups.map(o=>Du(o,t.repeat,r,n)).join("")}</div><div class="no-results">No resources match the current filter.</div><div class="rv-empty rv-ui" hidden>Every resource that matches is reviewed and hidden. <button type="button" class="icon-btn js-show-rv">Show reviewed</button></div>`}var oi=5;function Fu(e,t,r){if(e.length+t.length<=r)return[e,t];let n=Math.floor(r/2);return e.length<=n?[e,Q(t,r-e.length)]:t.length<=n?[Q(e,r-t.length),t]:[Q(e,n),Q(t,r-n)]}var eo=2e4;function si(e){let t={path:e.path,segments:[],kind:e.kind,before:e.before,after:e.after,beforeSensitive:!1,afterSensitive:!1,unknown:!1,forcesReplacement:!1},r=e.kind==="add"?"":Y(e.before),n=e.kind==="remove"?"":Y(e.after),[o,s]=Fu(r,n,At);return{attr:t,line:un(t,o,s," rep-line"),cut:o!==r||s!==n}}function Hu(e,t,r,n){let o=r-n;if(n===0)return`<span class="rep-skip rv-ui">${r===1?"It has":`All ${r} have`} other changes</span>`;let s=o===0?"Mark reviewed":`Mark ${n} of ${r} reviewed`;return[`<button type="button" class="icon-btn rv-tog rv-pat rv-ui" data-rep-mark="${t}" aria-pressed="false">`,`<span class="rv-bl">${s}</span>`,F(` the ${n===1?"resource":`${n} resources`} that only change ${e.path} and other repeated changes`),"</button>",o>0?`<span class="rep-skip rv-ui">${o} ha${o===1?"s":"ve"} other changes</span>`:""].join("")}function qu(e,{attr:t,line:r,cut:n},o,s,a,i,l){let d="";n&&(d=`<details class="rep-full"><summary>${[e.kind==="add"?void 0:e.before,e.kind==="remove"?void 0:e.after].some(h=>h!==void 0&&Y(h,{pretty:!0,expand:!0,maxLength:1/0}).length>eo)?`First ${eo} characters`:"Whole value"}</summary>${Tt(t,!1,eo)}</details>`);let u=i?'<span class="rep-same">differs from a change shown alike</span>':"",c=(p,f)=>`<b>${p}</b> ${f}${p===1?"":"s"}`;return['<div class="rep-row">',`<div class="rep-diff">${r}${u}${d}</div>`,`<span class="rep-n">${c(s,"resource")} \xB7 ${c(a,"module")}</span>`,'<span class="rep-acts">',`<button type="button" class="icon-btn rep-list js-rep-list" data-rep-list="${o}" aria-pressed="false">`,`List${F(` the ${s} resources changing ${e.path}`)}</button>`,Hu(e,o,s,l),"</span>","</div>"].join("")}function Wu(e){return`Attribute changes made the same way to ${k(String(e))} or more updated or replaced resources, shown once. The resources stay in the plan below; while Fold repeated changes is on, the cards of updates leave these rows out.`}function Vu(e,t){let r=t.patterns.length;if(r===0)return"";let n=t.patterns.map(({change:l})=>si(l)),o=new Map;for(let{line:l}of n)o.set(l,(o.get(l)??0)+1);let s=t.patterns.map(({change:l,members:d},u)=>{let c=n[u]??si(l),p=new Set(d.map(g=>e.resources[g]?.module??"")).size,f=d.filter(g=>{let h=e.resources[g];return h!==void 0&&di(h,t.rows[g])}).length;return qu(l,c,u,d.length,p,(o.get(c.line)??0)>1,f)}),a=s.length>oi+1?oi:s.length,i=e.resourcesTruncated?`<p class="rep-cap">Counted over the ${e.resources.length} resources listed here, of ${e.resourcesTruncated.total} in the plan.</p>`:"";return['<details class="rep-card" open>','<summary class="rep-sum">','<span class="chev">\u25B6</span>','<span class="rep-kicker">Summary</span>','<span class="rep-title">Repeated changes</span>',`<span class="badge">${r}${F(r===1?" change":" changes")}</span>`,`<span class="hint rep-hint">${Wu(e.repeatThreshold)}</span>`,"</summary>",`<div class="rep-body">${i}${s.slice(0,a).join("")}`,a<s.length?`<details class="rep-more"><summary>+${s.length-a} more</summary>${s.slice(a).join("")}</details>`:"","</div>","</details>"].join("")}function so(e){let t=(e.dataReads??[]).length;return t===0?0:Math.max(t,e.counts.read)}function Ku(e,t,r){let n=e.counts.read>t.length?`<div class="banner">Showing ${t.length} of ${e.counts.read} data source reads. Raise <code>max-resources</code> to see the rest.</div>`:"";return['<section class="block">',`<h2>Data source reads (${t.length})</h2>`,'<p class="panel-note">Data sources terraform will read when this plan is applied. Reading a data source changes no infrastructure.</p>',n,Uu(t,r),"</section>"].join("")}function Ju(e,t){let r=e.resources.filter(d=>ot(d.action)).length,n=r>0&&r<=xu,o=e.resources.map((d,u)=>({module:d.module,res:d,index:u})),s=St(o).flatMap(([,d])=>d.map(({res:u,index:c})=>({res:u,index:c,anchor:kr(e.slug,u.address,t),open:n&&ot(u.action)}))),a=e.drift.map((d,u)=>({res:d,index:u,anchor:kr(`${e.slug}-drift`,d.address,t),open:!1})),i=(e.dataReads??[]).map((d,u)=>({module:d.module,res:d,index:u})),l=so(e)===0?[]:St(i).flatMap(([,d])=>d.map(({res:u,index:c})=>({res:u,index:c,anchor:kr(e.slug,u.address,t),open:!1})));return{changes:s,drift:a,reads:l}}function Gu(e,t){return e.map(n=>Ju(n,t)).map((n,o)=>{let s=e[o];return{...n,groups:Ds(n.changes,a=>kr(s.slug,a,t)),repeat:Go(s.resources,s.repeated??[])}})}var to=3;function Yu(e,t,r){return`#${encodeURIComponent(e)}/${t}/${encodeURIComponent(r)}`}function Xu(e,t){let r=e.counts.delete+e.counts.replace;if(r===0)return"";let n=t.filter(s=>ot(s.res.action)).sort((s,a)=>s.index-a.index),o=n.slice(0,to).map(s=>`<a class="risk-link js-jump" href="${k(Yu(e.slug,"changes",s.anchor))}">${k(s.res.address)}</a>`);return n.length>to&&o.push(`<span class="risk-more">+${n.length-to} more</span>`),['<div class="banner danger risk">',`<div class="risk-text"><strong>${r} resource(s) will be destroyed or replaced.</strong> Review the highlighted entries before approving.</div>`,o.length>0?`<div class="risk-list">${o.join('<span class="risk-sep" aria-hidden="true">\xB7</span>')}</div>`:"",n.length>0?`<button type="button" class="icon-btn risk-only js-only-risky">Show only these ${n.length}</button>`:"","</div>"].join("")}function Zu(e){return["replace","delete"].filter(t=>e[t]>0).map(t=>`<span class="ol-mark c-${t}">${k(ne[t])}${e[t]}${F(` ${Le[t]}`)}</span>`).join("")}function ai(e,t,r,n){return`<button type="button" class="ol-link" data-target="${k(e)}"><span class="ol-name">${k(t)}</span>${Zu(n)}<span class="ol-rv rv-ui">0<span aria-hidden="true">/</span><span class="sr"> of</span></span><span class="ol-n">${r}${F(r===1?" resource":" resources")}</span><span class="sr rv-ui"> reviewed</span></button>`}function Qu(e,t,r){if(t.length===0)return"";let n=t.map(o=>{let s=tr(o.module),a=o.types.map(i=>`<li>${ai(i.id,i.type,i.members.length,i.tally)}</li>`).join("");return['<li class="ol-mod">','<div class="ol-row">',`<button type="button" class="ol-toggle" aria-expanded="${o.open}" aria-label="Types in ${k(s)}"><span class="chev">\u25B6</span></button>`,ai(o.id,s,o.size,o.tally),"</div>",`<ul class="ol-types"${o.open?"":" hidden"}>${a}</ul>`,"</li>"].join("")}).join("");return`<nav class="outline" data-ws="${k(e.slug)}" aria-label="Outline"${r?"":" hidden"}><ul>${n}</ul></nav>`}var fi=["changes","outputs","drift","modules","data-reads","providers"],hi={changes:"Changes",outputs:"Outputs",drift:"Drift",modules:"Modules","data-reads":"Data reads",providers:"Providers"},ro=(e,t)=>`${e}--tab-${t}`,no=(e,t)=>`${e}--panel-${t}`,oo="main",ep=["ws-picker","skin-select","theme-toggle",oo];function tp(e){let t=new Set(ep);for(let r of e)for(let n of fi)t.add(ro(r.slug,n)),t.add(no(r.slug,n));return t}function rp(e,t){return['<div class="rv-head rv-ui">',`<span class="rv-count"><b class="rv-d">0</b> of ${e} reviewed</span>`,'<button type="button" class="icon-btn js-rv-next rv-narrow">Next unreviewed</button>',t>0?'<button type="button" class="icon-btn js-rv-risky rv-narrow">Destructive first</button>':"",'<button type="button" class="icon-btn rv-tog js-rv-plan" aria-pressed="false"><span class="rv-bl">Mark plan reviewed</span></button>','<button type="button" class="link-btn js-rv-reset rv-narrow" disabled>Clear all marks</button>',"</div>"].join("")}function np(e,t,r,n,o,s,a,i,l){let d=[];e.directory&&d.push(`<span>dir <code>${k(e.directory)}</code></span>`),e.workspace&&d.push(`<span>workspace <code>${k(e.workspace)}</code></span>`),d.push(`<span>terraform <code>${k(e.terraformVersion)}</code></span>`),d.push(`<span>generated <code>${k(e.generatedAt)}</code></span>`);let u=[];e.errored&&u.push('<div class="banner danger"><strong>This plan errored.</strong> Terraform could not complete planning, so the changes below may be incomplete.</div>'),u.push(Xu(e,t.changes)),e.resourcesTruncated&&u.push(`<div class="banner">Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources. Raise <code>max-resources</code> to see the rest.</div>`);let c={changes:{count:ue(e.counts),render:()=>zu(e,t,o,l)},outputs:{count:e.outputs.length,render:()=>Pa(e,r,s)},drift:{count:e.drift.length,render:()=>a},modules:{count:i===""?0:fr(e.modules),render:()=>i},"data-reads":{count:so(e),render:()=>Ku(e,t.reads,o)},providers:{count:(e.providers??[]).length,render:()=>Eu(e)}},p=ui&&t.repeat.patterns.length>0,f=fi.filter(S=>S==="changes"||(S==="modules"?i!=="":c[S].count>0)),g=f.map(S=>{let T=S==="changes";return`<button type="button" class="tab" role="tab" id="${k(ro(e.slug,S))}" data-tab="${S}" aria-controls="${k(no(e.slug,S))}" aria-selected="${T}" tabindex="${T?0:-1}">${k(hi[S])}<span class="tab-sep"> </span><span class="n">${c[S].count}</span></button>`}).join(""),h=c.changes.render(),b=f.map(S=>`<div class="tabpanel${S==="changes"&&p?" fold-rep":""}" role="tabpanel" id="${k(no(e.slug,S))}" aria-labelledby="${k(ro(e.slug,S))}" data-panel="${S}" tabindex="0"${S==="changes"?"":" hidden"}>${S==="changes"?h:c[S].render()}</div>`).join(""),x=t.changes.length>0,m=x?` data-rv-key="${k(l.key(()=>ps(n,e.slug,()=>h)))}"`:"",$=t.changes.filter(S=>ot(S.res.action)).length;return[`<section class="ws" data-ws="${k(e.slug)}" data-filter="all"${m} hidden>`,`<div class="ws-head"><h1>${k(e.label)}</h1>${x?rp(t.changes.length,$):""}<div class="sub">${d.join("")}</div></div>`,_u(e,f.includes("data-reads")),u.join(""),`<div class="tabs" role="tablist" aria-label="Plan sections">${g}</div>`,b,"</section>"].join("")}function op(e){return['<div class="ws-picker-wrap">','<label for="ws-picker">Workspace</label>',`<select class="ws-picker" id="ws-picker">${e.map(r=>`<option value="${k(r.slug)}">${k(r.label)} \u2014 ${k(ke(r.counts))}</option>`).join("")}</select>`,"</div>"].join("")}function sp(e,t){let r=e.map((o,s)=>Qu(o,t[s]?.groups??[],s===0)).join("");return r===""?"":[`<div class="outline-box"${(t[0]?.groups.length??0)===0?" hidden":""}>`,'<div class="ol-head"><h2>Outline</h2><span class="ol-sub">module \u203A type</span></div>','<input type="search" class="ol-filter" placeholder="Filter outline\u2026" aria-label="Filter outline">',r,'<p class="ol-note">Red and purple counts mark groups that destroy or replace.</p>',"</div>"].join("")}function ap(e,t,r){let n=t.changes.length;if(n===0)return"";let o=t.changes.filter(a=>ot(a.res.action)).length,s=t.groups.length;return[`<div class="rv-box rv-ui" data-ws="${k(e.slug)}"${r?"":" hidden"}>`,`<div class="rv-top"><h2>Review</h2><span class="rv-count"><b class="rv-d">0</b> of ${n} reviewed</span></div>`,`<progress class="rv-bar" max="${n}" value="0" aria-label="Review progress"></progress>`,`<p class="rv-mods">0 of ${s} module${s===1?"":"s"} fully reviewed</p>`,'<div class="rv-acts">','<button type="button" class="icon-btn js-rv-next">Next unreviewed<span class="kbd kb-hint" aria-hidden="true">n</span></button>',o>0?'<button type="button" class="icon-btn js-rv-risky">Destructive first</button>':"","</div>",'<button type="button" class="icon-btn rv-tog js-rv-plan" aria-pressed="false"><span class="rv-bl">Mark entire plan reviewed</span></button>','<p class="rv-note">',o>0?`Asks to confirm while a destroy or replace is unreviewed (<span class="rv-dn">${o}</span> now). `:"",'<button type="button" class="link-btn js-rv-reset" disabled>Clear all marks</button>',"</p>","</div>"].join("")}function ip(e,t){let n=e.map((s,a)=>ap(s,t[a],a===0)).join("")+sp(e,t);if(e.length<2)return n===""?"<div></div>":`<aside class="sidebar">${n}</aside>`;let o=e.map(s=>{let a=["create","update","replace","delete"].map(i=>{let l=s.counts[i];return`<span class="${l===0?"zero":`c-${i}`}">${k(ne[i])}${l}</span>`}).join("");return[`<button type="button" class="ws-link" data-ws="${k(s.slug)}">`,`<span class="name">${k(s.label)}</span>`,s.directory?`<span class="dir">${k(s.directory)}</span>`:"",`<span class="mini">${a}</span>`,"</button>"].join("")}).join("");return`<aside class="sidebar"><h2>Workspaces (${e.length})</h2><nav aria-label="Workspaces">${o}</nav>${n}</aside>`}function lp(e){let t=e.meta,r=[];if(t.repo&&r.push(`<span>${k(t.repo)}</span>`),t.prNumber){let o=t.repo?se(`https://github.com/${t.repo}/pull/${t.prNumber}`):void 0,s=`#${t.prNumber}`;r.push(o?`<a href="${k(o)}" rel="noopener noreferrer">${k(s)}</a>`:`<span>${k(s)}</span>`)}t.sha&&r.push(`<code>${k(t.sha.slice(0,7))}</code>`);let n=se(t.runUrl);return n&&r.push(`<a href="${k(n)}" rel="noopener noreferrer">workflow run</a>`),`<div class="meta">${r.join("")}</div>`}var dp=[[["j","k"],"next / previous resource"],[["[","]"],"previous / next module"],[["o"],"open or close"],[["v"],"mark reviewed"],[["Shift","v"],"mark module reviewed"],[["n"],"next unreviewed"],[["/"],"filter"]],cp=[[["j","k"],"next / previous output, in the Outputs tab"]],up=[[["j","k"],"next / previous drifted resource, in the Drift tab"],[["o"],"open or close the current drifted resource"]];function pp(e,t,r){let o=[...e?dp:[],...t?cp:[],...r?up:[]].map(([i,l])=>`<li>${i.map(u=>`<span class="kbd">${k(u)}</span>`).join(i[0]==="Shift"?" + ":" / ")} ${k(l)}</li>`).join(""),s=[...e?["Changes"]:[],...t?["Outputs"]:[],...r?["Drift"]:[]];return['<details class="keys kb-ui" open>',"<summary>Keyboard shortcuts</summary>",`<label class="keys-on"><input type="checkbox" class="js-keys" checked>Single-key shortcuts in ${s.length===1?`the ${s[0]} tab`:`the ${s.slice(0,-1).join(", ")} and ${s[s.length-1]} tabs`}</label>`,`<ul class="keys-list">${o}</ul>`,"</details>",e?'<div class="sr rv-live rv-ui" role="status"></div>':""].join("")}function ii(e){return`'sha256-${yu("sha256").update(e,"utf8").digest("base64")}'`}function $r(e,t){return["default-src 'none'",`script-src ${ii(e)}`,`style-src ${ii(t)}`,"img-src data:","base-uri 'none'","form-action 'none'"].join("; ")}var fp=$r(yr,Dt),ao=Dt+ti,hp=$r(xr,ao),gi=Dt+Qn,gp=$r(yr,gi),mi=ao+Qn,mp=$r(xr,mi);function li(e,t){let r=tp(e.workspaces),n=Gu(e.workspaces,r),o=e.workspaces.map(b=>Oa(b,r)),s=Gs(),a=e.workspaces.filter(b=>b.outputs.length>0).length,i=ja(a),l=e.workspaces.flatMap((b,x)=>b.drift.length>0?[{i:x,ws:b,placed:n[x].drift,changes:n[x].changes}]:[]),d=ia(l,sa(l.length)),u=e.workspaces.map(()=>"");l.forEach((b,x)=>u[b.i]=d[x]);let c=e.workspaces.flatMap((b,x)=>(b.modules?.total??0)>0?[{i:x,ws:b,groups:n[x].groups}]:[]),p=ma(c,ua(c.length)),f=e.workspaces.map(()=>"");c.forEach((b,x)=>f[b.i]=p[x]);let g=e.workspaces.map((b,x)=>new Zt(t?.review[x]));return{html:e.workspaces.map((b,x)=>np(b,n[x],o[x],e.meta??{},s,i,u[x],f[x],g[x])).join(""),layouts:n,review:g,anyModules:f.some(b=>b!==""),anyOutputs:a>0}}function bi(e,t={}){let r=t.title??"Terraform plan",n=e.workspaces.length>1,o=t.theme??rt,s=kt.map(h=>`<option value="${k(h)}"${h===o?" selected":""}>${k(gs[h])}</option>`).join(""),a=e.workspaces.some(h=>h.unmasked===!0),i=li(e,a?li(As(e)):void 0),{layouts:l,anyModules:d,anyOutputs:u}=i,c=l.some(h=>h.changes.length>0),p=l.some(h=>h.drift.length>0),f=d?a?mi:ao:a?gi:Dt,g=d?a?mp:hp:a?gp:fp;return["<!doctype html>",`<html lang="en" data-theme="light" data-skin="${k(o)}"${a?' data-sensitive="unmasked"':""}>`,"<head>",'<meta charset="utf-8">',`<meta http-equiv="Content-Security-Policy" content="${k(g)}">`,'<meta name="referrer" content="no-referrer">','<meta name="viewport" content="width=device-width, initial-scale=1">','<meta name="robots" content="noindex, nofollow">',`<title>${k(r)}</title>`,`<link rel="icon" href="data:image/svg+xml,${ku}">`,`<style>${f}</style>`,"</head>","<body>",`<a class="skip-link" href="#${oo}">Skip to changes</a>`,'<header class="topbar">',`<div class="brand"><span class="mark">\u25C8</span><span>${k(r)}</span></div>`,lp(e),'<div class="spacer"></div>','<div class="controls">',`<select class="icon-btn" id="skin-select" aria-label="Colour theme">${s}</select>`,'<button type="button" class="icon-btn" id="theme-toggle">\u263E Dark</button>',`</div>${a?`
${$u}`:""}`,"</header>",'<div class="app">',ip(e.workspaces,l),`<main id="${oo}" tabindex="-1">${n?op(e.workspaces):""}`+i.html+`${c||u||p?pp(c,u,p):""}</main>`,"</div>",`<footer>Generated by <strong>tf-diff-viz</strong>${t.version?` ${k(t.version)}`:""} \xB7 ${k(e.generatedAt)} \xB7 ${a?"sensitive values are shown unmasked in this file.":"sensitive values are redacted before this file is written."}</footer>`,`<script>${d?xr:yr}</script>`,"</body>","</html>"].join(`
`)}var bp=1,vi=9999999999999,vp=13,_e=class extends Error{name="SiteLayoutError"},wp=/^[0-9a-f]{40}$/i,wi=/^[0-9]{1,20}$/,yp=/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;function xp(e,t){if(!yp.test(e)||e.includes(".."))throw new _e(`site-dir: ${t} ${JSON.stringify(e)} cannot be a path segment. It must be 1 to 128 letters, digits, '.', '_' or '-', start with a letter or digit, and hold no '..'.`);return e}function yi(e){let t=e.headSha?.trim()??"";if(!wp.test(t))throw new _e(`site-dir needs the full 40-character commit sha the plan is for, and got ${t===""?"none":JSON.stringify(t)}. Set \`head-sha\`, or run inside a GitHub workflow.`);let r=e.runId?.trim()??"";if(!wi.test(r))throw new _e(`site-dir needs the workflow run id (GITHUB_RUN_ID), and got ${r===""?"none":JSON.stringify(r)}. Run it inside a GitHub workflow.`);let n=e.runAttempt?.trim()||"1";if(!wi.test(n))throw new _e(`site-dir: GITHUB_RUN_ATTEMPT ${JSON.stringify(n)} is not a number.`);let o=e.prNumber!==void 0&&Number.isSafeInteger(e.prNumber)&&e.prNumber>0?e.prNumber:null,s=o===null?"manual":`pr-${o}`,a=t.toLowerCase(),i=`${r}-${n}`,l=xp(e.slug,"the workspace slug");return{scope:s,pr:o,sha:a,run:i,slug:l,prefix:`runs/${s}/${a}/${i}/${l}/`}}function io(e){let t=Date.parse(e);if(!Number.isFinite(t)||t<0||t>vi)throw new _e(`site-dir: ${JSON.stringify(e)} is not a usable time.`);return String(vi-t).padStart(vp,"0")}function xi(e,t){let{counts:r}=t,n=ue(r);return{schema:bp,workspace:t.workspace,slug:e.slug,scope:e.scope,pr:e.pr,sha:e.sha,ref:t.ref,actor:t.actor,repository:t.repository,run:e.run,runUrl:t.runUrl,createdAt:t.createdAt,counts:{create:r.create,update:r.update,delete:r.delete,replace:r.replace,total:n},hasChanges:n>0,destructive:re(r)>0,sensitive:t.sensitive,path:`${e.prefix}index.html`}}function Sr(e,t){return`index/workspaces/${e.slug}/${t}-${e.run}.json`}function ki(e,t,r){let n=`${JSON.stringify(t,null,2)}
`;return[{path:`${e.prefix}index.html`,content:r},{path:`${e.prefix}run.json`,content:n},{path:Sr(e,io(t.createdAt)),content:n}]}function $i(e){return e?e.startsWith("refs/heads/")?e.slice(11):e.startsWith("refs/")?"":e:""}function lo(e){return e instanceof Error?e.message:String(e)}async function kp(e){let{octokit:t,owner:r,repo:n,headSha:o,name:s}=e;return(await t.request("GET",["repos",r,n,"commits",o,"check-runs"],{query:{check_name:s,per_page:100}})).check_runs?.[0]?.id}async function Si(e){let{octokit:t,owner:r,repo:n,headSha:o,name:s,conclusion:a,title:i,summary:l,text:d,detailsUrl:u}=e,c={title:i,summary:l,...d?{text:d}:{}},p={conclusion:a,status:"completed",completed_at:new Date().toISOString(),output:c,...u?{details_url:u}:{}},f=async()=>{let g=await t.request("POST",["repos",r,n,"check-runs"],{body:{...p,name:s,head_sha:o}});return{id:g.id,url:g.html_url??void 0,action:"created"}};try{let g=await kp(e);if(g!==void 0)try{let h=await t.request("PATCH",["repos",r,n,"check-runs",g],{body:p});return{id:h.id,url:h.html_url??void 0,action:"updated"}}catch(h){return Ye(`Updating check run ${g} failed, creating a new one: ${lo(h)}`),await f()}return await f()}catch(g){let h=lo(g);return h.includes("Resource not accessible")?ge(`Could not publish the check run "${s}". Grant \`checks: write\` to the job, or set \`check: false\`. Pull requests from forks cannot create checks with the default token; see the workflow_run recipe in the docs.`):ge(`Could not publish the check run "${s}": ${h}`),{action:"failed"}}}import{readFileSync as $p}from"node:fs";var Ut;function Ai(){if(Ut)return Ut;Ut={};let e=process.env.GITHUB_EVENT_PATH;if(e)try{let t=JSON.parse($p(e,"utf8"));typeof t=="object"&&t!==null&&!Array.isArray(t)&&(Ut=t)}catch{}return Ut}function Ci(){let e=Ai().pull_request;return typeof e=="object"&&e!==null?e:void 0}function Sp(){let e=Ci();if(e?.number)return e.number;let t=Ai().issue;if(t?.pull_request!==void 0&&t.number)return t.number}function Ap(){let e=process.env.GITHUB_REPOSITORY??"",[t,r,...n]=e.split("/");if(!t||!r||n.length>0)throw new Error("GITHUB_REPOSITORY is missing or malformed; this action must run inside a GitHub workflow.");return{owner:t,repo:r}}function Ti(e={}){let t=process.env.GITHUB_SERVER_URL||"https://github.com",{owner:r,repo:n}=Ap(),o=`${r}/${n}`,s=Ci(),a=process.env.GITHUB_RUN_ID,i={owner:r,repo:n,slug:o,headSha:e.headSha||s?.head?.sha||process.env.GITHUB_SHA||"",serverUrl:t},l=e.prNumber??Sp();l&&(i.prNumber=l);let d=s?.head?.ref||process.env.GITHUB_REF;d&&(i.ref=d);let u=s!==void 0&&(s.number===void 0||s.number===l)?s:void 0;l&&!u?.head?.ref&&(i.refIsWorkflows=!0),l&&!u?.head?.sha&&!e.headSha&&(i.headShaIsWorkflows=!0),a&&(i.runId=a,i.runUrl=`${t}/${o}/actions/runs/${a}`);let c=process.env.GITHUB_RUN_ATTEMPT;c&&(i.runAttempt=c);let p=process.env.GITHUB_ACTOR;return p&&(i.actor=p),i}function Je(e,t){let r=je(e).trim().toLowerCase();if(r==="")return t;if(["true","yes","on","1"].includes(r))return!0;if(["false","no","off","0"].includes(r))return!1;throw new Error(`Input "${e}" must be a boolean, got "${r}".`)}function Ar(e,t){let r=je(e).trim();if(r==="")return t;let n=Number(r);if(!Number.isFinite(n)||n<0)throw new Error(`Input "${e}" must be a non-negative number, got "${r}".`);return n}function ee(e,t=""){let r=je(e).trim();return r===""?t:r}function Ri(e="github-token"){let t=je(e).trim();return t===""?void 0:t}function Cr(e){return e instanceof Error?e.stack||e.message:String(e)}import{spawn as Cp}from"node:child_process";function Oi(e,t,r={}){return new Promise(n=>{let o=[],s=[],a=!1,i=(d,u="")=>{a||(a=!0,n({code:d,stdout:Buffer.concat(o),stderr:Buffer.concat(s).toString("utf8")+u}))},l=Cp(e,[...t],{cwd:r.cwd,shell:!1,windowsHide:!0,stdio:["ignore","pipe","pipe"]});l.stdout.on("data",d=>o.push(d)),l.stderr.on("data",d=>s.push(d)),l.on("error",d=>i(-1,d.message)),l.on("close",d=>i(d??-1))})}import{readFile as Tp}from"node:fs/promises";import{basename as Rp}from"node:path";async function Ei(e,t={}){let r=await Tp(e).catch(o=>{throw o.code==="ENOENT"?new Error(`Plan file not found: ${e}. Did the plan step run, and does the path match?`):o});if(!(r.length>=2&&r[0]===80&&r[1]===75)){let o=r.toString("utf8");try{return JSON.parse(o)}catch(s){let a=o.trimStart().startsWith("Terraform")?" The file looks like human-readable plan output; use `terraform show -json` instead of `terraform show`.":"";throw new Error(`Could not parse ${e} as JSON.${a} ${s.message}`)}}return Me(`${Rp(e)} is a binary plan file, converting with terraform show -json.`),Op(e,t)}async function Op(e,t){let r=t.terraformBin||"terraform",{code:n,stdout:o,stderr:s}=await Oi(r,["show","-json",e],{cwd:t.workingDirectory||process.cwd()});if(n!==0)throw new Error(`\`${r} show -json ${e}\` exited with ${n}. The working directory must be initialised with the same backend and providers that produced the plan.
${s.trim()}`);let a=o.toString("utf8");try{return JSON.parse(a)}catch(i){throw new Error(`terraform produced output that is not valid JSON: ${i.message}`)}}import{lstat as ji,mkdir as _i,readFile as Ep,readdir as _p,rm as jp,writeFile as Mp}from"node:fs/promises";import{dirname as Lp,join as lt,relative as Np,resolve as Ip,sep as Pp}from"node:path";var Dp=["runs","index"],co=3,Up=1024*1024;async function Bp(e){try{let t=await ji(e);return t.isSymbolicLink()?"link":t.isDirectory()?"directory":t.isFile()?"file":"other"}catch(t){if(t.code==="ENOENT")return"missing";throw t}}async function Bt(e,t){let r=await Bp(e);if(r==="missing")return!1;if(r==="link")throw new Error(`site-dir: ${e} is a symbolic link, and the action does not write through one. Use a new directory, for example under \${{ runner.temp }}.`);if(r!==t)throw new Error(`site-dir: ${e} is in the way: it is not a ${t}.`);return!0}function Mi(e,t){let r=t.split("/").slice(0,-1);return[e,...r.map((n,o)=>lt(e,...r.slice(0,o+1)))]}async function uo(e,t){for(let r of Mi(e,t))if(!await Bt(r,"directory"))return!1;return!0}async function Li(e){if(!await Bt(e,"directory"))return;let t=(await _p(e)).filter(o=>!Dp.includes(o)).sort();if(t.length===0)return;let r=t.slice(0,co).map(o=>JSON.stringify(o)),n=t.length>co?` and ${t.length-co} more`:"";throw new Error(`site-dir: ${e} already holds ${r.join(", ")}${n}, and everything in it would be published. Use a directory that holds nothing but \`runs/\` and \`index/\`, for example a new one under \${{ runner.temp }}.`)}async function Ni(e,t){let r=`${t.prefix}index.html`,n=lt(e,...t.prefix.split("/"));if(!await uo(e,r)||!await Bt(lt(n,"index.html"),"file"))return;let o=lt(n,"run.json");try{if(await Bt(o,"file")&&(await ji(o)).size<=Up){let s=JSON.parse(await Ep(o,"utf8"));if(typeof s?.workspace=="string"&&typeof s.createdAt=="string")return{workspace:s.workspace,index:Sr(t,io(s.createdAt))}}}catch{}throw new Error(`site-dir already holds a page for the slug "${t.slug}" in this run (${n}), and no record of whose it is. Use a new directory.`)}function Ii(e,t,r){if(!(e===void 0||e.workspace===t))throw new Error(`site-dir already holds a report for the slug "${r.slug}" in this run: ${JSON.stringify(e.workspace)} and ${JSON.stringify(t)} would be the same page. Give every workspace its own \`label\` or \`slug\`.`)}async function Pi(e,t,r,n){let o=Np(e,t);if(o===""||o!==".."&&!o.startsWith(`..${Pp}`)&&Ip(e,o)===t)throw new Error("site-dir must not hold out-dir: everything in site-dir is published, and out-dir has files that do not belong in the tree.");await Li(e),await uo(e,Sr(r,"")),Ii(await Ni(e,r),n,r)}async function Di(e,t,r,n){await Li(e);let o=await Ni(e,t);Ii(o,r.workspace,t);let s=ki(t,r,n),a=o?[...s.map(i=>i.path),o.index]:[];for(let i of a)await uo(e,i),await jp(lt(e,...i.split("/")),{force:!0});await _i(Lp(e),{recursive:!0});for(let i of s){for(let l of Mi(e,i.path))await Bt(l,"directory")||await _i(l);await Mp(lt(e,...i.path.split("/")),i.content,{encoding:"utf8",flag:"wx"})}return o!==void 0}async function Ui(e){if(!process.env.GITHUB_STEP_SUMMARY){Ye("GITHUB_STEP_SUMMARY is not set; skipping the job summary.");return}try{go(e)}catch(t){ge(`Could not write the job summary: ${Cr(t)}`)}}var po="tf-diff-viz.json",fo="index.html";function Hp(e="repeat-threshold"){return qo(je(e),`Input "${e}"`)}function qp(e,t){let{counts:r}=e;K("slug",e.slug),K("label",e.label),K("out-dir",t),K("report-file",dt(t,fo)),K("model-file",dt(t,po)),K("create",r.create),K("update",r.update),K("delete",r.delete),K("replace",r.replace),K("read",r.read),K("total",ue(r)),K("destructive",re(r)),K("has-changes",ue(r)>0),K("errored",e.errored),K("summary",ke(r))}async function Wp(){let e=ee("modules-json"),t=ee("base-modules-json");if(e===""){if(t!=="")throw new Error('Input "base-modules-json" is compared with "modules-json", so it needs "modules-json" too.');return}let r=await Pr(e,'Input "modules-json"');return t===""?{manifest:r}:{manifest:r,base:await Pr(t,'Input "base-modules-json"')}}async function Vp(){let e=je("plan",{required:!0}),t=ee("working-directory"),r=zi(ee("out-dir","tf-diff-viz-report")),n=as(ee("fail-on")),o=Ti({prNumber:Ar("pr-number",0)||void 0,headSha:ee("head-sha")||void 0}),s=ee("label")||ee("workspace")||t||Fp(process.cwd()),a=ee("slug")||ft(s),i=ee("site-dir"),l=i?zi(i):void 0;if(l&&o.headShaIsWorkflows)throw new _e(`site-dir: the commit of pull request #${o.prNumber} is not known. This event does not carry it, and ${o.headSha||"GITHUB_SHA"} is the workflow's own. Set \`head-sha\` to the commit the plan is for.`);let d=l?yi({prNumber:o.prNumber,headSha:o.headSha,runId:o.runId,runAttempt:o.runAttempt,slug:ft(a)}):void 0;l&&d&&await Pi(l,r,d,s);let u=Je("show-sensitive",!1);if(u){let v=[r,...l?[l]:[]].join(" and ");ge(`show-sensitive is on: the HTML report in ${v} shows the values terraform marked sensitive, secrets among them. Never upload it as a workflow artifact or to public hosting; publish it only where everyone who can read it may see those secrets. `+(l?`Everything in ${l} will be published, not only what this step writes there. `:"")+`${po}, the job summary, the check run, the pull request comment and these logs stay masked.`)}let c=await Wp();Me(`Reading plan ${e} for "${s}".`);let p=await Ei(e,{workingDirectory:t||void 0,terraformBin:ee("terraform-bin")||void 0}),f=new Date,g={label:s,slug:a,now:()=>f,directory:t||void 0,workspace:ee("workspace")||void 0,includeDataSources:Je("include-data-sources",!1),includeDrift:Je("include-drift",!0),maxAttrsPerResource:Ar("max-attributes",500),maxResources:Ar("max-resources",2e3),repeatThreshold:Hp(),...c?{modules:c}:{},meta:{repo:o.slug,sha:o.headSha,...o.ref?{ref:o.ref}:{},...o.prNumber?{prNumber:o.prNumber}:{},...o.runId?{runId:o.runId}:{},...o.runUrl?{runUrl:o.runUrl}:{},...o.actor?{actor:o.actor}:{}}},h=Yr(p,g),b=u?Yr(p,{...g,showSensitive:!0}):h,x=ee("report-url");x&&(h.reportUrl=x,b.reportUrl=x),Me(`${h.label}: ${ke(h.counts)}.`);let m={schema:h.schema,generatedAt:h.generatedAt,workspaces:[h],counts:bo(pt(),h.counts),meta:h.meta},$=ee("title","Terraform plan"),S=ms(ee("theme")),T=bi(b===h?m:{...m,workspaces:[b]},{title:`${$} \u2014 ${h.label}`,theme:S});if(await zp(r,{recursive:!0}),await Bi(dt(r,po),`${JSON.stringify(h,null,2)}
`,"utf8"),await Bi(dt(r,fo),T,"utf8"),Me(`Wrote ${dt(r,fo)}`),l&&d){let v=xi(d,{workspace:h.label,ref:o.refIsWorkflows?"":$i(o.ref),actor:o.actor??"",repository:o.slug,runUrl:o.runUrl??"",createdAt:h.generatedAt,counts:h.counts,sensitive:u});await Di(l,d,v,T)&&ge(`Replaced the page this run had already written for "${h.label}" in ${l}.`),Me(`Wrote ${dt(l,...d.prefix.split("/"))} for the site. Everything in ${l} will be published.`),K("site-dir",l),K("site-path",d.prefix)}Je("job-summary",!0)&&await Ui(Xa(m,{title:$,...o.runUrl?{runUrl:o.runUrl}:{}}));let O=is(h.counts,h.errored,n);if(Je("check",!0)){let v=Ri();if(!v)ge("`check` is enabled but no `github-token` was provided; skipping the check run.");else{let L=ee("check-name")||`terraform plan (${h.label})`,N=Za(h),P=await Si({octokit:mo(v),owner:o.owner,repo:o.repo,headSha:o.headSha,name:L,conclusion:O.conclusion,title:N.title,summary:N.summary,text:N.text,detailsUrl:h.reportUrl||o.runUrl||""});P.url&&(Me(`Check run ${P.action}: ${P.url}`),K("check-url",P.url))}}qp(h,r),O.conclusion==="failure"&&Je("fail-step",!0)?Rr(O.reason):O.conclusion==="failure"&&ge(O.reason)}Vp().catch(e=>{Rr(Cr(e))});
