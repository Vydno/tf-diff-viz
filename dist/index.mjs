import{randomUUID as vl}from"node:crypto";import{appendFileSync as Eo}from"node:fs";import{EOL as Qe}from"node:os";function wl(e){return e.replace(/%/g,"%25").replace(/\r/g,"%0D").replace(/\n/g,"%0A")}function yl(e){return e.replace(/^[ \t]*::/gm,t=>` ${t}`)}function zn(e,t){process.stdout.write(`::${e}::${wl(t)}${Qe}`)}function Me(e,t={}){let n=(process.env[`INPUT_${e.replace(/ /g,"_").toUpperCase()}`]??"").trim();if(t.required&&n==="")throw new Error(`Input required and not supplied: ${e}`);return n}function Ne(e){process.stdout.write(yl(e)+Qe)}function et(e){zn("debug",e)}function ge(e){zn("warning",e)}function xl(e){zn("error",e)}function Hn(e){process.exitCode=1,xl(e)}function kl(e,t,n){let r=`tfdv_${vl()}`;if(t.includes(r)||n.includes(r))throw new Error("Refusing to write a value that contains the output delimiter.");if(/[\r\n]/.test(t))throw new Error(`Invalid output name: ${JSON.stringify(t)}`);Eo(e,`${t}<<${r}${Qe}${n}${Qe}${r}${Qe}`,"utf8")}function K(e,t){let n=process.env.GITHUB_OUTPUT;if(!n){et(`GITHUB_OUTPUT is not set; dropping output "${e}".`);return}let r=typeof t=="string"?t:t==null?"":JSON.stringify(t);kl(n,e,r)}function _o(e){let t=process.env.GITHUB_STEP_SUMMARY;if(!t)throw new Error("GITHUB_STEP_SUMMARY is not set.");Eo(t,e.endsWith(`
`)?e:`${e}${Qe}`,"utf8")}var $l="https://api.github.com",Sl="2022-11-28";var ft=class extends Error{constructor(n,r){super(n);this.status=r;this.name="GitHubApiError"}status};function Al(e){let t;try{t=new URL(e)}catch{throw new Error(`GITHUB_API_URL is not a valid URL: ${e}`)}let n=t.hostname==="localhost"||t.hostname==="127.0.0.1";if(t.protocol!=="https:"&&!(t.protocol==="http:"&&n))throw new Error(`Refusing to send a token to a non-HTTPS API URL: ${t.origin}`);if(t.username||t.password)throw new Error("GITHUB_API_URL must not contain credentials.");return`${t.origin}${t.pathname.replace(/\/+$/,"")}`}var Wn=class{#e;#t;constructor(t,n=process.env.GITHUB_API_URL||$l){if(/[\r\n]/.test(t))throw new Error("The GitHub token contains a line break.");this.#e=t,this.#t=Al(n)}async request(t,n,r={}){let o=n.map(u=>encodeURIComponent(String(u))).join("/"),s=new URL(`${this.#t}/${o}`);for(let[u,c]of Object.entries(r.query??{}))c!==void 0&&s.searchParams.set(u,String(c));let a={accept:"application/vnd.github+json",authorization:`Bearer ${this.#e}`,"user-agent":"tf-diff-viz","x-github-api-version":Sl},i={method:t,headers:a,redirect:"error",signal:AbortSignal.timeout(3e4)};r.body!==void 0&&(a["content-type"]="application/json",i.body=JSON.stringify(r.body));let l;try{l=await fetch(s,i)}catch(u){let c=u instanceof Error?u.message:String(u);throw new ft(`${t} /${o} failed: ${c}`,0)}let d=await l.text();if(!l.ok){let u=l.statusText;try{let c=JSON.parse(d);typeof c.message=="string"&&(u=c.message)}catch{}throw new ft(`${t} /${o} returned ${l.status}: ${u}`,l.status)}if(d!=="")try{return JSON.parse(d)}catch{throw new ft(`${t} /${o} returned a body that is not JSON.`,l.status)}}async*paginate(t,n={},r=100){for(let o=1;o<=100;o++){let s=await this.request("GET",t,{query:{...n,per_page:r,page:o}});if(!Array.isArray(s)||(yield s,s.length<r))return}}};function jo(e){return new Wn(e)}import{mkdir as kf,writeFile as gl}from"node:fs/promises";import{basename as $f,join as ze,resolve as ml}from"node:path";import{constants as Jo}from"node:fs";import{open as Vl}from"node:fs/promises";var Ht=["create","update","replace","delete","forget","read"],qn=["touched","untouched","unplanned","deleted-create","deleted-unplanned","planned-other","incomplete","cut","other"];var ht=["create","update","replace","delete","forget"];function We(){return{create:0,update:0,replace:0,delete:0,forget:0,read:0,"no-op":0}}function Lo(e,t){let n=We();for(let r of Object.keys(n))n[r]=e[r]+t[r];return n}function ue(e){return e.create+e.update+e.replace+e.delete+e.forget}function ne(e){return e.delete+e.replace}function F(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}function Ae(e,t){if(e===t)return!0;if(e===null||t===null||e===void 0||t===void 0||typeof e!=typeof t)return!1;if(Array.isArray(e)||Array.isArray(t))return!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length?!1:e.every((n,r)=>Ae(n,t[r]));if(typeof e=="object"){let n=e,r=t,o=Object.keys(n),s=Object.keys(r);return o.length!==s.length?!1:o.every(a=>Object.hasOwn(r,a)&&Ae(n[a],r[a]))}return!1}var Cl=/^[A-Za-z_][A-Za-z0-9_]*$/;function Q(e){let t="";for(let n of e)typeof n=="number"?t+=`[${n}]`:Cl.test(n)?t+=t===""?n:`.${n}`:t+=`[${JSON.stringify(n)}]`;return t}function gt(e){return e.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80)||"workspace"}function se(e){if(typeof e!="string"||e.length>2048)return;let t;try{t=new URL(e.trim())}catch{return}if(!(t.protocol!=="https:"&&t.protocol!=="http:")&&!(t.username||t.password))return t.href.replace(/[()<>[\]\s"'`]/g,n=>encodeURIComponent(n).replace(/[()']/g,r=>`%${r.charCodeAt(0).toString(16).toUpperCase()}`))}function ae(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function ee(e,t){return e.length<=t?e:`${e.slice(0,Math.max(0,t-1))}\u2026`}var nt=4*1024*1024,Mo=1e5,Rl=2e3,Jn=32,Gn=1e5,Wt=1024,Vn=256;function qe(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}var Fo=/^[\p{ID_Start}_][\p{ID_Continue}-]*$/u;function Tl(e){return e!==""&&e.length<=Wt&&e.split(".").every(t=>Fo.test(t))}function No(e,t){return t.has(e)?"module":e.startsWith("test.")?"test":Tl(e)?"module":"odd"}function Ve(e){return e.split(".").map(t=>`module.${t}`).join(".")}var q=class extends Error{constructor(t){super(t),this.name="ModulesFileError"}},Io=e=>JSON.stringify(e.length>80?`${e.slice(0,80)}\u2026`:e);function zo(e,t,{quote:n=!0}={}){let r;try{r=JSON.parse(e)}catch(i){throw new q(`${t} is not valid JSON${n?`: ${i.message}`:"."}`)}let o=qe(r)?r.Modules:void 0;if(!Array.isArray(o))throw new q(`${t} has no \`Modules\` array. Expected the .terraform/modules/modules.json that \`terraform init\` writes.`);if(o.length>Mo)throw new q(`${t} has ${o.length} entries; at most ${Mo} are read.`);let s=new Map,a=!1;return o.forEach((i,l)=>{let d=`${t}: entry ${l+1}`;if(!qe(i))throw new q(`${d} is not an object.`);let u=i.Key;if(typeof u!="string")throw new q(`${d} has no string \`Key\`.`);if(u===""){if(a)throw new q(`${t} has two entries for the root module (\`Key\` "").`);a=!0;return}if(u.length>Wt)throw new q(`${d}: \`Key\` is longer than ${Wt} characters.`);if(s.has(u))throw new q(n?`${t} has two entries for key ${Io(u)}; terraform writes one per module.`:`${d} has the \`Key\` of an earlier entry; terraform writes one per module.`);let c=n?`${d} (${Io(u)})`:d,p=i.Source;if(typeof p!="string")throw new q(`${c} has no string \`Source\`.`);if(p.length>4096)throw new q(`${c}: \`Source\` is longer than ${4096} characters.`);let f=i.Version;if(f!==void 0&&typeof f!="string")throw new q(`${c}: \`Version\` is not a string.`);if(f!==void 0&&f.length>Vn)throw new q(`${c}: \`Version\` is longer than ${Vn} characters.`);s.set(u,f?{source:p,version:f}:{source:p})}),s}function Ol(e){let t={};for(let[n,r]of[["source","source"],["version_constraint","constraint"]]){let o=e[n];typeof o!="string"||o===""||(o.length>4096?t.long=!0:t[r]=o)}return t}function El(e){let t=new Map,n=qe(e)?e.root_module:void 0;if(!qe(n))return{calls:t,present:!1,cut:!1,odd:0};let r=!1,o=0,s=[{module:n,key:"",depth:0}];for(;s.length>0;){let{module:a,key:i,depth:l}=s.pop(),d=qe(a)?a.module_calls:void 0;if(qe(d))for(let[u,c]of Object.entries(d)){if(!Fo.test(u)||!qe(c)){o+=1;continue}let p=i===""?u:`${i}.${u}`;if(l+1>Jn||t.size>=Gn||p.length>Wt){r=!0;continue}t.set(p,Ol(c)),s.push({module:c.module,key:p,depth:l+1})}}return{calls:t,present:!0,cut:r,odd:o}}var _l=/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/,Po=/^[0-9A-Za-z](?:[0-9A-Za-z_-]{0,62}[0-9A-Za-z])?$/,jl=/^[0-9a-z]{1,64}$/;function Ll(e){let[t,n,r]=e.split(":");if(r!==void 0||t===void 0||t.length>253||n!==void 0&&!/^[0-9]{1,5}$/.test(n))return!1;let o=t.split(".");return o.length>=2&&o.every(s=>_l.test(s))}function Ho(e){let t=e.indexOf("//"),n=t===-1?e:e.slice(0,t),r=t===-1?void 0:e.slice(t+2);if(r==="")return;let o=n.split("/"),s;if(o.length===4&&(s=o.shift(),!Ll(s))||o.length!==3)return;let[a,i,l]=o;if(!(!Po.test(a)||!Po.test(i)||!jl.test(l)))return{...s!==void 0?{host:s}:{},namespace:a,name:i,system:l,...r!==void 0?{subdir:r}:{}}}function qt(e){return e.startsWith("./")||e.startsWith("../")?"local":e.startsWith("git::")||e.startsWith("git@")||e.startsWith("github.com/")||e.startsWith("bitbucket.org/")?"git":Ho(e)?"registry":"other"}function Wo(e){let t=e.indexOf("?");return t===-1?void 0:{head:e.slice(0,t),args:e.slice(t+1).split("&")}}function Vt(e){let t=Wo(e),n=t?t.args.filter(o=>o.startsWith("ref=")):[];if(n.length!==1)return;let r=n[0].slice(4);return r===""?void 0:r}function Ml(e,t){if(qt(e)!=="git"||qt(t)!=="git")return!1;let[n,r]=[Vt(e),Vt(t)];if(n===void 0||r===void 0||n===r)return!1;let o=s=>{let a=Wo(s);return`${a.head}?${a.args.map(i=>i.startsWith("ref=")?"ref=":i).join("&")}`};return o(e)===o(t)}var Do="registry.terraform.io";function qo(e){let t=e?.version;if(e===void 0||t===void 0||!Kn(t))return;let n=Ho(e.source);if(!n||n.host!==Do||n.subdir!==void 0)return;let r=[n.namespace,n.name,n.system,t.startsWith("v")?t.slice(1):t].map(encodeURIComponent).join("/");return se(`https://${Do}/modules/${r}`)}var Nl=/^(?:0|[1-9][0-9]*)$/,Il=/^(?:0|[1-9][0-9]*|[0-9]*[A-Za-z-][0-9A-Za-z-]*)$/,Pl=/^[0-9A-Za-z-]+$/;function Kn(e){if(e.length>Vn)return;let t=e.startsWith("v")?e.slice(1):e,n,r=t.indexOf("+");if(r!==-1&&(n=t.slice(r+1),t=t.slice(0,r),!n.split(".").every(u=>Pl.test(u))))return;let o,s=t.indexOf("-");if(s!==-1&&(o=t.slice(s+1),t=t.slice(0,s),!o.split(".").every(u=>Il.test(u))))return;let a=t.split(".");if(a.length!==3||!a.every(u=>Nl.test(u)))return;let[i,l,d]=a;return{major:i,minor:l,patch:d,...o!==void 0?{pre:o}:{},...n!==void 0?{build:n}:{}}}function Dl(e,t){return e.length-t.length||(e<t?-1:e>t?1:0)}function Ul(e,t){if(e===void 0||t===void 0)return;let[n,r]=[Kn(e),Kn(t)];if(!(!n||!r))for(let o of["major","minor","patch"]){let s=Dl(r[o],n[o]);if(s!==0)return s>0?o:`${o}-down`}}var Uo=/[\p{ID_Start}_][\p{ID_Continue}-]*/uy,Bo=/[0-9]+/y;function Yn(e){if(e==="")return[];let t=[],n=0;for(;;){if(!e.startsWith("module.",n))return;n+=7,Uo.lastIndex=n;let r=Uo.exec(e)?.[0];if(r===void 0)return;if(t.push(r),n+=r.length,e[n]==="["){if(n+=1,e[n]==='"'){for(n+=1;n<e.length&&e[n]!=='"';)n+=e[n]==="\\"?2:1;if(e[n]!=='"')return;n+=1}else{Bo.lastIndex=n;let o=Bo.exec(e)?.[0];if(o===void 0)return;n+=o.length}if(e[n]!=="]")return;n+=1}if(n===e.length)return t;if(e[n]!==".")return;n+=1}}function Bl(){return{create:0,update:0,replace:0,delete:0,forget:0}}function Vo(e){return ht.reduce((t,n)=>t+e[n],0)}var mt=class{root={children:new Map};values=new Map;constructor(t,n){for(let r of t){let o=this.root;for(let s of r.split(".")){let a=o.children.get(s);a||o.children.set(s,a={children:new Map}),o=a}o.value=n(r),this.values.set(r,o.value)}}walk(t,n){let r=this.root;for(let o of t){if(r=r.children.get(o),!r)return;r.value!==void 0&&n(r.value)}}};function Fl(e,t){let n=new mt(e,Bl);for(let r of t){let o=r.action;if(!ht.includes(o)||r.module.length>=4096)continue;let s=Yn(r.module);s&&n.walk(s,a=>a[o]+=1)}return n.values}function Xn(e){if(e.call?.source)return{text:e.call.source,from:"configuration"};if(e.installed?.source)return{text:e.installed.source,from:"modules.json"};if(e.base?.source)return{text:e.base.source,from:"base"}}function zl(e){let{installed:t,base:n}=e;return t?n?t.source!==n.source?Ml(n.source,t.source)&&t.version===n.version?"ref-changed":"source-changed":t.version===n.version?"same":"version-changed":"added":n&&!e.call?"removed":void 0}function Hl(e,t){for(let n=0;n<Math.min(e.length,t.length);n++)if(e[n]!==t[n])return e[n]<t[n]?-1:1;return e.length-t.length}var Wl=e=>!e.installed&&!e.call;function ql(e,t,n,r={total:0,baseOnly:0}){let o=e.map(c=>({row:c,names:c.key.split(".")})).sort((c,p)=>Hl(c.names,p.names)).map(({row:c})=>c),s=o.slice(0,Rl),a=Fl(s.map(c=>c.key),n),i=s.map(c=>{let p=Xn(c),f=p?qt(p.text):void 0,g=f==="git"?Vt(p.text):void 0,b=t.base&&c.base&&qt(c.base.source)==="git"?Vt(c.base.source):void 0,h=t.base?zl(c):void 0,x=h==="version-changed"?Ul(c.base.version,c.installed.version):void 0;return{key:c.key,...c.installed?{installed:{...c.installed}}:{},...c.call?{call:{...c.call}}:{},...t.base&&c.base?{base:{...c.base}}:{},...f?{form:f}:{},...g!==void 0?{ref:g}:{},...b!==void 0?{baseRef:b}:{},...h?{status:h}:{},...x?{bump:x}:{},changing:a.get(c.key)}}),l=Math.max(o.length,r.total),d=t.base?o.filter(Wl).length:0,u=t.base?Math.min(Math.max(d,r.baseOnly),d+(l-o.length)):0;return{rows:i,total:l,...u>0?{baseOnly:u}:{},base:t.base,configuration:t.configuration,...t.configCut?{configCut:!0}:{},...t.oddCalls>0?{oddCalls:t.oddCalls}:{},...t.testEntries>0?{testEntries:t.testEntries}:{},...t.oddEntries>0?{oddEntries:t.oddEntries}:{}}}function Ko(e,t,n){let r=El(e),o={test:0,odd:0,module:0},s=new Map;for(let[d,u]of t.manifest){let c=No(d,r.calls);o[c]+=1,c==="module"&&s.set(d,u)}let a=t.base&&new Map([...t.base].filter(([d])=>No(d,r.calls)==="module")),i=new Set([...s.keys(),...r.calls.keys(),...a?.keys()??[]]),l=[];for(let d of i){let u=s.get(d),c=r.calls.get(d),p=a?.get(d);l.push({key:d,...u?{installed:u}:{},...c?{call:c}:{},...p?{base:p}:{}})}return ql(l,{base:a!==void 0,configuration:r.present,configCut:r.cut,oddCalls:r.odd,testEntries:o.test,oddEntries:o.odd},n)}async function Zn(e,t){let n=await Vl(e,Jo.O_RDONLY|(Jo.O_NONBLOCK??0)).catch(r=>{throw r.code==="ENOENT"?new q(`${t}: file not found: ${e}`):r.code==="EACCES"?new q(`${t}: cannot read ${e} (permission denied).`):new q(`${t}: cannot open ${e}: ${r.message}`)});try{let r=await n.stat();if(!r.isFile())throw new q(`${t}: ${e} is not a file.`);if(r.size>nt)throw new q(`${t}: ${e} is ${r.size} bytes; a modules.json is read only up to ${nt} bytes (4 MiB).`);let o=Buffer.alloc(nt+1),s=0;for(;;){let{bytesRead:a}=await n.read(o,s,o.length-s,s);if(a===0)break;if(s+=a,s>nt)throw new q(`${t}: ${e} is larger than ${nt} bytes (4 MiB), the most a modules.json is read up to.`)}return zo(o.toString("utf8",0,s),`${t} (${e})`)}catch(r){throw r instanceof q?r:new q(`${t}: cannot read ${e}: ${r.message}`)}finally{await n.close()}}var Jl=12,Gl=500;function Ce(e,t){return e===!0?!0:e===!1||e===null||e===void 0?!1:Array.isArray(e)?typeof t=="number"?e[t]??!1:!1:F(e)&&Object.hasOwn(e,String(t))?e[String(t)]:!1}var Yl=64;function ie(e,t=0){return e===!0?!0:e===!1||e===null||e===void 0?!1:t>=Yl?!0:Array.isArray(e)?e.some(n=>ie(n,t+1)):F(e)?Object.values(e).some(n=>ie(n,t+1)):!1}function Go(e){return F(e)||Array.isArray(e)}function Xl(e,t){let n=e===void 0,r=t===void 0;return n&&!r?"add":!n&&r?"remove":"update"}function Zl(e,t){return t.some(n=>{if(n.length===0)return!1;let r=Math.min(n.length,e.length);for(let o=0;o<r;o++)if(String(n[o])!==String(e[o]))return!1;return!0})}function Kt(e,t,n,r,o,s={}){let a=s.replacePaths??[],i=s.maxDepth??Jl,l=s.maxAttrs??Gl,d=s.showSensitive===!0,u=[],c=!1,p=(k,$,R,E,w,_,L)=>{if(u.length>=l){c=!0;return}let D=ie(_),I=ie(L),O=!E&&ie(w);u.push({path:Q(k),segments:[...k],kind:E?$===void 0?"add":"update":Xl($,R),before:D&&!d?void 0:$,after:E||I&&!d?void 0:R,beforeSensitive:D,afterSensitive:I,unknown:E,...O?{partlyUnknown:!0}:{},forcesReplacement:Zl(k,a),...d&&(D||I)?{unmasked:!0}:{}})},f=(k,$,R,E,w,_,L)=>{if(c)return;let D=E===!0,I=w===!0,O=_===!0;if(D){p(k,$,R,!0,E,w,_);return}if(I||O){Ae($,R)||p(k,$,R,!1,E,w,_);return}if(!Go($)&&!Go(R)||L>=i){Ae($,R)||p(k,$,R,!1,E,w,_);return}let Z=Array.isArray($),fe=Array.isArray(R),H=F($),A=F(R),T=(Z||$==null)&&(fe||R==null)&&(Z||fe),j=(H||$==null)&&(A||R==null)&&(H||A);if(T){let N=Z?$:[],P=fe?R:[],y=Math.max(N.length,P.length);for(let v=0;v<y;v++){if(c)return;f([...k,v],v<N.length?N[v]:void 0,v<P.length?P[v]:void 0,Ce(E,v),Ce(w,v),Ce(_,v),L+1)}return}if(j){let N=H?$:{},P=A?R:{},y=new Set([...Object.keys(N),...Object.keys(P)]);if(F(E))for(let v of Object.keys(E))y.add(v);for(let v of[...y].sort()){if(c)return;f([...k,v],Object.hasOwn(N,v)?N[v]:void 0,Object.hasOwn(P,v)?P[v]:void 0,Ce(E,v),Ce(w,v),Ce(_,v),L+1)}return}Ae($,R)||p(k,$,R,!1,E,w,_)},g=F(e)?e:{},b=F(t)?t:{},h=new Set([...Object.keys(g),...Object.keys(b)]);if(F(n))for(let k of Object.keys(n))h.add(k);let x=0,m=[];for(let k of[...h].sort()){let $=u.length;f([k],Object.hasOwn(g,k)?g[k]:void 0,Object.hasOwn(b,k)?b[k]:void 0,Ce(n,k),Ce(r,k),Ce(o,k),1),u.length===$&&!c&&(x++,m.length<50&&m.push(k))}return{attrs:u,unchangedCount:x,unchangedPaths:m,truncated:c}}var Ql=typeof TF_DIFF_VIZ_LOCALE>"u"?void 0:TF_DIFF_VIZ_LOCALE;function ke(e,t){return e.localeCompare(t,Ql)}function er(e){return e.length<4096}function tr(e){let t=new Map,n=new Set;for(let r of e)if(!(r.mode!=="managed"||!er(r.address))){if(r.deposed!==void 0){n.add(r.address);continue}t.set(r.address,t.has(r.address)?null:r)}return{byAddress:t,deposed:n}}function nr(e,t){return er(t)?e.byAddress.get(t):void 0}function Jt(e){return e.segments.length>0&&Q(e.segments)===e.path}var Xo=e=>JSON.stringify(e);function rr(e,t){let n=t.get(e);if(n)return n;let r={root:{next:new Map},exact:new Map,unread:0,partial:e.attrsTruncated};for(let o of e.attrs){if(!Jt(o)){r.unread+=1,r.partial=!0;continue}let s=r.root;for(let i of o.segments){let l=String(i),d=s.next.get(l);d||(d={next:new Map},s.next.set(l,d)),s=d}s.end=o.path;let a=Xo(o.segments);r.exact.set(a,r.exact.has(a)?null:o)}return t.set(e,r),r}function Zo(e,t){let n=e.root,r;for(let o of t){n.end!==void 0&&(r=n.end);let s=n.next.get(String(o));if(!s)return r;n=s}return!0}function Yo(e){return e.action==="delete"?"deleted-unplanned":"unplanned"}function ed(e,t,n,r){if(e.mode!=="managed"||e.deposed!==void 0||e.action!=="update"&&e.action!=="delete"||!er(e.address))return"other";let o=nr(t,e.address);if(o===null)return"other";if(o===void 0)return t.deposed.has(e.address)?"other":n(e)==="cut"?"cut":Yo(e);if(o.action==="no-op")return Yo(e);if(e.action==="delete")return o.action==="create"?"deleted-create":"planned-other";if(o.action!=="update"&&o.action!=="replace")return"planned-other";if(e.attrs.length===0)return"other";let s=rr(o,r),a=s.partial||e.attrsTruncated;for(let i of e.attrs){if(!Jt(i)){a=!0;continue}if(Zo(s,i.segments)!==void 0)return"touched"}return a?"incomplete":"untouched"}var td=64;function Qn(e,t,n=0){if(n>=td)return!1;if(e===null||t===null)return e===t;if(typeof e=="number"||typeof t=="number")return typeof e=="number"&&typeof t=="number"&&Number.isSafeInteger(e)&&e===t;if(typeof e!="object"||typeof t!="object")return e===t;if(Array.isArray(e)||Array.isArray(t)){if(!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length)return!1;for(let o=0;o<e.length;o++)if(!Qn(e[o],t[o],n+1))return!1;return!0}let r=Object.keys(e);if(r.length!==Object.keys(t).length)return!1;for(let o of r)if(!Object.hasOwn(t,o)||!Qn(e[o],t[o],n+1))return!1;return!0}function nd(e,t){if(e.beforeSensitive||e.unknown||e.partlyUnknown===!0||t.afterSensitive||t.unknown||t.partlyUnknown===!0)return!1;let n=e.before,r=t.after;return n===void 0!=(e.kind==="add")||r===void 0!=(t.kind==="remove")?!1:n===void 0||r===void 0?n===r:Qn(n,r)}function Qo(e,t,n){let r=rr(t,n),o=[],s=[],a=new Map,i=[];for(let l of e.attrs){if(!Jt(l))continue;let d=Zo(r,l.segments);if(d===void 0)continue;if(d!==!0){let c=a.get(d);c||(c=[],a.set(d,c),s.push({path:d,attrs:c})),c.push(l);continue}o.push(l);let u=r.exact.get(Xo(l.segments));u&&nd(l,u)&&i.push(l)}return{changed:o,held:s,restored:i}}function es(e,t,n){return{driftCut:e.attrsTruncated,plannedCut:t.attrsTruncated,driftUnread:e.attrs.filter(r=>!Jt(r)).length,plannedUnread:rr(t,n).unread}}function ts(e,t,n){let r=tr(t),o=new Map;return e.map(s=>ed(s,r,n,o))}var rd=/(secret|password|passwd|token|credential|private|auth|api[_-]?key|access[_-]?key|client[_-]?secret|session|signature|certificate)/i,od=200;function sd(e,t){if(rd.test(e))return{name:e,redacted:!0,computed:!1};if(F(t)){let n=t;if(Object.hasOwn(n,"constant_value")){let r=n.constant_value,o=typeof r=="string"?r:JSON.stringify(r);return o!==void 0&&o.length>od?{name:e,redacted:!1,computed:!0}:{name:e,redacted:!1,computed:!1,value:r??null}}if(Array.isArray(n.references)&&n.references.length>0)return{name:e,redacted:!1,computed:!0,references:n.references}}return{name:e,redacted:!1,computed:!0}}function ns(e,t,n){if(e){for(let r of e.resources??[])!r.address||!r.provider_config_key||n.set(`${t}${r.address}`,r.provider_config_key);for(let[r,o]of Object.entries(e.module_calls??{}))ns(o?.module,`${t}module.${r}.`,n)}}function ad(e){return e.replace(/\[[^\]]*\]$/,"")}function id(e,t){return t?`${e}.${t}`:e}function rs(e,t){let n=F(e)?e:{},r=n.provider_config??{},o=t,s=new Map;for(let[l,d]of Object.entries(r)){let u=d.name??l.split(":").pop()?.split(".")[0]??l,c={key:l,name:u,label:id(u,d.alias),fullName:d.full_name??"",module:d.module_address??"",settings:Object.entries(d.expressions??{}).map(([p,f])=>sd(p,f)).sort((p,f)=>ke(p.name,f.name)),resourceCount:0,changeCount:0,inferred:!1};d.alias&&(c.alias=d.alias),d.version_constraint&&(c.versionConstraint=d.version_constraint),s.set(l,c)}let a=new Map;ns(n.root_module,"",a);let i=l=>{for(let[d,u]of s)if(u.name===l&&!u.alias&&u.module==="")return d;for(let[d,u]of s)if(u.name===l)return d};for(let l of o){let d=l.address;if(!d)continue;let u=(l.provider_name??"").split("/").pop()??"",c=a.get(ad(d)),p=c&&s.has(c)?c:void 0;p??=i(u),p===void 0&&(p=u||"(unknown)",s.has(p)||s.set(p,{key:p,name:u||"(unknown)",label:u||"(unknown)",fullName:l.provider_name??"",module:"",settings:[],resourceCount:0,changeCount:0,inferred:!0}));let f=s.get(p);!f.fullName&&l.provider_name&&(f.fullName=l.provider_name),f.resourceCount+=1;let g=l.change?.actions??[];g.length===0||g.length===1&&g[0]==="no-op"||(f.changeCount+=1)}return[...s.values()].sort((l,d)=>d.changeCount-l.changeCount||ke(l.module,d.module)||ke(l.label,d.label))}import{createHash as os}from"node:crypto";function Gt(e){return Buffer.byteLength(e,"utf8")}function ss(e){return os("sha256").update(e,"utf8").digest("hex")}function Yt(e){return os("sha256").update(e,"utf8").digest("base64")}var Zt=5,bt=2,or=1e6,ls=50,ld=500,dd=100,cd=64,ud=256;function ds(e,t){let n=(e??"").trim();if(n==="")return Zt;let r=/^\d{1,16}$/.test(n)?Number(n):NaN;if(r===0||r>=bt&&r<=or)return r;throw new Error(`${t} must be 0 (off) or a whole number from ${bt} to ${or}, got "${e??""}".`)}function cs(e){return e===0?0:typeof e=="number"&&Number.isSafeInteger(e)&&e>=bt&&e<=or?e:Zt}function Xt(e,t=0){if(t>=cd)return;if(e===null||typeof e!="object")return JSON.stringify(e);let n=[];if(Array.isArray(e)){for(let r of e){let o=Xt(r??null,t+1);if(o===void 0)return;n.push(o)}return`[${n.join(",")}]`}for(let r of Object.keys(e).sort()){let o=e[r];if(o===void 0)continue;let s=Xt(o,t+1);if(s===void 0)return;n.push(`${JSON.stringify(r)}:${s}`)}return`{${n.join(",")}}`}var as="-";function sr(e){let t=e.before===void 0?as:Xt(e.before),n=e.after===void 0?as:Xt(e.after);if(t===void 0||n===void 0)return;let r=`${JSON.stringify(e.path)}${e.kind}
${t}
${n}`;return r.length<=ud?`=${r}`:`#${Yt(r)}`}function us(e){return e.action==="update"||e.action==="replace"}function ps(e){return!e.beforeSensitive&&!e.afterSensitive&&!e.unknown&&e.partlyUnknown!==!0&&!e.forcesReplacement}function ar(e,t){return e<t?-1:e>t?1:0}function is(e,t){for(let n=0;n<e.length;n++){let r=e[n];if(us(r))for(let o of r.attrs)ps(o)&&t(n,o)}}function fs(e,t){if(!(t>=bt))return[];let n=new Map;is(e,(s,a)=>{let i=n.get(a.path);i?i.last!==s&&(i.count+=1,i.last=s):n.set(a.path,{count:1,last:s})});let r=new Map;is(e,(s,a)=>{if((n.get(a.path)?.count??0)<t)return;let i=sr(a);if(i===void 0)return;let l=r.get(i);l?l.members[l.members.length-1]!==s&&l.members.push(s):r.set(i,{attr:a,members:[s]})});let o=[];for(let s of r.values())s.members.length>=t&&o.push(s);return o.sort((s,a)=>a.members.length-s.members.length||ar(s.attr.path,a.attr.path)||ar(s.attr.kind,a.attr.kind)||s.members[0]-a.members[0]),o.slice(0,ls).map(s=>pd(s,e))}function pd(e,t){let n=new Set;for(let r of e.members)n.add(t[r].module);return{path:e.attr.path,kind:e.attr.kind,before:e.attr.before,after:e.attr.after,addresses:e.members.slice(0,ld).map(r=>t[r].address),modules:[...n].sort(ar).slice(0,dd),resourceCount:e.members.length,moduleCount:n.size}}function hs(e,t){let n=new Map,r=new Set,o=t.slice(0,ls);o.forEach((d,u)=>{let c=sr(d);c===void 0||n.has(c)||(n.set(c,u),r.add(d.path))});let s=o.map(()=>[]),a=[];for(let d=0;d<e.length;d++){let u=e[d],c;us(u)&&u.attrs.forEach((p,f)=>{if(!r.has(p.path)||!ps(p))return;let g=sr(p),b=g===void 0?void 0:n.get(g);if(b===void 0)return;c??=new Array(u.attrs.length).fill(-1),c[f]=b;let h=s[b];h[h.length-1]!==d&&h.push(d)}),a.push(c)}let i=new Map,l=[];return o.forEach((d,u)=>{let c=s[u];c.length<bt||(i.set(u,l.length),l.push({change:d,members:c}))}),{patterns:l,rows:a.map(d=>{if(!d)return;let u=d.map(c=>i.get(c)??-1);return u.some(c=>c>=0)?u:void 0})}}var lr=64;function en(e){if(e.length<=256)return e;let t=255,n=e.charCodeAt(t-1);return n>=55296&&n<=56319&&t--,`${e.slice(0,t)}\u2026`}function ot(e){let t=[[e,0]];for(;t.length>0;){let[n,r]=t.pop();if(n===null||typeof n!="object")continue;if(r>=64)return!0;let o=Array.isArray(n)?n:Object.values(n);for(let s of o)s!==null&&typeof s=="object"&&t.push([s,r+1])}return!1}var ms=1e4,fd=/^[\x20\x21\x23-\x5b\x5d-\x7e]*$/;function bs(e){if(fd.test(e))return e.length+2;let t=2;for(let n=0;n<e.length;n++){let r=e.charCodeAt(n);if(r===34||r===92)t+=2;else if(r<32)t+=r===8||r===9||r===10||r===12||r===13?2:6;else if(r<128)t+=1;else if(r<2048)t+=2;else if(r>=55296&&r<=56319){let o=n+1<e.length?e.charCodeAt(n+1):0;o>=56320&&o<=57343?(t+=4,n++):t+=6}else r>=56320&&r<=57343?t+=6:t+=3}return t}function st(e){let t=0,n=[e];for(;n.length>0;){let r=n.pop();if(r===null)t+=4;else if(typeof r=="string")t+=bs(r);else if(typeof r=="number")t+=String(r).length;else if(typeof r=="boolean")t+=r?4:5;else if(Array.isArray(r)){t+=2+Math.max(0,r.length-1);for(let o=r.length-1;o>=0;o--)n.push(r[o])}else{let o=Object.keys(r);t+=2+Math.max(0,o.length-1)+o.length;for(let s of o)t+=bs(s),n.push(r[s])}}return t}function be(e){return e===null?"null":Array.isArray(e)?"array":typeof e=="object"?"object":typeof e=="boolean"?"bool":typeof e=="number"?"number":"string"}function dr(e){if(Array.isArray(e))return e.length;if(e!==null&&typeof e=="object")return Object.keys(e).length}function vt(e){let t=String(e);return e<1e3&&e>-1e3?t:t.replace(/\B(?=(\d{3})+(?!\d))/g,",")}function U(e,t){return`${vt(e)} ${t}${e===1?"":"s"}`}var ir={object:"JSON object",array:"JSON array",string:"JSON string",number:"JSON number",bool:"JSON boolean",null:"JSON null"};function wt(e,t){return e==="object"&&t!==void 0?`${ir.object} \xB7 ${U(t,"key")}`:e==="array"&&t!==void 0?`${ir.array} \xB7 ${U(t,"item")}`:ir[e]}function yt(e){return wt(be(e),dr(e))}var hd=/^[A-Za-z_][A-Za-z0-9_-]*$/,gd=new Set(["string","number","bool","dynamic"]),Qt=class extends Error{},Ke=class extends Error{};function xt(e,t=512){let n=[],r=0,o=a=>{if(n.push(a),r+=a.length,r>t)throw new Qt},s=(a,i)=>{if(i>lr)throw new Ke;if(typeof a=="string"){if(!gd.has(a))throw new Ke;o(a);return}if(!Array.isArray(a)||typeof a[0]!="string")throw new Ke;let[l,d]=a;if((l==="list"||l==="set"||l==="map")&&a.length===2){o(`${l}(`),s(d,i+1),o(")");return}if(l==="tuple"&&a.length===2&&Array.isArray(d)){o("tuple(["),d.forEach((u,c)=>{c>0&&o(", "),s(u,i+1)}),o("])");return}if(l==="object"&&(a.length===2||a.length===3)&&d!==null&&typeof d=="object"&&!Array.isArray(d)){let u=Object.keys(d);if(u.length===0){o("object({})");return}o("object({ "),u.forEach((c,p)=>{p>0&&o(", "),o(`${hd.test(c)?c:JSON.stringify(c)} = `),s(d[c],i+1)}),o(" })");return}throw new Ke};try{s(e,1)}catch(a){if(a instanceof Qt)return ee(n.join(""),t);if(a instanceof Ke)return;throw a}return n.join("")}function vs(e){let t="",n=0;for(;n<e.length;){let r=e.startsWith("object(",n)?"object":e.startsWith("tuple(",n)?"tuple":"";if(r===""){t+=e[n],n++;continue}t+=r;let o=0,s=n+r.length;for(;s<e.length;s++){let a=e[s];if(a==='"')for(s++;s<e.length&&e[s]!=='"';s++)e[s]==="\\"&&s++;else if(a==="("||a==="{"||a==="[")o++;else if((a===")"||a==="}"||a==="]")&&(o--,o===0))break}if(s>=e.length)return`${t}\u2026`;n=s+1}return t}function ws(e){let t=0,n=(o,s)=>{if(o===!0)return!0;if(s>lr||o===null||typeof o!="object")return!1;let a=Array.isArray(o)?o:Object.values(o);for(let i of a)if(++t>ms*2||n(i,s+1))return!0;return!1},r=(o,s)=>{if(o===!0)return!0;if(o===null||typeof o!="object")return;if(s>=lr||t>=ms)return n(o,s)?!0:void 0;if(t++,Array.isArray(o)){let l=[],d=-1;for(let u=0;u<o.length;u++){let c=r(o[u],s+1);l.push(c??!1),c!==void 0&&(d=u)}return d===-1?void 0:l.slice(0,d+1)}let a=Object.create(null),i=!1;for(let l of Object.keys(o)){let d=r(o[l],s+1);d!==void 0&&(a[l]=d,i=!0)}return i?{...a}:void 0};return r(e,0)}var kt=class extends Error{};function cr(e){let t=e??[];if(t.length===0||t.length===1&&t[0]==="no-op")return{action:"no-op",createBeforeDestroy:!1};if(t.length===1){let o=t[0];if(o==="create"||o==="read"||o==="update"||o==="delete"||o==="forget")return{action:o,createBeforeDestroy:!1}}let n=t.includes("create"),r=t.includes("delete");return n&&r?{action:"replace",createBeforeDestroy:t[0]==="create"}:r?{action:"delete",createBeforeDestroy:!1}:n?{action:"create",createBeforeDestroy:!1}:t.includes("forget")?{action:"forget",createBeforeDestroy:!1}:{action:"update",createBeforeDestroy:!1}}function vd(e){if(!e)return"";let t=e.split("/");return t[t.length-1]??""}function ys(e,t,n){let r=e.change??{},{action:o,createBeforeDestroy:s}=cr(r.actions),{attrs:a,unchangedCount:i,unchangedPaths:l,truncated:d}=Kt(r.before,r.after,r.after_unknown,r.before_sensitive,r.after_sensitive,{replacePaths:r.replace_paths??[],maxAttrs:t,...n?{showSensitive:n}:{}}),u=e.module_address??"",c={address:e.address??"(unknown)",module:u,type:e.type??"",name:e.name??"",mode:e.mode==="data"?"data":"managed",provider:vd(e.provider_name),action:o,createBeforeDestroy:s,attrs:a,unchangedCount:i,unchangedPaths:l,attrsTruncated:d,forcesReplacementPaths:a.filter(p=>p.forcesReplacement).map(p=>p.path)};return e.index!==void 0&&(c.index=e.index),e.action_reason&&(c.actionReason=e.action_reason),e.previous_address&&e.previous_address!==e.address&&(c.previousAddress=e.previous_address),r.importing?.id&&(c.importId=r.importing.id),e.deposed&&(c.deposed=e.deposed),c}function xs(e,t){if(!F(e)||!Object.hasOwn(e,t))return;let n=e[t];return F(n)?n:void 0}function wd(e,t,n,r){let{action:o}=cr(t.actions),s=ie(t.before_sensitive)||ie(t.after_sensitive)||n.planned?.sensitive===!0||n.prior?.sensitive===!0,a=s&&!r,i=t.after_unknown===!0,l={name:en(e),action:o,before:a?void 0:t.before,after:a||i?void 0:t.after,sensitive:s,unknown:i};if(a)return l;s&&(l.unmasked=!0);let d=xt(n.planned?.type,512),u=xt(n.prior?.type,512);if(d&&(l.type=d),u&&(l.priorType=u),(ot(l.before)||ot(l.after))&&(l.tooDeep=!0),!i){let c=ws(t.after_unknown);c!==void 0&&(l.afterUnknown=c)}return l}function yd(e,t,n,r){let o=ie(t.before_sensitive)||ie(t.after_sensitive)||n.planned?.sensitive===!0||n.prior?.sensitive===!0;if(o&&!r)return{name:en(e),sensitive:!0};let s={name:en(e),sensitive:o};o&&(s.unmasked=!0);let a=xt(n.planned?.type,512)??xt(n.prior?.type,512);if(a&&(s.type=a),t.after_unknown===!0||ie(t.after_unknown))return s;let i=t.after!==void 0?t.after:t.before;if(i===void 0)return s;s.kind=be(i);let l=dr(i);return l!==void 0&&(s.count=l),s.size=st(i),s}var ks={delete:0,replace:1,forget:2,update:3,create:4,read:5,"no-op":6};function $s(e,t){let n=ks[e.action]-ks[t.action];return n!==0?n:ke(e.address,t.address)}function ur(e,t){if(!F(e))throw new kt("Plan JSON root is not an object.");let n=e;if(!Array.isArray(n.resource_changes))throw n.values!==void 0?new kt("This file looks like terraform state, not a plan. Run `terraform show -json <planfile>` against a saved plan (`terraform plan -out=tfplan`), not `terraform show -json` with no argument."):new kt("Plan JSON has no `resource_changes` array. Expected the output of `terraform show -json <planfile>`.");let r=t.maxAttrsPerResource??500,o=t.maxResources??2e3,s=t.includeDataSources??!1,a=cs(t.repeatThreshold??Zt),i=t.showSensitive===!0,l=We(),d=[],u=[];for(let m of n.resource_changes){let k=ys(m,r,i);l[k.action]+=1,k.action!=="no-op"&&(k.mode==="data"||k.action==="read"?u.push(k):d.push(k))}d.sort($s),u.sort($s);let c=d.slice(0,o),p=u.slice(0,o),f=[];if((t.includeDrift??!0)&&Array.isArray(n.resource_drift)){for(let $ of n.resource_drift){let R=ys($,r,i);R.action!=="no-op"&&f.push(R)}let m=new Set(d.slice(c.length).map($=>$.address)),k=ts(f,c,$=>m.has($.address)?"cut":"unplanned");f.forEach(($,R)=>$.outcome=k[R])}let g=[],b=[];if(F(n.output_changes)){let m=F(n.planned_values)?n.planned_values.outputs:void 0,k=F(n.prior_state)&&F(n.prior_state.values)?n.prior_state.values.outputs:void 0;for(let[$,R]of Object.entries(n.output_changes)){let E=F(R)?R:{},w={planned:xs(m,$),prior:xs(k,$)};if(cr(E.actions).action==="no-op"){b.push(yd($,E,w,i));continue}g.push(wd($,E,w,i))}g.sort(($,R)=>ke($.name,R.name)),b.sort(($,R)=>ke($.name,R.name))}let h=(t.now??(()=>new Date))(),x={schema:2,label:t.label,slug:t.slug??gt(t.label),terraformVersion:n.terraform_version??"unknown",formatVersion:n.format_version??"unknown",generatedAt:h.toISOString(),errored:n.errored===!0,counts:l,resources:c,dataReads:p,repeated:fs(c,a),repeatThreshold:a,drift:f,outputs:g,providers:rs(n.configuration,n.resource_changes),meta:t.meta??{}};return b.length>0&&(x.unchangedOutputs={total:b.length,outputs:b.slice(0,2e3)}),s&&(x.dataReadsInMarkdown=!0),t.directory&&(x.directory=t.directory),t.workspace&&(x.workspace=t.workspace),i&&(x.unmasked=!0),n.timestamp&&(x.planTimestamp=n.timestamp),d.length>c.length&&(x.resourcesTruncated={shown:c.length,total:d.length}),t.modules&&(x.modules=Ko(n.configuration,t.modules,c)),x}var Ss=["none","error","destroy","changes"];function As(e){let t=(e??"").trim().toLowerCase();if(t==="")return"error";if(Ss.includes(t))return t;throw new Error(`Invalid fail-on value "${e}". Expected one of: ${Ss.join(", ")}.`)}function Cs(e,t,n){if(n==="none")return{conclusion:"success",reason:"fail-on is set to none, so this check never fails."};if(t)return{conclusion:"failure",reason:"Terraform reported an error while planning."};let r=ne(e),o=ue(e);return n==="destroy"&&r>0?{conclusion:"failure",reason:`${r} resource(s) would be destroyed or replaced and fail-on is set to destroy.`}:n==="changes"&&o>0?{conclusion:"failure",reason:`${o} resource(s) would change and fail-on is set to changes.`}:{conclusion:"success",reason:"No condition matched the configured fail-on policy."}}var pr="tf-diff-viz:review:",xd=/^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/,kd=/^[0-9a-f]{7,64}$/i,$d=/^[A-Za-z0-9._-]{1,100}$/,Sd=16;function nn(e){return ss(e).slice(0,Sd)}function Rs(e){return nn(JSON.stringify(e))}function Ts(e){return nn(e.map(t=>JSON.stringify(t)??"null").join(""))}var rn=class{constructor(t){this.from=t}from;marks=new Map;storageKey;mark(t,n){let r=this.from?this.from.marks.get(t):n();if(r===void 0)throw new Error("A card of the unmasked report is not in the masked one.");return this.marks.set(t,r),r}key(t){let n=this.from?this.from.storageKey:t();if(n===void 0)throw new Error("A workspace of the unmasked report has no review key in the masked one.");return this.storageKey=n,n}};function Os(e,t,n){let r=typeof e.repo=="string"&&xd.test(e.repo)&&typeof e.sha=="string"&&kd.test(e.sha),o=r?e.repo:"~",s=r?e.sha.toLowerCase():`~${nn(n())}`,a=$d.test(t)?t:`~${nn(t)}`;return`${pr}${o}:${s}:${a}`}var $t=["terraform","github","aws"],at="github",js={terraform:"Terraform",github:"GitHub",aws:"AWS"};function Ls(e){let t=(e??"").trim().toLowerCase();if(t==="")return at;if($t.includes(t))return t;throw new Error(`Invalid theme "${e}". Expected one of: ${$t.join(", ")}.`)}var Ms='ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',Ns='-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif',Is={"font-ui":Ns,"font-mono":Ms,bg:"#ffffff","bg-sunken":"#fafafa",surface:"#ffffff","surface-alt":"#f1f2f3",border:"#dedfe3","border-strong":"#b1b2b7",text:"#0c0c0e","text-muted":"#3b3d45","text-faint":"#656a76",accent:"#1060ff","accent-contrast":"#ffffff",focus:"#1060ff",link:"#1060ff",create:"#00781e",update:"#9e4b00",delete:"#c00005",replace:"#911ced",read:"#0c56e9",forget:"#656a76","create-bg":"#f2fbf6",ok:"#00781e","ok-bg":"#f2fbf6","update-bg":"#fff9e8","delete-bg":"#fff5f5","replace-bg":"#f9f2ff","read-bg":"#f2f8ff","forget-bg":"#f1f2f3","rep-bg":"#fafafa","rep-border":"#b1b2b7","topbar-bg":"#0c0c0e","topbar-text":"#efeff1","topbar-muted":"#b2b6bd","topbar-border":"#3b3d45","topbar-link":"#8ac5ff",mark:"#a067da",shadow:"0 1px 1px rgba(101, 106, 118, 0.05), 0 2px 2px rgba(101, 106, 118, 0.05)",radius:"6px","radius-sm":"5px","radius-btn":"5px"},Ad={...Is,bg:"#15181e","bg-sunken":"#0d0e12",surface:"#15181e","surface-alt":"#1e2128",border:"#373a42","border-strong":"#656a76",text:"#efeff1","text-muted":"#c2c5cb","text-faint":"#8c909c",accent:"#2b89ff","accent-contrast":"#0d0e12",focus:"#2b89ff",link:"#6aa9ff",create:"#4cc45a",update:"#f0a030",delete:"#ff6b70",replace:"#c18bff",read:"#6aa9ff",forget:"#8c909c","create-bg":"rgba(76, 196, 90, 0.12)",ok:"#4cc45a","ok-bg":"rgba(76, 196, 90, 0.06)","update-bg":"rgba(240, 160, 48, 0.12)","delete-bg":"rgba(255, 107, 112, 0.12)","replace-bg":"rgba(193, 139, 255, 0.12)","read-bg":"rgba(106, 169, 255, 0.12)","forget-bg":"rgba(140, 144, 156, 0.16)","rep-bg":"#0d0e12","rep-border":"#656a76","topbar-bg":"#000000","topbar-border":"#373a42","topbar-link":"#6aa9ff",shadow:"0 1px 2px rgba(0, 0, 0, 0.5)"},Ps={"font-ui":Ns,"font-mono":Ms,bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f6f8fa",border:"#d1d9e0","border-strong":"#818b98",text:"#1f2328","text-muted":"#59636e","text-faint":"#6e7781",accent:"#0969da","accent-contrast":"#ffffff",focus:"#0969da",link:"#0969da",create:"#1a7f37",update:"#9a6700",delete:"#d1242f",replace:"#8250df",read:"#0969da",forget:"#59636e","create-bg":"#dafbe1",ok:"#1a7f37","ok-bg":"#dafbe1","update-bg":"#fff8c5","delete-bg":"#ffebe9","replace-bg":"#fbefff","read-bg":"#ddf4ff","forget-bg":"#f6f8fa","rep-bg":"#f6f8fa","rep-border":"#afb8c1","topbar-bg":"#f6f8fa","topbar-text":"#1f2328","topbar-muted":"#59636e","topbar-border":"#d1d9e0","topbar-link":"#0969da",mark:"#1f2328",shadow:"0 1px 0 rgba(31, 35, 40, 0.04)",radius:"6px","radius-sm":"6px","radius-btn":"6px"},Cd={...Ps,bg:"#0d1117","bg-sunken":"#0d1117",surface:"#0d1117","surface-alt":"#151b23",border:"#3d444d","border-strong":"#656c76",text:"#f0f6fc","text-muted":"#9198a1","text-faint":"#7d8590",accent:"#4493f8",focus:"#1f6feb",link:"#4493f8",create:"#3fb950",update:"#d29922",delete:"#f85149",replace:"#ab7df8",read:"#4493f8",forget:"#9198a1","create-bg":"rgba(46, 160, 67, 0.15)",ok:"#3fb950","ok-bg":"rgba(46, 160, 67, 0.15)","update-bg":"rgba(187, 128, 9, 0.15)","delete-bg":"rgba(248, 81, 73, 0.15)","replace-bg":"rgba(171, 125, 248, 0.15)","read-bg":"rgba(56, 139, 253, 0.15)","forget-bg":"rgba(101, 108, 118, 0.2)","rep-bg":"#010409","rep-border":"#3d444d","topbar-bg":"#010409","topbar-text":"#f0f6fc","topbar-muted":"#9198a1","topbar-border":"#3d444d","topbar-link":"#4493f8",mark:"#f0f6fc",shadow:"0 0 0 transparent"},Ds={"font-ui":'"Amazon Ember", "Open Sans", "Helvetica Neue", Roboto, Arial, sans-serif',"font-mono":'Monaco, Menlo, Consolas, "Courier Prime", Courier, "Courier New", monospace',bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f9f9fa",border:"#c6c6cd","border-strong":"#8c8c94",text:"#0f141a","text-muted":"#424650","text-faint":"#656871",accent:"#006ce0","accent-contrast":"#ffffff",focus:"#006ce0",link:"#006ce0",create:"#00802f",update:"#855900",delete:"#db0000",replace:"#7300e5",read:"#006ce0",forget:"#656871","create-bg":"#effff1",ok:"#00802f","ok-bg":"#effff1","update-bg":"#fffef0","delete-bg":"#fff5f5","replace-bg":"#f7f0ff","read-bg":"#f0fbff","forget-bg":"#f3f3f7","rep-bg":"#f6f6f9","rep-border":"#b4b4bb","topbar-bg":"#161d26","topbar-text":"#dedee3","topbar-muted":"#a4a4ad","topbar-border":"#424650","topbar-link":"#75cfff",mark:"#ff9900",shadow:"0 0 0 transparent",radius:"16px","radius-sm":"8px","radius-btn":"20px"},Rd={...Ds,bg:"#161d26","bg-sunken":"#161d26",surface:"#161d26","surface-alt":"#1b232d",border:"#424650","border-strong":"#656871",text:"#dedee3","text-muted":"#c6c6cd","text-faint":"#8c8c94",accent:"#42b4ff","accent-contrast":"#0f141a",focus:"#42b4ff",link:"#42b4ff",create:"#2bb534",update:"#fbd332",delete:"#ff7a7a",replace:"#bf80ff",read:"#42b4ff",forget:"#a4a4ad","create-bg":"rgba(43, 181, 52, 0.12)",ok:"#2bb534","ok-bg":"rgba(43, 181, 52, 0.06)","update-bg":"rgba(251, 211, 50, 0.1)","delete-bg":"rgba(255, 122, 122, 0.12)","replace-bg":"rgba(191, 128, 255, 0.12)","read-bg":"rgba(66, 180, 255, 0.12)","forget-bg":"rgba(164, 164, 173, 0.12)","rep-bg":"#0f141a","rep-border":"#656871","topbar-bg":"#0f141a"},Es={terraform:{light:Is,dark:Ad},github:{light:Ps,dark:Cd},aws:{light:Ds,dark:Rd}},Td=String.raw`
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
`,Od=String.raw`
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
`,Ed=String.raw`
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
`;function Us(){return[Td,Od,Ed].map(e=>e.trim()).join(`

`)}var _d=String.raw`
[data-skin="terraform"] .unmasked { border-left-width: 1px; border-radius: 6px; }
[data-skin="terraform"] .sens { border-radius: 5px; font-weight: 500; }
[data-skin="github"] .unmasked { border-left-width: 1px; border-radius: 6px; }
[data-skin="aws"] .unmasked { border-width: 2px; border-radius: 12px; padding: 8px 14px; }
[data-skin="aws"] .sens { border-radius: 4px; font-weight: 700; }
`;function Bs(){return _d.trim()}function _s(e,t){let n=Object.entries(t).map(([r,o])=>`  --${r}: ${o};`).join(`
`);return`${e} {
${n}
}`}function Fs(){let e=[],t=[at,...$t.filter(n=>n!==at)];for(let n of t){let r=n===at?`:root, [data-skin="${n}"]`:`[data-skin="${n}"]`;e.push(_s(r,Es[n].light)),e.push(_s(`[data-skin="${n}"][data-theme="dark"]`,Es[n].dark))}return e.join(`

`)}function jd(e){if(e.unmasked!==!0)return e;let{unmasked:t,...n}=e;return{...n,before:n.beforeSensitive?void 0:n.before,after:n.afterSensitive?void 0:n.after}}function fr(e){return{...e,attrs:e.attrs.map(jd)}}function Ld(e){if(e.unmasked!==!0)return e;let{name:t,action:n,sensitive:r,unknown:o}=e;return{name:t,action:n,before:void 0,after:void 0,sensitive:r,unknown:o}}function Md(e){return e.unmasked===!0?{name:e.name,sensitive:!0}:e}function Nd(e){if(e.unmasked!==!0)return e;let{unmasked:t,...n}=e,r={...n,resources:e.resources.map(fr),drift:e.drift.map(fr),outputs:e.outputs.map(Ld)};return e.dataReads&&(r.dataReads=e.dataReads.map(fr)),e.unchangedOutputs&&(r.unchangedOutputs={...e.unchangedOutputs,outputs:e.unchangedOutputs.outputs.map(Md)}),r}function zs(e){return{...e,workspaces:e.workspaces.map(Nd)}}var Re="(known after apply)",Te="(sensitive value)",re={create:"+",update:"~",delete:"-",replace:"\xB1",read:"<=",forget:"\u2298","no-op":" "},Ie={create:"to add",update:"to change",delete:"to destroy",replace:"to replace",read:"to read",forget:"to forget","no-op":"unchanged"},Pe={create:"create",update:"update",delete:"destroy",replace:"replace",read:"read",forget:"forget","no-op":"no change"},Hs={replace_because_tainted:"the resource instance is tainted",replace_because_cannot_update:"the provider cannot update this resource in place",replace_by_request:"replacement was requested",replace_by_triggers:"replacement was triggered by replace_triggered_by",delete_because_no_resource_config:"no configuration exists for this resource instance",delete_because_no_module:"no module instance is declared for it any more",delete_because_wrong_repetition:"wrong repetition (count or for_each) for this instance",delete_because_count_index:"because of its count index",delete_because_each_key:"because of its for_each key",delete_because_no_move_target:"there is no move target for it",read_because_config_unknown:"its configuration is unknown",read_because_dependency_pending:"a dependency is pending",read_because_check_nested:"it is nested in a check block"};function hr(e){return e&&Object.hasOwn(Hs,e)?Hs[e]:void 0}function Ws(e){if(e)return hr(e)??e.replace(/_/g," ")}var Id=2e4;function Pd(e){return e.length<=Id&&e.includes(`
`)?e:void 0}function Y(e,t={}){let n=t.maxLength??400;if(e===void 0||e===null)return"null";let r;return typeof e=="string"?r=(t.expand?Pd(e):void 0)??JSON.stringify(e):r=t.pretty?JSON.stringify(e,null,2):JSON.stringify(e),ee(r,n)}function Dd(e,t){return e.beforeSensitive?Te:Y(e.before,t)}function Ud(e,t){return e.unknown?Re:e.afterSensitive?Te:Y(e.after,t)}function on(e,t){let n=Dd(e,t),r=Ud(e,t);return e.kind==="add"?r:e.kind==="remove"?n:`${n} -> ${r}`}function ve(e){return e.kind==="add"?"+":e.kind==="remove"?"-":"~"}var it=class extends Error{},gr=new Set([" ","	",`
`,"\r"]);function qs(e,t){return e<t?-1:e>t?1:0}function Bd(e){let t=0,n=()=>{for(;t<e.length&&gr.has(e[t]);)t++},r=s=>{let a=s+1;for(;a<e.length;){let i=e[a];if(i==="\\")a+=2;else{if(i==='"')return a+1;a++}}return a},o=s=>{if(s>64)throw new it;n();let a=e[t];if(a==="{"){t++;let l=[];if(n(),e[t]==="}")return t++,{t:"object",entries:l};for(;;){n();let d=r(t),u=e.slice(t,d);t=d,n(),t++;let c=o(s+1),p=u.includes("\\")?JSON.parse(u):u.slice(1,-1);if(l.push({key:p,raw:u,value:c}),n(),e[t]===","){t++;continue}return t++,{t:"object",entries:l}}}if(a==="["){t++;let l=[];if(n(),e[t]==="]")return t++,{t:"array",items:l};for(;;){if(l.push(o(s+1)),n(),e[t]===","){t++;continue}return t++,{t:"array",items:l}}}if(a==='"'){let l=r(t),d=e.slice(t,l);return t=l,{t:"scalar",raw:d}}let i=t;for(;t<e.length&&!gr.has(e[t])&&e[t]!==","&&e[t]!=="]"&&e[t]!=="}";)t++;return{t:"scalar",raw:e.slice(i,t)}};return o(1)}function mr(e,t,n,r,o){if(e.t==="scalar"){o.push(`${t}${n}${e.raw}${r}`);return}let s=`${t}  `;if(e.t==="array"){if(e.items.length===0){o.push(`${t}${n}[]${r}`);return}o.push(`${t}${n}[`),e.items.forEach((i,l)=>mr(i,s,"",l<e.items.length-1?",":"",o)),o.push(`${t}]${r}`);return}if(e.entries.length===0){o.push(`${t}${n}{}${r}`);return}let a=[...e.entries].sort((i,l)=>qs(i.key,l.key));o.push(`${t}${n}{`),a.forEach((i,l)=>mr(i.value,s,`${i.raw}: `,l<a.length-1?",":"",o)),o.push(`${t}}${r}`)}function br(e){return Number.isFinite(e)?Object.is(e,-0)?"-0":String(e):"null"}var sn=class extends Error{};function Vs(e,t){let n=[],r=0,o=i=>{if(n.push(i),r+=i.length,n.length>t.lines||r>t.chars)throw new sn},s=i=>typeof i=="number"?br(i):i==null?"null":JSON.stringify(i),a=(i,l,d,u,c)=>{if(i===null||typeof i!="object"){o(`${l}${d}${s(i)}${u}`);return}if(c>64)throw new it;let p=`${l}  `;if(Array.isArray(i)){if(i.length===0){o(`${l}${d}[]${u}`);return}o(`${l}${d}[`);for(let b=0;b<i.length;b++)a(i[b],p,"",b<i.length-1?",":"",c+1);o(`${l}]${u}`);return}let f=Object.keys(i).sort(qs);if(f.length===0){o(`${l}${d}{}${u}`);return}o(`${l}${d}{`);let g=i;for(let b=0;b<f.length;b++){let h=f[b];a(g[h],p,`${JSON.stringify(h)}: `,b<f.length-1?",":"",c+1)}o(`${l}}${u}`)};try{a(e,"","","",1)}catch(i){if(i instanceof it||i instanceof sn||i instanceof RangeError)return;throw i}return n}function vr(e){let t=0;for(;t<e.length&&gr.has(e[t]);)t++;if(e[t]!=="{"&&e[t]!=="[")return;let n;try{n=JSON.parse(e)}catch{return}if(typeof n!="object"||n===null)return;let r;try{r=Bd(e)}catch(s){if(s instanceof it||s instanceof RangeError)return;throw s}let o=[];return mr(r,"","","",o),o}function Ks(e){let t=e.split(`
`),n=t.length>1&&t[t.length-1]==="";return n&&t.pop(),{lines:t,finalNewline:n}}var Fd=1e3,zd=1e7,St=0,Js=1,Hd=2;function Wd(e,t,n,r){let o=e.length,s=t.length,a=Math.min(o+s,n),i=a+1,l=new Int32Array(2*a+3),d=[],u=0;for(let c=0;c<=a;c++){for(let p=-c;p<=c;p+=2){let g=p===-c||p!==c&&l[i+p-1]<l[i+p+1]?l[i+p+1]:l[i+p-1]+1,b=g-p,h=g;for(;g<o&&b<s&&e[g]===t[b];)g++,b++;if(u+=g-h+1,l[i+p]=g,g>=o&&b>=s)return d.push(l.slice(i-c,i+c+1)),qd(d,o,s)}if(d.push(l.slice(i-c,i+c+1)),u>r)return}}function qd(e,t,n){let r=new Uint8Array(t+n),o=r.length,s=t,a=n;for(let i=e.length-1;i>0;i--){let l=e[i-1],d=h=>l[h+i-1],u=s-a,c=u===-i||u!==i&&d(u-1)<d(u+1),p=c?u+1:u-1,f=d(p),g=f-p,b=c?f:f+1;for(;s>b;)r[--o]=St,s--,a--;r[--o]=c?Hd:Js,s=f,a=g}for(;s>0;)r[--o]=St,s--,a--;return r.subarray(o)}function Oe(e,t,n,r,o){if(o<=0)return;let s=e[e.length-1];if(s&&s.op===t&&s.a+(t==="insert"?0:s.n)===n&&s.b+(t==="delete"?0:s.n)===r){s.n+=o;return}e.push({op:t,a:n,b:r,n:o})}function Vd(e,t,n,r){let o=t,s=n,a=0;for(;a<e.length;){if(e[a]===St){let d=0;for(;a<e.length&&e[a]===St;)d++,a++;Oe(r,"equal",o,s,d),o+=d,s+=d;continue}let i=0,l=0;for(;a<e.length&&e[a]!==St;)e[a]===Js?i++:l++,a++;Oe(r,"delete",o,s,i),Oe(r,"insert",o+i,s,l),o+=i,s+=l}}function Gs(e,t,n={}){let r=Math.max(0,Math.floor(n.maxEdits??Fd)),o=Math.max(0,n.maxCost??zd),s=e.length,a=t.length,i=0;for(;i<s&&i<a&&e[i]===t[i];)i++;let l=0;for(;l<s-i&&l<a-i&&e[s-1-l]===t[a-1-l];)l++;let d=[];Oe(d,"equal",0,0,i);let u=s-i-l,c=a-i-l,p=!0;if(u===0||c===0)Oe(d,"delete",i,i,u),Oe(d,"insert",i+u,i,c);else{let f=new Map,g=m=>{let k=f.get(m);return k===void 0&&(k=f.size,f.set(m,k)),k},b=new Int32Array(u),h=new Int32Array(c);for(let m=0;m<u;m++)b[m]=g(e[i+m]);for(let m=0;m<c;m++)h[m]=g(t[i+m]);let x=Wd(b,h,r,o);x?Vd(x,i,i,d):(p=!1,Oe(d,"delete",i,i,u),Oe(d,"insert",i+u,i,c))}return Oe(d,"equal",s-l,a-l,l),{ops:d,aligned:p}}function wr(e,t=3,n=2){let r=[],o=e.map(i=>i.op!=="equal"),s=o.indexOf(!0),a=o.lastIndexOf(!0);for(let i=0;i<e.length;i++){let l=e[i];if(l.op!=="equal"){let p=r[r.length-1];p&&p.kind==="change"&&p.a+p.del===l.a&&p.b+p.ins===l.b?l.op==="delete"?p.del+=l.n:p.ins+=l.n:r.push({kind:"change",a:l.a,b:l.b,del:l.op==="delete"?l.n:0,ins:l.op==="insert"?l.n:0});continue}let d=s!==-1&&i>s?t:0,u=a!==-1&&i<a?t:0,c=l.n-d-u;if(c<Math.max(1,n)){r.push({kind:"context",a:l.a,b:l.b,n:l.n});continue}d>0&&r.push({kind:"context",a:l.a,b:l.b,n:d}),r.push({kind:"fold",a:l.a+d,b:l.b+d,n:c}),u>0&&r.push({kind:"context",a:l.a+d+c,b:l.b+d+c,n:u})}return r}var Kd=40,Jd=8,yr=3,Gd=2,xr=["create","update","replace","delete","forget"];function lt(e){return e==="delete"||e==="replace"}function Ys(e){let t={create:0,update:0,replace:0,delete:0,forget:0};for(let n of e)xr.includes(n.action)&&(t[n.action]+=1);return t}function Xs(e){return e.delete+e.replace>0}function Yd(e,t){let n=t[0];return n===void 0?e:Q([n])}function kr(e){let t=[],n=[];for(let r of e.attrs){let o=Yd(r.path,r.segments);o!==""&&(r.forcesReplacement?t.includes(o)||t.push(o):n.includes(o)||n.push(o))}return[...t.map(r=>({path:r,forces:!0})),...n.filter(r=>!t.includes(r)).map(r=>({path:r,forces:!1}))]}function Zs(e){let t={update:0,add:0,remove:0};for(let n of e.attrs)t[n.kind]+=1;return t}function Qs(e){return e.forcesReplacementPaths.length>0||e.attrs.some(t=>t.forcesReplacement)}function Xd(e,t=Gd){if(e.length<2)return[];let n=new Map;for(let r of e)if(!(r.action!=="update"&&r.action!=="replace"))for(let{path:o}of kr(r))n.set(o,(n.get(o)??0)+1);return[...n.entries()].filter(([,r])=>r>=2).sort(([r,o],[s,a])=>a-o||(r<s?-1:r>s?1:0)).slice(0,t)}function Zd(e){return e.length===0?"":`most changed: ${e.map(([t,n])=>`${t} (${n})`).join(", ")}`}function an(e){return e===""?"root module":e}function Qd(e,t){return ke(e,t)}function ea(e,t){let n=new Map;for(let r of e){let o=t(r),s=n.get(o);s?s.push(r):n.set(o,[r])}return[...n.entries()].sort(([r],[o])=>Qd(r,o))}function At(e){return ea(e,t=>t.module||"")}function ec(e){return ea(e,t=>t.res.type)}function ta(e,t,n=r=>Zd(Xd(r))){let r=e.length<=Kd,o=new Map,s=new Map;for(let{res:i}of e){let l=o.get(i.type)??new Set;l.add(i.module||""),o.set(i.type,l);let d=s.get(i.type)??[];d.push(i),s.set(i.type,d)}let a=new Set;return At(e.map(i=>({module:i.res.module,p:i}))).map(([i,l])=>{let d=l.map(f=>f.p),u=Ys(d.map(f=>f.res)),c=t(`group-${i||"root"}`),p=ec(d).map(([f,g])=>{let b=Ys(g.map(x=>x.res)),h={type:f,id:t(`group-${i||"root"}--${f}`),members:g,tally:b,open:g.length<=Jd||Xs(b),hint:n(g.map(x=>x.res))};return(o.get(f)?.size??0)>1&&!a.has(f)&&(a.add(f),h.typeHint=n(s.get(f)??[])),h});return{module:i,id:c,types:p,size:d.length,tally:u,open:r||Xs(u)}})}var Ct=110,Ee=ae,z=e=>`<span class="sr">${Ee(e)}</span>`;function ln(e){let t=e.module&&e.address.startsWith(`${e.module}.`)?`${e.module}.`:"",n=`<span class="addr-own">${Ee(e.address.slice(t.length))}</span>`;return`<span class="addr">${t?`<span class="addr-mod">${Ee(t)}</span>`:""}${n}</span>`}function dn(e,t){let n=kr(e);if(n.length===0)return"";let r=n.slice(0,yr).map(({path:s,forces:a})=>`<span class="chip${a?" chip-forces":""}">${Ee(s)}</span>`),o=n.length-yr;return o>0&&r.push(`<span class="chip chip-more">+${o}${z(" more")}</span>`),t&&r.push('<span class="chip chip-rep">only repeated changes</span>'),`<span class="chips">${r.join("")}</span>`}function we(e,t,n){return`<span class="val ${n?"val-special":t}">${Ee(e)}</span>`}function cn(e){return e.beforeSensitive&&e.unmasked!==!0}function un(e){return e.afterSensitive&&e.unmasked!==!0}var Rt='<span class="sens">sensitive</span>';function $r(e){return e.unmasked===!0&&(e.beforeSensitive||e.afterSensitive)}function dt(e){return $r(e)?Rt:""}function De(e){return e.kind==="add"?"dl-add":e.kind==="remove"?"dl-remove":"dl-update"}function Sr(e,t,n,r,o,s=""){let a=cn(e),i=e.unknown||un(e),l=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",d=`<span class="dl-g">${Ee(ve(e))}</span>`,u=`<span class="dl-p">${o??Ee(e.path)}</span>${dt(e)}`,c;return e.kind==="add"?c=we(n,"val-after",i):e.kind==="remove"?c=we(t,"val-before",a):c=we(t,"val-before",a)+'<span class="arrow">\u2192</span>'+we(n,"val-after",i),`<div class="dl ${De(e)}${r}">${d}<div class="dl-body">${u}<span class="dl-eq">=</span>${c}${l}</div>${s}</div>`}function Tt(e,t=!1,n,r,o={}){let s=t?" dl-rep":"",a=cn(e),i=e.unknown||un(e),l=h=>({before:a?Te:Y(e.before,{pretty:!0,expand:h,maxLength:n}),after:e.unknown?Re:i?Te:Y(e.after,{pretty:!0,expand:h,maxLength:n})}),d=l(!1);if(d.before.length+d.after.length<=Ct&&!d.before.includes(`
`)&&!d.after.includes(`
`))return Sr(e,d.before,d.after,s,r,o.note);let c=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",p=`<span class="dl-g">${Ee(ve(e))}</span>`,f=`<span class="dl-p">${r??Ee(e.path)}</span>${dt(e)}`,g=l(!0),b=[];return e.kind!=="add"&&b.push(we(`- ${g.before}`,"val-before",a)),e.kind!=="remove"&&b.push(we(`+ ${g.after}`,"val-after",i)),`<div class="dl ${De(e)}${s}">${p}<div class="dl-body">${f}${c}</div><pre>${b.join(`
`)}</pre>${o.note??""}</div>`}var ce=ae,_t=2e6,tc=1e3,sa=1e5,aa=2e3,ia=2e5,la=1e5,da=1e7,Et=1e4,nc=1e5,ct=20,rc=3,ca=2;function ua(){return{rows:aa,chars:ia}}function pa(){return{rows:la,chars:da}}var oc=/\u0000|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;function sc(e){return!oc.test(e)}function ac(e){let t=e.includes(`\r
`),n=/(?:^|[^\r])\n/.test(e);return t?n?"mixed":"CRLF":n?"LF":"none"}function pn(e){let{lines:t,finalNewline:n}=Ks(e);return{text:e,lines:t,finalNewline:n,eol:ac(e)}}function fa(e){return!(e.beforeSensitive||e.afterSensitive||e.unknown||e.partlyUnknown===!0)}function ic(e){return!(cn(e)||un(e)||e.unknown||e.partlyUnknown===!0)}function fn(e){if(!ic(e)||[e.before,e.after].some(u=>u!=null&&typeof u!="string"))return;let n=typeof e.before=="string"&&e.kind!=="add"?e.before:void 0,r=typeof e.after=="string"&&e.kind!=="remove"?e.after:void 0,o=[n,r].filter(u=>u!==void 0);if(o.length===0||o.some(u=>u.length>_t))return;let s=o.some(u=>u.includes(`
`));if(!s&&Y(e.before,{pretty:!0}).length+Y(e.after,{pretty:!0}).length<=Ct)return;let a=u=>u===""?void 0:u,i={before:a(n),after:a(r)},l={before:i.before===void 0?void 0:vr(i.before),after:i.after===void 0?void 0:vr(i.after)};if((i.before!==void 0||i.after!==void 0)&&(i.before===void 0||l.before!==void 0)&&(i.after===void 0||l.after!==void 0)){let u=(f,g)=>f===void 0||g===void 0?void 0:{text:f,lines:g,finalNewline:!1,eol:"none"},c={before:u(i.before,l.before),after:u(i.after,l.after)};return c.before!==void 0&&c.after!==void 0&&c.before.lines.length===c.after.lines.length&&c.before.lines.every((f,g)=>f===c.after.lines[g])?{format:"text",sameJson:!0,...Ar({before:pn(n),after:pn(r)})}:{format:"json",sameJson:!1,...Ar(c)}}if(s)return{format:"text",sameJson:!1,...Ar({before:n===void 0?void 0:pn(n),after:r===void 0?void 0:pn(r)})}}function Ar(e){return{...e.before?{before:e.before}:{},...e.after?{after:e.after}:{}}}function C(e){let t=String(e);return e<1e3&&e>-1e3?t:t.replace(/\B(?=(\d{3})+(?!\d))/g,",")}function Ge(e){return e<1e3?`${e} B`:e<1e6?`${(e/1e3).toFixed(1)} kB`:`${(e/1e6).toFixed(1)} MB`}function Ot(e){return Ge(e.bytes??Gt(e.text))}function Je(e,t){return`${C(e)} ${t}${e===1?"":"s"}`}function Cr(e){return ce(e).replace(/\r/g,"&#13;").replace(/\u0000/g,"\uFFFD")}function lc(e){return`
${Cr(e)}`}function na(e){return e.length<=Et?Cr(e):`<span>${Cr(e.slice(0,Et))}<span class="lcut">\u2026 ${Je(e.length-Et,"more character")}</span></span>`}var ye=e=>Math.min(e.length,Et);function ra(e,t,n){return e===t?`(${C(e+1)}\u2013${C(e+n)})`:`(${C(e+1)}\u2013${C(e+n)} before, ${C(t+1)}\u2013${C(t+n)} after)`}function dc(e){return e-ct<ca?[{kind:"context",a:0,b:0,n:e}]:[{kind:"context",a:0,b:0,n:ct},{kind:"fold",a:ct,b:ct,n:e-ct}]}function cc(e,t){let n=0,r=0;for(;n<e.length&&n<t.rows;){let o=ye(e[n]);if(r+o>t.chars)break;r+=o,n++}return n}function uc(e){let t=[e.del>0?`${C(e.del)} removed`:"",e.ins>0?`${C(e.ins)} added`:"",e.same>0?`${C(e.same)} unchanged`:""].filter(o=>o!==""),n=e.del+e.ins+e.same;return`${t.length>1?`${t.slice(0,-1).join(", ")} and ${t[t.length-1]}`:t.join("")} line${n===1?"":"s"}`}function oa(e,t,n,r,o){let s={rows:0,chars:0};for(let m of e)if(m.kind==="context"){s.rows+=m.n;for(let k=0;k<m.n;k++)s.chars+=ye(t[m.a+k])}else if(m.kind==="change"){s.rows+=m.del+m.ins;for(let k=0;k<m.del;k++)s.chars+=ye(t[m.a+k]);for(let k=0;k<m.ins;k++)s.chars+=ye(n[m.b+k])}let a={rows:o.rows-s.rows,chars:o.chars-s.chars},i=[],l=0,d=0,u=0,c=!0,p=!1,f={del:0,ins:0,same:0},g=m=>l+1<=o.rows&&d+m<=o.chars,b=m=>{l++,d+=ye(m),m.length>Et&&(c=!1)},h=(m,k,$,R)=>{b(R);let E=k===void 0?"":` data-o="${k+1}"`,w=$===void 0?"":` data-n="${$+1}"`;return`<li class="${m}"${E}${w}>${na(R)}</li>`},x=(m,k)=>r?h("ls",m,void 0,t[m]):h("lc",m,k,t[m]);for(let m of e){if(p){m.kind==="change"?(f.del+=m.del,f.ins+=m.ins):f.same+=m.n;continue}if(m.kind==="fold"){let w=0;for(let L=0;L<m.n;L++)w+=ye(t[m.a+L]);let _=r?`\u22EF ${Je(m.n,"more line")} ${ra(m.a,m.b,m.n)}`:`\u22EF ${Je(m.n,"unchanged line")} ${ra(m.a,m.b,m.n)}`;if(m.n<=a.rows&&w<=a.chars){a.rows-=m.n,a.chars-=w;let L=[];for(let I=0;I<m.n;I++){let O=t[m.a+I];b(O),L.push(na(O))}let D=r?` data-o="${m.a+1}"`:` data-o="${m.a+1}" data-n="${m.b+1}"`;i.push(`<li class="lf"${D}><details><summary>${ce(_)}</summary><pre class="lfp">
${L.join(`
`)}</pre></details></li>`),u++}else i.push(`<li class="lf lf-x">${ce(_)}, not included in this page</li>`),c=!1;continue}if(m.kind==="context"){for(let w=0;w<m.n;w++){if(!g(ye(t[m.a+w]))){p=!0,f.same+=m.n-w;break}i.push(x(m.a+w,m.b+w))}continue}let k=m.del,$=m.ins,R=0;for(let w=0;w<m.del;w++)R+=ye(t[m.a+w]);for(let w=0;w<m.ins;w++)R+=ye(n[m.b+w]);if(l+k+$>o.rows||d+R>o.chars){p=!0;let w=l,_=d,L=0,D=0,I=L<m.del,O=D<m.ins;for(;I||O;){if(O){let B=ye(n[m.b+D]);w+1<=o.rows&&_+B<=o.chars?(w++,_+=B,D++,O=D<m.ins):O=!1}if(I){let B=ye(t[m.a+L]);w+1<=o.rows&&_+B<=o.chars?(w++,_+=B,L++,I=L<m.del):I=!1}}f.del+=m.del-L,f.ins+=m.ins-D,k=L,$=D}let E=[];for(let w=0;w<k;w++)E.push(h("ld",m.a+w,void 0,t[m.a+w]));for(let w=0;w<$;w++)E.push(h("la",void 0,m.b+w,n[m.b+w]));E.length>0&&i.push(`<li class="lh"><ul>${E.join("")}</ul></li>`)}if(p){c=!1;let m=r?Je(f.same,"more line"):uc(f);i.push(`<li class="lf lf-x">${ce(`${m} of this value not included in this page`)}</li>`)}return{html:i.join(""),rows:l,chars:d,folds:u,complete:c}}function pc(e){return`lw${Math.min(7,Math.max(1,String(e).length))}`}function Rr(e){let t=e==="page"?`No line diff: this page reached its budget for long values (${C(la)} lines, ${C(da)} characters) before this one.`:`No line diff: this card reached its budget for long values (${C(aa)} lines, ${C(ia)} characters) before this one.`;return`<p class="lv-note">${ce(t)}</p>`}var fc=400;function jt(e,t,n,r,o){if(!$r(e))return Tt(e,t,void 0,n,{note:o});let s=p=>Y(p,{pretty:!0,expand:!0,maxLength:1/0}).length,a=[...e.kind==="add"?[]:[{name:"before",chars:s(e.before)}],...e.kind==="remove"||e.unknown?[]:[{name:"after",chars:s(e.after)}]],i=a.reduce((p,f)=>p+f.chars,0),l=r.some(p=>p.rows<=0)?0:Math.min(sa,...r.map(p=>p.chars)),d=i<=l?1/0:Math.max(fc,Math.floor(l/Math.max(1,a.length)));for(let p of r)p.chars-=a.reduce((f,g)=>f+Math.min(g.chars,d),0);let u=a.filter(p=>p.chars>d).map(p=>`the first ${C(d-1)} of ${C(p.chars)} characters of the value${a.length>1?` ${p.name}`:""}`),c=u.length===0?"":`<p class="lv-note">${ce(`Cut: ${u.join(" and ")} are shown.${a.length>1?" The two may differ in what is left out.":""}`)}</p>`;return Tt(e,t,d,n,{note:`${o??""}${c}`})}function hc(e){let t=e.map(r=>r.eol).filter(r=>r!=="none");if(t.length===2&&t[0]!==t[1])return`line endings ${t[0]} \u2192 ${t[1]}`;let n=t[0];if(n==="CRLF")return"CRLF line endings";if(n==="mixed")return"mixed line endings"}function Lt(e,t,n,r,o,s){let{before:a,after:i}=t,l=a!==void 0&&i!==void 0,d=i??a,u={rows:Math.min(tc,...n.map(O=>O.rows)),chars:Math.min(sa,...n.map(O=>O.chars))},c,p=0,f=0,g=!0;if(l){let O=(H,A)=>H.finalNewline===A.finalNewline||H.finalNewline||H.lines.length===0?H.lines:[...H.lines.slice(0,-1),`${H.lines[H.lines.length-1]}
`],B=Gs(O(a,i),O(i,a));g=B.aligned;let Z=0;for(let H of B.ops)Z+=H.n,H.op==="delete"&&(p+=H.n),H.op==="insert"&&(f+=H.n);let fe=Z<=ct?wr(B.ops,0,1/0):wr(B.ops,rc,ca);c=oa(fe,a.lines,i.lines,!1,u)}else{let O=d.lines.length,B=cc(d.lines,u);c=oa(dc(B),d.lines,d.lines,!0,u),B<O&&(c.html+=`<li class="lf lf-x">${ce(`${Je(O-B,"more line")} of this value not included in this page`)}</li>`,c.complete=!1)}let b="",h=!1;if(t.origin==="value")h=c.complete;else if(sc(d.text))if(t.format==="json"){let O=d.text.length,B=Math.min(...n.map(Z=>Z.chars))-c.chars;O<=nc&&O<=B&&(c.chars+=O,b=`<details class="lv-raw"><summary>${l?"After, as in the plan":"Value as in the plan"}</summary><pre class="lv-orig">${lc(d.text)}</pre></details>`)}else h=c.complete;for(let O of n)O.rows-=c.rows,O.chars-=c.chars;let x=[];t.format==="json"&&x.push("formatted, keys sorted"),x.push(l?`${C(a.lines.length)} \u2192 ${Je(i.lines.length,"line")}`:Je(d.lines.length,"line")),x.push(l&&Ot(a)!==Ot(i)&&(a.text!==i.text||t.origin==="value")?`${Ot(a)} \u2192 ${Ot(i)}`:Ot(d));let m=hc(l?[a,i]:[d]);m&&x.push(m);let k=[];t.sameJson&&k.push("Both values are the same JSON once formatted with sorted keys; this is how their text differs."),l&&a.finalNewline!==i.finalNewline&&k.push(`The ${a.finalNewline?"after":"before"} value has no line break at the end.`),g||k.push("Too many lines differ to pair them up: the changed part is shown removed, then added.");let $=s===void 0?z(` of ${e.path}`):"",R=s===void 0?"":` aria-describedby="${ce(s)}"`,E=[];if(c.folds>0&&E.push(`<button type="button" class="icon-btn js-lv-all" aria-pressed="false"${R}>Expand all${$}</button>`),(b!==""||h)&&!e.beforeSensitive&&!e.afterSensitive){let O=h&&d.finalNewline?' data-nl="1"':"";E.push(`<button type="button" class="icon-btn js-lv-copy"${O}${R}><span class="btl">${l?"Copy after":"Copy value"}</span>${$}</button>`)}let w=!l&&e.kind==="update"?i===void 0?"after":"before":"",_=w===""?"":ce(Y(w==="before"?e.before:e.after)),L=[`<span class="dl-g">${ce(r)}</span>`,'<div class="dl-body">',`<span class="dl-p">${o}</span>${dt(e)}`,w==="before"?`<span class="val val-before">${_}</span><span class="arrow">\u2192</span>`:"",`<span class="lv-fmt">${t.format==="json"?"JSON":"text"}</span>`,`<span class="lv-meta">${ce(x.join(" \xB7 "))}</span>`,l?`<span class="lv-n"><span class="c-delete">-${C(p)}</span><span class="c-create">+${C(f)}</span></span>`:"",w==="after"?`<span class="arrow">\u2192</span><span class="val val-after">${_}</span>`:"",e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",E.length>0?`<span class="lv-acts dv-js">${E.join("")}</span>`:"","</div>"].join(""),D=l?Math.max(a.lines.length,i.lines.length):d.lines.length,I=['<div class="lv">',k.map(O=>`<p class="lv-note">${ce(O)}</p>`).join(""),`<div class="ldv ${pc(D)}${l?"":" ldv1"}" role="group" aria-label="${ce(`${l?"Line diff":"Lines"}${s===void 0?` of ${e.path}`:""}`)}"${R}>`,`<ul class="ldi">${c.html}</ul></div>`,b,"</div>"].join("");return L+I}var pe=ae,gc=10;function hn(e){return e.kind==="row"?[e.index]:e.rows}var ga=e=>`${typeof e}:${e}`;function mc(e){let t=[],n=new Map;return e.forEach((r,o)=>{let s=r.segments[0];if(r.segments.length<2||s===void 0){t.push({kind:"row",index:o});return}let a=ga(s),i=n.get(a);i||(i={kind:"group",name:s,rows:[]},n.set(a,i),t.push(i)),i.rows.push(o)}),t.map(r=>r.kind==="group"&&r.rows.length===1?{kind:"row",index:r.rows[0]}:r)}function ha(e,t){return[...e.filter(n=>!t[n].unknown),...e.filter(n=>t[n].unknown)]}function gn(e,t,n){return n===0?e:`<span class="n-all">${e}</span><span class="n-fold">${t}</span>`}function mn(e,t,n,r){let o=e.attrs,s=ua(),a=new Map,i=(A,T)=>{if(a.has(A))return a.get(A);let j=o[A],N=fn(j),P;if(N){let y=v=>v!==void 0&&(v.rows<=0||v.chars<=0);y(r)?P={note:Rr("page")}:y(s)?P={note:Rr("card")}:P={html:Lt(j,N,r?[s,r]:[s],ve(j),T)}}return a.set(A,P),P},l=(A,T)=>{if(T===0)return pe(A.path);let j=Q(A.segments.slice(0,T));return j===""||A.path.length<=j.length||!A.path.startsWith(j)?pe(A.path):`<span class="dl-pp">${pe(j)}</span>${pe(A.path.slice(j.length))}`},d=(A,T,j,N)=>{let P=o[A],y=l(P,T),v=i(A,y);return v!==void 0&&N?`<lv ${A}>`:v!==void 0&&"html"in v?`<div class="dl ${De(P)} dl-lv${j?" dl-rep":""}">${v.html}</div>`:jt(P,j,y,r?[s,r]:[s],v?.note)},u=A=>A.some(T=>o[T].forcesReplacement),c=(A,T)=>A.length>0&&A.every(T),p=mc(o),f=p.filter(A=>u(hn(A))),g=p.filter(A=>!u(hn(A))),b=A=>hn(A).every(T=>o[T].unknown),h=[...g.filter(A=>!b(A)),...g.filter(b)],x=e.action==="update"||e.action==="replace",m=(A,T)=>{let j=A.length,N=A.filter(T).length;return x?gn(`${j} changed`,`${j-N} changed, ${N} folded`,N):gn(`${j} attribute${j===1?"":"s"}`,`${j-N} shown, ${N} folded`,N)},k=(A,T,j,N,P)=>{let y=ha(A.rows,o),v=[],W=new Map,oe=[];for(let G of y){let de=o[G].segments;if(de.length<3){oe.push({row:G});continue}let he=ga(de[1]),He=W.get(he);if(!He){let bl=Q(de.slice(0,1));He={label:Q(de.slice(0,2)).slice(bl.length),rows:[]},W.set(he,He),oe.push({sub:he})}He.rows.push(G)}for(let G of oe){if("row"in G){v.push(d(G.row,1,T(G.row),P));continue}let de=W.get(G.sub),he=ha(de.rows,o);if(he.length===1){v.push(d(he[0],1,T(he[0]),P));continue}v.push(`<div class="nb-sub${c(he,T)?" dl-rep":""}"><div class="nb-sh">${pe(de.label)}</div>${he.map(He=>d(He,2,T(He),P)).join("")}</div>`)}let le=N||j||A.rows.length<=gc,te=Q([A.name]);return[`<details class="nb${c(A.rows,T)?" dl-rep":""}${le?"":" nb-c"}"${le?" open":""}>`,`<summary><span class="nb-name">${pe(te)}</span>`,`<span class="nb-n">${m(A.rows,T)}</span>`,u(A.rows)?'<span class="flag flag-forces">forces replacement</span>':"","</summary>",`<div class="nb-body">${v.join("")}</div>`,"</details>"].join("")},$=(A,T,j)=>{let N=A.length,P=A.filter(T).length,y=j?A.filter(W=>o[W].forcesReplacement).length:N;if(y===N)return gn(`${N}`,`${N-P} shown, ${P} folded`,P);let v=`${y} forcing \xB7 `;return gn(`${v}${N} row${N===1?"":"s"}`,`${v}${N-P} shown, ${P} folded`,P)},R=(A,T,j,N,P,y)=>{if(T.length===0)return"";let v=T.flatMap(hn),W=T.map(le=>le.kind==="row"?d(le.index,0,j(le.index),y):k(le,j,T.length===1,N,y)).join(""),oe=P?`<div class="cs-h">${pe(A)} <span class="badge">${$(v,j,N)}</span></div>`:"";return`<div class="cs${N?" cs-forces":""}${c(v,j)?" dl-rep":""}">${oe}${W}</div>`},E=f.length>0?"Other changes":x?"Changed attributes":"Attributes",w=f.length>0&&h.length>0,_=(A,T)=>R("Forces replacement",f,A,!0,w,T)+R(E,h,A,!1,w,T),L=_(A=>t[A]===!0,!1),D=[...a.values()].some(A=>A!==void 0),I=e.actionReason,O=hr(I),B=I?O?`${pe(O)} <code class="rcode">${pe(I)}</code>`:`<code class="rcode">${pe(I)}</code>`:"",Z="";e.action==="replace"?Z=`<div class="rsum">${[B?`<div class="rsum-i"><span class="rsum-k">Why replaced</span><span class="rsum-v">${B}</span></div>`:"",`<div class="rsum-i"><span class="rsum-k">Order</span><span class="rsum-v">${e.createBeforeDestroy?"create before destroy":"destroy then create"}</span></div>`].join("")}</div>`:B&&(Z=`<p class="reason">${B}</p>`);let fe="";if(e.unchangedCount>0){let A=e.unchangedPaths;if(x&&A&&A.length>0){let T=e.unchangedCount-A.length,j=A.map(N=>Q([N])).join(", ");fe=`<details class="un"><summary>Unchanged attributes <span class="badge">${e.unchangedCount}</span></summary><div class="un-list">${pe(j)}${T>0?pe(` and ${T} more`):""}</div></details>`}else fe=`<div class="hidden-note"># (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)</div>`}let H=[];return e.attrsTruncated&&H.push('<div class="hidden-note"># attribute list truncated \u2014 see the full plan output</div>'),e.attrs.length===0&&e.unchangedCount===0&&H.push('<div class="hidden-note"># no attribute level diff available</div>'),{html:Z+L+n+fe+H.join(""),get fingerprint(){if(o.some(j=>j.unmasked===!0))throw new Error("A review mark cannot be taken on a card that shows sensitive values.");let A=t.some(j=>j)||D?_(()=>!1,!0):L,T=Ts(o.flatMap((j,N)=>fa(j)?[[N,j.kind,j.before,j.after]]:[]));return[Z,A,fe,...H,T]}}}var V=ae,bn=1e7,ma=5e4,ba=3e6,bc=4e3,Tr=10,vc=200,wc=["touched","not-touched","deleted","other"],Or={touched:"touched",untouched:"not-touched",unplanned:"not-touched","deleted-create":"deleted","deleted-unplanned":"deleted","planned-other":"other",incomplete:"other",cut:"other",other:"other"},yc={touched:"Planned change touches this","not-touched":"No planned change to the drifted attributes",deleted:"Deleted outside terraform",other:"Other outcomes"},xc={touched:"\u25CF",untouched:"\u25CB",unplanned:"\u25CB","deleted-create":"+","deleted-unplanned":"\u2212","planned-other":"\u25C6",incomplete:"?",cut:"?",other:"\xB7"};function kc(e){return e.driftCut&&e.plannedCut?"both":e.driftCut?"drift":e.plannedCut?"planned":"paths"}var $c={drift:"Drifted attributes not all in this report",planned:"Planned change not fully in this report (attributes cut)",both:"Drifted and planned attributes not all in this report",paths:"Overlap not known"};function wa(e,t,n,r="planned"){switch(e){case"touched":return"Planned change touches this";case"untouched":return"Planned change does not touch these attributes";case"unplanned":return"No change planned for this resource";case"deleted-create":return"Deleted outside terraform; create planned";case"deleted-unplanned":return"Deleted outside terraform; no change planned";case"planned-other":return t?`Planned change: ${Pe[t]}`:"Other planned change";case"incomplete":return $c[r];case"cut":return`Planned change not in this report (list cut at ${C(n)})`;case"other":return"Drift detected"}}var Sc={drift:"An update or replace is planned and no drifted path this report lists overlaps a path it changes, but the list of drifted attributes was cut, so the rest cannot be ruled out.",planned:"An update or replace is planned and no drifted path overlaps a path this report lists for it, but the planned change's attribute list was cut, so the rest cannot be ruled out.",both:"An update or replace is planned and no drifted path this report lists overlaps a path it lists for that change, but both attribute lists were cut, so the rest cannot be ruled out.",paths:"An update or replace is planned and no drifted path compared overlaps a path it changes, but an attribute row's path text does not match its path segments, so that row is not compared and an overlap cannot be ruled out."};function Ac(e,t,n){switch(e){case"touched":return"The plan has an update or replace for this address in its resource changes, and at least one drifted attribute path equals, contains or lies inside a path that change changes. Where a planned path equals or lies inside the drifted one, the row says the planned change also changes that attribute; where only a planned path above it holds it, the row names that path, and this report does not say which part of it changes. The planned value may be a third one; a row says where it is the value from before the drift.";case"untouched":return"The plan has an update or replace for this address, and no drifted attribute path overlaps a path it changes.";case"unplanned":return"The address is not in the plan's resource changes, or is a no-op there.";case"deleted-create":return"Refresh found the resource deleted, and the plan creates the same address.";case"deleted-unplanned":return"Refresh found the resource deleted, and the plan has no change for the address.";case"planned-other":return"The plan has a change of another kind for this address; the label names it.";case"incomplete":return Sc[n]+(n==="paths"?"":" The row's sentence names every reason that holds.");case"cut":return`The resource list in this report was cut at ${C(t)} and this address is not in what is left.`;case"other":return`Terraform reports drift here, and this report does not relate it to a planned change: drift other than a change or a deletion, a data source, drift of a deposed object, a planned change at this address that is for a deposed object, an address two planned changes claim, an address of ${C(4096)} characters or more (one that long may be cut in a model, so it is never matched), a drifted change with no attribute rows, or a model written before outcomes were kept.`}}function Cc(e){let t=e==="update"?"changed":e==="delete"?"deleted":Pe[e];return`<span class="tag tag-${e}">${V(re[e])} ${V(t)}</span>`}var ya=e=>`<code>${V(ee(e,vc))}</code>`;function xa(e){return e.length<=1?e.join(""):`${e.slice(0,-1).join(", ")} and ${e[e.length-1]}`}function Er(e){let t=e.slice(0,Tr).map(r=>ya(r.path)),n=e.length-t.length;return n>0&&t.push(V(`${U(n,"more attribute")}`)),xa(t)}function Rc(e,t){let n=t.slice(0,Tr).map(o=>` The planned ${e} changes ${ya(o.path)}, which holds ${o.attrs.length===1?"the drifted":"drifted"} ${Er(o.attrs)}.`),r=t.length-Tr;return r>0&&n.push(V(` It changes ${U(r,"more attribute")} that ${r===1?"holds":"hold"} drifted ones.`)),n.join("")}function Tc(e,t){let n=[];e.driftCut&&n.push("the list of drifted attributes was cut"),e.plannedCut&&n.push(`the planned ${t}'s attribute list was cut`);let r=(o,s)=>o===1?`1 ${s} row is not compared, as its path text does not match its segments`:`${C(o)} ${s} rows are not compared, as their path text does not match their segments`;return e.driftUnread>0&&n.push(r(e.driftUnread,"drifted")),e.plannedUnread>0&&n.push(r(e.plannedUnread,"planned")),xa(n)}function Oc(e,t,n,r,o,s){let a=n?.action==="replace"?"replacement":"update";switch(t){case"touched":{if(!r||r.changed.length===0&&r.held.length===0)return`The planned ${a} also changes drifted attributes.`;let i=[];r.changed.length>0&&i.push(`The planned ${a} also changes ${Er(r.changed)}.`),i.push(Rc(a,r.held));let l=r.restored;return l.length>0&&l.length===r.changed.length&&r.held.length===0?i.push(l.length===1?" Its planned value is the value from before the drift.":" Each one's planned value is its value from before the drift."):l.length>0&&i.push(` The planned value of ${Er(l)} is the value from before the drift.`),i.join("").trimStart()}case"untouched":return`The planned ${a} changes none of the drifted attributes.`;case"unplanned":return"The plan has no change for this resource: it is not in the plan's resource changes, or is a no-op there.";case"deleted-create":return"Deleted outside terraform. The plan creates this address.";case"deleted-unplanned":return"Deleted outside terraform. The plan has no change for this address.";case"planned-other":return n?V(`The plan's change for this resource: ${Pe[n.action]}.`):"The plan has another kind of change for this resource.";case"incomplete":{let i=o?Tc(o,a):"";return i===""?`No drifted path compared here overlaps a path the planned ${a} changes, but this report cannot rule an overlap out.`:V(`No drifted path compared here overlaps a path the planned ${a} changes, but ${i}, so this report cannot rule an overlap out.`)}case"cut":return V(`The resource list in this report was cut at ${C(s)} and this resource is not in what is left: any planned change for it is not in this report.`);case"other":return e.outcome===void 0?"The model this report was built from does not say what the plan does about this drift.":"This report does not relate this drift to a planned change."}}function _r(e){let t=e.outcome;return t!==void 0&&qn.includes(t)?t:"other"}function ka(e=1){let t=Math.max(1,e),n=r=>Math.floor(r/t);return{long:{rows:ma,chars:ba},chars:bn,waiting:t,share:{long:{rows:n(ma),chars:n(ba)},chars:n(bn)}}}function va(e,t,n){let r=n*t;e.long.rows-=r*e.share.long.rows,e.long.chars-=r*e.share.long.chars,e.chars-=r*e.share.chars}var Ec=`this page reached its budget for drift (${C(bn)} characters)`,jr=`what is left of this page's budget for drift (${C(bn)} characters)`,Lr=`<p class="lv-note">${V(`No detail drawn: it does not fit in ${jr}.`)}</p>`,_c=64;function jc(e,t,n){return`#${encodeURIComponent(e)}/${t}/${encodeURIComponent(n)}`}function Lc(e,t,n){let r=tr(e.resources),o=new Map;for(let c of n)o.set(c.res,c.anchor);let s=new Map,a=e.resources.length,i=c=>nr(r,c.address)??void 0,l=(c,p,f)=>p==="incomplete"&&f?es(c,f,s):void 0,d=new Map;for(let c of t){let p=_r(c.res),f=l(c.res,p,i(c.res));p==="incomplete"&&d.set(c,f?kc(f):"planned")}return{ws:e,placed:t,rowOf:c=>{let p=c.res,f=_r(p),g=i(p),b=f==="touched"&&g?Qo(p,g,s):void 0,h=l(p,f,g),x=b!==void 0&&!p.attrsTruncated&&p.attrs.length>0&&b.restored.length===p.attrs.length?`<span class="flag dr-back">${p.attrs.length===1?"back to the value before the drift":"back to the values before the drift"}</span>`:"",m=wa(f,g?.action,a,d.get(c)),k=[`<details class="res res-${V(p.action)} dr-row" id="${V(c.anchor)}" data-dr="${Or[f]}">`,"<summary>",'<span class="chev">\u25B6</span>',Cc(p.action),ln(p),dn(p,!1),x,`<span class="kind">${V(p.provider)}${p.provider&&p.type?" \xB7 ":""}${V(p.type)}</span>`,`<span class="dr-badge dr-${f}"><span class="dr-g" aria-hidden="true">${V(xc[f])}</span>${V(m)}</span>`,"</summary>"].join(""),$=g?o.get(g):void 0,R=$?` <a class="dr-link js-jump" href="${V(jc(e.slug,"changes",$))}">See planned change in Changes${z(` for ${p.address}`)}</a>`:"",E=`<p class="dr-fact">${Oc(p,f,g,b,h,a)}${R}</p>`;return{placed:c,outcome:f,head:k,fact:E}},kinds:d,rows:[],bodies:[],tried:[]}}function $a(e,t){for(;e.rows.length<e.placed.length;){let n=e.rowOf(e.placed[e.rows.length]),r=n.head.length+n.fact.length+_c+Lr.length;if(r>t.chars)break;t.chars-=r,e.rows.push(n),e.bodies.push(void 0),e.tried.push(0)}e.rows.forEach((n,r)=>{if(e.bodies[r]!==void 0)return;let o=t.chars+Lr.length;if(o<bc||o<e.tried[r])return;let s=n.placed.res,a=mn(s,s.attrs.map(()=>!1),"",t.long);a.html.length<=o?(e.bodies[r]=a.html,t.chars=o-a.html.length):e.tried[r]=a.html.length})}function Mc(e,t){t.waiting=Math.max(0,t.waiting-1);let n=t.waiting;va(t,n,1),$a(e,t),va(t,n,-1)}function Nc(e){let{ws:t,placed:n,rows:r}=e,o=t.resources.length,s=e.bodies.filter(f=>f===void 0).length,a=n.length-r.length,i=new Map;for(let f of r)i.set(Or[f.outcome],(i.get(Or[f.outcome])??0)+1);let l=(f,g,b,h)=>`<button type="button" class="pill" data-dr-f="${f}" aria-pressed="${h}">${V(g)}<span class="n">${b}</span></button>`,d=wc.filter(f=>f!=="other"||(i.get("other")??0)>0),u=r.length>0?'<div class="dr-tools dv-js"><div class="pills dr-bar" role="group" aria-label="Filter drift by outcome">'+l("all","All",r.length,!0)+d.map(f=>l(f,yc[f],i.get(f)??0,!1)).join("")+'</div><button type="button" class="icon-btn dr-all" aria-expanded="false">Expand all</button></div>':"",c=[];for(let f of qn){let g=n.filter(h=>_r(h.res)===f);if(g.length===0)continue;let b=f==="incomplete"?Ic.filter(h=>g.some(x=>e.kinds.get(x)===h)):["planned"];for(let h of b)c.push(`<li><b>${V(wa(f,void 0,o,h))}</b><span>${V(Ac(f,o,h))}</span></li>`)}let p=n.length;return['<section class="block">',`<h2>Drift detected outside terraform (${p})</h2>`,`<p class="panel-note">${V(`${U(p,"resource")} changed outside terraform, as terraform's refresh found ${p===1?"it":"them"}. Each row says what this plan's own changes do at the same address, as the plan states it. The plan does not say why a change is or is not planned, and neither does this tab.`)}</p>`,`<details class="dr-defs"><summary>How each outcome is decided</summary><ul class="dr-defs-l">${c.join("")}</ul></details>`,u,a>0?`<div class="banner">${V(`${U(a,"more drifted resource")} not drawn: ${Ec}.`)}</div>`:"",s>0?`<div class="banner">${V(s===1?`No detail drawn for 1 drifted resource: it does not fit in ${jr}. Its row still says what the plan does about it.`:`No detail drawn for ${U(s,"drifted resource")}: they do not fit in ${jr}. Their rows still say what the plan does about them.`)}</div>`:"",`<div class="dr-list">${r.map((f,g)=>`${f.head}<div class="res-body cb">${f.fact}${e.bodies[g]??Lr}</div></details>`).join("")}</div>`,'<p class="dr-none" hidden>No drifted resource listed here has this outcome.</p>','<div class="sr dr-live" role="status"></div>',"</section>"].join("")}var Ic=["drift","planned","both","paths"];function Sa(e,t){let n=e.map(r=>Lc(r.ws,r.placed,r.changes));for(let r of n)Mc(r,t);for(let r of n)$a(r,t);return n.map(Nc)}var J=ae,Mr=4e6,Aa=5,Pc=8,Dc=["changed","major","unversioned"],Uc={changed:"Changed vs base",major:"Major",unversioned:"No version"},Bc={same:"same","version-changed":"version changed","ref-changed":"ref changed","source-changed":"source changed",added:"added",removed:"removed"},Nr={major:"major",minor:"minor",patch:"patch","major-down":"major down","minor-down":"minor down","patch-down":"patch down"},Nt=e=>e.bump==="major"||e.bump==="major-down";function Ra(e){let t=[];return e.status!==void 0&&e.status!=="same"&&t.push("changed"),Nt(e)&&t.push("major"),e.installed&&e.installed.version===void 0&&t.push("unversioned"),t}function Ta(e=1){let t=Math.max(1,e);return{chars:Mr,waiting:t,share:Math.floor(Mr/t)}}function Ca(e,t,n){e.chars-=n*t*e.share}var Fc=`this page reached its budget for module rows (${C(Mr)} characters)`;function Oa(e,t,n){return`#${encodeURIComponent(e)}/${t}/${encodeURIComponent(n)}`}var vn=e=>`<span class="mr-none" aria-hidden="true">\u2014</span>${z(e)}`;function zc(e){let t=ht.filter(n=>e[n]>0).map(n=>`<span class="c-${n}">${J(re[n])}${C(e[n])}${z(` ${Ie[n]}`)}</span>`);return t.length===0?'<span class="mr-none">0</span>':`<span class="mr-tally">${t.join(" ")}</span>`}function Mt(e){if(!e.status)return"";let t=e.bump??e.status,n=e.bump?Nr[e.bump]:Bc[e.status];return`<span class="mb mb-${t}">${J(n)}</span>`}var _e=(e,t="")=>`<code${t?` class="${t}"`:""}>${J(e)}</code>`;function Hc(e,t){let n=new mt(e,o=>({key:o,own:void 0,first:void 0}));for(let o of t){if(o.module.length>=4096)continue;let s=Yn(o.module);if(!s||s.length===0)continue;let a=s.join(".");n.walk(s,i=>{i.first??=o.id,i.key===a&&o.module===Ve(a)&&(i.own??=o.id)})}let r=new Map;for(let[o,s]of n.values){let a=s.own??s.first;a!==void 0&&r.set(o,a)}return r}function Wc(e){let t=[],n=[];return e.forEach((r,o)=>{let s=r.key.split("."),a=i=>i.names.length<s.length&&i.names.every((l,d)=>s[d]===l);for(;n.length>0&&!a(n[n.length-1]);)n.pop();t.push(n.length>0?n[n.length-1].index:void 0),n.push({names:s,index:o})}),t}function qc(e,t){let n=e.rows[t],r=e.parents[t],o=Ve(n.key),s=r===void 0?"":`${Ve(e.rows[r].key)}.`,a=o.slice(s.length),i=`<span class="mr-anc">${J(s)}</span><span class="mr-own">${J(a)}</span>`,l=e.targets.get(n.key),d=l?`<a class="mr-addr js-jump" href="${J(Oa(e.ws.slug,"changes",l))}">${i}${z(" (open in Changes)")}</a>`:`<span class="mr-addr">${i}</span>`,u=e.ws.modules,c=[];return!n.installed&&!n.call?c.push("only in the base modules.json"):n.installed?!n.call&&u.configuration&&c.push(u.configCut?"not in the part of the plan's configuration read":"not in the plan's configuration"):c.push("not in modules.json"),n.call?.long&&c.push(`its configuration source or constraint is over ${C(4096)} characters, not shown`),`<th scope="row" class="mr-mod">${e.depths[t]>0?'<span class="mr-tree" aria-hidden="true">\u2514</span>':""}${d}`+c.map(p=>`<span class="mr-note">${J(p)}</span>`).join("")+"</th>"}function Vc(e){let t=Xn(e);if(!t)return`<td class="mr-src">${vn("no source")}</td>`;let n=[];return e.form&&n.push(`<span class="mr-form">${z("form: ")}${J(e.form)}</span>`),e.ref!==void 0&&n.push(`<span class="mr-ref">ref ${_e(e.ref)}</span>`),t.from!=="configuration"&&n.push(`<span class="mr-from">${t.from==="base"?"from the base modules.json":"from modules.json"}</span>`),`<td class="mr-src">${_e(t.text,"mr-code")}${n.length>0?`<span class="mr-meta">${n.join("")}</span>`:""}</td>`}function Kc(e){let t=e.base,n=t?.version!==void 0?_e(t.version):'<span class="mr-none">no version</span>',r=[];switch(e.status){case void 0:r.push(t?`${n}<span class="mr-note">not compared: not in modules.json</span>`:vn("not compared"));break;case"added":r.push(`${Mt(e)}<span class="mr-note">not in base</span>`);break;case"ref-changed":r.push(e.baseRef!==void 0?`<span class="mr-ref">ref ${_e(e.baseRef)}</span>`:"",Mt(e));break;case"source-changed":r.push(`<span class="mr-bsrc">base source ${_e(t.source)}</span>`,n,Mt(e));break;default:r.push(n,Mt(e))}return`<td class="mr-base">${r.filter(o=>o!=="").join(" ")}</td>`}function Jc(e,t){let n=e.rows[t],r=e.ws.modules.base,o=Ra(n),s=Math.min(e.depths[t],Pc),a=e.parents[t],i=n.installed?n.installed.version!==void 0?_e(n.installed.version,"mr-ver"):'<span class="mr-none">no version in modules.json</span>':vn("not in modules.json");return[`<tr class="mr${s>0?` mr-d${s}`:""}"${o.length>0?` data-mf="${o.join(" ")}"`:""}${a!==void 0?` data-mp="${a}"`:""}>`,qc(e,t),Vc(n),`<td class="mr-con">${n.call?.constraint!==void 0?_e(n.call.constraint):vn("none")}</td>`,`<td class="mr-v">${i}</td>`,r?Kc(n):"",`<td class="mr-res">${zc(n.changing)}</td>`,"</tr>"].join("")}function Ea(e){let t=e.resourcesTruncated;return t?` (of the ${C(t.shown)} resources this report lists; the plan changes ${C(t.total)})`:""}function wn(e){return e.total-(e.baseOnly??0)}var Gc=e=>e.installed!==void 0||e.call!==void 0;function Yc(e){let t=e.modules,n=wn(t),r=t.rows.filter(Gc),o=new Map,s=0;for(let d of r)d.form?o.set(d.form,(o.get(d.form)??0)+1):s+=1;let a=["registry","git","local","other"].filter(d=>o.has(d)).map(d=>`${C(o.get(d))} ${d}`);s>0&&a.push(`${C(s)} without a source`);let i=`<b>${C(n)}</b> ${n===1?"module":"modules"}${n>r.length?`; of the ${C(r.length)} listed`:""}`,l=a.length>0?`${i}: ${a.join(" \xB7 ")}`:i;if(t.baseOnly&&(l+=`, and ${C(t.baseOnly)} only in base`),t.base){let d=t.rows.filter(c=>c.status!==void 0&&c.status!=="same").length,u=t.rows.filter(Nt).length;l+=` \xB7 <b>${C(d)}</b> changed vs base, ${U(u,"major version change")}`}return`<p class="mt-sum">${l}</p>`}function Xc(e){let t=e.rows.filter(Nt);if(t.length===0)return"";let n=t.slice(0,Aa).map(o=>{let s=Vo(o.changing),a=e.targets.get(o.key),i=Ve(o.key),l=qo(o.installed);return["<li>",`<code class="mt-addr">${J(i)}</code>`,`<span class="mt-ver">${_e(o.base.version)}<span aria-hidden="true"> \u2192 </span>${z(" to ")}${_e(o.installed.version)}</span>`,Mt(o),`<span class="mt-n">${J(`${U(s,"resource")} changing${Ea(e.ws)}`)}</span>`,a?`<a class="icon-btn js-jump" href="${J(Oa(e.ws.slug,"changes",a))}">Open in Changes${z(` for ${i}`)}</a>`:"",l?`<a class="icon-btn" href="${J(l)}" rel="noopener noreferrer">Registry page${z(` for ${i} ${o.installed.version}`)}</a>`:"","</li>"].join("")}),r=t.length-Aa;return['<div class="banner danger mt-major">',`<strong>${t.length===1?"Major version change":`${C(t.length)} major version changes`}</strong>`,`<ul class="mt-major-l">${n.join("")}</ul>`,r>0?`<p class="mt-more">${J(`${C(r)} more in the table, marked major.`)}</p>`:"","</div>"].join("")}function Zc(e,t){let n=e.modules,r=[];if(n.configuration||r.push("The plan has no configuration block, so no module call is read from it: sources come from modules.json, and no constraint is shown."),n.configCut&&r.push(`The plan's configuration was read to ${Jn} levels of nested module calls and ${C(Gn)} calls; a module past that is marked as not in the part read.`),n.oddCalls&&r.push(`${C(n.oddCalls)} ${n.oddCalls===1?"entry":"entries"} of the configuration's module_calls not listed: a name terraform does not allow, or not an object.`),n.testEntries){let o=n.testEntries;r.push(`${C(o)} \`modules.json\` ${o===1?"entry with a":"entries with"} \`test.\u2026\` ${o===1?"key":"keys"} left out (written for \`terraform test\` runs).`)}if(n.oddEntries){let o=n.oddEntries;r.push(`${C(o)} \`modules.json\` ${o===1?"entry":"entries"} left out: ${o===1?"its key is":"their keys are"} not module call names joined by dots.`)}return n.total>n.rows.length&&r.push(`Showing ${C(n.rows.length)} of ${C(n.total)} rows, in module path order; the rest are only counted.`),t<n.rows.length&&r.push(`${U(n.rows.length-t,"more module row")} not drawn: ${Fc}.`),r.map(o=>`<div class="banner">${_a(o)}</div>`).join("")}function _a(e){return e.split("`").map((t,n)=>n%2===1?`<code>${J(t)}</code>`:J(t)).join("")}function Qc(e){let t=e.modules,n=[["Module","a key of `modules.json`, which `terraform init` writes in `.terraform/modules/`, as a module address. A module call of the plan's configuration (`configuration.root_module.module_calls`, and the calls nested in each module) that `modules.json` has no key for is listed too"+(t.base?", and so is a key only the base `modules.json` has, as removed. The count of modules leaves out those only in base; the All filter lists them. ":". ")+(t.configuration?"An entry whose key starts with `test.` is left out, unless the plan's configuration has a module call at that path (a module call may be named `test`): `terraform init` writes those for `terraform test` runs.":"Without the plan's configuration, entries whose key starts with `test.` are left out: `terraform init` writes those for `terraform test` runs, and a module call named `test` cannot be told from them.")+" An entry whose key is not module call names joined by dots is left out too. A note above the table counts both, when there are any"+(t.base?"; in the base `modules.json`, such entries are left out the same way, without a count.":".")],["Source","as written in the plan's configuration; for a module not in it, `modules.json`'s `Source`, which terraform may have written in another form."],["Form","by the source's syntax alone: local starts with `./` or `../`; git starts with `git::`, `git@`, `github.com/` or `bitbucket.org/`; registry is `<namespace>/<name>/<provider>`, optionally after a hostname and before `//<subdirectory>`; anything else is other."],["ref","the value of the one `ref=` argument in a git source's query string, as written. A git reference, never read as a version."],["Constraint","the call's `version_constraint` in the plan's configuration, as written."],["Version","`modules.json`'s `Version` for the key, as written, or no version in modules.json when its entry has none. No version lists those modules; a git source's `ref` is not a `Version`."]];return t.base&&n.push(["On base","the same key in the base `modules.json` given at generation time. Its `Source` and `Version` are compared with this `modules.json`'s, as text: same; version changed; source changed; ref changed, when the sources differ only in their `ref=` value; added, when the base has no such key; removed, when only the base has it and the plan's configuration has no such call."],["major, minor, patch","the first of MAJOR.MINOR.PATCH that differs, when both versions are strict semver (an optional v, then MAJOR.MINOR.PATCH, with an optional -pre-release and +build); down when the new number is lower. Any other version change has no class; a ref is never classed."]),n.push(["Resources changing",`resources in this report's Changes tab whose module address is this module's, one of its instances (\`module.a[0]\`, \`module.a["k"]\`), or a module nested in either, counted by action${Ea(e)}.`],["Open in Changes","opens the module's group in the Changes tab; for a module whose resources are all in instances or nested modules, the first of their groups."],["Registry page","the module's page on `registry.terraform.io`, built from `modules.json`'s `Source` and `Version` alone, only when that `Source` is exactly `registry.terraform.io/<namespace>/<name>/<provider>` (no other host, no subdirectory) and that `Version` strict semver: `https://registry.terraform.io/modules/<namespace>/<name>/<provider>/<version>`, without a leading v."]),`<ul class="mt-foot">${n.map(([r,o])=>`<li><b>${J(r)}:</b> ${_a(o)}</li>`).join("")}</ul>`}function eu(e,t){let n=e.modules.rows,r=Wc(n),o=[];r.forEach(a=>o.push(a===void 0?0:o[a]+1));let s=Hc(n.map(a=>a.key),t);return{facts:{ws:e,rows:n,parents:r,depths:o,targets:s},drawn:[]}}function ja(e,t){for(;e.drawn.length<e.facts.rows.length;){let n=Jc(e.facts,e.drawn.length);if(n.length>t.chars)break;t.chars-=n.length,e.drawn.push(n)}}function tu(e,t){t.waiting=Math.max(0,t.waiting-1);let n=t.waiting;Ca(t,n,1),ja(e,t),Ca(t,n,-1)}function nu(e){let{ws:t}=e.facts,n=t.modules,r=e.facts.rows.slice(0,e.drawn.length),o=new Map;for(let d of r)for(let u of Ra(d))o.set(u,(o.get(u)??0)+1);let s=(d,u,c,p)=>`<button type="button" class="pill" data-mf-f="${d}" aria-pressed="${p}">${J(u)}<span class="n">${C(c)}</span></button>`,a=Dc.filter(d=>d==="unversioned"?(o.get(d)??0)>0:n.base),i=`Modules of ${t.label}`,l=r.length>0?'<div class="mt-tools dv-js"><div class="pills mt-bar" role="group" aria-label="Filter modules">'+s("all","All",r.length,!0)+a.map(d=>s(d,Uc[d],o.get(d)??0,!1)).join("")+'</div><span class="seg" role="group" aria-label="Module layout"><button type="button" data-mv="tree" aria-pressed="true">Tree</button><button type="button" data-mv="flat" aria-pressed="false">Flat</button></span></div>':"";return['<section class="block">',`<h2>Modules (${C(wn(n))})</h2>`,Yc(t),Xc(e.facts),Zc(t,e.drawn.length),l,`<div class="mt-scroll" role="region" tabindex="0" aria-label="${J(i)}">`,'<table class="mt-table">',`<caption class="sr">${J(i)}</caption>`,"<thead><tr>",'<th scope="col">Module</th><th scope="col">Source</th><th scope="col">Constraint</th><th scope="col">Version</th>',n.base?'<th scope="col">On base</th>':"",'<th scope="col">Resources changing</th>',"</tr></thead>",`<tbody>${e.drawn.join("")}</tbody></table></div>`,'<p class="mt-none" hidden>No module listed here matches this filter.</p>','<div class="sr mt-live" role="status"></div>',Qc(t),"</section>"].join("")}function La(e,t){let n=e.map(r=>eu(r.ws,r.groups));for(let r of n)tu(r,t);for(let r of n)ja(r,t);return n.map(nu)}var M=ae,Ma=100,Vr=500,Br=2e4,Na=12,ru=60,ou=40,Fr=200,su=2e4,au=2e5,Wa=300,qa=3e4,zr=5e4,Hr=3e6,Wr=6e6,iu=4e3,lu=64,xn=`nested deeper than ${64} levels`,Ia={delete:0,replace:1,forget:2,update:3,create:4,read:5,"no-op":6};function Va(e,t){let n=new Map,r=s=>{let a=n.get(s)??1,i=a===1?s:`${s}-${a}`;for(;t.has(i);)i=`${s}-${++a}`;return t.add(i),n.set(s,a+1),i},o=s=>{let a=s.replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,lu);return`${e.slug}--output${a?`-${a}`:""}`};return[...e.outputs.map(s=>{let a=r(o(s.name)),i=s.sensitive&&s.unmasked!==!0;return{name:s.name,action:s.action,sensitive:s.sensitive,masked:i,change:s,id:a,heading:r(`${a}-h`)}}),...(e.unchangedOutputs?.outputs??[]).map(s=>({name:s.name,action:"no-op",sensitive:s.sensitive,masked:s.sensitive&&s.unmasked!==!0,unchanged:s,id:r(o(s.name))}))]}function Kr(e){return{beforeSensitive:e.sensitive,afterSensitive:e.sensitive,...e.unmasked===!0?{unmasked:!0}:{}}}function It(e){return e.action==="create"?{before:void 0,after:e.after??null}:e.action==="delete"?{before:e.before??null,after:void 0}:{before:e.before??null,after:e.after??null}}function du(e){return e.tooDeep===!0||ot(e.before)||ot(e.after)}function Ir(e,t){return typeof t=="number"?Array.isArray(e)&&t<e.length?e[t]:void 0:F(e)&&Object.hasOwn(e,t)?e[t]:void 0}function yn(e,t){return typeof t=="number"?Array.isArray(e)&&t<e.length:F(e)&&Object.hasOwn(e,t)}var qr=(e,t)=>e<t?-1:e>t?1:0;function cu(e){let{before:t,after:n}=It(e),r=[t,n].filter(c=>c!==void 0).map(c=>be(c));if(r.some(c=>c!==r[0])||r[0]!=="object"&&r[0]!=="array")return;let o=r[0],s=e.afterUnknown,a,i=0,l=[0,0];if(o==="array"){l[0]=Array.isArray(t)?t.length:0,l[1]=Array.isArray(n)?n.length:0,i=Math.min(l[0],l[1]);let c=Math.max(l[0],l[1]);a=Array.from({length:c},(p,f)=>f)}else{let c=new Set;for(let p of[t,n])if(F(p))for(let f of Object.keys(p))c.add(f);if(F(s))for(let p of Object.keys(s))c.add(p);a=[...c].sort(qr)}let d={changed:0,added:0,removed:0,unknown:0,partly:0,same:0},u=a.map(c=>{let p=Ir(t,c),f=Ir(n,c),g=Ir(s,c),b;return g===!0?b="unknown":!yn(t,c)&&yn(n,c)?b=ie(g)?"partly":"added":yn(t,c)&&!yn(n,c)?b="removed":ie(g)?b="partly":b=Ae(p,f)?"same":"changed",d[b]++,{key:c,status:b,before:p,after:f,shadow:g}});return{flags:Kr(e),container:o,keys:u,counts:d,common:i,lengths:l}}function kn(e){return`Terraform plans ${e==="update"?"an update":"this change"}; before and after read as the same JSON value in this report.`}function uu(e,t,n){let r=e.filter(([o])=>o>0);return r.length===0?kn(n):r.map(([o,s],a)=>a===0?`${U(o,t)} ${s}`:`${C(o)} ${s}`).join(", ")}function pu(e,t){let n=e.counts;return uu([[n.changed,"changed"],[n.added,"added"],[n.removed,"removed"],[n.unknown,"known after apply"],[n.partly,"partly known after apply"]],"key",t)}function fu(e,t){let n=e.counts,r=[];n.changed>0&&r.push(`${C(n.changed)} of ${U(e.common,"position")} differ${n.changed===1?"s":""}`);let o=(s,a)=>{s>0&&r.push(r.length===0?`${U(s,"item")} ${a}`:`${C(s)} ${a}`)};return o(n.added,"added at the end"),o(n.removed,"removed from the end"),o(n.unknown,"known after apply"),o(n.partly,"partly known after apply"),r.length===0?kn(t):r.join(", ")}function Pa(e){if(typeof e=="string")return e.length<=ou&&!e.includes(`
`)?JSON.stringify(e):void 0;if(typeof e=="number")return br(e);if(typeof e=="boolean"||e===null)return String(e)}function Da(e){let t=1;for(let n=e.indexOf(`
`);n!==-1;n=e.indexOf(`
`,n+1))t++;return t}function Ua(e,t){return t?wt(be(e)):yt(e)}function hu(e,t,n){let r=e.change;if(!r)return e.masked?Te:"no change";if(e.masked)return Te;if(r.unknown)return r.action==="create"?Re:`\u2192 ${Re}`;let o=r.afterUnknown!==void 0;if(r.action==="create")return o?"new output, partly known after apply":"new output";if(r.action==="delete")return"output removed";if(n)return`${xn}: not compared`;let{before:s,after:a}=It(r),i=s??null,l=a??null;if(t)return t.container==="object"?pu(t,r.action):fu(t,r.action);if(be(i)!==be(l))return`${yt(i)} \u2192 ${o?"partly known after apply":yt(l)}`;if(Ae(i,l))return kn(r.action);let d=Pa(i),u=Pa(l);return d!==void 0&&u!==void 0?`${d} \u2192 ${u}`:typeof i=="string"&&typeof l=="string"&&(i.includes(`
`)||l.includes(`
`))?`string changed, ${C(Da(i))} \u2192 ${U(Da(l),"line")}`:`${wt(be(l))} changed`}function Ba(e,t,n=!1){let r=c=>`<code class="ty">${M(n?vs(c):c)}</code>`;if(e.masked)return"sensitive";let o=e.unchanged;if(o)return o.type?r(o.type):o.kind?M(wt(o.kind,o.count)):"";let s=e.change,{before:a,after:i}=It(s),l=s.afterUnknown!==void 0,d=s.unknown?M(Re):l?M("partly known after apply"):s.type?r(s.type):M(Ua(i??null,t));if(s.action==="create")return d;let u=s.priorType?r(s.priorType):M(Ua(a??null,t));if(s.action==="delete")return u;if(!s.unknown&&!l){if(s.type&&s.priorType){if(s.type===s.priorType)return d}else if(be(a??null)===be(i??null))return d}return n&&u===d?d:`${u} \u2192 ${d}`}function gu(e,t){if(e.masked)return{why:"sensitive"};let n=e.unchanged;if(n)return n.size!==void 0?{bytes:n.size}:{why:"not recorded"};let r=e.change;if(r.unknown)return{why:"known after apply"};if(t)return{why:xn};if(r.afterUnknown!==void 0)return{why:"partly known after apply"};let o=r.action==="delete"?r.before:r.after;return o===void 0?{why:"not recorded"}:{bytes:st(o)}}function Ka(e){return e.sensitive&&!e.masked?Rt:""}function Ja(e){return e==="no-op"?'<span class="tag tag-no-op">no change</span>':`<span class="tag tag-${e}">${M(re[e])} ${M(Pe[e])}</span>`}function Ga(e=1){let t=Math.max(1,e),n=r=>Math.floor(r/t);return{long:{rows:zr,chars:Hr},rows:Br,chars:Wr,waiting:t,share:{long:{rows:n(zr),chars:n(Hr)},rows:n(Br),chars:n(Wr)}}}function Fa(e,t,n){let r=n*t;e.long.rows-=r*e.share.long.rows,e.long.chars-=r*e.share.long.chars,e.rows-=r*e.share.rows,e.chars-=r*e.share.chars}var za=e=>e.rows<=0||e.chars<=0,Be=`this page reached its budget for outputs (${C(Wr)} characters)`;function Ya(e){let t=e.page.chars<=0?`No line diff: ${Be} before this one.`:za(e.page.long)?`No line diff: this page reached its budget for long values in outputs (${C(zr)} lines, ${C(Hr)} characters) before this one.`:za(e.long)?`No line diff: this output reached its budget for long values (${C(Wa)} lines, ${C(qa)} characters) before this one.`:void 0;return t===void 0?void 0:`<p class="lv-note">${M(t)}</p>`}function Ha(e){if(e==null||typeof e!="object")return;let t=st(e);return t>su?`${yt(e)}, ${Ge(t)} as JSON: too large for a row`:void 0}function Xa(e,t,n,r){let o=[Ha(e.before),e.unknown?void 0:Ha(e.after)];if(o[0]!==void 0||o[1]!==void 0){let i=o[0]??Y(e.before),l=e.unknown?Re:o[1]??Y(e.after),d=e.unknown||o[1]!==void 0,u=e.kind==="add"?we(l,"val-after",d):e.kind==="remove"?we(i,"val-before",o[0]!==void 0):`${we(i,"val-before",o[0]!==void 0)}<span class="arrow">\u2192</span>${we(l,"val-after",d)}`;return`<div class="dl ${De(e)}"><span class="dl-g">${M(ve(e))}</span><div class="dl-body"><span class="dl-p">${t}</span>${dt(e)}<span class="dl-eq">=</span>${u}</div></div>`}let s=fn(e),a=[n.long,n.page.long];if(s){let i=Ya(n);return i?jt(e,!1,t,a,i):`<div class="dl ${De(e)} dl-lv">${Lt(e,s,a,ve(e),t,r)}</div>`}return jt(e,!1,t,a)}var mu=2e3,Za='<span class="dl-pp">value</span>';function bu(e,t,n){let{before:r,after:o}=It(e),s={path:"value",segments:["value"],kind:e.action==="create"?"add":e.action==="delete"?"remove":"update",before:r,after:e.unknown?void 0:o,...Kr(e),unknown:e.unknown,...e.afterUnknown!==void 0?{partlyUnknown:!0}:{},forcesReplacement:!1};t.rows--,t.page.rows--;let a=Xa(s,Za,t,n);return a.length<=t.page.chars?a:`<p class="hidden-note">${M(`# The value's row is not shown: ${Be}.`)}</p>`}function Qa(e){if(e.page.chars<=0)return Be;if(e.page.rows<=0)return`this page reached its budget of ${C(Br)} rows for output details`;if(e.rows<=0)return`this output reached its budget of ${C(Vr)} rows`}function vu(e,t,n){let r=typeof e.key=="number"?String(e.key):e.key,o=c=>c===void 0?{}:{[r]:c},s=Math.min(n.rows,n.page.rows),a=Kt(o(e.before),o(e.after),e.shadow===void 0?{}:{[r]:e.shadow},!1,!1,{maxAttrs:Math.max(1,s)}),i=Q([e.key]),l="",d=0,u;for(let c of a.attrs){let p=typeof e.key=="number"?[e.key,...c.segments.slice(1)]:c.segments,f=typeof e.key=="number"?Q(p):c.path,g=ee(f,Fr),b=f.length<=Fr&&f.length>i.length&&f.startsWith(i)?`<span class="dl-pp">${M(i)}</span>${M(f.slice(i.length))}`:M(g),h=Xa({...c,...t,segments:p,path:g},b,n);if(l.length+h.length+mu>n.page.chars){u=Be;break}l+=h,d++}return n.rows-=d,n.page.rows-=d,u===void 0&&a.truncated&&(u=Qa(n)??`this output reached its budget of ${C(Vr)} rows`),{html:l,rows:d,...u!==void 0?{cut:u}:{}}}var wu={changed:"~",added:"+",removed:"-",unknown:"~",partly:"~"};function yu(e,t,n,r){if(e.status==="added")return r?"new position":"new key";if(e.status==="removed")return r?"removed position":"removed key";if(e.status==="unknown")return Re;let o=`${C(t)}${n?"+":""} changed`;return e.status==="partly"?`${o}, partly known after apply`:o}function xu(e){let t=e.counts;return[U(e.keys.length,e.container==="object"?"key":"position"),...[[t.changed,e.container==="object"?"changed":"differ"],[t.added,"added"],[t.removed,"removed"],[t.unknown,"known after apply"],[t.partly,"partly known after apply"],[t.same,"unchanged"]].filter(([r])=>r>0).map(([r,o])=>`${C(r)} ${o}`)].join(" \xB7 ")}function ku(e,t){let n=[],r=e.keys.filter(d=>d.status!=="same"),o=e.container==="array",s=0,a;for(let d of r){if(a=s>=Ma?`this view draws at most ${C(Ma)}`:Qa(t),a!==void 0)break;let u=vu(d,e.flags,t);if(u.rows===0&&u.cut!==void 0){a=u.cut;break}let c=d.status,p=u.rows===1&&u.cut===void 0?u.html:`<details class="nb os-k os-${c}" open><summary><span class="os-g">${M(wu[c])}</span><span class="nb-name">${M(ee(Q([d.key]),Fr))}</span><span class="nb-n">${M(yu(d,u.rows,u.cut!==void 0,o))}</span></summary><div class="nb-body">${u.html}${u.cut!==void 0?`<div class="hidden-note">${M(`# more rows under this ${o?"position":"key"} not shown: ${u.cut}`)}</div>`:""}</div></details>`;t.page.chars-=p.length,n.push(p),s++}let i=a===void 0?void 0:`# ${U(r.length-s,`more ${o?"changed position":"changed key"}`)} not shown: ${a}.`,l=e.keys.filter(d=>d.status==="same");if(l.length>0){let d=l.slice(0,Na).map(c=>ee(Q([c.key]),ru)),u=l.length>Na?", \u2026":"";n.push(`<p class="os-un">${M(`${C(l.length)} unchanged: ${d.join(", ")}${u}`)}</p>`)}return{html:n.join(""),...i!==void 0?{stopped:i}:{}}}var Ue=e=>`<p class="od-note">${M(e)}</p>`;function $u(e,t,n){let r=h=>({html:h,drawn:!1});if(e.unknown)return r(Ue("The value after apply is not known yet, so there is nothing to compare."));if(e.afterUnknown!==void 0)return r(Ue("No line diff: parts of the value after apply are not known yet, and the plan leaves them out of it. Structure marks them."));let{before:o,after:s}=It(e),a=[["before",o],["after",s]].filter(([,h])=>h!==void 0),i=a.map(([,h])=>st(h));if(i.some(h=>h>_t))return r(Ue(`No line diff: the value is ${Ge(Math.max(...i))} as JSON, over the ${Ge(_t)} a line diff takes.`));let l=Ya(t);if(l)return r(l);let d=[];for(let h=0;h<a.length;h++){let x=Vs(a[h][1],{lines:au,chars:_t});if(!x)return r(Ue("No line diff: the value runs to too many lines to format."));d.push({text:"",lines:x,finalNewline:!1,eol:"none",bytes:i[h]})}let u=d.length===2,c={format:"json",sameJson:!1,origin:"value",...a[0][0]==="before"?{before:d[0]}:{},...u?{after:d[1]}:a[0][0]==="after"?{after:d[0]}:{}},p={path:"value",segments:["value"],kind:u?"update":a[0][0]==="after"?"add":"remove",before:o,after:s,...Kr(e),unknown:!1,forcesReplacement:!1},b=`${u&&d[0].lines.length===d[1].lines.length&&d[0].lines.every((h,x)=>h===d[1].lines[x])?Ue(kn(e.action)):""}<div class="dl ${De(p)} dl-lv">${Lt(p,c,[t.long,t.page.long],ve(p),Za,n)}</div>`;return b.length>t.page.chars?r(Ue(`No line diff: ${Be} before this one.`)):{html:b,drawn:!0}}function Su(e){let t=e.change,n=t!==void 0&&!e.masked&&du(t),r=t&&!e.masked&&!t.unknown&&!n?cu(t):void 0;return{entry:e,deep:n,split:r,size:gu(e,n),summary:hu(e,r,n),type:e.change?Ba(e,n):"",shortType:Ba(e,n,!0)}}function Au(e,t){let{entry:n}=e,r=n.change,o=n.heading,s=['<div class="od-head">',`<h3 class="od-name" id="${M(o)}" tabindex="-1">${z("Output ")}${M(n.name)}</h3>`,Ja(n.action),Ka(n),e.type?`<span class="od-ty">${e.type}</span>`:"",e.size.bytes!==void 0?`<span class="od-chip">${M(Ge(e.size.bytes))}${z(" as JSON")}</span>`:"","</div>"].join(""),a=t.page.chars,i;if(n.masked)i=`<div class="od-v od-vn">${Ue(`${Te} Terraform marks this output sensitive, so the report holds nothing of its value: no size, shape or comparison.`)}</div>`;else if(e.deep)i=`<div class="od-v od-vn">${Ue(`The value is ${xn}: not compared, measured or counted. A report keeps no value that deep.`)}</div>`;else{let l,d;if(e.split){let p=ku(e.split,t);l=`<p class="od-sum">${M(xu(e.split))}</p>${p.html}`,d=p.stopped}else l=`<p class="od-sum">${M(e.summary)}</p>${bu(r,t,o)}`;t.page.chars=a-s.length-l.length;let u=$u(r,t,o),c=d===void 0?"":`<p class="hidden-note">${M(`${d}${u.drawn?" See Raw JSON.":""}`)}</p>`;i=`<div class="od-v od-vs"><div class="od-vh">Structure</div>${l}${c}</div><div class="od-v od-vr"><div class="od-vh">Raw JSON</div>${u.html}</div>`}return`<section class="od" id="${M(n.id)}" aria-labelledby="${M(o)}">${s}${i}</section>`}function Pr(e,t){let n=Array.from({length:e},(o,s)=>s).sort((o,s)=>t(o,s)||o-s),r=new Array(e);return n.forEach((o,s)=>r[o]=s),r}function Cu(e,t){let n=e.map(o=>o.name.toLowerCase()),r=(o,s)=>qr(n[o],n[s])||qr(e[o].name,e[s].name);return{size:Pr(e.length,(o,s)=>{let a=t[o],i=t[s];return a===void 0||i===void 0?a===i?r(o,s):a===void 0?1:-1:i-a||r(o,s)}),name:Pr(e.length,r),change:Pr(e.length,(o,s)=>Ia[e[o].action]-Ia[e[s].action]||r(o,s))}}function Dr(e,t,n,r){return`<th scope="col" class="oc-${e}" data-os-col="${n}"${n!==r?"":n==="size"?' aria-sort="descending"':n==="name"?' aria-sort="ascending"':' aria-sort="other"'}><button type="button" class="ot-sort dv-js" data-os="${n}">${M(t)}</button><span class="ot-nojs">${M(t)}</span></th>`}function Ur(e,t,n,r,o){let{entry:s,size:a,summary:i,shortType:l}=t,d=`${s.sensitive?' data-sens="1"':""}${s.action==="no-op"?' data-noop="1"':""}`,u=a.bytes!==void 0?M(Ge(a.bytes)):`<span aria-hidden="true">\u2014</span>${z(`no size: ${a.why??""}`)}`,c=o?` data-od="${M(s.id)}"`:` id="${M(s.id)}"`,p=o?`<a class="or-link" href="#${M(encodeURIComponent(e.slug))}/outputs/${M(encodeURIComponent(s.id))}">${M(s.name)}</a>`:`<span class="or-nm">${M(s.name)}</span>`,f=s.change&&!o?`<span class="or-nd">No detail: ${M(Be)}.</span>`:"";return`<tr class="or"${c} data-rs="${n.size[r]}" data-rn="${n.name[r]}" data-rc="${n.change[r]}"${d}><th scope="row" class="or-name">${p}${Ka(s)}${l?`<span class="or-ty">${l}</span>`:""}</th><td class="or-act">${Ja(s.action)}</td><td class="or-size">${u}</td><td class="or-sum">${M(i)}${f}</td></tr>`}function ei(e,t,n){n.waiting=Math.max(0,n.waiting-1);let r=n.waiting;Fa(n,r,1);let o=n.chars,s=t.map(Su),a=Cu(t,s.map(w=>w.size.bytes)),i=s.map((w,_)=>_).sort((w,_)=>a.size[w]-a.size[_]),l=[];for(let w of i){let _=Math.max(Ur(e,s[w],a,w,!1).length,s[w].entry.change?Ur(e,s[w],a,w,!0).length:0);if(_>n.chars)break;n.chars-=_,l.push(w)}let d=new Map;for(let w of l){let _=s[w];if(!_.entry.change||n.chars<iu)continue;let L=n.chars,D=Au(_,{long:{rows:Wa,chars:qa},rows:Vr,page:n});n.chars=L-D.length,d.set(w,D)}let u=i.length-l.length,c=l.filter(w=>s[w].entry.change&&!d.has(w)).length,p=e.outputs.length,f=t.length-p,g=l.filter(w=>s[w].entry.sensitive&&s[w].entry.change).length,b=l.some(w=>s[w].entry.sensitive),h=[];f>0&&h.push(`<span class="seg" role="group" aria-label="Outputs shown"><button type="button" data-of="changed" aria-pressed="true">Changed <span class="n">${p}</span></button><button type="button" data-of="all" aria-pressed="false">All <span class="n">${t.length}</span></button></span>`),b&&h.push(`<span class="seg"><button type="button" class="fold-btn js-osens" aria-pressed="false"${g===0?" disabled":""}>Sensitive only <span class="n">${g}</span></button></span>`);let x=h.length>0?`<div class="ot-bar dv-js" role="group" aria-label="Filter outputs">${h.join("")}</div>`:"",m=['<div class="ot-scroll"><table class="ot-table">',`<caption class="sr">${M(`Outputs of ${e.label}`)}</caption>`,"<thead><tr>",Dr("name","Output","name","size"),Dr("act","Change","change","size"),Dr("size","Size (JSON)","size","size"),'<th scope="col" class="oc-sum">Summary</th>',"</tr></thead>",`<tbody>${l.map(w=>Ur(e,s[w],a,w,d.has(w))).join("")}</tbody></table></div>`,'<p class="ot-none" hidden>No output matches these filters.</p>'].join(""),k=e.unchangedOutputs?.total??0,$=[k>f?`<div class="banner">Showing ${C(f)} of ${C(k)} unchanged outputs; the rest are only counted.</div>`:"",u>0?`<div class="banner">${M(`${U(u,"more output")} not drawn: ${Be}.`)}</div>`:"",c>0?`<div class="banner">${M(`No detail drawn for ${U(c,"changed output")}: ${Be}. Their rows still say what changed.`)}</div>`:"",`<p class="panel-note ot-note">Size (JSON) is the value's UTF-8 bytes, written as compact JSON; ${e.unmasked?"a value":"a sensitive value, one"} not known until apply, or one ${xn} has none. A type set as code, like <code class="ty">map(string)</code>, is terraform's own, from the plan; where the plan states none, plain text names the JSON value, like "JSON object \xB7 3 keys". Lists are compared position by position. An output this plan leaves alone is listed with its type and size, never its value${e.unmasked?". A sensitive output is shown like any other, and marked sensitive.":"; a sensitive one by name only."}</p>`].join(""),R=['<div class="od-pane">','<div class="od-bar dv-js">','<span class="seg" role="group" aria-label="Detail view">','<button type="button" data-ov="structure" aria-pressed="true">Structure</button>','<button type="button" data-ov="raw" aria-pressed="false">Raw JSON</button></span>','<span class="od-nav">','<button type="button" class="icon-btn js-ostep" data-step="-1">Previous output <span class="kbd" aria-hidden="true">k</span></button>','<button type="button" class="icon-btn js-ostep" data-step="1">Next output <span class="kbd" aria-hidden="true">j</span></button>','<button type="button" class="icon-btn js-oback">Back to table</button>',"</span></div>",'<p class="od-note od-empty dv-js" hidden>The selected output has no detail: its row is all this page shows of it.</p>',`<div class="od-list">${l.filter(w=>d.has(w)).map(w=>d.get(w)).join("")}</div>`,"</div>"].join(""),E=[x,'<div class="ot-host"><div class="ot">',`<div class="ot-main">${m}${$}</div>`,R,"</div></div>",'<div class="sr ot-live" role="status"></div>'].join("");return n.chars=o-E.length,Fa(n,r,-1),E}var Ru=1024*1024,ti=65535,si="tf-diff-viz";function Qr(e){return`<!-- ${e} -->`}var ai=e=>e.length,Fe=e=>Gt(e),ii={comment:ai,job:Fe,check:Fe},Tu={comment:"a comment",job:"the job summary",check:"a check run"};function ut(e,t,n){return e.length>t?!1:n===ai||e.length*3<=t?!0:n(e)<=t}var Ou=/\r\n|[\n\v\f\r\u0085\u2028\u2029]/g;function $e(e){return e.replace(Ou,"\u23CE")}var Ye="\u2060";function Eu(e){return e.replace(/@(?=[0-9A-Za-z])/g,`@${Ye}`).replace(/#(?=[0-9])/g,`#${Ye}`).replace(/GH-(?=[0-9])/gi,`$&${Ye}`).replace(/:(?=\/\/)/g,`:${Ye}`).replace(/www(?=\.)/gi,`$&${Ye}`).replace(/:(?=[0-9A-Za-z_+-]+:)/g,`:${Ye}`).replace(/[0-9A-Fa-f]{7,}/g,t=>t.replace(/[0-9A-Fa-f]{6}(?=[0-9A-Fa-f])/g,`$&${Ye}`))}var _u={"&":"&amp;","<":"&lt;",">":"&gt;","\\":"&#92;","`":"&#96;","*":"&#42;",_:"&#95;","[":"&#91;","]":"&#93;","~":"&#126;",$:"&#36;","#":"&#35;","|":"\\|"},ju={html:/[&<>]/g,cell:/[&<>\\`*\[\]~$|]|(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu,inline:/[&<>\\`*\[\]~$#]|(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu};function eo(e,t){return Eu($e(e)).replace(ju[t],n=>_u[n]??n)}var ni=new WeakMap;function to(e,t){let n=ni.get(e);return n?.label!==e.label&&ni.set(e,n={label:e.label,text:{}}),n.text[t]??=eo(e.label,t)}function no(e){let t=0;for(let n of e.match(/`+/g)??[])t=Math.max(t,n.length);return t}function Dt(e){let t=$e(e),n="`".repeat(no(t)+1),r=t.startsWith("`")||t.endsWith("`")?" ":"";return`${n}${r}${t}${r}${n}`}function Se(e){let t=Ht.filter(n=>n!=="read"&&e[n]>0).map(n=>`${e[n]} ${Ie[n]}`);return t.length>0?t.join(", "):"no changes"}function ro(e){return e.errored?"\u274C":ne(e.counts)>0?"\u26A0\uFE0F":ue(e.counts)>0?"\u{1F4DD}":"\u2705"}function oo(e){let t=ve(e);return t==="~"?"!":t}function so(e,t=$e){let n=[`${re[e.action]} ${e.action}`,t(e.address)];return e.action==="replace"&&n.push(e.createBeforeDestroy?"(create before destroy)":"(destroy then create)"),e.importId&&n.push(`(import ${t(e.importId)})`),e.previousAddress&&n.push(`(moved from ${t(e.previousAddress)})`),`@@ ${n.join("  ")} @@`}function ri(e,t){let n=[so(e)],r=Ws(e.actionReason);if(r&&n.push(`# ${$e(r)}`),t){for(let o of e.attrs){let s=$e(on(o,{maxLength:160})),a=o.forcesReplacement?"  # forces replacement":"";n.push(`${oo(o)} ${$e(o.path)} = ${s}${a}`)}e.unchangedCount>0&&n.push(`# (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)`),e.attrsTruncated&&n.push("# attribute list truncated")}return n.join(`
`)}var ao=e=>"`".repeat(Math.max(3,e+1));function Jr(e){if(e.trim()==="")return"";let t=ao(no(e));return[`${t}diff`,e,t].join(`
`)}function Xr(e,t,n){if(t==="summary")return"";let r=[],o=io(e);if(o.length===0)r.push("_No resource changes._");else{let a=o.map(i=>ri(i,t==="full"));r.push(Jr(a.join(`

`)))}e.resourcesTruncated&&r.push(`_Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources._`);let s=(e.dataReads??[]).length;if(e.dataReadsInMarkdown&&e.counts.read>s&&r.push(`_Showing ${s} of ${e.counts.read} data source reads._`),t==="full"&&e.outputs.length>0){let a=e.outputs.map(i=>{let l={path:i.name,segments:[i.name],kind:i.action==="create"?"add":i.action==="delete"?"remove":"update",before:i.before,after:i.after,beforeSensitive:i.sensitive,afterSensitive:i.sensitive,unknown:i.unknown,forcesReplacement:!1};return`${oo(l)} ${$e(i.name)} = ${$e(on(l,{maxLength:160}))}`});r.push(`**Outputs**

${Jr(a.join(`
`))}`)}if(t==="full"&&(n.includeDrift??!0)&&e.drift.length>0){let a=e.drift.map(i=>ri(i,!0));r.push(`**Drift detected outside terraform**

${Jr(a.join(`

`))}`)}return r.filter(Boolean).join(`

`)}function io(e){return e.dataReadsInMarkdown?[...e.resources,...e.dataReads??[]]:e.resources}function li(e){let t=Math.max(e.resources.length,e.resourcesTruncated?.total??0),n=e.dataReadsInMarkdown?Math.max(e.counts.read,(e.dataReads??[]).length):0;return t+n}function Zr(e){return e?`| | Workspace | Add | Change | Replace | Destroy | Report |
|:--:|---|--:|--:|--:|--:|---|`:`| | Workspace | Add | Change | Replace | Destroy |
|:--:|---|--:|--:|--:|--:|`}function di(e,t){let n=[ro(e),to(e,"cell"),String(e.counts.create),String(e.counts.update),String(e.counts.replace),String(e.counts.delete)],r=se(e.reportUrl)?.replace(/\|/g,"%7C");return t&&n.push(r?`[open](${r})`:"\u2013"),`| ${n.join(" | ")} |`}function Lu(e){let t=e.workspaces.some(n=>n.reportUrl);return[Zr(t),...e.workspaces.map(n=>di(n,t))].join(`
`)}function ci(e){let t=ne(e.counts)>0?" open":"",n=`${ro(e)} <b>${to(e,"html")}</b> \u2014 ${Se(e.counts)}`;return`<details${t}><summary>${n}</summary>`}function ui(e,t){let n=[`**${Se(e.counts)}.**`],r=ne(e.counts);r>0&&n.push(`> [!WARNING]
> ${r} resource${r===1?"":"s"} will be destroyed or replaced.`),e.workspaces.some(s=>s.errored)&&n.push(`> [!CAUTION]
> At least one plan errored, so the diff below may be incomplete.`);let o=t.missingWorkspaces??[];return o.length>0&&n.push(`> [!CAUTION]
> No plan was reported for ${o.map(Dt).join(", ")}. Those jobs most likely failed, so this summary is incomplete.`),n}function pi(e,t){let n=[];return se(t.runUrl)&&n.push(`[workflow run](${se(t.runUrl)})`),e.meta.sha&&n.push(Dt(e.meta.sha.slice(0,7))),n.push(`updated ${e.generatedAt.replace("T"," ").slice(0,19)} UTC`),`<sub>${n.join(" \xB7 ")} \xB7 generated by tf-diff-viz</sub>`}var fi="_No terraform plans were found for this run._";function An(e,t){let n=t==="resources"?"each change is listed without its attributes":"this is a summary",r=e==="job"?"Open the full report for the rest.":"Open the full report or the job summary for the rest.";return`_The full diff is too large for ${Tu[e]}, so ${n}. ${r}_`}function Mu(e,t,n,r){let o=n.marker??si,s=n.title??"Terraform plan",a=e.workspaces.length>1,i=[];(n.includeMarker??!0)&&i.push(Qr(o)),i.push(`### \u25C8 ${eo(s,"inline")}`,"");let l=n.missingWorkspaces??[];if(e.workspaces.length===0&&l.length===0)return i.push(fi),i.join(`
`);for(let d of ui(e,n))i.push(d,"");t==="resources"&&i.push(An(r,t),""),a&&i.push(Lu(e),"");for(let d of e.workspaces){let u=Xr(d,t,n);a?i.push(`${ci(d)}

${u}

</details>`,""):(se(d.reportUrl)&&i.push(`[Open the full report](${se(d.reportUrl)})`,""),i.push(u,""))}return i.push("---",pi(e,n)),i.join(`
`)}function hi(e,t={}){return Nu(e,t,t.maxLength??Ru-4096,["full","resources"],"job").body}function Nu(e,t,n,r,o){for(let s of r){let a=Mu(e,s,t,o);if(ut(a,n,ii[o]))return{body:a,level:s}}return{body:Hu(e,t,n,o),level:"summary"}}function Iu(e,t,n=""){if(e.length<=t)return e;let r=e.startsWith(n)?n.length:0;if(r>t)throw new RangeError(`the comment marker alone is longer than ${t} characters`);let o=Math.max(r,t-1);return o>r&&/[\uD800-\uDBFF]/.test(e.charAt(o-1))&&o--,o===r?e.slice(0,r):`${e.slice(0,o)}\u2026`}var Pu=300;function je(e){return Iu($e(e),Pu)}function Du(e){let t=[`${re[e.action]} ${e.action}`,je(e.address)];return e.action==="replace"&&(e.forcesReplacementPaths.length>0&&t.push(`# forces replacement: ${je(e.forcesReplacementPaths.join(", "))}`),e.actionReason&&t.push(`# ${je(e.actionReason)}`)),t.join("  ")}function Uu(e){let t={path:e.path,segments:[],kind:e.kind,before:e.before,after:e.after,beforeSensitive:!1,afterSensitive:!1,unknown:!1,forcesReplacement:!1},n=`${U(e.resourceCount,"resource")} in ${U(e.moduleCount,"module")}`;return`${oo(t)} ${je(e.path)} = ${$e(on(t,{maxLength:160}))}  # ${n}`}function lo(e,t){let n=[0],r=[0];for(let o of e)n.push(n[n.length-1]+t(o)),r.push(Math.max(r[r.length-1],no(o)));return{lines:e,sum:n,run:r}}function co(e,t){return t===0?0:2*ao(e.run[t]).length+6+e.sum[t]+(t-1)}function uo(e,t){if(t===0)return"";let n=ao(e.run[t]);return`${n}diff
${e.lines.slice(0,t).join(`
`)}
${n}`}function $n(e){return{size:e.reduce((t,n)=>t+n.size,0)+2*Math.max(0,e.length-1),text:()=>e.map(t=>t.text()).join(`

`)}}function Gr(e,t,n){if(e.total<=0)return;let r=Math.min(t,e.lines.lines.length),o=e.total-r,s=[{size:e.heading.length,text:()=>e.heading}];if(r>0&&s.push({size:co(e.lines,r),text:()=>uo(e.lines,r)}),o>0){let a=`_+${vt(o)} ${e.more}._`;s.push({size:n(a),text:()=>a})}return $n(s)}function Bu(e,t){let n=li(e);return{open:`<details><summary>All ${U(n,"resource")}</summary>`,lines:lo(io(e).map(r=>so(r,je)),t),total:n}}function Fu(e,t,n){let r=Math.min(t,e.lines.lines.length);if(r===0)return;let o=e.total-r,s=o>0?`_+${U(o,"more resource")}._`:"";return{size:n(e.open)+2+co(e.lines,r)+(s?2+s.length:0)+2+10,text:()=>[e.open,uo(e.lines,r),...s?[s]:[],"</details>"].join(`

`)}}function Yr(e,t,n,r,o){return{heading:`**${e}**`,lines:lo(t,o),total:n,more:r}}function zu(e,t){let n=e.resources.filter(s=>s.action==="delete"||s.action==="replace"),r=e.modules?.base?e.modules.rows.filter(Nt):[],o=ci(e);return{ws:e,heading:o,headingSize:t(o),lists:[Yr("Destroyed or replaced",n.map(Du),Math.max(ne(e.counts),n.length),"more destroyed or replaced",t),Yr("Repeated changes",e.repeated.map(Uu),e.repeated.length,"more repeated changes",t),Yr("Major module version changes",r.map(s=>{let a=s.bump==="major-down"?`  # ${Nr["major-down"]}`:"";return`! ${je(Ve(s.key))}  ${je(s.base?.version??"")} -> ${je(s.installed?.version??"")}${a}`}),r.length,"more major module version changes",t)]}}var Pt=Number.MAX_SAFE_INTEGER;function Sn(e,t,n){if(t<=e||n(t))return Math.max(e,t);for(;t-e>1;){let r=e+Math.floor((t-e)/2);n(r)?e=r:t=r}return e}function oi(e){let t=n=>n.errored?0:ne(n.counts)>0?1:2;return e.map((n,r)=>({item:n,index:r})).sort((n,r)=>t(n.item.ws)-t(r.item.ws)||n.index-r.index).map(({item:n})=>n)}function Hu(e,t,n,r){let o=ii[r],s=t.includeMarker??!0?Qr(t.marker??si):"";if(s&&o(s)>n)throw new RangeError(`the comment marker alone is longer than ${n} characters`);let a=y=>({size:o(y),text:()=>y}),i=y=>(s?o(s)+(y.length>0?1:0):0)+$n(y).size,l=y=>{let v=$n(y).text();return s?y.length>0?`${s}
${v}`:s:v},d=y=>{let v=[];for(let W of y)ut(l([...v,W]),n,o)&&v.push(W);return l(v)},u=y=>{if(i(y)>n)return;let v=l(y);return ut(v,n,o)?v:void 0},c=a(`### \u25C8 ${eo(t.title??"Terraform plan","inline")}`),p=e.workspaces;if(p.length===0&&(t.missingWorkspaces??[]).length===0)return d([c,a(fi)]);let f=p.length>1,g=[c,...ui(e,t).map(a),a(An(r,"summary"))],b=f?void 0:se(p[0]?.reportUrl),h=[...b?[a(`[Open the full report](${b})`)]:[],a(`---
${pi(e,t)}`)],x=(y,v,W)=>[...g,...y,...v,...W,...h],m=oi(p.map(y=>zu(y,o))),k=y=>y.addresses??=Bu(y.ws,o),$=(y,v)=>{let[W,oe,le]=y.lists,te=[Gr(W,v.destroyed,o),Gr(oe,v.others,o),Gr(le,v.others,o),v.addresses>0?Fu(k(y),v.addresses,o):void 0].filter(de=>de!==void 0);if(te.length===0)return;let G=$n(te);return f?{size:y.headingSize+2+G.size+2+10,text:()=>`${y.heading}

${G.text()}

</details>`}:G},R=y=>m.map(v=>$(v,y)).filter(v=>v!==void 0),E=p.some(y=>y.reportUrl),w=f?p.map(y=>di(y,E)):[],_=f?[a([Zr(E),...w].join(`
`))]:[],L=y=>i(x(_,R(y),[]))<=n,D=y=>y.reduce((v,W)=>Math.max(v,W),0),I,O={destroyed:Pt,others:Pt,addresses:0};if(L(O)){let y=D(m.map(v=>k(v).lines.lines.length));I=y>0&&L({...O,addresses:1})?{...O,addresses:Sn(1,y,v=>L({...O,addresses:v}))}:O}else if(L({destroyed:Pt,others:0,addresses:0})){let y=D(m.flatMap(v=>[v.lists[1].lines.lines.length,v.lists[2].lines.lines.length]));I={destroyed:Pt,others:Sn(0,y,v=>L({destroyed:Pt,others:v,addresses:0})),addresses:0}}else if(L({destroyed:1,others:1,addresses:0})){let y=D(m.flatMap(W=>W.lists.map(oe=>oe.lines.lines.length))),v=Sn(1,y,W=>L({destroyed:W,others:W,addresses:0}));I={destroyed:v,others:v,addresses:0}}if(I){let y=u(x(_,R(I),[]));if(y!==void 0)return y}let B=R({destroyed:1,others:1,addresses:0}),Z=y=>a(`_+${U(y,"more workspace")} with changes to list: see the table above and the full report._`),H=i(x(_,[],[])),A=-1;for(let y=0;y<=B.length;y++){y>0&&(H+=B[y-1].size+2);let v=B.length-y;H+(f&&v>0?Z(v).size+2:0)<=n&&(A=y)}if(A>=0){let y=B.length-A,v=u(x(_,B.slice(0,A),f&&y>0?[Z(y)]:[]));if(v!==void 0)return v}let T=oi(p.map((y,v)=>({ws:y,row:a(w[v]??"")}))),j=new Array(T.length+1).fill(0),N=new Array(T.length+1).fill(0);for(let y=T.length-1;y>=0;y--){let{ws:v}=T[y];j[y]=j[y+1]+(ne(v.counts)>0?1:0),N[y]=N[y+1]+(v.errored?1:0)}let P=y=>{let v=N[y];return a(`_+${U(T.length-y,"more workspace")} not in the table (destroying or replacing resources: ${vt(j[y])}${v>0?`; errored: ${vt(v)}`:""}). See the full report._`)};if(f){let y=Zr(E),v=i(x([],[],[])),W=o(y)+2,oe=-1,le;for(let te=0;te<=T.length;te++){te>0&&(W+=T[te-1].row.size+1);let G=te<T.length?P(te):void 0;if(v+(te>0?W:0)+(G?G.size+2:0)<=n)oe=te,le=G;else if(te>0)break}if(oe>=0){let te=T.slice(0,oe).map(({row:he})=>he.text()),G=oe>0?[a([y,...te].join(`
`))]:[],de=u(x(G,[],le?[le]:[]));if(de!==void 0)return de}}return d(x([],[],f?[P(0)]:[]))}function gi(e,t={}){let n=e.errored?`Plan errored \u2014 ${Se(e.counts)}`:Se(e.counts),r=[`### ${ro(e)} ${to(e,"inline")}`,""];return e.directory&&r.push(`Directory: ${Dt(e.directory)}`),e.workspace&&r.push(`Workspace: ${Dt(e.workspace)}`),r.push(`Terraform: ${Dt(e.terraformVersion)}`,"",`**${Se(e.counts)}.**`),se(e.reportUrl)&&r.push("",`[Open the full visual diff](${se(e.reportUrl)})`),ne(e.counts)>0&&r.push("","> [!WARNING]",`> ${ne(e.counts)} resource(s) will be destroyed or replaced.`),{title:ee(n,255),summary:mi(r.join(`
`),ti),text:Wu(e,t,ti-500)}}function Wu(e,t,n){let r=Xr(e,"full",t);if(ut(r,n,Fe))return r;let o=`${An("check","resources")}

${Xr(e,"resources",t)}`;if(ut(o,n,Fe))return o;let s=An("check","summary"),a=lo(io(e).map(p=>so(p,je)),Fe),i=li(e),l=p=>i>p?`_+${U(i-p,"more change")} not listed._`:"",d=p=>[s,uo(a,p),l(p)].filter(Boolean),u=p=>{let f=[Fe(s),co(a,p),l(p).length].filter(g=>g>0);return f.reduce((g,b)=>g+b,0)+2*(f.length-1)},c=u(0)>n?0:Sn(0,a.lines.length,p=>u(p)<=n);return mi(d(c).join(`

`),n)}function mi(e,t){if(ut(e,t,Fe))return e;let n=3,r=0;for(let o of e){let s=Fe(o);if(n+s>t)break;n+=s,r+=o.length}return`${e.slice(0,r)}\u2026`}function Xe(e,t){let n=e.split(`
`),r=[];for(let o=0;o<n.length;o++){let s=(n[o]??"").trimStart();if(s.trim()===""||t&&s.startsWith("//"))continue;if(s.startsWith("/*")){let i=o,l=s.indexOf("*/",2);for(;l===-1&&i+1<n.length;)i++,l=(n[i]??"").indexOf("*/");let d=i===o?s:n[i]??"";if(l!==-1&&d.slice(l+2).trim()===""){o=i;continue}for(let u=o;u<=i;u++)r.push((n[u]??"").trimStart());o=i;continue}r.push(s);let a=s.lastIndexOf("/*");if(a!==-1&&s.indexOf("*/",a+2)===-1){r.push(...n.slice(o+1));break}}return r.join(`
`)+`
`}var bi=String.raw`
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

  // Every write of the address goes through these two. It can be refused: a
  // srcdoc frame has no URL of its own, and replaceState throws there. The
  // address is only for sharing, so the page goes on without it.
  function replaceHash(hash) {
    try { window.history.replaceState(null, "", hash); } catch (e) { /* no address to write */ }
  }

  // Follow a link of this page. The hashchange it causes opens it; when none
  // comes, because the address already says so or cannot be written, open it here.
  function followHash(hash) {
    var before = window.location.hash;
    try { window.location.hash = hash; } catch (e) { /* no address to write */ }
    if (window.location.hash === before) openHash(hash);
  }

  function writeHash(section) {
    replaceHash(hashFor(section.getAttribute("data-ws"), currentTab(section)));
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
  var REVIEW_PREFIX = ${JSON.stringify(pr)};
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
    if (!ot.sel) return;
    replaceHash(hashFor(ot.section.getAttribute("data-ws"), "outputs", ot.sel.getAttribute("data-od") || ot.sel.id));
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
    openHash(window.location.hash);
  }

  function openHash(hash) {
    var slugs = [];
    for (var i = 0; i < sections.length; i++) slugs.push(sections[i].getAttribute("data-ws"));
    var link = parseHash(hash, slugs);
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
      replaceHash(hashFor(owner.getAttribute("data-ws"), "changes", id));
      return;
    }

    // Banner links are ordinary hash links; following the same one twice
    // changes nothing, so resolve it here instead.
    var jump = origin.closest(".js-jump");
    if (jump) {
      event.preventDefault();
      followHash(jump.getAttribute("href"));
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
`,Cn=Xe(bi,!0),qu=String.raw`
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
`,po=`  for (var d = 0; d < sections.length; d++) wireDrift(sections[d]);
`;function Vu(e){let t=e.indexOf(po);if(t===-1||e.indexOf(po,t+1)!==-1)throw new Error("client: no single place for the Modules part");let n=t+po.length;return e.slice(0,n)+qu+e.slice(n)}var Rn=Xe(Vu(bi),!0);var Ku=Fs(),Ju=Us(),Gu=Bs(),Ut=Xe(String.raw`
*, *::before, *::after { box-sizing: border-box; }

:root {
  color-scheme: light dark;

  /* Kept in sync with the real element by the client script: the top bar grows
     when its contents wrap, and every sticky offset below depends on it. */
  --topbar-h: 54px;
  --main-pad: 28px;
}

${Ku}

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

${Ju}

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
`,!1),vi=Xe(String.raw`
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
`,!1),fo=Xe(String.raw`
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

${Gu}
`,!1);var Yu=10,Xu=encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#7b42bc" d="M8 1l6 7-6 7-6-7z"/></svg>'),S=ae,Zu=`<div class="unmasked" role="note"><strong>This report shows sensitive values unmasked.</strong> Values terraform marked sensitive are shown as they are, each marked ${Rt}. Keep it where only the people allowed to see those secrets can open it: never in a workflow artifact, a pull request or public hosting.</div>`;function Qu(e){let t=[e.address,e.type,e.name,e.module,e.provider,e.action];for(let n of e.attrs.slice(0,80)){t.push(n.path);for(let r of[n.beforeSensitive?void 0:n.before,n.afterSensitive?void 0:n.after])typeof r=="string"&&r.length<=60?t.push(r):(typeof r=="number"||typeof r=="boolean")&&t.push(String(r))}return t.join(" ").toLowerCase().slice(0,4e3)}function Tn(e,t,n){let r=`${e}--${t.replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"")}`;if(!n.has(r))return n.add(r),r;for(let o=2;;o++){let s=`${r}-${o}`;if(!n.has(s))return n.add(s),s}}var wi=3;function ep(e){let t=e.length,n=e.slice(0,wi).map(r=>r.path);return t>wi&&n.push("\u2026"),`<div class="hidden-note rep-note">+${t} repeated change${t===1?"":"s"} folded (${S(n.join(", "))})</div>`}function tp(e){let t=Zs(e),n=[["update","~",t.update],["create","+",t.add],["delete","-",t.remove]].filter(([,,r])=>r>0).map(([r,o,s])=>`<span class="c-${r}">${o}${s}</span>`);return n.length===0?"":`<span class="acnt">${n.join("")}</span>`}function Ai(e,t){return e.action!=="update"||e.attrsTruncated||e.attrs.length===0||!t?!1:e.attrs.every((n,r)=>(t[r]??-1)>=0)}function np(e){return`<label class="rvl" title="Reviewed"><input type="checkbox" aria-label="Reviewed: ${S(e.address)}"></label>`}function Ci(e,t,n,r=!1,o,s,a){let i=[];Qs(e)&&i.push('<span class="flag flag-forces">forces replacement</span>'),e.action==="replace"&&i.push(`<span class="flag flag-replace">${e.createBeforeDestroy?"create before destroy":"destroy then create"}</span>`),e.importId&&i.push(`<span class="flag flag-import">import ${S(e.importId)}</span>`),e.previousAddress&&i.push(`<span class="flag flag-move">moved from ${S(e.previousAddress)}</span>`),e.deposed&&i.push('<span class="flag flag-replace">deposed</span>');let l=h=>o?.[h]??-1,d=h=>e.action==="update"&&l(h)>=0,u=e.attrs.filter((h,x)=>d(x)),c=[...new Set(e.attrs.map((h,x)=>l(x)).filter(h=>h>=0))].sort((h,x)=>h-x),p=Ai(e,o),f=mn(e,e.attrs.map((h,x)=>d(x)),u.length>0?ep(u):"",a),g=`<div class="res-body cb">${f.html}</div>`,b=s?` data-rv="${S(s.mark(t,()=>Rs([e.address,e.action,i.join(""),...f.fingerprint])))}"`:"";return[`<details class="res res-${e.action}" id="${S(t)}" data-action="${S(e.action)}" data-search="${S(Qu(e))}"${c.length>0?` data-rep="${c.join(" ")}"`:""}${b}${n?" open":""}>`,"<summary>",'<span class="chev">\u25B6</span>',`<span class="tag tag-${e.action}">${S(re[e.action])} ${S(Pe[e.action])}</span>`,ln(e),dn(e,p),i.join(""),tp(e),r?`<span class="kind">${S(e.provider)}${e.provider&&e.type?" \xB7 ":""}${S(e.type)}</span>`:"",s?np(e):"","</summary>",g,"</details>"].join("")}function rp(e){let t;return e.redacted?t='<span class="val val-special">(withheld \u2014 the key name looks like a credential)</span>':e.references&&e.references.length>0?t=`<span class="val val-special">from ${S(e.references.join(", "))}</span>`:e.computed?t='<span class="val val-special">(set by an expression or a nested block)</span>':t=`<span class="val val-only">${S(Y(e.value,{maxLength:200}))}</span>`,`<div class="ps"><span class="ps-k">${S(e.name)}</span><span class="dl-eq">=</span>${t}</div>`}function op(e){let t=[];e.alias&&t.push(`<span class="prov-badge alias">alias ${S(e.alias)}</span>`),e.module&&t.push(`<span class="prov-badge">${S(e.module)}</span>`),e.versionConstraint&&t.push(`<span class="prov-badge">${S(e.versionConstraint)}</span>`),e.inferred&&t.push('<span class="prov-badge">inferred</span>');let n=e.resourceCount===0?"no resources":`${e.resourceCount} resource${e.resourceCount===1?"":"s"}`+(e.changeCount>0?` \xB7 ${e.changeCount} changing`:" \xB7 unchanged"),r=e.settings.length>0?`<div class="prov-settings">${e.settings.map(rp).join("")}</div>`:'<div class="prov-none">No configuration in the provider block.</div>';return['<div class="prov">',`<div class="prov-head"><span class="prov-name">${S(e.label)}</span>`,t.join(""),`<span class="prov-count">${S(n)}</span></div>`,e.fullName?`<div class="prov-source">${S(e.fullName)}</div>`:"",r,"</div>"].join("")}function sp(e){let t=e.providers??[];return t.length===0?'<div class="empty"><div class="big">\u2205</div><div>This plan declares no providers.</div></div>':(t.some(o=>o.inferred)?'<p class="prov-note">This plan carries no configuration block, so the list was reconstructed from the resources: aliases and provider settings are unavailable.</p>':`<p class="prov-note">Read from the plan's provider blocks. A root can configure several providers, aliased or not, across different clouds \u2014 region and cloud are properties of these blocks, never of the directory.</p>`)+t.map(op).join("")}function ap(e,t){let n=e.counts,r=new Set(e.resources.map(a=>a.action)),o=a=>n[a]===0?"":a==="read"?t?' data-open-tab="data-reads"':"":r.has(a)?` data-filter="${a}"`:"";return`<div class="stats">${Ht.filter(a=>a!=="read"||n.read>0).map(a=>{let i=n[a];return[`<div class="stat stat-${a}${i===0?" is-zero":""}"${o(a)}>`,`<span class="glyph">${S(re[a])}</span>`,`<b>${i}</b>`,`<span>${S(Ie[a])}</span>`,"</div>"].join("")}).join("")}</div>`}var ip=[["module","Module \u203A type"],["type","Type"],["action","Action"],["flat","Flat"]],lp=[["modules","Modules"],["types","Types"],["resources","Resources"],["attributes","Attributes"]];function yi(e,t,n,r){let o=n.map(([s,a])=>`<button type="button" ${t}="${s}" aria-pressed="${s===r}">${S(a)}</button>`).join("");return`<span class="seg-wrap"><span class="seg-label" aria-hidden="true">${S(e)}</span><span class="seg" role="group" aria-label="${S(e)}">${o}</span></span>`}var Ri=!0;function dp(e){return['<div class="toolbar">','<input type="search" class="search" placeholder="Filter by address, type or attribute\u2026" aria-label="Filter resources">','<div class="views">',yi("Group by","data-group",ip,"module"),yi("Expand to","data-level",lp,""),`<span class="seg${e?"":" rv-ui"}">`,e?`<button type="button" class="fold-btn js-fold" aria-pressed="${Ri}">Fold repeated changes</button>`:"",'<button type="button" class="fold-btn js-hide-rv rv-ui" aria-pressed="false">Hide reviewed</button></span>',"</div>",e?'<div class="rep-active" role="status" hidden><span class="rep-active-label">Only resources with</span><code class="rep-active-what"></code><button type="button" class="icon-btn js-rep-clear">Clear</button></div>':"","</div>"].join("")}function cp(e){let t=xr.filter(n=>e[n]>0).map(n=>`<span class="c-${n}">${S(re[n])}${e[n]}${z(` ${Ie[n]}`)}</span>`);return t.length===0?"":`<span class="mini">${t.join("")}</span>`}function Ti(e,t,n,r,o=!1){return['<summary class="grp-sum">','<span class="chev">\u25B6</span>',`<span class="grp-name">${S(e)}</span>`,`<span class="badge">${t}${z(t===1?" resource":" resources")}</span>`,cp(n),r?`<span class="hint">${S(r)}</span>`:"",`<span class="rv-n rv-ui">0 of ${t} reviewed</span>`,o?up(e):"","</summary>"].join("")}function up(e){return`<button type="button" class="icon-btn rv-tog rv-mod rv-ui" aria-pressed="false"><span class="rv-bl">Mark module reviewed</span>${z(` ${e}`)}</button>`}function pp(e,t,n,r){let o=e.members.map(a=>Ci(a.res,a.anchor,a.open,!1,t.rows[a.index],r,n)).join(""),s=e.typeHint===void 0?"":` data-type-hint="${S(e.typeHint)}"`;return[`<details class="grp grp-type" id="${S(e.id)}" data-type="${S(e.type)}"${s}${e.open?" open":""}>`,Ti(e.type,e.members.length,e.tally,e.hint),`<div class="grp-body">${o}</div>`,"</details>"].join("")}function fp(e,t,n,r){return[`<details class="grp grp-mod" id="${S(e.id)}"${e.open?" open":""}>`,Ti(an(e.module),e.size,e.tally,"",!0),`<div class="grp-body">${e.types.map(o=>pp(o,t,n,r)).join("")}</div>`,"</details>"].join("")}function hp(e,t){return At(e.map(n=>({module:n.res.module,p:n}))).map(([n,r])=>{let o=r.map(({p:s})=>Ci(s.res,s.anchor,s.open,!0,void 0,void 0,t)).join("");return`<div class="module" data-module="${S(n)}"><h3>${S(an(n))}</h3>${o}</div>`}).join("")}function gp(e){return e.length<=1?e.join(""):`${e.slice(0,-1).join(", ")} and ${e[e.length-1]}`}function mp(e,t,n,r){if(ue(e.counts)===0&&e.resources.length===0){let o=[["outputs",e.outputs.length],["drift",e.drift.length],["data-reads",wo(e)]].filter(([,a])=>a>0).map(([a,i])=>`${Ei[a]} (${i})`),s=o.length===0?"No changes. Infrastructure matches the configuration.":`No resource changes. See ${gp(o)}.`;return`<div class="empty"><div class="big">\u2713</div><div>${S(s)}</div></div>`}return dp(t.repeat.patterns.length>0)+xp(e,t.repeat)+`<div class="tree">${t.groups.map(o=>fp(o,t.repeat,n,r)).join("")}</div><div class="no-results">No resources match the current filter.</div><div class="rv-empty rv-ui" hidden>Every resource that matches is reviewed and hidden. <button type="button" class="icon-btn js-show-rv">Show reviewed</button></div>`}var xi=5;function bp(e,t,n){if(e.length+t.length<=n)return[e,t];let r=Math.floor(n/2);return e.length<=r?[e,ee(t,n-e.length)]:t.length<=r?[ee(e,n-t.length),t]:[ee(e,r),ee(t,n-r)]}var ho=2e4;function ki(e){let t={path:e.path,segments:[],kind:e.kind,before:e.before,after:e.after,beforeSensitive:!1,afterSensitive:!1,unknown:!1,forcesReplacement:!1},n=e.kind==="add"?"":Y(e.before),r=e.kind==="remove"?"":Y(e.after),[o,s]=bp(n,r,Ct);return{attr:t,line:Sr(t,o,s," rep-line"),cut:o!==n||s!==r}}function vp(e,t,n,r){let o=n-r;if(r===0)return`<span class="rep-skip rv-ui">${n===1?"It has":`All ${n} have`} other changes</span>`;let s=o===0?"Mark reviewed":`Mark ${r} of ${n} reviewed`;return[`<button type="button" class="icon-btn rv-tog rv-pat rv-ui" data-rep-mark="${t}" aria-pressed="false">`,`<span class="rv-bl">${s}</span>`,z(` the ${r===1?"resource":`${r} resources`} that only change ${e.path} and other repeated changes`),"</button>",o>0?`<span class="rep-skip rv-ui">${o} ha${o===1?"s":"ve"} other changes</span>`:""].join("")}function wp(e,{attr:t,line:n,cut:r},o,s,a,i,l){let d="";r&&(d=`<details class="rep-full"><summary>${[e.kind==="add"?void 0:e.before,e.kind==="remove"?void 0:e.after].some(b=>b!==void 0&&Y(b,{pretty:!0,expand:!0,maxLength:1/0}).length>ho)?`First ${ho} characters`:"Whole value"}</summary>${Tt(t,!1,ho)}</details>`);let u=i?'<span class="rep-same">differs from a change shown alike</span>':"",c=(p,f)=>`<b>${p}</b> ${f}${p===1?"":"s"}`;return['<div class="rep-row">',`<div class="rep-diff">${n}${u}${d}</div>`,`<span class="rep-n">${c(s,"resource")} \xB7 ${c(a,"module")}</span>`,'<span class="rep-acts">',`<button type="button" class="icon-btn rep-list js-rep-list" data-rep-list="${o}" aria-pressed="false">`,`List${z(` the ${s} resources changing ${e.path}`)}</button>`,vp(e,o,s,l),"</span>","</div>"].join("")}function yp(e){return`Attribute changes made the same way to ${S(String(e))} or more updated or replaced resources, shown once. The resources stay in the plan below; while Fold repeated changes is on, the cards of updates leave these rows out.`}function xp(e,t){let n=t.patterns.length;if(n===0)return"";let r=t.patterns.map(({change:l})=>ki(l)),o=new Map;for(let{line:l}of r)o.set(l,(o.get(l)??0)+1);let s=t.patterns.map(({change:l,members:d},u)=>{let c=r[u]??ki(l),p=new Set(d.map(g=>e.resources[g]?.module??"")).size,f=d.filter(g=>{let b=e.resources[g];return b!==void 0&&Ai(b,t.rows[g])}).length;return wp(l,c,u,d.length,p,(o.get(c.line)??0)>1,f)}),a=s.length>xi+1?xi:s.length,i=e.resourcesTruncated?`<p class="rep-cap">Counted over the ${e.resources.length} resources listed here, of ${e.resourcesTruncated.total} in the plan.</p>`:"";return['<details class="rep-card" open>','<summary class="rep-sum">','<span class="chev">\u25B6</span>','<span class="rep-kicker">Summary</span>','<span class="rep-title">Repeated changes</span>',`<span class="badge">${n}${z(n===1?" change":" changes")}</span>`,`<span class="hint rep-hint">${yp(e.repeatThreshold)}</span>`,"</summary>",`<div class="rep-body">${i}${s.slice(0,a).join("")}`,a<s.length?`<details class="rep-more"><summary>+${s.length-a} more</summary>${s.slice(a).join("")}</details>`:"","</div>","</details>"].join("")}function wo(e){let t=(e.dataReads??[]).length;return t===0?0:Math.max(t,e.counts.read)}function kp(e,t,n){let r=e.counts.read>t.length?`<div class="banner">Showing ${t.length} of ${e.counts.read} data source reads. Raise <code>max-resources</code> to see the rest.</div>`:"";return['<section class="block">',`<h2>Data source reads (${t.length})</h2>`,'<p class="panel-note">Data sources terraform will read when this plan is applied. Reading a data source changes no infrastructure.</p>',r,hp(t,n),"</section>"].join("")}function $p(e,t){let n=e.resources.filter(d=>lt(d.action)).length,r=n>0&&n<=Yu,o=e.resources.map((d,u)=>({module:d.module,res:d,index:u})),s=At(o).flatMap(([,d])=>d.map(({res:u,index:c})=>({res:u,index:c,anchor:Tn(e.slug,u.address,t),open:r&&lt(u.action)}))),a=e.drift.map((d,u)=>({res:d,index:u,anchor:Tn(`${e.slug}-drift`,d.address,t),open:!1})),i=(e.dataReads??[]).map((d,u)=>({module:d.module,res:d,index:u})),l=wo(e)===0?[]:At(i).flatMap(([,d])=>d.map(({res:u,index:c})=>({res:u,index:c,anchor:Tn(e.slug,u.address,t),open:!1})));return{changes:s,drift:a,reads:l}}function Sp(e,t){return e.map(r=>$p(r,t)).map((r,o)=>{let s=e[o];return{...r,groups:ta(r.changes,a=>Tn(s.slug,a,t)),repeat:hs(s.resources,s.repeated??[])}})}var go=3;function Ap(e,t,n){return`#${encodeURIComponent(e)}/${t}/${encodeURIComponent(n)}`}function Cp(e,t){let n=e.counts.delete+e.counts.replace;if(n===0)return"";let r=t.filter(s=>lt(s.res.action)).sort((s,a)=>s.index-a.index),o=r.slice(0,go).map(s=>`<a class="risk-link js-jump" href="${S(Ap(e.slug,"changes",s.anchor))}">${S(s.res.address)}</a>`);return r.length>go&&o.push(`<span class="risk-more">+${r.length-go} more</span>`),['<div class="banner danger risk">',`<div class="risk-text"><strong>${n} resource(s) will be destroyed or replaced.</strong> Review the highlighted entries before approving.</div>`,o.length>0?`<div class="risk-list">${o.join('<span class="risk-sep" aria-hidden="true">\xB7</span>')}</div>`:"",r.length>0?`<button type="button" class="icon-btn risk-only js-only-risky">Show only these ${r.length}</button>`:"","</div>"].join("")}function Rp(e){return["replace","delete"].filter(t=>e[t]>0).map(t=>`<span class="ol-mark c-${t}">${S(re[t])}${e[t]}${z(` ${Ie[t]}`)}</span>`).join("")}function $i(e,t,n,r){return`<button type="button" class="ol-link" data-target="${S(e)}"><span class="ol-name">${S(t)}</span>${Rp(r)}<span class="ol-rv rv-ui">0<span aria-hidden="true">/</span><span class="sr"> of</span></span><span class="ol-n">${n}${z(n===1?" resource":" resources")}</span><span class="sr rv-ui"> reviewed</span></button>`}function Tp(e,t,n){if(t.length===0)return"";let r=t.map(o=>{let s=an(o.module),a=o.types.map(i=>`<li>${$i(i.id,i.type,i.members.length,i.tally)}</li>`).join("");return['<li class="ol-mod">','<div class="ol-row">',`<button type="button" class="ol-toggle" aria-expanded="${o.open}" aria-label="Types in ${S(s)}"><span class="chev">\u25B6</span></button>`,$i(o.id,s,o.size,o.tally),"</div>",`<ul class="ol-types"${o.open?"":" hidden"}>${a}</ul>`,"</li>"].join("")}).join("");return`<nav class="outline" data-ws="${S(e.slug)}" aria-label="Outline"${n?"":" hidden"}><ul>${r}</ul></nav>`}var Oi=["changes","outputs","drift","modules","data-reads","providers"],Ei={changes:"Changes",outputs:"Outputs",drift:"Drift",modules:"Modules","data-reads":"Data reads",providers:"Providers"},mo=(e,t)=>`${e}--tab-${t}`,bo=(e,t)=>`${e}--panel-${t}`,vo="main",Op=["ws-picker","skin-select","theme-toggle",vo];function Ep(e){let t=new Set(Op);for(let n of e)for(let r of Oi)t.add(mo(n.slug,r)),t.add(bo(n.slug,r));return t}function _p(e,t){return['<div class="rv-head rv-ui">',`<span class="rv-count"><b class="rv-d">0</b> of ${e} reviewed</span>`,'<button type="button" class="icon-btn js-rv-next rv-narrow">Next unreviewed</button>',t>0?'<button type="button" class="icon-btn js-rv-risky rv-narrow">Destructive first</button>':"",'<button type="button" class="icon-btn rv-tog js-rv-plan" aria-pressed="false"><span class="rv-bl">Mark plan reviewed</span></button>','<button type="button" class="link-btn js-rv-reset rv-narrow" disabled>Clear all marks</button>',"</div>"].join("")}function jp(e,t,n,r,o,s,a,i,l){let d=[];e.directory&&d.push(`<span>dir <code>${S(e.directory)}</code></span>`),e.workspace&&d.push(`<span>workspace <code>${S(e.workspace)}</code></span>`),d.push(`<span>terraform <code>${S(e.terraformVersion)}</code></span>`),d.push(`<span>generated <code>${S(e.generatedAt)}</code></span>`);let u=[];e.errored&&u.push('<div class="banner danger"><strong>This plan errored.</strong> Terraform could not complete planning, so the changes below may be incomplete.</div>'),u.push(Cp(e,t.changes)),e.resourcesTruncated&&u.push(`<div class="banner">Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources. Raise <code>max-resources</code> to see the rest.</div>`);let c={changes:{count:ue(e.counts),render:()=>mp(e,t,o,l)},outputs:{count:e.outputs.length,render:()=>ei(e,n,s)},drift:{count:e.drift.length,render:()=>a},modules:{count:i===""?0:wn(e.modules),render:()=>i},"data-reads":{count:wo(e),render:()=>kp(e,t.reads,o)},providers:{count:(e.providers??[]).length,render:()=>sp(e)}},p=Ri&&t.repeat.patterns.length>0,f=Oi.filter($=>$==="changes"||($==="modules"?i!=="":c[$].count>0)),g=f.map($=>{let R=$==="changes";return`<button type="button" class="tab" role="tab" id="${S(mo(e.slug,$))}" data-tab="${$}" aria-controls="${S(bo(e.slug,$))}" aria-selected="${R}" tabindex="${R?0:-1}">${S(Ei[$])}<span class="tab-sep"> </span><span class="n">${c[$].count}</span></button>`}).join(""),b=c.changes.render(),h=f.map($=>`<div class="tabpanel${$==="changes"&&p?" fold-rep":""}" role="tabpanel" id="${S(bo(e.slug,$))}" aria-labelledby="${S(mo(e.slug,$))}" data-panel="${$}" tabindex="0"${$==="changes"?"":" hidden"}>${$==="changes"?b:c[$].render()}</div>`).join(""),x=t.changes.length>0,m=x?` data-rv-key="${S(l.key(()=>Os(r,e.slug,()=>b)))}"`:"",k=t.changes.filter($=>lt($.res.action)).length;return[`<section class="ws" data-ws="${S(e.slug)}" data-filter="all"${m} hidden>`,`<div class="ws-head"><h1>${S(e.label)}</h1>${x?_p(t.changes.length,k):""}<div class="sub">${d.join("")}</div></div>`,ap(e,f.includes("data-reads")),u.join(""),`<div class="tabs" role="tablist" aria-label="Plan sections">${g}</div>`,h,"</section>"].join("")}function Lp(e){return['<div class="ws-picker-wrap">','<label for="ws-picker">Workspace</label>',`<select class="ws-picker" id="ws-picker">${e.map(n=>`<option value="${S(n.slug)}">${S(n.label)} \u2014 ${S(Se(n.counts))}</option>`).join("")}</select>`,"</div>"].join("")}function Mp(e,t){let n=e.map((o,s)=>Tp(o,t[s]?.groups??[],s===0)).join("");return n===""?"":[`<div class="outline-box"${(t[0]?.groups.length??0)===0?" hidden":""}>`,'<div class="ol-head"><h2>Outline</h2><span class="ol-sub">module \u203A type</span></div>','<input type="search" class="ol-filter" placeholder="Filter outline\u2026" aria-label="Filter outline">',n,'<p class="ol-note">Red and purple counts mark groups that destroy or replace.</p>',"</div>"].join("")}function Np(e,t,n){let r=t.changes.length;if(r===0)return"";let o=t.changes.filter(a=>lt(a.res.action)).length,s=t.groups.length;return[`<div class="rv-box rv-ui" data-ws="${S(e.slug)}"${n?"":" hidden"}>`,`<div class="rv-top"><h2>Review</h2><span class="rv-count"><b class="rv-d">0</b> of ${r} reviewed</span></div>`,`<progress class="rv-bar" max="${r}" value="0" aria-label="Review progress"></progress>`,`<p class="rv-mods">0 of ${s} module${s===1?"":"s"} fully reviewed</p>`,'<div class="rv-acts">','<button type="button" class="icon-btn js-rv-next">Next unreviewed<span class="kbd kb-hint" aria-hidden="true">n</span></button>',o>0?'<button type="button" class="icon-btn js-rv-risky">Destructive first</button>':"","</div>",'<button type="button" class="icon-btn rv-tog js-rv-plan" aria-pressed="false"><span class="rv-bl">Mark entire plan reviewed</span></button>','<p class="rv-note">',o>0?`Asks to confirm while a destroy or replace is unreviewed (<span class="rv-dn">${o}</span> now). `:"",'<button type="button" class="link-btn js-rv-reset" disabled>Clear all marks</button>',"</p>","</div>"].join("")}function Ip(e,t){let r=e.map((s,a)=>Np(s,t[a],a===0)).join("")+Mp(e,t);if(e.length<2)return r===""?"<div></div>":`<aside class="sidebar">${r}</aside>`;let o=e.map(s=>{let a=["create","update","replace","delete"].map(i=>{let l=s.counts[i];return`<span class="${l===0?"zero":`c-${i}`}">${S(re[i])}${l}</span>`}).join("");return[`<button type="button" class="ws-link" data-ws="${S(s.slug)}">`,`<span class="name">${S(s.label)}</span>`,s.directory?`<span class="dir">${S(s.directory)}</span>`:"",`<span class="mini">${a}</span>`,"</button>"].join("")}).join("");return`<aside class="sidebar"><h2>Workspaces (${e.length})</h2><nav aria-label="Workspaces">${o}</nav>${r}</aside>`}function Pp(e){let t=e.meta,n=[];if(t.repo&&n.push(`<span>${S(t.repo)}</span>`),t.prNumber){let o=t.repo?se(`https://github.com/${t.repo}/pull/${t.prNumber}`):void 0,s=`#${t.prNumber}`;n.push(o?`<a href="${S(o)}" rel="noopener noreferrer">${S(s)}</a>`:`<span>${S(s)}</span>`)}t.sha&&n.push(`<code>${S(t.sha.slice(0,7))}</code>`);let r=se(t.runUrl);return r&&n.push(`<a href="${S(r)}" rel="noopener noreferrer">workflow run</a>`),`<div class="meta">${n.join("")}</div>`}var Dp=[[["j","k"],"next / previous resource"],[["[","]"],"previous / next module"],[["o"],"open or close"],[["v"],"mark reviewed"],[["Shift","v"],"mark module reviewed"],[["n"],"next unreviewed"],[["/"],"filter"]],Up=[[["j","k"],"next / previous output, in the Outputs tab"]],Bp=[[["j","k"],"next / previous drifted resource, in the Drift tab"],[["o"],"open or close the current drifted resource"]];function Fp(e,t,n){let o=[...e?Dp:[],...t?Up:[],...n?Bp:[]].map(([i,l])=>`<li>${i.map(u=>`<span class="kbd">${S(u)}</span>`).join(i[0]==="Shift"?" + ":" / ")} ${S(l)}</li>`).join(""),s=[...e?["Changes"]:[],...t?["Outputs"]:[],...n?["Drift"]:[]];return['<details class="keys kb-ui" open>',"<summary>Keyboard shortcuts</summary>",`<label class="keys-on"><input type="checkbox" class="js-keys" checked>Single-key shortcuts in ${s.length===1?`the ${s[0]} tab`:`the ${s.slice(0,-1).join(", ")} and ${s[s.length-1]} tabs`}</label>`,`<ul class="keys-list">${o}</ul>`,"</details>",e?'<div class="sr rv-live rv-ui" role="status"></div>':""].join("")}function On(e,t){let n=r=>`'sha256-${Yt(r)}'`;return{script:n(e),style:n(t)}}function En({script:e,style:t}){return["default-src 'none'",`script-src ${e}`,`style-src ${t}`,"img-src data:","base-uri 'none'","form-action 'none'"].join("; ")}var zp=On(Cn,Ut),Hp=En(zp),yo=Ut+vi,Wp=On(Rn,yo),qp=En(Wp);var _i=Ut+fo,Vp=En(On(Cn,_i)),ji=yo+fo,Kp=En(On(Rn,ji));function Si(e,t){let n=Ep(e.workspaces),r=Sp(e.workspaces,n),o=e.workspaces.map(h=>Va(h,n)),s=pa(),a=e.workspaces.filter(h=>h.outputs.length>0).length,i=Ga(a),l=e.workspaces.flatMap((h,x)=>h.drift.length>0?[{i:x,ws:h,placed:r[x].drift,changes:r[x].changes}]:[]),d=Sa(l,ka(l.length)),u=e.workspaces.map(()=>"");l.forEach((h,x)=>u[h.i]=d[x]);let c=e.workspaces.flatMap((h,x)=>(h.modules?.total??0)>0?[{i:x,ws:h,groups:r[x].groups}]:[]),p=La(c,Ta(c.length)),f=e.workspaces.map(()=>"");c.forEach((h,x)=>f[h.i]=p[x]);let g=e.workspaces.map((h,x)=>new rn(t?.review[x]));return{html:e.workspaces.map((h,x)=>jp(h,r[x],o[x],e.meta??{},s,i,u[x],f[x],g[x])).join(""),layouts:r,review:g,anyModules:f.some(h=>h!==""),anyOutputs:a>0}}function Li(e,t={}){let n=t.title??"Terraform plan",r=e.workspaces.length>1,o=t.theme??at,s=$t.map(b=>`<option value="${S(b)}"${b===o?" selected":""}>${S(js[b])}</option>`).join(""),a=e.workspaces.some(b=>b.unmasked===!0),i=Si(e,a?Si(zs(e)):void 0),{layouts:l,anyModules:d,anyOutputs:u}=i,c=l.some(b=>b.changes.length>0),p=l.some(b=>b.drift.length>0),f=d?a?ji:yo:a?_i:Ut,g=d?a?Kp:qp:a?Vp:Hp;return["<!doctype html>",`<html lang="en" data-theme="light" data-skin="${S(o)}"${a?' data-sensitive="unmasked"':""}>`,"<head>",'<meta charset="utf-8">',`<meta http-equiv="Content-Security-Policy" content="${S(g)}">`,'<meta name="referrer" content="no-referrer">','<meta name="viewport" content="width=device-width, initial-scale=1">','<meta name="robots" content="noindex, nofollow">',`<title>${S(n)}</title>`,`<link rel="icon" href="data:image/svg+xml,${Xu}">`,`<style>${f}</style>`,"</head>","<body>",`<a class="skip-link" href="#${vo}">Skip to changes</a>`,'<header class="topbar">',`<div class="brand"><span class="mark">\u25C8</span><span>${S(n)}</span></div>`,Pp(e),'<div class="spacer"></div>','<div class="controls">',`<select class="icon-btn" id="skin-select" aria-label="Colour theme">${s}</select>`,'<button type="button" class="icon-btn" id="theme-toggle">\u263E Dark</button>',`</div>${a?`
${Zu}`:""}`,"</header>",'<div class="app">',Ip(e.workspaces,l),`<main id="${vo}" tabindex="-1">${r?Lp(e.workspaces):""}`+i.html+`${c||u||p?Fp(c,u,p):""}</main>`,"</div>",`<footer>Generated by <strong>tf-diff-viz</strong>${t.version?` ${S(t.version)}`:""} \xB7 ${S(e.generatedAt)} \xB7 ${a?"sensitive values are shown unmasked in this file.":"sensitive values are redacted before this file is written."}</footer>`,`<script>${d?Rn:Cn}</script>`,"</body>","</html>"].join(`
`)}import{createHash as Jp}from"node:crypto";var Mi="0.1.0";var Gp=1,Ni=120,Yp=200,Ii=9999999999999,Xp=13,xe=class extends Error{name="SiteLayoutError"},Zp=/^[0-9a-f]{40}$/,Di=/^[1-9][0-9]{0,9}$/,Qp=/^[1-9][0-9]{0,19}$/,ef=/^[1-9][0-9]{0,3}$/,Ui=/^[a-z0-9][a-z0-9-]{0,79}$/,tf=/^[0-9]+\.[0-9]+\.[0-9]+(?:[-+][0-9A-Za-z.+-]{1,64})?$/;function Bi(e){if(e!==""&&!Di.test(e))throw new xe(`site-dir: the \`pr-number\` ${JSON.stringify(e)} is not a pull request number. Give it as plain digits, or leave it empty for a run without one.`)}function Bt(e,t){let{scope:n,pr:r,sha:o,run:s}=e;return{scope:n,pr:r,sha:o,run:s,slug:t,prefix:`runs/${n}/${o}/${s}/${t}/`}}function Fi(e){let t=e.headSha?.trim().toLowerCase()??"";if(!Zp.test(t))throw new xe(`site-dir needs the full 40-character commit sha the plan is for, and got ${t===""?"none":JSON.stringify(t)}. Set \`head-sha\`, or run inside a GitHub workflow.`);let n=e.runId?.trim()??"";if(!Qp.test(n))throw new xe(`site-dir needs the workflow run id (GITHUB_RUN_ID), and got ${n===""?"none":JSON.stringify(n)}. Run it inside a GitHub workflow.`);let r=e.runAttempt?.trim()||"1";if(!ef.test(r))throw new xe(`site-dir: GITHUB_RUN_ATTEMPT ${JSON.stringify(r)} is not a whole number from 1 to 9999.`);let o=e.prNumber??null;if(o!==null&&!Di.test(String(o)))throw new xe(`site-dir: ${o} is not a pull request number.`);let{slug:s}=e;if(!Ui.test(s))throw new xe(`site-dir: the workspace slug ${JSON.stringify(s)} cannot be a path segment. It must be 1 to 80 lowercase letters, digits or '-', and start with a letter or digit.`);let a=o===null?"manual":`pr-${o}`,i=`${n}-${r}`;return Bt({scope:a,pr:o,sha:t,run:i,slug:s},s)}function _n(e){let t=Date.parse(e);if(!Number.isFinite(t)||t<0||t>Ii)throw new xe(`site-dir: ${JSON.stringify(e)} is not a usable time.`);return String(Ii-t).padStart(Xp,"0")}function zi(e,t){let n=Array.from(e);return n.length>t?`${n.slice(0,t-1).join("")}\u2026`:e}var Pi=16;function xo(e){if(Array.from(e).length<=Ni)return e;let t=Jp("sha256").update(e).digest("hex").slice(0,Pi);return`${zi(e,Ni-Pi-1)} ${t}`}function ko(e,t){let{counts:n}=t,r=ue(n);return{schema:Gp,version:Mi,workspace:xo(t.workspace),slug:e.slug,scope:e.scope,pr:e.pr,sha:e.sha,ref:zi(t.ref,Yp),actor:t.actor,repository:t.repository,run:e.run,runUrl:t.runUrl,createdAt:t.createdAt,counts:{create:n.create,update:n.update,delete:n.delete,replace:n.replace,total:r},hasChanges:r>0,destructive:ne(n)>0,sensitive:t.sensitive,path:`${e.prefix}index.html`}}function jn(e){return`${JSON.stringify(e,null,2)}
`}function Hi(e,t){try{let n=JSON.parse(t),{version:r,workspace:o,ref:s,actor:a,repository:i,runUrl:l,createdAt:d,sensitive:u}=n,{create:c,update:p,delete:f,replace:g,total:b}=n.counts;if(typeof r!="string"||!tf.test(r)||![o,s,a,i,l,d].every(k=>typeof k=="string"))return;let h=b-c-p-f-g;if(typeof u!="boolean"||![c,p,f,g,h].every(k=>Number.isSafeInteger(k)&&k>=0))return;_n(d);let x={...We(),create:c,update:p,delete:f,replace:g,forget:h},m={...ko(e,{workspace:o,ref:s,actor:a,repository:i,runUrl:l,createdAt:d,counts:x,sensitive:u}),version:r};return jn(m)===t?m:void 0}catch{return}}function Wi(e,t){let n=t.split("/"),r=n[0]==="runs",o=n[r?4:2];if(o!==void 0&&!Ui.test(o))return;let s=Bt(e,o??e.slug),a=r?s.prefix:Ln(s,"").split("/").slice(0,3).join("/")+"/";if(a.startsWith(`${t}/`))return"directory";if(!t.startsWith(a))return;let i=t.slice(a.length);return(r?i==="index.html"||i==="run.json":!i.includes("/")&&i.endsWith(`-${e.run}.json`))?"file":void 0}function Ln(e,t){return`index/workspaces/${e.slug}/${t}-${e.run}.json`}function $o(e,t,n){let r=jn(t);return[{path:`${e.prefix}index.html`,content:n},{path:`${e.prefix}run.json`,content:r},{path:Ln(e,_n(t.createdAt)),content:r}]}function qi(e){return e?e.startsWith("refs/heads/")?e.slice(11):e.startsWith("refs/")?"":e:""}function So(e){return e instanceof Error?e.message:String(e)}async function nf(e){let{octokit:t,owner:n,repo:r,headSha:o,name:s}=e;return(await t.request("GET",["repos",n,r,"commits",o,"check-runs"],{query:{check_name:s,per_page:100}})).check_runs?.[0]?.id}async function Vi(e){let{octokit:t,owner:n,repo:r,headSha:o,name:s,conclusion:a,title:i,summary:l,text:d,detailsUrl:u}=e,c={title:i,summary:l,...d?{text:d}:{}},p={conclusion:a,status:"completed",completed_at:new Date().toISOString(),output:c,...u?{details_url:u}:{}},f=async()=>{let g=await t.request("POST",["repos",n,r,"check-runs"],{body:{...p,name:s,head_sha:o}});return{id:g.id,url:g.html_url??void 0,action:"created"}};try{let g=await nf(e);if(g!==void 0)try{let b=await t.request("PATCH",["repos",n,r,"check-runs",g],{body:p});return{id:b.id,url:b.html_url??void 0,action:"updated"}}catch(b){return et(`Updating check run ${g} failed, creating a new one: ${So(b)}`),await f()}return await f()}catch(g){let b=So(g);return b.includes("Resource not accessible")?ge(`Could not publish the check run "${s}". Grant \`checks: write\` to the job, or set \`check: false\`. Pull requests from forks cannot create checks with the default token; see the workflow_run recipe in the docs.`):ge(`Could not publish the check run "${s}": ${b}`),{action:"failed"}}}import{readFileSync as rf}from"node:fs";var Ft;function Ki(){if(Ft)return Ft;Ft={};let e=process.env.GITHUB_EVENT_PATH;if(e)try{let t=JSON.parse(rf(e,"utf8"));typeof t=="object"&&t!==null&&!Array.isArray(t)&&(Ft=t)}catch{}return Ft}function Ji(){let e=Ki().pull_request;return typeof e=="object"&&e!==null?e:void 0}function of(){let e=Ji();if(e?.number)return e.number;let t=Ki().issue;if(t?.pull_request!==void 0&&t.number)return t.number}function sf(){let e=process.env.GITHUB_REPOSITORY??"",[t,n,...r]=e.split("/");if(!t||!n||r.length>0)throw new Error("GITHUB_REPOSITORY is missing or malformed; this action must run inside a GitHub workflow.");return{owner:t,repo:n}}function Gi(e={}){let t=process.env.GITHUB_SERVER_URL||"https://github.com",{owner:n,repo:r}=sf(),o=`${n}/${r}`,s=Ji(),a=process.env.GITHUB_RUN_ID,i={owner:n,repo:r,slug:o,headSha:e.headSha||s?.head?.sha||process.env.GITHUB_SHA||"",serverUrl:t},l=e.prNumber??of();l&&(i.prNumber=l);let d=s?.head?.ref||process.env.GITHUB_REF;d&&(i.ref=d);let u=s!==void 0&&(s.number===void 0||s.number===l)?s:void 0;l&&!u?.head?.ref&&(i.refIsWorkflows=!0),l&&!u?.head?.sha&&!e.headSha&&(i.headShaIsWorkflows=!0),a&&(i.runId=a,i.runUrl=`${t}/${o}/actions/runs/${a}`);let c=process.env.GITHUB_RUN_ATTEMPT;c&&(i.runAttempt=c);let p=process.env.GITHUB_ACTOR;return p&&(i.actor=p),i}function Ze(e,t){let n=Me(e).trim().toLowerCase();if(n==="")return t;if(["true","yes","on","1"].includes(n))return!0;if(["false","no","off","0"].includes(n))return!1;throw new Error(`Input "${e}" must be a boolean, got "${n}".`)}function Mn(e,t){let n=Me(e).trim();if(n==="")return t;let r=Number(n);if(!Number.isFinite(r)||r<0)throw new Error(`Input "${e}" must be a non-negative number, got "${n}".`);return r}function X(e,t=""){let n=Me(e).trim();return n===""?t:n}function Yi(e="github-token"){let t=Me(e).trim();return t===""?void 0:t}function Nn(e){return e instanceof Error?e.stack||e.message:String(e)}import{spawn as af}from"node:child_process";function Xi(e,t,n={}){return new Promise(r=>{let o=[],s=[],a=!1,i=(d,u="")=>{a||(a=!0,r({code:d,stdout:Buffer.concat(o),stderr:Buffer.concat(s).toString("utf8")+u}))},l=af(e,[...t],{cwd:n.cwd,shell:!1,windowsHide:!0,stdio:["ignore","pipe","pipe"]});l.stdout.on("data",d=>o.push(d)),l.stderr.on("data",d=>s.push(d)),l.on("error",d=>i(-1,d.message)),l.on("close",d=>i(d??-1))})}import{readFile as lf}from"node:fs/promises";import{basename as df,resolve as cf}from"node:path";async function Zi(e,t={}){let n=await lf(e).catch(o=>{throw o.code==="ENOENT"?new Error(`Plan file not found: ${e}. Did the plan step run, and does the path match?`):o});if(!(n.length>=2&&n[0]===80&&n[1]===75)){let o=n.toString("utf8");try{return JSON.parse(o)}catch(s){let a=o.trimStart().startsWith("Terraform")?" The file looks like human-readable plan output; use `terraform show -json` instead of `terraform show`.":"";throw new Error(`Could not parse ${e} as JSON.${a} ${s.message}`)}}return Ne(`${df(e)} is a binary plan file, converting with terraform show -json.`),uf(e,t)}async function uf(e,t){let n=t.terraformBin||"terraform",r=cf(e),{code:o,stdout:s,stderr:a}=await Xi(n,["show","-json",r],{cwd:t.workingDirectory||process.cwd()});if(o!==0){let l=a.replaceAll(r,()=>e).trim();throw new Error(`\`${n} show -json ${e}\` exited with ${o}. The working directory must be initialised with the same backend and providers that produced the plan.
${l}`)}let i=s.toString("utf8");try{return JSON.parse(i)}catch(l){throw new Error(`terraform produced output that is not valid JSON: ${l.message}`)}}import{constants as zt}from"node:fs";import{lstat as pf,mkdir as Ro,open as ff,opendir as hf,readlink as gf,realpath as Ao,rm as mf,writeFile as ol}from"node:fs/promises";import{dirname as Un,isAbsolute as bf,join as Le,parse as Qi,relative as vf,sep as sl}from"node:path";var Co=3,wf=1024*1024,el=1e4,yf=40,al=zt.O_NOFOLLOW??0,pt="Use a new directory, for example under ${{ runner.temp }}.";async function To(e){try{let t=await pf(e);return t.isSymbolicLink()?"link":t.isDirectory()?"directory":t.isFile()?"file":"other"}catch(t){if(t.code==="ENOENT")return"missing";throw t}}function Pn(e,t,n){return t==="link"?`site-dir: ${e} is a symbolic link, and the action does not write through one. ${pt}`:`site-dir: ${e} is in the way: it is not a ${n}.`}async function Dn(e){let t=await To(e);if(t!=="missing"&&t!=="directory")throw new Error(Pn(e,t,"directory"));return t==="directory"}function il(e,t){let n=vf(e,t);return n!==".."&&!n.startsWith(`..${sl}`)&&!bf(n)}var tl=e=>e.split(sl==="\\"?/[\\/]/:"/").filter(t=>t!==""&&t!==".");async function In(e,t){let n=Qi(e).root,r=0,o=tl(e.slice(n.length));for(;o.length>0;){let s=o.shift();if(s===".."){n=Un(n);continue}let a=Le(n,s),i=await To(a);if(i==="missing")return Le(await Ao(n),s,...o);if(i==="link"){if(t!==void 0&&il(t,await Ao(n)))throw new Error(Pn(a,i,"directory"));if(++r>yf)throw new Error(`site-dir: ${e} goes through too many symbolic links.`);let l=await gf(a),{root:d}=Qi(l);d!==""&&(n=d),o.unshift(...tl(l.slice(d.length)));continue}if(i!=="directory"&&o.length>0)throw new Error(`site-dir: ${a} is in the way: it is not a directory.`);n=a}return Ao(n)}async function ll(e){return await In(Un(e),await In(process.env.GITHUB_WORKSPACE||process.cwd())),await Dn(e),In(e)}function dl(e,t,n){if(n.length===0)return;n.sort();let r=n.slice(0,Co).map(s=>JSON.stringify(s)),o=n.length>Co?` and ${n.length-Co} more`:"";throw new Error(`site-dir: ${e} already holds ${r.join(", ")}${o}, and everything in it would be published. This run writes only ${Bt(t,"<slug>").prefix}{index.html,run.json} and index/workspaces/<slug>/<inv>-${t.run}.json. ${pt}`)}async function xf(e,t){let n=new Set,r=[],o=[""],s=0;for(let a=o.pop();a!==void 0;a=o.pop())for await(let{name:i}of await hf(Le(e,a))){if(++s>el)throw new Error(`site-dir: ${e} holds more than ${el} files and directories, more than this action looks through. ${pt}`);let l=a===""?i:`${a}/${i}`,d=await To(Le(e,l)),u=Wi(t,l);if(d==="link")throw new Error(Pn(`${JSON.stringify(l)} in ${e}`,d,"file"));if(d==="other")throw new Error(`site-dir: ${JSON.stringify(l)} in ${e} is neither a file nor a directory. ${pt}`);if(u===void 0||d==="missing")r.push(l);else{if(d!==u)throw new Error(Pn(`${JSON.stringify(l)} in ${e}`,d,u));d==="directory"?o.push(l):n.add(l)}}return dl(e,t,r),n}async function nl(e){let t=await ff(e,zt.O_RDONLY|al);try{let n=await t.stat();return n.isFile()&&n.size<=wf?await t.readFile("utf8"):void 0}finally{await t.close()}}async function cl(e,t){let n=new Map;if(!await Dn(e))return n;let r=await xf(e,t),o=new Set([...r].filter(s=>s.startsWith("runs/")).map(s=>s.split("/")[4]));for(let s of o){let a=Bt(t,s),[i,l]=[`${a.prefix}index.html`,`${a.prefix}run.json`],d=r.has(i)&&r.has(l)?await nl(Le(e,l)):void 0,u=d===void 0?void 0:Hi(a,d);if(!u)throw new Error(`site-dir already holds a page for the slug "${s}" in this run (${a.prefix} in ${e}), and no record of whose it is: it needs both index.html and the run.json this action writes. Another version of the action may have written it: use one version in the whole job. ${pt}`);let c=Ln(a,_n(u.createdAt));if(!r.has(c)||await nl(Le(e,c))!==jn(u))throw new Error(`site-dir: ${l} in ${e} has no index entry with the same content (${c}). ${pt}`);for(let p of[i,l,c])r.delete(p);n.set(s,u)}return dl(e,t,[...r]),n}function ul(e,t,n){if(!(e===void 0||e.workspace===t))throw new Error(`site-dir already holds a report for the slug "${n.slug}" in this run: ${JSON.stringify(e.workspace)} and ${JSON.stringify(t)} would be the same page. Give every workspace its own \`label\` or \`slug\`.`)}async function Oo(e,t,n,r,o){let s=await ll(e),a=[];for(let i of[t,...n]){let l=await In(i);if(il(s,l))throw new Error(`site-dir must not hold out-dir: everything in site-dir is published, and out-dir has files that do not belong in the tree. ${i} leads to ${l}, which is in ${s}.`);a.push(l)}return ul((await cl(s,r)).get(r.slug),xo(o),r),a.slice(1)}async function pl(e,t){await Ro(Un(e),{recursive:!0}),await ol(e,t,{encoding:"utf8",flag:zt.O_WRONLY|zt.O_CREAT|zt.O_TRUNC|al})}function rl(e,t){let n=t.split("/").slice(0,-1);return[e,...n.map((r,o)=>Le(e,...n.slice(0,o+1)))]}async function fl(e,t,n,r){let o=await ll(e),s=(await cl(o,t)).get(t.slug);ul(s,n.workspace,t);for(let{path:a}of s?$o(t,s,""):[]){for(let i of rl(o,a))await Dn(i);await mf(Le(o,a),{force:!0})}await Ro(Un(o),{recursive:!0});for(let a of $o(t,n,r)){for(let i of rl(o,a.path))await Dn(i)||await Ro(i);await ol(Le(o,a.path),a.content,{encoding:"utf8",flag:"wx"})}return s!==void 0}async function hl(e){if(!process.env.GITHUB_STEP_SUMMARY){et("GITHUB_STEP_SUMMARY is not set; skipping the job summary.");return}try{_o(e)}catch(t){ge(`Could not write the job summary: ${Nn(t)}`)}}var Bn="tf-diff-viz.json",Fn="index.html";function Sf(e="repeat-threshold"){return ds(Me(e),`Input "${e}"`)}function Af(e,t){let{counts:n}=e;K("slug",e.slug),K("label",e.label),K("out-dir",t),K("report-file",ze(t,Fn)),K("model-file",ze(t,Bn)),K("create",n.create),K("update",n.update),K("delete",n.delete),K("replace",n.replace),K("read",n.read),K("total",ue(n)),K("destructive",ne(n)),K("has-changes",ue(n)>0),K("errored",e.errored),K("summary",Se(n))}async function Cf(){let e=X("modules-json"),t=X("base-modules-json");if(e===""){if(t!=="")throw new Error('Input "base-modules-json" is compared with "modules-json", so it needs "modules-json" too.');return}let n=await Zn(e,'Input "modules-json"');return t===""?{manifest:n}:{manifest:n,base:await Zn(t,'Input "base-modules-json"')}}async function Rf(){let e=Me("plan",{required:!0}),t=X("working-directory"),n=ml(X("out-dir","tf-diff-viz-report")),r=As(X("fail-on")),o=X("site-dir");o&&Bi(X("pr-number"));let s=Gi({prNumber:Mn("pr-number",0)||void 0,headSha:X("head-sha")||void 0}),a=X("label")||X("workspace")||t||$f(process.cwd()),i=X("slug")||gt(a),l=o?ml(o):void 0,d=l?Fi({prNumber:s.prNumber,headSha:s.headSha,runId:s.runId,runAttempt:s.runAttempt,slug:gt(i)}):void 0;if(l&&s.headShaIsWorkflows)throw new xe(`site-dir: the commit of pull request #${s.prNumber} is not known. This event does not carry it, and ${s.headSha||"GITHUB_SHA"} is the workflow's own. Set \`head-sha\` to the commit the plan is for.`);let u=[ze(n,Bn),ze(n,Fn)];l&&d&&await Oo(l,n,u,d,a);let c=Ze("show-sensitive",!1);if(c){let L=[n,...l?[l]:[]].join(" and ");ge(`show-sensitive is on: the HTML report in ${L} shows the values terraform marked sensitive, secrets among them. Never upload it as a workflow artifact or to public hosting; publish it only where everyone who can read it may see those secrets. `+(l?`Everything in ${l} will be published, not only what this step writes there. `:"")+`${Bn}, the job summary, the check run, the pull request comment and these logs stay masked.`)}let p=await Cf();Ne(`Reading plan ${e} for "${a}".`);let f=await Zi(e,{workingDirectory:t||void 0,terraformBin:X("terraform-bin")||void 0}),g=new Date,b={label:a,slug:i,now:()=>g,directory:t||void 0,workspace:X("workspace")||void 0,includeDataSources:Ze("include-data-sources",!1),includeDrift:Ze("include-drift",!0),maxAttrsPerResource:Mn("max-attributes",500),maxResources:Mn("max-resources",2e3),repeatThreshold:Sf(),...p?{modules:p}:{},meta:{repo:s.slug,sha:s.headSha,...s.ref?{ref:s.ref}:{},...s.prNumber?{prNumber:s.prNumber}:{},...s.runId?{runId:s.runId}:{},...s.runUrl?{runUrl:s.runUrl}:{},...s.actor?{actor:s.actor}:{}}},h=ur(f,b),x=c?ur(f,{...b,showSensitive:!0}):h,m=X("report-url");m&&(h.reportUrl=m,x.reportUrl=m),Ne(`${h.label}: ${Se(h.counts)}.`);let k={schema:h.schema,generatedAt:h.generatedAt,workspaces:[h],counts:Lo(We(),h.counts),meta:h.meta},$=X("title","Terraform plan"),R=Ls(X("theme")),E=Li(x===h?k:{...k,workspaces:[x]},{title:`${$} \u2014 ${h.label}`,theme:R}),w=`${JSON.stringify(h,null,2)}
`;if(l&&d){let L=await Oo(l,n,u,d,a);for(let[D,I]of[w,E].entries())await pl(L[D],I)}else await kf(n,{recursive:!0}),await gl(ze(n,Bn),w,"utf8"),await gl(ze(n,Fn),E,"utf8");if(Ne(`Wrote ${ze(n,Fn)}`),l&&d){let L=ko(d,{workspace:h.label,ref:s.refIsWorkflows?"":qi(s.ref),actor:s.actor??"",repository:s.slug,runUrl:s.runUrl??"",createdAt:h.generatedAt,counts:h.counts,sensitive:c});await fl(l,d,L,E)&&ge(`Replaced the page this run had already written for "${h.label}" in ${l}.`),Ne(`Wrote ${ze(l,...d.prefix.split("/"))} for the site. Everything in ${l} will be published.`),K("site-dir",l),K("site-path",d.prefix)}Ze("job-summary",!0)&&await hl(hi(k,{title:$,...s.runUrl?{runUrl:s.runUrl}:{}}));let _=Cs(h.counts,h.errored,r);if(Ze("check",!0)){let L=Yi();if(!L)ge("`check` is enabled but no `github-token` was provided; skipping the check run.");else{let D=X("check-name")||`terraform plan (${h.label})`,I=gi(h),O=await Vi({octokit:jo(L),owner:s.owner,repo:s.repo,headSha:s.headSha,name:D,conclusion:_.conclusion,title:I.title,summary:I.summary,text:I.text,detailsUrl:h.reportUrl||s.runUrl||""});O.url&&(Ne(`Check run ${O.action}: ${O.url}`),K("check-url",O.url))}}Af(h,n),_.conclusion==="failure"&&Ze("fail-step",!0)?Hn(_.reason):_.conclusion==="failure"&&ge(_.reason)}Rf().catch(e=>{Hn(Nn(e))});
