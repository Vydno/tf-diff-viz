#!/usr/bin/env node
import{spawn as Cc,spawnSync as Rc}from"node:child_process";import{mkdtempSync as Oc}from"node:fs";import{mkdir as fa,readFile as Ec,writeFile as ha}from"node:fs/promises";import{tmpdir as _c}from"node:os";import{extname as jc,join as mt,resolve as gt}from"node:path";import{pathToFileURL as Mc}from"node:url";var vt=["create","update","replace","delete","forget","read"],on=["touched","untouched","unplanned","deleted-create","deleted-unplanned","planned-other","incomplete","cut","other"];var Je=["create","update","replace","delete","forget"];function Ge(){return{create:0,update:0,replace:0,delete:0,forget:0,read:0,"no-op":0}}function kr(e,t){let n=Ge();for(let r of Object.keys(n))n[r]=e[r]+t[r];return n}function Ne(e){return e.create+e.update+e.replace+e.delete+e.forget}function sn(e){return e.delete+e.replace}function N(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}function pe(e,t){if(e===t)return!0;if(e===null||t===null||e===void 0||t===void 0||typeof e!=typeof t)return!1;if(Array.isArray(e)||Array.isArray(t))return!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length?!1:e.every((n,r)=>pe(n,t[r]));if(typeof e=="object"){let n=e,r=t,o=Object.keys(n),s=Object.keys(r);return o.length!==s.length?!1:o.every(a=>Object.hasOwn(r,a)&&pe(n[a],r[a]))}return!1}var wa=/^[A-Za-z_][A-Za-z0-9_]*$/;function J(e){let t="";for(let n of e)typeof n=="number"?t+=`[${n}]`:wa.test(n)?t+=t===""?n:`.${n}`:t+=`[${JSON.stringify(n)}]`;return t}function wt(e){return e.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80)||"workspace"}function $r(e,t){if(!t.has(e))return t.add(e),e;for(let n=2;;n++){let r=`${e}-${n}`;if(!t.has(r))return t.add(r),r}}function Ie(e){if(typeof e!="string"||e.length>2048)return;let t;try{t=new URL(e.trim())}catch{return}if(!(t.protocol!=="https:"&&t.protocol!=="http:")&&!(t.username||t.password))return t.href.replace(/[()<>[\]\s"'`]/g,n=>encodeURIComponent(n).replace(/[()']/g,r=>`%${r.charCodeAt(0).toString(16).toUpperCase()}`))}function Z(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function G(e,t){return e.length<=t?e:`${e.slice(0,Math.max(0,t-1))}\u2026`}var Pe=4*1024*1024,Ar=1e5,ya=2e3,dn=32,cn=1e5,yt=1024,an=256;function Re(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}var _r=/^[\p{ID_Start}_][\p{ID_Continue}-]*$/u;function xa(e){return e!==""&&e.length<=yt&&e.split(".").every(t=>_r.test(t))}function Sr(e,t){return t.has(e)?"module":e.startsWith("test.")?"test":xa(e)?"module":"odd"}function De(e){return e.split(".").map(t=>`module.${t}`).join(".")}var D=class extends Error{constructor(t){super(t),this.name="ModulesFileError"}},Tr=e=>JSON.stringify(e.length>80?`${e.slice(0,80)}\u2026`:e);function jr(e,t,{quote:n=!0}={}){let r;try{r=JSON.parse(e)}catch(i){throw new D(`${t} is not valid JSON${n?`: ${i.message}`:"."}`)}let o=Re(r)?r.Modules:void 0;if(!Array.isArray(o))throw new D(`${t} has no \`Modules\` array. Expected the .terraform/modules/modules.json that \`terraform init\` writes.`);if(o.length>Ar)throw new D(`${t} has ${o.length} entries; at most ${Ar} are read.`);let s=new Map,a=!1;return o.forEach((i,d)=>{let l=`${t}: entry ${d+1}`;if(!Re(i))throw new D(`${l} is not an object.`);let u=i.Key;if(typeof u!="string")throw new D(`${l} has no string \`Key\`.`);if(u===""){if(a)throw new D(`${t} has two entries for the root module (\`Key\` "").`);a=!0;return}if(u.length>yt)throw new D(`${l}: \`Key\` is longer than ${yt} characters.`);if(s.has(u))throw new D(n?`${t} has two entries for key ${Tr(u)}; terraform writes one per module.`:`${l} has the \`Key\` of an earlier entry; terraform writes one per module.`);let c=n?`${l} (${Tr(u)})`:l,p=i.Source;if(typeof p!="string")throw new D(`${c} has no string \`Source\`.`);if(p.length>4096)throw new D(`${c}: \`Source\` is longer than ${4096} characters.`);let f=i.Version;if(f!==void 0&&typeof f!="string")throw new D(`${c}: \`Version\` is not a string.`);if(f!==void 0&&f.length>an)throw new D(`${c}: \`Version\` is longer than ${an} characters.`);s.set(u,f?{source:p,version:f}:{source:p})}),s}function ka(e){let t={};for(let[n,r]of[["source","source"],["version_constraint","constraint"]]){let o=e[n];typeof o!="string"||o===""||(o.length>4096?t.long=!0:t[r]=o)}return t}function $a(e){let t=new Map,n=Re(e)?e.root_module:void 0;if(!Re(n))return{calls:t,present:!1,cut:!1,odd:0};let r=!1,o=0,s=[{module:n,key:"",depth:0}];for(;s.length>0;){let{module:a,key:i,depth:d}=s.pop(),l=Re(a)?a.module_calls:void 0;if(Re(l))for(let[u,c]of Object.entries(l)){if(!_r.test(u)||!Re(c)){o+=1;continue}let p=i===""?u:`${i}.${u}`;if(d+1>dn||t.size>=cn||p.length>yt){r=!0;continue}t.set(p,ka(c)),s.push({module:c.module,key:p,depth:d+1})}}return{calls:t,present:!0,cut:r,odd:o}}var Aa=/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/,Cr=/^[0-9A-Za-z](?:[0-9A-Za-z_-]{0,62}[0-9A-Za-z])?$/,Sa=/^[0-9a-z]{1,64}$/;function Ta(e){let[t,n,r]=e.split(":");if(r!==void 0||t===void 0||t.length>253||n!==void 0&&!/^[0-9]{1,5}$/.test(n))return!1;let o=t.split(".");return o.length>=2&&o.every(s=>Aa.test(s))}function Mr(e){let t=e.indexOf("//"),n=t===-1?e:e.slice(0,t),r=t===-1?void 0:e.slice(t+2);if(r==="")return;let o=n.split("/"),s;if(o.length===4&&(s=o.shift(),!Ta(s))||o.length!==3)return;let[a,i,d]=o;if(!(!Cr.test(a)||!Cr.test(i)||!Sa.test(d)))return{...s!==void 0?{host:s}:{},namespace:a,name:i,system:d,...r!==void 0?{subdir:r}:{}}}function xt(e){return e.startsWith("./")||e.startsWith("../")?"local":e.startsWith("git::")||e.startsWith("git@")||e.startsWith("github.com/")||e.startsWith("bitbucket.org/")?"git":Mr(e)?"registry":"other"}function Lr(e){let t=e.indexOf("?");return t===-1?void 0:{head:e.slice(0,t),args:e.slice(t+1).split("&")}}function kt(e){let t=Lr(e),n=t?t.args.filter(o=>o.startsWith("ref=")):[];if(n.length!==1)return;let r=n[0].slice(4);return r===""?void 0:r}function Ca(e,t){if(xt(e)!=="git"||xt(t)!=="git")return!1;let[n,r]=[kt(e),kt(t)];if(n===void 0||r===void 0||n===r)return!1;let o=s=>{let a=Lr(s);return`${a.head}?${a.args.map(i=>i.startsWith("ref=")?"ref=":i).join("&")}`};return o(e)===o(t)}var Rr="registry.terraform.io";function Nr(e){let t=e?.version;if(e===void 0||t===void 0||!ln(t))return;let n=Mr(e.source);if(!n||n.host!==Rr||n.subdir!==void 0)return;let r=[n.namespace,n.name,n.system,t.startsWith("v")?t.slice(1):t].map(encodeURIComponent).join("/");return Ie(`https://${Rr}/modules/${r}`)}var Ra=/^(?:0|[1-9][0-9]*)$/,Oa=/^(?:0|[1-9][0-9]*|[0-9]*[A-Za-z-][0-9A-Za-z-]*)$/,Ea=/^[0-9A-Za-z-]+$/;function ln(e){if(e.length>an)return;let t=e.startsWith("v")?e.slice(1):e,n,r=t.indexOf("+");if(r!==-1&&(n=t.slice(r+1),t=t.slice(0,r),!n.split(".").every(u=>Ea.test(u))))return;let o,s=t.indexOf("-");if(s!==-1&&(o=t.slice(s+1),t=t.slice(0,s),!o.split(".").every(u=>Oa.test(u))))return;let a=t.split(".");if(a.length!==3||!a.every(u=>Ra.test(u)))return;let[i,d,l]=a;return{major:i,minor:d,patch:l,...o!==void 0?{pre:o}:{},...n!==void 0?{build:n}:{}}}function _a(e,t){return e.length-t.length||(e<t?-1:e>t?1:0)}function ja(e,t){if(e===void 0||t===void 0)return;let[n,r]=[ln(e),ln(t)];if(!(!n||!r))for(let o of["major","minor","patch"]){let s=_a(r[o],n[o]);if(s!==0)return s>0?o:`${o}-down`}}var Or=/[\p{ID_Start}_][\p{ID_Continue}-]*/uy,Er=/[0-9]+/y;function un(e){if(e==="")return[];let t=[],n=0;for(;;){if(!e.startsWith("module.",n))return;n+=7,Or.lastIndex=n;let r=Or.exec(e)?.[0];if(r===void 0)return;if(t.push(r),n+=r.length,e[n]==="["){if(n+=1,e[n]==='"'){for(n+=1;n<e.length&&e[n]!=='"';)n+=e[n]==="\\"?2:1;if(e[n]!=='"')return;n+=1}else{Er.lastIndex=n;let o=Er.exec(e)?.[0];if(o===void 0)return;n+=o.length}if(e[n]!=="]")return;n+=1}if(n===e.length)return t;if(e[n]!==".")return;n+=1}}function Ma(){return{create:0,update:0,replace:0,delete:0,forget:0}}function Ir(e){return Je.reduce((t,n)=>t+e[n],0)}var Ye=class{root={children:new Map};values=new Map;constructor(t,n){for(let r of t){let o=this.root;for(let s of r.split(".")){let a=o.children.get(s);a||o.children.set(s,a={children:new Map}),o=a}o.value=n(r),this.values.set(r,o.value)}}walk(t,n){let r=this.root;for(let o of t){if(r=r.children.get(o),!r)return;r.value!==void 0&&n(r.value)}}};function La(e,t){let n=new Ye(e,Ma);for(let r of t){let o=r.action;if(!Je.includes(o)||r.module.length>=4096)continue;let s=un(r.module);s&&n.walk(s,a=>a[o]+=1)}return n.values}function pn(e){if(e.call?.source)return{text:e.call.source,from:"configuration"};if(e.installed?.source)return{text:e.installed.source,from:"modules.json"};if(e.base?.source)return{text:e.base.source,from:"base"}}function Na(e){let{installed:t,base:n}=e;return t?n?t.source!==n.source?Ca(n.source,t.source)&&t.version===n.version?"ref-changed":"source-changed":t.version===n.version?"same":"version-changed":"added":n&&!e.call?"removed":void 0}function Ia(e,t){for(let n=0;n<Math.min(e.length,t.length);n++)if(e[n]!==t[n])return e[n]<t[n]?-1:1;return e.length-t.length}var Pa=e=>!e.installed&&!e.call;function Da(e,t,n,r={total:0,baseOnly:0}){let o=e.map(c=>({row:c,names:c.key.split(".")})).sort((c,p)=>Ia(c.names,p.names)).map(({row:c})=>c),s=o.slice(0,ya),a=La(s.map(c=>c.key),n),i=s.map(c=>{let p=pn(c),f=p?xt(p.text):void 0,h=f==="git"?kt(p.text):void 0,b=t.base&&c.base&&xt(c.base.source)==="git"?kt(c.base.source):void 0,g=t.base?Na(c):void 0,x=g==="version-changed"?ja(c.base.version,c.installed.version):void 0;return{key:c.key,...c.installed?{installed:{...c.installed}}:{},...c.call?{call:{...c.call}}:{},...t.base&&c.base?{base:{...c.base}}:{},...f?{form:f}:{},...h!==void 0?{ref:h}:{},...b!==void 0?{baseRef:b}:{},...g?{status:g}:{},...x?{bump:x}:{},changing:a.get(c.key)}}),d=Math.max(o.length,r.total),l=t.base?o.filter(Pa).length:0,u=t.base?Math.min(Math.max(l,r.baseOnly),l+(d-o.length)):0;return{rows:i,total:d,...u>0?{baseOnly:u}:{},base:t.base,configuration:t.configuration,...t.configCut?{configCut:!0}:{},...t.oddCalls>0?{oddCalls:t.oddCalls}:{},...t.testEntries>0?{testEntries:t.testEntries}:{},...t.oddEntries>0?{oddEntries:t.oddEntries}:{}}}function Pr(e,t,n){let r=$a(e),o={test:0,odd:0,module:0},s=new Map;for(let[l,u]of t.manifest){let c=Sr(l,r.calls);o[c]+=1,c==="module"&&s.set(l,u)}let a=t.base&&new Map([...t.base].filter(([l])=>Sr(l,r.calls)==="module")),i=new Set([...s.keys(),...r.calls.keys(),...a?.keys()??[]]),d=[];for(let l of i){let u=s.get(l),c=r.calls.get(l),p=a?.get(l);d.push({key:l,...u?{installed:u}:{},...c?{call:c}:{},...p?{base:p}:{}})}return Da(d,{base:a!==void 0,configuration:r.present,configCut:r.cut,oddCalls:r.odd,testEntries:o.test,oddEntries:o.odd},n)}import{constants as Dr}from"node:fs";import{open as Ba}from"node:fs/promises";async function fn(e,t){let n=await Ba(e,Dr.O_RDONLY|(Dr.O_NONBLOCK??0)).catch(r=>{throw r.code==="ENOENT"?new D(`${t}: file not found: ${e}`):r.code==="EACCES"?new D(`${t}: cannot read ${e} (permission denied).`):new D(`${t}: cannot open ${e}: ${r.message}`)});try{let r=await n.stat();if(!r.isFile())throw new D(`${t}: ${e} is not a file.`);if(r.size>Pe)throw new D(`${t}: ${e} is ${r.size} bytes; a modules.json is read only up to ${Pe} bytes (4 MiB).`);let o=Buffer.alloc(Pe+1),s=0;for(;;){let{bytesRead:a}=await n.read(o,s,o.length-s,s);if(a===0)break;if(s+=a,s>Pe)throw new D(`${t}: ${e} is larger than ${Pe} bytes (4 MiB), the most a modules.json is read up to.`)}return jr(o.toString("utf8",0,s),`${t} (${e})`)}catch(r){throw r instanceof D?r:new D(`${t}: cannot read ${e}: ${r.message}`)}finally{await n.close()}}var Ua=12,Fa=500;function fe(e,t){return e===!0?!0:e===!1||e===null||e===void 0?!1:Array.isArray(e)?typeof t=="number"?e[t]??!1:!1:N(e)&&Object.hasOwn(e,String(t))?e[String(t)]:!1}var Ha=64;function Q(e,t=0){return e===!0?!0:e===!1||e===null||e===void 0?!1:t>=Ha?!0:Array.isArray(e)?e.some(n=>Q(n,t+1)):N(e)?Object.values(e).some(n=>Q(n,t+1)):!1}function Br(e){return N(e)||Array.isArray(e)}function Wa(e,t){let n=e===void 0,r=t===void 0;return n&&!r?"add":!n&&r?"remove":"update"}function Va(e,t){return t.some(n=>{if(n.length===0)return!1;let r=Math.min(n.length,e.length);for(let o=0;o<r;o++)if(String(n[o])!==String(e[o]))return!1;return!0})}function $t(e,t,n,r,o,s={}){let a=s.replacePaths??[],i=s.maxDepth??Ua,d=s.maxAttrs??Fa,l=s.showSensitive===!0,u=[],c=!1,p=(k,y,S,E,v,M,I)=>{if(u.length>=d){c=!0;return}let W=Q(M),V=Q(I),j=!E&&Q(v);u.push({path:J(k),segments:[...k],kind:E?y===void 0?"add":"update":Wa(y,S),before:W&&!l?void 0:y,after:E||V&&!l?void 0:S,beforeSensitive:W,afterSensitive:V,unknown:E,...j?{partlyUnknown:!0}:{},forcesReplacement:Va(k,a),...l&&(W||V)?{unmasked:!0}:{}})},f=(k,y,S,E,v,M,I)=>{if(c)return;let W=E===!0,V=v===!0,j=M===!0;if(W){p(k,y,S,!0,E,v,M);return}if(V||j){pe(y,S)||p(k,y,S,!1,E,v,M);return}if(!Br(y)&&!Br(S)||I>=i){pe(y,S)||p(k,y,S,!1,E,v,M);return}let X=Array.isArray(y),ie=Array.isArray(S),U=N(y),A=N(S),O=(X||y==null)&&(ie||S==null)&&(X||ie),R=(U||y==null)&&(A||S==null)&&(U||A);if(O){let _=X?y:[],L=ie?S:[],K=Math.max(_.length,L.length);for(let T=0;T<K;T++){if(c)return;f([...k,T],T<_.length?_[T]:void 0,T<L.length?L[T]:void 0,fe(E,T),fe(v,T),fe(M,T),I+1)}return}if(R){let _=U?y:{},L=A?S:{},K=new Set([...Object.keys(_),...Object.keys(L)]);if(N(E))for(let T of Object.keys(E))K.add(T);for(let T of[...K].sort()){if(c)return;f([...k,T],Object.hasOwn(_,T)?_[T]:void 0,Object.hasOwn(L,T)?L[T]:void 0,fe(E,T),fe(v,T),fe(M,T),I+1)}return}pe(y,S)||p(k,y,S,!1,E,v,M)},h=N(e)?e:{},b=N(t)?t:{},g=new Set([...Object.keys(h),...Object.keys(b)]);if(N(n))for(let k of Object.keys(n))g.add(k);let x=0,m=[];for(let k of[...g].sort()){let y=u.length;f([k],Object.hasOwn(h,k)?h[k]:void 0,Object.hasOwn(b,k)?b[k]:void 0,fe(n,k),fe(r,k),fe(o,k),1),u.length===y&&!c&&(x++,m.length<50&&m.push(k))}return{attrs:u,unchangedCount:x,unchangedPaths:m,truncated:c}}var qa=typeof TF_DIFF_VIZ_LOCALE>"u"?void 0:TF_DIFF_VIZ_LOCALE;function le(e,t){return e.localeCompare(t,qa)}function gn(e){return e.length<4096}function mn(e){let t=new Map,n=new Set;for(let r of e)if(!(r.mode!=="managed"||!gn(r.address))){if(r.deposed!==void 0){n.add(r.address);continue}t.set(r.address,t.has(r.address)?null:r)}return{byAddress:t,deposed:n}}function bn(e,t){return gn(t)?e.byAddress.get(t):void 0}function At(e){return e.segments.length>0&&J(e.segments)===e.path}var Ur=e=>JSON.stringify(e);function vn(e,t){let n=t.get(e);if(n)return n;let r={root:{next:new Map},exact:new Map,unread:0,partial:e.attrsTruncated};for(let o of e.attrs){if(!At(o)){r.unread+=1,r.partial=!0;continue}let s=r.root;for(let i of o.segments){let d=String(i),l=s.next.get(d);l||(l={next:new Map},s.next.set(d,l)),s=l}s.end=o.path;let a=Ur(o.segments);r.exact.set(a,r.exact.has(a)?null:o)}return t.set(e,r),r}function Fr(e,t){let n=e.root,r;for(let o of t){n.end!==void 0&&(r=n.end);let s=n.next.get(String(o));if(!s)return r;n=s}return!0}function zr(e){return e.action==="delete"?"deleted-unplanned":"unplanned"}function Ka(e,t,n,r){if(e.mode!=="managed"||e.deposed!==void 0||e.action!=="update"&&e.action!=="delete"||!gn(e.address))return"other";let o=bn(t,e.address);if(o===null)return"other";if(o===void 0)return t.deposed.has(e.address)?"other":n(e)==="cut"?"cut":zr(e);if(o.action==="no-op")return zr(e);if(e.action==="delete")return o.action==="create"?"deleted-create":"planned-other";if(o.action!=="update"&&o.action!=="replace")return"planned-other";if(e.attrs.length===0)return"other";let s=vn(o,r),a=s.partial||e.attrsTruncated;for(let i of e.attrs){if(!At(i)){a=!0;continue}if(Fr(s,i.segments)!==void 0)return"touched"}return a?"incomplete":"untouched"}var Ja=64;function hn(e,t,n=0){if(n>=Ja)return!1;if(e===null||t===null)return e===t;if(typeof e=="number"||typeof t=="number")return typeof e=="number"&&typeof t=="number"&&Number.isSafeInteger(e)&&e===t;if(typeof e!="object"||typeof t!="object")return e===t;if(Array.isArray(e)||Array.isArray(t)){if(!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length)return!1;for(let o=0;o<e.length;o++)if(!hn(e[o],t[o],n+1))return!1;return!0}let r=Object.keys(e);if(r.length!==Object.keys(t).length)return!1;for(let o of r)if(!Object.hasOwn(t,o)||!hn(e[o],t[o],n+1))return!1;return!0}function Ga(e,t){if(e.beforeSensitive||e.unknown||e.partlyUnknown===!0||t.afterSensitive||t.unknown||t.partlyUnknown===!0)return!1;let n=e.before,r=t.after;return n===void 0!=(e.kind==="add")||r===void 0!=(t.kind==="remove")?!1:n===void 0||r===void 0?n===r:hn(n,r)}function Hr(e,t,n){let r=vn(t,n),o=[],s=[],a=new Map,i=[];for(let d of e.attrs){if(!At(d))continue;let l=Fr(r,d.segments);if(l===void 0)continue;if(l!==!0){let c=a.get(l);c||(c=[],a.set(l,c),s.push({path:l,attrs:c})),c.push(d);continue}o.push(d);let u=r.exact.get(Ur(d.segments));u&&Ga(d,u)&&i.push(d)}return{changed:o,held:s,restored:i}}function Wr(e,t,n){return{driftCut:e.attrsTruncated,plannedCut:t.attrsTruncated,driftUnread:e.attrs.filter(r=>!At(r)).length,plannedUnread:vn(t,n).unread}}function Vr(e,t,n){let r=mn(t),o=new Map;return e.map(s=>Ka(s,r,n,o))}var Ya=/(secret|password|passwd|token|credential|private|auth|api[_-]?key|access[_-]?key|client[_-]?secret|session|signature|certificate)/i,Xa=200;function Za(e,t){if(Ya.test(e))return{name:e,redacted:!0,computed:!1};if(N(t)){let n=t;if(Object.hasOwn(n,"constant_value")){let r=n.constant_value,o=typeof r=="string"?r:JSON.stringify(r);return o!==void 0&&o.length>Xa?{name:e,redacted:!1,computed:!0}:{name:e,redacted:!1,computed:!1,value:r??null}}if(Array.isArray(n.references)&&n.references.length>0)return{name:e,redacted:!1,computed:!0,references:n.references}}return{name:e,redacted:!1,computed:!0}}function qr(e,t,n){if(e){for(let r of e.resources??[])!r.address||!r.provider_config_key||n.set(`${t}${r.address}`,r.provider_config_key);for(let[r,o]of Object.entries(e.module_calls??{}))qr(o?.module,`${t}module.${r}.`,n)}}function Qa(e){return e.replace(/\[[^\]]*\]$/,"")}function ei(e,t){return t?`${e}.${t}`:e}function Kr(e,t){let n=N(e)?e:{},r=n.provider_config??{},o=t,s=new Map;for(let[d,l]of Object.entries(r)){let u=l.name??d.split(":").pop()?.split(".")[0]??d,c={key:d,name:u,label:ei(u,l.alias),fullName:l.full_name??"",module:l.module_address??"",settings:Object.entries(l.expressions??{}).map(([p,f])=>Za(p,f)).sort((p,f)=>le(p.name,f.name)),resourceCount:0,changeCount:0,inferred:!1};l.alias&&(c.alias=l.alias),l.version_constraint&&(c.versionConstraint=l.version_constraint),s.set(d,c)}let a=new Map;qr(n.root_module,"",a);let i=d=>{for(let[l,u]of s)if(u.name===d&&!u.alias&&u.module==="")return l;for(let[l,u]of s)if(u.name===d)return l};for(let d of o){let l=d.address;if(!l)continue;let u=(d.provider_name??"").split("/").pop()??"",c=a.get(Qa(l)),p=c&&s.has(c)?c:void 0;p??=i(u),p===void 0&&(p=u||"(unknown)",s.has(p)||s.set(p,{key:p,name:u||"(unknown)",label:u||"(unknown)",fullName:d.provider_name??"",module:"",settings:[],resourceCount:0,changeCount:0,inferred:!0}));let f=s.get(p);!f.fullName&&d.provider_name&&(f.fullName=d.provider_name),f.resourceCount+=1;let h=d.change?.actions??[];h.length===0||h.length===1&&h[0]==="no-op"||(f.changeCount+=1)}return[...s.values()].sort((d,l)=>l.changeCount-d.changeCount||le(d.module,l.module)||le(d.label,l.label))}import{createHash as Jr}from"node:crypto";function wn(e){return Buffer.byteLength(e,"utf8")}function Gr(e){return Jr("sha256").update(e,"utf8").digest("hex")}function St(e){return Jr("sha256").update(e,"utf8").digest("base64")}var Ct=5,Xe=2,yn=1e6,Zr=50,ti=500,ni=100,ri=64,oi=256;function Qr(e,t){let n=(e??"").trim();if(n==="")return Ct;let r=/^\d{1,16}$/.test(n)?Number(n):NaN;if(r===0||r>=Xe&&r<=yn)return r;throw new Error(`${t} must be 0 (off) or a whole number from ${Xe} to ${yn}, got "${e??""}".`)}function eo(e){return e===0?0:typeof e=="number"&&Number.isSafeInteger(e)&&e>=Xe&&e<=yn?e:Ct}function Tt(e,t=0){if(t>=ri)return;if(e===null||typeof e!="object")return JSON.stringify(e);let n=[];if(Array.isArray(e)){for(let r of e){let o=Tt(r??null,t+1);if(o===void 0)return;n.push(o)}return`[${n.join(",")}]`}for(let r of Object.keys(e).sort()){let o=e[r];if(o===void 0)continue;let s=Tt(o,t+1);if(s===void 0)return;n.push(`${JSON.stringify(r)}:${s}`)}return`{${n.join(",")}}`}var Yr="-";function xn(e){let t=e.before===void 0?Yr:Tt(e.before),n=e.after===void 0?Yr:Tt(e.after);if(t===void 0||n===void 0)return;let r=`${JSON.stringify(e.path)}${e.kind}
${t}
${n}`;return r.length<=oi?`=${r}`:`#${St(r)}`}function to(e){return e.action==="update"||e.action==="replace"}function no(e){return!e.beforeSensitive&&!e.afterSensitive&&!e.unknown&&e.partlyUnknown!==!0&&!e.forcesReplacement}function kn(e,t){return e<t?-1:e>t?1:0}function Xr(e,t){for(let n=0;n<e.length;n++){let r=e[n];if(to(r))for(let o of r.attrs)no(o)&&t(n,o)}}function ro(e,t){if(!(t>=Xe))return[];let n=new Map;Xr(e,(s,a)=>{let i=n.get(a.path);i?i.last!==s&&(i.count+=1,i.last=s):n.set(a.path,{count:1,last:s})});let r=new Map;Xr(e,(s,a)=>{if((n.get(a.path)?.count??0)<t)return;let i=xn(a);if(i===void 0)return;let d=r.get(i);d?d.members[d.members.length-1]!==s&&d.members.push(s):r.set(i,{attr:a,members:[s]})});let o=[];for(let s of r.values())s.members.length>=t&&o.push(s);return o.sort((s,a)=>a.members.length-s.members.length||kn(s.attr.path,a.attr.path)||kn(s.attr.kind,a.attr.kind)||s.members[0]-a.members[0]),o.slice(0,Zr).map(s=>si(s,e))}function si(e,t){let n=new Set;for(let r of e.members)n.add(t[r].module);return{path:e.attr.path,kind:e.attr.kind,before:e.attr.before,after:e.attr.after,addresses:e.members.slice(0,ti).map(r=>t[r].address),modules:[...n].sort(kn).slice(0,ni),resourceCount:e.members.length,moduleCount:n.size}}function oo(e,t){let n=new Map,r=new Set,o=t.slice(0,Zr);o.forEach((l,u)=>{let c=xn(l);c===void 0||n.has(c)||(n.set(c,u),r.add(l.path))});let s=o.map(()=>[]),a=[];for(let l=0;l<e.length;l++){let u=e[l],c;to(u)&&u.attrs.forEach((p,f)=>{if(!r.has(p.path)||!no(p))return;let h=xn(p),b=h===void 0?void 0:n.get(h);if(b===void 0)return;c??=new Array(u.attrs.length).fill(-1),c[f]=b;let g=s[b];g[g.length-1]!==l&&g.push(l)}),a.push(c)}let i=new Map,d=[];return o.forEach((l,u)=>{let c=s[u];c.length<Xe||(i.set(u,d.length),d.push({change:l,members:c}))}),{patterns:d,rows:a.map(l=>{if(!l)return;let u=l.map(c=>i.get(c)??-1);return u.some(c=>c>=0)?u:void 0})}}var An=64;function Ot(e){if(e.length<=256)return e;let t=255,n=e.charCodeAt(t-1);return n>=55296&&n<=56319&&t--,`${e.slice(0,t)}\u2026`}function ze(e){let t=[[e,0]];for(;t.length>0;){let[n,r]=t.pop();if(n===null||typeof n!="object")continue;if(r>=64)return!0;let o=Array.isArray(n)?n:Object.values(n);for(let s of o)s!==null&&typeof s=="object"&&t.push([s,r+1])}return!1}var ao=1e4,ai=/^[\x20\x21\x23-\x5b\x5d-\x7e]*$/;function io(e){if(ai.test(e))return e.length+2;let t=2;for(let n=0;n<e.length;n++){let r=e.charCodeAt(n);if(r===34||r===92)t+=2;else if(r<32)t+=r===8||r===9||r===10||r===12||r===13?2:6;else if(r<128)t+=1;else if(r<2048)t+=2;else if(r>=55296&&r<=56319){let o=n+1<e.length?e.charCodeAt(n+1):0;o>=56320&&o<=57343?(t+=4,n++):t+=6}else r>=56320&&r<=57343?t+=6:t+=3}return t}function Ue(e){let t=0,n=[e];for(;n.length>0;){let r=n.pop();if(r===null)t+=4;else if(typeof r=="string")t+=io(r);else if(typeof r=="number")t+=String(r).length;else if(typeof r=="boolean")t+=r?4:5;else if(Array.isArray(r)){t+=2+Math.max(0,r.length-1);for(let o=r.length-1;o>=0;o--)n.push(r[o])}else{let o=Object.keys(r);t+=2+Math.max(0,o.length-1)+o.length;for(let s of o)t+=io(s),n.push(r[s])}}return t}function oe(e){return e===null?"null":Array.isArray(e)?"array":typeof e=="object"?"object":typeof e=="boolean"?"bool":typeof e=="number"?"number":"string"}function Sn(e){if(Array.isArray(e))return e.length;if(e!==null&&typeof e=="object")return Object.keys(e).length}function lo(e){let t=String(e);return e<1e3&&e>-1e3?t:t.replace(/\B(?=(\d{3})+(?!\d))/g,",")}function F(e,t){return`${lo(e)} ${t}${e===1?"":"s"}`}var $n={object:"JSON object",array:"JSON array",string:"JSON string",number:"JSON number",bool:"JSON boolean",null:"JSON null"};function Ze(e,t){return e==="object"&&t!==void 0?`${$n.object} \xB7 ${F(t,"key")}`:e==="array"&&t!==void 0?`${$n.array} \xB7 ${F(t,"item")}`:$n[e]}function Qe(e){return Ze(oe(e),Sn(e))}var ii=/^[A-Za-z_][A-Za-z0-9_-]*$/,li=new Set(["string","number","bool","dynamic"]),Rt=class extends Error{},Oe=class extends Error{};function et(e,t=512){let n=[],r=0,o=a=>{if(n.push(a),r+=a.length,r>t)throw new Rt},s=(a,i)=>{if(i>An)throw new Oe;if(typeof a=="string"){if(!li.has(a))throw new Oe;o(a);return}if(!Array.isArray(a)||typeof a[0]!="string")throw new Oe;let[d,l]=a;if((d==="list"||d==="set"||d==="map")&&a.length===2){o(`${d}(`),s(l,i+1),o(")");return}if(d==="tuple"&&a.length===2&&Array.isArray(l)){o("tuple(["),l.forEach((u,c)=>{c>0&&o(", "),s(u,i+1)}),o("])");return}if(d==="object"&&(a.length===2||a.length===3)&&l!==null&&typeof l=="object"&&!Array.isArray(l)){let u=Object.keys(l);if(u.length===0){o("object({})");return}o("object({ "),u.forEach((c,p)=>{p>0&&o(", "),o(`${ii.test(c)?c:JSON.stringify(c)} = `),s(l[c],i+1)}),o(" })");return}throw new Oe};try{s(e,1)}catch(a){if(a instanceof Rt)return G(n.join(""),t);if(a instanceof Oe)return;throw a}return n.join("")}function co(e){let t="",n=0;for(;n<e.length;){let r=e.startsWith("object(",n)?"object":e.startsWith("tuple(",n)?"tuple":"";if(r===""){t+=e[n],n++;continue}t+=r;let o=0,s=n+r.length;for(;s<e.length;s++){let a=e[s];if(a==='"')for(s++;s<e.length&&e[s]!=='"';s++)e[s]==="\\"&&s++;else if(a==="("||a==="{"||a==="[")o++;else if((a===")"||a==="}"||a==="]")&&(o--,o===0))break}if(s>=e.length)return`${t}\u2026`;n=s+1}return t}function uo(e){let t=0,n=(o,s)=>{if(o===!0)return!0;if(s>An||o===null||typeof o!="object")return!1;let a=Array.isArray(o)?o:Object.values(o);for(let i of a)if(++t>ao*2||n(i,s+1))return!0;return!1},r=(o,s)=>{if(o===!0)return!0;if(o===null||typeof o!="object")return;if(s>=An||t>=ao)return n(o,s)?!0:void 0;if(t++,Array.isArray(o)){let d=[],l=-1;for(let u=0;u<o.length;u++){let c=r(o[u],s+1);d.push(c??!1),c!==void 0&&(l=u)}return l===-1?void 0:d.slice(0,l+1)}let a=Object.create(null),i=!1;for(let d of Object.keys(o)){let l=r(o[d],s+1);l!==void 0&&(a[d]=l,i=!0)}return i?{...a}:void 0};return r(e,0)}var Ee=class extends Error{};function Cn(e){let t=e??[];if(t.length===0||t.length===1&&t[0]==="no-op")return{action:"no-op",createBeforeDestroy:!1};if(t.length===1){let o=t[0];if(o==="create"||o==="read"||o==="update"||o==="delete"||o==="forget")return{action:o,createBeforeDestroy:!1}}let n=t.includes("create"),r=t.includes("delete");return n&&r?{action:"replace",createBeforeDestroy:t[0]==="create"}:r?{action:"delete",createBeforeDestroy:!1}:n?{action:"create",createBeforeDestroy:!1}:t.includes("forget")?{action:"forget",createBeforeDestroy:!1}:{action:"update",createBeforeDestroy:!1}}function ci(e){if(!e)return"";let t=e.split("/");return t[t.length-1]??""}function po(e,t,n){let r=e.change??{},{action:o,createBeforeDestroy:s}=Cn(r.actions),{attrs:a,unchangedCount:i,unchangedPaths:d,truncated:l}=$t(r.before,r.after,r.after_unknown,r.before_sensitive,r.after_sensitive,{replacePaths:r.replace_paths??[],maxAttrs:t,...n?{showSensitive:n}:{}}),u=e.module_address??"",c={address:e.address??"(unknown)",module:u,type:e.type??"",name:e.name??"",mode:e.mode==="data"?"data":"managed",provider:ci(e.provider_name),action:o,createBeforeDestroy:s,attrs:a,unchangedCount:i,unchangedPaths:d,attrsTruncated:l,forcesReplacementPaths:a.filter(p=>p.forcesReplacement).map(p=>p.path)};return e.index!==void 0&&(c.index=e.index),e.action_reason&&(c.actionReason=e.action_reason),e.previous_address&&e.previous_address!==e.address&&(c.previousAddress=e.previous_address),r.importing?.id&&(c.importId=r.importing.id),e.deposed&&(c.deposed=e.deposed),c}function fo(e,t){if(!N(e)||!Object.hasOwn(e,t))return;let n=e[t];return N(n)?n:void 0}function ui(e,t,n,r){let{action:o}=Cn(t.actions),s=Q(t.before_sensitive)||Q(t.after_sensitive)||n.planned?.sensitive===!0||n.prior?.sensitive===!0,a=s&&!r,i=t.after_unknown===!0,d={name:Ot(e),action:o,before:a?void 0:t.before,after:a||i?void 0:t.after,sensitive:s,unknown:i};if(a)return d;s&&(d.unmasked=!0);let l=et(n.planned?.type,512),u=et(n.prior?.type,512);if(l&&(d.type=l),u&&(d.priorType=u),(ze(d.before)||ze(d.after))&&(d.tooDeep=!0),!i){let c=uo(t.after_unknown);c!==void 0&&(d.afterUnknown=c)}return d}function pi(e,t,n,r){let o=Q(t.before_sensitive)||Q(t.after_sensitive)||n.planned?.sensitive===!0||n.prior?.sensitive===!0;if(o&&!r)return{name:Ot(e),sensitive:!0};let s={name:Ot(e),sensitive:o};o&&(s.unmasked=!0);let a=et(n.planned?.type,512)??et(n.prior?.type,512);if(a&&(s.type=a),t.after_unknown===!0||Q(t.after_unknown))return s;let i=t.after!==void 0?t.after:t.before;if(i===void 0)return s;s.kind=oe(i);let d=Sn(i);return d!==void 0&&(s.count=d),s.size=Ue(i),s}var ho={delete:0,replace:1,forget:2,update:3,create:4,read:5,"no-op":6};function go(e,t){let n=ho[e.action]-ho[t.action];return n!==0?n:le(e.address,t.address)}function Rn(e,t){if(!N(e))throw new Ee("Plan JSON root is not an object.");let n=e;if(!Array.isArray(n.resource_changes))throw n.values!==void 0?new Ee("This file looks like terraform state, not a plan. Run `terraform show -json <planfile>` against a saved plan (`terraform plan -out=tfplan`), not `terraform show -json` with no argument."):new Ee("Plan JSON has no `resource_changes` array. Expected the output of `terraform show -json <planfile>`.");let r=t.maxAttrsPerResource??500,o=t.maxResources??2e3,s=t.includeDataSources??!1,a=eo(t.repeatThreshold??Ct),i=t.showSensitive===!0,d=Ge(),l=[],u=[];for(let m of n.resource_changes){let k=po(m,r,i);d[k.action]+=1,k.action!=="no-op"&&(k.mode==="data"||k.action==="read"?u.push(k):l.push(k))}l.sort(go),u.sort(go);let c=l.slice(0,o),p=u.slice(0,o),f=[];if((t.includeDrift??!0)&&Array.isArray(n.resource_drift)){for(let y of n.resource_drift){let S=po(y,r,i);S.action!=="no-op"&&f.push(S)}let m=new Set(l.slice(c.length).map(y=>y.address)),k=Vr(f,c,y=>m.has(y.address)?"cut":"unplanned");f.forEach((y,S)=>y.outcome=k[S])}let h=[],b=[];if(N(n.output_changes)){let m=N(n.planned_values)?n.planned_values.outputs:void 0,k=N(n.prior_state)&&N(n.prior_state.values)?n.prior_state.values.outputs:void 0;for(let[y,S]of Object.entries(n.output_changes)){let E=N(S)?S:{},v={planned:fo(m,y),prior:fo(k,y)};if(Cn(E.actions).action==="no-op"){b.push(pi(y,E,v,i));continue}h.push(ui(y,E,v,i))}h.sort((y,S)=>le(y.name,S.name)),b.sort((y,S)=>le(y.name,S.name))}let g=(t.now??(()=>new Date))(),x={schema:2,label:t.label,slug:t.slug??wt(t.label),terraformVersion:n.terraform_version??"unknown",formatVersion:n.format_version??"unknown",generatedAt:g.toISOString(),errored:n.errored===!0,counts:d,resources:c,dataReads:p,repeated:ro(c,a),repeatThreshold:a,drift:f,outputs:h,providers:Kr(n.configuration,n.resource_changes),meta:t.meta??{}};return b.length>0&&(x.unchangedOutputs={total:b.length,outputs:b.slice(0,2e3)}),s&&(x.dataReadsInMarkdown=!0),t.directory&&(x.directory=t.directory),t.workspace&&(x.workspace=t.workspace),i&&(x.unmasked=!0),n.timestamp&&(x.planTimestamp=n.timestamp),l.length>c.length&&(x.resourcesTruncated={shown:c.length,total:l.length}),t.modules&&(x.modules=Pr(n.configuration,t.modules,c)),x}var On="tf-diff-viz:review:",fi=/^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/,hi=/^[0-9a-f]{7,64}$/i,gi=/^[A-Za-z0-9._-]{1,100}$/,mi=16;function _t(e){return Gr(e).slice(0,mi)}function mo(e){return _t(JSON.stringify(e))}function bo(e){return _t(e.map(t=>JSON.stringify(t)??"null").join(""))}var jt=class{constructor(t){this.from=t}from;marks=new Map;storageKey;mark(t,n){let r=this.from?this.from.marks.get(t):n();if(r===void 0)throw new Error("A card of the unmasked report is not in the masked one.");return this.marks.set(t,r),r}key(t){let n=this.from?this.from.storageKey:t();if(n===void 0)throw new Error("A workspace of the unmasked report has no review key in the masked one.");return this.storageKey=n,n}};function vo(e,t,n){let r=typeof e.repo=="string"&&fi.test(e.repo)&&typeof e.sha=="string"&&hi.test(e.sha),o=r?e.repo:"~",s=r?e.sha.toLowerCase():`~${_t(n())}`,a=gi.test(t)?t:`~${_t(t)}`;return`${On}${o}:${s}:${a}`}var tt=["terraform","github","aws"],Fe="github",xo={terraform:"Terraform",github:"GitHub",aws:"AWS"};function ko(e){let t=(e??"").trim().toLowerCase();if(t==="")return Fe;if(tt.includes(t))return t;throw new Error(`Invalid theme "${e}". Expected one of: ${tt.join(", ")}.`)}var $o='ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',Ao='-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif',So={"font-ui":Ao,"font-mono":$o,bg:"#ffffff","bg-sunken":"#fafafa",surface:"#ffffff","surface-alt":"#f1f2f3",border:"#dedfe3","border-strong":"#b1b2b7",text:"#0c0c0e","text-muted":"#3b3d45","text-faint":"#656a76",accent:"#1060ff","accent-contrast":"#ffffff",focus:"#1060ff",link:"#1060ff",create:"#00781e",update:"#9e4b00",delete:"#c00005",replace:"#911ced",read:"#0c56e9",forget:"#656a76","create-bg":"#f2fbf6",ok:"#00781e","ok-bg":"#f2fbf6","update-bg":"#fff9e8","delete-bg":"#fff5f5","replace-bg":"#f9f2ff","read-bg":"#f2f8ff","forget-bg":"#f1f2f3","rep-bg":"#fafafa","rep-border":"#b1b2b7","topbar-bg":"#0c0c0e","topbar-text":"#efeff1","topbar-muted":"#b2b6bd","topbar-border":"#3b3d45","topbar-link":"#8ac5ff",mark:"#a067da",shadow:"0 1px 1px rgba(101, 106, 118, 0.05), 0 2px 2px rgba(101, 106, 118, 0.05)",radius:"6px","radius-sm":"5px","radius-btn":"5px"},bi={...So,bg:"#15181e","bg-sunken":"#0d0e12",surface:"#15181e","surface-alt":"#1e2128",border:"#373a42","border-strong":"#656a76",text:"#efeff1","text-muted":"#c2c5cb","text-faint":"#8c909c",accent:"#2b89ff","accent-contrast":"#0d0e12",focus:"#2b89ff",link:"#6aa9ff",create:"#4cc45a",update:"#f0a030",delete:"#ff6b70",replace:"#c18bff",read:"#6aa9ff",forget:"#8c909c","create-bg":"rgba(76, 196, 90, 0.12)",ok:"#4cc45a","ok-bg":"rgba(76, 196, 90, 0.06)","update-bg":"rgba(240, 160, 48, 0.12)","delete-bg":"rgba(255, 107, 112, 0.12)","replace-bg":"rgba(193, 139, 255, 0.12)","read-bg":"rgba(106, 169, 255, 0.12)","forget-bg":"rgba(140, 144, 156, 0.16)","rep-bg":"#0d0e12","rep-border":"#656a76","topbar-bg":"#000000","topbar-border":"#373a42","topbar-link":"#6aa9ff",shadow:"0 1px 2px rgba(0, 0, 0, 0.5)"},To={"font-ui":Ao,"font-mono":$o,bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f6f8fa",border:"#d1d9e0","border-strong":"#818b98",text:"#1f2328","text-muted":"#59636e","text-faint":"#6e7781",accent:"#0969da","accent-contrast":"#ffffff",focus:"#0969da",link:"#0969da",create:"#1a7f37",update:"#9a6700",delete:"#d1242f",replace:"#8250df",read:"#0969da",forget:"#59636e","create-bg":"#dafbe1",ok:"#1a7f37","ok-bg":"#dafbe1","update-bg":"#fff8c5","delete-bg":"#ffebe9","replace-bg":"#fbefff","read-bg":"#ddf4ff","forget-bg":"#f6f8fa","rep-bg":"#f6f8fa","rep-border":"#afb8c1","topbar-bg":"#f6f8fa","topbar-text":"#1f2328","topbar-muted":"#59636e","topbar-border":"#d1d9e0","topbar-link":"#0969da",mark:"#1f2328",shadow:"0 1px 0 rgba(31, 35, 40, 0.04)",radius:"6px","radius-sm":"6px","radius-btn":"6px"},vi={...To,bg:"#0d1117","bg-sunken":"#0d1117",surface:"#0d1117","surface-alt":"#151b23",border:"#3d444d","border-strong":"#656c76",text:"#f0f6fc","text-muted":"#9198a1","text-faint":"#7d8590",accent:"#4493f8",focus:"#1f6feb",link:"#4493f8",create:"#3fb950",update:"#d29922",delete:"#f85149",replace:"#ab7df8",read:"#4493f8",forget:"#9198a1","create-bg":"rgba(46, 160, 67, 0.15)",ok:"#3fb950","ok-bg":"rgba(46, 160, 67, 0.15)","update-bg":"rgba(187, 128, 9, 0.15)","delete-bg":"rgba(248, 81, 73, 0.15)","replace-bg":"rgba(171, 125, 248, 0.15)","read-bg":"rgba(56, 139, 253, 0.15)","forget-bg":"rgba(101, 108, 118, 0.2)","rep-bg":"#010409","rep-border":"#3d444d","topbar-bg":"#010409","topbar-text":"#f0f6fc","topbar-muted":"#9198a1","topbar-border":"#3d444d","topbar-link":"#4493f8",mark:"#f0f6fc",shadow:"0 0 0 transparent"},Co={"font-ui":'"Amazon Ember", "Open Sans", "Helvetica Neue", Roboto, Arial, sans-serif',"font-mono":'Monaco, Menlo, Consolas, "Courier Prime", Courier, "Courier New", monospace',bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f9f9fa",border:"#c6c6cd","border-strong":"#8c8c94",text:"#0f141a","text-muted":"#424650","text-faint":"#656871",accent:"#006ce0","accent-contrast":"#ffffff",focus:"#006ce0",link:"#006ce0",create:"#00802f",update:"#855900",delete:"#db0000",replace:"#7300e5",read:"#006ce0",forget:"#656871","create-bg":"#effff1",ok:"#00802f","ok-bg":"#effff1","update-bg":"#fffef0","delete-bg":"#fff5f5","replace-bg":"#f7f0ff","read-bg":"#f0fbff","forget-bg":"#f3f3f7","rep-bg":"#f6f6f9","rep-border":"#b4b4bb","topbar-bg":"#161d26","topbar-text":"#dedee3","topbar-muted":"#a4a4ad","topbar-border":"#424650","topbar-link":"#75cfff",mark:"#ff9900",shadow:"0 0 0 transparent",radius:"16px","radius-sm":"8px","radius-btn":"20px"},wi={...Co,bg:"#161d26","bg-sunken":"#161d26",surface:"#161d26","surface-alt":"#1b232d",border:"#424650","border-strong":"#656871",text:"#dedee3","text-muted":"#c6c6cd","text-faint":"#8c8c94",accent:"#42b4ff","accent-contrast":"#0f141a",focus:"#42b4ff",link:"#42b4ff",create:"#2bb534",update:"#fbd332",delete:"#ff7a7a",replace:"#bf80ff",read:"#42b4ff",forget:"#a4a4ad","create-bg":"rgba(43, 181, 52, 0.12)",ok:"#2bb534","ok-bg":"rgba(43, 181, 52, 0.06)","update-bg":"rgba(251, 211, 50, 0.1)","delete-bg":"rgba(255, 122, 122, 0.12)","replace-bg":"rgba(191, 128, 255, 0.12)","read-bg":"rgba(66, 180, 255, 0.12)","forget-bg":"rgba(164, 164, 173, 0.12)","rep-bg":"#0f141a","rep-border":"#656871","topbar-bg":"#0f141a"},wo={terraform:{light:So,dark:bi},github:{light:To,dark:vi},aws:{light:Co,dark:wi}},yi=String.raw`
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
`,xi=String.raw`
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
`,ki=String.raw`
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
`;function Ro(){return[yi,xi,ki].map(e=>e.trim()).join(`

`)}var $i=String.raw`
[data-skin="terraform"] .unmasked { border-left-width: 1px; border-radius: 6px; }
[data-skin="terraform"] .sens { border-radius: 5px; font-weight: 500; }
[data-skin="github"] .unmasked { border-left-width: 1px; border-radius: 6px; }
[data-skin="aws"] .unmasked { border-width: 2px; border-radius: 12px; padding: 8px 14px; }
[data-skin="aws"] .sens { border-radius: 4px; font-weight: 700; }
`;function Oo(){return $i.trim()}function yo(e,t){let n=Object.entries(t).map(([r,o])=>`  --${r}: ${o};`).join(`
`);return`${e} {
${n}
}`}function Eo(){let e=[],t=[Fe,...tt.filter(n=>n!==Fe)];for(let n of t){let r=n===Fe?`:root, [data-skin="${n}"]`:`[data-skin="${n}"]`;e.push(yo(r,wo[n].light)),e.push(yo(`[data-skin="${n}"][data-theme="dark"]`,wo[n].dark))}return e.join(`

`)}function Ai(e){if(e.unmasked!==!0)return e;let{unmasked:t,...n}=e;return{...n,before:n.beforeSensitive?void 0:n.before,after:n.afterSensitive?void 0:n.after}}function En(e){return{...e,attrs:e.attrs.map(Ai)}}function Si(e){if(e.unmasked!==!0)return e;let{name:t,action:n,sensitive:r,unknown:o}=e;return{name:t,action:n,before:void 0,after:void 0,sensitive:r,unknown:o}}function Ti(e){return e.unmasked===!0?{name:e.name,sensitive:!0}:e}function Ci(e){if(e.unmasked!==!0)return e;let{unmasked:t,...n}=e,r={...n,resources:e.resources.map(En),drift:e.drift.map(En),outputs:e.outputs.map(Si)};return e.dataReads&&(r.dataReads=e.dataReads.map(En)),e.unchangedOutputs&&(r.unchangedOutputs={...e.unchangedOutputs,outputs:e.unchangedOutputs.outputs.map(Ti)}),r}function _o(e){return{...e,workspaces:e.workspaces.map(Ci)}}var ve="(known after apply)",_e="(sensitive value)",ee={create:"+",update:"~",delete:"-",replace:"\xB1",read:"<=",forget:"\u2298","no-op":" "},we={create:"to add",update:"to change",delete:"to destroy",replace:"to replace",read:"to read",forget:"to forget","no-op":"unchanged"},ye={create:"create",update:"update",delete:"destroy",replace:"replace",read:"read",forget:"forget","no-op":"no change"},jo={replace_because_tainted:"the resource instance is tainted",replace_because_cannot_update:"the provider cannot update this resource in place",replace_by_request:"replacement was requested",replace_by_triggers:"replacement was triggered by replace_triggered_by",delete_because_no_resource_config:"no configuration exists for this resource instance",delete_because_no_module:"no module instance is declared for it any more",delete_because_wrong_repetition:"wrong repetition (count or for_each) for this instance",delete_because_count_index:"because of its count index",delete_because_each_key:"because of its for_each key",delete_because_no_move_target:"there is no move target for it",read_because_config_unknown:"its configuration is unknown",read_because_dependency_pending:"a dependency is pending",read_because_check_nested:"it is nested in a check block"};function Mo(e){return e&&Object.hasOwn(jo,e)?jo[e]:void 0}var Ri=2e4;function Oi(e){return e.length<=Ri&&e.includes(`
`)?e:void 0}function Y(e,t={}){let n=t.maxLength??400;if(e===void 0||e===null)return"null";let r;return typeof e=="string"?r=(t.expand?Oi(e):void 0)??JSON.stringify(e):r=t.pretty?JSON.stringify(e,null,2):JSON.stringify(e),G(r,n)}function de(e){return e.kind==="add"?"+":e.kind==="remove"?"-":"~"}var He=class extends Error{},_n=new Set([" ","	",`
`,"\r"]);function Lo(e,t){return e<t?-1:e>t?1:0}function Ei(e){let t=0,n=()=>{for(;t<e.length&&_n.has(e[t]);)t++},r=s=>{let a=s+1;for(;a<e.length;){let i=e[a];if(i==="\\")a+=2;else{if(i==='"')return a+1;a++}}return a},o=s=>{if(s>64)throw new He;n();let a=e[t];if(a==="{"){t++;let d=[];if(n(),e[t]==="}")return t++,{t:"object",entries:d};for(;;){n();let l=r(t),u=e.slice(t,l);t=l,n(),t++;let c=o(s+1),p=u.includes("\\")?JSON.parse(u):u.slice(1,-1);if(d.push({key:p,raw:u,value:c}),n(),e[t]===","){t++;continue}return t++,{t:"object",entries:d}}}if(a==="["){t++;let d=[];if(n(),e[t]==="]")return t++,{t:"array",items:d};for(;;){if(d.push(o(s+1)),n(),e[t]===","){t++;continue}return t++,{t:"array",items:d}}}if(a==='"'){let d=r(t),l=e.slice(t,d);return t=d,{t:"scalar",raw:l}}let i=t;for(;t<e.length&&!_n.has(e[t])&&e[t]!==","&&e[t]!=="]"&&e[t]!=="}";)t++;return{t:"scalar",raw:e.slice(i,t)}};return o(1)}function jn(e,t,n,r,o){if(e.t==="scalar"){o.push(`${t}${n}${e.raw}${r}`);return}let s=`${t}  `;if(e.t==="array"){if(e.items.length===0){o.push(`${t}${n}[]${r}`);return}o.push(`${t}${n}[`),e.items.forEach((i,d)=>jn(i,s,"",d<e.items.length-1?",":"",o)),o.push(`${t}]${r}`);return}if(e.entries.length===0){o.push(`${t}${n}{}${r}`);return}let a=[...e.entries].sort((i,d)=>Lo(i.key,d.key));o.push(`${t}${n}{`),a.forEach((i,d)=>jn(i.value,s,`${i.raw}: `,d<a.length-1?",":"",o)),o.push(`${t}}${r}`)}function Mn(e){return Number.isFinite(e)?Object.is(e,-0)?"-0":String(e):"null"}var Mt=class extends Error{};function No(e,t){let n=[],r=0,o=i=>{if(n.push(i),r+=i.length,n.length>t.lines||r>t.chars)throw new Mt},s=i=>typeof i=="number"?Mn(i):i==null?"null":JSON.stringify(i),a=(i,d,l,u,c)=>{if(i===null||typeof i!="object"){o(`${d}${l}${s(i)}${u}`);return}if(c>64)throw new He;let p=`${d}  `;if(Array.isArray(i)){if(i.length===0){o(`${d}${l}[]${u}`);return}o(`${d}${l}[`);for(let b=0;b<i.length;b++)a(i[b],p,"",b<i.length-1?",":"",c+1);o(`${d}]${u}`);return}let f=Object.keys(i).sort(Lo);if(f.length===0){o(`${d}${l}{}${u}`);return}o(`${d}${l}{`);let h=i;for(let b=0;b<f.length;b++){let g=f[b];a(h[g],p,`${JSON.stringify(g)}: `,b<f.length-1?",":"",c+1)}o(`${d}}${u}`)};try{a(e,"","","",1)}catch(i){if(i instanceof He||i instanceof Mt||i instanceof RangeError)return;throw i}return n}function Ln(e){let t=0;for(;t<e.length&&_n.has(e[t]);)t++;if(e[t]!=="{"&&e[t]!=="[")return;let n;try{n=JSON.parse(e)}catch{return}if(typeof n!="object"||n===null)return;let r;try{r=Ei(e)}catch(s){if(s instanceof He||s instanceof RangeError)return;throw s}let o=[];return jn(r,"","","",o),o}function Io(e){let t=e.split(`
`),n=t.length>1&&t[t.length-1]==="";return n&&t.pop(),{lines:t,finalNewline:n}}var _i=1e3,ji=1e7,nt=0,Po=1,Mi=2;function Li(e,t,n,r){let o=e.length,s=t.length,a=Math.min(o+s,n),i=a+1,d=new Int32Array(2*a+3),l=[],u=0;for(let c=0;c<=a;c++){for(let p=-c;p<=c;p+=2){let h=p===-c||p!==c&&d[i+p-1]<d[i+p+1]?d[i+p+1]:d[i+p-1]+1,b=h-p,g=h;for(;h<o&&b<s&&e[h]===t[b];)h++,b++;if(u+=h-g+1,d[i+p]=h,h>=o&&b>=s)return l.push(d.slice(i-c,i+c+1)),Ni(l,o,s)}if(l.push(d.slice(i-c,i+c+1)),u>r)return}}function Ni(e,t,n){let r=new Uint8Array(t+n),o=r.length,s=t,a=n;for(let i=e.length-1;i>0;i--){let d=e[i-1],l=g=>d[g+i-1],u=s-a,c=u===-i||u!==i&&l(u-1)<l(u+1),p=c?u+1:u-1,f=l(p),h=f-p,b=c?f:f+1;for(;s>b;)r[--o]=nt,s--,a--;r[--o]=c?Mi:Po,s=f,a=h}for(;s>0;)r[--o]=nt,s--,a--;return r.subarray(o)}function he(e,t,n,r,o){if(o<=0)return;let s=e[e.length-1];if(s&&s.op===t&&s.a+(t==="insert"?0:s.n)===n&&s.b+(t==="delete"?0:s.n)===r){s.n+=o;return}e.push({op:t,a:n,b:r,n:o})}function Ii(e,t,n,r){let o=t,s=n,a=0;for(;a<e.length;){if(e[a]===nt){let l=0;for(;a<e.length&&e[a]===nt;)l++,a++;he(r,"equal",o,s,l),o+=l,s+=l;continue}let i=0,d=0;for(;a<e.length&&e[a]!==nt;)e[a]===Po?i++:d++,a++;he(r,"delete",o,s,i),he(r,"insert",o+i,s,d),o+=i,s+=d}}function Do(e,t,n={}){let r=Math.max(0,Math.floor(n.maxEdits??_i)),o=Math.max(0,n.maxCost??ji),s=e.length,a=t.length,i=0;for(;i<s&&i<a&&e[i]===t[i];)i++;let d=0;for(;d<s-i&&d<a-i&&e[s-1-d]===t[a-1-d];)d++;let l=[];he(l,"equal",0,0,i);let u=s-i-d,c=a-i-d,p=!0;if(u===0||c===0)he(l,"delete",i,i,u),he(l,"insert",i+u,i,c);else{let f=new Map,h=m=>{let k=f.get(m);return k===void 0&&(k=f.size,f.set(m,k)),k},b=new Int32Array(u),g=new Int32Array(c);for(let m=0;m<u;m++)b[m]=h(e[i+m]);for(let m=0;m<c;m++)g[m]=h(t[i+m]);let x=Li(b,g,r,o);x?Ii(x,i,i,l):(p=!1,he(l,"delete",i,i,u),he(l,"insert",i+u,i,c))}return he(l,"equal",s-d,a-d,d),{ops:l,aligned:p}}function Nn(e,t=3,n=2){let r=[],o=e.map(i=>i.op!=="equal"),s=o.indexOf(!0),a=o.lastIndexOf(!0);for(let i=0;i<e.length;i++){let d=e[i];if(d.op!=="equal"){let p=r[r.length-1];p&&p.kind==="change"&&p.a+p.del===d.a&&p.b+p.ins===d.b?d.op==="delete"?p.del+=d.n:p.ins+=d.n:r.push({kind:"change",a:d.a,b:d.b,del:d.op==="delete"?d.n:0,ins:d.op==="insert"?d.n:0});continue}let l=s!==-1&&i>s?t:0,u=a!==-1&&i<a?t:0,c=d.n-l-u;if(c<Math.max(1,n)){r.push({kind:"context",a:d.a,b:d.b,n:d.n});continue}l>0&&r.push({kind:"context",a:d.a,b:d.b,n:l}),r.push({kind:"fold",a:d.a+l,b:d.b+l,n:c}),u>0&&r.push({kind:"context",a:d.a+l+c,b:d.b+l+c,n:u})}return r}var Pi=40,Di=8,In=3,Bi=2,Pn=["create","update","replace","delete","forget"];function We(e){return e==="delete"||e==="replace"}function Bo(e){let t={create:0,update:0,replace:0,delete:0,forget:0};for(let n of e)Pn.includes(n.action)&&(t[n.action]+=1);return t}function zo(e){return e.delete+e.replace>0}function zi(e,t){let n=t[0];return n===void 0?e:J([n])}function Dn(e){let t=[],n=[];for(let r of e.attrs){let o=zi(r.path,r.segments);o!==""&&(r.forcesReplacement?t.includes(o)||t.push(o):n.includes(o)||n.push(o))}return[...t.map(r=>({path:r,forces:!0})),...n.filter(r=>!t.includes(r)).map(r=>({path:r,forces:!1}))]}function Uo(e){let t={update:0,add:0,remove:0};for(let n of e.attrs)t[n.kind]+=1;return t}function Fo(e){return e.forcesReplacementPaths.length>0||e.attrs.some(t=>t.forcesReplacement)}function Ui(e,t=Bi){if(e.length<2)return[];let n=new Map;for(let r of e)if(!(r.action!=="update"&&r.action!=="replace"))for(let{path:o}of Dn(r))n.set(o,(n.get(o)??0)+1);return[...n.entries()].filter(([,r])=>r>=2).sort(([r,o],[s,a])=>a-o||(r<s?-1:r>s?1:0)).slice(0,t)}function Fi(e){return e.length===0?"":`most changed: ${e.map(([t,n])=>`${t} (${n})`).join(", ")}`}function Lt(e){return e===""?"root module":e}function Hi(e,t){return le(e,t)}function Ho(e,t){let n=new Map;for(let r of e){let o=t(r),s=n.get(o);s?s.push(r):n.set(o,[r])}return[...n.entries()].sort(([r],[o])=>Hi(r,o))}function rt(e){return Ho(e,t=>t.module||"")}function Wi(e){return Ho(e,t=>t.res.type)}function Wo(e,t,n=r=>Fi(Ui(r))){let r=e.length<=Pi,o=new Map,s=new Map;for(let{res:i}of e){let d=o.get(i.type)??new Set;d.add(i.module||""),o.set(i.type,d);let l=s.get(i.type)??[];l.push(i),s.set(i.type,l)}let a=new Set;return rt(e.map(i=>({module:i.res.module,p:i}))).map(([i,d])=>{let l=d.map(f=>f.p),u=Bo(l.map(f=>f.res)),c=t(`group-${i||"root"}`),p=Wi(l).map(([f,h])=>{let b=Bo(h.map(x=>x.res)),g={type:f,id:t(`group-${i||"root"}--${f}`),members:h,tally:b,open:h.length<=Di||zo(b),hint:n(h.map(x=>x.res))};return(o.get(f)?.size??0)>1&&!a.has(f)&&(a.add(f),g.typeHint=n(s.get(f)??[])),g});return{module:i,id:c,types:p,size:l.length,tally:u,open:r||zo(u)}})}var ot=110,ge=Z,P=e=>`<span class="sr">${ge(e)}</span>`;function Nt(e){let t=e.module&&e.address.startsWith(`${e.module}.`)?`${e.module}.`:"",n=`<span class="addr-own">${ge(e.address.slice(t.length))}</span>`;return`<span class="addr">${t?`<span class="addr-mod">${ge(t)}</span>`:""}${n}</span>`}function It(e,t){let n=Dn(e);if(n.length===0)return"";let r=n.slice(0,In).map(({path:s,forces:a})=>`<span class="chip${a?" chip-forces":""}">${ge(s)}</span>`),o=n.length-In;return o>0&&r.push(`<span class="chip chip-more">+${o}${P(" more")}</span>`),t&&r.push('<span class="chip chip-rep">only repeated changes</span>'),`<span class="chips">${r.join("")}</span>`}function se(e,t,n){return`<span class="val ${n?"val-special":t}">${ge(e)}</span>`}function Pt(e){return e.beforeSensitive&&e.unmasked!==!0}function Dt(e){return e.afterSensitive&&e.unmasked!==!0}var st='<span class="sens">sensitive</span>';function Bn(e){return e.unmasked===!0&&(e.beforeSensitive||e.afterSensitive)}function Ve(e){return Bn(e)?st:""}function xe(e){return e.kind==="add"?"dl-add":e.kind==="remove"?"dl-remove":"dl-update"}function zn(e,t,n,r,o,s=""){let a=Pt(e),i=e.unknown||Dt(e),d=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",l=`<span class="dl-g">${ge(de(e))}</span>`,u=`<span class="dl-p">${o??ge(e.path)}</span>${Ve(e)}`,c;return e.kind==="add"?c=se(n,"val-after",i):e.kind==="remove"?c=se(t,"val-before",a):c=se(t,"val-before",a)+'<span class="arrow">\u2192</span>'+se(n,"val-after",i),`<div class="dl ${xe(e)}${r}">${l}<div class="dl-body">${u}<span class="dl-eq">=</span>${c}${d}</div>${s}</div>`}function at(e,t=!1,n,r,o={}){let s=t?" dl-rep":"",a=Pt(e),i=e.unknown||Dt(e),d=g=>({before:a?_e:Y(e.before,{pretty:!0,expand:g,maxLength:n}),after:e.unknown?ve:i?_e:Y(e.after,{pretty:!0,expand:g,maxLength:n})}),l=d(!1);if(l.before.length+l.after.length<=ot&&!l.before.includes(`
`)&&!l.after.includes(`
`))return zn(e,l.before,l.after,s,r,o.note);let c=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",p=`<span class="dl-g">${ge(de(e))}</span>`,f=`<span class="dl-p">${r??ge(e.path)}</span>${Ve(e)}`,h=d(!0),b=[];return e.kind!=="add"&&b.push(se(`- ${h.before}`,"val-before",a)),e.kind!=="remove"&&b.push(se(`+ ${h.after}`,"val-after",i)),`<div class="dl ${xe(e)}${s}">${p}<div class="dl-body">${f}${c}</div><pre>${b.join(`
`)}</pre>${o.note??""}</div>`}var te=Z,dt=2e6,Vi=1e3,Jo=1e5,Go=2e3,Yo=2e5,Xo=1e5,Zo=1e7,lt=1e4,qi=1e5,qe=20,Ki=3,Qo=2;function es(){return{rows:Go,chars:Yo}}function ts(){return{rows:Xo,chars:Zo}}var Ji=/\u0000|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;function Gi(e){return!Ji.test(e)}function Yi(e){let t=e.includes(`\r
`),n=/(?:^|[^\r])\n/.test(e);return t?n?"mixed":"CRLF":n?"LF":"none"}function Bt(e){let{lines:t,finalNewline:n}=Io(e);return{text:e,lines:t,finalNewline:n,eol:Yi(e)}}function ns(e){return!(e.beforeSensitive||e.afterSensitive||e.unknown||e.partlyUnknown===!0)}function Xi(e){return!(Pt(e)||Dt(e)||e.unknown||e.partlyUnknown===!0)}function zt(e){if(!Xi(e)||[e.before,e.after].some(u=>u!=null&&typeof u!="string"))return;let n=typeof e.before=="string"&&e.kind!=="add"?e.before:void 0,r=typeof e.after=="string"&&e.kind!=="remove"?e.after:void 0,o=[n,r].filter(u=>u!==void 0);if(o.length===0||o.some(u=>u.length>dt))return;let s=o.some(u=>u.includes(`
`));if(!s&&Y(e.before,{pretty:!0}).length+Y(e.after,{pretty:!0}).length<=ot)return;let a=u=>u===""?void 0:u,i={before:a(n),after:a(r)},d={before:i.before===void 0?void 0:Ln(i.before),after:i.after===void 0?void 0:Ln(i.after)};if((i.before!==void 0||i.after!==void 0)&&(i.before===void 0||d.before!==void 0)&&(i.after===void 0||d.after!==void 0)){let u=(f,h)=>f===void 0||h===void 0?void 0:{text:f,lines:h,finalNewline:!1,eol:"none"},c={before:u(i.before,d.before),after:u(i.after,d.after)};return c.before!==void 0&&c.after!==void 0&&c.before.lines.length===c.after.lines.length&&c.before.lines.every((f,h)=>f===c.after.lines[h])?{format:"text",sameJson:!0,...Un({before:Bt(n),after:Bt(r)})}:{format:"json",sameJson:!1,...Un(c)}}if(s)return{format:"text",sameJson:!1,...Un({before:n===void 0?void 0:Bt(n),after:r===void 0?void 0:Bt(r)})}}function Un(e){return{...e.before?{before:e.before}:{},...e.after?{after:e.after}:{}}}function $(e){let t=String(e);return e<1e3&&e>-1e3?t:t.replace(/\B(?=(\d{3})+(?!\d))/g,",")}function Me(e){return e<1e3?`${e} B`:e<1e6?`${(e/1e3).toFixed(1)} kB`:`${(e/1e6).toFixed(1)} MB`}function it(e){return Me(e.bytes??wn(e.text))}function je(e,t){return`${$(e)} ${t}${e===1?"":"s"}`}function Fn(e){return te(e).replace(/\r/g,"&#13;").replace(/\u0000/g,"\uFFFD")}function Zi(e){return`
${Fn(e)}`}function Vo(e){return e.length<=lt?Fn(e):`<span>${Fn(e.slice(0,lt))}<span class="lcut">\u2026 ${je(e.length-lt,"more character")}</span></span>`}var ae=e=>Math.min(e.length,lt);function qo(e,t,n){return e===t?`(${$(e+1)}\u2013${$(e+n)})`:`(${$(e+1)}\u2013${$(e+n)} before, ${$(t+1)}\u2013${$(t+n)} after)`}function Qi(e){return e-qe<Qo?[{kind:"context",a:0,b:0,n:e}]:[{kind:"context",a:0,b:0,n:qe},{kind:"fold",a:qe,b:qe,n:e-qe}]}function el(e,t){let n=0,r=0;for(;n<e.length&&n<t.rows;){let o=ae(e[n]);if(r+o>t.chars)break;r+=o,n++}return n}function tl(e){let t=[e.del>0?`${$(e.del)} removed`:"",e.ins>0?`${$(e.ins)} added`:"",e.same>0?`${$(e.same)} unchanged`:""].filter(o=>o!==""),n=e.del+e.ins+e.same;return`${t.length>1?`${t.slice(0,-1).join(", ")} and ${t[t.length-1]}`:t.join("")} line${n===1?"":"s"}`}function Ko(e,t,n,r,o){let s={rows:0,chars:0};for(let m of e)if(m.kind==="context"){s.rows+=m.n;for(let k=0;k<m.n;k++)s.chars+=ae(t[m.a+k])}else if(m.kind==="change"){s.rows+=m.del+m.ins;for(let k=0;k<m.del;k++)s.chars+=ae(t[m.a+k]);for(let k=0;k<m.ins;k++)s.chars+=ae(n[m.b+k])}let a={rows:o.rows-s.rows,chars:o.chars-s.chars},i=[],d=0,l=0,u=0,c=!0,p=!1,f={del:0,ins:0,same:0},h=m=>d+1<=o.rows&&l+m<=o.chars,b=m=>{d++,l+=ae(m),m.length>lt&&(c=!1)},g=(m,k,y,S)=>{b(S);let E=k===void 0?"":` data-o="${k+1}"`,v=y===void 0?"":` data-n="${y+1}"`;return`<li class="${m}"${E}${v}>${Vo(S)}</li>`},x=(m,k)=>r?g("ls",m,void 0,t[m]):g("lc",m,k,t[m]);for(let m of e){if(p){m.kind==="change"?(f.del+=m.del,f.ins+=m.ins):f.same+=m.n;continue}if(m.kind==="fold"){let v=0;for(let I=0;I<m.n;I++)v+=ae(t[m.a+I]);let M=r?`\u22EF ${je(m.n,"more line")} ${qo(m.a,m.b,m.n)}`:`\u22EF ${je(m.n,"unchanged line")} ${qo(m.a,m.b,m.n)}`;if(m.n<=a.rows&&v<=a.chars){a.rows-=m.n,a.chars-=v;let I=[];for(let V=0;V<m.n;V++){let j=t[m.a+V];b(j),I.push(Vo(j))}let W=r?` data-o="${m.a+1}"`:` data-o="${m.a+1}" data-n="${m.b+1}"`;i.push(`<li class="lf"${W}><details><summary>${te(M)}</summary><pre class="lfp">
${I.join(`
`)}</pre></details></li>`),u++}else i.push(`<li class="lf lf-x">${te(M)}, not included in this page</li>`),c=!1;continue}if(m.kind==="context"){for(let v=0;v<m.n;v++){if(!h(ae(t[m.a+v]))){p=!0,f.same+=m.n-v;break}i.push(x(m.a+v,m.b+v))}continue}let k=m.del,y=m.ins,S=0;for(let v=0;v<m.del;v++)S+=ae(t[m.a+v]);for(let v=0;v<m.ins;v++)S+=ae(n[m.b+v]);if(d+k+y>o.rows||l+S>o.chars){p=!0;let v=d,M=l,I=0,W=0,V=I<m.del,j=W<m.ins;for(;V||j;){if(j){let z=ae(n[m.b+W]);v+1<=o.rows&&M+z<=o.chars?(v++,M+=z,W++,j=W<m.ins):j=!1}if(V){let z=ae(t[m.a+I]);v+1<=o.rows&&M+z<=o.chars?(v++,M+=z,I++,V=I<m.del):V=!1}}f.del+=m.del-I,f.ins+=m.ins-W,k=I,y=W}let E=[];for(let v=0;v<k;v++)E.push(g("ld",m.a+v,void 0,t[m.a+v]));for(let v=0;v<y;v++)E.push(g("la",void 0,m.b+v,n[m.b+v]));E.length>0&&i.push(`<li class="lh"><ul>${E.join("")}</ul></li>`)}if(p){c=!1;let m=r?je(f.same,"more line"):tl(f);i.push(`<li class="lf lf-x">${te(`${m} of this value not included in this page`)}</li>`)}return{html:i.join(""),rows:d,chars:l,folds:u,complete:c}}function nl(e){return`lw${Math.min(7,Math.max(1,String(e).length))}`}function Hn(e){let t=e==="page"?`No line diff: this page reached its budget for long values (${$(Xo)} lines, ${$(Zo)} characters) before this one.`:`No line diff: this card reached its budget for long values (${$(Go)} lines, ${$(Yo)} characters) before this one.`;return`<p class="lv-note">${te(t)}</p>`}var rl=400;function ct(e,t,n,r,o){if(!Bn(e))return at(e,t,void 0,n,{note:o});let s=p=>Y(p,{pretty:!0,expand:!0,maxLength:1/0}).length,a=[...e.kind==="add"?[]:[{name:"before",chars:s(e.before)}],...e.kind==="remove"||e.unknown?[]:[{name:"after",chars:s(e.after)}]],i=a.reduce((p,f)=>p+f.chars,0),d=r.some(p=>p.rows<=0)?0:Math.min(Jo,...r.map(p=>p.chars)),l=i<=d?1/0:Math.max(rl,Math.floor(d/Math.max(1,a.length)));for(let p of r)p.chars-=a.reduce((f,h)=>f+Math.min(h.chars,l),0);let u=a.filter(p=>p.chars>l).map(p=>`the first ${$(l-1)} of ${$(p.chars)} characters of the value${a.length>1?` ${p.name}`:""}`),c=u.length===0?"":`<p class="lv-note">${te(`Cut: ${u.join(" and ")} are shown.${a.length>1?" The two may differ in what is left out.":""}`)}</p>`;return at(e,t,l,n,{note:`${o??""}${c}`})}function ol(e){let t=e.map(r=>r.eol).filter(r=>r!=="none");if(t.length===2&&t[0]!==t[1])return`line endings ${t[0]} \u2192 ${t[1]}`;let n=t[0];if(n==="CRLF")return"CRLF line endings";if(n==="mixed")return"mixed line endings"}function ut(e,t,n,r,o,s){let{before:a,after:i}=t,d=a!==void 0&&i!==void 0,l=i??a,u={rows:Math.min(Vi,...n.map(j=>j.rows)),chars:Math.min(Jo,...n.map(j=>j.chars))},c,p=0,f=0,h=!0;if(d){let j=(U,A)=>U.finalNewline===A.finalNewline||U.finalNewline||U.lines.length===0?U.lines:[...U.lines.slice(0,-1),`${U.lines[U.lines.length-1]}
`],z=Do(j(a,i),j(i,a));h=z.aligned;let X=0;for(let U of z.ops)X+=U.n,U.op==="delete"&&(p+=U.n),U.op==="insert"&&(f+=U.n);let ie=X<=qe?Nn(z.ops,0,1/0):Nn(z.ops,Ki,Qo);c=Ko(ie,a.lines,i.lines,!1,u)}else{let j=l.lines.length,z=el(l.lines,u);c=Ko(Qi(z),l.lines,l.lines,!0,u),z<j&&(c.html+=`<li class="lf lf-x">${te(`${je(j-z,"more line")} of this value not included in this page`)}</li>`,c.complete=!1)}let b="",g=!1;if(t.origin==="value")g=c.complete;else if(Gi(l.text))if(t.format==="json"){let j=l.text.length,z=Math.min(...n.map(X=>X.chars))-c.chars;j<=qi&&j<=z&&(c.chars+=j,b=`<details class="lv-raw"><summary>${d?"After, as in the plan":"Value as in the plan"}</summary><pre class="lv-orig">${Zi(l.text)}</pre></details>`)}else g=c.complete;for(let j of n)j.rows-=c.rows,j.chars-=c.chars;let x=[];t.format==="json"&&x.push("formatted, keys sorted"),x.push(d?`${$(a.lines.length)} \u2192 ${je(i.lines.length,"line")}`:je(l.lines.length,"line")),x.push(d&&it(a)!==it(i)&&(a.text!==i.text||t.origin==="value")?`${it(a)} \u2192 ${it(i)}`:it(l));let m=ol(d?[a,i]:[l]);m&&x.push(m);let k=[];t.sameJson&&k.push("Both values are the same JSON once formatted with sorted keys; this is how their text differs."),d&&a.finalNewline!==i.finalNewline&&k.push(`The ${a.finalNewline?"after":"before"} value has no line break at the end.`),h||k.push("Too many lines differ to pair them up: the changed part is shown removed, then added.");let y=s===void 0?P(` of ${e.path}`):"",S=s===void 0?"":` aria-describedby="${te(s)}"`,E=[];if(c.folds>0&&E.push(`<button type="button" class="icon-btn js-lv-all" aria-pressed="false"${S}>Expand all${y}</button>`),(b!==""||g)&&!e.beforeSensitive&&!e.afterSensitive){let j=g&&l.finalNewline?' data-nl="1"':"";E.push(`<button type="button" class="icon-btn js-lv-copy"${j}${S}><span class="btl">${d?"Copy after":"Copy value"}</span>${y}</button>`)}let v=!d&&e.kind==="update"?i===void 0?"after":"before":"",M=v===""?"":te(Y(v==="before"?e.before:e.after)),I=[`<span class="dl-g">${te(r)}</span>`,'<div class="dl-body">',`<span class="dl-p">${o}</span>${Ve(e)}`,v==="before"?`<span class="val val-before">${M}</span><span class="arrow">\u2192</span>`:"",`<span class="lv-fmt">${t.format==="json"?"JSON":"text"}</span>`,`<span class="lv-meta">${te(x.join(" \xB7 "))}</span>`,d?`<span class="lv-n"><span class="c-delete">-${$(p)}</span><span class="c-create">+${$(f)}</span></span>`:"",v==="after"?`<span class="arrow">\u2192</span><span class="val val-after">${M}</span>`:"",e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",E.length>0?`<span class="lv-acts dv-js">${E.join("")}</span>`:"","</div>"].join(""),W=d?Math.max(a.lines.length,i.lines.length):l.lines.length,V=['<div class="lv">',k.map(j=>`<p class="lv-note">${te(j)}</p>`).join(""),`<div class="ldv ${nl(W)}${d?"":" ldv1"}" role="group" aria-label="${te(`${d?"Line diff":"Lines"}${s===void 0?` of ${e.path}`:""}`)}"${S}>`,`<ul class="ldi">${c.html}</ul></div>`,b,"</div>"].join("");return I+V}var ne=Z,sl=10;function Ut(e){return e.kind==="row"?[e.index]:e.rows}var os=e=>`${typeof e}:${e}`;function al(e){let t=[],n=new Map;return e.forEach((r,o)=>{let s=r.segments[0];if(r.segments.length<2||s===void 0){t.push({kind:"row",index:o});return}let a=os(s),i=n.get(a);i||(i={kind:"group",name:s,rows:[]},n.set(a,i),t.push(i)),i.rows.push(o)}),t.map(r=>r.kind==="group"&&r.rows.length===1?{kind:"row",index:r.rows[0]}:r)}function rs(e,t){return[...e.filter(n=>!t[n].unknown),...e.filter(n=>t[n].unknown)]}function Ft(e,t,n){return n===0?e:`<span class="n-all">${e}</span><span class="n-fold">${t}</span>`}function Ht(e,t,n,r){let o=e.attrs,s=es(),a=new Map,i=(A,O)=>{if(a.has(A))return a.get(A);let R=o[A],_=zt(R),L;if(_){let K=T=>T!==void 0&&(T.rows<=0||T.chars<=0);K(r)?L={note:Hn("page")}:K(s)?L={note:Hn("card")}:L={html:ut(R,_,r?[s,r]:[s],de(R),O)}}return a.set(A,L),L},d=(A,O)=>{if(O===0)return ne(A.path);let R=J(A.segments.slice(0,O));return R===""||A.path.length<=R.length||!A.path.startsWith(R)?ne(A.path):`<span class="dl-pp">${ne(R)}</span>${ne(A.path.slice(R.length))}`},l=(A,O,R,_)=>{let L=o[A],K=d(L,O),T=i(A,K);return T!==void 0&&_?`<lv ${A}>`:T!==void 0&&"html"in T?`<div class="dl ${xe(L)} dl-lv${R?" dl-rep":""}">${T.html}</div>`:ct(L,R,K,r?[s,r]:[s],T?.note)},u=A=>A.some(O=>o[O].forcesReplacement),c=(A,O)=>A.length>0&&A.every(O),p=al(o),f=p.filter(A=>u(Ut(A))),h=p.filter(A=>!u(Ut(A))),b=A=>Ut(A).every(O=>o[O].unknown),g=[...h.filter(A=>!b(A)),...h.filter(b)],x=e.action==="update"||e.action==="replace",m=(A,O)=>{let R=A.length,_=A.filter(O).length;return x?Ft(`${R} changed`,`${R-_} changed, ${_} folded`,_):Ft(`${R} attribute${R===1?"":"s"}`,`${R-_} shown, ${_} folded`,_)},k=(A,O,R,_,L)=>{let K=rs(A.rows,o),T=[],Ae=new Map,Ke=[];for(let be of K){let Te=o[be].segments;if(Te.length<3){Ke.push({row:be});continue}let ue=os(Te[1]),Ce=Ae.get(ue);if(!Ce){let va=J(Te.slice(0,1));Ce={label:J(Te.slice(0,2)).slice(va.length),rows:[]},Ae.set(ue,Ce),Ke.push({sub:ue})}Ce.rows.push(be)}for(let be of Ke){if("row"in be){T.push(l(be.row,1,O(be.row),L));continue}let Te=Ae.get(be.sub),ue=rs(Te.rows,o);if(ue.length===1){T.push(l(ue[0],1,O(ue[0]),L));continue}T.push(`<div class="nb-sub${c(ue,O)?" dl-rep":""}"><div class="nb-sh">${ne(Te.label)}</div>${ue.map(Ce=>l(Ce,2,O(Ce),L)).join("")}</div>`)}let Se=_||R||A.rows.length<=sl,ba=J([A.name]);return[`<details class="nb${c(A.rows,O)?" dl-rep":""}${Se?"":" nb-c"}"${Se?" open":""}>`,`<summary><span class="nb-name">${ne(ba)}</span>`,`<span class="nb-n">${m(A.rows,O)}</span>`,u(A.rows)?'<span class="flag flag-forces">forces replacement</span>':"","</summary>",`<div class="nb-body">${T.join("")}</div>`,"</details>"].join("")},y=(A,O,R)=>{let _=A.length,L=A.filter(O).length,K=R?A.filter(Ae=>o[Ae].forcesReplacement).length:_;if(K===_)return Ft(`${_}`,`${_-L} shown, ${L} folded`,L);let T=`${K} forcing \xB7 `;return Ft(`${T}${_} row${_===1?"":"s"}`,`${T}${_-L} shown, ${L} folded`,L)},S=(A,O,R,_,L,K)=>{if(O.length===0)return"";let T=O.flatMap(Ut),Ae=O.map(Se=>Se.kind==="row"?l(Se.index,0,R(Se.index),K):k(Se,R,O.length===1,_,K)).join(""),Ke=L?`<div class="cs-h">${ne(A)} <span class="badge">${y(T,R,_)}</span></div>`:"";return`<div class="cs${_?" cs-forces":""}${c(T,R)?" dl-rep":""}">${Ke}${Ae}</div>`},E=f.length>0?"Other changes":x?"Changed attributes":"Attributes",v=f.length>0&&g.length>0,M=(A,O)=>S("Forces replacement",f,A,!0,v,O)+S(E,g,A,!1,v,O),I=M(A=>t[A]===!0,!1),W=[...a.values()].some(A=>A!==void 0),V=e.actionReason,j=Mo(V),z=V?j?`${ne(j)} <code class="rcode">${ne(V)}</code>`:`<code class="rcode">${ne(V)}</code>`:"",X="";e.action==="replace"?X=`<div class="rsum">${[z?`<div class="rsum-i"><span class="rsum-k">Why replaced</span><span class="rsum-v">${z}</span></div>`:"",`<div class="rsum-i"><span class="rsum-k">Order</span><span class="rsum-v">${e.createBeforeDestroy?"create before destroy":"destroy then create"}</span></div>`].join("")}</div>`:z&&(X=`<p class="reason">${z}</p>`);let ie="";if(e.unchangedCount>0){let A=e.unchangedPaths;if(x&&A&&A.length>0){let O=e.unchangedCount-A.length,R=A.map(_=>J([_])).join(", ");ie=`<details class="un"><summary>Unchanged attributes <span class="badge">${e.unchangedCount}</span></summary><div class="un-list">${ne(R)}${O>0?ne(` and ${O} more`):""}</div></details>`}else ie=`<div class="hidden-note"># (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)</div>`}let U=[];return e.attrsTruncated&&U.push('<div class="hidden-note"># attribute list truncated \u2014 see the full plan output</div>'),e.attrs.length===0&&e.unchangedCount===0&&U.push('<div class="hidden-note"># no attribute level diff available</div>'),{html:X+I+n+ie+U.join(""),get fingerprint(){if(o.some(R=>R.unmasked===!0))throw new Error("A review mark cannot be taken on a card that shows sensitive values.");let A=t.some(R=>R)||W?M(()=>!1,!0):I,O=bo(o.flatMap((R,_)=>ns(R)?[[_,R.kind,R.before,R.after]]:[]));return[X,A,ie,...U,O]}}}var H=Z,Wt=1e7,ss=5e4,as=3e6,il=4e3,Wn=10,ll=200,dl=["touched","not-touched","deleted","other"],Vn={touched:"touched",untouched:"not-touched",unplanned:"not-touched","deleted-create":"deleted","deleted-unplanned":"deleted","planned-other":"other",incomplete:"other",cut:"other",other:"other"},cl={touched:"Planned change touches this","not-touched":"No planned change to the drifted attributes",deleted:"Deleted outside terraform",other:"Other outcomes"},ul={touched:"\u25CF",untouched:"\u25CB",unplanned:"\u25CB","deleted-create":"+","deleted-unplanned":"\u2212","planned-other":"\u25C6",incomplete:"?",cut:"?",other:"\xB7"};function pl(e){return e.driftCut&&e.plannedCut?"both":e.driftCut?"drift":e.plannedCut?"planned":"paths"}var fl={drift:"Drifted attributes not all in this report",planned:"Planned change not fully in this report (attributes cut)",both:"Drifted and planned attributes not all in this report",paths:"Overlap not known"};function ls(e,t,n,r="planned"){switch(e){case"touched":return"Planned change touches this";case"untouched":return"Planned change does not touch these attributes";case"unplanned":return"No change planned for this resource";case"deleted-create":return"Deleted outside terraform; create planned";case"deleted-unplanned":return"Deleted outside terraform; no change planned";case"planned-other":return t?`Planned change: ${ye[t]}`:"Other planned change";case"incomplete":return fl[r];case"cut":return`Planned change not in this report (list cut at ${$(n)})`;case"other":return"Drift detected"}}var hl={drift:"An update or replace is planned and no drifted path this report lists overlaps a path it changes, but the list of drifted attributes was cut, so the rest cannot be ruled out.",planned:"An update or replace is planned and no drifted path overlaps a path this report lists for it, but the planned change's attribute list was cut, so the rest cannot be ruled out.",both:"An update or replace is planned and no drifted path this report lists overlaps a path it lists for that change, but both attribute lists were cut, so the rest cannot be ruled out.",paths:"An update or replace is planned and no drifted path compared overlaps a path it changes, but an attribute row's path text does not match its path segments, so that row is not compared and an overlap cannot be ruled out."};function gl(e,t,n){switch(e){case"touched":return"The plan has an update or replace for this address in its resource changes, and at least one drifted attribute path equals, contains or lies inside a path that change changes. Where a planned path equals or lies inside the drifted one, the row says the planned change also changes that attribute; where only a planned path above it holds it, the row names that path, and this report does not say which part of it changes. The planned value may be a third one; a row says where it is the value from before the drift.";case"untouched":return"The plan has an update or replace for this address, and no drifted attribute path overlaps a path it changes.";case"unplanned":return"The address is not in the plan's resource changes, or is a no-op there.";case"deleted-create":return"Refresh found the resource deleted, and the plan creates the same address.";case"deleted-unplanned":return"Refresh found the resource deleted, and the plan has no change for the address.";case"planned-other":return"The plan has a change of another kind for this address; the label names it.";case"incomplete":return hl[n]+(n==="paths"?"":" The row's sentence names every reason that holds.");case"cut":return`The resource list in this report was cut at ${$(t)} and this address is not in what is left.`;case"other":return`Terraform reports drift here, and this report does not relate it to a planned change: drift other than a change or a deletion, a data source, drift of a deposed object, a planned change at this address that is for a deposed object, an address two planned changes claim, an address of ${$(4096)} characters or more (one that long may be cut in a model, so it is never matched), a drifted change with no attribute rows, or a model written before outcomes were kept.`}}function ml(e){let t=e==="update"?"changed":e==="delete"?"deleted":ye[e];return`<span class="tag tag-${e}">${H(ee[e])} ${H(t)}</span>`}var ds=e=>`<code>${H(G(e,ll))}</code>`;function cs(e){return e.length<=1?e.join(""):`${e.slice(0,-1).join(", ")} and ${e[e.length-1]}`}function qn(e){let t=e.slice(0,Wn).map(r=>ds(r.path)),n=e.length-t.length;return n>0&&t.push(H(`${F(n,"more attribute")}`)),cs(t)}function bl(e,t){let n=t.slice(0,Wn).map(o=>` The planned ${e} changes ${ds(o.path)}, which holds ${o.attrs.length===1?"the drifted":"drifted"} ${qn(o.attrs)}.`),r=t.length-Wn;return r>0&&n.push(H(` It changes ${F(r,"more attribute")} that ${r===1?"holds":"hold"} drifted ones.`)),n.join("")}function vl(e,t){let n=[];e.driftCut&&n.push("the list of drifted attributes was cut"),e.plannedCut&&n.push(`the planned ${t}'s attribute list was cut`);let r=(o,s)=>o===1?`1 ${s} row is not compared, as its path text does not match its segments`:`${$(o)} ${s} rows are not compared, as their path text does not match their segments`;return e.driftUnread>0&&n.push(r(e.driftUnread,"drifted")),e.plannedUnread>0&&n.push(r(e.plannedUnread,"planned")),cs(n)}function wl(e,t,n,r,o,s){let a=n?.action==="replace"?"replacement":"update";switch(t){case"touched":{if(!r||r.changed.length===0&&r.held.length===0)return`The planned ${a} also changes drifted attributes.`;let i=[];r.changed.length>0&&i.push(`The planned ${a} also changes ${qn(r.changed)}.`),i.push(bl(a,r.held));let d=r.restored;return d.length>0&&d.length===r.changed.length&&r.held.length===0?i.push(d.length===1?" Its planned value is the value from before the drift.":" Each one's planned value is its value from before the drift."):d.length>0&&i.push(` The planned value of ${qn(d)} is the value from before the drift.`),i.join("").trimStart()}case"untouched":return`The planned ${a} changes none of the drifted attributes.`;case"unplanned":return"The plan has no change for this resource: it is not in the plan's resource changes, or is a no-op there.";case"deleted-create":return"Deleted outside terraform. The plan creates this address.";case"deleted-unplanned":return"Deleted outside terraform. The plan has no change for this address.";case"planned-other":return n?H(`The plan's change for this resource: ${ye[n.action]}.`):"The plan has another kind of change for this resource.";case"incomplete":{let i=o?vl(o,a):"";return i===""?`No drifted path compared here overlaps a path the planned ${a} changes, but this report cannot rule an overlap out.`:H(`No drifted path compared here overlaps a path the planned ${a} changes, but ${i}, so this report cannot rule an overlap out.`)}case"cut":return H(`The resource list in this report was cut at ${$(s)} and this resource is not in what is left: any planned change for it is not in this report.`);case"other":return e.outcome===void 0?"The model this report was built from does not say what the plan does about this drift.":"This report does not relate this drift to a planned change."}}function Kn(e){let t=e.outcome;return t!==void 0&&on.includes(t)?t:"other"}function us(e=1){let t=Math.max(1,e),n=r=>Math.floor(r/t);return{long:{rows:ss,chars:as},chars:Wt,waiting:t,share:{long:{rows:n(ss),chars:n(as)},chars:n(Wt)}}}function is(e,t,n){let r=n*t;e.long.rows-=r*e.share.long.rows,e.long.chars-=r*e.share.long.chars,e.chars-=r*e.share.chars}var yl=`this page reached its budget for drift (${$(Wt)} characters)`,Jn=`what is left of this page's budget for drift (${$(Wt)} characters)`,Gn=`<p class="lv-note">${H(`No detail drawn: it does not fit in ${Jn}.`)}</p>`,xl=64;function kl(e,t,n){return`#${encodeURIComponent(e)}/${t}/${encodeURIComponent(n)}`}function $l(e,t,n){let r=mn(e.resources),o=new Map;for(let c of n)o.set(c.res,c.anchor);let s=new Map,a=e.resources.length,i=c=>bn(r,c.address)??void 0,d=(c,p,f)=>p==="incomplete"&&f?Wr(c,f,s):void 0,l=new Map;for(let c of t){let p=Kn(c.res),f=d(c.res,p,i(c.res));p==="incomplete"&&l.set(c,f?pl(f):"planned")}return{ws:e,placed:t,rowOf:c=>{let p=c.res,f=Kn(p),h=i(p),b=f==="touched"&&h?Hr(p,h,s):void 0,g=d(p,f,h),x=b!==void 0&&!p.attrsTruncated&&p.attrs.length>0&&b.restored.length===p.attrs.length?`<span class="flag dr-back">${p.attrs.length===1?"back to the value before the drift":"back to the values before the drift"}</span>`:"",m=ls(f,h?.action,a,l.get(c)),k=[`<details class="res res-${H(p.action)} dr-row" id="${H(c.anchor)}" data-dr="${Vn[f]}">`,"<summary>",'<span class="chev">\u25B6</span>',ml(p.action),Nt(p),It(p,!1),x,`<span class="kind">${H(p.provider)}${p.provider&&p.type?" \xB7 ":""}${H(p.type)}</span>`,`<span class="dr-badge dr-${f}"><span class="dr-g" aria-hidden="true">${H(ul[f])}</span>${H(m)}</span>`,"</summary>"].join(""),y=h?o.get(h):void 0,S=y?` <a class="dr-link js-jump" href="${H(kl(e.slug,"changes",y))}">See planned change in Changes${P(` for ${p.address}`)}</a>`:"",E=`<p class="dr-fact">${wl(p,f,h,b,g,a)}${S}</p>`;return{placed:c,outcome:f,head:k,fact:E}},kinds:l,rows:[],bodies:[],tried:[]}}function ps(e,t){for(;e.rows.length<e.placed.length;){let n=e.rowOf(e.placed[e.rows.length]),r=n.head.length+n.fact.length+xl+Gn.length;if(r>t.chars)break;t.chars-=r,e.rows.push(n),e.bodies.push(void 0),e.tried.push(0)}e.rows.forEach((n,r)=>{if(e.bodies[r]!==void 0)return;let o=t.chars+Gn.length;if(o<il||o<e.tried[r])return;let s=n.placed.res,a=Ht(s,s.attrs.map(()=>!1),"",t.long);a.html.length<=o?(e.bodies[r]=a.html,t.chars=o-a.html.length):e.tried[r]=a.html.length})}function Al(e,t){t.waiting=Math.max(0,t.waiting-1);let n=t.waiting;is(t,n,1),ps(e,t),is(t,n,-1)}function Sl(e){let{ws:t,placed:n,rows:r}=e,o=t.resources.length,s=e.bodies.filter(f=>f===void 0).length,a=n.length-r.length,i=new Map;for(let f of r)i.set(Vn[f.outcome],(i.get(Vn[f.outcome])??0)+1);let d=(f,h,b,g)=>`<button type="button" class="pill" data-dr-f="${f}" aria-pressed="${g}">${H(h)}<span class="n">${b}</span></button>`,l=dl.filter(f=>f!=="other"||(i.get("other")??0)>0),u=r.length>0?'<div class="dr-tools dv-js"><div class="pills dr-bar" role="group" aria-label="Filter drift by outcome">'+d("all","All",r.length,!0)+l.map(f=>d(f,cl[f],i.get(f)??0,!1)).join("")+'</div><button type="button" class="icon-btn dr-all" aria-expanded="false">Expand all</button></div>':"",c=[];for(let f of on){let h=n.filter(g=>Kn(g.res)===f);if(h.length===0)continue;let b=f==="incomplete"?Tl.filter(g=>h.some(x=>e.kinds.get(x)===g)):["planned"];for(let g of b)c.push(`<li><b>${H(ls(f,void 0,o,g))}</b><span>${H(gl(f,o,g))}</span></li>`)}let p=n.length;return['<section class="block">',`<h2>Drift detected outside terraform (${p})</h2>`,`<p class="panel-note">${H(`${F(p,"resource")} changed outside terraform, as terraform's refresh found ${p===1?"it":"them"}. Each row says what this plan's own changes do at the same address, as the plan states it. The plan does not say why a change is or is not planned, and neither does this tab.`)}</p>`,`<details class="dr-defs"><summary>How each outcome is decided</summary><ul class="dr-defs-l">${c.join("")}</ul></details>`,u,a>0?`<div class="banner">${H(`${F(a,"more drifted resource")} not drawn: ${yl}.`)}</div>`:"",s>0?`<div class="banner">${H(s===1?`No detail drawn for 1 drifted resource: it does not fit in ${Jn}. Its row still says what the plan does about it.`:`No detail drawn for ${F(s,"drifted resource")}: they do not fit in ${Jn}. Their rows still say what the plan does about them.`)}</div>`:"",`<div class="dr-list">${r.map((f,h)=>`${f.head}<div class="res-body cb">${f.fact}${e.bodies[h]??Gn}</div></details>`).join("")}</div>`,'<p class="dr-none" hidden>No drifted resource listed here has this outcome.</p>','<div class="sr dr-live" role="status"></div>',"</section>"].join("")}var Tl=["drift","planned","both","paths"];function fs(e,t){let n=e.map(r=>$l(r.ws,r.placed,r.changes));for(let r of n)Al(r,t);for(let r of n)ps(r,t);return n.map(Sl)}var q=Z,Yn=4e6,hs=5,Cl=8,Rl=["changed","major","unversioned"],Ol={changed:"Changed vs base",major:"Major",unversioned:"No version"},El={same:"same","version-changed":"version changed","ref-changed":"ref changed","source-changed":"source changed",added:"added",removed:"removed"},ms={major:"major",minor:"minor",patch:"patch","major-down":"major down","minor-down":"minor down","patch-down":"patch down"},qt=e=>e.bump==="major"||e.bump==="major-down";function bs(e){let t=[];return e.status!==void 0&&e.status!=="same"&&t.push("changed"),qt(e)&&t.push("major"),e.installed&&e.installed.version===void 0&&t.push("unversioned"),t}function vs(e=1){let t=Math.max(1,e);return{chars:Yn,waiting:t,share:Math.floor(Yn/t)}}function gs(e,t,n){e.chars-=n*t*e.share}var _l=`this page reached its budget for module rows (${$(Yn)} characters)`;function ws(e,t,n){return`#${encodeURIComponent(e)}/${t}/${encodeURIComponent(n)}`}var Vt=e=>`<span class="mr-none" aria-hidden="true">\u2014</span>${P(e)}`;function jl(e){let t=Je.filter(n=>e[n]>0).map(n=>`<span class="c-${n}">${q(ee[n])}${$(e[n])}${P(` ${we[n]}`)}</span>`);return t.length===0?'<span class="mr-none">0</span>':`<span class="mr-tally">${t.join(" ")}</span>`}function pt(e){if(!e.status)return"";let t=e.bump??e.status,n=e.bump?ms[e.bump]:El[e.status];return`<span class="mb mb-${t}">${q(n)}</span>`}var me=(e,t="")=>`<code${t?` class="${t}"`:""}>${q(e)}</code>`;function Ml(e,t){let n=new Ye(e,o=>({key:o,own:void 0,first:void 0}));for(let o of t){if(o.module.length>=4096)continue;let s=un(o.module);if(!s||s.length===0)continue;let a=s.join(".");n.walk(s,i=>{i.first??=o.id,i.key===a&&o.module===De(a)&&(i.own??=o.id)})}let r=new Map;for(let[o,s]of n.values){let a=s.own??s.first;a!==void 0&&r.set(o,a)}return r}function Ll(e){let t=[],n=[];return e.forEach((r,o)=>{let s=r.key.split("."),a=i=>i.names.length<s.length&&i.names.every((d,l)=>s[l]===d);for(;n.length>0&&!a(n[n.length-1]);)n.pop();t.push(n.length>0?n[n.length-1].index:void 0),n.push({names:s,index:o})}),t}function Nl(e,t){let n=e.rows[t],r=e.parents[t],o=De(n.key),s=r===void 0?"":`${De(e.rows[r].key)}.`,a=o.slice(s.length),i=`<span class="mr-anc">${q(s)}</span><span class="mr-own">${q(a)}</span>`,d=e.targets.get(n.key),l=d?`<a class="mr-addr js-jump" href="${q(ws(e.ws.slug,"changes",d))}">${i}${P(" (open in Changes)")}</a>`:`<span class="mr-addr">${i}</span>`,u=e.ws.modules,c=[];return!n.installed&&!n.call?c.push("only in the base modules.json"):n.installed?!n.call&&u.configuration&&c.push(u.configCut?"not in the part of the plan's configuration read":"not in the plan's configuration"):c.push("not in modules.json"),n.call?.long&&c.push(`its configuration source or constraint is over ${$(4096)} characters, not shown`),`<th scope="row" class="mr-mod">${e.depths[t]>0?'<span class="mr-tree" aria-hidden="true">\u2514</span>':""}${l}`+c.map(p=>`<span class="mr-note">${q(p)}</span>`).join("")+"</th>"}function Il(e){let t=pn(e);if(!t)return`<td class="mr-src">${Vt("no source")}</td>`;let n=[];return e.form&&n.push(`<span class="mr-form">${P("form: ")}${q(e.form)}</span>`),e.ref!==void 0&&n.push(`<span class="mr-ref">ref ${me(e.ref)}</span>`),t.from!=="configuration"&&n.push(`<span class="mr-from">${t.from==="base"?"from the base modules.json":"from modules.json"}</span>`),`<td class="mr-src">${me(t.text,"mr-code")}${n.length>0?`<span class="mr-meta">${n.join("")}</span>`:""}</td>`}function Pl(e){let t=e.base,n=t?.version!==void 0?me(t.version):'<span class="mr-none">no version</span>',r=[];switch(e.status){case void 0:r.push(t?`${n}<span class="mr-note">not compared: not in modules.json</span>`:Vt("not compared"));break;case"added":r.push(`${pt(e)}<span class="mr-note">not in base</span>`);break;case"ref-changed":r.push(e.baseRef!==void 0?`<span class="mr-ref">ref ${me(e.baseRef)}</span>`:"",pt(e));break;case"source-changed":r.push(`<span class="mr-bsrc">base source ${me(t.source)}</span>`,n,pt(e));break;default:r.push(n,pt(e))}return`<td class="mr-base">${r.filter(o=>o!=="").join(" ")}</td>`}function Dl(e,t){let n=e.rows[t],r=e.ws.modules.base,o=bs(n),s=Math.min(e.depths[t],Cl),a=e.parents[t],i=n.installed?n.installed.version!==void 0?me(n.installed.version,"mr-ver"):'<span class="mr-none">no version in modules.json</span>':Vt("not in modules.json");return[`<tr class="mr${s>0?` mr-d${s}`:""}"${o.length>0?` data-mf="${o.join(" ")}"`:""}${a!==void 0?` data-mp="${a}"`:""}>`,Nl(e,t),Il(n),`<td class="mr-con">${n.call?.constraint!==void 0?me(n.call.constraint):Vt("none")}</td>`,`<td class="mr-v">${i}</td>`,r?Pl(n):"",`<td class="mr-res">${jl(n.changing)}</td>`,"</tr>"].join("")}function ys(e){let t=e.resourcesTruncated;return t?` (of the ${$(t.shown)} resources this report lists; the plan changes ${$(t.total)})`:""}function Kt(e){return e.total-(e.baseOnly??0)}var Bl=e=>e.installed!==void 0||e.call!==void 0;function zl(e){let t=e.modules,n=Kt(t),r=t.rows.filter(Bl),o=new Map,s=0;for(let l of r)l.form?o.set(l.form,(o.get(l.form)??0)+1):s+=1;let a=["registry","git","local","other"].filter(l=>o.has(l)).map(l=>`${$(o.get(l))} ${l}`);s>0&&a.push(`${$(s)} without a source`);let i=`<b>${$(n)}</b> ${n===1?"module":"modules"}${n>r.length?`; of the ${$(r.length)} listed`:""}`,d=a.length>0?`${i}: ${a.join(" \xB7 ")}`:i;if(t.baseOnly&&(d+=`, and ${$(t.baseOnly)} only in base`),t.base){let l=t.rows.filter(c=>c.status!==void 0&&c.status!=="same").length,u=t.rows.filter(qt).length;d+=` \xB7 <b>${$(l)}</b> changed vs base, ${F(u,"major version change")}`}return`<p class="mt-sum">${d}</p>`}function Ul(e){let t=e.rows.filter(qt);if(t.length===0)return"";let n=t.slice(0,hs).map(o=>{let s=Ir(o.changing),a=e.targets.get(o.key),i=De(o.key),d=Nr(o.installed);return["<li>",`<code class="mt-addr">${q(i)}</code>`,`<span class="mt-ver">${me(o.base.version)}<span aria-hidden="true"> \u2192 </span>${P(" to ")}${me(o.installed.version)}</span>`,pt(o),`<span class="mt-n">${q(`${F(s,"resource")} changing${ys(e.ws)}`)}</span>`,a?`<a class="icon-btn js-jump" href="${q(ws(e.ws.slug,"changes",a))}">Open in Changes${P(` for ${i}`)}</a>`:"",d?`<a class="icon-btn" href="${q(d)}" rel="noopener noreferrer">Registry page${P(` for ${i} ${o.installed.version}`)}</a>`:"","</li>"].join("")}),r=t.length-hs;return['<div class="banner danger mt-major">',`<strong>${t.length===1?"Major version change":`${$(t.length)} major version changes`}</strong>`,`<ul class="mt-major-l">${n.join("")}</ul>`,r>0?`<p class="mt-more">${q(`${$(r)} more in the table, marked major.`)}</p>`:"","</div>"].join("")}function Fl(e,t){let n=e.modules,r=[];if(n.configuration||r.push("The plan has no configuration block, so no module call is read from it: sources come from modules.json, and no constraint is shown."),n.configCut&&r.push(`The plan's configuration was read to ${dn} levels of nested module calls and ${$(cn)} calls; a module past that is marked as not in the part read.`),n.oddCalls&&r.push(`${$(n.oddCalls)} ${n.oddCalls===1?"entry":"entries"} of the configuration's module_calls not listed: a name terraform does not allow, or not an object.`),n.testEntries){let o=n.testEntries;r.push(`${$(o)} \`modules.json\` ${o===1?"entry with a":"entries with"} \`test.\u2026\` ${o===1?"key":"keys"} left out (written for \`terraform test\` runs).`)}if(n.oddEntries){let o=n.oddEntries;r.push(`${$(o)} \`modules.json\` ${o===1?"entry":"entries"} left out: ${o===1?"its key is":"their keys are"} not module call names joined by dots.`)}return n.total>n.rows.length&&r.push(`Showing ${$(n.rows.length)} of ${$(n.total)} rows, in module path order; the rest are only counted.`),t<n.rows.length&&r.push(`${F(n.rows.length-t,"more module row")} not drawn: ${_l}.`),r.map(o=>`<div class="banner">${xs(o)}</div>`).join("")}function xs(e){return e.split("`").map((t,n)=>n%2===1?`<code>${q(t)}</code>`:q(t)).join("")}function Hl(e){let t=e.modules,n=[["Module","a key of `modules.json`, which `terraform init` writes in `.terraform/modules/`, as a module address. A module call of the plan's configuration (`configuration.root_module.module_calls`, and the calls nested in each module) that `modules.json` has no key for is listed too"+(t.base?", and so is a key only the base `modules.json` has, as removed. The count of modules leaves out those only in base; the All filter lists them. ":". ")+(t.configuration?"An entry whose key starts with `test.` is left out, unless the plan's configuration has a module call at that path (a module call may be named `test`): `terraform init` writes those for `terraform test` runs.":"Without the plan's configuration, entries whose key starts with `test.` are left out: `terraform init` writes those for `terraform test` runs, and a module call named `test` cannot be told from them.")+" An entry whose key is not module call names joined by dots is left out too. A note above the table counts both, when there are any"+(t.base?"; in the base `modules.json`, such entries are left out the same way, without a count.":".")],["Source","as written in the plan's configuration; for a module not in it, `modules.json`'s `Source`, which terraform may have written in another form."],["Form","by the source's syntax alone: local starts with `./` or `../`; git starts with `git::`, `git@`, `github.com/` or `bitbucket.org/`; registry is `<namespace>/<name>/<provider>`, optionally after a hostname and before `//<subdirectory>`; anything else is other."],["ref","the value of the one `ref=` argument in a git source's query string, as written. A git reference, never read as a version."],["Constraint","the call's `version_constraint` in the plan's configuration, as written."],["Version","`modules.json`'s `Version` for the key, as written, or no version in modules.json when its entry has none. No version lists those modules; a git source's `ref` is not a `Version`."]];return t.base&&n.push(["On base","the same key in the base `modules.json` given at generation time. Its `Source` and `Version` are compared with this `modules.json`'s, as text: same; version changed; source changed; ref changed, when the sources differ only in their `ref=` value; added, when the base has no such key; removed, when only the base has it and the plan's configuration has no such call."],["major, minor, patch","the first of MAJOR.MINOR.PATCH that differs, when both versions are strict semver (an optional v, then MAJOR.MINOR.PATCH, with an optional -pre-release and +build); down when the new number is lower. Any other version change has no class; a ref is never classed."]),n.push(["Resources changing",`resources in this report's Changes tab whose module address is this module's, one of its instances (\`module.a[0]\`, \`module.a["k"]\`), or a module nested in either, counted by action${ys(e)}.`],["Open in Changes","opens the module's group in the Changes tab; for a module whose resources are all in instances or nested modules, the first of their groups."],["Registry page","the module's page on `registry.terraform.io`, built from `modules.json`'s `Source` and `Version` alone, only when that `Source` is exactly `registry.terraform.io/<namespace>/<name>/<provider>` (no other host, no subdirectory) and that `Version` strict semver: `https://registry.terraform.io/modules/<namespace>/<name>/<provider>/<version>`, without a leading v."]),`<ul class="mt-foot">${n.map(([r,o])=>`<li><b>${q(r)}:</b> ${xs(o)}</li>`).join("")}</ul>`}function Wl(e,t){let n=e.modules.rows,r=Ll(n),o=[];r.forEach(a=>o.push(a===void 0?0:o[a]+1));let s=Ml(n.map(a=>a.key),t);return{facts:{ws:e,rows:n,parents:r,depths:o,targets:s},drawn:[]}}function ks(e,t){for(;e.drawn.length<e.facts.rows.length;){let n=Dl(e.facts,e.drawn.length);if(n.length>t.chars)break;t.chars-=n.length,e.drawn.push(n)}}function Vl(e,t){t.waiting=Math.max(0,t.waiting-1);let n=t.waiting;gs(t,n,1),ks(e,t),gs(t,n,-1)}function ql(e){let{ws:t}=e.facts,n=t.modules,r=e.facts.rows.slice(0,e.drawn.length),o=new Map;for(let l of r)for(let u of bs(l))o.set(u,(o.get(u)??0)+1);let s=(l,u,c,p)=>`<button type="button" class="pill" data-mf-f="${l}" aria-pressed="${p}">${q(u)}<span class="n">${$(c)}</span></button>`,a=Rl.filter(l=>l==="unversioned"?(o.get(l)??0)>0:n.base),i=`Modules of ${t.label}`,d=r.length>0?'<div class="mt-tools dv-js"><div class="pills mt-bar" role="group" aria-label="Filter modules">'+s("all","All",r.length,!0)+a.map(l=>s(l,Ol[l],o.get(l)??0,!1)).join("")+'</div><span class="seg" role="group" aria-label="Module layout"><button type="button" data-mv="tree" aria-pressed="true">Tree</button><button type="button" data-mv="flat" aria-pressed="false">Flat</button></span></div>':"";return['<section class="block">',`<h2>Modules (${$(Kt(n))})</h2>`,zl(t),Ul(e.facts),Fl(t,e.drawn.length),d,`<div class="mt-scroll" role="region" tabindex="0" aria-label="${q(i)}">`,'<table class="mt-table">',`<caption class="sr">${q(i)}</caption>`,"<thead><tr>",'<th scope="col">Module</th><th scope="col">Source</th><th scope="col">Constraint</th><th scope="col">Version</th>',n.base?'<th scope="col">On base</th>':"",'<th scope="col">Resources changing</th>',"</tr></thead>",`<tbody>${e.drawn.join("")}</tbody></table></div>`,'<p class="mt-none" hidden>No module listed here matches this filter.</p>','<div class="sr mt-live" role="status"></div>',Hl(t),"</section>"].join("")}function $s(e,t){let n=e.map(r=>Wl(r.ws,r.groups));for(let r of n)Vl(r,t);for(let r of n)ks(r,t);return n.map(ql)}var C=Z,As=100,ir=500,tr=2e4,Ss=12,Kl=60,Jl=40,nr=200,Gl=2e4,Yl=2e5,Ls=300,Ns=3e4,rr=5e4,or=3e6,sr=6e6,Xl=4e3,Zl=64,Gt=`nested deeper than ${64} levels`,Ts={delete:0,replace:1,forget:2,update:3,create:4,read:5,"no-op":6};function Is(e,t){let n=new Map,r=s=>{let a=n.get(s)??1,i=a===1?s:`${s}-${a}`;for(;t.has(i);)i=`${s}-${++a}`;return t.add(i),n.set(s,a+1),i},o=s=>{let a=s.replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,Zl);return`${e.slug}--output${a?`-${a}`:""}`};return[...e.outputs.map(s=>{let a=r(o(s.name)),i=s.sensitive&&s.unmasked!==!0;return{name:s.name,action:s.action,sensitive:s.sensitive,masked:i,change:s,id:a,heading:r(`${a}-h`)}}),...(e.unchangedOutputs?.outputs??[]).map(s=>({name:s.name,action:"no-op",sensitive:s.sensitive,masked:s.sensitive&&s.unmasked!==!0,unchanged:s,id:r(o(s.name))}))]}function lr(e){return{beforeSensitive:e.sensitive,afterSensitive:e.sensitive,...e.unmasked===!0?{unmasked:!0}:{}}}function ft(e){return e.action==="create"?{before:void 0,after:e.after??null}:e.action==="delete"?{before:e.before??null,after:void 0}:{before:e.before??null,after:e.after??null}}function Ql(e){return e.tooDeep===!0||ze(e.before)||ze(e.after)}function Xn(e,t){return typeof t=="number"?Array.isArray(e)&&t<e.length?e[t]:void 0:N(e)&&Object.hasOwn(e,t)?e[t]:void 0}function Jt(e,t){return typeof t=="number"?Array.isArray(e)&&t<e.length:N(e)&&Object.hasOwn(e,t)}var ar=(e,t)=>e<t?-1:e>t?1:0;function ed(e){let{before:t,after:n}=ft(e),r=[t,n].filter(c=>c!==void 0).map(c=>oe(c));if(r.some(c=>c!==r[0])||r[0]!=="object"&&r[0]!=="array")return;let o=r[0],s=e.afterUnknown,a,i=0,d=[0,0];if(o==="array"){d[0]=Array.isArray(t)?t.length:0,d[1]=Array.isArray(n)?n.length:0,i=Math.min(d[0],d[1]);let c=Math.max(d[0],d[1]);a=Array.from({length:c},(p,f)=>f)}else{let c=new Set;for(let p of[t,n])if(N(p))for(let f of Object.keys(p))c.add(f);if(N(s))for(let p of Object.keys(s))c.add(p);a=[...c].sort(ar)}let l={changed:0,added:0,removed:0,unknown:0,partly:0,same:0},u=a.map(c=>{let p=Xn(t,c),f=Xn(n,c),h=Xn(s,c),b;return h===!0?b="unknown":!Jt(t,c)&&Jt(n,c)?b=Q(h)?"partly":"added":Jt(t,c)&&!Jt(n,c)?b="removed":Q(h)?b="partly":b=pe(p,f)?"same":"changed",l[b]++,{key:c,status:b,before:p,after:f,shadow:h}});return{flags:lr(e),container:o,keys:u,counts:l,common:i,lengths:d}}function Yt(e){return`Terraform plans ${e==="update"?"an update":"this change"}; before and after read as the same JSON value in this report.`}function td(e,t,n){let r=e.filter(([o])=>o>0);return r.length===0?Yt(n):r.map(([o,s],a)=>a===0?`${F(o,t)} ${s}`:`${$(o)} ${s}`).join(", ")}function nd(e,t){let n=e.counts;return td([[n.changed,"changed"],[n.added,"added"],[n.removed,"removed"],[n.unknown,"known after apply"],[n.partly,"partly known after apply"]],"key",t)}function rd(e,t){let n=e.counts,r=[];n.changed>0&&r.push(`${$(n.changed)} of ${F(e.common,"position")} differ${n.changed===1?"s":""}`);let o=(s,a)=>{s>0&&r.push(r.length===0?`${F(s,"item")} ${a}`:`${$(s)} ${a}`)};return o(n.added,"added at the end"),o(n.removed,"removed from the end"),o(n.unknown,"known after apply"),o(n.partly,"partly known after apply"),r.length===0?Yt(t):r.join(", ")}function Cs(e){if(typeof e=="string")return e.length<=Jl&&!e.includes(`
`)?JSON.stringify(e):void 0;if(typeof e=="number")return Mn(e);if(typeof e=="boolean"||e===null)return String(e)}function Rs(e){let t=1;for(let n=e.indexOf(`
`);n!==-1;n=e.indexOf(`
`,n+1))t++;return t}function Os(e,t){return t?Ze(oe(e)):Qe(e)}function od(e,t,n){let r=e.change;if(!r)return e.masked?_e:"no change";if(e.masked)return _e;if(r.unknown)return r.action==="create"?ve:`\u2192 ${ve}`;let o=r.afterUnknown!==void 0;if(r.action==="create")return o?"new output, partly known after apply":"new output";if(r.action==="delete")return"output removed";if(n)return`${Gt}: not compared`;let{before:s,after:a}=ft(r),i=s??null,d=a??null;if(t)return t.container==="object"?nd(t,r.action):rd(t,r.action);if(oe(i)!==oe(d))return`${Qe(i)} \u2192 ${o?"partly known after apply":Qe(d)}`;if(pe(i,d))return Yt(r.action);let l=Cs(i),u=Cs(d);return l!==void 0&&u!==void 0?`${l} \u2192 ${u}`:typeof i=="string"&&typeof d=="string"&&(i.includes(`
`)||d.includes(`
`))?`string changed, ${$(Rs(i))} \u2192 ${F(Rs(d),"line")}`:`${Ze(oe(d))} changed`}function Es(e,t,n=!1){let r=c=>`<code class="ty">${C(n?co(c):c)}</code>`;if(e.masked)return"sensitive";let o=e.unchanged;if(o)return o.type?r(o.type):o.kind?C(Ze(o.kind,o.count)):"";let s=e.change,{before:a,after:i}=ft(s),d=s.afterUnknown!==void 0,l=s.unknown?C(ve):d?C("partly known after apply"):s.type?r(s.type):C(Os(i??null,t));if(s.action==="create")return l;let u=s.priorType?r(s.priorType):C(Os(a??null,t));if(s.action==="delete")return u;if(!s.unknown&&!d){if(s.type&&s.priorType){if(s.type===s.priorType)return l}else if(oe(a??null)===oe(i??null))return l}return n&&u===l?l:`${u} \u2192 ${l}`}function sd(e,t){if(e.masked)return{why:"sensitive"};let n=e.unchanged;if(n)return n.size!==void 0?{bytes:n.size}:{why:"not recorded"};let r=e.change;if(r.unknown)return{why:"known after apply"};if(t)return{why:Gt};if(r.afterUnknown!==void 0)return{why:"partly known after apply"};let o=r.action==="delete"?r.before:r.after;return o===void 0?{why:"not recorded"}:{bytes:Ue(o)}}function Ps(e){return e.sensitive&&!e.masked?st:""}function Ds(e){return e==="no-op"?'<span class="tag tag-no-op">no change</span>':`<span class="tag tag-${e}">${C(ee[e])} ${C(ye[e])}</span>`}function Bs(e=1){let t=Math.max(1,e),n=r=>Math.floor(r/t);return{long:{rows:rr,chars:or},rows:tr,chars:sr,waiting:t,share:{long:{rows:n(rr),chars:n(or)},rows:n(tr),chars:n(sr)}}}function _s(e,t,n){let r=n*t;e.long.rows-=r*e.share.long.rows,e.long.chars-=r*e.share.long.chars,e.rows-=r*e.share.rows,e.chars-=r*e.share.chars}var js=e=>e.rows<=0||e.chars<=0,$e=`this page reached its budget for outputs (${$(sr)} characters)`;function zs(e){let t=e.page.chars<=0?`No line diff: ${$e} before this one.`:js(e.page.long)?`No line diff: this page reached its budget for long values in outputs (${$(rr)} lines, ${$(or)} characters) before this one.`:js(e.long)?`No line diff: this output reached its budget for long values (${$(Ls)} lines, ${$(Ns)} characters) before this one.`:void 0;return t===void 0?void 0:`<p class="lv-note">${C(t)}</p>`}function Ms(e){if(e==null||typeof e!="object")return;let t=Ue(e);return t>Gl?`${Qe(e)}, ${Me(t)} as JSON: too large for a row`:void 0}function Us(e,t,n,r){let o=[Ms(e.before),e.unknown?void 0:Ms(e.after)];if(o[0]!==void 0||o[1]!==void 0){let i=o[0]??Y(e.before),d=e.unknown?ve:o[1]??Y(e.after),l=e.unknown||o[1]!==void 0,u=e.kind==="add"?se(d,"val-after",l):e.kind==="remove"?se(i,"val-before",o[0]!==void 0):`${se(i,"val-before",o[0]!==void 0)}<span class="arrow">\u2192</span>${se(d,"val-after",l)}`;return`<div class="dl ${xe(e)}"><span class="dl-g">${C(de(e))}</span><div class="dl-body"><span class="dl-p">${t}</span>${Ve(e)}<span class="dl-eq">=</span>${u}</div></div>`}let s=zt(e),a=[n.long,n.page.long];if(s){let i=zs(n);return i?ct(e,!1,t,a,i):`<div class="dl ${xe(e)} dl-lv">${ut(e,s,a,de(e),t,r)}</div>`}return ct(e,!1,t,a)}var ad=2e3,Fs='<span class="dl-pp">value</span>';function id(e,t,n){let{before:r,after:o}=ft(e),s={path:"value",segments:["value"],kind:e.action==="create"?"add":e.action==="delete"?"remove":"update",before:r,after:e.unknown?void 0:o,...lr(e),unknown:e.unknown,...e.afterUnknown!==void 0?{partlyUnknown:!0}:{},forcesReplacement:!1};t.rows--,t.page.rows--;let a=Us(s,Fs,t,n);return a.length<=t.page.chars?a:`<p class="hidden-note">${C(`# The value's row is not shown: ${$e}.`)}</p>`}function Hs(e){if(e.page.chars<=0)return $e;if(e.page.rows<=0)return`this page reached its budget of ${$(tr)} rows for output details`;if(e.rows<=0)return`this output reached its budget of ${$(ir)} rows`}function ld(e,t,n){let r=typeof e.key=="number"?String(e.key):e.key,o=c=>c===void 0?{}:{[r]:c},s=Math.min(n.rows,n.page.rows),a=$t(o(e.before),o(e.after),e.shadow===void 0?{}:{[r]:e.shadow},!1,!1,{maxAttrs:Math.max(1,s)}),i=J([e.key]),d="",l=0,u;for(let c of a.attrs){let p=typeof e.key=="number"?[e.key,...c.segments.slice(1)]:c.segments,f=typeof e.key=="number"?J(p):c.path,h=G(f,nr),b=f.length<=nr&&f.length>i.length&&f.startsWith(i)?`<span class="dl-pp">${C(i)}</span>${C(f.slice(i.length))}`:C(h),g=Us({...c,...t,segments:p,path:h},b,n);if(d.length+g.length+ad>n.page.chars){u=$e;break}d+=g,l++}return n.rows-=l,n.page.rows-=l,u===void 0&&a.truncated&&(u=Hs(n)??`this output reached its budget of ${$(ir)} rows`),{html:d,rows:l,...u!==void 0?{cut:u}:{}}}var dd={changed:"~",added:"+",removed:"-",unknown:"~",partly:"~"};function cd(e,t,n,r){if(e.status==="added")return r?"new position":"new key";if(e.status==="removed")return r?"removed position":"removed key";if(e.status==="unknown")return ve;let o=`${$(t)}${n?"+":""} changed`;return e.status==="partly"?`${o}, partly known after apply`:o}function ud(e){let t=e.counts;return[F(e.keys.length,e.container==="object"?"key":"position"),...[[t.changed,e.container==="object"?"changed":"differ"],[t.added,"added"],[t.removed,"removed"],[t.unknown,"known after apply"],[t.partly,"partly known after apply"],[t.same,"unchanged"]].filter(([r])=>r>0).map(([r,o])=>`${$(r)} ${o}`)].join(" \xB7 ")}function pd(e,t){let n=[],r=e.keys.filter(l=>l.status!=="same"),o=e.container==="array",s=0,a;for(let l of r){if(a=s>=As?`this view draws at most ${$(As)}`:Hs(t),a!==void 0)break;let u=ld(l,e.flags,t);if(u.rows===0&&u.cut!==void 0){a=u.cut;break}let c=l.status,p=u.rows===1&&u.cut===void 0?u.html:`<details class="nb os-k os-${c}" open><summary><span class="os-g">${C(dd[c])}</span><span class="nb-name">${C(G(J([l.key]),nr))}</span><span class="nb-n">${C(cd(l,u.rows,u.cut!==void 0,o))}</span></summary><div class="nb-body">${u.html}${u.cut!==void 0?`<div class="hidden-note">${C(`# more rows under this ${o?"position":"key"} not shown: ${u.cut}`)}</div>`:""}</div></details>`;t.page.chars-=p.length,n.push(p),s++}let i=a===void 0?void 0:`# ${F(r.length-s,`more ${o?"changed position":"changed key"}`)} not shown: ${a}.`,d=e.keys.filter(l=>l.status==="same");if(d.length>0){let l=d.slice(0,Ss).map(c=>G(J([c.key]),Kl)),u=d.length>Ss?", \u2026":"";n.push(`<p class="os-un">${C(`${$(d.length)} unchanged: ${l.join(", ")}${u}`)}</p>`)}return{html:n.join(""),...i!==void 0?{stopped:i}:{}}}var ke=e=>`<p class="od-note">${C(e)}</p>`;function fd(e,t,n){let r=g=>({html:g,drawn:!1});if(e.unknown)return r(ke("The value after apply is not known yet, so there is nothing to compare."));if(e.afterUnknown!==void 0)return r(ke("No line diff: parts of the value after apply are not known yet, and the plan leaves them out of it. Structure marks them."));let{before:o,after:s}=ft(e),a=[["before",o],["after",s]].filter(([,g])=>g!==void 0),i=a.map(([,g])=>Ue(g));if(i.some(g=>g>dt))return r(ke(`No line diff: the value is ${Me(Math.max(...i))} as JSON, over the ${Me(dt)} a line diff takes.`));let d=zs(t);if(d)return r(d);let l=[];for(let g=0;g<a.length;g++){let x=No(a[g][1],{lines:Yl,chars:dt});if(!x)return r(ke("No line diff: the value runs to too many lines to format."));l.push({text:"",lines:x,finalNewline:!1,eol:"none",bytes:i[g]})}let u=l.length===2,c={format:"json",sameJson:!1,origin:"value",...a[0][0]==="before"?{before:l[0]}:{},...u?{after:l[1]}:a[0][0]==="after"?{after:l[0]}:{}},p={path:"value",segments:["value"],kind:u?"update":a[0][0]==="after"?"add":"remove",before:o,after:s,...lr(e),unknown:!1,forcesReplacement:!1},b=`${u&&l[0].lines.length===l[1].lines.length&&l[0].lines.every((g,x)=>g===l[1].lines[x])?ke(Yt(e.action)):""}<div class="dl ${xe(p)} dl-lv">${ut(p,c,[t.long,t.page.long],de(p),Fs,n)}</div>`;return b.length>t.page.chars?r(ke(`No line diff: ${$e} before this one.`)):{html:b,drawn:!0}}function hd(e){let t=e.change,n=t!==void 0&&!e.masked&&Ql(t),r=t&&!e.masked&&!t.unknown&&!n?ed(t):void 0;return{entry:e,deep:n,split:r,size:sd(e,n),summary:od(e,r,n),type:e.change?Es(e,n):"",shortType:Es(e,n,!0)}}function gd(e,t){let{entry:n}=e,r=n.change,o=n.heading,s=['<div class="od-head">',`<h3 class="od-name" id="${C(o)}" tabindex="-1">${P("Output ")}${C(n.name)}</h3>`,Ds(n.action),Ps(n),e.type?`<span class="od-ty">${e.type}</span>`:"",e.size.bytes!==void 0?`<span class="od-chip">${C(Me(e.size.bytes))}${P(" as JSON")}</span>`:"","</div>"].join(""),a=t.page.chars,i;if(n.masked)i=`<div class="od-v od-vn">${ke(`${_e} Terraform marks this output sensitive, so the report holds nothing of its value: no size, shape or comparison.`)}</div>`;else if(e.deep)i=`<div class="od-v od-vn">${ke(`The value is ${Gt}: not compared, measured or counted. A report keeps no value that deep.`)}</div>`;else{let d,l;if(e.split){let p=pd(e.split,t);d=`<p class="od-sum">${C(ud(e.split))}</p>${p.html}`,l=p.stopped}else d=`<p class="od-sum">${C(e.summary)}</p>${id(r,t,o)}`;t.page.chars=a-s.length-d.length;let u=fd(r,t,o),c=l===void 0?"":`<p class="hidden-note">${C(`${l}${u.drawn?" See Raw JSON.":""}`)}</p>`;i=`<div class="od-v od-vs"><div class="od-vh">Structure</div>${d}${c}</div><div class="od-v od-vr"><div class="od-vh">Raw JSON</div>${u.html}</div>`}return`<section class="od" id="${C(n.id)}" aria-labelledby="${C(o)}">${s}${i}</section>`}function Zn(e,t){let n=Array.from({length:e},(o,s)=>s).sort((o,s)=>t(o,s)||o-s),r=new Array(e);return n.forEach((o,s)=>r[o]=s),r}function md(e,t){let n=e.map(o=>o.name.toLowerCase()),r=(o,s)=>ar(n[o],n[s])||ar(e[o].name,e[s].name);return{size:Zn(e.length,(o,s)=>{let a=t[o],i=t[s];return a===void 0||i===void 0?a===i?r(o,s):a===void 0?1:-1:i-a||r(o,s)}),name:Zn(e.length,r),change:Zn(e.length,(o,s)=>Ts[e[o].action]-Ts[e[s].action]||r(o,s))}}function Qn(e,t,n,r){return`<th scope="col" class="oc-${e}" data-os-col="${n}"${n!==r?"":n==="size"?' aria-sort="descending"':n==="name"?' aria-sort="ascending"':' aria-sort="other"'}><button type="button" class="ot-sort dv-js" data-os="${n}">${C(t)}</button><span class="ot-nojs">${C(t)}</span></th>`}function er(e,t,n,r,o){let{entry:s,size:a,summary:i,shortType:d}=t,l=`${s.sensitive?' data-sens="1"':""}${s.action==="no-op"?' data-noop="1"':""}`,u=a.bytes!==void 0?C(Me(a.bytes)):`<span aria-hidden="true">\u2014</span>${P(`no size: ${a.why??""}`)}`,c=o?` data-od="${C(s.id)}"`:` id="${C(s.id)}"`,p=o?`<a class="or-link" href="#${C(encodeURIComponent(e.slug))}/outputs/${C(encodeURIComponent(s.id))}">${C(s.name)}</a>`:`<span class="or-nm">${C(s.name)}</span>`,f=s.change&&!o?`<span class="or-nd">No detail: ${C($e)}.</span>`:"";return`<tr class="or"${c} data-rs="${n.size[r]}" data-rn="${n.name[r]}" data-rc="${n.change[r]}"${l}><th scope="row" class="or-name">${p}${Ps(s)}${d?`<span class="or-ty">${d}</span>`:""}</th><td class="or-act">${Ds(s.action)}</td><td class="or-size">${u}</td><td class="or-sum">${C(i)}${f}</td></tr>`}function Ws(e,t,n){n.waiting=Math.max(0,n.waiting-1);let r=n.waiting;_s(n,r,1);let o=n.chars,s=t.map(hd),a=md(t,s.map(v=>v.size.bytes)),i=s.map((v,M)=>M).sort((v,M)=>a.size[v]-a.size[M]),d=[];for(let v of i){let M=Math.max(er(e,s[v],a,v,!1).length,s[v].entry.change?er(e,s[v],a,v,!0).length:0);if(M>n.chars)break;n.chars-=M,d.push(v)}let l=new Map;for(let v of d){let M=s[v];if(!M.entry.change||n.chars<Xl)continue;let I=n.chars,W=gd(M,{long:{rows:Ls,chars:Ns},rows:ir,page:n});n.chars=I-W.length,l.set(v,W)}let u=i.length-d.length,c=d.filter(v=>s[v].entry.change&&!l.has(v)).length,p=e.outputs.length,f=t.length-p,h=d.filter(v=>s[v].entry.sensitive&&s[v].entry.change).length,b=d.some(v=>s[v].entry.sensitive),g=[];f>0&&g.push(`<span class="seg" role="group" aria-label="Outputs shown"><button type="button" data-of="changed" aria-pressed="true">Changed <span class="n">${p}</span></button><button type="button" data-of="all" aria-pressed="false">All <span class="n">${t.length}</span></button></span>`),b&&g.push(`<span class="seg"><button type="button" class="fold-btn js-osens" aria-pressed="false"${h===0?" disabled":""}>Sensitive only <span class="n">${h}</span></button></span>`);let x=g.length>0?`<div class="ot-bar dv-js" role="group" aria-label="Filter outputs">${g.join("")}</div>`:"",m=['<div class="ot-scroll"><table class="ot-table">',`<caption class="sr">${C(`Outputs of ${e.label}`)}</caption>`,"<thead><tr>",Qn("name","Output","name","size"),Qn("act","Change","change","size"),Qn("size","Size (JSON)","size","size"),'<th scope="col" class="oc-sum">Summary</th>',"</tr></thead>",`<tbody>${d.map(v=>er(e,s[v],a,v,l.has(v))).join("")}</tbody></table></div>`,'<p class="ot-none" hidden>No output matches these filters.</p>'].join(""),k=e.unchangedOutputs?.total??0,y=[k>f?`<div class="banner">Showing ${$(f)} of ${$(k)} unchanged outputs; the rest are only counted.</div>`:"",u>0?`<div class="banner">${C(`${F(u,"more output")} not drawn: ${$e}.`)}</div>`:"",c>0?`<div class="banner">${C(`No detail drawn for ${F(c,"changed output")}: ${$e}. Their rows still say what changed.`)}</div>`:"",`<p class="panel-note ot-note">Size (JSON) is the value's UTF-8 bytes, written as compact JSON; ${e.unmasked?"a value":"a sensitive value, one"} not known until apply, or one ${Gt} has none. A type set as code, like <code class="ty">map(string)</code>, is terraform's own, from the plan; where the plan states none, plain text names the JSON value, like "JSON object \xB7 3 keys". Lists are compared position by position. An output this plan leaves alone is listed with its type and size, never its value${e.unmasked?". A sensitive output is shown like any other, and marked sensitive.":"; a sensitive one by name only."}</p>`].join(""),S=['<div class="od-pane">','<div class="od-bar dv-js">','<span class="seg" role="group" aria-label="Detail view">','<button type="button" data-ov="structure" aria-pressed="true">Structure</button>','<button type="button" data-ov="raw" aria-pressed="false">Raw JSON</button></span>','<span class="od-nav">','<button type="button" class="icon-btn js-ostep" data-step="-1">Previous output <span class="kbd" aria-hidden="true">k</span></button>','<button type="button" class="icon-btn js-ostep" data-step="1">Next output <span class="kbd" aria-hidden="true">j</span></button>','<button type="button" class="icon-btn js-oback">Back to table</button>',"</span></div>",'<p class="od-note od-empty dv-js" hidden>The selected output has no detail: its row is all this page shows of it.</p>',`<div class="od-list">${d.filter(v=>l.has(v)).map(v=>l.get(v)).join("")}</div>`,"</div>"].join(""),E=[x,'<div class="ot-host"><div class="ot">',`<div class="ot-main">${m}${y}</div>`,S,"</div></div>",'<div class="sr ot-live" role="status"></div>'].join("");return n.chars=o-E.length,_s(n,r,-1),E}var jp=1024*1024;function Xt(e){let t=vt.filter(n=>n!=="read"&&e[n]>0).map(n=>`${e[n]} ${we[n]}`);return t.length>0?t.join(", "):"no changes"}var Mp=Number.MAX_SAFE_INTEGER;function Le(e,t){let n=e.split(`
`),r=[];for(let o=0;o<n.length;o++){let s=(n[o]??"").trimStart();if(s.trim()===""||t&&s.startsWith("//"))continue;if(s.startsWith("/*")){let i=o,d=s.indexOf("*/",2);for(;d===-1&&i+1<n.length;)i++,d=(n[i]??"").indexOf("*/");let l=i===o?s:n[i]??"";if(d!==-1&&l.slice(d+2).trim()===""){o=i;continue}for(let u=o;u<=i;u++)r.push((n[u]??"").trimStart());o=i;continue}r.push(s);let a=s.lastIndexOf("/*");if(a!==-1&&s.indexOf("*/",a+2)===-1){r.push(...n.slice(o+1));break}}return r.join(`
`)+`
`}var Vs=String.raw`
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
  var REVIEW_PREFIX = ${JSON.stringify(On)};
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

  // The page arrives with every workspace and every tab's panel in view, for a
  // reader without this script; selectWorkspace then leaves one workspace.
  function foldTabs(list) {
    for (var i = 0; i < list.length; i++) {
      var panels = list[i].querySelectorAll('[role="tabpanel"]');
      for (var j = 0; j < panels.length; j++) {
        panels[j].hidden = panels[j].getAttribute("data-panel") !== DEFAULT_TAB;
      }
    }
  }

  // Marked as soon as the tabs are folded, as the stylesheet shows no workspace
  // before: opening a link measures and scrolls, and should anything further
  // down fail, the page is not taken for one whose script never ran.
  foldTabs(sections);
  root.classList.add("dv-on");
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
`,Zt=Le(Vs,!0),bd=String.raw`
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
`,dr=`  for (var d = 0; d < sections.length; d++) wireDrift(sections[d]);
`;function vd(e){let t=e.indexOf(dr);if(t===-1||e.indexOf(dr,t+1)!==-1)throw new Error("client: no single place for the Modules part");let n=t+dr.length;return e.slice(0,n)+bd+e.slice(n)}var Qt=Le(vd(Vs),!0);var wd=Eo(),yd=Ro(),xd=Oo(),ce=":root:not(.dv-on):has(> body > .past-script)",ht=Le(String.raw`
*, *::before, *::after { box-sizing: border-box; }

:root {
  color-scheme: light dark;

  /* Kept in sync with the real element by the client script: the top bar grows
     when its contents wrap, and every sticky offset below depends on it. */
  --topbar-h: 54px;
  --main-pad: 28px;
}

${wd}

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
   pauses folding so a hit can show, and paper always shows every row, as does
   a page without the script, which has no toggle to unfold them. */
.rep-note, .n-fold { display: none; }
@media screen {
  .dv-on .fold-rep:not(.fold-paused) .rep-note { display: block; }
  .dv-on .fold-rep:not(.fold-paused) .dl-rep { display: none; }
  .dv-on .fold-rep:not(.fold-paused) .n-fold { display: inline; }
  .dv-on .fold-rep:not(.fold-paused) .n-all { display: none; }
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

/* ---------- without the script ---------- */

/* Every workspace and panel is in the page unhidden, so it can be read even
   where the policy refuses this stylesheet too. They wait for the script to
   pick what to show, and no longer than until it had its turn. */
:root:not(.dv-on):not(:has(> body > .past-script)) .ws { display: none; }
.ns { display: none; }
${ce} .ns { display: block; }
/* One section after another, each under a heading instead of a tab. */
.ns-h { font-size: 14px; margin: 32px 0 10px; padding-bottom: 6px; border-bottom: 1px solid var(--border); letter-spacing: -0.01em; }
${ce} .ws + .ws { margin-top: 48px; padding-top: 24px; border-top: 3px solid var(--border); }
/* What only the script can work. The sidebar is buttons throughout. */
${ce} .topbar .controls,
${ce} .sidebar,
${ce} .ws-picker-wrap,
${ce} .tabs,
${ce} .toolbar,
${ce} .risk-only,
${ce} .rep-list { display: none !important; }
${ce} .app { grid-template-columns: minmax(0, 1fr); }

/* ---------- per-theme shapes ---------- */

${yd}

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
`,!1),qs=Le(String.raw`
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
`,!1),cr=Le(String.raw`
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

${xd}
`,!1);var kd=10,$d=encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#7b42bc" d="M8 1l6 7-6 7-6-7z"/></svg>'),w=Z,Ad=`<div class="unmasked" role="note"><strong>This report shows sensitive values unmasked.</strong> Values terraform marked sensitive are shown as they are, each marked ${st}. Keep it where only the people allowed to see those secrets can open it: never in a workflow artifact, a pull request or public hosting.</div>`;function Sd(e){let t=[e.address,e.type,e.name,e.module,e.provider,e.action];for(let n of e.attrs.slice(0,80)){t.push(n.path);for(let r of[n.beforeSensitive?void 0:n.before,n.afterSensitive?void 0:n.after])typeof r=="string"&&r.length<=60?t.push(r):(typeof r=="number"||typeof r=="boolean")&&t.push(String(r))}return t.join(" ").toLowerCase().slice(0,4e3)}function en(e,t,n){let r=`${e}--${t.replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"")}`;if(!n.has(r))return n.add(r),r;for(let o=2;;o++){let s=`${r}-${o}`;if(!n.has(s))return n.add(s),s}}var Ks=3;function Td(e){let t=e.length,n=e.slice(0,Ks).map(r=>r.path);return t>Ks&&n.push("\u2026"),`<div class="hidden-note rep-note">+${t} repeated change${t===1?"":"s"} folded (${w(n.join(", "))})</div>`}function Cd(e){let t=Uo(e),n=[["update","~",t.update],["create","+",t.add],["delete","-",t.remove]].filter(([,,r])=>r>0).map(([r,o,s])=>`<span class="c-${r}">${o}${s}</span>`);return n.length===0?"":`<span class="acnt">${n.join("")}</span>`}function Qs(e,t){return e.action!=="update"||e.attrsTruncated||e.attrs.length===0||!t?!1:e.attrs.every((n,r)=>(t[r]??-1)>=0)}function Rd(e){return`<label class="rvl" title="Reviewed"><input type="checkbox" aria-label="Reviewed: ${w(e.address)}"></label>`}function ea(e,t,n,r=!1,o,s,a){let i=[];Fo(e)&&i.push('<span class="flag flag-forces">forces replacement</span>'),e.action==="replace"&&i.push(`<span class="flag flag-replace">${e.createBeforeDestroy?"create before destroy":"destroy then create"}</span>`),e.importId&&i.push(`<span class="flag flag-import">import ${w(e.importId)}</span>`),e.previousAddress&&i.push(`<span class="flag flag-move">moved from ${w(e.previousAddress)}</span>`),e.deposed&&i.push('<span class="flag flag-replace">deposed</span>');let d=g=>o?.[g]??-1,l=g=>e.action==="update"&&d(g)>=0,u=e.attrs.filter((g,x)=>l(x)),c=[...new Set(e.attrs.map((g,x)=>d(x)).filter(g=>g>=0))].sort((g,x)=>g-x),p=Qs(e,o),f=Ht(e,e.attrs.map((g,x)=>l(x)),u.length>0?Td(u):"",a),h=`<div class="res-body cb">${f.html}</div>`,b=s?` data-rv="${w(s.mark(t,()=>mo([e.address,e.action,i.join(""),...f.fingerprint])))}"`:"";return[`<details class="res res-${e.action}" id="${w(t)}" data-action="${w(e.action)}" data-search="${w(Sd(e))}"${c.length>0?` data-rep="${c.join(" ")}"`:""}${b}${n?" open":""}>`,"<summary>",'<span class="chev">\u25B6</span>',`<span class="tag tag-${e.action}">${w(ee[e.action])} ${w(ye[e.action])}</span>`,Nt(e),It(e,p),i.join(""),Cd(e),r?`<span class="kind">${w(e.provider)}${e.provider&&e.type?" \xB7 ":""}${w(e.type)}</span>`:"",s?Rd(e):"","</summary>",h,"</details>"].join("")}function Od(e){let t;return e.redacted?t='<span class="val val-special">(withheld \u2014 the key name looks like a credential)</span>':e.references&&e.references.length>0?t=`<span class="val val-special">from ${w(e.references.join(", "))}</span>`:e.computed?t='<span class="val val-special">(set by an expression or a nested block)</span>':t=`<span class="val val-only">${w(Y(e.value,{maxLength:200}))}</span>`,`<div class="ps"><span class="ps-k">${w(e.name)}</span><span class="dl-eq">=</span>${t}</div>`}function Ed(e){let t=[];e.alias&&t.push(`<span class="prov-badge alias">alias ${w(e.alias)}</span>`),e.module&&t.push(`<span class="prov-badge">${w(e.module)}</span>`),e.versionConstraint&&t.push(`<span class="prov-badge">${w(e.versionConstraint)}</span>`),e.inferred&&t.push('<span class="prov-badge">inferred</span>');let n=e.resourceCount===0?"no resources":`${e.resourceCount} resource${e.resourceCount===1?"":"s"}`+(e.changeCount>0?` \xB7 ${e.changeCount} changing`:" \xB7 unchanged"),r=e.settings.length>0?`<div class="prov-settings">${e.settings.map(Od).join("")}</div>`:'<div class="prov-none">No configuration in the provider block.</div>';return['<div class="prov">',`<div class="prov-head"><span class="prov-name">${w(e.label)}</span>`,t.join(""),`<span class="prov-count">${w(n)}</span></div>`,e.fullName?`<div class="prov-source">${w(e.fullName)}</div>`:"",r,"</div>"].join("")}function _d(e){let t=e.providers??[];return t.length===0?'<div class="empty"><div class="big">\u2205</div><div>This plan declares no providers.</div></div>':(t.some(o=>o.inferred)?'<p class="prov-note">This plan carries no configuration block, so the list was reconstructed from the resources: aliases and provider settings are unavailable.</p>':`<p class="prov-note">Read from the plan's provider blocks. A root can configure several providers, aliased or not, across different clouds \u2014 region and cloud are properties of these blocks, never of the directory.</p>`)+t.map(Ed).join("")}function jd(e,t){let n=e.counts,r=new Set(e.resources.map(a=>a.action)),o=a=>n[a]===0?"":a==="read"?t?' data-open-tab="data-reads"':"":r.has(a)?` data-filter="${a}"`:"";return`<div class="stats">${vt.filter(a=>a!=="read"||n.read>0).map(a=>{let i=n[a];return[`<div class="stat stat-${a}${i===0?" is-zero":""}"${o(a)}>`,`<span class="glyph">${w(ee[a])}</span>`,`<b>${i}</b>`,`<span>${w(we[a])}</span>`,"</div>"].join("")}).join("")}</div>`}var Md=[["module","Module \u203A type"],["type","Type"],["action","Action"],["flat","Flat"]],Ld=[["modules","Modules"],["types","Types"],["resources","Resources"],["attributes","Attributes"]];function Js(e,t,n,r){let o=n.map(([s,a])=>`<button type="button" ${t}="${s}" aria-pressed="${s===r}">${w(a)}</button>`).join("");return`<span class="seg-wrap"><span class="seg-label" aria-hidden="true">${w(e)}</span><span class="seg" role="group" aria-label="${w(e)}">${o}</span></span>`}var ta=!0;function Nd(e){return['<div class="toolbar">','<input type="search" class="search" placeholder="Filter by address, type or attribute\u2026" aria-label="Filter resources">','<div class="views">',Js("Group by","data-group",Md,"module"),Js("Expand to","data-level",Ld,""),`<span class="seg${e?"":" rv-ui"}">`,e?`<button type="button" class="fold-btn js-fold" aria-pressed="${ta}">Fold repeated changes</button>`:"",'<button type="button" class="fold-btn js-hide-rv rv-ui" aria-pressed="false">Hide reviewed</button></span>',"</div>",e?'<div class="rep-active" role="status" hidden><span class="rep-active-label">Only resources with</span><code class="rep-active-what"></code><button type="button" class="icon-btn js-rep-clear">Clear</button></div>':"","</div>"].join("")}function Id(e){let t=Pn.filter(n=>e[n]>0).map(n=>`<span class="c-${n}">${w(ee[n])}${e[n]}${P(` ${we[n]}`)}</span>`);return t.length===0?"":`<span class="mini">${t.join("")}</span>`}function na(e,t,n,r,o=!1){return['<summary class="grp-sum">','<span class="chev">\u25B6</span>',`<span class="grp-name">${w(e)}</span>`,`<span class="badge">${t}${P(t===1?" resource":" resources")}</span>`,Id(n),r?`<span class="hint">${w(r)}</span>`:"",`<span class="rv-n rv-ui">0 of ${t} reviewed</span>`,o?Pd(e):"","</summary>"].join("")}function Pd(e){return`<button type="button" class="icon-btn rv-tog rv-mod rv-ui" aria-pressed="false"><span class="rv-bl">Mark module reviewed</span>${P(` ${e}`)}</button>`}function Dd(e,t,n,r){let o=e.members.map(a=>ea(a.res,a.anchor,a.open,!1,t.rows[a.index],r,n)).join(""),s=e.typeHint===void 0?"":` data-type-hint="${w(e.typeHint)}"`;return[`<details class="grp grp-type" id="${w(e.id)}" data-type="${w(e.type)}"${s}${e.open?" open":""}>`,na(e.type,e.members.length,e.tally,e.hint),`<div class="grp-body">${o}</div>`,"</details>"].join("")}function Bd(e,t,n,r){return[`<details class="grp grp-mod" id="${w(e.id)}"${e.open?" open":""}>`,na(Lt(e.module),e.size,e.tally,"",!0),`<div class="grp-body">${e.types.map(o=>Dd(o,t,n,r)).join("")}</div>`,"</details>"].join("")}function zd(e,t){return rt(e.map(n=>({module:n.res.module,p:n}))).map(([n,r])=>{let o=r.map(({p:s})=>ea(s.res,s.anchor,s.open,!0,void 0,void 0,t)).join("");return`<div class="module" data-module="${w(n)}"><h3>${w(Lt(n))}</h3>${o}</div>`}).join("")}function Ud(e){return e.length<=1?e.join(""):`${e.slice(0,-1).join(", ")} and ${e[e.length-1]}`}function Fd(e,t,n,r){if(Ne(e.counts)===0&&e.resources.length===0){let o=[["outputs",e.outputs.length],["drift",e.drift.length],["data-reads",br(e)]].filter(([,a])=>a>0).map(([a,i])=>`${fr[a]} (${i})`),s=o.length===0?"No changes. Infrastructure matches the configuration.":`No resource changes. See ${Ud(o)}.`;return`<div class="empty"><div class="big">\u2713</div><div>${w(s)}</div></div>`}return Nd(t.repeat.patterns.length>0)+Kd(e,t.repeat)+`<div class="tree">${t.groups.map(o=>Bd(o,t.repeat,n,r)).join("")}</div><div class="no-results">No resources match the current filter.</div><div class="rv-empty rv-ui" hidden>Every resource that matches is reviewed and hidden. <button type="button" class="icon-btn js-show-rv">Show reviewed</button></div>`}var Gs=5;function Hd(e,t,n){if(e.length+t.length<=n)return[e,t];let r=Math.floor(n/2);return e.length<=r?[e,G(t,n-e.length)]:t.length<=r?[G(e,n-t.length),t]:[G(e,r),G(t,n-r)]}var ur=2e4;function Ys(e){let t={path:e.path,segments:[],kind:e.kind,before:e.before,after:e.after,beforeSensitive:!1,afterSensitive:!1,unknown:!1,forcesReplacement:!1},n=e.kind==="add"?"":Y(e.before),r=e.kind==="remove"?"":Y(e.after),[o,s]=Hd(n,r,ot);return{attr:t,line:zn(t,o,s," rep-line"),cut:o!==n||s!==r}}function Wd(e,t,n,r){let o=n-r;if(r===0)return`<span class="rep-skip rv-ui">${n===1?"It has":`All ${n} have`} other changes</span>`;let s=o===0?"Mark reviewed":`Mark ${r} of ${n} reviewed`;return[`<button type="button" class="icon-btn rv-tog rv-pat rv-ui" data-rep-mark="${t}" aria-pressed="false">`,`<span class="rv-bl">${s}</span>`,P(` the ${r===1?"resource":`${r} resources`} that only change ${e.path} and other repeated changes`),"</button>",o>0?`<span class="rep-skip rv-ui">${o} ha${o===1?"s":"ve"} other changes</span>`:""].join("")}function Vd(e,{attr:t,line:n,cut:r},o,s,a,i,d){let l="";r&&(l=`<details class="rep-full"><summary>${[e.kind==="add"?void 0:e.before,e.kind==="remove"?void 0:e.after].some(b=>b!==void 0&&Y(b,{pretty:!0,expand:!0,maxLength:1/0}).length>ur)?`First ${ur} characters`:"Whole value"}</summary>${at(t,!1,ur)}</details>`);let u=i?'<span class="rep-same">differs from a change shown alike</span>':"",c=(p,f)=>`<b>${p}</b> ${f}${p===1?"":"s"}`;return['<div class="rep-row">',`<div class="rep-diff">${n}${u}${l}</div>`,`<span class="rep-n">${c(s,"resource")} \xB7 ${c(a,"module")}</span>`,'<span class="rep-acts">',`<button type="button" class="icon-btn rep-list js-rep-list" data-rep-list="${o}" aria-pressed="false">`,`List${P(` the ${s} resources changing ${e.path}`)}</button>`,Wd(e,o,s,d),"</span>","</div>"].join("")}function qd(e){return`Attribute changes made the same way to ${w(String(e))} or more updated or replaced resources, shown once. The resources stay in the plan below<span class="dv-js">; while Fold repeated changes is on, the cards of updates leave these rows out</span>.`}function Kd(e,t){let n=t.patterns.length;if(n===0)return"";let r=t.patterns.map(({change:d})=>Ys(d)),o=new Map;for(let{line:d}of r)o.set(d,(o.get(d)??0)+1);let s=t.patterns.map(({change:d,members:l},u)=>{let c=r[u]??Ys(d),p=new Set(l.map(h=>e.resources[h]?.module??"")).size,f=l.filter(h=>{let b=e.resources[h];return b!==void 0&&Qs(b,t.rows[h])}).length;return Vd(d,c,u,l.length,p,(o.get(c.line)??0)>1,f)}),a=s.length>Gs+1?Gs:s.length,i=e.resourcesTruncated?`<p class="rep-cap">Counted over the ${e.resources.length} resources listed here, of ${e.resourcesTruncated.total} in the plan.</p>`:"";return['<details class="rep-card" open>','<summary class="rep-sum">','<span class="chev">\u25B6</span>','<span class="rep-kicker">Summary</span>','<span class="rep-title">Repeated changes</span>',`<span class="badge">${n}${P(n===1?" change":" changes")}</span>`,`<span class="hint rep-hint">${qd(e.repeatThreshold)}</span>`,"</summary>",`<div class="rep-body">${i}${s.slice(0,a).join("")}`,a<s.length?`<details class="rep-more"><summary>+${s.length-a} more</summary>${s.slice(a).join("")}</details>`:"","</div>","</details>"].join("")}function br(e){let t=(e.dataReads??[]).length;return t===0?0:Math.max(t,e.counts.read)}function Jd(e,t,n){let r=e.counts.read>t.length?`<div class="banner">Showing ${t.length} of ${e.counts.read} data source reads. Raise <code>max-resources</code> to see the rest.</div>`:"";return['<section class="block">',`<h2>Data source reads (${t.length})</h2>`,'<p class="panel-note">Data sources terraform will read when this plan is applied. Reading a data source changes no infrastructure.</p>',r,zd(t,n),"</section>"].join("")}function Gd(e,t){let n=e.resources.filter(l=>We(l.action)).length,r=n>0&&n<=kd,o=e.resources.map((l,u)=>({module:l.module,res:l,index:u})),s=rt(o).flatMap(([,l])=>l.map(({res:u,index:c})=>({res:u,index:c,anchor:en(e.slug,u.address,t),open:r&&We(u.action)}))),a=e.drift.map((l,u)=>({res:l,index:u,anchor:en(`${e.slug}-drift`,l.address,t),open:!1})),i=(e.dataReads??[]).map((l,u)=>({module:l.module,res:l,index:u})),d=br(e)===0?[]:rt(i).flatMap(([,l])=>l.map(({res:u,index:c})=>({res:u,index:c,anchor:en(e.slug,u.address,t),open:!1})));return{changes:s,drift:a,reads:d}}function Yd(e,t){return e.map(r=>Gd(r,t)).map((r,o)=>{let s=e[o];return{...r,groups:Wo(r.changes,a=>en(s.slug,a,t)),repeat:oo(s.resources,s.repeated??[])}})}var pr=3;function Xd(e,t,n){return`#${encodeURIComponent(e)}/${t}/${encodeURIComponent(n)}`}function Zd(e,t){let n=e.counts.delete+e.counts.replace;if(n===0)return"";let r=t.filter(s=>We(s.res.action)).sort((s,a)=>s.index-a.index),o=r.slice(0,pr).map(s=>`<a class="risk-link js-jump" href="${w(Xd(e.slug,"changes",s.anchor))}">${w(s.res.address)}</a>`);return r.length>pr&&o.push(`<span class="risk-more">+${r.length-pr} more</span>`),['<div class="banner danger risk">',`<div class="risk-text"><strong>${n} resource(s) will be destroyed or replaced.</strong> Review the highlighted entries before approving.</div>`,o.length>0?`<div class="risk-list">${o.join('<span class="risk-sep" aria-hidden="true">\xB7</span>')}</div>`:"",r.length>0?`<button type="button" class="icon-btn risk-only js-only-risky">Show only these ${r.length}</button>`:"","</div>"].join("")}function Qd(e){return["replace","delete"].filter(t=>e[t]>0).map(t=>`<span class="ol-mark c-${t}">${w(ee[t])}${e[t]}${P(` ${we[t]}`)}</span>`).join("")}function Xs(e,t,n,r){return`<button type="button" class="ol-link" data-target="${w(e)}"><span class="ol-name">${w(t)}</span>${Qd(r)}<span class="ol-rv rv-ui">0<span aria-hidden="true">/</span><span class="sr"> of</span></span><span class="ol-n">${n}${P(n===1?" resource":" resources")}</span><span class="sr rv-ui"> reviewed</span></button>`}function ec(e,t,n){if(t.length===0)return"";let r=t.map(o=>{let s=Lt(o.module),a=o.types.map(i=>`<li>${Xs(i.id,i.type,i.members.length,i.tally)}</li>`).join("");return['<li class="ol-mod">','<div class="ol-row">',`<button type="button" class="ol-toggle" aria-expanded="${o.open}" aria-label="Types in ${w(s)}"><span class="chev">\u25B6</span></button>`,Xs(o.id,s,o.size,o.tally),"</div>",`<ul class="ol-types"${o.open?"":" hidden"}>${a}</ul>`,"</li>"].join("")}).join("");return`<nav class="outline" data-ws="${w(e.slug)}" aria-label="Outline"${n?"":" hidden"}><ul>${r}</ul></nav>`}var ra=["changes","outputs","drift","modules","data-reads","providers"],fr={changes:"Changes",outputs:"Outputs",drift:"Drift",modules:"Modules","data-reads":"Data reads",providers:"Providers"},tc=new Set(["changes","outputs","providers"]),nc=`<p class="banner ns"><strong>This page's script did not run.</strong> The whole plan is below, one section after another. Tabs, filters, review marks and links within the page need scripts to be allowed.</p>`,hr=(e,t)=>`${e}--tab-${t}`,gr=(e,t)=>`${e}--panel-${t}`,mr="main",rc=["ws-picker","skin-select","theme-toggle",mr];function oc(e){let t=new Set(rc);for(let n of e)for(let r of ra)t.add(hr(n.slug,r)),t.add(gr(n.slug,r));return t}function sc(e,t){return['<div class="rv-head rv-ui">',`<span class="rv-count"><b class="rv-d">0</b> of ${e} reviewed</span>`,'<button type="button" class="icon-btn js-rv-next rv-narrow">Next unreviewed</button>',t>0?'<button type="button" class="icon-btn js-rv-risky rv-narrow">Destructive first</button>':"",'<button type="button" class="icon-btn rv-tog js-rv-plan" aria-pressed="false"><span class="rv-bl">Mark plan reviewed</span></button>','<button type="button" class="link-btn js-rv-reset rv-narrow" disabled>Clear all marks</button>',"</div>"].join("")}function ac(e,t,n,r,o,s,a,i,d){let l=[];e.directory&&l.push(`<span>dir <code>${w(e.directory)}</code></span>`),e.workspace&&l.push(`<span>workspace <code>${w(e.workspace)}</code></span>`),l.push(`<span>terraform <code>${w(e.terraformVersion)}</code></span>`),l.push(`<span>generated <code>${w(e.generatedAt)}</code></span>`);let u=[];e.errored&&u.push('<div class="banner danger"><strong>This plan errored.</strong> Terraform could not complete planning, so the changes below may be incomplete.</div>'),u.push(Zd(e,t.changes)),e.resourcesTruncated&&u.push(`<div class="banner">Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources. Raise <code>max-resources</code> to see the rest.</div>`);let c={changes:{count:Ne(e.counts),render:()=>Fd(e,t,o,d)},outputs:{count:e.outputs.length,render:()=>Ws(e,n,s)},drift:{count:e.drift.length,render:()=>a},modules:{count:i===""?0:Kt(e.modules),render:()=>i},"data-reads":{count:br(e),render:()=>Jd(e,t.reads,o)},providers:{count:(e.providers??[]).length,render:()=>_d(e)}},p=ta&&t.repeat.patterns.length>0,f=ra.filter(y=>y==="changes"||(y==="modules"?i!=="":c[y].count>0)),h=f.map(y=>{let S=y==="changes";return`<button type="button" class="tab" role="tab" id="${w(hr(e.slug,y))}" data-tab="${y}" aria-controls="${w(gr(e.slug,y))}" aria-selected="${S}" tabindex="${S?0:-1}">${w(fr[y])}<span class="tab-sep"> </span><span class="n">${c[y].count}</span></button>`}).join(""),b=c.changes.render(),g=f.map(y=>(tc.has(y)?`<h2 class="ns ns-h">${w(fr[y])} (${c[y].count})</h2>`:"")+`<div class="tabpanel${y==="changes"&&p?" fold-rep":""}" role="tabpanel" id="${w(gr(e.slug,y))}" aria-labelledby="${w(hr(e.slug,y))}" data-panel="${y}" tabindex="0">${y==="changes"?b:c[y].render()}</div>`).join(""),x=t.changes.length>0,m=x?` data-rv-key="${w(d.key(()=>vo(r,e.slug,()=>b)))}"`:"",k=t.changes.filter(y=>We(y.res.action)).length;return[`<section class="ws" data-ws="${w(e.slug)}" data-filter="all"${m}>`,`<div class="ws-head"><h1>${w(e.label)}</h1>${x?sc(t.changes.length,k):""}<div class="sub">${l.join("")}</div></div>`,jd(e,f.includes("data-reads")),u.join(""),`<div class="tabs" role="tablist" aria-label="Plan sections">${h}</div>`,g,"</section>"].join("")}function ic(e){return['<div class="ws-picker-wrap">','<label for="ws-picker">Workspace</label>',`<select class="ws-picker" id="ws-picker">${e.map(n=>`<option value="${w(n.slug)}">${w(n.label)} \u2014 ${w(Xt(n.counts))}</option>`).join("")}</select>`,"</div>"].join("")}function lc(e,t){let n=e.map((o,s)=>ec(o,t[s]?.groups??[],s===0)).join("");return n===""?"":[`<div class="outline-box"${(t[0]?.groups.length??0)===0?" hidden":""}>`,'<div class="ol-head"><h2>Outline</h2><span class="ol-sub">module \u203A type</span></div>','<input type="search" class="ol-filter" placeholder="Filter outline\u2026" aria-label="Filter outline">',n,'<p class="ol-note">Red and purple counts mark groups that destroy or replace.</p>',"</div>"].join("")}function dc(e,t,n){let r=t.changes.length;if(r===0)return"";let o=t.changes.filter(a=>We(a.res.action)).length,s=t.groups.length;return[`<div class="rv-box rv-ui" data-ws="${w(e.slug)}"${n?"":" hidden"}>`,`<div class="rv-top"><h2>Review</h2><span class="rv-count"><b class="rv-d">0</b> of ${r} reviewed</span></div>`,`<progress class="rv-bar" max="${r}" value="0" aria-label="Review progress"></progress>`,`<p class="rv-mods">0 of ${s} module${s===1?"":"s"} fully reviewed</p>`,'<div class="rv-acts">','<button type="button" class="icon-btn js-rv-next">Next unreviewed<span class="kbd kb-hint" aria-hidden="true">n</span></button>',o>0?'<button type="button" class="icon-btn js-rv-risky">Destructive first</button>':"","</div>",'<button type="button" class="icon-btn rv-tog js-rv-plan" aria-pressed="false"><span class="rv-bl">Mark entire plan reviewed</span></button>','<p class="rv-note">',o>0?`Asks to confirm while a destroy or replace is unreviewed (<span class="rv-dn">${o}</span> now). `:"",'<button type="button" class="link-btn js-rv-reset" disabled>Clear all marks</button>',"</p>","</div>"].join("")}function cc(e,t){let r=e.map((s,a)=>dc(s,t[a],a===0)).join("")+lc(e,t);if(e.length<2)return r===""?"<div></div>":`<aside class="sidebar">${r}</aside>`;let o=e.map(s=>{let a=["create","update","replace","delete"].map(i=>{let d=s.counts[i];return`<span class="${d===0?"zero":`c-${i}`}">${w(ee[i])}${d}</span>`}).join("");return[`<button type="button" class="ws-link" data-ws="${w(s.slug)}">`,`<span class="name">${w(s.label)}</span>`,s.directory?`<span class="dir">${w(s.directory)}</span>`:"",`<span class="mini">${a}</span>`,"</button>"].join("")}).join("");return`<aside class="sidebar"><h2>Workspaces (${e.length})</h2><nav aria-label="Workspaces">${o}</nav>${r}</aside>`}function uc(e){let t=e.meta,n=[];if(t.repo&&n.push(`<span>${w(t.repo)}</span>`),t.prNumber){let o=t.repo?Ie(`https://github.com/${t.repo}/pull/${t.prNumber}`):void 0,s=`#${t.prNumber}`;n.push(o?`<a href="${w(o)}" rel="noopener noreferrer">${w(s)}</a>`:`<span>${w(s)}</span>`)}t.sha&&n.push(`<code>${w(t.sha.slice(0,7))}</code>`);let r=Ie(t.runUrl);return r&&n.push(`<a href="${w(r)}" rel="noopener noreferrer">workflow run</a>`),`<div class="meta">${n.join("")}</div>`}var pc=[[["j","k"],"next / previous resource"],[["[","]"],"previous / next module"],[["o"],"open or close"],[["v"],"mark reviewed"],[["Shift","v"],"mark module reviewed"],[["n"],"next unreviewed"],[["/"],"filter"]],fc=[[["j","k"],"next / previous output, in the Outputs tab"]],hc=[[["j","k"],"next / previous drifted resource, in the Drift tab"],[["o"],"open or close the current drifted resource"]];function gc(e,t,n){let o=[...e?pc:[],...t?fc:[],...n?hc:[]].map(([i,d])=>`<li>${i.map(u=>`<span class="kbd">${w(u)}</span>`).join(i[0]==="Shift"?" + ":" / ")} ${w(d)}</li>`).join(""),s=[...e?["Changes"]:[],...t?["Outputs"]:[],...n?["Drift"]:[]];return['<details class="keys kb-ui" open>',"<summary>Keyboard shortcuts</summary>",`<label class="keys-on"><input type="checkbox" class="js-keys" checked>Single-key shortcuts in ${s.length===1?`the ${s[0]} tab`:`the ${s.slice(0,-1).join(", ")} and ${s[s.length-1]} tabs`}</label>`,`<ul class="keys-list">${o}</ul>`,"</details>",e?'<div class="sr rv-live rv-ui" role="status"></div>':""].join("")}function tn(e,t){let n=r=>`'sha256-${St(r)}'`;return{script:n(e),style:n(t)}}function nn({script:e,style:t}){return["default-src 'none'",`script-src ${e}`,`style-src ${t}`,"img-src data:","base-uri 'none'","form-action 'none'"].join("; ")}var mc=tn(Zt,ht),bc=nn(mc),vr=ht+qs,vc=tn(Qt,vr),wc=nn(vc);var oa=ht+cr,yc=nn(tn(Zt,oa)),sa=vr+cr,xc=nn(tn(Qt,sa));function Zs(e,t){let n=oc(e.workspaces),r=Yd(e.workspaces,n),o=e.workspaces.map(g=>Is(g,n)),s=ts(),a=e.workspaces.filter(g=>g.outputs.length>0).length,i=Bs(a),d=e.workspaces.flatMap((g,x)=>g.drift.length>0?[{i:x,ws:g,placed:r[x].drift,changes:r[x].changes}]:[]),l=fs(d,us(d.length)),u=e.workspaces.map(()=>"");d.forEach((g,x)=>u[g.i]=l[x]);let c=e.workspaces.flatMap((g,x)=>(g.modules?.total??0)>0?[{i:x,ws:g,groups:r[x].groups}]:[]),p=$s(c,vs(c.length)),f=e.workspaces.map(()=>"");c.forEach((g,x)=>f[g.i]=p[x]);let h=e.workspaces.map((g,x)=>new jt(t?.review[x]));return{html:e.workspaces.map((g,x)=>ac(g,r[x],o[x],e.meta??{},s,i,u[x],f[x],h[x])).join(""),layouts:r,review:h,anyModules:f.some(g=>g!==""),anyOutputs:a>0}}function aa(e,t={}){let n=t.title??"Terraform plan",r=e.workspaces.length>1,o=t.theme??Fe,s=tt.map(b=>`<option value="${w(b)}"${b===o?" selected":""}>${w(xo[b])}</option>`).join(""),a=e.workspaces.some(b=>b.unmasked===!0),i=Zs(e,a?Zs(_o(e)):void 0),{layouts:d,anyModules:l,anyOutputs:u}=i,c=d.some(b=>b.changes.length>0),p=d.some(b=>b.drift.length>0),f=l?a?sa:vr:a?oa:ht,h=l?a?xc:wc:a?yc:bc;return["<!doctype html>",`<html lang="en" data-theme="light" data-skin="${w(o)}"${a?' data-sensitive="unmasked"':""}>`,"<head>",'<meta charset="utf-8">',`<meta http-equiv="Content-Security-Policy" content="${w(h)}">`,'<meta name="referrer" content="no-referrer">','<meta name="viewport" content="width=device-width, initial-scale=1">','<meta name="robots" content="noindex, nofollow">',`<title>${w(n)}</title>`,`<link rel="icon" href="data:image/svg+xml,${$d}">`,`<style>${f}</style>`,"</head>","<body>",`<a class="skip-link" href="#${mr}">Skip to changes</a>`,'<header class="topbar">',`<div class="brand"><span class="mark">\u25C8</span><span>${w(n)}</span></div>`,uc(e),'<div class="spacer"></div>','<div class="controls">',`<select class="icon-btn" id="skin-select" aria-label="Colour theme">${s}</select>`,'<button type="button" class="icon-btn" id="theme-toggle">\u263E Dark</button>',`</div>${a?`
${Ad}`:""}`,"</header>",'<div class="app">',cc(e.workspaces,d),`<main id="${mr}" tabindex="-1">${nc}${r?ic(e.workspaces):""}`+i.html+`${c||u||p?gc(c,u,p):""}</main>`,"</div>",`<footer>Generated by <strong>tf-diff-viz</strong>${t.version?` ${w(t.version)}`:""} \xB7 ${w(e.generatedAt)} \xB7 ${a?"sensitive values are shown unmasked in this file.":"sensitive values are redacted before this file is written."}</footer>`,`<script>${l?Qt:Zt}</script>`,'<div class="past-script"></div>',"</body>","</html>"].join(`
`)}var wr="0.1.0";import{parseArgs as kc}from"node:util";import $c,{basename as la,dirname as Ac,resolve as da}from"node:path";var B=class extends Error{},ca=`tf-diff-viz \u2014 visual terraform plan diffs, locally

Usage
  tf-diff-viz [options] [<label>=]<plan>...
  tf-diff-viz --run [options] [-- <terraform plan args>]

Arguments
  <plan>   A saved plan (\`terraform plan -out=tfplan\`) or the JSON from
           \`terraform show -json\`. Prefix with \`label=\` to name the workspace;
           otherwise the containing directory is used. Repeat for several roots.

Options
  -o, --out <path>       Output HTML file, or a directory to write index.html into.
                         Default: tf-diff-viz-report/index.html
      --json <path>      Also write the normalised model as JSON.
      --run              Run \`terraform plan -out=<temp>\` first, in each target
                         directory (default: the current directory).
  -C, --chdir <dir>      Directory to plan in with --run. Repeat for several roots.
      --bin <name>       Terraform binary. Use \`tofu\` for OpenTofu. Default: terraform
      --open             Open the report in the default browser when it is written.
      --data-sources     Kept for compatibility: data source reads always get
                         their own tab in the HTML report.
      --no-drift         Exclude changes made outside terraform.
      --max-resources <n>   Default: 2000
      --max-attributes <n>  Default: 500
      --repeat-threshold <n>
                         List an attribute change made identically to at least
                         this many resources once, and fold it out of their
                         cards. 0 turns it off. Default: 5
      --modules <path>   The .terraform/modules/modules.json that \`terraform init\`
                         wrote for the plan's root: adds a Modules tab. One plan
                         only. Without it there is no Modules tab.
      --base-modules <path>
                         The same file from a run on the base branch: the
                         Modules tab then compares versions with it. Needs
                         --modules.
      --title <text>     Report heading. Default: Terraform plan
      --theme <name>     github, terraform or aws. Default: github
      --show-sensitive   Show the values terraform marked sensitive in the HTML
                         report, secrets among them. --json stays masked.
                         Keep the HTML where only people allowed to see
                         those secrets can open it.
  -q, --quiet            Only print the output path (and, with
                         --show-sensitive, a warning on stderr).
  -h, --help             Show this help.
  -V, --version          Show the version.

Examples
  # Plan the current directory and open the result
  tf-diff-viz --run --open

  # Render a plan you already have
  tf-diff-viz tfplan --open

  # Several roots in one report
  tf-diff-viz prod=envs/prod/tfplan dev=envs/dev/tfplan -o plan.html

  # Pass arguments through to terraform
  tf-diff-viz --run -C infra --open -- -var-file=dev.tfvars

  # Add the Modules tab, compared with a modules.json kept from the base branch
  tf-diff-viz tfplan --modules .terraform/modules/modules.json --base-modules base.json
`;function ua(e,t=process.cwd(),n=$c){let r=n.relative(t,e);if(r===""||n.isAbsolute(r))return;let o=r.split(n.sep);return o[0]===".."?void 0:o.join("/")}function Sc(e){let t=e.indexOf("="),n=t>1,r=n?e.slice(0,t):"",o=n?e.slice(t+1):e;if(o==="")throw new B(`Missing a plan path in "${e}".`);let s=Ac(da(o));return{label:r||la(s)||"plan",path:o,dir:s}}function ia(e,t,n){if(e===void 0)return t;let r=Number(e);if(!Number.isInteger(r)||r<=0)throw new B(`--${n} must be a positive integer, got "${e}".`);return r}function Tc(e){if(e!==void 0&&e.trim()==="")throw new B("--repeat-threshold needs a value.");try{return Qr(e,"--repeat-threshold")}catch(t){throw new B(t.message)}}function pa(e){let t=e.indexOf("--"),n=t===-1?[...e]:e.slice(0,t),r=t===-1?[]:[...e.slice(t+1)],o;try{o=kc({args:n,allowPositionals:!0,options:{out:{type:"string",short:"o"},json:{type:"string"},run:{type:"boolean",default:!1},chdir:{type:"string",short:"C",multiple:!0},bin:{type:"string"},open:{type:"boolean",default:!1},"data-sources":{type:"boolean",default:!1},"no-drift":{type:"boolean",default:!1},"max-resources":{type:"string"},"max-attributes":{type:"string"},"repeat-threshold":{type:"string"},modules:{type:"string"},"base-modules":{type:"string"},title:{type:"string"},theme:{type:"string"},"show-sensitive":{type:"boolean",default:!1},quiet:{type:"boolean",short:"q",default:!1},help:{type:"boolean",short:"h",default:!1},version:{type:"boolean",short:"V",default:!1}}})}catch(h){throw new B(h.message)}let s=o.values;if(s.help)return"help";if(s.version)return"version";let a=s.run===!0,i=s.chdir??[];if(!a&&i.length>0)throw new B("--chdir only applies with --run. Pass a plan path instead.");if(a&&o.positionals.length>0)throw new B("--run generates the plans itself, so it takes no plan arguments.");if(!a&&o.positionals.length===0)throw new B("No plan given. Pass a plan file, or use --run to create one.");if(!a&&r.length>0)throw new B("Arguments after `--` are forwarded to terraform, which needs --run.");let d=a?(i.length>0?i:["."]).map(h=>{let b=da(h);return{label:la(b)||"plan",path:"",dir:b}}):o.positionals.map(Sc),l=new Set;for(let h of d){if(l.has(h.label))throw new B(`Duplicate workspace label "${h.label}". Give one an explicit \`label=path\` prefix.`);l.add(h.label)}let u={targets:d,out:s.out??"tf-diff-viz-report",run:a,bin:s.bin??"terraform",open:s.open===!0,includeDataSources:s["data-sources"]===!0,includeDrift:s["no-drift"]!==!0,maxResources:ia(s["max-resources"],2e3,"max-resources"),maxAttributes:ia(s["max-attributes"],500,"max-attributes"),repeatThreshold:Tc(s["repeat-threshold"]),title:s.title??"Terraform plan",theme:ko(s.theme),quiet:s.quiet===!0,showSensitive:s["show-sensitive"]===!0,terraformArgs:r},c=s.json;c&&(u.json=c);let p=s.modules,f=s["base-modules"];if(p==="")throw new B("--modules needs a path.");if(f==="")throw new B("--base-modules needs a path.");if(f!==void 0&&p===void 0)throw new B("--base-modules is compared with --modules, so it needs --modules too.");if(p!==void 0&&d.length>1)throw new B("--modules belongs to one plan's root, so it takes exactly one plan.");return p!==void 0&&(u.modules=p),f!==void 0&&(u.baseModules=f),u}var ga="\x1B",bt=(e,t)=>process.stdout.isTTY?`${ga}[${e}m${t}${ga}[0m`:t,Lc=e=>bt("1",e),yr=e=>bt("2",e),rn=e=>bt("31",e),Nc=e=>bt("32",e),xr=e=>bt("33",e);function ma(e,t,n){let r=Rc(e,t,{cwd:n,encoding:"utf8",maxBuffer:536870912,stdio:["ignore","pipe","inherit"]});if(r.error){let o=r.error;throw o.code==="ENOENT"?new B(`\`${e}\` is not on your PATH. Install terraform, or pass --bin (for example --bin tofu).`):o}return{code:r.status??1,stdout:r.stdout??""}}function Ic(e,t){let n=mt(Oc(mt(_c(),"tf-diff-viz-")),"tfplan"),r=["plan","-input=false",`-out=${n}`,...t.terraformArgs];t.quiet||process.stderr.write(yr(`$ ${t.bin} ${r.join(" ")}  (in ${e.dir})`)+`
`);let{code:o}=ma(t.bin,r,e.dir);if(o!==0)throw new B(`\`${t.bin} plan\` failed in ${e.dir}. Has the directory been initialised, and are your credentials set?`);return n}async function Pc(e,t,n){let r=await Ec(e).catch(i=>{throw i.code==="ENOENT"?new B(`Plan file not found: ${e}`):i.code==="EISDIR"?new B(`${e} is a directory. Point at the plan file itself, or use --run.`):i});if(!(r.length>=2&&r[0]===80&&r[1]===75))try{return JSON.parse(r.toString("utf8"))}catch{}let{code:s,stdout:a}=ma(n.bin,["show","-json",gt(e)],t.dir);if(s!==0)throw new B(`\`${n.bin} show -json\` failed in ${t.dir}. A saved plan can only be read from the directory it was created in, after \`terraform init\`.`);try{return JSON.parse(a)}catch{throw new B(`${n.bin} did not produce valid JSON for ${e}.`)}}function Dc(e){let t=process.platform==="darwin"?"open":process.platform==="win32"?"start":"xdg-open",n=Cc(t,[e],{detached:!0,stdio:"ignore",shell:process.platform==="win32"});n.on("error",()=>{process.stderr.write(xr(`Could not open a browser. Open ${e} yourself.`)+`
`)}),n.unref()}function Bc(e){let t=sn(e.counts)>0?rn:Ne(e.counts)>0?xr:Nc,n=(e.providers??[]).map(o=>o.label).join(", "),r=`  ${Lc(e.label.padEnd(22))} ${t(Xt(e.counts))}`;return n?`${r}
  ${" ".repeat(22)} ${yr(`providers: ${n}`)}`:r}async function zc(e){let t=pa(e);if(t==="help")return process.stdout.write(ca),0;if(t==="version")return process.stdout.write(`${wr}
`),0;let n=t,r=[],o=[],s=new Set,a=new Date,i;if(n.modules!==void 0){let u=await fn(n.modules,"--modules");i=n.baseModules!==void 0?{manifest:u,base:await fn(n.baseModules,"--base-modules")}:{manifest:u}}for(let u of n.targets){let c=n.run?Ic(u,n):u.path,p=await Pc(c,u,n),f=ua(u.dir),h={label:u.label,slug:$r(wt(u.label),s),now:()=>a,...f!==void 0?{directory:f}:{},includeDataSources:n.includeDataSources,includeDrift:n.includeDrift,maxResources:n.maxResources,maxAttrsPerResource:n.maxAttributes,repeatThreshold:n.repeatThreshold,...i?{modules:i}:{}},b=Rn(p,h);r.push(b),o.push(n.showSensitive?Rn(p,{...h,showSensitive:!0}):b)}let d={schema:2,generatedAt:a.toISOString(),workspaces:r,counts:r.reduce((u,c)=>kr(u,c.counts),Ge()),meta:{}},l=jc(n.out)===".html"?gt(n.out):mt(gt(n.out),"index.html");if(await fa(mt(l,".."),{recursive:!0}),await ha(l,aa({...d,workspaces:o},{title:n.title,theme:n.theme,version:`v${wr}`}),"utf8"),n.json){let u=gt(n.json);await fa(mt(u,".."),{recursive:!0}),await ha(u,`${JSON.stringify(d,null,2)}
`,"utf8")}if(n.quiet)process.stdout.write(`${l}
`);else{process.stdout.write(`
`);for(let u of r)process.stdout.write(`${Bc(u)}
`);process.stdout.write(`
  ${yr("report")} ${Mc(l).href}

`)}return n.showSensitive&&process.stderr.write(`${xr("warning")} ${l} shows the values terraform marked sensitive, secrets among them. Do not commit, upload or share it; keep it where only people allowed to see those secrets can open it.${n.json?` ${gt(n.json)} stays masked.`:""}
`),n.open&&Dc(l),0}zc(process.argv.slice(2)).then(e=>process.exit(e)).catch(e=>{e instanceof B?process.stderr.write(`${rn("error")} ${e.message}

Run \`tf-diff-viz --help\`.
`):e instanceof Ee||e instanceof D?process.stderr.write(`${rn("error")} ${e.message}
`):process.stderr.write(`${rn("error")} ${e instanceof Error?e.stack:String(e)}
`),process.exit(1)});
