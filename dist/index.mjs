import{randomUUID as pi}from"node:crypto";import{appendFileSync as Qr}from"node:fs";import{EOL as Ye}from"node:os";function fi(e){return e.replace(/%/g,"%25").replace(/\r/g,"%0D").replace(/\n/g,"%0A")}function hi(e){return e.replace(/^[ \t]*::/gm,t=>` ${t}`)}function kn(e,t){process.stdout.write(`::${e}::${fi(t)}${Ye}`)}function je(e,t={}){let n=(process.env[`INPUT_${e.replace(/ /g,"_").toUpperCase()}`]??"").trim();if(t.required&&n==="")throw new Error(`Input required and not supplied: ${e}`);return n}function Fe(e){process.stdout.write(hi(e)+Ye)}function Xe(e){kn("debug",e)}function $e(e){kn("warning",e)}function gi(e){kn("error",e)}function $n(e){process.exitCode=1,gi(e)}function mi(e,t,n){let r=`tfdv_${pi()}`;if(t.includes(r)||n.includes(r))throw new Error("Refusing to write a value that contains the output delimiter.");if(/[\r\n]/.test(t))throw new Error(`Invalid output name: ${JSON.stringify(t)}`);Qr(e,`${t}<<${r}${Ye}${n}${Ye}${r}${Ye}`,"utf8")}function K(e,t){let n=process.env.GITHUB_OUTPUT;if(!n){Xe(`GITHUB_OUTPUT is not set; dropping output "${e}".`);return}let r=typeof t=="string"?t:t==null?"":JSON.stringify(t);mi(n,e,r)}function eo(e){let t=process.env.GITHUB_STEP_SUMMARY;if(!t)throw new Error("GITHUB_STEP_SUMMARY is not set.");Qr(t,e.endsWith(`
`)?e:`${e}${Ye}`,"utf8")}var bi="https://api.github.com",vi="2022-11-28";var ut=class extends Error{constructor(n,r){super(n);this.status=r;this.name="GitHubApiError"}status};function wi(e){let t;try{t=new URL(e)}catch{throw new Error(`GITHUB_API_URL is not a valid URL: ${e}`)}let n=t.hostname==="localhost"||t.hostname==="127.0.0.1";if(t.protocol!=="https:"&&!(t.protocol==="http:"&&n))throw new Error(`Refusing to send a token to a non-HTTPS API URL: ${t.origin}`);if(t.username||t.password)throw new Error("GITHUB_API_URL must not contain credentials.");return`${t.origin}${t.pathname.replace(/\/+$/,"")}`}var An=class{#e;#t;constructor(t,n=process.env.GITHUB_API_URL||bi){if(/[\r\n]/.test(t))throw new Error("The GitHub token contains a line break.");this.#e=t,this.#t=wi(n)}async request(t,n,r={}){let o=n.map(c=>encodeURIComponent(String(c))).join("/"),a=new URL(`${this.#t}/${o}`);for(let[c,u]of Object.entries(r.query??{}))u!==void 0&&a.searchParams.set(c,String(u));let s={accept:"application/vnd.github+json",authorization:`Bearer ${this.#e}`,"user-agent":"tf-diff-viz","x-github-api-version":vi},i={method:t,headers:s,redirect:"error",signal:AbortSignal.timeout(3e4)};r.body!==void 0&&(s["content-type"]="application/json",i.body=JSON.stringify(r.body));let l;try{l=await fetch(a,i)}catch(c){let u=c instanceof Error?c.message:String(c);throw new ut(`${t} /${o} failed: ${u}`,0)}let d=await l.text();if(!l.ok){let c=l.statusText;try{let u=JSON.parse(d);typeof u.message=="string"&&(c=u.message)}catch{}throw new ut(`${t} /${o} returned ${l.status}: ${c}`,l.status)}if(d!=="")try{return JSON.parse(d)}catch{throw new ut(`${t} /${o} returned a body that is not JSON.`,l.status)}}async*paginate(t,n={},r=100){for(let o=1;o<=100;o++){let a=await this.request("GET",t,{query:{...n,per_page:r,page:o}});if(!Array.isArray(a)||(yield a,a.length<r))return}}};function to(e){return new An(e)}import{mkdir as Uu,writeFile as di}from"node:fs/promises";import{basename as Bu,join as Nt,resolve as zu}from"node:path";import{constants as bo}from"node:fs";import{open as Bi}from"node:fs/promises";var Pt=["create","update","replace","delete","forget","read"],Sn=["touched","untouched","unplanned","deleted-create","deleted-unplanned","planned-other","incomplete","cut","other"];var pt=["create","update","replace","delete","forget"];function ft(){return{create:0,update:0,replace:0,delete:0,forget:0,read:0,"no-op":0}}function no(e,t){let n=ft();for(let r of Object.keys(n))n[r]=e[r]+t[r];return n}function ve(e){return e.create+e.update+e.replace+e.delete+e.forget}function le(e){return e.delete+e.replace}function U(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}function Ae(e,t){if(e===t)return!0;if(e===null||t===null||e===void 0||t===void 0||typeof e!=typeof t)return!1;if(Array.isArray(e)||Array.isArray(t))return!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length?!1:e.every((n,r)=>Ae(n,t[r]));if(typeof e=="object"){let n=e,r=t,o=Object.keys(n),a=Object.keys(r);return o.length!==a.length?!1:o.every(s=>Object.hasOwn(r,s)&&Ae(n[s],r[s]))}return!1}var yi=/^[A-Za-z_][A-Za-z0-9_]*$/;function Y(e){let t="";for(let n of e)typeof n=="number"?t+=`[${n}]`:yi.test(n)?t+=t===""?n:`.${n}`:t+=`[${JSON.stringify(n)}]`;return t}function Dt(e){return e.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80)||"workspace"}function re(e){if(typeof e!="string"||e.length>2048)return;let t;try{t=new URL(e.trim())}catch{return}if(!(t.protocol!=="https:"&&t.protocol!=="http:")&&!(t.username||t.password))return t.href.replace(/[()<>[\]\s"'`]/g,n=>encodeURIComponent(n).replace(/[()']/g,r=>`%${r.charCodeAt(0).toString(16).toUpperCase()}`))}function oe(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function X(e,t){return e.length<=t?e:`${e.slice(0,Math.max(0,t-1))}\u2026`}var Qe=4*1024*1024,ro=1e5,xi=2e3,Rn=32,On=1e5,Ut=1024,Cn=256;function He(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}var co=/^[\p{ID_Start}_][\p{ID_Continue}-]*$/u;function ki(e){return e!==""&&e.length<=Ut&&e.split(".").every(t=>co.test(t))}function oo(e,t){return t.has(e)?"module":e.startsWith("test.")?"test":ki(e)?"module":"odd"}function qe(e){return e.split(".").map(t=>`module.${t}`).join(".")}var H=class extends Error{constructor(t){super(t),this.name="ModulesFileError"}},ht=e=>JSON.stringify(e.length>80?`${e.slice(0,80)}\u2026`:e);function uo(e,t){let n;try{n=JSON.parse(e)}catch(s){throw new H(`${t} is not valid JSON: ${s.message}`)}let r=He(n)?n.Modules:void 0;if(!Array.isArray(r))throw new H(`${t} has no \`Modules\` array. Expected the .terraform/modules/modules.json that \`terraform init\` writes.`);if(r.length>ro)throw new H(`${t} has ${r.length} entries; at most ${ro} are read.`);let o=new Map,a=!1;return r.forEach((s,i)=>{let l=`${t}: entry ${i+1}`;if(!He(s))throw new H(`${l} is not an object.`);let d=s.Key;if(typeof d!="string")throw new H(`${l} has no string \`Key\`.`);if(d===""){if(a)throw new H(`${t} has two entries for the root module (\`Key\` "").`);a=!0;return}if(d.length>Ut)throw new H(`${l}: \`Key\` is longer than ${Ut} characters.`);if(o.has(d))throw new H(`${t} has two entries for key ${ht(d)}; terraform writes one per module.`);let c=s.Source;if(typeof c!="string")throw new H(`${l} (${ht(d)}) has no string \`Source\`.`);if(c.length>4096)throw new H(`${l} (${ht(d)}): \`Source\` is longer than ${4096} characters.`);let u=s.Version;if(u!==void 0&&typeof u!="string")throw new H(`${l} (${ht(d)}): \`Version\` is not a string.`);if(u!==void 0&&u.length>Cn)throw new H(`${l} (${ht(d)}): \`Version\` is longer than ${Cn} characters.`);o.set(d,u?{source:c,version:u}:{source:c})}),o}function $i(e){let t={};for(let[n,r]of[["source","source"],["version_constraint","constraint"]]){let o=e[n];typeof o!="string"||o===""||(o.length>4096?t.long=!0:t[r]=o)}return t}function Ai(e){let t=new Map,n=He(e)?e.root_module:void 0;if(!He(n))return{calls:t,present:!1,cut:!1,odd:0};let r=!1,o=0,a=[{module:n,key:"",depth:0}];for(;a.length>0;){let{module:s,key:i,depth:l}=a.pop(),d=He(s)?s.module_calls:void 0;if(He(d))for(let[c,u]of Object.entries(d)){if(!co.test(c)||!He(u)){o+=1;continue}let p=i===""?c:`${i}.${c}`;if(l+1>Rn||t.size>=On||p.length>Ut){r=!0;continue}t.set(p,$i(u)),a.push({module:u.module,key:p,depth:l+1})}}return{calls:t,present:!0,cut:r,odd:o}}var Si=/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/,ao=/^[0-9A-Za-z](?:[0-9A-Za-z_-]{0,62}[0-9A-Za-z])?$/,Ci=/^[0-9a-z]{1,64}$/;function Ti(e){let[t,n,r]=e.split(":");if(r!==void 0||t===void 0||t.length>253||n!==void 0&&!/^[0-9]{1,5}$/.test(n))return!1;let o=t.split(".");return o.length>=2&&o.every(a=>Si.test(a))}function po(e){let t=e.indexOf("//"),n=t===-1?e:e.slice(0,t),r=t===-1?void 0:e.slice(t+2);if(r==="")return;let o=n.split("/"),a;if(o.length===4&&(a=o.shift(),!Ti(a))||o.length!==3)return;let[s,i,l]=o;if(!(!ao.test(s)||!ao.test(i)||!Ci.test(l)))return{...a!==void 0?{host:a}:{},namespace:s,name:i,system:l,...r!==void 0?{subdir:r}:{}}}function Bt(e){return e.startsWith("./")||e.startsWith("../")?"local":e.startsWith("git::")||e.startsWith("git@")||e.startsWith("github.com/")||e.startsWith("bitbucket.org/")?"git":po(e)?"registry":"other"}function fo(e){let t=e.indexOf("?");return t===-1?void 0:{head:e.slice(0,t),args:e.slice(t+1).split("&")}}function zt(e){let t=fo(e),n=t?t.args.filter(o=>o.startsWith("ref=")):[];if(n.length!==1)return;let r=n[0].slice(4);return r===""?void 0:r}function Ri(e,t){if(Bt(e)!=="git"||Bt(t)!=="git")return!1;let[n,r]=[zt(e),zt(t)];if(n===void 0||r===void 0||n===r)return!1;let o=a=>{let s=fo(a);return`${s.head}?${s.args.map(i=>i.startsWith("ref=")?"ref=":i).join("&")}`};return o(e)===o(t)}var so="registry.terraform.io";function ho(e){let t=e?.version;if(e===void 0||t===void 0||!Tn(t))return;let n=po(e.source);if(!n||n.host!==so||n.subdir!==void 0)return;let r=[n.namespace,n.name,n.system,t.startsWith("v")?t.slice(1):t].map(encodeURIComponent).join("/");return re(`https://${so}/modules/${r}`)}var Oi=/^(?:0|[1-9][0-9]*)$/,Ei=/^(?:0|[1-9][0-9]*|[0-9]*[A-Za-z-][0-9A-Za-z-]*)$/,_i=/^[0-9A-Za-z-]+$/;function Tn(e){if(e.length>Cn)return;let t=e.startsWith("v")?e.slice(1):e,n,r=t.indexOf("+");if(r!==-1&&(n=t.slice(r+1),t=t.slice(0,r),!n.split(".").every(c=>_i.test(c))))return;let o,a=t.indexOf("-");if(a!==-1&&(o=t.slice(a+1),t=t.slice(0,a),!o.split(".").every(c=>Ei.test(c))))return;let s=t.split(".");if(s.length!==3||!s.every(c=>Oi.test(c)))return;let[i,l,d]=s;return{major:i,minor:l,patch:d,...o!==void 0?{pre:o}:{},...n!==void 0?{build:n}:{}}}function ji(e,t){return e.length-t.length||(e<t?-1:e>t?1:0)}function Li(e,t){if(e===void 0||t===void 0)return;let[n,r]=[Tn(e),Tn(t)];if(!(!n||!r))for(let o of["major","minor","patch"]){let a=ji(r[o],n[o]);if(a!==0)return a>0?o:`${o}-down`}}var io=/[\p{ID_Start}_][\p{ID_Continue}-]*/uy,lo=/[0-9]+/y;function En(e){if(e==="")return[];let t=[],n=0;for(;;){if(!e.startsWith("module.",n))return;n+=7,io.lastIndex=n;let r=io.exec(e)?.[0];if(r===void 0)return;if(t.push(r),n+=r.length,e[n]==="["){if(n+=1,e[n]==='"'){for(n+=1;n<e.length&&e[n]!=='"';)n+=e[n]==="\\"?2:1;if(e[n]!=='"')return;n+=1}else{lo.lastIndex=n;let o=lo.exec(e)?.[0];if(o===void 0)return;n+=o.length}if(e[n]!=="]")return;n+=1}if(n===e.length)return t;if(e[n]!==".")return;n+=1}}function Mi(){return{create:0,update:0,replace:0,delete:0,forget:0}}function go(e){return pt.reduce((t,n)=>t+e[n],0)}var gt=class{root={children:new Map};values=new Map;constructor(t,n){for(let r of t){let o=this.root;for(let a of r.split(".")){let s=o.children.get(a);s||o.children.set(a,s={children:new Map}),o=s}o.value=n(r),this.values.set(r,o.value)}}walk(t,n){let r=this.root;for(let o of t){if(r=r.children.get(o),!r)return;r.value!==void 0&&n(r.value)}}};function Ii(e,t){let n=new gt(e,Mi);for(let r of t){let o=r.action;if(!pt.includes(o)||r.module.length>=4096)continue;let a=En(r.module);a&&n.walk(a,s=>s[o]+=1)}return n.values}function _n(e){if(e.call?.source)return{text:e.call.source,from:"configuration"};if(e.installed?.source)return{text:e.installed.source,from:"modules.json"};if(e.base?.source)return{text:e.base.source,from:"base"}}function Ni(e){let{installed:t,base:n}=e;return t?n?t.source!==n.source?Ri(n.source,t.source)&&t.version===n.version?"ref-changed":"source-changed":t.version===n.version?"same":"version-changed":"added":n&&!e.call?"removed":void 0}function Pi(e,t){for(let n=0;n<Math.min(e.length,t.length);n++)if(e[n]!==t[n])return e[n]<t[n]?-1:1;return e.length-t.length}var Di=e=>!e.installed&&!e.call;function Ui(e,t,n,r={total:0,baseOnly:0}){let o=e.map(u=>({row:u,names:u.key.split(".")})).sort((u,p)=>Pi(u.names,p.names)).map(({row:u})=>u),a=o.slice(0,xi),s=Ii(a.map(u=>u.key),n),i=a.map(u=>{let p=_n(u),f=p?Bt(p.text):void 0,m=f==="git"?zt(p.text):void 0,b=t.base&&u.base&&Bt(u.base.source)==="git"?zt(u.base.source):void 0,y=t.base?Ni(u):void 0,A=y==="version-changed"?Li(u.base.version,u.installed.version):void 0;return{key:u.key,...u.installed?{installed:{...u.installed}}:{},...u.call?{call:{...u.call}}:{},...t.base&&u.base?{base:{...u.base}}:{},...f?{form:f}:{},...m!==void 0?{ref:m}:{},...b!==void 0?{baseRef:b}:{},...y?{status:y}:{},...A?{bump:A}:{},changing:s.get(u.key)}}),l=Math.max(o.length,r.total),d=t.base?o.filter(Di).length:0,c=t.base?Math.min(Math.max(d,r.baseOnly),d+(l-o.length)):0;return{rows:i,total:l,...c>0?{baseOnly:c}:{},base:t.base,configuration:t.configuration,...t.configCut?{configCut:!0}:{},...t.oddCalls>0?{oddCalls:t.oddCalls}:{},...t.testEntries>0?{testEntries:t.testEntries}:{},...t.oddEntries>0?{oddEntries:t.oddEntries}:{}}}function mo(e,t,n){let r=Ai(e),o={test:0,odd:0,module:0},a=new Map;for(let[d,c]of t.manifest){let u=oo(d,r.calls);o[u]+=1,u==="module"&&a.set(d,c)}let s=t.base&&new Map([...t.base].filter(([d])=>oo(d,r.calls)==="module")),i=new Set([...a.keys(),...r.calls.keys(),...s?.keys()??[]]),l=[];for(let d of i){let c=a.get(d),u=r.calls.get(d),p=s?.get(d);l.push({key:d,...c?{installed:c}:{},...u?{call:u}:{},...p?{base:p}:{}})}return Ui(l,{base:s!==void 0,configuration:r.present,configCut:r.cut,oddCalls:r.odd,testEntries:o.test,oddEntries:o.odd},n)}async function jn(e,t){let n=await Bi(e,bo.O_RDONLY|(bo.O_NONBLOCK??0)).catch(r=>{throw r.code==="ENOENT"?new H(`${t}: file not found: ${e}`):r.code==="EACCES"?new H(`${t}: cannot read ${e} (permission denied).`):new H(`${t}: cannot open ${e}: ${r.message}`)});try{let r=await n.stat();if(!r.isFile())throw new H(`${t}: ${e} is not a file.`);if(r.size>Qe)throw new H(`${t}: ${e} is ${r.size} bytes; a modules.json is read only up to ${Qe} bytes (4 MiB).`);let o=Buffer.alloc(Qe+1),a=0;for(;;){let{bytesRead:s}=await n.read(o,a,o.length-a,a);if(s===0)break;if(a+=s,a>Qe)throw new H(`${t}: ${e} is larger than ${Qe} bytes (4 MiB), the most a modules.json is read up to.`)}return uo(o.toString("utf8",0,a),`${t} (${e})`)}catch(r){throw r instanceof H?r:new H(`${t}: cannot read ${e}: ${r.message}`)}finally{await n.close()}}var Fi=12,Hi=500;function Se(e,t){return e===!0?!0:e===!1||e===null||e===void 0?!1:Array.isArray(e)?typeof t=="number"?e[t]??!1:!1:U(e)&&Object.hasOwn(e,String(t))?e[String(t)]:!1}var qi=64;function ae(e,t=0){return e===!0?!0:e===!1||e===null||e===void 0?!1:t>=qi?!0:Array.isArray(e)?e.some(n=>ae(n,t+1)):U(e)?Object.values(e).some(n=>ae(n,t+1)):!1}function vo(e){return U(e)||Array.isArray(e)}function Vi(e,t){let n=e===void 0,r=t===void 0;return n&&!r?"add":!n&&r?"remove":"update"}function Wi(e,t){return t.some(n=>{if(n.length===0)return!1;let r=Math.min(n.length,e.length);for(let o=0;o<r;o++)if(String(n[o])!==String(e[o]))return!1;return!0})}function Ft(e,t,n,r,o,a={}){let s=a.replacePaths??[],i=a.maxDepth??Fi,l=a.maxAttrs??Hi,d=[],c=!1,u=(h,w,T,O,C,v,L)=>{if(d.length>=l){c=!0;return}let M=ae(v),F=ae(L),q=!O&&ae(C);d.push({path:Y(h),segments:[...h],kind:O?w===void 0?"add":"update":Vi(w,T),before:M?void 0:w,after:F||O?void 0:T,beforeSensitive:M,afterSensitive:F,unknown:O,...q?{partlyUnknown:!0}:{},forcesReplacement:Wi(h,s)})},p=(h,w,T,O,C,v,L)=>{if(c)return;let M=O===!0,F=C===!0,q=v===!0;if(M){u(h,w,T,!0,O,C,v);return}if(F||q){Ae(w,T)||u(h,w,T,!1,O,C,v);return}if(!vo(w)&&!vo(T)||L>=i){Ae(w,T)||u(h,w,T,!1,O,C,v);return}let I=Array.isArray(w),te=Array.isArray(T),ue=U(w),z=U(T),se=(I||w==null)&&(te||T==null)&&(I||te),Q=(ue||w==null)&&(z||T==null)&&(ue||z);if(se){let k=I?w:[],R=te?T:[],j=Math.max(k.length,R.length);for(let g=0;g<j;g++){if(c)return;p([...h,g],g<k.length?k[g]:void 0,g<R.length?R[g]:void 0,Se(O,g),Se(C,g),Se(v,g),L+1)}return}if(Q){let k=ue?w:{},R=z?T:{},j=new Set([...Object.keys(k),...Object.keys(R)]);if(U(O))for(let g of Object.keys(O))j.add(g);for(let g of[...j].sort()){if(c)return;p([...h,g],Object.hasOwn(k,g)?k[g]:void 0,Object.hasOwn(R,g)?R[g]:void 0,Se(O,g),Se(C,g),Se(v,g),L+1)}return}Ae(w,T)||u(h,w,T,!1,O,C,v)},f=U(e)?e:{},m=U(t)?t:{},b=new Set([...Object.keys(f),...Object.keys(m)]);if(U(n))for(let h of Object.keys(n))b.add(h);let y=0,A=[];for(let h of[...b].sort()){let w=d.length;p([h],Object.hasOwn(f,h)?f[h]:void 0,Object.hasOwn(m,h)?m[h]:void 0,Se(n,h),Se(r,h),Se(o,h),1),d.length===w&&!c&&(y++,A.length<50&&A.push(h))}return{attrs:d,unchangedCount:y,unchangedPaths:A,truncated:c}}var Ji=typeof TF_DIFF_VIZ_LOCALE>"u"?void 0:TF_DIFF_VIZ_LOCALE;function we(e,t){return e.localeCompare(t,Ji)}function Mn(e){return e.length<4096}function In(e){let t=new Map,n=new Set;for(let r of e)if(!(r.mode!=="managed"||!Mn(r.address))){if(r.deposed!==void 0){n.add(r.address);continue}t.set(r.address,t.has(r.address)?null:r)}return{byAddress:t,deposed:n}}function Nn(e,t){return Mn(t)?e.byAddress.get(t):void 0}function Ht(e){return e.segments.length>0&&Y(e.segments)===e.path}var yo=e=>JSON.stringify(e);function Pn(e,t){let n=t.get(e);if(n)return n;let r={root:{next:new Map},exact:new Map,unread:0,partial:e.attrsTruncated};for(let o of e.attrs){if(!Ht(o)){r.unread+=1,r.partial=!0;continue}let a=r.root;for(let i of o.segments){let l=String(i),d=a.next.get(l);d||(d={next:new Map},a.next.set(l,d)),a=d}a.end=o.path;let s=yo(o.segments);r.exact.set(s,r.exact.has(s)?null:o)}return t.set(e,r),r}function xo(e,t){let n=e.root,r;for(let o of t){n.end!==void 0&&(r=n.end);let a=n.next.get(String(o));if(!a)return r;n=a}return!0}function wo(e){return e.action==="delete"?"deleted-unplanned":"unplanned"}function Gi(e,t,n,r){if(e.mode!=="managed"||e.deposed!==void 0||e.action!=="update"&&e.action!=="delete"||!Mn(e.address))return"other";let o=Nn(t,e.address);if(o===null)return"other";if(o===void 0)return t.deposed.has(e.address)?"other":n(e)==="cut"?"cut":wo(e);if(o.action==="no-op")return wo(e);if(e.action==="delete")return o.action==="create"?"deleted-create":"planned-other";if(o.action!=="update"&&o.action!=="replace")return"planned-other";if(e.attrs.length===0)return"other";let a=Pn(o,r),s=a.partial||e.attrsTruncated;for(let i of e.attrs){if(!Ht(i)){s=!0;continue}if(xo(a,i.segments)!==void 0)return"touched"}return s?"incomplete":"untouched"}var Ki=64;function Ln(e,t,n=0){if(n>=Ki)return!1;if(e===null||t===null)return e===t;if(typeof e=="number"||typeof t=="number")return typeof e=="number"&&typeof t=="number"&&Number.isSafeInteger(e)&&e===t;if(typeof e!="object"||typeof t!="object")return e===t;if(Array.isArray(e)||Array.isArray(t)){if(!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length)return!1;for(let o=0;o<e.length;o++)if(!Ln(e[o],t[o],n+1))return!1;return!0}let r=Object.keys(e);if(r.length!==Object.keys(t).length)return!1;for(let o of r)if(!Object.hasOwn(t,o)||!Ln(e[o],t[o],n+1))return!1;return!0}function Yi(e,t){if(e.beforeSensitive||e.unknown||e.partlyUnknown===!0||t.afterSensitive||t.unknown||t.partlyUnknown===!0)return!1;let n=e.before,r=t.after;return n===void 0!=(e.kind==="add")||r===void 0!=(t.kind==="remove")?!1:n===void 0||r===void 0?n===r:Ln(n,r)}function ko(e,t,n){let r=Pn(t,n),o=[],a=[],s=new Map,i=[];for(let l of e.attrs){if(!Ht(l))continue;let d=xo(r,l.segments);if(d===void 0)continue;if(d!==!0){let u=s.get(d);u||(u=[],s.set(d,u),a.push({path:d,attrs:u})),u.push(l);continue}o.push(l);let c=r.exact.get(yo(l.segments));c&&Yi(l,c)&&i.push(l)}return{changed:o,held:a,restored:i}}function $o(e,t,n){return{driftCut:e.attrsTruncated,plannedCut:t.attrsTruncated,driftUnread:e.attrs.filter(r=>!Ht(r)).length,plannedUnread:Pn(t,n).unread}}function Ao(e,t,n){let r=In(t),o=new Map;return e.map(a=>Gi(a,r,n,o))}var Xi=/(secret|password|passwd|token|credential|private|auth|api[_-]?key|access[_-]?key|client[_-]?secret|session|signature|certificate)/i,Zi=200;function Qi(e,t){if(Xi.test(e))return{name:e,redacted:!0,computed:!1};if(U(t)){let n=t;if(Object.hasOwn(n,"constant_value")){let r=n.constant_value,o=typeof r=="string"?r:JSON.stringify(r);return o!==void 0&&o.length>Zi?{name:e,redacted:!1,computed:!0}:{name:e,redacted:!1,computed:!1,value:r??null}}if(Array.isArray(n.references)&&n.references.length>0)return{name:e,redacted:!1,computed:!0,references:n.references}}return{name:e,redacted:!1,computed:!0}}function So(e,t,n){if(e){for(let r of e.resources??[])!r.address||!r.provider_config_key||n.set(`${t}${r.address}`,r.provider_config_key);for(let[r,o]of Object.entries(e.module_calls??{}))So(o?.module,`${t}module.${r}.`,n)}}function el(e){return e.replace(/\[[^\]]*\]$/,"")}function tl(e,t){return t?`${e}.${t}`:e}function Co(e,t){let n=U(e)?e:{},r=n.provider_config??{},o=t,a=new Map;for(let[l,d]of Object.entries(r)){let c=d.name??l.split(":").pop()?.split(".")[0]??l,u={key:l,name:c,label:tl(c,d.alias),fullName:d.full_name??"",module:d.module_address??"",settings:Object.entries(d.expressions??{}).map(([p,f])=>Qi(p,f)).sort((p,f)=>we(p.name,f.name)),resourceCount:0,changeCount:0,inferred:!1};d.alias&&(u.alias=d.alias),d.version_constraint&&(u.versionConstraint=d.version_constraint),a.set(l,u)}let s=new Map;So(n.root_module,"",s);let i=l=>{for(let[d,c]of a)if(c.name===l&&!c.alias&&c.module==="")return d;for(let[d,c]of a)if(c.name===l)return d};for(let l of o){let d=l.address;if(!d)continue;let c=(l.provider_name??"").split("/").pop()??"",u=s.get(el(d)),p=u&&a.has(u)?u:void 0;p??=i(c),p===void 0&&(p=c||"(unknown)",a.has(p)||a.set(p,{key:p,name:c||"(unknown)",label:c||"(unknown)",fullName:l.provider_name??"",module:"",settings:[],resourceCount:0,changeCount:0,inferred:!0}));let f=a.get(p);!f.fullName&&l.provider_name&&(f.fullName=l.provider_name),f.resourceCount+=1;let m=l.change?.actions??[];m.length===0||m.length===1&&m[0]==="no-op"||(f.changeCount+=1)}return[...a.values()].sort((l,d)=>d.changeCount-l.changeCount||we(l.module,d.module)||we(l.label,d.label))}var nl=new Uint32Array([1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298]),tt=64,Ro=new TextEncoder;function qt(e){return Ro.encode(e).length}function To(e,t,n,r){for(let p=0;p<16;p++,r+=4)t[p]=n[r]<<24|n[r+1]<<16|n[r+2]<<8|n[r+3];for(let p=16;p<64;p++){let f=t[p-15],m=t[p-2],b=(f>>>7|f<<25)^(f>>>18|f<<14)^f>>>3,y=(m>>>17|m<<15)^(m>>>19|m<<13)^m>>>10;t[p]=t[p-16]+b+t[p-7]+y}let o=e[0],a=e[1],s=e[2],i=e[3],l=e[4],d=e[5],c=e[6],u=e[7];for(let p=0;p<64;p++){let f=(l>>>6|l<<26)^(l>>>11|l<<21)^(l>>>25|l<<7),m=u+f+(l&d^~l&c)+nl[p]+t[p]|0,y=((o>>>2|o<<30)^(o>>>13|o<<19)^(o>>>22|o<<10))+(o&a^o&s^a&s)|0;u=c,c=d,d=l,l=i+m|0,i=s,s=a,a=o,o=m+y|0}e[0]+=o,e[1]+=a,e[2]+=s,e[3]+=i,e[4]+=l,e[5]+=d,e[6]+=c,e[7]+=u}function Oo(e){let t=Ro.encode(e),n=new Int32Array([1779033703,3144134277,1013904242,2773480762,1359893119,2600822924,528734635,1541459225]),r=new Int32Array(64),o=t.length-t.length%tt;for(let d=0;d<o;d+=tt)To(n,r,t,d);let a=t.subarray(o),s=new Uint8Array(a.length+9<=tt?tt:2*tt);s.set(a),s[a.length]=128;let i=new DataView(s.buffer);i.setUint32(s.length-8,Math.floor(t.length/536870912)),i.setUint32(s.length-4,t.length*8%4294967296);for(let d=0;d<s.length;d+=tt)To(n,r,s,d);let l=new DataView(new ArrayBuffer(32));return n.forEach((d,c)=>l.setInt32(c*4,d)),new Uint8Array(l.buffer)}function Eo(e){return Array.from(Oo(e),t=>t.toString(16).padStart(2,"0")).join("")}function Vt(e){return btoa(String.fromCharCode(...Oo(e)))}var Jt=5,mt=2,Dn=1e6,Lo=50,rl=500,ol=100,al=64,sl=256;function Mo(e,t){let n=(e??"").trim();if(n==="")return Jt;let r=/^\d{1,16}$/.test(n)?Number(n):NaN;if(r===0||r>=mt&&r<=Dn)return r;throw new Error(`${t} must be 0 (off) or a whole number from ${mt} to ${Dn}, got "${e??""}".`)}function Io(e){return e===0?0:typeof e=="number"&&Number.isSafeInteger(e)&&e>=mt&&e<=Dn?e:Jt}function Wt(e,t=0){if(t>=al)return;if(e===null||typeof e!="object")return JSON.stringify(e);let n=[];if(Array.isArray(e)){for(let r of e){let o=Wt(r??null,t+1);if(o===void 0)return;n.push(o)}return`[${n.join(",")}]`}for(let r of Object.keys(e).sort()){let o=e[r];if(o===void 0)continue;let a=Wt(o,t+1);if(a===void 0)return;n.push(`${JSON.stringify(r)}:${a}`)}return`{${n.join(",")}}`}var _o="-";function Un(e){let t=e.before===void 0?_o:Wt(e.before),n=e.after===void 0?_o:Wt(e.after);if(t===void 0||n===void 0)return;let r=`${JSON.stringify(e.path)}${e.kind}
${t}
${n}`;return r.length<=sl?`=${r}`:`#${Vt(r)}`}function No(e){return e.action==="update"||e.action==="replace"}function Po(e){return!e.beforeSensitive&&!e.afterSensitive&&!e.unknown&&e.partlyUnknown!==!0&&!e.forcesReplacement}function Bn(e,t){return e<t?-1:e>t?1:0}function jo(e,t){for(let n=0;n<e.length;n++){let r=e[n];if(No(r))for(let o of r.attrs)Po(o)&&t(n,o)}}function Do(e,t){if(!(t>=mt))return[];let n=new Map;jo(e,(a,s)=>{let i=n.get(s.path);i?i.last!==a&&(i.count+=1,i.last=a):n.set(s.path,{count:1,last:a})});let r=new Map;jo(e,(a,s)=>{if((n.get(s.path)?.count??0)<t)return;let i=Un(s);if(i===void 0)return;let l=r.get(i);l?l.members[l.members.length-1]!==a&&l.members.push(a):r.set(i,{attr:s,members:[a]})});let o=[];for(let a of r.values())a.members.length>=t&&o.push(a);return o.sort((a,s)=>s.members.length-a.members.length||Bn(a.attr.path,s.attr.path)||Bn(a.attr.kind,s.attr.kind)||a.members[0]-s.members[0]),o.slice(0,Lo).map(a=>il(a,e))}function il(e,t){let n=new Set;for(let r of e.members)n.add(t[r].module);return{path:e.attr.path,kind:e.attr.kind,before:e.attr.before,after:e.attr.after,addresses:e.members.slice(0,rl).map(r=>t[r].address),modules:[...n].sort(Bn).slice(0,ol),resourceCount:e.members.length,moduleCount:n.size}}function Uo(e,t){let n=new Map,r=new Set,o=t.slice(0,Lo);o.forEach((d,c)=>{let u=Un(d);u===void 0||n.has(u)||(n.set(u,c),r.add(d.path))});let a=o.map(()=>[]),s=[];for(let d=0;d<e.length;d++){let c=e[d],u;No(c)&&c.attrs.forEach((p,f)=>{if(!r.has(p.path)||!Po(p))return;let m=Un(p),b=m===void 0?void 0:n.get(m);if(b===void 0)return;u??=new Array(c.attrs.length).fill(-1),u[f]=b;let y=a[b];y[y.length-1]!==d&&y.push(d)}),s.push(u)}let i=new Map,l=[];return o.forEach((d,c)=>{let u=a[c];u.length<mt||(i.set(c,l.length),l.push({change:d,members:u}))}),{patterns:l,rows:s.map(d=>{if(!d)return;let c=d.map(u=>i.get(u)??-1);return c.some(u=>u>=0)?c:void 0})}}var Fn=64;function Kt(e){if(e.length<=256)return e;let t=255,n=e.charCodeAt(t-1);return n>=55296&&n<=56319&&t--,`${e.slice(0,t)}\u2026`}function nt(e){let t=[[e,0]];for(;t.length>0;){let[n,r]=t.pop();if(n===null||typeof n!="object")continue;if(r>=64)return!0;let o=Array.isArray(n)?n:Object.values(n);for(let a of o)a!==null&&typeof a=="object"&&t.push([a,r+1])}return!1}var zo=1e4,ll=/^[\x20\x21\x23-\x5b\x5d-\x7e]*$/;function Fo(e){if(ll.test(e))return e.length+2;let t=2;for(let n=0;n<e.length;n++){let r=e.charCodeAt(n);if(r===34||r===92)t+=2;else if(r<32)t+=r===8||r===9||r===10||r===12||r===13?2:6;else if(r<128)t+=1;else if(r<2048)t+=2;else if(r>=55296&&r<=56319){let o=n+1<e.length?e.charCodeAt(n+1):0;o>=56320&&o<=57343?(t+=4,n++):t+=6}else r>=56320&&r<=57343?t+=6:t+=3}return t}function rt(e){let t=0,n=[e];for(;n.length>0;){let r=n.pop();if(r===null)t+=4;else if(typeof r=="string")t+=Fo(r);else if(typeof r=="number")t+=String(r).length;else if(typeof r=="boolean")t+=r?4:5;else if(Array.isArray(r)){t+=2+Math.max(0,r.length-1);for(let o=r.length-1;o>=0;o--)n.push(r[o])}else{let o=Object.keys(r);t+=2+Math.max(0,o.length-1)+o.length;for(let a of o)t+=Fo(a),n.push(r[a])}}return t}function fe(e){return e===null?"null":Array.isArray(e)?"array":typeof e=="object"?"object":typeof e=="boolean"?"bool":typeof e=="number"?"number":"string"}function Hn(e){if(Array.isArray(e))return e.length;if(e!==null&&typeof e=="object")return Object.keys(e).length}function bt(e){let t=String(e);return e<1e3&&e>-1e3?t:t.replace(/\B(?=(\d{3})+(?!\d))/g,",")}function D(e,t){return`${bt(e)} ${t}${e===1?"":"s"}`}var zn={object:"JSON object",array:"JSON array",string:"JSON string",number:"JSON number",bool:"JSON boolean",null:"JSON null"};function vt(e,t){return e==="object"&&t!==void 0?`${zn.object} \xB7 ${D(t,"key")}`:e==="array"&&t!==void 0?`${zn.array} \xB7 ${D(t,"item")}`:zn[e]}function wt(e){return vt(fe(e),Hn(e))}var dl=/^[A-Za-z_][A-Za-z0-9_-]*$/,cl=new Set(["string","number","bool","dynamic"]),Gt=class extends Error{},Ve=class extends Error{};function yt(e,t=512){let n=[],r=0,o=s=>{if(n.push(s),r+=s.length,r>t)throw new Gt},a=(s,i)=>{if(i>Fn)throw new Ve;if(typeof s=="string"){if(!cl.has(s))throw new Ve;o(s);return}if(!Array.isArray(s)||typeof s[0]!="string")throw new Ve;let[l,d]=s;if((l==="list"||l==="set"||l==="map")&&s.length===2){o(`${l}(`),a(d,i+1),o(")");return}if(l==="tuple"&&s.length===2&&Array.isArray(d)){o("tuple(["),d.forEach((c,u)=>{u>0&&o(", "),a(c,i+1)}),o("])");return}if(l==="object"&&(s.length===2||s.length===3)&&d!==null&&typeof d=="object"&&!Array.isArray(d)){let c=Object.keys(d);if(c.length===0){o("object({})");return}o("object({ "),c.forEach((u,p)=>{p>0&&o(", "),o(`${dl.test(u)?u:JSON.stringify(u)} = `),a(d[u],i+1)}),o(" })");return}throw new Ve};try{a(e,1)}catch(s){if(s instanceof Gt)return X(n.join(""),t);if(s instanceof Ve)return;throw s}return n.join("")}function Ho(e){let t="",n=0;for(;n<e.length;){let r=e.startsWith("object(",n)?"object":e.startsWith("tuple(",n)?"tuple":"";if(r===""){t+=e[n],n++;continue}t+=r;let o=0,a=n+r.length;for(;a<e.length;a++){let s=e[a];if(s==='"')for(a++;a<e.length&&e[a]!=='"';a++)e[a]==="\\"&&a++;else if(s==="("||s==="{"||s==="[")o++;else if((s===")"||s==="}"||s==="]")&&(o--,o===0))break}if(a>=e.length)return`${t}\u2026`;n=a+1}return t}function qo(e){let t=0,n=(o,a)=>{if(o===!0)return!0;if(a>Fn||o===null||typeof o!="object")return!1;let s=Array.isArray(o)?o:Object.values(o);for(let i of s)if(++t>zo*2||n(i,a+1))return!0;return!1},r=(o,a)=>{if(o===!0)return!0;if(o===null||typeof o!="object")return;if(a>=Fn||t>=zo)return n(o,a)?!0:void 0;if(t++,Array.isArray(o)){let l=[],d=-1;for(let c=0;c<o.length;c++){let u=r(o[c],a+1);l.push(u??!1),u!==void 0&&(d=c)}return d===-1?void 0:l.slice(0,d+1)}let s=Object.create(null),i=!1;for(let l of Object.keys(o)){let d=r(o[l],a+1);d!==void 0&&(s[l]=d,i=!0)}return i?{...s}:void 0};return r(e,0)}var xt=class extends Error{};function qn(e){let t=e??[];if(t.length===0||t.length===1&&t[0]==="no-op")return{action:"no-op",createBeforeDestroy:!1};if(t.length===1){let o=t[0];if(o==="create"||o==="read"||o==="update"||o==="delete"||o==="forget")return{action:o,createBeforeDestroy:!1}}let n=t.includes("create"),r=t.includes("delete");return n&&r?{action:"replace",createBeforeDestroy:t[0]==="create"}:r?{action:"delete",createBeforeDestroy:!1}:n?{action:"create",createBeforeDestroy:!1}:t.includes("forget")?{action:"forget",createBeforeDestroy:!1}:{action:"update",createBeforeDestroy:!1}}function fl(e){if(!e)return"";let t=e.split("/");return t[t.length-1]??""}function Vo(e,t){let n=e.change??{},{action:r,createBeforeDestroy:o}=qn(n.actions),{attrs:a,unchangedCount:s,unchangedPaths:i,truncated:l}=Ft(n.before,n.after,n.after_unknown,n.before_sensitive,n.after_sensitive,{replacePaths:n.replace_paths??[],maxAttrs:t}),d=e.module_address??"",c={address:e.address??"(unknown)",module:d,type:e.type??"",name:e.name??"",mode:e.mode==="data"?"data":"managed",provider:fl(e.provider_name),action:r,createBeforeDestroy:o,attrs:a,unchangedCount:s,unchangedPaths:i,attrsTruncated:l,forcesReplacementPaths:a.filter(u=>u.forcesReplacement).map(u=>u.path)};return e.index!==void 0&&(c.index=e.index),e.action_reason&&(c.actionReason=e.action_reason),e.previous_address&&e.previous_address!==e.address&&(c.previousAddress=e.previous_address),n.importing?.id&&(c.importId=n.importing.id),e.deposed&&(c.deposed=e.deposed),c}function Wo(e,t){if(!U(e)||!Object.hasOwn(e,t))return;let n=e[t];return U(n)?n:void 0}function hl(e,t,n){let{action:r}=qn(t.actions),o=ae(t.before_sensitive)||ae(t.after_sensitive)||n.planned?.sensitive===!0||n.prior?.sensitive===!0,a=t.after_unknown===!0,s={name:Kt(e),action:r,before:o?void 0:t.before,after:o||a?void 0:t.after,sensitive:o,unknown:a};if(o)return s;let i=yt(n.planned?.type,512),l=yt(n.prior?.type,512);if(i&&(s.type=i),l&&(s.priorType=l),(nt(s.before)||nt(s.after))&&(s.tooDeep=!0),!a){let d=qo(t.after_unknown);d!==void 0&&(s.afterUnknown=d)}return s}function gl(e,t,n){if(ae(t.before_sensitive)||ae(t.after_sensitive)||n.planned?.sensitive===!0||n.prior?.sensitive===!0)return{name:Kt(e),sensitive:!0};let o={name:Kt(e),sensitive:!1},a=yt(n.planned?.type,512)??yt(n.prior?.type,512);if(a&&(o.type=a),t.after_unknown===!0||ae(t.after_unknown))return o;let s=t.after!==void 0?t.after:t.before;if(s===void 0)return o;o.kind=fe(s);let i=Hn(s);return i!==void 0&&(o.count=i),o.size=rt(s),o}var Jo={delete:0,replace:1,forget:2,update:3,create:4,read:5,"no-op":6};function Go(e,t){let n=Jo[e.action]-Jo[t.action];return n!==0?n:we(e.address,t.address)}function Ko(e,t){if(!U(e))throw new xt("Plan JSON root is not an object.");let n=e;if(!Array.isArray(n.resource_changes))throw n.values!==void 0?new xt("This file looks like terraform state, not a plan. Run `terraform show -json <planfile>` against a saved plan (`terraform plan -out=tfplan`), not `terraform show -json` with no argument."):new xt("Plan JSON has no `resource_changes` array. Expected the output of `terraform show -json <planfile>`.");let r=t.maxAttrsPerResource??500,o=t.maxResources??2e3,a=t.includeDataSources??!1,s=Io(t.repeatThreshold??Jt),i=ft(),l=[],d=[];for(let A of n.resource_changes){let h=Vo(A,r);i[h.action]+=1,h.action!=="no-op"&&(h.mode==="data"||h.action==="read"?d.push(h):l.push(h))}l.sort(Go),d.sort(Go);let c=l.slice(0,o),u=d.slice(0,o),p=[];if((t.includeDrift??!0)&&Array.isArray(n.resource_drift)){for(let w of n.resource_drift){let T=Vo(w,r);T.action!=="no-op"&&p.push(T)}let A=new Set(l.slice(c.length).map(w=>w.address)),h=Ao(p,c,w=>A.has(w.address)?"cut":"unplanned");p.forEach((w,T)=>w.outcome=h[T])}let f=[],m=[];if(U(n.output_changes)){let A=U(n.planned_values)?n.planned_values.outputs:void 0,h=U(n.prior_state)&&U(n.prior_state.values)?n.prior_state.values.outputs:void 0;for(let[w,T]of Object.entries(n.output_changes)){let O=U(T)?T:{},C={planned:Wo(A,w),prior:Wo(h,w)};if(qn(O.actions).action==="no-op"){m.push(gl(w,O,C));continue}f.push(hl(w,O,C))}f.sort((w,T)=>we(w.name,T.name)),m.sort((w,T)=>we(w.name,T.name))}let b=(t.now??(()=>new Date))(),y={schema:2,label:t.label,slug:t.slug??Dt(t.label),terraformVersion:n.terraform_version??"unknown",formatVersion:n.format_version??"unknown",generatedAt:b.toISOString(),errored:n.errored===!0,counts:i,resources:c,dataReads:u,repeated:Do(c,s),repeatThreshold:s,drift:p,outputs:f,providers:Co(n.configuration,n.resource_changes),meta:t.meta??{}};return m.length>0&&(y.unchangedOutputs={total:m.length,outputs:m.slice(0,2e3)}),a&&(y.dataReadsInMarkdown=!0),t.directory&&(y.directory=t.directory),t.workspace&&(y.workspace=t.workspace),n.timestamp&&(y.planTimestamp=n.timestamp),l.length>c.length&&(y.resourcesTruncated={shown:c.length,total:l.length}),t.modules&&(y.modules=mo(n.configuration,t.modules,c)),y}var Yo=["none","error","destroy","changes"];function Xo(e){let t=(e??"").trim().toLowerCase();if(t==="")return"error";if(Yo.includes(t))return t;throw new Error(`Invalid fail-on value "${e}". Expected one of: ${Yo.join(", ")}.`)}function Zo(e,t,n){if(n==="none")return{conclusion:"success",reason:"fail-on is set to none, so this check never fails."};if(t)return{conclusion:"failure",reason:"Terraform reported an error while planning."};let r=le(e),o=ve(e);return n==="destroy"&&r>0?{conclusion:"failure",reason:`${r} resource(s) would be destroyed or replaced and fail-on is set to destroy.`}:n==="changes"&&o>0?{conclusion:"failure",reason:`${o} resource(s) would change and fail-on is set to changes.`}:{conclusion:"success",reason:"No condition matched the configured fail-on policy."}}var Vn="tf-diff-viz:review:",ml=/^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/,bl=/^[0-9a-f]{7,64}$/i,vl=/^[A-Za-z0-9._-]{1,100}$/,wl=16;function Xt(e){return Eo(e).slice(0,wl)}function Qo(e){return Xt(JSON.stringify(e))}function ea(e){return Xt(e.map(t=>JSON.stringify(t)??"null").join(""))}function ta(e,t,n){let r=typeof e.repo=="string"&&ml.test(e.repo)&&typeof e.sha=="string"&&bl.test(e.sha),o=r?e.repo:"~",a=r?e.sha.toLowerCase():`~${Xt(n())}`,s=vl.test(t)?t:`~${Xt(t)}`;return`${Vn}${o}:${a}:${s}`}var kt=["terraform","github","aws"],ot="github",oa={terraform:"Terraform",github:"GitHub",aws:"AWS"};function aa(e){let t=(e??"").trim().toLowerCase();if(t==="")return ot;if(kt.includes(t))return t;throw new Error(`Invalid theme "${e}". Expected one of: ${kt.join(", ")}.`)}var sa='ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',ia='-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif',la={"font-ui":ia,"font-mono":sa,bg:"#ffffff","bg-sunken":"#fafafa",surface:"#ffffff","surface-alt":"#f1f2f3",border:"#dedfe3","border-strong":"#b1b2b7",text:"#0c0c0e","text-muted":"#3b3d45","text-faint":"#656a76",accent:"#1060ff","accent-contrast":"#ffffff",focus:"#1060ff",link:"#1060ff",create:"#00781e",update:"#9e4b00",delete:"#c00005",replace:"#911ced",read:"#0c56e9",forget:"#656a76","create-bg":"#f2fbf6",ok:"#00781e","ok-bg":"#f2fbf6","update-bg":"#fff9e8","delete-bg":"#fff5f5","replace-bg":"#f9f2ff","read-bg":"#f2f8ff","forget-bg":"#f1f2f3","rep-bg":"#fafafa","rep-border":"#b1b2b7","topbar-bg":"#0c0c0e","topbar-text":"#efeff1","topbar-muted":"#b2b6bd","topbar-border":"#3b3d45","topbar-link":"#8ac5ff",mark:"#a067da",shadow:"0 1px 1px rgba(101, 106, 118, 0.05), 0 2px 2px rgba(101, 106, 118, 0.05)",radius:"6px","radius-sm":"5px","radius-btn":"5px"},yl={...la,bg:"#15181e","bg-sunken":"#0d0e12",surface:"#15181e","surface-alt":"#1e2128",border:"#373a42","border-strong":"#656a76",text:"#efeff1","text-muted":"#c2c5cb","text-faint":"#8c909c",accent:"#2b89ff","accent-contrast":"#0d0e12",focus:"#2b89ff",link:"#6aa9ff",create:"#4cc45a",update:"#f0a030",delete:"#ff6b70",replace:"#c18bff",read:"#6aa9ff",forget:"#8c909c","create-bg":"rgba(76, 196, 90, 0.12)",ok:"#4cc45a","ok-bg":"rgba(76, 196, 90, 0.06)","update-bg":"rgba(240, 160, 48, 0.12)","delete-bg":"rgba(255, 107, 112, 0.12)","replace-bg":"rgba(193, 139, 255, 0.12)","read-bg":"rgba(106, 169, 255, 0.12)","forget-bg":"rgba(140, 144, 156, 0.16)","rep-bg":"#0d0e12","rep-border":"#656a76","topbar-bg":"#000000","topbar-border":"#373a42","topbar-link":"#6aa9ff",shadow:"0 1px 2px rgba(0, 0, 0, 0.5)"},da={"font-ui":ia,"font-mono":sa,bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f6f8fa",border:"#d1d9e0","border-strong":"#818b98",text:"#1f2328","text-muted":"#59636e","text-faint":"#6e7781",accent:"#0969da","accent-contrast":"#ffffff",focus:"#0969da",link:"#0969da",create:"#1a7f37",update:"#9a6700",delete:"#d1242f",replace:"#8250df",read:"#0969da",forget:"#59636e","create-bg":"#dafbe1",ok:"#1a7f37","ok-bg":"#dafbe1","update-bg":"#fff8c5","delete-bg":"#ffebe9","replace-bg":"#fbefff","read-bg":"#ddf4ff","forget-bg":"#f6f8fa","rep-bg":"#f6f8fa","rep-border":"#afb8c1","topbar-bg":"#f6f8fa","topbar-text":"#1f2328","topbar-muted":"#59636e","topbar-border":"#d1d9e0","topbar-link":"#0969da",mark:"#1f2328",shadow:"0 1px 0 rgba(31, 35, 40, 0.04)",radius:"6px","radius-sm":"6px","radius-btn":"6px"},xl={...da,bg:"#0d1117","bg-sunken":"#0d1117",surface:"#0d1117","surface-alt":"#151b23",border:"#3d444d","border-strong":"#656c76",text:"#f0f6fc","text-muted":"#9198a1","text-faint":"#7d8590",accent:"#4493f8",focus:"#1f6feb",link:"#4493f8",create:"#3fb950",update:"#d29922",delete:"#f85149",replace:"#ab7df8",read:"#4493f8",forget:"#9198a1","create-bg":"rgba(46, 160, 67, 0.15)",ok:"#3fb950","ok-bg":"rgba(46, 160, 67, 0.15)","update-bg":"rgba(187, 128, 9, 0.15)","delete-bg":"rgba(248, 81, 73, 0.15)","replace-bg":"rgba(171, 125, 248, 0.15)","read-bg":"rgba(56, 139, 253, 0.15)","forget-bg":"rgba(101, 108, 118, 0.2)","rep-bg":"#010409","rep-border":"#3d444d","topbar-bg":"#010409","topbar-text":"#f0f6fc","topbar-muted":"#9198a1","topbar-border":"#3d444d","topbar-link":"#4493f8",mark:"#f0f6fc",shadow:"0 0 0 transparent"},ca={"font-ui":'"Amazon Ember", "Open Sans", "Helvetica Neue", Roboto, Arial, sans-serif',"font-mono":'Monaco, Menlo, Consolas, "Courier Prime", Courier, "Courier New", monospace',bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f9f9fa",border:"#c6c6cd","border-strong":"#8c8c94",text:"#0f141a","text-muted":"#424650","text-faint":"#656871",accent:"#006ce0","accent-contrast":"#ffffff",focus:"#006ce0",link:"#006ce0",create:"#00802f",update:"#855900",delete:"#db0000",replace:"#7300e5",read:"#006ce0",forget:"#656871","create-bg":"#effff1",ok:"#00802f","ok-bg":"#effff1","update-bg":"#fffef0","delete-bg":"#fff5f5","replace-bg":"#f7f0ff","read-bg":"#f0fbff","forget-bg":"#f3f3f7","rep-bg":"#f6f6f9","rep-border":"#b4b4bb","topbar-bg":"#161d26","topbar-text":"#dedee3","topbar-muted":"#a4a4ad","topbar-border":"#424650","topbar-link":"#75cfff",mark:"#ff9900",shadow:"0 0 0 transparent",radius:"16px","radius-sm":"8px","radius-btn":"20px"},kl={...ca,bg:"#161d26","bg-sunken":"#161d26",surface:"#161d26","surface-alt":"#1b232d",border:"#424650","border-strong":"#656871",text:"#dedee3","text-muted":"#c6c6cd","text-faint":"#8c8c94",accent:"#42b4ff","accent-contrast":"#0f141a",focus:"#42b4ff",link:"#42b4ff",create:"#2bb534",update:"#fbd332",delete:"#ff7a7a",replace:"#bf80ff",read:"#42b4ff",forget:"#a4a4ad","create-bg":"rgba(43, 181, 52, 0.12)",ok:"#2bb534","ok-bg":"rgba(43, 181, 52, 0.06)","update-bg":"rgba(251, 211, 50, 0.1)","delete-bg":"rgba(255, 122, 122, 0.12)","replace-bg":"rgba(191, 128, 255, 0.12)","read-bg":"rgba(66, 180, 255, 0.12)","forget-bg":"rgba(164, 164, 173, 0.12)","rep-bg":"#0f141a","rep-border":"#656871","topbar-bg":"#0f141a"},na={terraform:{light:la,dark:yl},github:{light:da,dark:xl},aws:{light:ca,dark:kl}},$l=String.raw`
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
`,Al=String.raw`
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
`,Sl=String.raw`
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
`;function ua(){return[$l,Al,Sl].map(e=>e.trim()).join(`

`)}function ra(e,t){let n=Object.entries(t).map(([r,o])=>`  --${r}: ${o};`).join(`
`);return`${e} {
${n}
}`}function pa(){let e=[],t=[ot,...kt.filter(n=>n!==ot)];for(let n of t){let r=n===ot?`:root, [data-skin="${n}"]`:`[data-skin="${n}"]`;e.push(ra(r,na[n].light)),e.push(ra(`[data-skin="${n}"][data-theme="dark"]`,na[n].dark))}return e.join(`

`)}var Ce="(known after apply)",Te="(sensitive value)",ne={create:"+",update:"~",delete:"-",replace:"\xB1",read:"<=",forget:"\u2298","no-op":" "},Le={create:"to add",update:"to change",delete:"to destroy",replace:"to replace",read:"to read",forget:"to forget","no-op":"unchanged"},Me={create:"create",update:"update",delete:"destroy",replace:"replace",read:"read",forget:"forget","no-op":"no change"},fa={replace_because_tainted:"the resource instance is tainted",replace_because_cannot_update:"the provider cannot update this resource in place",replace_by_request:"replacement was requested",replace_by_triggers:"replacement was triggered by replace_triggered_by",delete_because_no_resource_config:"no configuration exists for this resource instance",delete_because_no_module:"no module instance is declared for it any more",delete_because_wrong_repetition:"wrong repetition (count or for_each) for this instance",delete_because_count_index:"because of its count index",delete_because_each_key:"because of its for_each key",delete_because_no_move_target:"there is no move target for it",read_because_config_unknown:"its configuration is unknown",read_because_dependency_pending:"a dependency is pending",read_because_check_nested:"it is nested in a check block"};function Wn(e){return e&&Object.hasOwn(fa,e)?fa[e]:void 0}function ha(e){if(e)return Wn(e)??e.replace(/_/g," ")}var Cl=2e4;function Tl(e){return e.length<=Cl&&e.includes(`
`)?e:void 0}function Z(e,t={}){let n=t.maxLength??400;if(e===void 0||e===null)return"null";let r;return typeof e=="string"?r=(t.expand?Tl(e):void 0)??JSON.stringify(e):r=t.pretty?JSON.stringify(e,null,2):JSON.stringify(e),X(r,n)}function Rl(e,t){return e.beforeSensitive?Te:Z(e.before,t)}function Ol(e,t){return e.unknown?Ce:e.afterSensitive?Te:Z(e.after,t)}function Zt(e,t){let n=Rl(e,t),r=Ol(e,t);return e.kind==="add"?r:e.kind==="remove"?n:`${n} -> ${r}`}function he(e){return e.kind==="add"?"+":e.kind==="remove"?"-":"~"}var at=class extends Error{},Jn=new Set([" ","	",`
`,"\r"]);function ga(e,t){return e<t?-1:e>t?1:0}function El(e){let t=0,n=()=>{for(;t<e.length&&Jn.has(e[t]);)t++},r=a=>{let s=a+1;for(;s<e.length;){let i=e[s];if(i==="\\")s+=2;else{if(i==='"')return s+1;s++}}return s},o=a=>{if(a>64)throw new at;n();let s=e[t];if(s==="{"){t++;let l=[];if(n(),e[t]==="}")return t++,{t:"object",entries:l};for(;;){n();let d=r(t),c=e.slice(t,d);t=d,n(),t++;let u=o(a+1),p=c.includes("\\")?JSON.parse(c):c.slice(1,-1);if(l.push({key:p,raw:c,value:u}),n(),e[t]===","){t++;continue}return t++,{t:"object",entries:l}}}if(s==="["){t++;let l=[];if(n(),e[t]==="]")return t++,{t:"array",items:l};for(;;){if(l.push(o(a+1)),n(),e[t]===","){t++;continue}return t++,{t:"array",items:l}}}if(s==='"'){let l=r(t),d=e.slice(t,l);return t=l,{t:"scalar",raw:d}}let i=t;for(;t<e.length&&!Jn.has(e[t])&&e[t]!==","&&e[t]!=="]"&&e[t]!=="}";)t++;return{t:"scalar",raw:e.slice(i,t)}};return o(1)}function Gn(e,t,n,r,o){if(e.t==="scalar"){o.push(`${t}${n}${e.raw}${r}`);return}let a=`${t}  `;if(e.t==="array"){if(e.items.length===0){o.push(`${t}${n}[]${r}`);return}o.push(`${t}${n}[`),e.items.forEach((i,l)=>Gn(i,a,"",l<e.items.length-1?",":"",o)),o.push(`${t}]${r}`);return}if(e.entries.length===0){o.push(`${t}${n}{}${r}`);return}let s=[...e.entries].sort((i,l)=>ga(i.key,l.key));o.push(`${t}${n}{`),s.forEach((i,l)=>Gn(i.value,a,`${i.raw}: `,l<s.length-1?",":"",o)),o.push(`${t}}${r}`)}function Kn(e){return Number.isFinite(e)?Object.is(e,-0)?"-0":String(e):"null"}var Qt=class extends Error{};function ma(e,t){let n=[],r=0,o=i=>{if(n.push(i),r+=i.length,n.length>t.lines||r>t.chars)throw new Qt},a=i=>typeof i=="number"?Kn(i):i==null?"null":JSON.stringify(i),s=(i,l,d,c,u)=>{if(i===null||typeof i!="object"){o(`${l}${d}${a(i)}${c}`);return}if(u>64)throw new at;let p=`${l}  `;if(Array.isArray(i)){if(i.length===0){o(`${l}${d}[]${c}`);return}o(`${l}${d}[`);for(let b=0;b<i.length;b++)s(i[b],p,"",b<i.length-1?",":"",u+1);o(`${l}]${c}`);return}let f=Object.keys(i).sort(ga);if(f.length===0){o(`${l}${d}{}${c}`);return}o(`${l}${d}{`);let m=i;for(let b=0;b<f.length;b++){let y=f[b];s(m[y],p,`${JSON.stringify(y)}: `,b<f.length-1?",":"",u+1)}o(`${l}}${c}`)};try{s(e,"","","",1)}catch(i){if(i instanceof at||i instanceof Qt||i instanceof RangeError)return;throw i}return n}function Yn(e){let t=0;for(;t<e.length&&Jn.has(e[t]);)t++;if(e[t]!=="{"&&e[t]!=="[")return;let n;try{n=JSON.parse(e)}catch{return}if(typeof n!="object"||n===null)return;let r;try{r=El(e)}catch(a){if(a instanceof at||a instanceof RangeError)return;throw a}let o=[];return Gn(r,"","","",o),o}function ba(e){let t=e.split(`
`),n=t.length>1&&t[t.length-1]==="";return n&&t.pop(),{lines:t,finalNewline:n}}var _l=1e3,jl=1e7,$t=0,va=1,Ll=2;function Ml(e,t,n,r){let o=e.length,a=t.length,s=Math.min(o+a,n),i=s+1,l=new Int32Array(2*s+3),d=[],c=0;for(let u=0;u<=s;u++){for(let p=-u;p<=u;p+=2){let m=p===-u||p!==u&&l[i+p-1]<l[i+p+1]?l[i+p+1]:l[i+p-1]+1,b=m-p,y=m;for(;m<o&&b<a&&e[m]===t[b];)m++,b++;if(c+=m-y+1,l[i+p]=m,m>=o&&b>=a)return d.push(l.slice(i-u,i+u+1)),Il(d,o,a)}if(d.push(l.slice(i-u,i+u+1)),c>r)return}}function Il(e,t,n){let r=new Uint8Array(t+n),o=r.length,a=t,s=n;for(let i=e.length-1;i>0;i--){let l=e[i-1],d=y=>l[y+i-1],c=a-s,u=c===-i||c!==i&&d(c-1)<d(c+1),p=u?c+1:c-1,f=d(p),m=f-p,b=u?f:f+1;for(;a>b;)r[--o]=$t,a--,s--;r[--o]=u?Ll:va,a=f,s=m}for(;a>0;)r[--o]=$t,a--,s--;return r.subarray(o)}function Re(e,t,n,r,o){if(o<=0)return;let a=e[e.length-1];if(a&&a.op===t&&a.a+(t==="insert"?0:a.n)===n&&a.b+(t==="delete"?0:a.n)===r){a.n+=o;return}e.push({op:t,a:n,b:r,n:o})}function Nl(e,t,n,r){let o=t,a=n,s=0;for(;s<e.length;){if(e[s]===$t){let d=0;for(;s<e.length&&e[s]===$t;)d++,s++;Re(r,"equal",o,a,d),o+=d,a+=d;continue}let i=0,l=0;for(;s<e.length&&e[s]!==$t;)e[s]===va?i++:l++,s++;Re(r,"delete",o,a,i),Re(r,"insert",o+i,a,l),o+=i,a+=l}}function wa(e,t,n={}){let r=Math.max(0,Math.floor(n.maxEdits??_l)),o=Math.max(0,n.maxCost??jl),a=e.length,s=t.length,i=0;for(;i<a&&i<s&&e[i]===t[i];)i++;let l=0;for(;l<a-i&&l<s-i&&e[a-1-l]===t[s-1-l];)l++;let d=[];Re(d,"equal",0,0,i);let c=a-i-l,u=s-i-l,p=!0;if(c===0||u===0)Re(d,"delete",i,i,c),Re(d,"insert",i+c,i,u);else{let f=new Map,m=h=>{let w=f.get(h);return w===void 0&&(w=f.size,f.set(h,w)),w},b=new Int32Array(c),y=new Int32Array(u);for(let h=0;h<c;h++)b[h]=m(e[i+h]);for(let h=0;h<u;h++)y[h]=m(t[i+h]);let A=Ml(b,y,r,o);A?Nl(A,i,i,d):(p=!1,Re(d,"delete",i,i,c),Re(d,"insert",i+c,i,u))}return Re(d,"equal",a-l,s-l,l),{ops:d,aligned:p}}function Xn(e,t=3,n=2){let r=[],o=e.map(i=>i.op!=="equal"),a=o.indexOf(!0),s=o.lastIndexOf(!0);for(let i=0;i<e.length;i++){let l=e[i];if(l.op!=="equal"){let p=r[r.length-1];p&&p.kind==="change"&&p.a+p.del===l.a&&p.b+p.ins===l.b?l.op==="delete"?p.del+=l.n:p.ins+=l.n:r.push({kind:"change",a:l.a,b:l.b,del:l.op==="delete"?l.n:0,ins:l.op==="insert"?l.n:0});continue}let d=a!==-1&&i>a?t:0,c=s!==-1&&i<s?t:0,u=l.n-d-c;if(u<Math.max(1,n)){r.push({kind:"context",a:l.a,b:l.b,n:l.n});continue}d>0&&r.push({kind:"context",a:l.a,b:l.b,n:d}),r.push({kind:"fold",a:l.a+d,b:l.b+d,n:u}),c>0&&r.push({kind:"context",a:l.a+d+u,b:l.b+d+u,n:c})}return r}var Pl=40,Dl=8,Zn=3,Ul=2,Qn=["create","update","replace","delete","forget"];function st(e){return e==="delete"||e==="replace"}function ya(e){let t={create:0,update:0,replace:0,delete:0,forget:0};for(let n of e)Qn.includes(n.action)&&(t[n.action]+=1);return t}function xa(e){return e.delete+e.replace>0}function Bl(e,t){let n=t[0];return n===void 0?e:Y([n])}function er(e){let t=[],n=[];for(let r of e.attrs){let o=Bl(r.path,r.segments);o!==""&&(r.forcesReplacement?t.includes(o)||t.push(o):n.includes(o)||n.push(o))}return[...t.map(r=>({path:r,forces:!0})),...n.filter(r=>!t.includes(r)).map(r=>({path:r,forces:!1}))]}function ka(e){let t={update:0,add:0,remove:0};for(let n of e.attrs)t[n.kind]+=1;return t}function $a(e){return e.forcesReplacementPaths.length>0||e.attrs.some(t=>t.forcesReplacement)}function zl(e,t=Ul){if(e.length<2)return[];let n=new Map;for(let r of e)if(!(r.action!=="update"&&r.action!=="replace"))for(let{path:o}of er(r))n.set(o,(n.get(o)??0)+1);return[...n.entries()].filter(([,r])=>r>=2).sort(([r,o],[a,s])=>s-o||(r<a?-1:r>a?1:0)).slice(0,t)}function Fl(e){return e.length===0?"":`most changed: ${e.map(([t,n])=>`${t} (${n})`).join(", ")}`}function en(e){return e===""?"root module":e}function Hl(e,t){return we(e,t)}function Aa(e,t){let n=new Map;for(let r of e){let o=t(r),a=n.get(o);a?a.push(r):n.set(o,[r])}return[...n.entries()].sort(([r],[o])=>Hl(r,o))}function At(e){return Aa(e,t=>t.module||"")}function ql(e){return Aa(e,t=>t.res.type)}function Sa(e,t,n=r=>Fl(zl(r))){let r=e.length<=Pl,o=new Map,a=new Map;for(let{res:i}of e){let l=o.get(i.type)??new Set;l.add(i.module||""),o.set(i.type,l);let d=a.get(i.type)??[];d.push(i),a.set(i.type,d)}let s=new Set;return At(e.map(i=>({module:i.res.module,p:i}))).map(([i,l])=>{let d=l.map(f=>f.p),c=ya(d.map(f=>f.res)),u=t(`group-${i||"root"}`),p=ql(d).map(([f,m])=>{let b=ya(m.map(A=>A.res)),y={type:f,id:t(`group-${i||"root"}--${f}`),members:m,tally:b,open:m.length<=Dl||xa(b),hint:n(m.map(A=>A.res))};return(o.get(f)?.size??0)>1&&!s.has(f)&&(s.add(f),y.typeHint=n(a.get(f)??[])),y});return{module:i,id:u,types:p,size:d.length,tally:c,open:r||xa(c)}})}var St=110,Oe=oe,B=e=>`<span class="sr">${Oe(e)}</span>`;function tn(e){let t=e.module&&e.address.startsWith(`${e.module}.`)?`${e.module}.`:"",n=`<span class="addr-own">${Oe(e.address.slice(t.length))}</span>`;return`<span class="addr">${t?`<span class="addr-mod">${Oe(t)}</span>`:""}${n}</span>`}function nn(e,t){let n=er(e);if(n.length===0)return"";let r=n.slice(0,Zn).map(({path:a,forces:s})=>`<span class="chip${s?" chip-forces":""}">${Oe(a)}</span>`),o=n.length-Zn;return o>0&&r.push(`<span class="chip chip-more">+${o}${B(" more")}</span>`),t&&r.push('<span class="chip chip-rep">only repeated changes</span>'),`<span class="chips">${r.join("")}</span>`}function ge(e,t,n){return`<span class="val ${n?"val-special":t}">${Oe(e)}</span>`}function Ie(e){return e.kind==="add"?"dl-add":e.kind==="remove"?"dl-remove":"dl-update"}function tr(e,t,n,r,o,a=""){let s=e.beforeSensitive,i=e.unknown||e.afterSensitive,l=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",d=`<span class="dl-g">${Oe(he(e))}</span>`,c=`<span class="dl-p">${o??Oe(e.path)}</span>`,u;return e.kind==="add"?u=ge(n,"val-after",i):e.kind==="remove"?u=ge(t,"val-before",s):u=ge(t,"val-before",s)+'<span class="arrow">\u2192</span>'+ge(n,"val-after",i),`<div class="dl ${Ie(e)}${r}">${d}<div class="dl-body">${c}<span class="dl-eq">=</span>${u}${l}</div>${a}</div>`}function We(e,t=!1,n,r,o={}){let a=t?" dl-rep":"",s=e.beforeSensitive,i=e.unknown||e.afterSensitive,l=y=>({before:e.beforeSensitive?Te:Z(e.before,{pretty:!0,expand:y,maxLength:n}),after:e.unknown?Ce:e.afterSensitive?Te:Z(e.after,{pretty:!0,expand:y,maxLength:n})}),d=l(!1);if(d.before.length+d.after.length<=St&&!d.before.includes(`
`)&&!d.after.includes(`
`))return tr(e,d.before,d.after,a,r,o.note);let u=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",p=`<span class="dl-g">${Oe(he(e))}</span>`,f=`<span class="dl-p">${r??Oe(e.path)}</span>`,m=l(!0),b=[];return e.kind!=="add"&&b.push(ge(`- ${m.before}`,"val-before",s)),e.kind!=="remove"&&b.push(ge(`+ ${m.after}`,"val-after",i)),`<div class="dl ${Ie(e)}${a}">${p}<div class="dl-body">${f}${u}</div><pre>${b.join(`
`)}</pre>${o.note??""}</div>`}var de=oe,Rt=2e6,Vl=1e3,Wl=1e5,Oa=2e3,Ea=2e5,_a=1e5,ja=1e7,Tt=1e4,Jl=1e5,it=20,Gl=3,La=2;function Ma(){return{rows:Oa,chars:Ea}}function Ia(){return{rows:_a,chars:ja}}var Kl=/\u0000|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;function Yl(e){return!Kl.test(e)}function Xl(e){let t=e.includes(`\r
`),n=/(?:^|[^\r])\n/.test(e);return t?n?"mixed":"CRLF":n?"LF":"none"}function rn(e){let{lines:t,finalNewline:n}=ba(e);return{text:e,lines:t,finalNewline:n,eol:Xl(e)}}function or(e){return!(e.beforeSensitive||e.afterSensitive||e.unknown||e.partlyUnknown===!0)}function on(e){if(!or(e)||[e.before,e.after].some(c=>c!=null&&typeof c!="string"))return;let n=typeof e.before=="string"&&e.kind!=="add"?e.before:void 0,r=typeof e.after=="string"&&e.kind!=="remove"?e.after:void 0,o=[n,r].filter(c=>c!==void 0);if(o.length===0||o.some(c=>c.length>Rt))return;let a=o.some(c=>c.includes(`
`));if(!a&&Z(e.before,{pretty:!0}).length+Z(e.after,{pretty:!0}).length<=St)return;let s=c=>c===""?void 0:c,i={before:s(n),after:s(r)},l={before:i.before===void 0?void 0:Yn(i.before),after:i.after===void 0?void 0:Yn(i.after)};if((i.before!==void 0||i.after!==void 0)&&(i.before===void 0||l.before!==void 0)&&(i.after===void 0||l.after!==void 0)){let c=(f,m)=>f===void 0||m===void 0?void 0:{text:f,lines:m,finalNewline:!1,eol:"none"},u={before:c(i.before,l.before),after:c(i.after,l.after)};return u.before!==void 0&&u.after!==void 0&&u.before.lines.length===u.after.lines.length&&u.before.lines.every((f,m)=>f===u.after.lines[m])?{format:"text",sameJson:!0,...nr({before:rn(n),after:rn(r)})}:{format:"json",sameJson:!1,...nr(u)}}if(a)return{format:"text",sameJson:!1,...nr({before:n===void 0?void 0:rn(n),after:r===void 0?void 0:rn(r)})}}function nr(e){return{...e.before?{before:e.before}:{},...e.after?{after:e.after}:{}}}function S(e){let t=String(e);return e<1e3&&e>-1e3?t:t.replace(/\B(?=(\d{3})+(?!\d))/g,",")}function Ge(e){return e<1e3?`${e} B`:e<1e6?`${(e/1e3).toFixed(1)} kB`:`${(e/1e6).toFixed(1)} MB`}function Ct(e){return Ge(e.bytes??qt(e.text))}function Je(e,t){return`${S(e)} ${t}${e===1?"":"s"}`}function rr(e){return de(e).replace(/\r/g,"&#13;").replace(/\u0000/g,"\uFFFD")}function Zl(e){return`
${rr(e)}`}function Ca(e){return e.length<=Tt?rr(e):`<span>${rr(e.slice(0,Tt))}<span class="lcut">\u2026 ${Je(e.length-Tt,"more character")}</span></span>`}var me=e=>Math.min(e.length,Tt);function Ta(e,t,n){return e===t?`(${S(e+1)}\u2013${S(e+n)})`:`(${S(e+1)}\u2013${S(e+n)} before, ${S(t+1)}\u2013${S(t+n)} after)`}function Ql(e){return e-it<La?[{kind:"context",a:0,b:0,n:e}]:[{kind:"context",a:0,b:0,n:it},{kind:"fold",a:it,b:it,n:e-it}]}function ed(e,t){let n=0,r=0;for(;n<e.length&&n<t.rows;){let o=me(e[n]);if(r+o>t.chars)break;r+=o,n++}return n}function td(e){let t=[e.del>0?`${S(e.del)} removed`:"",e.ins>0?`${S(e.ins)} added`:"",e.same>0?`${S(e.same)} unchanged`:""].filter(o=>o!==""),n=e.del+e.ins+e.same;return`${t.length>1?`${t.slice(0,-1).join(", ")} and ${t[t.length-1]}`:t.join("")} line${n===1?"":"s"}`}function Ra(e,t,n,r,o){let a={rows:0,chars:0};for(let h of e)if(h.kind==="context"){a.rows+=h.n;for(let w=0;w<h.n;w++)a.chars+=me(t[h.a+w])}else if(h.kind==="change"){a.rows+=h.del+h.ins;for(let w=0;w<h.del;w++)a.chars+=me(t[h.a+w]);for(let w=0;w<h.ins;w++)a.chars+=me(n[h.b+w])}let s={rows:o.rows-a.rows,chars:o.chars-a.chars},i=[],l=0,d=0,c=0,u=!0,p=!1,f={del:0,ins:0,same:0},m=h=>l+1<=o.rows&&d+h<=o.chars,b=h=>{l++,d+=me(h),h.length>Tt&&(u=!1)},y=(h,w,T,O)=>{b(O);let C=w===void 0?"":` data-o="${w+1}"`,v=T===void 0?"":` data-n="${T+1}"`;return`<li class="${h}"${C}${v}>${Ca(O)}</li>`},A=(h,w)=>r?y("ls",h,void 0,t[h]):y("lc",h,w,t[h]);for(let h of e){if(p){h.kind==="change"?(f.del+=h.del,f.ins+=h.ins):f.same+=h.n;continue}if(h.kind==="fold"){let v=0;for(let M=0;M<h.n;M++)v+=me(t[h.a+M]);let L=r?`\u22EF ${Je(h.n,"more line")} ${Ta(h.a,h.b,h.n)}`:`\u22EF ${Je(h.n,"unchanged line")} ${Ta(h.a,h.b,h.n)}`;if(h.n<=s.rows&&v<=s.chars){s.rows-=h.n,s.chars-=v;let M=[];for(let q=0;q<h.n;q++){let _=t[h.a+q];b(_),M.push(Ca(_))}let F=r?` data-o="${h.a+1}"`:` data-o="${h.a+1}" data-n="${h.b+1}"`;i.push(`<li class="lf"${F}><details><summary>${de(L)}</summary><pre class="lfp">
${M.join(`
`)}</pre></details></li>`),c++}else i.push(`<li class="lf lf-x">${de(L)}, not included in this page</li>`),u=!1;continue}if(h.kind==="context"){for(let v=0;v<h.n;v++){if(!m(me(t[h.a+v]))){p=!0,f.same+=h.n-v;break}i.push(A(h.a+v,h.b+v))}continue}let w=h.del,T=h.ins,O=0;for(let v=0;v<h.del;v++)O+=me(t[h.a+v]);for(let v=0;v<h.ins;v++)O+=me(n[h.b+v]);if(l+w+T>o.rows||d+O>o.chars){p=!0;let v=l,L=d,M=0,F=0,q=M<h.del,_=F<h.ins;for(;q||_;){if(_){let I=me(n[h.b+F]);v+1<=o.rows&&L+I<=o.chars?(v++,L+=I,F++,_=F<h.ins):_=!1}if(q){let I=me(t[h.a+M]);v+1<=o.rows&&L+I<=o.chars?(v++,L+=I,M++,q=M<h.del):q=!1}}f.del+=h.del-M,f.ins+=h.ins-F,w=M,T=F}let C=[];for(let v=0;v<w;v++)C.push(y("ld",h.a+v,void 0,t[h.a+v]));for(let v=0;v<T;v++)C.push(y("la",void 0,h.b+v,n[h.b+v]));C.length>0&&i.push(`<li class="lh"><ul>${C.join("")}</ul></li>`)}if(p){u=!1;let h=r?Je(f.same,"more line"):td(f);i.push(`<li class="lf lf-x">${de(`${h} of this value not included in this page`)}</li>`)}return{html:i.join(""),rows:l,chars:d,folds:c,complete:u}}function nd(e){return`lw${Math.min(7,Math.max(1,String(e).length))}`}function ar(e){let t=e==="page"?`No line diff: this page reached its budget for long values (${S(_a)} lines, ${S(ja)} characters) before this one.`:`No line diff: this card reached its budget for long values (${S(Oa)} lines, ${S(Ea)} characters) before this one.`;return`<p class="lv-note">${de(t)}</p>`}function rd(e){let t=e.map(r=>r.eol).filter(r=>r!=="none");if(t.length===2&&t[0]!==t[1])return`line endings ${t[0]} \u2192 ${t[1]}`;let n=t[0];if(n==="CRLF")return"CRLF line endings";if(n==="mixed")return"mixed line endings"}function Ot(e,t,n,r,o,a){let{before:s,after:i}=t,l=s!==void 0&&i!==void 0,d=i??s,c={rows:Math.min(Vl,...n.map(_=>_.rows)),chars:Math.min(Wl,...n.map(_=>_.chars))},u,p=0,f=0,m=!0;if(l){let _=(z,se)=>z.finalNewline===se.finalNewline||z.finalNewline||z.lines.length===0?z.lines:[...z.lines.slice(0,-1),`${z.lines[z.lines.length-1]}
`],I=wa(_(s,i),_(i,s));m=I.aligned;let te=0;for(let z of I.ops)te+=z.n,z.op==="delete"&&(p+=z.n),z.op==="insert"&&(f+=z.n);let ue=te<=it?Xn(I.ops,0,1/0):Xn(I.ops,Gl,La);u=Ra(ue,s.lines,i.lines,!1,c)}else{let _=d.lines.length,I=ed(d.lines,c);u=Ra(Ql(I),d.lines,d.lines,!0,c),I<_&&(u.html+=`<li class="lf lf-x">${de(`${Je(_-I,"more line")} of this value not included in this page`)}</li>`,u.complete=!1)}let b="",y=!1;if(t.origin==="value")y=u.complete;else if(Yl(d.text))if(t.format==="json"){let _=d.text.length,I=Math.min(...n.map(te=>te.chars))-u.chars;_<=Jl&&_<=I&&(u.chars+=_,b=`<details class="lv-raw"><summary>${l?"After, as in the plan":"Value as in the plan"}</summary><pre class="lv-orig">${Zl(d.text)}</pre></details>`)}else y=u.complete;for(let _ of n)_.rows-=u.rows,_.chars-=u.chars;let A=[];t.format==="json"&&A.push("formatted, keys sorted"),A.push(l?`${S(s.lines.length)} \u2192 ${Je(i.lines.length,"line")}`:Je(d.lines.length,"line")),A.push(l&&Ct(s)!==Ct(i)&&(s.text!==i.text||t.origin==="value")?`${Ct(s)} \u2192 ${Ct(i)}`:Ct(d));let h=rd(l?[s,i]:[d]);h&&A.push(h);let w=[];t.sameJson&&w.push("Both values are the same JSON once formatted with sorted keys; this is how their text differs."),l&&s.finalNewline!==i.finalNewline&&w.push(`The ${s.finalNewline?"after":"before"} value has no line break at the end.`),m||w.push("Too many lines differ to pair them up: the changed part is shown removed, then added.");let T=a===void 0?B(` of ${e.path}`):"",O=a===void 0?"":` aria-describedby="${de(a)}"`,C=[];if(u.folds>0&&C.push(`<button type="button" class="icon-btn js-lv-all" aria-pressed="false"${O}>Expand all${T}</button>`),b!==""||y){let _=y&&d.finalNewline?' data-nl="1"':"";C.push(`<button type="button" class="icon-btn js-lv-copy"${_}${O}><span class="btl">${l?"Copy after":"Copy value"}</span>${T}</button>`)}let v=!l&&e.kind==="update"?i===void 0?"after":"before":"",L=v===""?"":de(Z(v==="before"?e.before:e.after)),M=[`<span class="dl-g">${de(r)}</span>`,'<div class="dl-body">',`<span class="dl-p">${o}</span>`,v==="before"?`<span class="val val-before">${L}</span><span class="arrow">\u2192</span>`:"",`<span class="lv-fmt">${t.format==="json"?"JSON":"text"}</span>`,`<span class="lv-meta">${de(A.join(" \xB7 "))}</span>`,l?`<span class="lv-n"><span class="c-delete">-${S(p)}</span><span class="c-create">+${S(f)}</span></span>`:"",v==="after"?`<span class="arrow">\u2192</span><span class="val val-after">${L}</span>`:"",e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",C.length>0?`<span class="lv-acts dv-js">${C.join("")}</span>`:"","</div>"].join(""),F=l?Math.max(s.lines.length,i.lines.length):d.lines.length,q=['<div class="lv">',w.map(_=>`<p class="lv-note">${de(_)}</p>`).join(""),`<div class="ldv ${nd(F)}${l?"":" ldv1"}" role="group" aria-label="${de(`${l?"Line diff":"Lines"}${a===void 0?` of ${e.path}`:""}`)}"${O}>`,`<ul class="ldi">${u.html}</ul></div>`,b,"</div>"].join("");return M+q}var ce=oe,od=10;function an(e){return e.kind==="row"?[e.index]:e.rows}var Pa=e=>`${typeof e}:${e}`;function ad(e){let t=[],n=new Map;return e.forEach((r,o)=>{let a=r.segments[0];if(r.segments.length<2||a===void 0){t.push({kind:"row",index:o});return}let s=Pa(a),i=n.get(s);i||(i={kind:"group",name:a,rows:[]},n.set(s,i),t.push(i)),i.rows.push(o)}),t.map(r=>r.kind==="group"&&r.rows.length===1?{kind:"row",index:r.rows[0]}:r)}function Na(e,t){return[...e.filter(n=>!t[n].unknown),...e.filter(n=>t[n].unknown)]}function sn(e,t,n){return n===0?e:`<span class="n-all">${e}</span><span class="n-fold">${t}</span>`}function ln(e,t,n,r){let o=e.attrs,a=Ma(),s=new Map,i=(k,R)=>{if(s.has(k))return s.get(k);let j=o[k],g=on(j),$;if(g){let N=P=>P!==void 0&&(P.rows<=0||P.chars<=0);N(r)?$={note:ar("page")}:N(a)?$={note:ar("card")}:$={html:Ot(j,g,r?[a,r]:[a],he(j),R)}}return s.set(k,$),$},l=(k,R)=>{if(R===0)return ce(k.path);let j=Y(k.segments.slice(0,R));return j===""||k.path.length<=j.length||!k.path.startsWith(j)?ce(k.path):`<span class="dl-pp">${ce(j)}</span>${ce(k.path.slice(j.length))}`},d=(k,R,j,g)=>{let $=o[k],N=l($,R),P=i(k,N);return P!==void 0&&g?`<lv ${k}>`:P!==void 0&&"html"in P?`<div class="dl ${Ie($)} dl-lv${j?" dl-rep":""}">${P.html}</div>`:We($,j,void 0,N,{note:P?.note})},c=k=>k.some(R=>o[R].forcesReplacement),u=(k,R)=>k.length>0&&k.every(R),p=ad(o),f=p.filter(k=>c(an(k))),m=p.filter(k=>!c(an(k))),b=k=>an(k).every(R=>o[R].unknown),y=[...m.filter(k=>!b(k)),...m.filter(b)],A=e.action==="update"||e.action==="replace",h=(k,R)=>{let j=k.length,g=k.filter(R).length;return A?sn(`${j} changed`,`${j-g} changed, ${g} folded`,g):sn(`${j} attribute${j===1?"":"s"}`,`${j-g} shown, ${g} folded`,g)},w=(k,R,j,g,$)=>{let N=Na(k.rows,o),P=[],ie=new Map,W=[];for(let be of N){let Be=o[be].segments;if(Be.length<3){W.push({row:be});continue}let ke=Pa(Be[1]),ze=ie.get(ke);if(!ze){let ui=Y(Be.slice(0,1));ze={label:Y(Be.slice(0,2)).slice(ui.length),rows:[]},ie.set(ke,ze),W.push({sub:ke})}ze.rows.push(be)}for(let be of W){if("row"in be){P.push(d(be.row,1,R(be.row),$));continue}let Be=ie.get(be.sub),ke=Na(Be.rows,o);if(ke.length===1){P.push(d(ke[0],1,R(ke[0]),$));continue}P.push(`<div class="nb-sub${u(ke,R)?" dl-rep":""}"><div class="nb-sh">${ce(Be.label)}</div>${ke.map(ze=>d(ze,2,R(ze),$)).join("")}</div>`)}let G=g||j||k.rows.length<=od,Ue=Y([k.name]);return[`<details class="nb${u(k.rows,R)?" dl-rep":""}${G?"":" nb-c"}"${G?" open":""}>`,`<summary><span class="nb-name">${ce(Ue)}</span>`,`<span class="nb-n">${h(k.rows,R)}</span>`,c(k.rows)?'<span class="flag flag-forces">forces replacement</span>':"","</summary>",`<div class="nb-body">${P.join("")}</div>`,"</details>"].join("")},T=(k,R,j)=>{let g=k.length,$=k.filter(R).length,N=j?k.filter(ie=>o[ie].forcesReplacement).length:g;if(N===g)return sn(`${g}`,`${g-$} shown, ${$} folded`,$);let P=`${N} forcing \xB7 `;return sn(`${P}${g} row${g===1?"":"s"}`,`${P}${g-$} shown, ${$} folded`,$)},O=(k,R,j,g,$,N)=>{if(R.length===0)return"";let P=R.flatMap(an),ie=R.map(G=>G.kind==="row"?d(G.index,0,j(G.index),N):w(G,j,R.length===1,g,N)).join(""),W=$?`<div class="cs-h">${ce(k)} <span class="badge">${T(P,j,g)}</span></div>`:"";return`<div class="cs${g?" cs-forces":""}${u(P,j)?" dl-rep":""}">${W}${ie}</div>`},C=f.length>0?"Other changes":A?"Changed attributes":"Attributes",v=f.length>0&&y.length>0,L=(k,R)=>O("Forces replacement",f,k,!0,v,R)+O(C,y,k,!1,v,R),M=L(k=>t[k]===!0,!1),F=[...s.values()].some(k=>k!==void 0),q=t.some(k=>k)||F?L(()=>!1,!0):M,_=ea(o.flatMap((k,R)=>or(k)?[[R,k.kind,k.before,k.after]]:[])),I=e.actionReason,te=Wn(I),ue=I?te?`${ce(te)} <code class="rcode">${ce(I)}</code>`:`<code class="rcode">${ce(I)}</code>`:"",z="";e.action==="replace"?z=`<div class="rsum">${[ue?`<div class="rsum-i"><span class="rsum-k">Why replaced</span><span class="rsum-v">${ue}</span></div>`:"",`<div class="rsum-i"><span class="rsum-k">Order</span><span class="rsum-v">${e.createBeforeDestroy?"create before destroy":"destroy then create"}</span></div>`].join("")}</div>`:ue&&(z=`<p class="reason">${ue}</p>`);let se="";if(e.unchangedCount>0){let k=e.unchangedPaths;if(A&&k&&k.length>0){let R=e.unchangedCount-k.length,j=k.map(g=>Y([g])).join(", ");se=`<details class="un"><summary>Unchanged attributes <span class="badge">${e.unchangedCount}</span></summary><div class="un-list">${ce(j)}${R>0?ce(` and ${R} more`):""}</div></details>`}else se=`<div class="hidden-note"># (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)</div>`}let Q=[];return e.attrsTruncated&&Q.push('<div class="hidden-note"># attribute list truncated \u2014 see the full plan output</div>'),e.attrs.length===0&&e.unchangedCount===0&&Q.push('<div class="hidden-note"># no attribute level diff available</div>'),{html:z+M+n+se+Q.join(""),fingerprint:[z,q,se,...Q,_]}}var V=oe,dn=1e7,Da=5e4,Ua=3e6,sd=4e3,sr=10,id=200,ld=["touched","not-touched","deleted","other"],ir={touched:"touched",untouched:"not-touched",unplanned:"not-touched","deleted-create":"deleted","deleted-unplanned":"deleted","planned-other":"other",incomplete:"other",cut:"other",other:"other"},dd={touched:"Planned change touches this","not-touched":"No planned change to the drifted attributes",deleted:"Deleted outside terraform",other:"Other outcomes"},cd={touched:"\u25CF",untouched:"\u25CB",unplanned:"\u25CB","deleted-create":"+","deleted-unplanned":"\u2212","planned-other":"\u25C6",incomplete:"?",cut:"?",other:"\xB7"};function ud(e){return e.driftCut&&e.plannedCut?"both":e.driftCut?"drift":e.plannedCut?"planned":"paths"}var pd={drift:"Drifted attributes not all in this report",planned:"Planned change not fully in this report (attributes cut)",both:"Drifted and planned attributes not all in this report",paths:"Overlap not known"};function za(e,t,n,r="planned"){switch(e){case"touched":return"Planned change touches this";case"untouched":return"Planned change does not touch these attributes";case"unplanned":return"No change planned for this resource";case"deleted-create":return"Deleted outside terraform; create planned";case"deleted-unplanned":return"Deleted outside terraform; no change planned";case"planned-other":return t?`Planned change: ${Me[t]}`:"Other planned change";case"incomplete":return pd[r];case"cut":return`Planned change not in this report (list cut at ${S(n)})`;case"other":return"Drift detected"}}var fd={drift:"An update or replace is planned and no drifted path this report lists overlaps a path it changes, but the list of drifted attributes was cut, so the rest cannot be ruled out.",planned:"An update or replace is planned and no drifted path overlaps a path this report lists for it, but the planned change's attribute list was cut, so the rest cannot be ruled out.",both:"An update or replace is planned and no drifted path this report lists overlaps a path it lists for that change, but both attribute lists were cut, so the rest cannot be ruled out.",paths:"An update or replace is planned and no drifted path compared overlaps a path it changes, but an attribute row's path text does not match its path segments, so that row is not compared and an overlap cannot be ruled out."};function hd(e,t,n){switch(e){case"touched":return"The plan has an update or replace for this address in its resource changes, and at least one drifted attribute path equals, contains or lies inside a path that change changes. Where a planned path equals or lies inside the drifted one, the row says the planned change also changes that attribute; where only a planned path above it holds it, the row names that path, and this report does not say which part of it changes. The planned value may be a third one; a row says where it is the value from before the drift.";case"untouched":return"The plan has an update or replace for this address, and no drifted attribute path overlaps a path it changes.";case"unplanned":return"The address is not in the plan's resource changes, or is a no-op there.";case"deleted-create":return"Refresh found the resource deleted, and the plan creates the same address.";case"deleted-unplanned":return"Refresh found the resource deleted, and the plan has no change for the address.";case"planned-other":return"The plan has a change of another kind for this address; the label names it.";case"incomplete":return fd[n]+(n==="paths"?"":" The row's sentence names every reason that holds.");case"cut":return`The resource list in this report was cut at ${S(t)} and this address is not in what is left.`;case"other":return`Terraform reports drift here, and this report does not relate it to a planned change: drift other than a change or a deletion, a data source, drift of a deposed object, a planned change at this address that is for a deposed object, an address two planned changes claim, an address of ${S(4096)} characters or more (one that long may be cut in a model, so it is never matched), a drifted change with no attribute rows, or a model written before outcomes were kept.`}}function gd(e){let t=e==="update"?"changed":e==="delete"?"deleted":Me[e];return`<span class="tag tag-${e}">${V(ne[e])} ${V(t)}</span>`}var Fa=e=>`<code>${V(X(e,id))}</code>`;function Ha(e){return e.length<=1?e.join(""):`${e.slice(0,-1).join(", ")} and ${e[e.length-1]}`}function lr(e){let t=e.slice(0,sr).map(r=>Fa(r.path)),n=e.length-t.length;return n>0&&t.push(V(`${D(n,"more attribute")}`)),Ha(t)}function md(e,t){let n=t.slice(0,sr).map(o=>` The planned ${e} changes ${Fa(o.path)}, which holds ${o.attrs.length===1?"the drifted":"drifted"} ${lr(o.attrs)}.`),r=t.length-sr;return r>0&&n.push(V(` It changes ${D(r,"more attribute")} that ${r===1?"holds":"hold"} drifted ones.`)),n.join("")}function bd(e,t){let n=[];e.driftCut&&n.push("the list of drifted attributes was cut"),e.plannedCut&&n.push(`the planned ${t}'s attribute list was cut`);let r=(o,a)=>o===1?`1 ${a} row is not compared, as its path text does not match its segments`:`${S(o)} ${a} rows are not compared, as their path text does not match their segments`;return e.driftUnread>0&&n.push(r(e.driftUnread,"drifted")),e.plannedUnread>0&&n.push(r(e.plannedUnread,"planned")),Ha(n)}function vd(e,t,n,r,o,a){let s=n?.action==="replace"?"replacement":"update";switch(t){case"touched":{if(!r||r.changed.length===0&&r.held.length===0)return`The planned ${s} also changes drifted attributes.`;let i=[];r.changed.length>0&&i.push(`The planned ${s} also changes ${lr(r.changed)}.`),i.push(md(s,r.held));let l=r.restored;return l.length>0&&l.length===r.changed.length&&r.held.length===0?i.push(l.length===1?" Its planned value is the value from before the drift.":" Each one's planned value is its value from before the drift."):l.length>0&&i.push(` The planned value of ${lr(l)} is the value from before the drift.`),i.join("").trimStart()}case"untouched":return`The planned ${s} changes none of the drifted attributes.`;case"unplanned":return"The plan has no change for this resource: it is not in the plan's resource changes, or is a no-op there.";case"deleted-create":return"Deleted outside terraform. The plan creates this address.";case"deleted-unplanned":return"Deleted outside terraform. The plan has no change for this address.";case"planned-other":return n?V(`The plan's change for this resource: ${Me[n.action]}.`):"The plan has another kind of change for this resource.";case"incomplete":{let i=o?bd(o,s):"";return i===""?`No drifted path compared here overlaps a path the planned ${s} changes, but this report cannot rule an overlap out.`:V(`No drifted path compared here overlaps a path the planned ${s} changes, but ${i}, so this report cannot rule an overlap out.`)}case"cut":return V(`The resource list in this report was cut at ${S(a)} and this resource is not in what is left: any planned change for it is not in this report.`);case"other":return e.outcome===void 0?"The model this report was built from does not say what the plan does about this drift.":"This report does not relate this drift to a planned change."}}function dr(e){let t=e.outcome;return t!==void 0&&Sn.includes(t)?t:"other"}function qa(e=1){let t=Math.max(1,e),n=r=>Math.floor(r/t);return{long:{rows:Da,chars:Ua},chars:dn,waiting:t,share:{long:{rows:n(Da),chars:n(Ua)},chars:n(dn)}}}function Ba(e,t,n){let r=n*t;e.long.rows-=r*e.share.long.rows,e.long.chars-=r*e.share.long.chars,e.chars-=r*e.share.chars}var wd=`this page reached its budget for drift (${S(dn)} characters)`,cr=`what is left of this page's budget for drift (${S(dn)} characters)`,ur=`<p class="lv-note">${V(`No detail drawn: it does not fit in ${cr}.`)}</p>`,yd=64;function xd(e,t,n){return`#${encodeURIComponent(e)}/${t}/${encodeURIComponent(n)}`}function kd(e,t,n){let r=In(e.resources),o=new Map;for(let u of n)o.set(u.res,u.anchor);let a=new Map,s=e.resources.length,i=u=>Nn(r,u.address)??void 0,l=(u,p,f)=>p==="incomplete"&&f?$o(u,f,a):void 0,d=new Map;for(let u of t){let p=dr(u.res),f=l(u.res,p,i(u.res));p==="incomplete"&&d.set(u,f?ud(f):"planned")}return{ws:e,placed:t,rowOf:u=>{let p=u.res,f=dr(p),m=i(p),b=f==="touched"&&m?ko(p,m,a):void 0,y=l(p,f,m),A=b!==void 0&&!p.attrsTruncated&&p.attrs.length>0&&b.restored.length===p.attrs.length?`<span class="flag dr-back">${p.attrs.length===1?"back to the value before the drift":"back to the values before the drift"}</span>`:"",h=za(f,m?.action,s,d.get(u)),w=[`<details class="res res-${V(p.action)} dr-row" id="${V(u.anchor)}" data-dr="${ir[f]}">`,"<summary>",'<span class="chev">\u25B6</span>',gd(p.action),tn(p),nn(p,!1),A,`<span class="kind">${V(p.provider)}${p.provider&&p.type?" \xB7 ":""}${V(p.type)}</span>`,`<span class="dr-badge dr-${f}"><span class="dr-g" aria-hidden="true">${V(cd[f])}</span>${V(h)}</span>`,"</summary>"].join(""),T=m?o.get(m):void 0,O=T?` <a class="dr-link js-jump" href="${V(xd(e.slug,"changes",T))}">See planned change in Changes${B(` for ${p.address}`)}</a>`:"",C=`<p class="dr-fact">${vd(p,f,m,b,y,s)}${O}</p>`;return{placed:u,outcome:f,head:w,fact:C}},kinds:d,rows:[],bodies:[],tried:[]}}function Va(e,t){for(;e.rows.length<e.placed.length;){let n=e.rowOf(e.placed[e.rows.length]),r=n.head.length+n.fact.length+yd+ur.length;if(r>t.chars)break;t.chars-=r,e.rows.push(n),e.bodies.push(void 0),e.tried.push(0)}e.rows.forEach((n,r)=>{if(e.bodies[r]!==void 0)return;let o=t.chars+ur.length;if(o<sd||o<e.tried[r])return;let a=n.placed.res,s=ln(a,a.attrs.map(()=>!1),"",t.long);s.html.length<=o?(e.bodies[r]=s.html,t.chars=o-s.html.length):e.tried[r]=s.html.length})}function $d(e,t){t.waiting=Math.max(0,t.waiting-1);let n=t.waiting;Ba(t,n,1),Va(e,t),Ba(t,n,-1)}function Ad(e){let{ws:t,placed:n,rows:r}=e,o=t.resources.length,a=e.bodies.filter(f=>f===void 0).length,s=n.length-r.length,i=new Map;for(let f of r)i.set(ir[f.outcome],(i.get(ir[f.outcome])??0)+1);let l=(f,m,b,y)=>`<button type="button" class="pill" data-dr-f="${f}" aria-pressed="${y}">${V(m)}<span class="n">${b}</span></button>`,d=ld.filter(f=>f!=="other"||(i.get("other")??0)>0),c=r.length>0?'<div class="dr-tools dv-js"><div class="pills dr-bar" role="group" aria-label="Filter drift by outcome">'+l("all","All",r.length,!0)+d.map(f=>l(f,dd[f],i.get(f)??0,!1)).join("")+'</div><button type="button" class="icon-btn dr-all" aria-expanded="false">Expand all</button></div>':"",u=[];for(let f of Sn){let m=n.filter(y=>dr(y.res)===f);if(m.length===0)continue;let b=f==="incomplete"?Sd.filter(y=>m.some(A=>e.kinds.get(A)===y)):["planned"];for(let y of b)u.push(`<li><b>${V(za(f,void 0,o,y))}</b><span>${V(hd(f,o,y))}</span></li>`)}let p=n.length;return['<section class="block">',`<h2>Drift detected outside terraform (${p})</h2>`,`<p class="panel-note">${V(`${D(p,"resource")} changed outside terraform, as terraform's refresh found ${p===1?"it":"them"}. Each row says what this plan's own changes do at the same address, as the plan states it. The plan does not say why a change is or is not planned, and neither does this tab.`)}</p>`,`<details class="dr-defs"><summary>How each outcome is decided</summary><ul class="dr-defs-l">${u.join("")}</ul></details>`,c,s>0?`<div class="banner">${V(`${D(s,"more drifted resource")} not drawn: ${wd}.`)}</div>`:"",a>0?`<div class="banner">${V(a===1?`No detail drawn for 1 drifted resource: it does not fit in ${cr}. Its row still says what the plan does about it.`:`No detail drawn for ${D(a,"drifted resource")}: they do not fit in ${cr}. Their rows still say what the plan does about them.`)}</div>`:"",`<div class="dr-list">${r.map((f,m)=>`${f.head}<div class="res-body cb">${f.fact}${e.bodies[m]??ur}</div></details>`).join("")}</div>`,'<p class="dr-none" hidden>No drifted resource listed here has this outcome.</p>','<div class="sr dr-live" role="status"></div>',"</section>"].join("")}var Sd=["drift","planned","both","paths"];function Wa(e,t){let n=e.map(r=>kd(r.ws,r.placed,r.changes));for(let r of n)$d(r,t);for(let r of n)Va(r,t);return n.map(Ad)}var J=oe,pr=4e6,Ja=5,Cd=8,Td=["changed","major","unversioned"],Rd={changed:"Changed vs base",major:"Major",unversioned:"No version"},Od={same:"same","version-changed":"version changed","ref-changed":"ref changed","source-changed":"source changed",added:"added",removed:"removed"},fr={major:"major",minor:"minor",patch:"patch","major-down":"major down","minor-down":"minor down","patch-down":"patch down"},_t=e=>e.bump==="major"||e.bump==="major-down";function Ka(e){let t=[];return e.status!==void 0&&e.status!=="same"&&t.push("changed"),_t(e)&&t.push("major"),e.installed&&e.installed.version===void 0&&t.push("unversioned"),t}function Ya(e=1){let t=Math.max(1,e);return{chars:pr,waiting:t,share:Math.floor(pr/t)}}function Ga(e,t,n){e.chars-=n*t*e.share}var Ed=`this page reached its budget for module rows (${S(pr)} characters)`;function Xa(e,t,n){return`#${encodeURIComponent(e)}/${t}/${encodeURIComponent(n)}`}var cn=e=>`<span class="mr-none" aria-hidden="true">\u2014</span>${B(e)}`;function _d(e){let t=pt.filter(n=>e[n]>0).map(n=>`<span class="c-${n}">${J(ne[n])}${S(e[n])}${B(` ${Le[n]}`)}</span>`);return t.length===0?'<span class="mr-none">0</span>':`<span class="mr-tally">${t.join(" ")}</span>`}function Et(e){if(!e.status)return"";let t=e.bump??e.status,n=e.bump?fr[e.bump]:Od[e.status];return`<span class="mb mb-${t}">${J(n)}</span>`}var Ee=(e,t="")=>`<code${t?` class="${t}"`:""}>${J(e)}</code>`;function jd(e,t){let n=new gt(e,o=>({key:o,own:void 0,first:void 0}));for(let o of t){if(o.module.length>=4096)continue;let a=En(o.module);if(!a||a.length===0)continue;let s=a.join(".");n.walk(a,i=>{i.first??=o.id,i.key===s&&o.module===qe(s)&&(i.own??=o.id)})}let r=new Map;for(let[o,a]of n.values){let s=a.own??a.first;s!==void 0&&r.set(o,s)}return r}function Ld(e){let t=[],n=[];return e.forEach((r,o)=>{let a=r.key.split("."),s=i=>i.names.length<a.length&&i.names.every((l,d)=>a[d]===l);for(;n.length>0&&!s(n[n.length-1]);)n.pop();t.push(n.length>0?n[n.length-1].index:void 0),n.push({names:a,index:o})}),t}function Md(e,t){let n=e.rows[t],r=e.parents[t],o=qe(n.key),a=r===void 0?"":`${qe(e.rows[r].key)}.`,s=o.slice(a.length),i=`<span class="mr-anc">${J(a)}</span><span class="mr-own">${J(s)}</span>`,l=e.targets.get(n.key),d=l?`<a class="mr-addr js-jump" href="${J(Xa(e.ws.slug,"changes",l))}">${i}${B(" (open in Changes)")}</a>`:`<span class="mr-addr">${i}</span>`,c=e.ws.modules,u=[];return!n.installed&&!n.call?u.push("only in the base modules.json"):n.installed?!n.call&&c.configuration&&u.push(c.configCut?"not in the part of the plan's configuration read":"not in the plan's configuration"):u.push("not in modules.json"),n.call?.long&&u.push(`its configuration source or constraint is over ${S(4096)} characters, not shown`),`<th scope="row" class="mr-mod">${e.depths[t]>0?'<span class="mr-tree" aria-hidden="true">\u2514</span>':""}${d}`+u.map(p=>`<span class="mr-note">${J(p)}</span>`).join("")+"</th>"}function Id(e){let t=_n(e);if(!t)return`<td class="mr-src">${cn("no source")}</td>`;let n=[];return e.form&&n.push(`<span class="mr-form">${B("form: ")}${J(e.form)}</span>`),e.ref!==void 0&&n.push(`<span class="mr-ref">ref ${Ee(e.ref)}</span>`),t.from!=="configuration"&&n.push(`<span class="mr-from">${t.from==="base"?"from the base modules.json":"from modules.json"}</span>`),`<td class="mr-src">${Ee(t.text,"mr-code")}${n.length>0?`<span class="mr-meta">${n.join("")}</span>`:""}</td>`}function Nd(e){let t=e.base,n=t?.version!==void 0?Ee(t.version):'<span class="mr-none">no version</span>',r=[];switch(e.status){case void 0:r.push(t?`${n}<span class="mr-note">not compared: not in modules.json</span>`:cn("not compared"));break;case"added":r.push(`${Et(e)}<span class="mr-note">not in base</span>`);break;case"ref-changed":r.push(e.baseRef!==void 0?`<span class="mr-ref">ref ${Ee(e.baseRef)}</span>`:"",Et(e));break;case"source-changed":r.push(`<span class="mr-bsrc">base source ${Ee(t.source)}</span>`,n,Et(e));break;default:r.push(n,Et(e))}return`<td class="mr-base">${r.filter(o=>o!=="").join(" ")}</td>`}function Pd(e,t){let n=e.rows[t],r=e.ws.modules.base,o=Ka(n),a=Math.min(e.depths[t],Cd),s=e.parents[t],i=n.installed?n.installed.version!==void 0?Ee(n.installed.version,"mr-ver"):'<span class="mr-none">no version in modules.json</span>':cn("not in modules.json");return[`<tr class="mr${a>0?` mr-d${a}`:""}"${o.length>0?` data-mf="${o.join(" ")}"`:""}${s!==void 0?` data-mp="${s}"`:""}>`,Md(e,t),Id(n),`<td class="mr-con">${n.call?.constraint!==void 0?Ee(n.call.constraint):cn("none")}</td>`,`<td class="mr-v">${i}</td>`,r?Nd(n):"",`<td class="mr-res">${_d(n.changing)}</td>`,"</tr>"].join("")}function Za(e){let t=e.resourcesTruncated;return t?` (of the ${S(t.shown)} resources this report lists; the plan changes ${S(t.total)})`:""}function un(e){return e.total-(e.baseOnly??0)}var Dd=e=>e.installed!==void 0||e.call!==void 0;function Ud(e){let t=e.modules,n=un(t),r=t.rows.filter(Dd),o=new Map,a=0;for(let d of r)d.form?o.set(d.form,(o.get(d.form)??0)+1):a+=1;let s=["registry","git","local","other"].filter(d=>o.has(d)).map(d=>`${S(o.get(d))} ${d}`);a>0&&s.push(`${S(a)} without a source`);let i=`<b>${S(n)}</b> ${n===1?"module":"modules"}${n>r.length?`; of the ${S(r.length)} listed`:""}`,l=s.length>0?`${i}: ${s.join(" \xB7 ")}`:i;if(t.baseOnly&&(l+=`, and ${S(t.baseOnly)} only in base`),t.base){let d=t.rows.filter(u=>u.status!==void 0&&u.status!=="same").length,c=t.rows.filter(_t).length;l+=` \xB7 <b>${S(d)}</b> changed vs base, ${D(c,"major version change")}`}return`<p class="mt-sum">${l}</p>`}function Bd(e){let t=e.rows.filter(_t);if(t.length===0)return"";let n=t.slice(0,Ja).map(o=>{let a=go(o.changing),s=e.targets.get(o.key),i=qe(o.key),l=ho(o.installed);return["<li>",`<code class="mt-addr">${J(i)}</code>`,`<span class="mt-ver">${Ee(o.base.version)}<span aria-hidden="true"> \u2192 </span>${B(" to ")}${Ee(o.installed.version)}</span>`,Et(o),`<span class="mt-n">${J(`${D(a,"resource")} changing${Za(e.ws)}`)}</span>`,s?`<a class="icon-btn js-jump" href="${J(Xa(e.ws.slug,"changes",s))}">Open in Changes${B(` for ${i}`)}</a>`:"",l?`<a class="icon-btn" href="${J(l)}" rel="noopener noreferrer">Registry page${B(` for ${i} ${o.installed.version}`)}</a>`:"","</li>"].join("")}),r=t.length-Ja;return['<div class="banner danger mt-major">',`<strong>${t.length===1?"Major version change":`${S(t.length)} major version changes`}</strong>`,`<ul class="mt-major-l">${n.join("")}</ul>`,r>0?`<p class="mt-more">${J(`${S(r)} more in the table, marked major.`)}</p>`:"","</div>"].join("")}function zd(e,t){let n=e.modules,r=[];if(n.configuration||r.push("The plan has no configuration block, so no module call is read from it: sources come from modules.json, and no constraint is shown."),n.configCut&&r.push(`The plan's configuration was read to ${Rn} levels of nested module calls and ${S(On)} calls; a module past that is marked as not in the part read.`),n.oddCalls&&r.push(`${S(n.oddCalls)} ${n.oddCalls===1?"entry":"entries"} of the configuration's module_calls not listed: a name terraform does not allow, or not an object.`),n.testEntries){let o=n.testEntries;r.push(`${S(o)} \`modules.json\` ${o===1?"entry with a":"entries with"} \`test.\u2026\` ${o===1?"key":"keys"} left out (written for \`terraform test\` runs).`)}if(n.oddEntries){let o=n.oddEntries;r.push(`${S(o)} \`modules.json\` ${o===1?"entry":"entries"} left out: ${o===1?"its key is":"their keys are"} not module call names joined by dots.`)}return n.total>n.rows.length&&r.push(`Showing ${S(n.rows.length)} of ${S(n.total)} rows, in module path order; the rest are only counted.`),t<n.rows.length&&r.push(`${D(n.rows.length-t,"more module row")} not drawn: ${Ed}.`),r.map(o=>`<div class="banner">${Qa(o)}</div>`).join("")}function Qa(e){return e.split("`").map((t,n)=>n%2===1?`<code>${J(t)}</code>`:J(t)).join("")}function Fd(e){let t=e.modules,n=[["Module","a key of `modules.json`, which `terraform init` writes in `.terraform/modules/`, as a module address. A module call of the plan's configuration (`configuration.root_module.module_calls`, and the calls nested in each module) that `modules.json` has no key for is listed too"+(t.base?", and so is a key only the base `modules.json` has, as removed. The count of modules leaves out those only in base; the All filter lists them. ":". ")+(t.configuration?"An entry whose key starts with `test.` is left out, unless the plan's configuration has a module call at that path (a module call may be named `test`): `terraform init` writes those for `terraform test` runs.":"Without the plan's configuration, entries whose key starts with `test.` are left out: `terraform init` writes those for `terraform test` runs, and a module call named `test` cannot be told from them.")+" An entry whose key is not module call names joined by dots is left out too. A note above the table counts both, when there are any"+(t.base?"; in the base `modules.json`, such entries are left out the same way, without a count.":".")],["Source","as written in the plan's configuration; for a module not in it, `modules.json`'s `Source`, which terraform may have written in another form."],["Form","by the source's syntax alone: local starts with `./` or `../`; git starts with `git::`, `git@`, `github.com/` or `bitbucket.org/`; registry is `<namespace>/<name>/<provider>`, optionally after a hostname and before `//<subdirectory>`; anything else is other."],["ref","the value of the one `ref=` argument in a git source's query string, as written. A git reference, never read as a version."],["Constraint","the call's `version_constraint` in the plan's configuration, as written."],["Version","`modules.json`'s `Version` for the key, as written, or no version in modules.json when its entry has none. No version lists those modules; a git source's `ref` is not a `Version`."]];return t.base&&n.push(["On base","the same key in the base `modules.json` given at generation time. Its `Source` and `Version` are compared with this `modules.json`'s, as text: same; version changed; source changed; ref changed, when the sources differ only in their `ref=` value; added, when the base has no such key; removed, when only the base has it and the plan's configuration has no such call."],["major, minor, patch","the first of MAJOR.MINOR.PATCH that differs, when both versions are strict semver (an optional v, then MAJOR.MINOR.PATCH, with an optional -pre-release and +build); down when the new number is lower. Any other version change has no class; a ref is never classed."]),n.push(["Resources changing",`resources in this report's Changes tab whose module address is this module's, one of its instances (\`module.a[0]\`, \`module.a["k"]\`), or a module nested in either, counted by action${Za(e)}.`],["Open in Changes","opens the module's group in the Changes tab; for a module whose resources are all in instances or nested modules, the first of their groups."],["Registry page","the module's page on `registry.terraform.io`, built from `modules.json`'s `Source` and `Version` alone, only when that `Source` is exactly `registry.terraform.io/<namespace>/<name>/<provider>` (no other host, no subdirectory) and that `Version` strict semver: `https://registry.terraform.io/modules/<namespace>/<name>/<provider>/<version>`, without a leading v."]),`<ul class="mt-foot">${n.map(([r,o])=>`<li><b>${J(r)}:</b> ${Qa(o)}</li>`).join("")}</ul>`}function Hd(e,t){let n=e.modules.rows,r=Ld(n),o=[];r.forEach(s=>o.push(s===void 0?0:o[s]+1));let a=jd(n.map(s=>s.key),t);return{facts:{ws:e,rows:n,parents:r,depths:o,targets:a},drawn:[]}}function es(e,t){for(;e.drawn.length<e.facts.rows.length;){let n=Pd(e.facts,e.drawn.length);if(n.length>t.chars)break;t.chars-=n.length,e.drawn.push(n)}}function qd(e,t){t.waiting=Math.max(0,t.waiting-1);let n=t.waiting;Ga(t,n,1),es(e,t),Ga(t,n,-1)}function Vd(e){let{ws:t}=e.facts,n=t.modules,r=e.facts.rows.slice(0,e.drawn.length),o=new Map;for(let d of r)for(let c of Ka(d))o.set(c,(o.get(c)??0)+1);let a=(d,c,u,p)=>`<button type="button" class="pill" data-mf-f="${d}" aria-pressed="${p}">${J(c)}<span class="n">${S(u)}</span></button>`,s=Td.filter(d=>d==="unversioned"?(o.get(d)??0)>0:n.base),i=`Modules of ${t.label}`,l=r.length>0?'<div class="mt-tools dv-js"><div class="pills mt-bar" role="group" aria-label="Filter modules">'+a("all","All",r.length,!0)+s.map(d=>a(d,Rd[d],o.get(d)??0,!1)).join("")+'</div><span class="seg" role="group" aria-label="Module layout"><button type="button" data-mv="tree" aria-pressed="true">Tree</button><button type="button" data-mv="flat" aria-pressed="false">Flat</button></span></div>':"";return['<section class="block">',`<h2>Modules (${S(un(n))})</h2>`,Ud(t),Bd(e.facts),zd(t,e.drawn.length),l,`<div class="mt-scroll" role="region" tabindex="0" aria-label="${J(i)}">`,'<table class="mt-table">',`<caption class="sr">${J(i)}</caption>`,"<thead><tr>",'<th scope="col">Module</th><th scope="col">Source</th><th scope="col">Constraint</th><th scope="col">Version</th>',n.base?'<th scope="col">On base</th>':"",'<th scope="col">Resources changing</th>',"</tr></thead>",`<tbody>${e.drawn.join("")}</tbody></table></div>`,'<p class="mt-none" hidden>No module listed here matches this filter.</p>','<div class="sr mt-live" role="status"></div>',Fd(t),"</section>"].join("")}function ts(e,t){let n=e.map(r=>Hd(r.ws,r.groups));for(let r of n)qd(r,t);for(let r of n)es(r,t);return n.map(Vd)}var E=oe,ns=100,Ar=500,vr=2e4,rs=12,Wd=60,Jd=40,wr=200,Gd=2e4,Kd=2e5,ps=300,fs=3e4,yr=5e4,xr=3e6,kr=6e6,Yd=4e3,Xd=64,fn=`nested deeper than ${64} levels`,os={delete:0,replace:1,forget:2,update:3,create:4,read:5,"no-op":6};function hs(e,t){let n=new Map,r=a=>{let s=n.get(a)??1,i=s===1?a:`${a}-${s}`;for(;t.has(i);)i=`${a}-${++s}`;return t.add(i),n.set(a,s+1),i},o=a=>{let s=a.replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,Xd);return`${e.slug}--output${s?`-${s}`:""}`};return[...e.outputs.map(a=>{let s=r(o(a.name));return{name:a.name,action:a.action,sensitive:a.sensitive,change:a,id:s,heading:r(`${s}-h`)}}),...(e.unchangedOutputs?.outputs??[]).map(a=>({name:a.name,action:"no-op",sensitive:a.sensitive,unchanged:a,id:r(o(a.name))}))]}function jt(e){return e.action==="create"?{before:void 0,after:e.after??null}:e.action==="delete"?{before:e.before??null,after:void 0}:{before:e.before??null,after:e.after??null}}function Zd(e){return e.tooDeep===!0||nt(e.before)||nt(e.after)}function hr(e,t){return typeof t=="number"?Array.isArray(e)&&t<e.length?e[t]:void 0:U(e)&&Object.hasOwn(e,t)?e[t]:void 0}function pn(e,t){return typeof t=="number"?Array.isArray(e)&&t<e.length:U(e)&&Object.hasOwn(e,t)}var $r=(e,t)=>e<t?-1:e>t?1:0;function Qd(e){let{before:t,after:n}=jt(e),r=[t,n].filter(u=>u!==void 0).map(u=>fe(u));if(r.some(u=>u!==r[0])||r[0]!=="object"&&r[0]!=="array")return;let o=r[0],a=e.afterUnknown,s,i=0,l=[0,0];if(o==="array"){l[0]=Array.isArray(t)?t.length:0,l[1]=Array.isArray(n)?n.length:0,i=Math.min(l[0],l[1]);let u=Math.max(l[0],l[1]);s=Array.from({length:u},(p,f)=>f)}else{let u=new Set;for(let p of[t,n])if(U(p))for(let f of Object.keys(p))u.add(f);if(U(a))for(let p of Object.keys(a))u.add(p);s=[...u].sort($r)}let d={changed:0,added:0,removed:0,unknown:0,partly:0,same:0},c=s.map(u=>{let p=hr(t,u),f=hr(n,u),m=hr(a,u),b;return m===!0?b="unknown":!pn(t,u)&&pn(n,u)?b=ae(m)?"partly":"added":pn(t,u)&&!pn(n,u)?b="removed":ae(m)?b="partly":b=Ae(p,f)?"same":"changed",d[b]++,{key:u,status:b,before:p,after:f,shadow:m}});return{container:o,keys:c,counts:d,common:i,lengths:l}}function hn(e){return`Terraform plans ${e==="update"?"an update":"this change"}; before and after read as the same JSON value in this report.`}function ec(e,t,n){let r=e.filter(([o])=>o>0);return r.length===0?hn(n):r.map(([o,a],s)=>s===0?`${D(o,t)} ${a}`:`${S(o)} ${a}`).join(", ")}function tc(e,t){let n=e.counts;return ec([[n.changed,"changed"],[n.added,"added"],[n.removed,"removed"],[n.unknown,"known after apply"],[n.partly,"partly known after apply"]],"key",t)}function nc(e,t){let n=e.counts,r=[];n.changed>0&&r.push(`${S(n.changed)} of ${D(e.common,"position")} differ${n.changed===1?"s":""}`);let o=(a,s)=>{a>0&&r.push(r.length===0?`${D(a,"item")} ${s}`:`${S(a)} ${s}`)};return o(n.added,"added at the end"),o(n.removed,"removed from the end"),o(n.unknown,"known after apply"),o(n.partly,"partly known after apply"),r.length===0?hn(t):r.join(", ")}function as(e){if(typeof e=="string")return e.length<=Jd&&!e.includes(`
`)?JSON.stringify(e):void 0;if(typeof e=="number")return Kn(e);if(typeof e=="boolean"||e===null)return String(e)}function ss(e){let t=1;for(let n=e.indexOf(`
`);n!==-1;n=e.indexOf(`
`,n+1))t++;return t}function is(e,t){return t?vt(fe(e)):wt(e)}function rc(e,t,n){let r=e.change;if(!r)return e.sensitive?Te:"no change";if(r.sensitive)return Te;if(r.unknown)return r.action==="create"?Ce:`\u2192 ${Ce}`;let o=r.afterUnknown!==void 0;if(r.action==="create")return o?"new output, partly known after apply":"new output";if(r.action==="delete")return"output removed";if(n)return`${fn}: not compared`;let{before:a,after:s}=jt(r),i=a??null,l=s??null;if(t)return t.container==="object"?tc(t,r.action):nc(t,r.action);if(fe(i)!==fe(l))return`${wt(i)} \u2192 ${o?"partly known after apply":wt(l)}`;if(Ae(i,l))return hn(r.action);let d=as(i),c=as(l);return d!==void 0&&c!==void 0?`${d} \u2192 ${c}`:typeof i=="string"&&typeof l=="string"&&(i.includes(`
`)||l.includes(`
`))?`string changed, ${S(ss(i))} \u2192 ${D(ss(l),"line")}`:`${vt(fe(l))} changed`}function ls(e,t,n=!1){let r=u=>`<code class="ty">${E(n?Ho(u):u)}</code>`;if(e.sensitive)return"sensitive";let o=e.unchanged;if(o)return o.type?r(o.type):o.kind?E(vt(o.kind,o.count)):"";let a=e.change,{before:s,after:i}=jt(a),l=a.afterUnknown!==void 0,d=a.unknown?E(Ce):l?E("partly known after apply"):a.type?r(a.type):E(is(i??null,t));if(a.action==="create")return d;let c=a.priorType?r(a.priorType):E(is(s??null,t));if(a.action==="delete")return c;if(!a.unknown&&!l){if(a.type&&a.priorType){if(a.type===a.priorType)return d}else if(fe(s??null)===fe(i??null))return d}return n&&c===d?d:`${c} \u2192 ${d}`}function oc(e,t){if(e.sensitive)return{why:"sensitive"};let n=e.unchanged;if(n)return n.size!==void 0?{bytes:n.size}:{why:"not recorded"};let r=e.change;if(r.unknown)return{why:"known after apply"};if(t)return{why:fn};if(r.afterUnknown!==void 0)return{why:"partly known after apply"};let o=r.action==="delete"?r.before:r.after;return o===void 0?{why:"not recorded"}:{bytes:rt(o)}}function gs(e){return e==="no-op"?'<span class="tag tag-no-op">no change</span>':`<span class="tag tag-${e}">${E(ne[e])} ${E(Me[e])}</span>`}function ms(e=1){let t=Math.max(1,e),n=r=>Math.floor(r/t);return{long:{rows:yr,chars:xr},rows:vr,chars:kr,waiting:t,share:{long:{rows:n(yr),chars:n(xr)},rows:n(vr),chars:n(kr)}}}function ds(e,t,n){let r=n*t;e.long.rows-=r*e.share.long.rows,e.long.chars-=r*e.share.long.chars,e.rows-=r*e.share.rows,e.chars-=r*e.share.chars}var cs=e=>e.rows<=0||e.chars<=0,Pe=`this page reached its budget for outputs (${S(kr)} characters)`;function bs(e){let t=e.page.chars<=0?`No line diff: ${Pe} before this one.`:cs(e.page.long)?`No line diff: this page reached its budget for long values in outputs (${S(yr)} lines, ${S(xr)} characters) before this one.`:cs(e.long)?`No line diff: this output reached its budget for long values (${S(ps)} lines, ${S(fs)} characters) before this one.`:void 0;return t===void 0?void 0:`<p class="lv-note">${E(t)}</p>`}function us(e){if(e==null||typeof e!="object")return;let t=rt(e);return t>Gd?`${wt(e)}, ${Ge(t)} as JSON: too large for a row`:void 0}function vs(e,t,n,r){let o=[us(e.before),e.unknown?void 0:us(e.after)];if(o[0]!==void 0||o[1]!==void 0){let s=o[0]??Z(e.before),i=e.unknown?Ce:o[1]??Z(e.after),l=e.unknown||o[1]!==void 0,d=e.kind==="add"?ge(i,"val-after",l):e.kind==="remove"?ge(s,"val-before",o[0]!==void 0):`${ge(s,"val-before",o[0]!==void 0)}<span class="arrow">\u2192</span>${ge(i,"val-after",l)}`;return`<div class="dl ${Ie(e)}"><span class="dl-g">${E(he(e))}</span><div class="dl-body"><span class="dl-p">${t}</span><span class="dl-eq">=</span>${d}</div></div>`}let a=on(e);if(a){let s=bs(n);return s?We(e,!1,void 0,t,{note:s}):`<div class="dl ${Ie(e)} dl-lv">${Ot(e,a,[n.long,n.page.long],he(e),t,r)}</div>`}return We(e,!1,void 0,t)}var ac=2e3,ws='<span class="dl-pp">value</span>';function sc(e,t,n){let{before:r,after:o}=jt(e),a={path:"value",segments:["value"],kind:e.action==="create"?"add":e.action==="delete"?"remove":"update",before:r,after:e.unknown?void 0:o,beforeSensitive:!1,afterSensitive:!1,unknown:e.unknown,...e.afterUnknown!==void 0?{partlyUnknown:!0}:{},forcesReplacement:!1};t.rows--,t.page.rows--;let s=vs(a,ws,t,n);return s.length<=t.page.chars?s:`<p class="hidden-note">${E(`# The value's row is not shown: ${Pe}.`)}</p>`}function ys(e){if(e.page.chars<=0)return Pe;if(e.page.rows<=0)return`this page reached its budget of ${S(vr)} rows for output details`;if(e.rows<=0)return`this output reached its budget of ${S(Ar)} rows`}function ic(e,t){let n=typeof e.key=="number"?String(e.key):e.key,r=c=>c===void 0?{}:{[n]:c},o=Math.min(t.rows,t.page.rows),a=Ft(r(e.before),r(e.after),e.shadow===void 0?{}:{[n]:e.shadow},!1,!1,{maxAttrs:Math.max(1,o)}),s=Y([e.key]),i="",l=0,d;for(let c of a.attrs){let u=typeof e.key=="number"?[e.key,...c.segments.slice(1)]:c.segments,p=typeof e.key=="number"?Y(u):c.path,f=X(p,wr),m=p.length<=wr&&p.length>s.length&&p.startsWith(s)?`<span class="dl-pp">${E(s)}</span>${E(p.slice(s.length))}`:E(f),b=vs({...c,segments:u,path:f},m,t);if(i.length+b.length+ac>t.page.chars){d=Pe;break}i+=b,l++}return t.rows-=l,t.page.rows-=l,d===void 0&&a.truncated&&(d=ys(t)??`this output reached its budget of ${S(Ar)} rows`),{html:i,rows:l,...d!==void 0?{cut:d}:{}}}var lc={changed:"~",added:"+",removed:"-",unknown:"~",partly:"~"};function dc(e,t,n,r){if(e.status==="added")return r?"new position":"new key";if(e.status==="removed")return r?"removed position":"removed key";if(e.status==="unknown")return Ce;let o=`${S(t)}${n?"+":""} changed`;return e.status==="partly"?`${o}, partly known after apply`:o}function cc(e){let t=e.counts;return[D(e.keys.length,e.container==="object"?"key":"position"),...[[t.changed,e.container==="object"?"changed":"differ"],[t.added,"added"],[t.removed,"removed"],[t.unknown,"known after apply"],[t.partly,"partly known after apply"],[t.same,"unchanged"]].filter(([r])=>r>0).map(([r,o])=>`${S(r)} ${o}`)].join(" \xB7 ")}function uc(e,t){let n=[],r=e.keys.filter(d=>d.status!=="same"),o=e.container==="array",a=0,s;for(let d of r){if(s=a>=ns?`this view draws at most ${S(ns)}`:ys(t),s!==void 0)break;let c=ic(d,t);if(c.rows===0&&c.cut!==void 0){s=c.cut;break}let u=d.status,p=c.rows===1&&c.cut===void 0?c.html:`<details class="nb os-k os-${u}" open><summary><span class="os-g">${E(lc[u])}</span><span class="nb-name">${E(X(Y([d.key]),wr))}</span><span class="nb-n">${E(dc(d,c.rows,c.cut!==void 0,o))}</span></summary><div class="nb-body">${c.html}${c.cut!==void 0?`<div class="hidden-note">${E(`# more rows under this ${o?"position":"key"} not shown: ${c.cut}`)}</div>`:""}</div></details>`;t.page.chars-=p.length,n.push(p),a++}let i=s===void 0?void 0:`# ${D(r.length-a,`more ${o?"changed position":"changed key"}`)} not shown: ${s}.`,l=e.keys.filter(d=>d.status==="same");if(l.length>0){let d=l.slice(0,rs).map(u=>X(Y([u.key]),Wd)),c=l.length>rs?", \u2026":"";n.push(`<p class="os-un">${E(`${S(l.length)} unchanged: ${d.join(", ")}${c}`)}</p>`)}return{html:n.join(""),...i!==void 0?{stopped:i}:{}}}var Ne=e=>`<p class="od-note">${E(e)}</p>`;function pc(e,t,n){let r=y=>({html:y,drawn:!1});if(e.unknown)return r(Ne("The value after apply is not known yet, so there is nothing to compare."));if(e.afterUnknown!==void 0)return r(Ne("No line diff: parts of the value after apply are not known yet, and the plan leaves them out of it. Structure marks them."));let{before:o,after:a}=jt(e),s=[["before",o],["after",a]].filter(([,y])=>y!==void 0),i=s.map(([,y])=>rt(y));if(i.some(y=>y>Rt))return r(Ne(`No line diff: the value is ${Ge(Math.max(...i))} as JSON, over the ${Ge(Rt)} a line diff takes.`));let l=bs(t);if(l)return r(l);let d=[];for(let y=0;y<s.length;y++){let A=ma(s[y][1],{lines:Kd,chars:Rt});if(!A)return r(Ne("No line diff: the value runs to too many lines to format."));d.push({text:"",lines:A,finalNewline:!1,eol:"none",bytes:i[y]})}let c=d.length===2,u={format:"json",sameJson:!1,origin:"value",...s[0][0]==="before"?{before:d[0]}:{},...c?{after:d[1]}:s[0][0]==="after"?{after:d[0]}:{}},p={path:"value",segments:["value"],kind:c?"update":s[0][0]==="after"?"add":"remove",before:o,after:a,beforeSensitive:!1,afterSensitive:!1,unknown:!1,forcesReplacement:!1},b=`${c&&d[0].lines.length===d[1].lines.length&&d[0].lines.every((y,A)=>y===d[1].lines[A])?Ne(hn(e.action)):""}<div class="dl ${Ie(p)} dl-lv">${Ot(p,u,[t.long,t.page.long],he(p),ws,n)}</div>`;return b.length>t.page.chars?r(Ne(`No line diff: ${Pe} before this one.`)):{html:b,drawn:!0}}function fc(e){let t=e.change,n=t!==void 0&&!t.sensitive&&Zd(t),r=t&&!t.sensitive&&!t.unknown&&!n?Qd(t):void 0;return{entry:e,deep:n,split:r,size:oc(e,n),summary:rc(e,r,n),type:e.change?ls(e,n):"",shortType:ls(e,n,!0)}}function hc(e,t){let{entry:n}=e,r=n.change,o=n.heading,a=['<div class="od-head">',`<h3 class="od-name" id="${E(o)}" tabindex="-1">${B("Output ")}${E(n.name)}</h3>`,gs(n.action),e.type?`<span class="od-ty">${e.type}</span>`:"",e.size.bytes!==void 0?`<span class="od-chip">${E(Ge(e.size.bytes))}${B(" as JSON")}</span>`:"","</div>"].join(""),s=t.page.chars,i;if(r.sensitive)i=`<div class="od-v od-vn">${Ne(`${Te} Terraform marks this output sensitive, so the report holds nothing of its value: no size, shape or comparison.`)}</div>`;else if(e.deep)i=`<div class="od-v od-vn">${Ne(`The value is ${fn}: not compared, measured or counted. A report keeps no value that deep.`)}</div>`;else{let l,d;if(e.split){let p=uc(e.split,t);l=`<p class="od-sum">${E(cc(e.split))}</p>${p.html}`,d=p.stopped}else l=`<p class="od-sum">${E(e.summary)}</p>${sc(r,t,o)}`;t.page.chars=s-a.length-l.length;let c=pc(r,t,o),u=d===void 0?"":`<p class="hidden-note">${E(`${d}${c.drawn?" See Raw JSON.":""}`)}</p>`;i=`<div class="od-v od-vs"><div class="od-vh">Structure</div>${l}${u}</div><div class="od-v od-vr"><div class="od-vh">Raw JSON</div>${c.html}</div>`}return`<section class="od" id="${E(n.id)}" aria-labelledby="${E(o)}">${a}${i}</section>`}function gr(e,t){let n=Array.from({length:e},(o,a)=>a).sort((o,a)=>t(o,a)||o-a),r=new Array(e);return n.forEach((o,a)=>r[o]=a),r}function gc(e,t){let n=e.map(o=>o.name.toLowerCase()),r=(o,a)=>$r(n[o],n[a])||$r(e[o].name,e[a].name);return{size:gr(e.length,(o,a)=>{let s=t[o],i=t[a];return s===void 0||i===void 0?s===i?r(o,a):s===void 0?1:-1:i-s||r(o,a)}),name:gr(e.length,r),change:gr(e.length,(o,a)=>os[e[o].action]-os[e[a].action]||r(o,a))}}function mr(e,t,n,r){return`<th scope="col" class="oc-${e}" data-os-col="${n}"${n!==r?"":n==="size"?' aria-sort="descending"':n==="name"?' aria-sort="ascending"':' aria-sort="other"'}><button type="button" class="ot-sort dv-js" data-os="${n}">${E(t)}</button><span class="ot-nojs">${E(t)}</span></th>`}function br(e,t,n,r,o){let{entry:a,size:s,summary:i,shortType:l}=t,d=`${a.sensitive?' data-sens="1"':""}${a.action==="no-op"?' data-noop="1"':""}`,c=s.bytes!==void 0?E(Ge(s.bytes)):`<span aria-hidden="true">\u2014</span>${B(`no size: ${s.why??""}`)}`,u=o?` data-od="${E(a.id)}"`:` id="${E(a.id)}"`,p=o?`<a class="or-link" href="#${E(encodeURIComponent(e.slug))}/outputs/${E(encodeURIComponent(a.id))}">${E(a.name)}</a>`:`<span class="or-nm">${E(a.name)}</span>`,f=a.change&&!o?`<span class="or-nd">No detail: ${E(Pe)}.</span>`:"";return`<tr class="or"${u} data-rs="${n.size[r]}" data-rn="${n.name[r]}" data-rc="${n.change[r]}"${d}><th scope="row" class="or-name">${p}${l?`<span class="or-ty">${l}</span>`:""}</th><td class="or-act">${gs(a.action)}</td><td class="or-size">${c}</td><td class="or-sum">${E(i)}${f}</td></tr>`}function xs(e,t,n){n.waiting=Math.max(0,n.waiting-1);let r=n.waiting;ds(n,r,1);let o=n.chars,a=t.map(fc),s=gc(t,a.map(v=>v.size.bytes)),i=a.map((v,L)=>L).sort((v,L)=>s.size[v]-s.size[L]),l=[];for(let v of i){let L=Math.max(br(e,a[v],s,v,!1).length,a[v].entry.change?br(e,a[v],s,v,!0).length:0);if(L>n.chars)break;n.chars-=L,l.push(v)}let d=new Map;for(let v of l){let L=a[v];if(!L.entry.change||n.chars<Yd)continue;let M=n.chars,F=hc(L,{long:{rows:ps,chars:fs},rows:Ar,page:n});n.chars=M-F.length,d.set(v,F)}let c=i.length-l.length,u=l.filter(v=>a[v].entry.change&&!d.has(v)).length,p=e.outputs.length,f=t.length-p,m=l.filter(v=>a[v].entry.sensitive&&a[v].entry.change).length,b=l.some(v=>a[v].entry.sensitive),y=[];f>0&&y.push(`<span class="seg" role="group" aria-label="Outputs shown"><button type="button" data-of="changed" aria-pressed="true">Changed <span class="n">${p}</span></button><button type="button" data-of="all" aria-pressed="false">All <span class="n">${t.length}</span></button></span>`),b&&y.push(`<span class="seg"><button type="button" class="fold-btn js-osens" aria-pressed="false"${m===0?" disabled":""}>Sensitive only <span class="n">${m}</span></button></span>`);let A=y.length>0?`<div class="ot-bar dv-js" role="group" aria-label="Filter outputs">${y.join("")}</div>`:"",h=['<div class="ot-scroll"><table class="ot-table">',`<caption class="sr">${E(`Outputs of ${e.label}`)}</caption>`,"<thead><tr>",mr("name","Output","name","size"),mr("act","Change","change","size"),mr("size","Size (JSON)","size","size"),'<th scope="col" class="oc-sum">Summary</th>',"</tr></thead>",`<tbody>${l.map(v=>br(e,a[v],s,v,d.has(v))).join("")}</tbody></table></div>`,'<p class="ot-none" hidden>No output matches these filters.</p>'].join(""),w=e.unchangedOutputs?.total??0,T=[w>f?`<div class="banner">Showing ${S(f)} of ${S(w)} unchanged outputs; the rest are only counted.</div>`:"",c>0?`<div class="banner">${E(`${D(c,"more output")} not drawn: ${Pe}.`)}</div>`:"",u>0?`<div class="banner">${E(`No detail drawn for ${D(u,"changed output")}: ${Pe}. Their rows still say what changed.`)}</div>`:"",`<p class="panel-note ot-note">Size (JSON) is the value's UTF-8 bytes, written as compact JSON; a sensitive value, one not known until apply, or one ${fn} has none. A type set as code, like <code class="ty">map(string)</code>, is terraform's own, from the plan; where the plan states none, plain text names the JSON value, like "JSON object \xB7 3 keys". Lists are compared position by position. An output this plan leaves alone is listed with its type and size, never its value; a sensitive one by name only.</p>`].join(""),O=['<div class="od-pane">','<div class="od-bar dv-js">','<span class="seg" role="group" aria-label="Detail view">','<button type="button" data-ov="structure" aria-pressed="true">Structure</button>','<button type="button" data-ov="raw" aria-pressed="false">Raw JSON</button></span>','<span class="od-nav">','<button type="button" class="icon-btn js-ostep" data-step="-1">Previous output <span class="kbd" aria-hidden="true">k</span></button>','<button type="button" class="icon-btn js-ostep" data-step="1">Next output <span class="kbd" aria-hidden="true">j</span></button>','<button type="button" class="icon-btn js-oback">Back to table</button>',"</span></div>",'<p class="od-note od-empty dv-js" hidden>The selected output has no detail: its row is all this page shows of it.</p>',`<div class="od-list">${l.filter(v=>d.has(v)).map(v=>d.get(v)).join("")}</div>`,"</div>"].join(""),C=[A,'<div class="ot-host"><div class="ot">',`<div class="ot-main">${h}${T}</div>`,O,"</div></div>",'<div class="sr ot-live" role="status"></div>'].join("");return n.chars=o-C.length,ds(n,r,-1),C}var mc=1024*1024,ks=65535,Cs="tf-diff-viz";function Er(e){return`<!-- ${e} -->`}var Ts=e=>e.length,De=e=>qt(e),Rs={comment:Ts,job:De,check:De},bc={comment:"a comment",job:"the job summary",check:"a check run"};function lt(e,t,n){return e.length>t?!1:n===Ts||e.length*3<=t?!0:n(e)<=t}var vc=/\r\n|[\n\v\f\r\u0085\u2028\u2029]/g;function ye(e){return e.replace(vc,"\u23CE")}var Ke="\u2060";function wc(e){return e.replace(/@(?=[0-9A-Za-z])/g,`@${Ke}`).replace(/#(?=[0-9])/g,`#${Ke}`).replace(/GH-(?=[0-9])/gi,`$&${Ke}`).replace(/:(?=\/\/)/g,`:${Ke}`).replace(/www(?=\.)/gi,`$&${Ke}`).replace(/:(?=[0-9A-Za-z_+-]+:)/g,`:${Ke}`).replace(/[0-9A-Fa-f]{7,}/g,t=>t.replace(/[0-9A-Fa-f]{6}(?=[0-9A-Fa-f])/g,`$&${Ke}`))}var yc={"&":"&amp;","<":"&lt;",">":"&gt;","\\":"&#92;","`":"&#96;","*":"&#42;",_:"&#95;","[":"&#91;","]":"&#93;","~":"&#126;",$:"&#36;","#":"&#35;","|":"\\|"},xc={html:/[&<>]/g,cell:/[&<>\\`*\[\]~$|]|(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu,inline:/[&<>\\`*\[\]~$#]|(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu};function _r(e,t){return wc(ye(e)).replace(xc[t],n=>yc[n]??n)}var $s=new WeakMap;function jr(e,t){let n=$s.get(e);return n?.label!==e.label&&$s.set(e,n={label:e.label,text:{}}),n.text[t]??=_r(e.label,t)}function Lr(e){let t=0;for(let n of e.match(/`+/g)??[])t=Math.max(t,n.length);return t}function Mt(e){let t=ye(e),n="`".repeat(Lr(t)+1),r=t.startsWith("`")||t.endsWith("`")?" ":"";return`${n}${r}${t}${r}${n}`}function xe(e){let t=Pt.filter(n=>n!=="read"&&e[n]>0).map(n=>`${e[n]} ${Le[n]}`);return t.length>0?t.join(", "):"no changes"}function Mr(e){return e.errored?"\u274C":le(e.counts)>0?"\u26A0\uFE0F":ve(e.counts)>0?"\u{1F4DD}":"\u2705"}function Ir(e){let t=he(e);return t==="~"?"!":t}function Nr(e,t=ye){let n=[`${ne[e.action]} ${e.action}`,t(e.address)];return e.action==="replace"&&n.push(e.createBeforeDestroy?"(create before destroy)":"(destroy then create)"),e.importId&&n.push(`(import ${t(e.importId)})`),e.previousAddress&&n.push(`(moved from ${t(e.previousAddress)})`),`@@ ${n.join("  ")} @@`}function As(e,t){let n=[Nr(e)],r=ha(e.actionReason);if(r&&n.push(`# ${ye(r)}`),t){for(let o of e.attrs){let a=ye(Zt(o,{maxLength:160})),s=o.forcesReplacement?"  # forces replacement":"";n.push(`${Ir(o)} ${ye(o.path)} = ${a}${s}`)}e.unchangedCount>0&&n.push(`# (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)`),e.attrsTruncated&&n.push("# attribute list truncated")}return n.join(`
`)}var Pr=e=>"`".repeat(Math.max(3,e+1));function Sr(e){if(e.trim()==="")return"";let t=Pr(Lr(e));return[`${t}diff`,e,t].join(`
`)}function Rr(e,t,n){if(t==="summary")return"";let r=[],o=Dr(e);if(o.length===0)r.push("_No resource changes._");else{let s=o.map(i=>As(i,t==="full"));r.push(Sr(s.join(`

`)))}e.resourcesTruncated&&r.push(`_Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources._`);let a=(e.dataReads??[]).length;if(e.dataReadsInMarkdown&&e.counts.read>a&&r.push(`_Showing ${a} of ${e.counts.read} data source reads._`),t==="full"&&e.outputs.length>0){let s=e.outputs.map(i=>{let l={path:i.name,segments:[i.name],kind:i.action==="create"?"add":i.action==="delete"?"remove":"update",before:i.before,after:i.after,beforeSensitive:i.sensitive,afterSensitive:i.sensitive,unknown:i.unknown,forcesReplacement:!1};return`${Ir(l)} ${ye(i.name)} = ${ye(Zt(l,{maxLength:160}))}`});r.push(`**Outputs**

${Sr(s.join(`
`))}`)}if(t==="full"&&(n.includeDrift??!0)&&e.drift.length>0){let s=e.drift.map(i=>As(i,!0));r.push(`**Drift detected outside terraform**

${Sr(s.join(`

`))}`)}return r.filter(Boolean).join(`

`)}function Dr(e){return e.dataReadsInMarkdown?[...e.resources,...e.dataReads??[]]:e.resources}function Os(e){let t=Math.max(e.resources.length,e.resourcesTruncated?.total??0),n=e.dataReadsInMarkdown?Math.max(e.counts.read,(e.dataReads??[]).length):0;return t+n}function Or(e){return e?`| | Workspace | Add | Change | Replace | Destroy | Report |
|:--:|---|--:|--:|--:|--:|---|`:`| | Workspace | Add | Change | Replace | Destroy |
|:--:|---|--:|--:|--:|--:|`}function Es(e,t){let n=[Mr(e),jr(e,"cell"),String(e.counts.create),String(e.counts.update),String(e.counts.replace),String(e.counts.delete)],r=re(e.reportUrl)?.replace(/\|/g,"%7C");return t&&n.push(r?`[open](${r})`:"\u2013"),`| ${n.join(" | ")} |`}function kc(e){let t=e.workspaces.some(n=>n.reportUrl);return[Or(t),...e.workspaces.map(n=>Es(n,t))].join(`
`)}function _s(e){let t=le(e.counts)>0?" open":"",n=`${Mr(e)} <b>${jr(e,"html")}</b> \u2014 ${xe(e.counts)}`;return`<details${t}><summary>${n}</summary>`}function js(e,t){let n=[`**${xe(e.counts)}.**`],r=le(e.counts);r>0&&n.push(`> [!WARNING]
> ${r} resource${r===1?"":"s"} will be destroyed or replaced.`),e.workspaces.some(a=>a.errored)&&n.push(`> [!CAUTION]
> At least one plan errored, so the diff below may be incomplete.`);let o=t.missingWorkspaces??[];return o.length>0&&n.push(`> [!CAUTION]
> No plan was reported for ${o.map(Mt).join(", ")}. Those jobs most likely failed, so this summary is incomplete.`),n}function Ls(e,t){let n=[];return re(t.runUrl)&&n.push(`[workflow run](${re(t.runUrl)})`),e.meta.sha&&n.push(Mt(e.meta.sha.slice(0,7))),n.push(`updated ${e.generatedAt.replace("T"," ").slice(0,19)} UTC`),`<sub>${n.join(" \xB7 ")} \xB7 generated by tf-diff-viz</sub>`}var Ms="_No terraform plans were found for this run._";function bn(e,t){let n=t==="resources"?"each change is listed without its attributes":"this is a summary",r=e==="job"?"Open the full report for the rest.":"Open the full report or the job summary for the rest.";return`_The full diff is too large for ${bc[e]}, so ${n}. ${r}_`}function $c(e,t,n,r){let o=n.marker??Cs,a=n.title??"Terraform plan",s=e.workspaces.length>1,i=[];(n.includeMarker??!0)&&i.push(Er(o)),i.push(`### \u25C8 ${_r(a,"inline")}`,"");let l=n.missingWorkspaces??[];if(e.workspaces.length===0&&l.length===0)return i.push(Ms),i.join(`
`);for(let d of js(e,n))i.push(d,"");t==="resources"&&i.push(bn(r,t),""),s&&i.push(kc(e),"");for(let d of e.workspaces){let c=Rr(d,t,n);s?i.push(`${_s(d)}

${c}

</details>`,""):(re(d.reportUrl)&&i.push(`[Open the full report](${re(d.reportUrl)})`,""),i.push(c,""))}return i.push("---",Ls(e,n)),i.join(`
`)}function Is(e,t={}){return Ac(e,t,t.maxLength??mc-4096,["full","resources"],"job").body}function Ac(e,t,n,r,o){for(let a of r){let s=$c(e,a,t,o);if(lt(s,n,Rs[o]))return{body:s,level:a}}return{body:jc(e,t,n,o),level:"summary"}}function Sc(e,t,n=""){if(e.length<=t)return e;let r=e.startsWith(n)?n.length:0;if(r>t)throw new RangeError(`the comment marker alone is longer than ${t} characters`);let o=Math.max(r,t-1);return o>r&&/[\uD800-\uDBFF]/.test(e.charAt(o-1))&&o--,o===r?e.slice(0,r):`${e.slice(0,o)}\u2026`}var Cc=300;function _e(e){return Sc(ye(e),Cc)}function Tc(e){let t=[`${ne[e.action]} ${e.action}`,_e(e.address)];return e.action==="replace"&&(e.forcesReplacementPaths.length>0&&t.push(`# forces replacement: ${_e(e.forcesReplacementPaths.join(", "))}`),e.actionReason&&t.push(`# ${_e(e.actionReason)}`)),t.join("  ")}function Rc(e){let t={path:e.path,segments:[],kind:e.kind,before:e.before,after:e.after,beforeSensitive:!1,afterSensitive:!1,unknown:!1,forcesReplacement:!1},n=`${D(e.resourceCount,"resource")} in ${D(e.moduleCount,"module")}`;return`${Ir(t)} ${_e(e.path)} = ${ye(Zt(t,{maxLength:160}))}  # ${n}`}function Ur(e,t){let n=[0],r=[0];for(let o of e)n.push(n[n.length-1]+t(o)),r.push(Math.max(r[r.length-1],Lr(o)));return{lines:e,sum:n,run:r}}function Br(e,t){return t===0?0:2*Pr(e.run[t]).length+6+e.sum[t]+(t-1)}function zr(e,t){if(t===0)return"";let n=Pr(e.run[t]);return`${n}diff
${e.lines.slice(0,t).join(`
`)}
${n}`}function gn(e){return{size:e.reduce((t,n)=>t+n.size,0)+2*Math.max(0,e.length-1),text:()=>e.map(t=>t.text()).join(`

`)}}function Cr(e,t,n){if(e.total<=0)return;let r=Math.min(t,e.lines.lines.length),o=e.total-r,a=[{size:e.heading.length,text:()=>e.heading}];if(r>0&&a.push({size:Br(e.lines,r),text:()=>zr(e.lines,r)}),o>0){let s=`_+${bt(o)} ${e.more}._`;a.push({size:n(s),text:()=>s})}return gn(a)}function Oc(e,t){let n=Os(e);return{open:`<details><summary>All ${D(n,"resource")}</summary>`,lines:Ur(Dr(e).map(r=>Nr(r,_e)),t),total:n}}function Ec(e,t,n){let r=Math.min(t,e.lines.lines.length);if(r===0)return;let o=e.total-r,a=o>0?`_+${D(o,"more resource")}._`:"";return{size:n(e.open)+2+Br(e.lines,r)+(a?2+a.length:0)+2+10,text:()=>[e.open,zr(e.lines,r),...a?[a]:[],"</details>"].join(`

`)}}function Tr(e,t,n,r,o){return{heading:`**${e}**`,lines:Ur(t,o),total:n,more:r}}function _c(e,t){let n=e.resources.filter(a=>a.action==="delete"||a.action==="replace"),r=e.modules?.base?e.modules.rows.filter(_t):[],o=_s(e);return{ws:e,heading:o,headingSize:t(o),lists:[Tr("Destroyed or replaced",n.map(Tc),Math.max(le(e.counts),n.length),"more destroyed or replaced",t),Tr("Repeated changes",e.repeated.map(Rc),e.repeated.length,"more repeated changes",t),Tr("Major module version changes",r.map(a=>{let s=a.bump==="major-down"?`  # ${fr["major-down"]}`:"";return`! ${_e(qe(a.key))}  ${_e(a.base?.version??"")} -> ${_e(a.installed?.version??"")}${s}`}),r.length,"more major module version changes",t)]}}var Lt=Number.MAX_SAFE_INTEGER;function mn(e,t,n){if(t<=e||n(t))return Math.max(e,t);for(;t-e>1;){let r=e+Math.floor((t-e)/2);n(r)?e=r:t=r}return e}function Ss(e){let t=n=>n.errored?0:le(n.counts)>0?1:2;return e.map((n,r)=>({item:n,index:r})).sort((n,r)=>t(n.item.ws)-t(r.item.ws)||n.index-r.index).map(({item:n})=>n)}function jc(e,t,n,r){let o=Rs[r],a=t.includeMarker??!0?Er(t.marker??Cs):"";if(a&&o(a)>n)throw new RangeError(`the comment marker alone is longer than ${n} characters`);let s=g=>({size:o(g),text:()=>g}),i=g=>(a?o(a)+(g.length>0?1:0):0)+gn(g).size,l=g=>{let $=gn(g).text();return a?g.length>0?`${a}
${$}`:a:$},d=g=>{let $=[];for(let N of g)lt(l([...$,N]),n,o)&&$.push(N);return l($)},c=g=>{if(i(g)>n)return;let $=l(g);return lt($,n,o)?$:void 0},u=s(`### \u25C8 ${_r(t.title??"Terraform plan","inline")}`),p=e.workspaces;if(p.length===0&&(t.missingWorkspaces??[]).length===0)return d([u,s(Ms)]);let f=p.length>1,m=[u,...js(e,t).map(s),s(bn(r,"summary"))],b=f?void 0:re(p[0]?.reportUrl),y=[...b?[s(`[Open the full report](${b})`)]:[],s(`---
${Ls(e,t)}`)],A=(g,$,N)=>[...m,...g,...$,...N,...y],h=Ss(p.map(g=>_c(g,o))),w=g=>g.addresses??=Oc(g.ws,o),T=(g,$)=>{let[N,P,ie]=g.lists,W=[Cr(N,$.destroyed,o),Cr(P,$.others,o),Cr(ie,$.others,o),$.addresses>0?Ec(w(g),$.addresses,o):void 0].filter(Ue=>Ue!==void 0);if(W.length===0)return;let G=gn(W);return f?{size:g.headingSize+2+G.size+2+10,text:()=>`${g.heading}

${G.text()}

</details>`}:G},O=g=>h.map($=>T($,g)).filter($=>$!==void 0),C=p.some(g=>g.reportUrl),v=f?p.map(g=>Es(g,C)):[],L=f?[s([Or(C),...v].join(`
`))]:[],M=g=>i(A(L,O(g),[]))<=n,F=g=>g.reduce(($,N)=>Math.max($,N),0),q,_={destroyed:Lt,others:Lt,addresses:0};if(M(_)){let g=F(h.map($=>w($).lines.lines.length));q=g>0&&M({..._,addresses:1})?{..._,addresses:mn(1,g,$=>M({..._,addresses:$}))}:_}else if(M({destroyed:Lt,others:0,addresses:0})){let g=F(h.flatMap($=>[$.lists[1].lines.lines.length,$.lists[2].lines.lines.length]));q={destroyed:Lt,others:mn(0,g,$=>M({destroyed:Lt,others:$,addresses:0})),addresses:0}}else if(M({destroyed:1,others:1,addresses:0})){let g=F(h.flatMap(N=>N.lists.map(P=>P.lines.lines.length))),$=mn(1,g,N=>M({destroyed:N,others:N,addresses:0}));q={destroyed:$,others:$,addresses:0}}if(q){let g=c(A(L,O(q),[]));if(g!==void 0)return g}let I=O({destroyed:1,others:1,addresses:0}),te=g=>s(`_+${D(g,"more workspace")} with changes to list: see the table above and the full report._`),z=i(A(L,[],[])),se=-1;for(let g=0;g<=I.length;g++){g>0&&(z+=I[g-1].size+2);let $=I.length-g;z+(f&&$>0?te($).size+2:0)<=n&&(se=g)}if(se>=0){let g=I.length-se,$=c(A(L,I.slice(0,se),f&&g>0?[te(g)]:[]));if($!==void 0)return $}let Q=Ss(p.map((g,$)=>({ws:g,row:s(v[$]??"")}))),k=new Array(Q.length+1).fill(0),R=new Array(Q.length+1).fill(0);for(let g=Q.length-1;g>=0;g--){let{ws:$}=Q[g];k[g]=k[g+1]+(le($.counts)>0?1:0),R[g]=R[g+1]+($.errored?1:0)}let j=g=>{let $=R[g];return s(`_+${D(Q.length-g,"more workspace")} not in the table (destroying or replacing resources: ${bt(k[g])}${$>0?`; errored: ${bt($)}`:""}). See the full report._`)};if(f){let g=Or(C),$=i(A([],[],[])),N=o(g)+2,P=-1,ie;for(let W=0;W<=Q.length;W++){W>0&&(N+=Q[W-1].row.size+1);let G=W<Q.length?j(W):void 0;if($+(W>0?N:0)+(G?G.size+2:0)<=n)P=W,ie=G;else if(W>0)break}if(P>=0){let W=Q.slice(0,P).map(({row:be})=>be.text()),G=P>0?[s([g,...W].join(`
`))]:[],Ue=c(A(G,[],ie?[ie]:[]));if(Ue!==void 0)return Ue}}return d(A([],[],f?[j(0)]:[]))}function Ns(e,t={}){let n=e.errored?`Plan errored \u2014 ${xe(e.counts)}`:xe(e.counts),r=[`### ${Mr(e)} ${jr(e,"inline")}`,""];return e.directory&&r.push(`Directory: ${Mt(e.directory)}`),e.workspace&&r.push(`Workspace: ${Mt(e.workspace)}`),r.push(`Terraform: ${Mt(e.terraformVersion)}`,"",`**${xe(e.counts)}.**`),re(e.reportUrl)&&r.push("",`[Open the full visual diff](${re(e.reportUrl)})`),le(e.counts)>0&&r.push("","> [!WARNING]",`> ${le(e.counts)} resource(s) will be destroyed or replaced.`),{title:X(n,255),summary:Ps(r.join(`
`),ks),text:Lc(e,t,ks-500)}}function Lc(e,t,n){let r=Rr(e,"full",t);if(lt(r,n,De))return r;let o=`${bn("check","resources")}

${Rr(e,"resources",t)}`;if(lt(o,n,De))return o;let a=bn("check","summary"),s=Ur(Dr(e).map(p=>Nr(p,_e)),De),i=Os(e),l=p=>i>p?`_+${D(i-p,"more change")} not listed._`:"",d=p=>[a,zr(s,p),l(p)].filter(Boolean),c=p=>{let f=[De(a),Br(s,p),l(p).length].filter(m=>m>0);return f.reduce((m,b)=>m+b,0)+2*(f.length-1)},u=c(0)>n?0:mn(0,s.lines.length,p=>c(p)<=n);return Ps(d(u).join(`

`),n)}function Ps(e,t){if(lt(e,t,De))return e;let n=3,r=0;for(let o of e){let a=De(o);if(n+a>t)break;n+=a,r+=o.length}return`${e.slice(0,r)}\u2026`}function dt(e,t){let n=e.split(`
`),r=[];for(let o=0;o<n.length;o++){let a=(n[o]??"").trimStart();if(a.trim()===""||t&&a.startsWith("//"))continue;if(a.startsWith("/*")){let i=o,l=a.indexOf("*/",2);for(;l===-1&&i+1<n.length;)i++,l=(n[i]??"").indexOf("*/");let d=i===o?a:n[i]??"";if(l!==-1&&d.slice(l+2).trim()===""){o=i;continue}for(let c=o;c<=i;c++)r.push((n[c]??"").trimStart());o=i;continue}r.push(a);let s=a.lastIndexOf("/*");if(s!==-1&&a.indexOf("*/",s+2)===-1){r.push(...n.slice(o+1));break}}return r.join(`
`)+`
`}var Ds=String.raw`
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
  var REVIEW_PREFIX = ${JSON.stringify(Vn)};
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
`,Hr=dt(Ds,!0),Mc=String.raw`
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
`,Fr=`  for (var d = 0; d < sections.length; d++) wireDrift(sections[d]);
`;function Ic(e){let t=e.indexOf(Fr);if(t===-1||e.indexOf(Fr,t+1)!==-1)throw new Error("client: no single place for the Modules part");let n=t+Fr.length;return e.slice(0,n)+Mc+e.slice(n)}var qr=dt(Ic(Ds),!0);var Nc=pa(),Pc=ua(),vn=dt(String.raw`
*, *::before, *::after { box-sizing: border-box; }

:root {
  color-scheme: light dark;

  /* Kept in sync with the real element by the client script: the top bar grows
     when its contents wrap, and every sticky offset below depends on it. */
  --topbar-h: 54px;
  --main-pad: 28px;
}

${Nc}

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

${Pc}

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
`,!1),Us=dt(String.raw`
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
`,!1);var Dc=10,Uc=encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#7b42bc" d="M8 1l6 7-6 7-6-7z"/></svg>'),x=oe;function Bc(e){let t=[e.address,e.type,e.name,e.module,e.provider,e.action];for(let n of e.attrs.slice(0,80)){t.push(n.path);for(let r of[n.before,n.after])typeof r=="string"&&r.length<=60?t.push(r):(typeof r=="number"||typeof r=="boolean")&&t.push(String(r))}return t.join(" ").toLowerCase().slice(0,4e3)}function wn(e,t,n){let r=`${e}--${t.replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"")}`;if(!n.has(r))return n.add(r),r;for(let o=2;;o++){let a=`${r}-${o}`;if(!n.has(a))return n.add(a),a}}var Bs=3;function zc(e){let t=e.length,n=e.slice(0,Bs).map(r=>r.path);return t>Bs&&n.push("\u2026"),`<div class="hidden-note rep-note">+${t} repeated change${t===1?"":"s"} folded (${x(n.join(", "))})</div>`}function Fc(e){let t=ka(e),n=[["update","~",t.update],["create","+",t.add],["delete","-",t.remove]].filter(([,,r])=>r>0).map(([r,o,a])=>`<span class="c-${r}">${o}${a}</span>`);return n.length===0?"":`<span class="acnt">${n.join("")}</span>`}function Ws(e,t){return e.action!=="update"||e.attrsTruncated||e.attrs.length===0||!t?!1:e.attrs.every((n,r)=>(t[r]??-1)>=0)}function Hc(e){return`<label class="rvl" title="Reviewed"><input type="checkbox" aria-label="Reviewed: ${x(e.address)}"></label>`}function Js(e,t,n,r=!1,o,a=!1,s){let i=[];$a(e)&&i.push('<span class="flag flag-forces">forces replacement</span>'),e.action==="replace"&&i.push(`<span class="flag flag-replace">${e.createBeforeDestroy?"create before destroy":"destroy then create"}</span>`),e.importId&&i.push(`<span class="flag flag-import">import ${x(e.importId)}</span>`),e.previousAddress&&i.push(`<span class="flag flag-move">moved from ${x(e.previousAddress)}</span>`),e.deposed&&i.push('<span class="flag flag-replace">deposed</span>');let l=A=>o?.[A]??-1,d=A=>e.action==="update"&&l(A)>=0,c=e.attrs.filter((A,h)=>d(h)),u=[...new Set(e.attrs.map((A,h)=>l(h)).filter(A=>A>=0))].sort((A,h)=>A-h),p=Ws(e,o),f=ln(e,e.attrs.map((A,h)=>d(h)),c.length>0?zc(c):"",s),m=`<div class="res-body cb">${f.html}</div>`,b=a?Qo([e.address,e.action,i.join(""),...f.fingerprint]):"",y=a?` data-rv="${x(b)}"`:"";return[`<details class="res res-${e.action}" id="${x(t)}" data-action="${x(e.action)}" data-search="${x(Bc(e))}"${u.length>0?` data-rep="${u.join(" ")}"`:""}${y}${n?" open":""}>`,"<summary>",'<span class="chev">\u25B6</span>',`<span class="tag tag-${e.action}">${x(ne[e.action])} ${x(Me[e.action])}</span>`,tn(e),nn(e,p),i.join(""),Fc(e),r?`<span class="kind">${x(e.provider)}${e.provider&&e.type?" \xB7 ":""}${x(e.type)}</span>`:"",a?Hc(e):"","</summary>",m,"</details>"].join("")}function qc(e){let t;return e.redacted?t='<span class="val val-special">(withheld \u2014 the key name looks like a credential)</span>':e.references&&e.references.length>0?t=`<span class="val val-special">from ${x(e.references.join(", "))}</span>`:e.computed?t='<span class="val val-special">(set by an expression or a nested block)</span>':t=`<span class="val val-only">${x(Z(e.value,{maxLength:200}))}</span>`,`<div class="ps"><span class="ps-k">${x(e.name)}</span><span class="dl-eq">=</span>${t}</div>`}function Vc(e){let t=[];e.alias&&t.push(`<span class="prov-badge alias">alias ${x(e.alias)}</span>`),e.module&&t.push(`<span class="prov-badge">${x(e.module)}</span>`),e.versionConstraint&&t.push(`<span class="prov-badge">${x(e.versionConstraint)}</span>`),e.inferred&&t.push('<span class="prov-badge">inferred</span>');let n=e.resourceCount===0?"no resources":`${e.resourceCount} resource${e.resourceCount===1?"":"s"}`+(e.changeCount>0?` \xB7 ${e.changeCount} changing`:" \xB7 unchanged"),r=e.settings.length>0?`<div class="prov-settings">${e.settings.map(qc).join("")}</div>`:'<div class="prov-none">No configuration in the provider block.</div>';return['<div class="prov">',`<div class="prov-head"><span class="prov-name">${x(e.label)}</span>`,t.join(""),`<span class="prov-count">${x(n)}</span></div>`,e.fullName?`<div class="prov-source">${x(e.fullName)}</div>`:"",r,"</div>"].join("")}function Wc(e){let t=e.providers??[];return t.length===0?'<div class="empty"><div class="big">\u2205</div><div>This plan declares no providers.</div></div>':(t.some(o=>o.inferred)?'<p class="prov-note">This plan carries no configuration block, so the list was reconstructed from the resources: aliases and provider settings are unavailable.</p>':`<p class="prov-note">Read from the plan's provider blocks. A root can configure several providers, aliased or not, across different clouds \u2014 region and cloud are properties of these blocks, never of the directory.</p>`)+t.map(Vc).join("")}function Jc(e,t){let n=e.counts,r=new Set(e.resources.map(s=>s.action)),o=s=>n[s]===0?"":s==="read"?t?' data-open-tab="data-reads"':"":r.has(s)?` data-filter="${s}"`:"";return`<div class="stats">${Pt.filter(s=>s!=="read"||n.read>0).map(s=>{let i=n[s];return[`<div class="stat stat-${s}${i===0?" is-zero":""}"${o(s)}>`,`<span class="glyph">${x(ne[s])}</span>`,`<b>${i}</b>`,`<span>${x(Le[s])}</span>`,"</div>"].join("")}).join("")}</div>`}var Gc=[["module","Module \u203A type"],["type","Type"],["action","Action"],["flat","Flat"]],Kc=[["modules","Modules"],["types","Types"],["resources","Resources"],["attributes","Attributes"]];function zs(e,t,n,r){let o=n.map(([a,s])=>`<button type="button" ${t}="${a}" aria-pressed="${a===r}">${x(s)}</button>`).join("");return`<span class="seg-wrap"><span class="seg-label" aria-hidden="true">${x(e)}</span><span class="seg" role="group" aria-label="${x(e)}">${o}</span></span>`}var Gs=!0;function Yc(e){return['<div class="toolbar">','<input type="search" class="search" placeholder="Filter by address, type or attribute\u2026" aria-label="Filter resources">','<div class="views">',zs("Group by","data-group",Gc,"module"),zs("Expand to","data-level",Kc,""),`<span class="seg${e?"":" rv-ui"}">`,e?`<button type="button" class="fold-btn js-fold" aria-pressed="${Gs}">Fold repeated changes</button>`:"",'<button type="button" class="fold-btn js-hide-rv rv-ui" aria-pressed="false">Hide reviewed</button></span>',"</div>",e?'<div class="rep-active" role="status" hidden><span class="rep-active-label">Only resources with</span><code class="rep-active-what"></code><button type="button" class="icon-btn js-rep-clear">Clear</button></div>':"","</div>"].join("")}function Xc(e){let t=Qn.filter(n=>e[n]>0).map(n=>`<span class="c-${n}">${x(ne[n])}${e[n]}${B(` ${Le[n]}`)}</span>`);return t.length===0?"":`<span class="mini">${t.join("")}</span>`}function Ks(e,t,n,r,o=!1){return['<summary class="grp-sum">','<span class="chev">\u25B6</span>',`<span class="grp-name">${x(e)}</span>`,`<span class="badge">${t}${B(t===1?" resource":" resources")}</span>`,Xc(n),r?`<span class="hint">${x(r)}</span>`:"",`<span class="rv-n rv-ui">0 of ${t} reviewed</span>`,o?Zc(e):"","</summary>"].join("")}function Zc(e){return`<button type="button" class="icon-btn rv-tog rv-mod rv-ui" aria-pressed="false"><span class="rv-bl">Mark module reviewed</span>${B(` ${e}`)}</button>`}function Qc(e,t,n){let r=e.members.map(a=>Js(a.res,a.anchor,a.open,!1,t.rows[a.index],!0,n)).join(""),o=e.typeHint===void 0?"":` data-type-hint="${x(e.typeHint)}"`;return[`<details class="grp grp-type" id="${x(e.id)}" data-type="${x(e.type)}"${o}${e.open?" open":""}>`,Ks(e.type,e.members.length,e.tally,e.hint),`<div class="grp-body">${r}</div>`,"</details>"].join("")}function eu(e,t,n){return[`<details class="grp grp-mod" id="${x(e.id)}"${e.open?" open":""}>`,Ks(en(e.module),e.size,e.tally,"",!0),`<div class="grp-body">${e.types.map(r=>Qc(r,t,n)).join("")}</div>`,"</details>"].join("")}function tu(e,t){return At(e.map(n=>({module:n.res.module,p:n}))).map(([n,r])=>{let o=r.map(({p:a})=>Js(a.res,a.anchor,a.open,!0,void 0,!1,t)).join("");return`<div class="module" data-module="${x(n)}"><h3>${x(en(n))}</h3>${o}</div>`}).join("")}function nu(e){return e.length<=1?e.join(""):`${e.slice(0,-1).join(", ")} and ${e[e.length-1]}`}function ru(e,t,n){if(ve(e.counts)===0&&e.resources.length===0){let r=[["outputs",e.outputs.length],["drift",e.drift.length],["data-reads",Yr(e)]].filter(([,a])=>a>0).map(([a,s])=>`${Xs[a]} (${s})`),o=r.length===0?"No changes. Infrastructure matches the configuration.":`No resource changes. See ${nu(r)}.`;return`<div class="empty"><div class="big">\u2713</div><div>${x(o)}</div></div>`}return Yc(t.repeat.patterns.length>0)+lu(e,t.repeat)+`<div class="tree">${t.groups.map(r=>eu(r,t.repeat,n)).join("")}</div><div class="no-results">No resources match the current filter.</div><div class="rv-empty rv-ui" hidden>Every resource that matches is reviewed and hidden. <button type="button" class="icon-btn js-show-rv">Show reviewed</button></div>`}var Fs=5;function ou(e,t,n){if(e.length+t.length<=n)return[e,t];let r=Math.floor(n/2);return e.length<=r?[e,X(t,n-e.length)]:t.length<=r?[X(e,n-t.length),t]:[X(e,r),X(t,n-r)]}var Vr=2e4;function Hs(e){let t={path:e.path,segments:[],kind:e.kind,before:e.before,after:e.after,beforeSensitive:!1,afterSensitive:!1,unknown:!1,forcesReplacement:!1},n=e.kind==="add"?"":Z(e.before),r=e.kind==="remove"?"":Z(e.after),[o,a]=ou(n,r,St);return{attr:t,line:tr(t,o,a," rep-line"),cut:o!==n||a!==r}}function au(e,t,n,r){let o=n-r;if(r===0)return`<span class="rep-skip rv-ui">${n===1?"It has":`All ${n} have`} other changes</span>`;let a=o===0?"Mark reviewed":`Mark ${r} of ${n} reviewed`;return[`<button type="button" class="icon-btn rv-tog rv-pat rv-ui" data-rep-mark="${t}" aria-pressed="false">`,`<span class="rv-bl">${a}</span>`,B(` the ${r===1?"resource":`${r} resources`} that only change ${e.path} and other repeated changes`),"</button>",o>0?`<span class="rep-skip rv-ui">${o} ha${o===1?"s":"ve"} other changes</span>`:""].join("")}function su(e,{attr:t,line:n,cut:r},o,a,s,i,l){let d="";r&&(d=`<details class="rep-full"><summary>${[e.kind==="add"?void 0:e.before,e.kind==="remove"?void 0:e.after].some(b=>b!==void 0&&Z(b,{pretty:!0,expand:!0,maxLength:1/0}).length>Vr)?`First ${Vr} characters`:"Whole value"}</summary>${We(t,!1,Vr)}</details>`);let c=i?'<span class="rep-same">differs from a change shown alike</span>':"",u=(p,f)=>`<b>${p}</b> ${f}${p===1?"":"s"}`;return['<div class="rep-row">',`<div class="rep-diff">${n}${c}${d}</div>`,`<span class="rep-n">${u(a,"resource")} \xB7 ${u(s,"module")}</span>`,'<span class="rep-acts">',`<button type="button" class="icon-btn rep-list js-rep-list" data-rep-list="${o}" aria-pressed="false">`,`List${B(` the ${a} resources changing ${e.path}`)}</button>`,au(e,o,a,l),"</span>","</div>"].join("")}function iu(e){return`Attribute changes made the same way to ${x(String(e))} or more updated or replaced resources, shown once. The resources stay in the plan below; while Fold repeated changes is on, the cards of updates leave these rows out.`}function lu(e,t){let n=t.patterns.length;if(n===0)return"";let r=t.patterns.map(({change:l})=>Hs(l)),o=new Map;for(let{line:l}of r)o.set(l,(o.get(l)??0)+1);let a=t.patterns.map(({change:l,members:d},c)=>{let u=r[c]??Hs(l),p=new Set(d.map(m=>e.resources[m]?.module??"")).size,f=d.filter(m=>{let b=e.resources[m];return b!==void 0&&Ws(b,t.rows[m])}).length;return su(l,u,c,d.length,p,(o.get(u.line)??0)>1,f)}),s=a.length>Fs+1?Fs:a.length,i=e.resourcesTruncated?`<p class="rep-cap">Counted over the ${e.resources.length} resources listed here, of ${e.resourcesTruncated.total} in the plan.</p>`:"";return['<details class="rep-card" open>','<summary class="rep-sum">','<span class="chev">\u25B6</span>','<span class="rep-kicker">Summary</span>','<span class="rep-title">Repeated changes</span>',`<span class="badge">${n}${B(n===1?" change":" changes")}</span>`,`<span class="hint rep-hint">${iu(e.repeatThreshold)}</span>`,"</summary>",`<div class="rep-body">${i}${a.slice(0,s).join("")}`,s<a.length?`<details class="rep-more"><summary>+${a.length-s} more</summary>${a.slice(s).join("")}</details>`:"","</div>","</details>"].join("")}function Yr(e){let t=(e.dataReads??[]).length;return t===0?0:Math.max(t,e.counts.read)}function du(e,t,n){let r=e.counts.read>t.length?`<div class="banner">Showing ${t.length} of ${e.counts.read} data source reads. Raise <code>max-resources</code> to see the rest.</div>`:"";return['<section class="block">',`<h2>Data source reads (${t.length})</h2>`,'<p class="panel-note">Data sources terraform will read when this plan is applied. Reading a data source changes no infrastructure.</p>',r,tu(t,n),"</section>"].join("")}function cu(e,t){let n=e.resources.filter(d=>st(d.action)).length,r=n>0&&n<=Dc,o=e.resources.map((d,c)=>({module:d.module,res:d,index:c})),a=At(o).flatMap(([,d])=>d.map(({res:c,index:u})=>({res:c,index:u,anchor:wn(e.slug,c.address,t),open:r&&st(c.action)}))),s=e.drift.map((d,c)=>({res:d,index:c,anchor:wn(`${e.slug}-drift`,d.address,t),open:!1})),i=(e.dataReads??[]).map((d,c)=>({module:d.module,res:d,index:c})),l=Yr(e)===0?[]:At(i).flatMap(([,d])=>d.map(({res:c,index:u})=>({res:c,index:u,anchor:wn(e.slug,c.address,t),open:!1})));return{changes:a,drift:s,reads:l}}function uu(e,t){return e.map(r=>cu(r,t)).map((r,o)=>{let a=e[o];return{...r,groups:Sa(r.changes,s=>wn(a.slug,s,t)),repeat:Uo(a.resources,a.repeated??[])}})}var Wr=3;function pu(e,t,n){return`#${encodeURIComponent(e)}/${t}/${encodeURIComponent(n)}`}function fu(e,t){let n=e.counts.delete+e.counts.replace;if(n===0)return"";let r=t.filter(a=>st(a.res.action)).sort((a,s)=>a.index-s.index),o=r.slice(0,Wr).map(a=>`<a class="risk-link js-jump" href="${x(pu(e.slug,"changes",a.anchor))}">${x(a.res.address)}</a>`);return r.length>Wr&&o.push(`<span class="risk-more">+${r.length-Wr} more</span>`),['<div class="banner danger risk">',`<div class="risk-text"><strong>${n} resource(s) will be destroyed or replaced.</strong> Review the highlighted entries before approving.</div>`,o.length>0?`<div class="risk-list">${o.join('<span class="risk-sep" aria-hidden="true">\xB7</span>')}</div>`:"",r.length>0?`<button type="button" class="icon-btn risk-only js-only-risky">Show only these ${r.length}</button>`:"","</div>"].join("")}function hu(e){return["replace","delete"].filter(t=>e[t]>0).map(t=>`<span class="ol-mark c-${t}">${x(ne[t])}${e[t]}${B(` ${Le[t]}`)}</span>`).join("")}function qs(e,t,n,r){return`<button type="button" class="ol-link" data-target="${x(e)}"><span class="ol-name">${x(t)}</span>${hu(r)}<span class="ol-rv rv-ui">0<span aria-hidden="true">/</span><span class="sr"> of</span></span><span class="ol-n">${n}${B(n===1?" resource":" resources")}</span><span class="sr rv-ui"> reviewed</span></button>`}function gu(e,t,n){if(t.length===0)return"";let r=t.map(o=>{let a=en(o.module),s=o.types.map(i=>`<li>${qs(i.id,i.type,i.members.length,i.tally)}</li>`).join("");return['<li class="ol-mod">','<div class="ol-row">',`<button type="button" class="ol-toggle" aria-expanded="${o.open}" aria-label="Types in ${x(a)}"><span class="chev">\u25B6</span></button>`,qs(o.id,a,o.size,o.tally),"</div>",`<ul class="ol-types"${o.open?"":" hidden"}>${s}</ul>`,"</li>"].join("")}).join("");return`<nav class="outline" data-ws="${x(e.slug)}" aria-label="Outline"${n?"":" hidden"}><ul>${r}</ul></nav>`}var Ys=["changes","outputs","drift","modules","data-reads","providers"],Xs={changes:"Changes",outputs:"Outputs",drift:"Drift",modules:"Modules","data-reads":"Data reads",providers:"Providers"},Jr=(e,t)=>`${e}--tab-${t}`,Gr=(e,t)=>`${e}--panel-${t}`,Kr="main",mu=["ws-picker","skin-select","theme-toggle",Kr];function bu(e){let t=new Set(mu);for(let n of e)for(let r of Ys)t.add(Jr(n.slug,r)),t.add(Gr(n.slug,r));return t}function vu(e,t){return['<div class="rv-head rv-ui">',`<span class="rv-count"><b class="rv-d">0</b> of ${e} reviewed</span>`,'<button type="button" class="icon-btn js-rv-next rv-narrow">Next unreviewed</button>',t>0?'<button type="button" class="icon-btn js-rv-risky rv-narrow">Destructive first</button>':"",'<button type="button" class="icon-btn rv-tog js-rv-plan" aria-pressed="false"><span class="rv-bl">Mark plan reviewed</span></button>','<button type="button" class="link-btn js-rv-reset rv-narrow" disabled>Clear all marks</button>',"</div>"].join("")}function wu(e,t,n,r,o,a,s,i){let l=[];e.directory&&l.push(`<span>dir <code>${x(e.directory)}</code></span>`),e.workspace&&l.push(`<span>workspace <code>${x(e.workspace)}</code></span>`),l.push(`<span>terraform <code>${x(e.terraformVersion)}</code></span>`),l.push(`<span>generated <code>${x(e.generatedAt)}</code></span>`);let d=[];e.errored&&d.push('<div class="banner danger"><strong>This plan errored.</strong> Terraform could not complete planning, so the changes below may be incomplete.</div>'),d.push(fu(e,t.changes)),e.resourcesTruncated&&d.push(`<div class="banner">Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources. Raise <code>max-resources</code> to see the rest.</div>`);let c={changes:{count:ve(e.counts),render:()=>ru(e,t,o)},outputs:{count:e.outputs.length,render:()=>xs(e,n,a)},drift:{count:e.drift.length,render:()=>s},modules:{count:i===""?0:un(e.modules),render:()=>i},"data-reads":{count:Yr(e),render:()=>du(e,t.reads,o)},providers:{count:(e.providers??[]).length,render:()=>Wc(e)}},u=Gs&&t.repeat.patterns.length>0,p=Ys.filter(w=>w==="changes"||(w==="modules"?i!=="":c[w].count>0)),f=p.map(w=>{let T=w==="changes";return`<button type="button" class="tab" role="tab" id="${x(Jr(e.slug,w))}" data-tab="${w}" aria-controls="${x(Gr(e.slug,w))}" aria-selected="${T}" tabindex="${T?0:-1}">${x(Xs[w])}<span class="tab-sep"> </span><span class="n">${c[w].count}</span></button>`}).join(""),m=c.changes.render(),b=p.map(w=>`<div class="tabpanel${w==="changes"&&u?" fold-rep":""}" role="tabpanel" id="${x(Gr(e.slug,w))}" aria-labelledby="${x(Jr(e.slug,w))}" data-panel="${w}" tabindex="0"${w==="changes"?"":" hidden"}>${w==="changes"?m:c[w].render()}</div>`).join(""),y=t.changes.length>0,A=y?` data-rv-key="${x(ta(r,e.slug,()=>m))}"`:"",h=t.changes.filter(w=>st(w.res.action)).length;return[`<section class="ws" data-ws="${x(e.slug)}" data-filter="all"${A} hidden>`,`<div class="ws-head"><h1>${x(e.label)}</h1>${y?vu(t.changes.length,h):""}<div class="sub">${l.join("")}</div></div>`,Jc(e,p.includes("data-reads")),d.join(""),`<div class="tabs" role="tablist" aria-label="Plan sections">${f}</div>`,b,"</section>"].join("")}function yu(e){return['<div class="ws-picker-wrap">','<label for="ws-picker">Workspace</label>',`<select class="ws-picker" id="ws-picker">${e.map(n=>`<option value="${x(n.slug)}">${x(n.label)} \u2014 ${x(xe(n.counts))}</option>`).join("")}</select>`,"</div>"].join("")}function xu(e,t){let n=e.map((o,a)=>gu(o,t[a]?.groups??[],a===0)).join("");return n===""?"":[`<div class="outline-box"${(t[0]?.groups.length??0)===0?" hidden":""}>`,'<div class="ol-head"><h2>Outline</h2><span class="ol-sub">module \u203A type</span></div>','<input type="search" class="ol-filter" placeholder="Filter outline\u2026" aria-label="Filter outline">',n,'<p class="ol-note">Red and purple counts mark groups that destroy or replace.</p>',"</div>"].join("")}function ku(e,t,n){let r=t.changes.length;if(r===0)return"";let o=t.changes.filter(s=>st(s.res.action)).length,a=t.groups.length;return[`<div class="rv-box rv-ui" data-ws="${x(e.slug)}"${n?"":" hidden"}>`,`<div class="rv-top"><h2>Review</h2><span class="rv-count"><b class="rv-d">0</b> of ${r} reviewed</span></div>`,`<progress class="rv-bar" max="${r}" value="0" aria-label="Review progress"></progress>`,`<p class="rv-mods">0 of ${a} module${a===1?"":"s"} fully reviewed</p>`,'<div class="rv-acts">','<button type="button" class="icon-btn js-rv-next">Next unreviewed<span class="kbd kb-hint" aria-hidden="true">n</span></button>',o>0?'<button type="button" class="icon-btn js-rv-risky">Destructive first</button>':"","</div>",'<button type="button" class="icon-btn rv-tog js-rv-plan" aria-pressed="false"><span class="rv-bl">Mark entire plan reviewed</span></button>','<p class="rv-note">',o>0?`Asks to confirm while a destroy or replace is unreviewed (<span class="rv-dn">${o}</span> now). `:"",'<button type="button" class="link-btn js-rv-reset" disabled>Clear all marks</button>',"</p>","</div>"].join("")}function $u(e,t){let r=e.map((a,s)=>ku(a,t[s],s===0)).join("")+xu(e,t);if(e.length<2)return r===""?"<div></div>":`<aside class="sidebar">${r}</aside>`;let o=e.map(a=>{let s=["create","update","replace","delete"].map(i=>{let l=a.counts[i];return`<span class="${l===0?"zero":`c-${i}`}">${x(ne[i])}${l}</span>`}).join("");return[`<button type="button" class="ws-link" data-ws="${x(a.slug)}">`,`<span class="name">${x(a.label)}</span>`,a.directory?`<span class="dir">${x(a.directory)}</span>`:"",`<span class="mini">${s}</span>`,"</button>"].join("")}).join("");return`<aside class="sidebar"><h2>Workspaces (${e.length})</h2><nav aria-label="Workspaces">${o}</nav>${r}</aside>`}function Au(e){let t=e.meta,n=[];if(t.repo&&n.push(`<span>${x(t.repo)}</span>`),t.prNumber){let o=t.repo?re(`https://github.com/${t.repo}/pull/${t.prNumber}`):void 0,a=`#${t.prNumber}`;n.push(o?`<a href="${x(o)}" rel="noopener noreferrer">${x(a)}</a>`:`<span>${x(a)}</span>`)}t.sha&&n.push(`<code>${x(t.sha.slice(0,7))}</code>`);let r=re(t.runUrl);return r&&n.push(`<a href="${x(r)}" rel="noopener noreferrer">workflow run</a>`),`<div class="meta">${n.join("")}</div>`}var Su=[[["j","k"],"next / previous resource"],[["[","]"],"previous / next module"],[["o"],"open or close"],[["v"],"mark reviewed"],[["Shift","v"],"mark module reviewed"],[["n"],"next unreviewed"],[["/"],"filter"]],Cu=[[["j","k"],"next / previous output, in the Outputs tab"]],Tu=[[["j","k"],"next / previous drifted resource, in the Drift tab"],[["o"],"open or close the current drifted resource"]];function Ru(e,t,n){let o=[...e?Su:[],...t?Cu:[],...n?Tu:[]].map(([i,l])=>`<li>${i.map(c=>`<span class="kbd">${x(c)}</span>`).join(i[0]==="Shift"?" + ":" / ")} ${x(l)}</li>`).join(""),a=[...e?["Changes"]:[],...t?["Outputs"]:[],...n?["Drift"]:[]];return['<details class="keys kb-ui" open>',"<summary>Keyboard shortcuts</summary>",`<label class="keys-on"><input type="checkbox" class="js-keys" checked>Single-key shortcuts in ${a.length===1?`the ${a[0]} tab`:`the ${a.slice(0,-1).join(", ")} and ${a[a.length-1]} tabs`}</label>`,`<ul class="keys-list">${o}</ul>`,"</details>",e?'<div class="sr rv-live rv-ui" role="status"></div>':""].join("")}function Vs(e){return`'sha256-${Vt(e)}'`}function Zs(e,t){return["default-src 'none'",`script-src ${Vs(e)}`,`style-src ${Vs(t)}`,"img-src data:","base-uri 'none'","form-action 'none'"].join("; ")}var Ou=Zs(Hr,vn),Qs=vn+Us,Eu=Zs(qr,Qs);function ei(e,t={}){let n=t.title??"Terraform plan",r=e.workspaces.length>1,o=t.theme??ot,a=bu(e.workspaces),s=uu(e.workspaces,a),i=e.workspaces.map(C=>hs(C,a)),l=kt.map(C=>`<option value="${x(C)}"${C===o?" selected":""}>${x(oa[C])}</option>`).join(""),d=Ia(),c=e.workspaces.filter(C=>C.outputs.length>0).length,u=ms(c),p=e.workspaces.flatMap((C,v)=>C.drift.length>0?[{i:v,ws:C,placed:s[v].drift,changes:s[v].changes}]:[]),f=Wa(p,qa(p.length)),m=e.workspaces.map(()=>"");p.forEach((C,v)=>m[C.i]=f[v]);let b=e.workspaces.flatMap((C,v)=>(C.modules?.total??0)>0?[{i:v,ws:C,groups:s[v].groups}]:[]),y=ts(b,Ya(b.length)),A=e.workspaces.map(()=>"");b.forEach((C,v)=>A[C.i]=y[v]);let h=A.some(C=>C!==""),w=s.some(C=>C.changes.length>0),T=c>0,O=s.some(C=>C.drift.length>0);return["<!doctype html>",`<html lang="en" data-theme="light" data-skin="${x(o)}">`,"<head>",'<meta charset="utf-8">',`<meta http-equiv="Content-Security-Policy" content="${x(h?Eu:Ou)}">`,'<meta name="referrer" content="no-referrer">','<meta name="viewport" content="width=device-width, initial-scale=1">','<meta name="robots" content="noindex, nofollow">',`<title>${x(n)}</title>`,`<link rel="icon" href="data:image/svg+xml,${Uc}">`,`<style>${h?Qs:vn}</style>`,"</head>","<body>",`<a class="skip-link" href="#${Kr}">Skip to changes</a>`,'<header class="topbar">',`<div class="brand"><span class="mark">\u25C8</span><span>${x(n)}</span></div>`,Au(e),'<div class="spacer"></div>','<div class="controls">',`<select class="icon-btn" id="skin-select" aria-label="Colour theme">${l}</select>`,'<button type="button" class="icon-btn" id="theme-toggle">\u263E Dark</button>',"</div>","</header>",'<div class="app">',$u(e.workspaces,s),`<main id="${Kr}" tabindex="-1">${r?yu(e.workspaces):""}${e.workspaces.map((C,v)=>wu(C,s[v],i[v],e.meta??{},d,u,m[v],A[v])).join("")}${w||T||O?Ru(w,T,O):""}</main>`,"</div>",`<footer>Generated by <strong>tf-diff-viz</strong>${t.version?` ${x(t.version)}`:""} \xB7 ${x(e.generatedAt)} \xB7 sensitive values are redacted before this file is written.</footer>`,`<script>${h?qr:Hr}</script>`,"</body>","</html>"].join(`
`)}function Xr(e){return e instanceof Error?e.message:String(e)}async function _u(e){let{octokit:t,owner:n,repo:r,headSha:o,name:a}=e;return(await t.request("GET",["repos",n,r,"commits",o,"check-runs"],{query:{check_name:a,per_page:100}})).check_runs?.[0]?.id}async function ti(e){let{octokit:t,owner:n,repo:r,headSha:o,name:a,conclusion:s,title:i,summary:l,text:d,detailsUrl:c}=e,u={title:i,summary:l,...d?{text:d}:{}},p={conclusion:s,status:"completed",completed_at:new Date().toISOString(),output:u,...c?{details_url:c}:{}},f=async()=>{let m=await t.request("POST",["repos",n,r,"check-runs"],{body:{...p,name:a,head_sha:o}});return{id:m.id,url:m.html_url??void 0,action:"created"}};try{let m=await _u(e);if(m!==void 0)try{let b=await t.request("PATCH",["repos",n,r,"check-runs",m],{body:p});return{id:b.id,url:b.html_url??void 0,action:"updated"}}catch(b){return Xe(`Updating check run ${m} failed, creating a new one: ${Xr(b)}`),await f()}return await f()}catch(m){let b=Xr(m);return b.includes("Resource not accessible")?$e(`Could not publish the check run "${a}". Grant \`checks: write\` to the job, or set \`check: false\`. Pull requests from forks cannot create checks with the default token; see the workflow_run recipe in the docs.`):$e(`Could not publish the check run "${a}": ${b}`),{action:"failed"}}}import{readFileSync as ju}from"node:fs";var It;function ni(){if(It)return It;It={};let e=process.env.GITHUB_EVENT_PATH;if(e)try{let t=JSON.parse(ju(e,"utf8"));typeof t=="object"&&t!==null&&!Array.isArray(t)&&(It=t)}catch{}return It}function ri(){let e=ni().pull_request;return typeof e=="object"&&e!==null?e:void 0}function Lu(){let e=ri();if(e?.number)return e.number;let t=ni().issue;if(t?.pull_request!==void 0&&t.number)return t.number}function Mu(){let e=process.env.GITHUB_REPOSITORY??"",[t,n,...r]=e.split("/");if(!t||!n||r.length>0)throw new Error("GITHUB_REPOSITORY is missing or malformed; this action must run inside a GitHub workflow.");return{owner:t,repo:n}}function oi(e={}){let t=process.env.GITHUB_SERVER_URL||"https://github.com",{owner:n,repo:r}=Mu(),o=`${n}/${r}`,a=ri(),s=process.env.GITHUB_RUN_ID,i={owner:n,repo:r,slug:o,headSha:e.headSha||a?.head?.sha||process.env.GITHUB_SHA||"",serverUrl:t},l=e.prNumber??Lu();l&&(i.prNumber=l);let d=a?.head?.ref||process.env.GITHUB_REF;d&&(i.ref=d),s&&(i.runId=s,i.runUrl=`${t}/${o}/actions/runs/${s}`);let c=process.env.GITHUB_ACTOR;return c&&(i.actor=c),i}function ct(e,t){let n=je(e).trim().toLowerCase();if(n==="")return t;if(["true","yes","on","1"].includes(n))return!0;if(["false","no","off","0"].includes(n))return!1;throw new Error(`Input "${e}" must be a boolean, got "${n}".`)}function yn(e,t){let n=je(e).trim();if(n==="")return t;let r=Number(n);if(!Number.isFinite(r)||r<0)throw new Error(`Input "${e}" must be a non-negative number, got "${n}".`);return r}function ee(e,t=""){let n=je(e).trim();return n===""?t:n}function ai(e="github-token"){let t=je(e).trim();return t===""?void 0:t}function xn(e){return e instanceof Error?e.stack||e.message:String(e)}import{spawn as Iu}from"node:child_process";function si(e,t,n={}){return new Promise(r=>{let o=[],a=[],s=!1,i=(d,c="")=>{s||(s=!0,r({code:d,stdout:Buffer.concat(o),stderr:Buffer.concat(a).toString("utf8")+c}))},l=Iu(e,[...t],{cwd:n.cwd,shell:!1,windowsHide:!0,stdio:["ignore","pipe","pipe"]});l.stdout.on("data",d=>o.push(d)),l.stderr.on("data",d=>a.push(d)),l.on("error",d=>i(-1,d.message)),l.on("close",d=>i(d??-1))})}import{readFile as Nu}from"node:fs/promises";import{basename as Pu}from"node:path";async function ii(e,t={}){let n=await Nu(e).catch(o=>{throw o.code==="ENOENT"?new Error(`Plan file not found: ${e}. Did the plan step run, and does the path match?`):o});if(!(n.length>=2&&n[0]===80&&n[1]===75)){let o=n.toString("utf8");try{return JSON.parse(o)}catch(a){let s=o.trimStart().startsWith("Terraform")?" The file looks like human-readable plan output; use `terraform show -json` instead of `terraform show`.":"";throw new Error(`Could not parse ${e} as JSON.${s} ${a.message}`)}}return Fe(`${Pu(e)} is a binary plan file, converting with terraform show -json.`),Du(e,t)}async function Du(e,t){let n=t.terraformBin||"terraform",{code:r,stdout:o,stderr:a}=await si(n,["show","-json",e],{cwd:t.workingDirectory||process.cwd()});if(r!==0)throw new Error(`\`${n} show -json ${e}\` exited with ${r}. The working directory must be initialised with the same backend and providers that produced the plan.
${a.trim()}`);let s=o.toString("utf8");try{return JSON.parse(s)}catch(i){throw new Error(`terraform produced output that is not valid JSON: ${i.message}`)}}async function li(e){if(!process.env.GITHUB_STEP_SUMMARY){Xe("GITHUB_STEP_SUMMARY is not set; skipping the job summary.");return}try{eo(e)}catch(t){$e(`Could not write the job summary: ${xn(t)}`)}}var ci="tf-diff-viz.json",Zr="index.html";function Fu(e="repeat-threshold"){return Mo(je(e),`Input "${e}"`)}function Hu(e,t){let{counts:n}=e;K("slug",e.slug),K("label",e.label),K("out-dir",t),K("report-file",Nt(t,Zr)),K("model-file",Nt(t,ci)),K("create",n.create),K("update",n.update),K("delete",n.delete),K("replace",n.replace),K("read",n.read),K("total",ve(n)),K("destructive",le(n)),K("has-changes",ve(n)>0),K("errored",e.errored),K("summary",xe(n))}async function qu(){let e=ee("modules-json"),t=ee("base-modules-json");if(e===""){if(t!=="")throw new Error('Input "base-modules-json" is compared with "modules-json", so it needs "modules-json" too.');return}let n=await jn(e,'Input "modules-json"');return t===""?{manifest:n}:{manifest:n,base:await jn(t,'Input "base-modules-json"')}}async function Vu(){let e=je("plan",{required:!0}),t=ee("working-directory"),n=zu(ee("out-dir","tf-diff-viz-report")),r=Xo(ee("fail-on")),o=oi({prNumber:yn("pr-number",0)||void 0,headSha:ee("head-sha")||void 0}),a=ee("label")||ee("workspace")||t||Bu(process.cwd()),s=await qu();Fe(`Reading plan ${e} for "${a}".`);let i=await ii(e,{workingDirectory:t||void 0,terraformBin:ee("terraform-bin")||void 0}),l=Ko(i,{label:a,slug:ee("slug")||Dt(a),directory:t||void 0,workspace:ee("workspace")||void 0,includeDataSources:ct("include-data-sources",!1),includeDrift:ct("include-drift",!0),maxAttrsPerResource:yn("max-attributes",500),maxResources:yn("max-resources",2e3),repeatThreshold:Fu(),...s?{modules:s}:{},meta:{repo:o.slug,sha:o.headSha,...o.ref?{ref:o.ref}:{},...o.prNumber?{prNumber:o.prNumber}:{},...o.runId?{runId:o.runId}:{},...o.runUrl?{runUrl:o.runUrl}:{},...o.actor?{actor:o.actor}:{}}}),d=ee("report-url");d&&(l.reportUrl=d),Fe(`${l.label}: ${xe(l.counts)}.`);let c={schema:l.schema,generatedAt:l.generatedAt,workspaces:[l],counts:no(ft(),l.counts),meta:l.meta},u=ee("title","Terraform plan"),p=aa(ee("theme"));await Uu(n,{recursive:!0}),await di(Nt(n,ci),`${JSON.stringify(l,null,2)}
`,"utf8"),await di(Nt(n,Zr),ei(c,{title:`${u} \u2014 ${l.label}`,theme:p}),"utf8"),Fe(`Wrote ${Nt(n,Zr)}`),ct("job-summary",!0)&&await li(Is(c,{title:u,...o.runUrl?{runUrl:o.runUrl}:{}}));let f=Zo(l.counts,l.errored,r);if(ct("check",!0)){let m=ai();if(!m)$e("`check` is enabled but no `github-token` was provided; skipping the check run.");else{let b=ee("check-name")||`terraform plan (${l.label})`,y=Ns(l),A=await ti({octokit:to(m),owner:o.owner,repo:o.repo,headSha:o.headSha,name:b,conclusion:f.conclusion,title:y.title,summary:y.summary,text:y.text,detailsUrl:l.reportUrl||o.runUrl||""});A.url&&(Fe(`Check run ${A.action}: ${A.url}`),K("check-url",A.url))}}Hu(l,n),f.conclusion==="failure"&&ct("fail-step",!0)?$n(f.reason):f.conclusion==="failure"&&$e(f.reason)}Vu().catch(e=>{$n(xn(e))});
