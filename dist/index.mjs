import{randomUUID as Yo}from"node:crypto";import{appendFileSync as Lr}from"node:fs";import{EOL as Le}from"node:os";function Xo(e){return e.replace(/%/g,"%25").replace(/\r/g,"%0D").replace(/\n/g,"%0A")}function Qo(e){return e.replace(/^[ \t]*::/gm,t=>` ${t}`)}function Nt(e,t){process.stdout.write(`::${e}::${Xo(t)}${Le}`)}function ye(e,t={}){let r=(process.env[`INPUT_${e.replace(/ /g,"_").toUpperCase()}`]??"").trim();if(t.required&&r==="")throw new Error(`Input required and not supplied: ${e}`);return r}function Re(e){process.stdout.write(Qo(e)+Le)}function Ne(e){Nt("debug",e)}function ue(e){Nt("warning",e)}function Zo(e){Nt("error",e)}function It(e){process.exitCode=1,Zo(e)}function ea(e,t,r){let n=`tfdv_${Yo()}`;if(t.includes(n)||r.includes(n))throw new Error("Refusing to write a value that contains the output delimiter.");if(/[\r\n]/.test(t))throw new Error(`Invalid output name: ${JSON.stringify(t)}`);Lr(e,`${t}<<${n}${Le}${r}${Le}${n}${Le}`,"utf8")}function z(e,t){let r=process.env.GITHUB_OUTPUT;if(!r){Ne(`GITHUB_OUTPUT is not set; dropping output "${e}".`);return}let n=typeof t=="string"?t:t==null?"":JSON.stringify(t);ea(r,e,n)}function Nr(e){let t=process.env.GITHUB_STEP_SUMMARY;if(!t)throw new Error("GITHUB_STEP_SUMMARY is not set.");Lr(t,e.endsWith(`
`)?e:`${e}${Le}`,"utf8")}var ta="https://api.github.com",ra="2022-11-28";var Ve=class extends Error{constructor(r,n){super(r);this.status=n;this.name="GitHubApiError"}status};function na(e){let t;try{t=new URL(e)}catch{throw new Error(`GITHUB_API_URL is not a valid URL: ${e}`)}let r=t.hostname==="localhost"||t.hostname==="127.0.0.1";if(t.protocol!=="https:"&&!(t.protocol==="http:"&&r))throw new Error(`Refusing to send a token to a non-HTTPS API URL: ${t.origin}`);if(t.username||t.password)throw new Error("GITHUB_API_URL must not contain credentials.");return`${t.origin}${t.pathname.replace(/\/+$/,"")}`}var Pt=class{#e;#t;constructor(t,r=process.env.GITHUB_API_URL||ta){if(/[\r\n]/.test(t))throw new Error("The GitHub token contains a line break.");this.#e=t,this.#t=na(r)}async request(t,r,n={}){let o=r.map(c=>encodeURIComponent(String(c))).join("/"),a=new URL(`${this.#t}/${o}`);for(let[c,u]of Object.entries(n.query??{}))u!==void 0&&a.searchParams.set(c,String(u));let s={accept:"application/vnd.github+json",authorization:`Bearer ${this.#e}`,"user-agent":"tf-diff-viz","x-github-api-version":ra},i={method:t,headers:s,redirect:"error",signal:AbortSignal.timeout(3e4)};n.body!==void 0&&(s["content-type"]="application/json",i.body=JSON.stringify(n.body));let l;try{l=await fetch(a,i)}catch(c){let u=c instanceof Error?c.message:String(c);throw new Ve(`${t} /${o} failed: ${u}`,0)}let d=await l.text();if(!l.ok){let c=l.statusText;try{let u=JSON.parse(d);typeof u.message=="string"&&(c=u.message)}catch{}throw new Ve(`${t} /${o} returned ${l.status}: ${c}`,l.status)}if(d!=="")try{return JSON.parse(d)}catch{throw new Ve(`${t} /${o} returned a body that is not JSON.`,l.status)}}async*paginate(t,r={},n=100){for(let o=1;o<=100;o++){let a=await this.request("GET",t,{query:{...r,per_page:n,page:o}});if(!Array.isArray(a)||(yield a,a.length<n))return}}};function Ir(e){return new Pt(e)}import{mkdir as rl,writeFile as Jo}from"node:fs/promises";import{basename as nl,join as ct,resolve as ol}from"node:path";var Je=["create","update","replace","delete","forget","read"];function We(){return{create:0,update:0,replace:0,delete:0,forget:0,read:0,"no-op":0}}function Pr(e,t){let r=We();for(let n of Object.keys(r))r[n]=e[n]+t[n];return r}function ae(e){return e.create+e.update+e.replace+e.delete+e.forget}function se(e){return e.delete+e.replace}function L(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}function pe(e,t){if(e===t)return!0;if(e===null||t===null||e===void 0||t===void 0||typeof e!=typeof t)return!1;if(Array.isArray(e)||Array.isArray(t))return!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length?!1:e.every((r,n)=>pe(r,t[n]));if(typeof e=="object"){let r=e,n=t,o=Object.keys(r),a=Object.keys(n);return o.length!==a.length?!1:o.every(s=>Object.hasOwn(n,s)&&pe(r[s],n[s]))}return!1}var oa=/^[A-Za-z_][A-Za-z0-9_]*$/;function V(e){let t="";for(let r of e)typeof r=="number"?t+=`[${r}]`:oa.test(r)?t+=t===""?r:`.${r}`:t+=`[${JSON.stringify(r)}]`;return t}function ut(e){return e.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80)||"workspace"}function Y(e){if(typeof e!="string"||e.length>2048)return;let t;try{t=new URL(e.trim())}catch{return}if(!(t.protocol!=="https:"&&t.protocol!=="http:")&&!(t.username||t.password))return t.href.replace(/[()<>[\]\s"'`]/g,r=>encodeURIComponent(r).replace(/[()']/g,n=>`%${n.charCodeAt(0).toString(16).toUpperCase()}`))}function ie(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function Mr(e){return e.replace(/\|/g,"\\|").replace(/\r?\n/g," ")}function D(e,t){return e.length<=t?e:`${e.slice(0,Math.max(0,t-1))}\u2026`}var sa=12,ia=500;function fe(e,t){return e===!0?!0:e===!1||e===null||e===void 0?!1:Array.isArray(e)?typeof t=="number"?e[t]??!1:!1:L(e)&&Object.hasOwn(e,String(t))?e[String(t)]:!1}var la=64;function J(e,t=0){return e===!0?!0:e===!1||e===null||e===void 0?!1:t>=la?!0:Array.isArray(e)?e.some(r=>J(r,t+1)):L(e)?Object.values(e).some(r=>J(r,t+1)):!1}function Ur(e){return L(e)||Array.isArray(e)}function da(e,t){let r=e===void 0,n=t===void 0;return r&&!n?"add":!r&&n?"remove":"update"}function ca(e,t){return t.some(r=>{if(r.length===0)return!1;let n=Math.min(r.length,e.length);for(let o=0;o<n;o++)if(String(r[o])!==String(e[o]))return!1;return!0})}function pt(e,t,r,n,o,a={}){let s=a.replacePaths??[],i=a.maxDepth??sa,l=a.maxAttrs??ia,d=[],c=!1,u=(p,k,C,R,_,v,j)=>{if(d.length>=l){c=!0;return}let N=J(v),U=J(j),q=!R&&J(_);d.push({path:V(p),segments:[...p],kind:R?k===void 0?"add":"update":da(k,C),before:N?void 0:k,after:U||R?void 0:C,beforeSensitive:N,afterSensitive:U,unknown:R,...q?{partlyUnknown:!0}:{},forcesReplacement:ca(p,s)})},f=(p,k,C,R,_,v,j)=>{if(c)return;let N=R===!0,U=_===!0,q=v===!0;if(N){u(p,k,C,!0,R,_,v);return}if(U||q){pe(k,C)||u(p,k,C,!1,R,_,v);return}if(!Ur(k)&&!Ur(C)||j>=i){pe(k,C)||u(p,k,C,!1,R,_,v);return}let I=Array.isArray(k),G=Array.isArray(C),oe=L(k),P=L(C),ve=(I||k==null)&&(G||C==null)&&(I||G),je=(oe||k==null)&&(P||C==null)&&(oe||P);if(ve){let y=I?k:[],S=G?C:[],O=Math.max(y.length,S.length);for(let $=0;$<O;$++){if(c)return;f([...p,$],$<y.length?y[$]:void 0,$<S.length?S[$]:void 0,fe(R,$),fe(_,$),fe(v,$),j+1)}return}if(je){let y=oe?k:{},S=P?C:{},O=new Set([...Object.keys(y),...Object.keys(S)]);if(L(R))for(let $ of Object.keys(R))O.add($);for(let $ of[...O].sort()){if(c)return;f([...p,$],Object.hasOwn(y,$)?y[$]:void 0,Object.hasOwn(S,$)?S[$]:void 0,fe(R,$),fe(_,$),fe(v,$),j+1)}return}pe(k,C)||u(p,k,C,!1,R,_,v)},g=L(e)?e:{},h=L(t)?t:{},m=new Set([...Object.keys(g),...Object.keys(h)]);if(L(r))for(let p of Object.keys(r))m.add(p);let w=0,x=[];for(let p of[...m].sort()){let k=d.length;f([p],Object.hasOwn(g,p)?g[p]:void 0,Object.hasOwn(h,p)?h[p]:void 0,fe(r,p),fe(n,p),fe(o,p),1),d.length===k&&!c&&(w++,x.length<50&&x.push(p))}return{attrs:d,unchangedCount:w,unchangedPaths:x,truncated:c}}var ua=/(secret|password|passwd|token|credential|private|auth|api[_-]?key|access[_-]?key|client[_-]?secret|session|signature|certificate)/i,pa=200;function fa(e,t){if(ua.test(e))return{name:e,redacted:!0,computed:!1};if(L(t)){let r=t;if(Object.hasOwn(r,"constant_value")){let n=r.constant_value,o=typeof n=="string"?n:JSON.stringify(n);return o!==void 0&&o.length>pa?{name:e,redacted:!1,computed:!0}:{name:e,redacted:!1,computed:!1,value:n??null}}if(Array.isArray(r.references)&&r.references.length>0)return{name:e,redacted:!1,computed:!0,references:r.references}}return{name:e,redacted:!1,computed:!0}}function Br(e,t,r){if(e){for(let n of e.resources??[])!n.address||!n.provider_config_key||r.set(`${t}${n.address}`,n.provider_config_key);for(let[n,o]of Object.entries(e.module_calls??{}))Br(o?.module,`${t}module.${n}.`,r)}}function ga(e){return e.replace(/\[[^\]]*\]$/,"")}function ha(e,t){return t?`${e}.${t}`:e}function Dr(e,t){let r=L(e)?e:{},n=r.provider_config??{},o=t,a=new Map;for(let[l,d]of Object.entries(n)){let c=d.name??l.split(":").pop()?.split(".")[0]??l,u={key:l,name:c,label:ha(c,d.alias),fullName:d.full_name??"",module:d.module_address??"",settings:Object.entries(d.expressions??{}).map(([f,g])=>fa(f,g)).sort((f,g)=>f.name.localeCompare(g.name)),resourceCount:0,changeCount:0,inferred:!1};d.alias&&(u.alias=d.alias),d.version_constraint&&(u.versionConstraint=d.version_constraint),a.set(l,u)}let s=new Map;Br(r.root_module,"",s);let i=l=>{for(let[d,c]of a)if(c.name===l&&!c.alias&&c.module==="")return d;for(let[d,c]of a)if(c.name===l)return d};for(let l of o){let d=l.address;if(!d)continue;let c=(l.provider_name??"").split("/").pop()??"",u=s.get(ga(d)),f=u&&a.has(u)?u:void 0;f??=i(c),f===void 0&&(f=c||"(unknown)",a.has(f)||a.set(f,{key:f,name:c||"(unknown)",label:c||"(unknown)",fullName:l.provider_name??"",module:"",settings:[],resourceCount:0,changeCount:0,inferred:!0}));let g=a.get(f);!g.fullName&&l.provider_name&&(g.fullName=l.provider_name),g.resourceCount+=1;let h=l.change?.actions??[];h.length===0||h.length===1&&h[0]==="no-op"||(g.changeCount+=1)}return[...a.values()].sort((l,d)=>d.changeCount-l.changeCount||l.module.localeCompare(d.module)||l.label.localeCompare(d.label))}import{createHash as ma}from"node:crypto";var gt=5,Ke=2,Mt=1e6,qr=50,ba=500,va=100,wa=64,ya=256;function Fr(e,t){let r=(e??"").trim();if(r==="")return gt;let n=/^\d{1,16}$/.test(r)?Number(r):NaN;if(n===0||n>=Ke&&n<=Mt)return n;throw new Error(`${t} must be 0 (off) or a whole number from ${Ke} to ${Mt}, got "${e??""}".`)}function Vr(e){return e===0?0:typeof e=="number"&&Number.isSafeInteger(e)&&e>=Ke&&e<=Mt?e:gt}function ft(e,t=0){if(t>=wa)return;if(e===null||typeof e!="object")return JSON.stringify(e);let r=[];if(Array.isArray(e)){for(let n of e){let o=ft(n??null,t+1);if(o===void 0)return;r.push(o)}return`[${r.join(",")}]`}for(let n of Object.keys(e).sort()){let o=e[n];if(o===void 0)continue;let a=ft(o,t+1);if(a===void 0)return;r.push(`${JSON.stringify(n)}:${a}`)}return`{${r.join(",")}}`}var zr="-";function Ut(e){let t=e.before===void 0?zr:ft(e.before),r=e.after===void 0?zr:ft(e.after);if(t===void 0||r===void 0)return;let n=`${JSON.stringify(e.path)}${e.kind}
${t}
${r}`;return n.length<=ya?`=${n}`:`#${ma("sha256").update(n,"utf8").digest("base64")}`}function Jr(e){return e.action==="update"||e.action==="replace"}function Wr(e){return!e.beforeSensitive&&!e.afterSensitive&&!e.unknown&&e.partlyUnknown!==!0&&!e.forcesReplacement}function Bt(e,t){return e<t?-1:e>t?1:0}function Hr(e,t){for(let r=0;r<e.length;r++){let n=e[r];if(Jr(n))for(let o of n.attrs)Wr(o)&&t(r,o)}}function Kr(e,t){if(!(t>=Ke))return[];let r=new Map;Hr(e,(a,s)=>{let i=r.get(s.path);i?i.last!==a&&(i.count+=1,i.last=a):r.set(s.path,{count:1,last:a})});let n=new Map;Hr(e,(a,s)=>{if((r.get(s.path)?.count??0)<t)return;let i=Ut(s);if(i===void 0)return;let l=n.get(i);l?l.members[l.members.length-1]!==a&&l.members.push(a):n.set(i,{attr:s,members:[a]})});let o=[];for(let a of n.values())a.members.length>=t&&o.push(a);return o.sort((a,s)=>s.members.length-a.members.length||Bt(a.attr.path,s.attr.path)||Bt(a.attr.kind,s.attr.kind)||a.members[0]-s.members[0]),o.slice(0,qr).map(a=>xa(a,e))}function xa(e,t){let r=new Set;for(let n of e.members)r.add(t[n].module);return{path:e.attr.path,kind:e.attr.kind,before:e.attr.before,after:e.attr.after,addresses:e.members.slice(0,ba).map(n=>t[n].address),modules:[...r].sort(Bt).slice(0,va),resourceCount:e.members.length,moduleCount:r.size}}function Gr(e,t){let r=new Map,n=new Set,o=t.slice(0,qr);o.forEach((d,c)=>{let u=Ut(d);u===void 0||r.has(u)||(r.set(u,c),n.add(d.path))});let a=o.map(()=>[]),s=[];for(let d=0;d<e.length;d++){let c=e[d],u;Jr(c)&&c.attrs.forEach((f,g)=>{if(!n.has(f.path)||!Wr(f))return;let h=Ut(f),m=h===void 0?void 0:r.get(h);if(m===void 0)return;u??=new Array(c.attrs.length).fill(-1),u[g]=m;let w=a[m];w[w.length-1]!==d&&w.push(d)}),s.push(u)}let i=new Map,l=[];return o.forEach((d,c)=>{let u=a[c];u.length<Ke||(i.set(c,l.length),l.push({change:d,members:u}))}),{patterns:l,rows:s.map(d=>{if(!d)return;let c=d.map(u=>i.get(u)??-1);return c.some(u=>u>=0)?c:void 0})}}var zt=64;function bt(e){if(e.length<=256)return e;let t=255,r=e.charCodeAt(t-1);return r>=55296&&r<=56319&&t--,`${e.slice(0,t)}\u2026`}function Pe(e){let t=[[e,0]];for(;t.length>0;){let[r,n]=t.pop();if(r===null||typeof r!="object")continue;if(n>=64)return!0;let o=Array.isArray(r)?r:Object.values(r);for(let a of o)a!==null&&typeof a=="object"&&t.push([a,n+1])}return!1}var Xr=1e4,ka=/^[\x20\x21\x23-\x5b\x5d-\x7e]*$/;function Qr(e){if(ka.test(e))return e.length+2;let t=2;for(let r=0;r<e.length;r++){let n=e.charCodeAt(r);if(n===34||n===92)t+=2;else if(n<32)t+=n===8||n===9||n===10||n===12||n===13?2:6;else if(n<128)t+=1;else if(n<2048)t+=2;else if(n>=55296&&n<=56319){let o=r+1<e.length?e.charCodeAt(r+1):0;o>=56320&&o<=57343?(t+=4,r++):t+=6}else n>=56320&&n<=57343?t+=6:t+=3}return t}function Me(e){let t=0,r=[e];for(;r.length>0;){let n=r.pop();if(n===null)t+=4;else if(typeof n=="string")t+=Qr(n);else if(typeof n=="number")t+=String(n).length;else if(typeof n=="boolean")t+=n?4:5;else if(Array.isArray(n)){t+=2+Math.max(0,n.length-1);for(let o=n.length-1;o>=0;o--)r.push(n[o])}else{let o=Object.keys(n);t+=2+Math.max(0,o.length-1)+o.length;for(let a of o)t+=Qr(a),r.push(n[a])}}return t}function ee(e){return e===null?"null":Array.isArray(e)?"array":typeof e=="object"?"object":typeof e=="boolean"?"bool":typeof e=="number"?"number":"string"}function Ht(e){if(Array.isArray(e))return e.length;if(e!==null&&typeof e=="object")return Object.keys(e).length}function $a(e){let t=String(e);return e<1e3&&e>-1e3?t:t.replace(/\B(?=(\d{3})+(?!\d))/g,",")}function Z(e,t){return`${$a(e)} ${t}${e===1?"":"s"}`}var Dt={object:"JSON object",array:"JSON array",string:"JSON string",number:"JSON number",bool:"JSON boolean",null:"JSON null"};function Ge(e,t){return e==="object"&&t!==void 0?`${Dt.object} \xB7 ${Z(t,"key")}`:e==="array"&&t!==void 0?`${Dt.array} \xB7 ${Z(t,"item")}`:Dt[e]}function Ye(e){return Ge(ee(e),Ht(e))}var Sa=/^[A-Za-z_][A-Za-z0-9_-]*$/,Aa=new Set(["string","number","bool","dynamic"]),ht=class extends Error{},Oe=class extends Error{};function Xe(e,t=512){let r=[],n=0,o=s=>{if(r.push(s),n+=s.length,n>t)throw new ht},a=(s,i)=>{if(i>zt)throw new Oe;if(typeof s=="string"){if(!Aa.has(s))throw new Oe;o(s);return}if(!Array.isArray(s)||typeof s[0]!="string")throw new Oe;let[l,d]=s;if((l==="list"||l==="set"||l==="map")&&s.length===2){o(`${l}(`),a(d,i+1),o(")");return}if(l==="tuple"&&s.length===2&&Array.isArray(d)){o("tuple(["),d.forEach((c,u)=>{u>0&&o(", "),a(c,i+1)}),o("])");return}if(l==="object"&&(s.length===2||s.length===3)&&d!==null&&typeof d=="object"&&!Array.isArray(d)){let c=Object.keys(d);if(c.length===0){o("object({})");return}o("object({ "),c.forEach((u,f)=>{f>0&&o(", "),o(`${Sa.test(u)?u:JSON.stringify(u)} = `),a(d[u],i+1)}),o(" })");return}throw new Oe};try{a(e,1)}catch(s){if(s instanceof ht)return D(r.join(""),t);if(s instanceof Oe)return;throw s}return r.join("")}function Zr(e){let t="",r=0;for(;r<e.length;){let n=e.startsWith("object(",r)?"object":e.startsWith("tuple(",r)?"tuple":"";if(n===""){t+=e[r],r++;continue}t+=n;let o=0,a=r+n.length;for(;a<e.length;a++){let s=e[a];if(s==='"')for(a++;a<e.length&&e[a]!=='"';a++)e[a]==="\\"&&a++;else if(s==="("||s==="{"||s==="[")o++;else if((s===")"||s==="}"||s==="]")&&(o--,o===0))break}if(a>=e.length)return`${t}\u2026`;r=a+1}return t}function en(e){let t=0,r=(o,a)=>{if(o===!0)return!0;if(a>zt||o===null||typeof o!="object")return!1;let s=Array.isArray(o)?o:Object.values(o);for(let i of s)if(++t>Xr*2||r(i,a+1))return!0;return!1},n=(o,a)=>{if(o===!0)return!0;if(o===null||typeof o!="object")return;if(a>=zt||t>=Xr)return r(o,a)?!0:void 0;if(t++,Array.isArray(o)){let l=[],d=-1;for(let c=0;c<o.length;c++){let u=n(o[c],a+1);l.push(u??!1),u!==void 0&&(d=c)}return d===-1?void 0:l.slice(0,d+1)}let s=Object.create(null),i=!1;for(let l of Object.keys(o)){let d=n(o[l],a+1);d!==void 0&&(s[l]=d,i=!0)}return i?{...s}:void 0};return n(e,0)}var Qe=class extends Error{};function qt(e){let t=e??[];if(t.length===0||t.length===1&&t[0]==="no-op")return{action:"no-op",createBeforeDestroy:!1};if(t.length===1){let o=t[0];if(o==="create"||o==="read"||o==="update"||o==="delete"||o==="forget")return{action:o,createBeforeDestroy:!1}}let r=t.includes("create"),n=t.includes("delete");return r&&n?{action:"replace",createBeforeDestroy:t[0]==="create"}:n?{action:"delete",createBeforeDestroy:!1}:r?{action:"create",createBeforeDestroy:!1}:t.includes("forget")?{action:"forget",createBeforeDestroy:!1}:{action:"update",createBeforeDestroy:!1}}function Ra(e){if(!e)return"";let t=e.split("/");return t[t.length-1]??""}function tn(e,t){let r=e.change??{},{action:n,createBeforeDestroy:o}=qt(r.actions),{attrs:a,unchangedCount:s,unchangedPaths:i,truncated:l}=pt(r.before,r.after,r.after_unknown,r.before_sensitive,r.after_sensitive,{replacePaths:r.replace_paths??[],maxAttrs:t}),d=e.module_address??"",c={address:e.address??"(unknown)",module:d,type:e.type??"",name:e.name??"",mode:e.mode==="data"?"data":"managed",provider:Ra(e.provider_name),action:n,createBeforeDestroy:o,attrs:a,unchangedCount:s,unchangedPaths:i,attrsTruncated:l,forcesReplacementPaths:a.filter(u=>u.forcesReplacement).map(u=>u.path)};return e.index!==void 0&&(c.index=e.index),e.action_reason&&(c.actionReason=e.action_reason),e.previous_address&&e.previous_address!==e.address&&(c.previousAddress=e.previous_address),r.importing?.id&&(c.importId=r.importing.id),e.deposed&&(c.deposed=e.deposed),c}function rn(e,t){if(!L(e)||!Object.hasOwn(e,t))return;let r=e[t];return L(r)?r:void 0}function Oa(e,t,r){let{action:n}=qt(t.actions),o=J(t.before_sensitive)||J(t.after_sensitive)||r.planned?.sensitive===!0||r.prior?.sensitive===!0,a=t.after_unknown===!0,s={name:bt(e),action:n,before:o?void 0:t.before,after:o||a?void 0:t.after,sensitive:o,unknown:a};if(o)return s;let i=Xe(r.planned?.type,512),l=Xe(r.prior?.type,512);if(i&&(s.type=i),l&&(s.priorType=l),(Pe(s.before)||Pe(s.after))&&(s.tooDeep=!0),!a){let d=en(t.after_unknown);d!==void 0&&(s.afterUnknown=d)}return s}function Ea(e,t,r){if(J(t.before_sensitive)||J(t.after_sensitive)||r.planned?.sensitive===!0||r.prior?.sensitive===!0)return{name:bt(e),sensitive:!0};let o={name:bt(e),sensitive:!1},a=Xe(r.planned?.type,512)??Xe(r.prior?.type,512);if(a&&(o.type=a),t.after_unknown===!0||J(t.after_unknown))return o;let s=t.after!==void 0?t.after:t.before;if(s===void 0)return o;o.kind=ee(s);let i=Ht(s);return i!==void 0&&(o.count=i),o.size=Me(s),o}var nn={delete:0,replace:1,forget:2,update:3,create:4,read:5,"no-op":6};function on(e,t){let r=nn[e.action]-nn[t.action];return r!==0?r:e.address.localeCompare(t.address)}function an(e,t){if(!L(e))throw new Qe("Plan JSON root is not an object.");let r=e;if(!Array.isArray(r.resource_changes))throw r.values!==void 0?new Qe("This file looks like terraform state, not a plan. Run `terraform show -json <planfile>` against a saved plan (`terraform plan -out=tfplan`), not `terraform show -json` with no argument."):new Qe("Plan JSON has no `resource_changes` array. Expected the output of `terraform show -json <planfile>`.");let n=t.maxAttrsPerResource??500,o=t.maxResources??2e3,a=t.includeDataSources??!1,s=Vr(t.repeatThreshold??gt),i=We(),l=[],d=[];for(let x of r.resource_changes){let p=tn(x,n);i[p.action]+=1,p.action!=="no-op"&&(p.mode==="data"||p.action==="read"?d.push(p):l.push(p))}l.sort(on),d.sort(on);let c=l.slice(0,o),u=d.slice(0,o),f=[];if((t.includeDrift??!0)&&Array.isArray(r.resource_drift))for(let x of r.resource_drift){let p=tn(x,n);p.action!=="no-op"&&f.push(p)}let g=[],h=[];if(L(r.output_changes)){let x=L(r.planned_values)?r.planned_values.outputs:void 0,p=L(r.prior_state)&&L(r.prior_state.values)?r.prior_state.values.outputs:void 0;for(let[k,C]of Object.entries(r.output_changes)){let R=L(C)?C:{},_={planned:rn(x,k),prior:rn(p,k)};if(qt(R.actions).action==="no-op"){h.push(Ea(k,R,_));continue}g.push(Oa(k,R,_))}g.sort((k,C)=>k.name.localeCompare(C.name)),h.sort((k,C)=>k.name.localeCompare(C.name))}let m=(t.now??(()=>new Date))(),w={schema:2,label:t.label,slug:t.slug??ut(t.label),terraformVersion:r.terraform_version??"unknown",formatVersion:r.format_version??"unknown",generatedAt:m.toISOString(),errored:r.errored===!0,counts:i,resources:c,dataReads:u,repeated:Kr(c,s),repeatThreshold:s,drift:f,outputs:g,providers:Dr(r.configuration,r.resource_changes),meta:t.meta??{}};return h.length>0&&(w.unchangedOutputs={total:h.length,outputs:h.slice(0,2e3)}),a&&(w.dataReadsInMarkdown=!0),t.directory&&(w.directory=t.directory),t.workspace&&(w.workspace=t.workspace),r.timestamp&&(w.planTimestamp=r.timestamp),l.length>c.length&&(w.resourcesTruncated={shown:c.length,total:l.length}),w}var sn=["none","error","destroy","changes"];function ln(e){let t=(e??"").trim().toLowerCase();if(t==="")return"error";if(sn.includes(t))return t;throw new Error(`Invalid fail-on value "${e}". Expected one of: ${sn.join(", ")}.`)}function dn(e,t,r){if(r==="none")return{conclusion:"success",reason:"fail-on is set to none, so this check never fails."};if(t)return{conclusion:"failure",reason:"Terraform reported an error while planning."};let n=se(e),o=ae(e);return r==="destroy"&&n>0?{conclusion:"failure",reason:`${n} resource(s) would be destroyed or replaced and fail-on is set to destroy.`}:r==="changes"&&o>0?{conclusion:"failure",reason:`${o} resource(s) would change and fail-on is set to changes.`}:{conclusion:"success",reason:"No condition matched the configured fail-on policy."}}import{createHash as ei}from"node:crypto";import{createHash as cn}from"node:crypto";var Vt="tf-diff-viz:review:",_a=/^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/,ja=/^[0-9a-f]{7,64}$/i,La=/^[A-Za-z0-9._-]{1,100}$/,un=16;function Ft(e){return cn("sha256").update(e,"utf8").digest("hex").slice(0,un)}function Jt(e){return Ft(JSON.stringify(e))}function pn(e){let t=cn("sha256");for(let r of e)t.update(JSON.stringify(r)??"null","utf8");return t.digest("hex").slice(0,un)}function fn(e,t,r){let n=typeof e.repo=="string"&&_a.test(e.repo)&&typeof e.sha=="string"&&ja.test(e.sha),o=n?e.repo:"~",a=n?e.sha.toLowerCase():`~${Ft(r())}`,s=La.test(t)?t:`~${Ft(t)}`;return`${Vt}${o}:${a}:${s}`}var Ze=["terraform","github","aws"],wt="terraform",mn={terraform:"Terraform",github:"GitHub",aws:"AWS"};function bn(e){let t=(e??"").trim().toLowerCase();if(t==="")return wt;if(Ze.includes(t))return t;throw new Error(`Invalid theme "${e}". Expected one of: ${Ze.join(", ")}.`)}var vn='ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',wn='-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif',yn={"font-ui":wn,"font-mono":vn,bg:"#ffffff","bg-sunken":"#fafafa",surface:"#ffffff","surface-alt":"#f1f2f3",border:"#dedfe3","border-strong":"#b1b2b7",text:"#0c0c0e","text-muted":"#3b3d45","text-faint":"#656a76",accent:"#1060ff","accent-contrast":"#ffffff",focus:"#1060ff",link:"#1060ff",create:"#00781e",update:"#9e4b00",delete:"#c00005",replace:"#911ced",read:"#0c56e9",forget:"#656a76","create-bg":"#f2fbf6",ok:"#00781e","ok-bg":"#f2fbf6","update-bg":"#fff9e8","delete-bg":"#fff5f5","replace-bg":"#f9f2ff","read-bg":"#f2f8ff","forget-bg":"#f1f2f3","topbar-bg":"#0c0c0e","topbar-text":"#efeff1","topbar-muted":"#b2b6bd","topbar-border":"#3b3d45","topbar-link":"#8ac5ff",mark:"#a067da",shadow:"0 1px 1px rgba(101, 106, 118, 0.05), 0 2px 2px rgba(101, 106, 118, 0.05)",radius:"6px","radius-sm":"5px","radius-btn":"5px"},Na={...yn,bg:"#15181e","bg-sunken":"#0d0e12",surface:"#15181e","surface-alt":"#1e2128",border:"#373a42","border-strong":"#656a76",text:"#efeff1","text-muted":"#c2c5cb","text-faint":"#8c909c",accent:"#2b89ff",focus:"#2b89ff",link:"#6aa9ff",create:"#4cc45a",update:"#f0a030",delete:"#ff6b70",replace:"#c18bff",read:"#6aa9ff",forget:"#8c909c","create-bg":"rgba(76, 196, 90, 0.12)",ok:"#4cc45a","ok-bg":"rgba(76, 196, 90, 0.06)","update-bg":"rgba(240, 160, 48, 0.12)","delete-bg":"rgba(255, 107, 112, 0.12)","replace-bg":"rgba(193, 139, 255, 0.12)","read-bg":"rgba(106, 169, 255, 0.12)","forget-bg":"rgba(140, 144, 156, 0.16)","topbar-bg":"#000000","topbar-border":"#373a42","topbar-link":"#6aa9ff",shadow:"0 1px 2px rgba(0, 0, 0, 0.5)"},xn={"font-ui":wn,"font-mono":vn,bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f6f8fa",border:"#d1d9e0","border-strong":"#818b98",text:"#1f2328","text-muted":"#59636e","text-faint":"#6e7781",accent:"#0969da","accent-contrast":"#ffffff",focus:"#0969da",link:"#0969da",create:"#1a7f37",update:"#9a6700",delete:"#d1242f",replace:"#8250df",read:"#0969da",forget:"#59636e","create-bg":"#dafbe1",ok:"#1a7f37","ok-bg":"#dafbe1","update-bg":"#fff8c5","delete-bg":"#ffebe9","replace-bg":"#fbefff","read-bg":"#ddf4ff","forget-bg":"#f6f8fa","topbar-bg":"#f6f8fa","topbar-text":"#1f2328","topbar-muted":"#59636e","topbar-border":"#d1d9e0","topbar-link":"#0969da",mark:"#1f2328",shadow:"0 1px 0 rgba(31, 35, 40, 0.04)",radius:"6px","radius-sm":"6px","radius-btn":"6px"},Ia={...xn,bg:"#0d1117","bg-sunken":"#0d1117",surface:"#0d1117","surface-alt":"#151b23",border:"#3d444d","border-strong":"#656c76",text:"#f0f6fc","text-muted":"#9198a1","text-faint":"#7d8590",accent:"#4493f8",focus:"#1f6feb",link:"#4493f8",create:"#3fb950",update:"#d29922",delete:"#f85149",replace:"#ab7df8",read:"#4493f8",forget:"#9198a1","create-bg":"rgba(46, 160, 67, 0.15)",ok:"#3fb950","ok-bg":"rgba(46, 160, 67, 0.15)","update-bg":"rgba(187, 128, 9, 0.15)","delete-bg":"rgba(248, 81, 73, 0.15)","replace-bg":"rgba(171, 125, 248, 0.15)","read-bg":"rgba(56, 139, 253, 0.15)","forget-bg":"rgba(101, 108, 118, 0.2)","topbar-bg":"#010409","topbar-text":"#f0f6fc","topbar-muted":"#9198a1","topbar-border":"#3d444d","topbar-link":"#4493f8",mark:"#f0f6fc",shadow:"0 0 0 transparent"},kn={"font-ui":'"Amazon Ember", "Open Sans", "Helvetica Neue", Roboto, Arial, sans-serif',"font-mono":'Monaco, Menlo, Consolas, "Courier Prime", Courier, "Courier New", monospace',bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f9f9fa",border:"#c6c6cd","border-strong":"#8c8c94",text:"#0f141a","text-muted":"#424650","text-faint":"#656871",accent:"#006ce0","accent-contrast":"#ffffff",focus:"#006ce0",link:"#006ce0",create:"#00802f",update:"#855900",delete:"#db0000",replace:"#7300e5",read:"#006ce0",forget:"#656871","create-bg":"#effff1",ok:"#00802f","ok-bg":"#effff1","update-bg":"#fffef0","delete-bg":"#fff5f5","replace-bg":"#f7f0ff","read-bg":"#f0fbff","forget-bg":"#f3f3f7","topbar-bg":"#161d26","topbar-text":"#dedee3","topbar-muted":"#a4a4ad","topbar-border":"#424650","topbar-link":"#75cfff",mark:"#ff9900",shadow:"0 0 0 transparent",radius:"16px","radius-sm":"8px","radius-btn":"20px"},Pa={...kn,bg:"#161d26","bg-sunken":"#161d26",surface:"#161d26","surface-alt":"#1b232d",border:"#424650","border-strong":"#656871",text:"#dedee3","text-muted":"#c6c6cd","text-faint":"#8c8c94",accent:"#42b4ff","accent-contrast":"#0f141a",focus:"#42b4ff",link:"#42b4ff",create:"#2bb534",update:"#fbd332",delete:"#ff7a7a",replace:"#bf80ff",read:"#42b4ff",forget:"#a4a4ad","create-bg":"rgba(43, 181, 52, 0.12)",ok:"#2bb534","ok-bg":"rgba(43, 181, 52, 0.06)","update-bg":"rgba(251, 211, 50, 0.1)","delete-bg":"rgba(255, 122, 122, 0.12)","replace-bg":"rgba(191, 128, 255, 0.12)","read-bg":"rgba(66, 180, 255, 0.12)","forget-bg":"rgba(164, 164, 173, 0.12)","topbar-bg":"#0f141a"},gn={terraform:{light:yn,dark:Na},github:{light:xn,dark:Ia},aws:{light:kn,dark:Pa}},Ma=String.raw`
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
`,Ua=String.raw`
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
[data-skin="github"] .banner { border-left-width: 1px; border-color: rgba(212, 167, 44, 0.4); }
[data-skin="github"] .banner.danger { border-color: rgba(255, 129, 130, 0.4); }
[data-skin="github"] .sidebar { background: var(--surface); }
[data-skin="github"] .sidebar h2 { font-size: 12px; text-transform: none; letter-spacing: 0; color: var(--text-muted); }
[data-skin="github"] .ws-link { position: relative; }
[data-skin="github"] .ws-link:hover { background: rgba(129, 139, 152, 0.1); }
[data-skin="github"] .ws-link.active { background: rgba(129, 139, 152, 0.1); border-color: transparent; box-shadow: none; }
[data-skin="github"] .ws-link.active::before { content: ""; position: absolute; left: -1px; top: 8px; bottom: 8px; width: 4px; border-radius: 6px; background: var(--accent); }
[data-skin="github"] .module > h3 { font-family: var(--font-ui); font-size: 14px; color: var(--text); border-bottom: 1px solid var(--border); }
[data-skin="github"] .grp > summary, [data-skin="github"] .grp > summary:hover,
[data-skin="github"] .rep-card > summary, [data-skin="github"] .rep-card > summary:hover { background: var(--surface-alt); }
[data-skin="github"] .badge { border: none; background: rgba(129, 139, 152, 0.12); color: var(--text); font-weight: 500; border-radius: 2em; }
[data-skin="github"] .seg { border-radius: 6px; background: var(--surface-alt); }
[data-skin="github"] .seg button { color: var(--text); font-weight: 500; }
[data-skin="github"] .chip { border-radius: 6px; background: var(--surface); }
`,Ba=String.raw`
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
`;function $n(){return[Ma,Ua,Ba].map(e=>e.trim()).join(`

`)}function hn(e,t){let r=Object.entries(t).map(([n,o])=>`  --${n}: ${o};`).join(`
`);return`${e} {
${r}
}`}function Sn(){let e=[];for(let t of Ze){let r=t===wt?`:root, [data-skin="${t}"]`:`[data-skin="${t}"]`;e.push(hn(r,gn[t].light)),e.push(hn(`[data-skin="${t}"][data-theme="dark"]`,gn[t].dark))}return e.join(`

`)}var ge="(known after apply)",he="(sensitive value)",le={create:"+",update:"~",delete:"-",replace:"\xB1",read:"<=",forget:"\u2298","no-op":" "},Ue={create:"to add",update:"to change",delete:"to destroy",replace:"to replace",read:"to read",forget:"to forget","no-op":"unchanged"},et={create:"create",update:"update",delete:"destroy",replace:"replace",read:"read",forget:"forget","no-op":"no change"},An={replace_because_tainted:"the resource instance is tainted",replace_because_cannot_update:"the provider cannot update this resource in place",replace_by_request:"replacement was requested",replace_by_triggers:"replacement was triggered by replace_triggered_by",delete_because_no_resource_config:"no configuration exists for this resource instance",delete_because_no_module:"no module instance is declared for it any more",delete_because_wrong_repetition:"wrong repetition (count or for_each) for this instance",delete_because_count_index:"because of its count index",delete_because_each_key:"because of its for_each key",delete_because_no_move_target:"there is no move target for it",read_because_config_unknown:"its configuration is unknown",read_because_dependency_pending:"a dependency is pending",read_because_check_nested:"it is nested in a check block"};function Wt(e){return e&&Object.hasOwn(An,e)?An[e]:void 0}function yt(e){if(e)return Wt(e)??e.replace(/_/g," ")}var Cn=2e4;function Da(e){if(e.length>Cn)return;let t=e.trim();if(t.startsWith("{")||t.startsWith("["))try{let r=JSON.parse(t);if(typeof r=="object"&&r!==null)return JSON.stringify(r,null,2)}catch{}if(e.includes(`
`))return e}function za(e){return e.length<=Cn&&e.includes(`
`)?e:void 0}function H(e,t={}){let r=t.maxLength??400;if(e===void 0||e===null)return"null";let n;return typeof e=="string"?n=(t.expand?t.exact?za(e):Da(e):void 0)??JSON.stringify(e):n=t.pretty?JSON.stringify(e,null,2):JSON.stringify(e),D(n,r)}function Ha(e,t){return e.beforeSensitive?he:H(e.before,t)}function qa(e,t){return e.unknown?ge:e.afterSensitive?he:H(e.after,t)}function Kt(e,t){let r=Ha(e,t),n=qa(e,t);return e.kind==="add"?n:e.kind==="remove"?r:`${r} -> ${n}`}function te(e){return e.kind==="add"?"+":e.kind==="remove"?"-":"~"}var Be=class extends Error{},Gt=new Set([" ","	",`
`,"\r"]);function Tn(e,t){return e<t?-1:e>t?1:0}function Fa(e){let t=0,r=()=>{for(;t<e.length&&Gt.has(e[t]);)t++},n=a=>{let s=a+1;for(;s<e.length;){let i=e[s];if(i==="\\")s+=2;else{if(i==='"')return s+1;s++}}return s},o=a=>{if(a>64)throw new Be;r();let s=e[t];if(s==="{"){t++;let l=[];if(r(),e[t]==="}")return t++,{t:"object",entries:l};for(;;){r();let d=n(t),c=e.slice(t,d);t=d,r(),t++;let u=o(a+1),f=c.includes("\\")?JSON.parse(c):c.slice(1,-1);if(l.push({key:f,raw:c,value:u}),r(),e[t]===","){t++;continue}return t++,{t:"object",entries:l}}}if(s==="["){t++;let l=[];if(r(),e[t]==="]")return t++,{t:"array",items:l};for(;;){if(l.push(o(a+1)),r(),e[t]===","){t++;continue}return t++,{t:"array",items:l}}}if(s==='"'){let l=n(t),d=e.slice(t,l);return t=l,{t:"scalar",raw:d}}let i=t;for(;t<e.length&&!Gt.has(e[t])&&e[t]!==","&&e[t]!=="]"&&e[t]!=="}";)t++;return{t:"scalar",raw:e.slice(i,t)}};return o(1)}function Yt(e,t,r,n,o){if(e.t==="scalar"){o.push(`${t}${r}${e.raw}${n}`);return}let a=`${t}  `;if(e.t==="array"){if(e.items.length===0){o.push(`${t}${r}[]${n}`);return}o.push(`${t}${r}[`),e.items.forEach((i,l)=>Yt(i,a,"",l<e.items.length-1?",":"",o)),o.push(`${t}]${n}`);return}if(e.entries.length===0){o.push(`${t}${r}{}${n}`);return}let s=[...e.entries].sort((i,l)=>Tn(i.key,l.key));o.push(`${t}${r}{`),s.forEach((i,l)=>Yt(i.value,a,`${i.raw}: `,l<s.length-1?",":"",o)),o.push(`${t}}${n}`)}function Xt(e){return Number.isFinite(e)?Object.is(e,-0)?"-0":String(e):"null"}var xt=class extends Error{};function Rn(e,t){let r=[],n=0,o=i=>{if(r.push(i),n+=i.length,r.length>t.lines||n>t.chars)throw new xt},a=i=>typeof i=="number"?Xt(i):i==null?"null":JSON.stringify(i),s=(i,l,d,c,u)=>{if(i===null||typeof i!="object"){o(`${l}${d}${a(i)}${c}`);return}if(u>64)throw new Be;let f=`${l}  `;if(Array.isArray(i)){if(i.length===0){o(`${l}${d}[]${c}`);return}o(`${l}${d}[`);for(let m=0;m<i.length;m++)s(i[m],f,"",m<i.length-1?",":"",u+1);o(`${l}]${c}`);return}let g=Object.keys(i).sort(Tn);if(g.length===0){o(`${l}${d}{}${c}`);return}o(`${l}${d}{`);let h=i;for(let m=0;m<g.length;m++){let w=g[m];s(h[w],f,`${JSON.stringify(w)}: `,m<g.length-1?",":"",u+1)}o(`${l}}${c}`)};try{s(e,"","","",1)}catch(i){if(i instanceof Be||i instanceof xt||i instanceof RangeError)return;throw i}return r}function Qt(e){let t=0;for(;t<e.length&&Gt.has(e[t]);)t++;if(e[t]!=="{"&&e[t]!=="[")return;let r;try{r=JSON.parse(e)}catch{return}if(typeof r!="object"||r===null)return;let n;try{n=Fa(e)}catch(a){if(a instanceof Be||a instanceof RangeError)return;throw a}let o=[];return Yt(n,"","","",o),o}function On(e){let t=e.split(`
`),r=t.length>1&&t[t.length-1]==="";return r&&t.pop(),{lines:t,finalNewline:r}}var Va=1e3,Ja=1e7,tt=0,En=1,Wa=2;function Ka(e,t,r,n){let o=e.length,a=t.length,s=Math.min(o+a,r),i=s+1,l=new Int32Array(2*s+3),d=[],c=0;for(let u=0;u<=s;u++){for(let f=-u;f<=u;f+=2){let h=f===-u||f!==u&&l[i+f-1]<l[i+f+1]?l[i+f+1]:l[i+f-1]+1,m=h-f,w=h;for(;h<o&&m<a&&e[h]===t[m];)h++,m++;if(c+=h-w+1,l[i+f]=h,h>=o&&m>=a)return d.push(l.slice(i-u,i+u+1)),Ga(d,o,a)}if(d.push(l.slice(i-u,i+u+1)),c>n)return}}function Ga(e,t,r){let n=new Uint8Array(t+r),o=n.length,a=t,s=r;for(let i=e.length-1;i>0;i--){let l=e[i-1],d=w=>l[w+i-1],c=a-s,u=c===-i||c!==i&&d(c-1)<d(c+1),f=u?c+1:c-1,g=d(f),h=g-f,m=u?g:g+1;for(;a>m;)n[--o]=tt,a--,s--;n[--o]=u?Wa:En,a=g,s=h}for(;a>0;)n[--o]=tt,a--,s--;return n.subarray(o)}function me(e,t,r,n,o){if(o<=0)return;let a=e[e.length-1];if(a&&a.op===t&&a.a+(t==="insert"?0:a.n)===r&&a.b+(t==="delete"?0:a.n)===n){a.n+=o;return}e.push({op:t,a:r,b:n,n:o})}function Ya(e,t,r,n){let o=t,a=r,s=0;for(;s<e.length;){if(e[s]===tt){let d=0;for(;s<e.length&&e[s]===tt;)d++,s++;me(n,"equal",o,a,d),o+=d,a+=d;continue}let i=0,l=0;for(;s<e.length&&e[s]!==tt;)e[s]===En?i++:l++,s++;me(n,"delete",o,a,i),me(n,"insert",o+i,a,l),o+=i,a+=l}}function _n(e,t,r={}){let n=Math.max(0,Math.floor(r.maxEdits??Va)),o=Math.max(0,r.maxCost??Ja),a=e.length,s=t.length,i=0;for(;i<a&&i<s&&e[i]===t[i];)i++;let l=0;for(;l<a-i&&l<s-i&&e[a-1-l]===t[s-1-l];)l++;let d=[];me(d,"equal",0,0,i);let c=a-i-l,u=s-i-l,f=!0;if(c===0||u===0)me(d,"delete",i,i,c),me(d,"insert",i+c,i,u);else{let g=new Map,h=p=>{let k=g.get(p);return k===void 0&&(k=g.size,g.set(p,k)),k},m=new Int32Array(c),w=new Int32Array(u);for(let p=0;p<c;p++)m[p]=h(e[i+p]);for(let p=0;p<u;p++)w[p]=h(t[i+p]);let x=Ka(m,w,n,o);x?Ya(x,i,i,d):(f=!1,me(d,"delete",i,i,c),me(d,"insert",i+c,i,u))}return me(d,"equal",a-l,s-l,l),{ops:d,aligned:f}}function Zt(e,t=3,r=2){let n=[],o=e.map(i=>i.op!=="equal"),a=o.indexOf(!0),s=o.lastIndexOf(!0);for(let i=0;i<e.length;i++){let l=e[i];if(l.op!=="equal"){let f=n[n.length-1];f&&f.kind==="change"&&f.a+f.del===l.a&&f.b+f.ins===l.b?l.op==="delete"?f.del+=l.n:f.ins+=l.n:n.push({kind:"change",a:l.a,b:l.b,del:l.op==="delete"?l.n:0,ins:l.op==="insert"?l.n:0});continue}let d=a!==-1&&i>a?t:0,c=s!==-1&&i<s?t:0,u=l.n-d-c;if(u<Math.max(1,r)){n.push({kind:"context",a:l.a,b:l.b,n:l.n});continue}d>0&&n.push({kind:"context",a:l.a,b:l.b,n:d}),n.push({kind:"fold",a:l.a+d,b:l.b+d,n:u}),c>0&&n.push({kind:"context",a:l.a+d+u,b:l.b+d+u,n:c})}return n}var rt=110,De=ie,F=e=>`<span class="sr">${De(e)}</span>`;function re(e,t,r){return`<span class="val ${r?"val-special":t}">${De(e)}</span>`}function xe(e){return e.kind==="add"?"dl-add":e.kind==="remove"?"dl-remove":"dl-update"}function er(e,t,r,n,o,a=""){let s=e.beforeSensitive,i=e.unknown||e.afterSensitive,l=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",d=`<span class="dl-g">${De(te(e))}</span>`,c=`<span class="dl-p">${o??De(e.path)}</span>`,u;return e.kind==="add"?u=re(r,"val-after",i):e.kind==="remove"?u=re(t,"val-before",s):u=re(t,"val-before",s)+'<span class="arrow">\u2192</span>'+re(r,"val-after",i),`<div class="dl ${xe(e)}${n}">${d}<div class="dl-body">${c}<span class="dl-eq">=</span>${u}${l}</div>${a}</div>`}function be(e,t=!1,r,n,o={}){let a=t?" dl-rep":"",s=e.beforeSensitive,i=e.unknown||e.afterSensitive,l=w=>({before:e.beforeSensitive?he:H(e.before,{pretty:!0,expand:w,exact:o.exact,maxLength:r}),after:e.unknown?ge:e.afterSensitive?he:H(e.after,{pretty:!0,expand:w,exact:o.exact,maxLength:r})}),d=l(!1);if(d.before.length+d.after.length<=rt&&!d.before.includes(`
`)&&!d.after.includes(`
`))return er(e,d.before,d.after,a,n,o.note);let u=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",f=`<span class="dl-g">${De(te(e))}</span>`,g=`<span class="dl-p">${n??De(e.path)}</span>`,h=l(!0),m=[];return e.kind!=="add"&&m.push(re(`- ${h.before}`,"val-before",s)),e.kind!=="remove"&&m.push(re(`+ ${h.after}`,"val-after",i)),`<div class="dl ${xe(e)}${a}">${f}<div class="dl-body">${g}${u}</div><pre>${m.join(`
`)}</pre>${o.note??""}</div>`}var X=ie,at=2e6,Xa=1e3,Qa=1e5,In=2e3,Pn=2e5,Mn=1e5,Un=1e7,ot=1e4,Za=1e5,ze=20,es=3,Bn=2;function Dn(){return{rows:In,chars:Pn}}function zn(){return{rows:Mn,chars:Un}}var ts=/\u0000|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;function rs(e){return!ts.test(e)}function ns(e){let t=e.includes(`\r
`),r=/(?:^|[^\r])\n/.test(e);return t?r?"mixed":"CRLF":r?"LF":"none"}function kt(e){let{lines:t,finalNewline:r}=On(e);return{text:e,lines:t,finalNewline:r,eol:ns(e)}}function nr(e){return!(e.beforeSensitive||e.afterSensitive||e.unknown||e.partlyUnknown===!0)}function $t(e){if(!nr(e)||[e.before,e.after].some(c=>c!=null&&typeof c!="string"))return;let r=typeof e.before=="string"&&e.kind!=="add"?e.before:void 0,n=typeof e.after=="string"&&e.kind!=="remove"?e.after:void 0,o=[r,n].filter(c=>c!==void 0);if(o.length===0||o.some(c=>c.length>at))return;let a=o.some(c=>c.includes(`
`));if(!a&&H(e.before,{pretty:!0}).length+H(e.after,{pretty:!0}).length<=rt)return;let s=c=>c===""?void 0:c,i={before:s(r),after:s(n)},l={before:i.before===void 0?void 0:Qt(i.before),after:i.after===void 0?void 0:Qt(i.after)};if((i.before!==void 0||i.after!==void 0)&&(i.before===void 0||l.before!==void 0)&&(i.after===void 0||l.after!==void 0)){let c=(g,h)=>g===void 0||h===void 0?void 0:{text:g,lines:h,finalNewline:!1,eol:"none"},u={before:c(i.before,l.before),after:c(i.after,l.after)};return u.before!==void 0&&u.after!==void 0&&u.before.lines.length===u.after.lines.length&&u.before.lines.every((g,h)=>g===u.after.lines[h])?{format:"text",sameJson:!0,...tr({before:kt(r),after:kt(n)})}:{format:"json",sameJson:!1,...tr(u)}}if(a)return{format:"text",sameJson:!1,...tr({before:r===void 0?void 0:kt(r),after:n===void 0?void 0:kt(n)})}}function tr(e){return{...e.before?{before:e.before}:{},...e.after?{after:e.after}:{}}}function T(e){let t=String(e);return e<1e3&&e>-1e3?t:t.replace(/\B(?=(\d{3})+(?!\d))/g,",")}function _e(e){return e<1e3?`${e} B`:e<1e6?`${(e/1e3).toFixed(1)} kB`:`${(e/1e6).toFixed(1)} MB`}function nt(e){return _e(e.bytes??Buffer.byteLength(e.text,"utf8"))}function Ee(e,t){return`${T(e)} ${t}${e===1?"":"s"}`}function rr(e){return X(e).replace(/\r/g,"&#13;").replace(/\u0000/g,"\uFFFD")}function os(e){return`
${rr(e)}`}function jn(e){return e.length<=ot?rr(e):`<span>${rr(e.slice(0,ot))}<span class="lcut">\u2026 ${Ee(e.length-ot,"more character")}</span></span>`}var ne=e=>Math.min(e.length,ot);function Ln(e,t,r){return e===t?`(${T(e+1)}\u2013${T(e+r)})`:`(${T(e+1)}\u2013${T(e+r)} before, ${T(t+1)}\u2013${T(t+r)} after)`}function as(e){return e-ze<Bn?[{kind:"context",a:0,b:0,n:e}]:[{kind:"context",a:0,b:0,n:ze},{kind:"fold",a:ze,b:ze,n:e-ze}]}function ss(e,t){let r=0,n=0;for(;r<e.length&&r<t.rows;){let o=ne(e[r]);if(n+o>t.chars)break;n+=o,r++}return r}function is(e){let t=[e.del>0?`${T(e.del)} removed`:"",e.ins>0?`${T(e.ins)} added`:"",e.same>0?`${T(e.same)} unchanged`:""].filter(o=>o!==""),r=e.del+e.ins+e.same;return`${t.length>1?`${t.slice(0,-1).join(", ")} and ${t[t.length-1]}`:t.join("")} line${r===1?"":"s"}`}function Nn(e,t,r,n,o){let a={rows:0,chars:0};for(let p of e)if(p.kind==="context"){a.rows+=p.n;for(let k=0;k<p.n;k++)a.chars+=ne(t[p.a+k])}else if(p.kind==="change"){a.rows+=p.del+p.ins;for(let k=0;k<p.del;k++)a.chars+=ne(t[p.a+k]);for(let k=0;k<p.ins;k++)a.chars+=ne(r[p.b+k])}let s={rows:o.rows-a.rows,chars:o.chars-a.chars},i=[],l=0,d=0,c=0,u=!0,f=!1,g={del:0,ins:0,same:0},h=p=>l+1<=o.rows&&d+p<=o.chars,m=p=>{l++,d+=ne(p),p.length>ot&&(u=!1)},w=(p,k,C,R)=>{m(R);let _=k===void 0?"":` data-o="${k+1}"`,v=C===void 0?"":` data-n="${C+1}"`;return`<li class="${p}"${_}${v}>${jn(R)}</li>`},x=(p,k)=>n?w("ls",p,void 0,t[p]):w("lc",p,k,t[p]);for(let p of e){if(f){p.kind==="change"?(g.del+=p.del,g.ins+=p.ins):g.same+=p.n;continue}if(p.kind==="fold"){let v=0;for(let N=0;N<p.n;N++)v+=ne(t[p.a+N]);let j=n?`\u22EF ${Ee(p.n,"more line")} ${Ln(p.a,p.b,p.n)}`:`\u22EF ${Ee(p.n,"unchanged line")} ${Ln(p.a,p.b,p.n)}`;if(p.n<=s.rows&&v<=s.chars){s.rows-=p.n,s.chars-=v;let N=[];for(let q=0;q<p.n;q++){let E=t[p.a+q];m(E),N.push(jn(E))}let U=n?` data-o="${p.a+1}"`:` data-o="${p.a+1}" data-n="${p.b+1}"`;i.push(`<li class="lf"${U}><details><summary>${X(j)}</summary><pre class="lfp">
${N.join(`
`)}</pre></details></li>`),c++}else i.push(`<li class="lf lf-x">${X(j)}, not included in this page</li>`),u=!1;continue}if(p.kind==="context"){for(let v=0;v<p.n;v++){if(!h(ne(t[p.a+v]))){f=!0,g.same+=p.n-v;break}i.push(x(p.a+v,p.b+v))}continue}let k=p.del,C=p.ins,R=0;for(let v=0;v<p.del;v++)R+=ne(t[p.a+v]);for(let v=0;v<p.ins;v++)R+=ne(r[p.b+v]);if(l+k+C>o.rows||d+R>o.chars){f=!0;let v=l,j=d,N=0,U=0,q=N<p.del,E=U<p.ins;for(;q||E;){if(E){let I=ne(r[p.b+U]);v+1<=o.rows&&j+I<=o.chars?(v++,j+=I,U++,E=U<p.ins):E=!1}if(q){let I=ne(t[p.a+N]);v+1<=o.rows&&j+I<=o.chars?(v++,j+=I,N++,q=N<p.del):q=!1}}g.del+=p.del-N,g.ins+=p.ins-U,k=N,C=U}let _=[];for(let v=0;v<k;v++)_.push(w("ld",p.a+v,void 0,t[p.a+v]));for(let v=0;v<C;v++)_.push(w("la",void 0,p.b+v,r[p.b+v]));_.length>0&&i.push(`<li class="lh"><ul>${_.join("")}</ul></li>`)}if(f){u=!1;let p=n?Ee(g.same,"more line"):is(g);i.push(`<li class="lf lf-x">${X(`${p} of this value not included in this page`)}</li>`)}return{html:i.join(""),rows:l,chars:d,folds:c,complete:u}}function ls(e){return`lw${Math.min(7,Math.max(1,String(e).length))}`}function or(e){let t=e==="page"?`No line diff: this page reached its budget for long values (${T(Mn)} lines, ${T(Un)} characters) before this one.`:`No line diff: this card reached its budget for long values (${T(In)} lines, ${T(Pn)} characters) before this one.`;return`<p class="lv-note">${X(t)}</p>`}function ds(e){let t=e.map(n=>n.eol).filter(n=>n!=="none");if(t.length===2&&t[0]!==t[1])return`line endings ${t[0]} \u2192 ${t[1]}`;let r=t[0];if(r==="CRLF")return"CRLF line endings";if(r==="mixed")return"mixed line endings"}function st(e,t,r,n,o,a){let{before:s,after:i}=t,l=s!==void 0&&i!==void 0,d=i??s,c={rows:Math.min(Xa,...r.map(E=>E.rows)),chars:Math.min(Qa,...r.map(E=>E.chars))},u,f=0,g=0,h=!0;if(l){let E=(P,ve)=>P.finalNewline===ve.finalNewline||P.finalNewline||P.lines.length===0?P.lines:[...P.lines.slice(0,-1),`${P.lines[P.lines.length-1]}
`],I=_n(E(s,i),E(i,s));h=I.aligned;let G=0;for(let P of I.ops)G+=P.n,P.op==="delete"&&(f+=P.n),P.op==="insert"&&(g+=P.n);let oe=G<=ze?Zt(I.ops,0,1/0):Zt(I.ops,es,Bn);u=Nn(oe,s.lines,i.lines,!1,c)}else{let E=d.lines.length,I=ss(d.lines,c);u=Nn(as(I),d.lines,d.lines,!0,c),I<E&&(u.html+=`<li class="lf lf-x">${X(`${Ee(E-I,"more line")} of this value not included in this page`)}</li>`,u.complete=!1)}let m="",w=!1;if(t.origin==="value")w=u.complete;else if(rs(d.text))if(t.format==="json"){let E=d.text.length,I=Math.min(...r.map(G=>G.chars))-u.chars;E<=Za&&E<=I&&(u.chars+=E,m=`<details class="lv-raw"><summary>${l?"After, as in the plan":"Value as in the plan"}</summary><pre class="lv-orig">${os(d.text)}</pre></details>`)}else w=u.complete;for(let E of r)E.rows-=u.rows,E.chars-=u.chars;let x=[];t.format==="json"&&x.push("formatted, keys sorted"),x.push(l?`${T(s.lines.length)} \u2192 ${Ee(i.lines.length,"line")}`:Ee(d.lines.length,"line")),x.push(l&&nt(s)!==nt(i)&&(s.text!==i.text||t.origin==="value")?`${nt(s)} \u2192 ${nt(i)}`:nt(d));let p=ds(l?[s,i]:[d]);p&&x.push(p);let k=[];t.sameJson&&k.push("Both values are the same JSON once formatted with sorted keys; this is how their text differs."),l&&s.finalNewline!==i.finalNewline&&k.push(`The ${s.finalNewline?"after":"before"} value has no line break at the end.`),h||k.push("Too many lines differ to pair them up: the changed part is shown removed, then added.");let C=a===void 0?F(` of ${e.path}`):"",R=a===void 0?"":` aria-describedby="${X(a)}"`,_=[];if(u.folds>0&&_.push(`<button type="button" class="icon-btn js-lv-all" aria-pressed="false"${R}>Expand all${C}</button>`),m!==""||w){let E=w&&d.finalNewline?' data-nl="1"':"";_.push(`<button type="button" class="icon-btn js-lv-copy"${E}${R}><span class="btl">${l?"Copy after":"Copy value"}</span>${C}</button>`)}let v=!l&&e.kind==="update"?i===void 0?"after":"before":"",j=v===""?"":X(H(v==="before"?e.before:e.after)),N=[`<span class="dl-g">${X(n)}</span>`,'<div class="dl-body">',`<span class="dl-p">${o}</span>`,v==="before"?`<span class="val val-before">${j}</span><span class="arrow">\u2192</span>`:"",`<span class="lv-fmt">${t.format==="json"?"JSON":"text"}</span>`,`<span class="lv-meta">${X(x.join(" \xB7 "))}</span>`,l?`<span class="lv-n"><span class="c-delete">-${T(f)}</span><span class="c-create">+${T(g)}</span></span>`:"",v==="after"?`<span class="arrow">\u2192</span><span class="val val-after">${j}</span>`:"",e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",_.length>0?`<span class="lv-acts dv-js">${_.join("")}</span>`:"","</div>"].join(""),U=l?Math.max(s.lines.length,i.lines.length):d.lines.length,q=['<div class="lv">',k.map(E=>`<p class="lv-note">${X(E)}</p>`).join(""),`<div class="ldv ${ls(U)}${l?"":" ldv1"}" role="group" aria-label="${X(`${l?"Line diff":"Lines"}${a===void 0?` of ${e.path}`:""}`)}"${R}>`,`<ul class="ldi">${u.html}</ul></div>`,m,"</div>"].join("");return N+q}var Q=ie,cs=10;function St(e){return e.kind==="row"?[e.index]:e.rows}var qn=e=>`${typeof e}:${e}`;function us(e){let t=[],r=new Map;return e.forEach((n,o)=>{let a=n.segments[0];if(n.segments.length<2||a===void 0){t.push({kind:"row",index:o});return}let s=qn(a),i=r.get(s);i||(i={kind:"group",name:a,rows:[]},r.set(s,i),t.push(i)),i.rows.push(o)}),t.map(n=>n.kind==="group"&&n.rows.length===1?{kind:"row",index:n.rows[0]}:n)}function Hn(e,t){return[...e.filter(r=>!t[r].unknown),...e.filter(r=>t[r].unknown)]}function At(e,t,r){return r===0?e:`<span class="n-all">${e}</span><span class="n-fold">${t}</span>`}function Fn(e,t,r,n){let o=e.attrs,a=Dn(),s=new Map,i=(y,S)=>{if(s.has(y))return s.get(y);let O=o[y],$=$t(O),M;if($){let K=B=>B!==void 0&&(B.rows<=0||B.chars<=0);K(n)?M={note:or("page")}:K(a)?M={note:or("card")}:M={html:st(O,$,n?[a,n]:[a],te(O),S)}}return s.set(y,M),M},l=(y,S)=>{if(S===0)return Q(y.path);let O=V(y.segments.slice(0,S));return O===""||y.path.length<=O.length||!y.path.startsWith(O)?Q(y.path):`<span class="dl-pp">${Q(O)}</span>${Q(y.path.slice(O.length))}`},d=(y,S,O,$)=>{let M=o[y],K=l(M,S),B=i(y,K);return B!==void 0&&$?`<lv ${y}>`:B!==void 0&&"html"in B?`<div class="dl ${xe(M)} dl-lv${O?" dl-rep":""}">${B.html}</div>`:be(M,O,void 0,K,{exact:!0,note:B?.note})},c=y=>y.some(S=>o[S].forcesReplacement),u=(y,S)=>y.length>0&&y.every(S),f=us(o),g=f.filter(y=>c(St(y))),h=f.filter(y=>!c(St(y))),m=y=>St(y).every(S=>o[S].unknown),w=[...h.filter(y=>!m(y)),...h.filter(m)],x=e.action==="update"||e.action==="replace",p=(y,S)=>{let O=y.length,$=y.filter(S).length;return x?At(`${O} changed`,`${O-$} changed, ${$} folded`,$):At(`${O} attribute${O===1?"":"s"}`,`${O-$} shown, ${$} folded`,$)},k=(y,S,O,$,M)=>{let K=Hn(y.rows,o),B=[],Se=new Map,Fe=[];for(let we of K){let Ce=o[we].segments;if(Ce.length<3){Fe.push({row:we});continue}let ce=qn(Ce[1]),Te=Se.get(ce);if(!Te){let Go=V(Ce.slice(0,1));Te={label:V(Ce.slice(0,2)).slice(Go.length),rows:[]},Se.set(ce,Te),Fe.push({sub:ce})}Te.rows.push(we)}for(let we of Fe){if("row"in we){B.push(d(we.row,1,S(we.row),M));continue}let Ce=Se.get(we.sub),ce=Hn(Ce.rows,o);if(ce.length===1){B.push(d(ce[0],1,S(ce[0]),M));continue}B.push(`<div class="nb-sub${u(ce,S)?" dl-rep":""}"><div class="nb-sh">${Q(Ce.label)}</div>${ce.map(Te=>d(Te,2,S(Te),M)).join("")}</div>`)}let Ae=$||O||y.rows.length<=cs,Ko=V([y.name]);return[`<details class="nb${u(y.rows,S)?" dl-rep":""}${Ae?"":" nb-c"}"${Ae?" open":""}>`,`<summary><span class="nb-name">${Q(Ko)}</span>`,`<span class="nb-n">${p(y.rows,S)}</span>`,c(y.rows)?'<span class="flag flag-forces">forces replacement</span>':"","</summary>",`<div class="nb-body">${B.join("")}</div>`,"</details>"].join("")},C=(y,S,O)=>{let $=y.length,M=y.filter(S).length,K=O?y.filter(Se=>o[Se].forcesReplacement).length:$;if(K===$)return At(`${$}`,`${$-M} shown, ${M} folded`,M);let B=`${K} forcing \xB7 `;return At(`${B}${$} row${$===1?"":"s"}`,`${B}${$-M} shown, ${M} folded`,M)},R=(y,S,O,$,M,K)=>{if(S.length===0)return"";let B=S.flatMap(St),Se=S.map(Ae=>Ae.kind==="row"?d(Ae.index,0,O(Ae.index),K):k(Ae,O,S.length===1,$,K)).join(""),Fe=M?`<div class="cs-h">${Q(y)} <span class="badge">${C(B,O,$)}</span></div>`:"";return`<div class="cs${$?" cs-forces":""}${u(B,O)?" dl-rep":""}">${Fe}${Se}</div>`},_=g.length>0?"Other changes":x?"Changed attributes":"Attributes",v=g.length>0&&w.length>0,j=(y,S)=>R("Forces replacement",g,y,!0,v,S)+R(_,w,y,!1,v,S),N=j(y=>t[y]===!0,!1),U=[...s.values()].some(y=>y!==void 0),q=t.some(y=>y)||U?j(()=>!1,!0):N,E=pn(o.flatMap((y,S)=>nr(y)?[[S,y.kind,y.before,y.after]]:[])),I=e.actionReason,G=Wt(I),oe=I?G?`${Q(G)} <code class="rcode">${Q(I)}</code>`:`<code class="rcode">${Q(I)}</code>`:"",P="";e.action==="replace"?P=`<div class="rsum">${[oe?`<div class="rsum-i"><span class="rsum-k">Why replaced</span><span class="rsum-v">${oe}</span></div>`:"",`<div class="rsum-i"><span class="rsum-k">Order</span><span class="rsum-v">${e.createBeforeDestroy?"create before destroy":"destroy then create"}</span></div>`].join("")}</div>`:oe&&(P=`<p class="reason">${oe}</p>`);let ve="";if(e.unchangedCount>0){let y=e.unchangedPaths;if(x&&y&&y.length>0){let S=e.unchangedCount-y.length,O=y.map($=>V([$])).join(", ");ve=`<details class="un"><summary>Unchanged attributes <span class="badge">${e.unchangedCount}</span></summary><div class="un-list">${Q(O)}${S>0?Q(` and ${S} more`):""}</div></details>`}else ve=`<div class="hidden-note"># (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)</div>`}let je=[];return e.attrsTruncated&&je.push('<div class="hidden-note"># attribute list truncated \u2014 see the full plan output</div>'),e.attrs.length===0&&e.unchangedCount===0&&je.push('<div class="hidden-note"># no attribute level diff available</div>'),{html:P+N+r+ve+je.join(""),fingerprint:[P,q,ve,...je,E]}}var A=ie,Vn=100,hr=500,dr=2e4,Jn=12,ps=60,fs=40,cr=200,gs=2e4,hs=2e5,to=300,ro=3e4,ur=5e4,pr=3e6,fr=6e6,ms=4e3,bs=64,Tt=`nested deeper than ${64} levels`,Wn={delete:0,replace:1,forget:2,update:3,create:4,read:5,"no-op":6};function no(e,t){let r=new Map,n=a=>{let s=r.get(a)??1,i=s===1?a:`${a}-${s}`;for(;t.has(i);)i=`${a}-${++s}`;return t.add(i),r.set(a,s+1),i},o=a=>{let s=a.replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,bs);return`${e.slug}--output${s?`-${s}`:""}`};return[...e.outputs.map(a=>{let s=n(o(a.name));return{name:a.name,action:a.action,sensitive:a.sensitive,change:a,id:s,heading:n(`${s}-h`)}}),...(e.unchangedOutputs?.outputs??[]).map(a=>({name:a.name,action:"no-op",sensitive:a.sensitive,unchanged:a,id:n(o(a.name))}))]}function it(e){return e.action==="create"?{before:void 0,after:e.after??null}:e.action==="delete"?{before:e.before??null,after:void 0}:{before:e.before??null,after:e.after??null}}function vs(e){return e.tooDeep===!0||Pe(e.before)||Pe(e.after)}function ar(e,t){return typeof t=="number"?Array.isArray(e)&&t<e.length?e[t]:void 0:L(e)&&Object.hasOwn(e,t)?e[t]:void 0}function Ct(e,t){return typeof t=="number"?Array.isArray(e)&&t<e.length:L(e)&&Object.hasOwn(e,t)}var gr=(e,t)=>e<t?-1:e>t?1:0;function ws(e){let{before:t,after:r}=it(e),n=[t,r].filter(u=>u!==void 0).map(u=>ee(u));if(n.some(u=>u!==n[0])||n[0]!=="object"&&n[0]!=="array")return;let o=n[0],a=e.afterUnknown,s,i=0,l=[0,0];if(o==="array"){l[0]=Array.isArray(t)?t.length:0,l[1]=Array.isArray(r)?r.length:0,i=Math.min(l[0],l[1]);let u=Math.max(l[0],l[1]);s=Array.from({length:u},(f,g)=>g)}else{let u=new Set;for(let f of[t,r])if(L(f))for(let g of Object.keys(f))u.add(g);if(L(a))for(let f of Object.keys(a))u.add(f);s=[...u].sort(gr)}let d={changed:0,added:0,removed:0,unknown:0,partly:0,same:0},c=s.map(u=>{let f=ar(t,u),g=ar(r,u),h=ar(a,u),m;return h===!0?m="unknown":!Ct(t,u)&&Ct(r,u)?m=J(h)?"partly":"added":Ct(t,u)&&!Ct(r,u)?m="removed":J(h)?m="partly":m=pe(f,g)?"same":"changed",d[m]++,{key:u,status:m,before:f,after:g,shadow:h}});return{container:o,keys:c,counts:d,common:i,lengths:l}}function Rt(e){return`Terraform plans ${e==="update"?"an update":"this change"}; before and after read as the same JSON value in this report.`}function ys(e,t,r){let n=e.filter(([o])=>o>0);return n.length===0?Rt(r):n.map(([o,a],s)=>s===0?`${Z(o,t)} ${a}`:`${T(o)} ${a}`).join(", ")}function xs(e,t){let r=e.counts;return ys([[r.changed,"changed"],[r.added,"added"],[r.removed,"removed"],[r.unknown,"known after apply"],[r.partly,"partly known after apply"]],"key",t)}function ks(e,t){let r=e.counts,n=[];r.changed>0&&n.push(`${T(r.changed)} of ${Z(e.common,"position")} differ${r.changed===1?"s":""}`);let o=(a,s)=>{a>0&&n.push(n.length===0?`${Z(a,"item")} ${s}`:`${T(a)} ${s}`)};return o(r.added,"added at the end"),o(r.removed,"removed from the end"),o(r.unknown,"known after apply"),o(r.partly,"partly known after apply"),n.length===0?Rt(t):n.join(", ")}function Kn(e){if(typeof e=="string")return e.length<=fs&&!e.includes(`
`)?JSON.stringify(e):void 0;if(typeof e=="number")return Xt(e);if(typeof e=="boolean"||e===null)return String(e)}function Gn(e){let t=1;for(let r=e.indexOf(`
`);r!==-1;r=e.indexOf(`
`,r+1))t++;return t}function Yn(e,t){return t?Ge(ee(e)):Ye(e)}function $s(e,t,r){let n=e.change;if(!n)return e.sensitive?he:"no change";if(n.sensitive)return he;if(n.unknown)return n.action==="create"?ge:`\u2192 ${ge}`;let o=n.afterUnknown!==void 0;if(n.action==="create")return o?"new output, partly known after apply":"new output";if(n.action==="delete")return"output removed";if(r)return`${Tt}: not compared`;let{before:a,after:s}=it(n),i=a??null,l=s??null;if(t)return t.container==="object"?xs(t,n.action):ks(t,n.action);if(ee(i)!==ee(l))return`${Ye(i)} \u2192 ${o?"partly known after apply":Ye(l)}`;if(pe(i,l))return Rt(n.action);let d=Kn(i),c=Kn(l);return d!==void 0&&c!==void 0?`${d} \u2192 ${c}`:typeof i=="string"&&typeof l=="string"&&(i.includes(`
`)||l.includes(`
`))?`string changed, ${T(Gn(i))} \u2192 ${Z(Gn(l),"line")}`:`${Ge(ee(l))} changed`}function Xn(e,t,r=!1){let n=u=>`<code class="ty">${A(r?Zr(u):u)}</code>`;if(e.sensitive)return"sensitive";let o=e.unchanged;if(o)return o.type?n(o.type):o.kind?A(Ge(o.kind,o.count)):"";let a=e.change,{before:s,after:i}=it(a),l=a.afterUnknown!==void 0,d=a.unknown?A(ge):l?A("partly known after apply"):a.type?n(a.type):A(Yn(i??null,t));if(a.action==="create")return d;let c=a.priorType?n(a.priorType):A(Yn(s??null,t));if(a.action==="delete")return c;if(!a.unknown&&!l){if(a.type&&a.priorType){if(a.type===a.priorType)return d}else if(ee(s??null)===ee(i??null))return d}return r&&c===d?d:`${c} \u2192 ${d}`}function Ss(e,t){if(e.sensitive)return{why:"sensitive"};let r=e.unchanged;if(r)return r.size!==void 0?{bytes:r.size}:{why:"not recorded"};let n=e.change;if(n.unknown)return{why:"known after apply"};if(t)return{why:Tt};if(n.afterUnknown!==void 0)return{why:"partly known after apply"};let o=n.action==="delete"?n.before:n.after;return o===void 0?{why:"not recorded"}:{bytes:Me(o)}}function oo(e){return e==="no-op"?'<span class="tag tag-no-op">no change</span>':`<span class="tag tag-${e}">${A(le[e])} ${A(et[e])}</span>`}function ao(e=1){let t=Math.max(1,e),r=n=>Math.floor(n/t);return{long:{rows:ur,chars:pr},rows:dr,chars:fr,waiting:t,share:{long:{rows:r(ur),chars:r(pr)},rows:r(dr),chars:r(fr)}}}function Qn(e,t,r){let n=r*t;e.long.rows-=n*e.share.long.rows,e.long.chars-=n*e.share.long.chars,e.rows-=n*e.share.rows,e.chars-=n*e.share.chars}var Zn=e=>e.rows<=0||e.chars<=0,$e=`this page reached its budget for outputs (${T(fr)} characters)`;function so(e){let t=e.page.chars<=0?`No line diff: ${$e} before this one.`:Zn(e.page.long)?`No line diff: this page reached its budget for long values in outputs (${T(ur)} lines, ${T(pr)} characters) before this one.`:Zn(e.long)?`No line diff: this output reached its budget for long values (${T(to)} lines, ${T(ro)} characters) before this one.`:void 0;return t===void 0?void 0:`<p class="lv-note">${A(t)}</p>`}function eo(e){if(e==null||typeof e!="object")return;let t=Me(e);return t>gs?`${Ye(e)}, ${_e(t)} as JSON: too large for a row`:void 0}function io(e,t,r,n){let o=[eo(e.before),e.unknown?void 0:eo(e.after)];if(o[0]!==void 0||o[1]!==void 0){let s=o[0]??H(e.before),i=e.unknown?ge:o[1]??H(e.after),l=e.unknown||o[1]!==void 0,d=e.kind==="add"?re(i,"val-after",l):e.kind==="remove"?re(s,"val-before",o[0]!==void 0):`${re(s,"val-before",o[0]!==void 0)}<span class="arrow">\u2192</span>${re(i,"val-after",l)}`;return`<div class="dl ${xe(e)}"><span class="dl-g">${A(te(e))}</span><div class="dl-body"><span class="dl-p">${t}</span><span class="dl-eq">=</span>${d}</div></div>`}let a=$t(e);if(a){let s=so(r);return s?be(e,!1,void 0,t,{exact:!0,note:s}):`<div class="dl ${xe(e)} dl-lv">${st(e,a,[r.long,r.page.long],te(e),t,n)}</div>`}return be(e,!1,void 0,t,{exact:!0})}var As=2e3,lo='<span class="dl-pp">value</span>';function Cs(e,t,r){let{before:n,after:o}=it(e),a={path:"value",segments:["value"],kind:e.action==="create"?"add":e.action==="delete"?"remove":"update",before:n,after:e.unknown?void 0:o,beforeSensitive:!1,afterSensitive:!1,unknown:e.unknown,...e.afterUnknown!==void 0?{partlyUnknown:!0}:{},forcesReplacement:!1};t.rows--,t.page.rows--;let s=io(a,lo,t,r);return s.length<=t.page.chars?s:`<p class="hidden-note">${A(`# The value's row is not shown: ${$e}.`)}</p>`}function co(e){if(e.page.chars<=0)return $e;if(e.page.rows<=0)return`this page reached its budget of ${T(dr)} rows for output details`;if(e.rows<=0)return`this output reached its budget of ${T(hr)} rows`}function Ts(e,t){let r=typeof e.key=="number"?String(e.key):e.key,n=c=>c===void 0?{}:{[r]:c},o=Math.min(t.rows,t.page.rows),a=pt(n(e.before),n(e.after),e.shadow===void 0?{}:{[r]:e.shadow},!1,!1,{maxAttrs:Math.max(1,o)}),s=V([e.key]),i="",l=0,d;for(let c of a.attrs){let u=typeof e.key=="number"?[e.key,...c.segments.slice(1)]:c.segments,f=typeof e.key=="number"?V(u):c.path,g=D(f,cr),h=f.length<=cr&&f.length>s.length&&f.startsWith(s)?`<span class="dl-pp">${A(s)}</span>${A(f.slice(s.length))}`:A(g),m=io({...c,segments:u,path:g},h,t);if(i.length+m.length+As>t.page.chars){d=$e;break}i+=m,l++}return t.rows-=l,t.page.rows-=l,d===void 0&&a.truncated&&(d=co(t)??`this output reached its budget of ${T(hr)} rows`),{html:i,rows:l,...d!==void 0?{cut:d}:{}}}var Rs={changed:"~",added:"+",removed:"-",unknown:"~",partly:"~"};function Os(e,t,r,n){if(e.status==="added")return n?"new position":"new key";if(e.status==="removed")return n?"removed position":"removed key";if(e.status==="unknown")return ge;let o=`${T(t)}${r?"+":""} changed`;return e.status==="partly"?`${o}, partly known after apply`:o}function Es(e){let t=e.counts;return[Z(e.keys.length,e.container==="object"?"key":"position"),...[[t.changed,e.container==="object"?"changed":"differ"],[t.added,"added"],[t.removed,"removed"],[t.unknown,"known after apply"],[t.partly,"partly known after apply"],[t.same,"unchanged"]].filter(([n])=>n>0).map(([n,o])=>`${T(n)} ${o}`)].join(" \xB7 ")}function _s(e,t){let r=[],n=e.keys.filter(d=>d.status!=="same"),o=e.container==="array",a=0,s;for(let d of n){if(s=a>=Vn?`this view draws at most ${T(Vn)}`:co(t),s!==void 0)break;let c=Ts(d,t);if(c.rows===0&&c.cut!==void 0){s=c.cut;break}let u=d.status,f=c.rows===1&&c.cut===void 0?c.html:`<details class="nb os-k os-${u}" open><summary><span class="os-g">${A(Rs[u])}</span><span class="nb-name">${A(D(V([d.key]),cr))}</span><span class="nb-n">${A(Os(d,c.rows,c.cut!==void 0,o))}</span></summary><div class="nb-body">${c.html}${c.cut!==void 0?`<div class="hidden-note">${A(`# more rows under this ${o?"position":"key"} not shown: ${c.cut}`)}</div>`:""}</div></details>`;t.page.chars-=f.length,r.push(f),a++}let i=s===void 0?void 0:`# ${Z(n.length-a,`more ${o?"changed position":"changed key"}`)} not shown: ${s}.`,l=e.keys.filter(d=>d.status==="same");if(l.length>0){let d=l.slice(0,Jn).map(u=>D(V([u.key]),ps)),c=l.length>Jn?", \u2026":"";r.push(`<p class="os-un">${A(`${T(l.length)} unchanged: ${d.join(", ")}${c}`)}</p>`)}return{html:r.join(""),...i!==void 0?{stopped:i}:{}}}var ke=e=>`<p class="od-note">${A(e)}</p>`;function js(e,t,r){let n=w=>({html:w,drawn:!1});if(e.unknown)return n(ke("The value after apply is not known yet, so there is nothing to compare."));if(e.afterUnknown!==void 0)return n(ke("No line diff: parts of the value after apply are not known yet, and the plan leaves them out of it. Structure marks them."));let{before:o,after:a}=it(e),s=[["before",o],["after",a]].filter(([,w])=>w!==void 0),i=s.map(([,w])=>Me(w));if(i.some(w=>w>at))return n(ke(`No line diff: the value is ${_e(Math.max(...i))} as JSON, over the ${_e(at)} a line diff takes.`));let l=so(t);if(l)return n(l);let d=[];for(let w=0;w<s.length;w++){let x=Rn(s[w][1],{lines:hs,chars:at});if(!x)return n(ke("No line diff: the value runs to too many lines to format."));d.push({text:"",lines:x,finalNewline:!1,eol:"none",bytes:i[w]})}let c=d.length===2,u={format:"json",sameJson:!1,origin:"value",...s[0][0]==="before"?{before:d[0]}:{},...c?{after:d[1]}:s[0][0]==="after"?{after:d[0]}:{}},f={path:"value",segments:["value"],kind:c?"update":s[0][0]==="after"?"add":"remove",before:o,after:a,beforeSensitive:!1,afterSensitive:!1,unknown:!1,forcesReplacement:!1},m=`${c&&d[0].lines.length===d[1].lines.length&&d[0].lines.every((w,x)=>w===d[1].lines[x])?ke(Rt(e.action)):""}<div class="dl ${xe(f)} dl-lv">${st(f,u,[t.long,t.page.long],te(f),lo,r)}</div>`;return m.length>t.page.chars?n(ke(`No line diff: ${$e} before this one.`)):{html:m,drawn:!0}}function Ls(e){let t=e.change,r=t!==void 0&&!t.sensitive&&vs(t),n=t&&!t.sensitive&&!t.unknown&&!r?ws(t):void 0;return{entry:e,deep:r,split:n,size:Ss(e,r),summary:$s(e,n,r),type:e.change?Xn(e,r):"",shortType:Xn(e,r,!0)}}function Ns(e,t){let{entry:r}=e,n=r.change,o=r.heading,a=['<div class="od-head">',`<h3 class="od-name" id="${A(o)}" tabindex="-1">${F("Output ")}${A(r.name)}</h3>`,oo(r.action),e.type?`<span class="od-ty">${e.type}</span>`:"",e.size.bytes!==void 0?`<span class="od-chip">${A(_e(e.size.bytes))}${F(" as JSON")}</span>`:"","</div>"].join(""),s=t.page.chars,i;if(n.sensitive)i=`<div class="od-v od-vn">${ke(`${he} Terraform marks this output sensitive, so the report holds nothing of its value: no size, shape or comparison.`)}</div>`;else if(e.deep)i=`<div class="od-v od-vn">${ke(`The value is ${Tt}: not compared, measured or counted. A report keeps no value that deep.`)}</div>`;else{let l,d;if(e.split){let f=_s(e.split,t);l=`<p class="od-sum">${A(Es(e.split))}</p>${f.html}`,d=f.stopped}else l=`<p class="od-sum">${A(e.summary)}</p>${Cs(n,t,o)}`;t.page.chars=s-a.length-l.length;let c=js(n,t,o),u=d===void 0?"":`<p class="hidden-note">${A(`${d}${c.drawn?" See Raw JSON.":""}`)}</p>`;i=`<div class="od-v od-vs"><div class="od-vh">Structure</div>${l}${u}</div><div class="od-v od-vr"><div class="od-vh">Raw JSON</div>${c.html}</div>`}return`<section class="od" id="${A(r.id)}" aria-labelledby="${A(o)}">${a}${i}</section>`}function sr(e,t){let r=Array.from({length:e},(o,a)=>a).sort((o,a)=>t(o,a)||o-a),n=new Array(e);return r.forEach((o,a)=>n[o]=a),n}function Is(e,t){let r=e.map(o=>o.name.toLowerCase()),n=(o,a)=>gr(r[o],r[a])||gr(e[o].name,e[a].name);return{size:sr(e.length,(o,a)=>{let s=t[o],i=t[a];return s===void 0||i===void 0?s===i?n(o,a):s===void 0?1:-1:i-s||n(o,a)}),name:sr(e.length,n),change:sr(e.length,(o,a)=>Wn[e[o].action]-Wn[e[a].action]||n(o,a))}}function ir(e,t,r,n){return`<th scope="col" class="oc-${e}" data-os-col="${r}"${r!==n?"":r==="size"?' aria-sort="descending"':r==="name"?' aria-sort="ascending"':' aria-sort="other"'}><button type="button" class="ot-sort dv-js" data-os="${r}">${A(t)}</button><span class="ot-nojs">${A(t)}</span></th>`}function lr(e,t,r,n,o){let{entry:a,size:s,summary:i,shortType:l}=t,d=`${a.sensitive?' data-sens="1"':""}${a.action==="no-op"?' data-noop="1"':""}`,c=s.bytes!==void 0?A(_e(s.bytes)):`<span aria-hidden="true">\u2014</span>${F(`no size: ${s.why??""}`)}`,u=o?` data-od="${A(a.id)}"`:` id="${A(a.id)}"`,f=o?`<a class="or-link" href="#${A(encodeURIComponent(e.slug))}/outputs/${A(encodeURIComponent(a.id))}">${A(a.name)}</a>`:`<span class="or-nm">${A(a.name)}</span>`,g=a.change&&!o?`<span class="or-nd">No detail: ${A($e)}.</span>`:"";return`<tr class="or"${u} data-rs="${r.size[n]}" data-rn="${r.name[n]}" data-rc="${r.change[n]}"${d}><th scope="row" class="or-name">${f}${l?`<span class="or-ty">${l}</span>`:""}</th><td class="or-act">${oo(a.action)}</td><td class="or-size">${c}</td><td class="or-sum">${A(i)}${g}</td></tr>`}function uo(e,t,r){r.waiting=Math.max(0,r.waiting-1);let n=r.waiting;Qn(r,n,1);let o=r.chars,a=t.map(Ls),s=Is(t,a.map(v=>v.size.bytes)),i=a.map((v,j)=>j).sort((v,j)=>s.size[v]-s.size[j]),l=[];for(let v of i){let j=Math.max(lr(e,a[v],s,v,!1).length,a[v].entry.change?lr(e,a[v],s,v,!0).length:0);if(j>r.chars)break;r.chars-=j,l.push(v)}let d=new Map;for(let v of l){let j=a[v];if(!j.entry.change||r.chars<ms)continue;let N=r.chars,U=Ns(j,{long:{rows:to,chars:ro},rows:hr,page:r});r.chars=N-U.length,d.set(v,U)}let c=i.length-l.length,u=l.filter(v=>a[v].entry.change&&!d.has(v)).length,f=e.outputs.length,g=t.length-f,h=l.filter(v=>a[v].entry.sensitive&&a[v].entry.change).length,m=l.some(v=>a[v].entry.sensitive),w=[];g>0&&w.push(`<span class="seg" role="group" aria-label="Outputs shown"><button type="button" data-of="changed" aria-pressed="true">Changed <span class="n">${f}</span></button><button type="button" data-of="all" aria-pressed="false">All <span class="n">${t.length}</span></button></span>`),m&&w.push(`<span class="seg"><button type="button" class="fold-btn js-osens" aria-pressed="false"${h===0?" disabled":""}>Sensitive only <span class="n">${h}</span></button></span>`);let x=w.length>0?`<div class="ot-bar dv-js" role="group" aria-label="Filter outputs">${w.join("")}</div>`:"",p=['<div class="ot-scroll"><table class="ot-table">',`<caption class="sr">${A(`Outputs of ${e.label}`)}</caption>`,"<thead><tr>",ir("name","Output","name","size"),ir("act","Change","change","size"),ir("size","Size (JSON)","size","size"),'<th scope="col" class="oc-sum">Summary</th>',"</tr></thead>",`<tbody>${l.map(v=>lr(e,a[v],s,v,d.has(v))).join("")}</tbody></table></div>`,'<p class="ot-none" hidden>No output matches these filters.</p>'].join(""),k=e.unchangedOutputs?.total??0,C=[k>g?`<div class="banner">Showing ${T(g)} of ${T(k)} unchanged outputs; the rest are only counted.</div>`:"",c>0?`<div class="banner">${A(`${Z(c,"more output")} not drawn: ${$e}.`)}</div>`:"",u>0?`<div class="banner">${A(`No detail drawn for ${Z(u,"changed output")}: ${$e}. Their rows still say what changed.`)}</div>`:"",`<p class="panel-note ot-note">Size (JSON) is the value's UTF-8 bytes, written as compact JSON; a sensitive value, one not known until apply, or one ${Tt} has none. A type set as code, like <code class="ty">map(string)</code>, is terraform's own, from the plan; where the plan states none, plain text names the JSON value, like "JSON object \xB7 3 keys". Lists are compared position by position. An output this plan leaves alone is listed with its type and size, never its value; a sensitive one by name only.</p>`].join(""),R=['<div class="od-pane">','<div class="od-bar dv-js">','<span class="seg" role="group" aria-label="Detail view">','<button type="button" data-ov="structure" aria-pressed="true">Structure</button>','<button type="button" data-ov="raw" aria-pressed="false">Raw JSON</button></span>','<span class="od-nav">','<button type="button" class="icon-btn js-ostep" data-step="-1">Previous output <span class="kbd" aria-hidden="true">k</span></button>','<button type="button" class="icon-btn js-ostep" data-step="1">Next output <span class="kbd" aria-hidden="true">j</span></button>','<button type="button" class="icon-btn js-oback">Back to table</button>',"</span></div>",'<p class="od-note od-empty dv-js" hidden>The selected output has no detail: its row is all this page shows of it.</p>',`<div class="od-list">${l.filter(v=>d.has(v)).map(v=>d.get(v)).join("")}</div>`,"</div>"].join(""),_=[x,'<div class="ot-host"><div class="ot">',`<div class="ot-main">${p}${C}</div>`,R,"</div></div>",'<div class="sr ot-live" role="status"></div>'].join("");return r.chars=o-_.length,Qn(r,n,-1),_}var Ps=65536,Ms=1024*1024,mr=65535,Us="tf-diff-viz";function fo(e){return`<!-- ${e} -->`}function go(e){return Mr(e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"))}function de(e){let t=Je.filter(r=>r!=="read"&&e[r]>0).map(r=>`${e[r]} ${Ue[r]}`);return t.length>0?t.join(", "):"no changes"}function vr(e){return e.errored?"\u274C":se(e.counts)>0?"\u26A0\uFE0F":ae(e.counts)>0?"\u{1F4DD}":"\u2705"}function ho(e){let t=te(e);return t==="~"?"!":t}function Bs(e){let t=[`${le[e.action]} ${e.action}`,e.address];return e.action==="replace"&&t.push(e.createBeforeDestroy?"(create before destroy)":"(destroy then create)"),e.importId&&t.push(`(import ${e.importId})`),e.previousAddress&&t.push(`(moved from ${e.previousAddress})`),`@@ ${t.join("  ")} @@`}function po(e,t){let r=[Bs(e)],n=yt(e.actionReason);if(n&&r.push(`# ${n}`),t){for(let o of e.attrs){let a=Kt(o,{maxLength:160}),s=o.forcesReplacement?"  # forces replacement":"";r.push(`${ho(o)} ${o.path} = ${a}${s}`)}e.unchangedCount>0&&r.push(`# (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)`),e.attrsTruncated&&r.push("# attribute list truncated")}return r.join(`
`)}function br(e){if(e.trim()==="")return"";let t=(e.match(/`+/g)??[]).reduce((n,o)=>Math.max(n,o.length),0),r="`".repeat(Math.max(3,t+1));return[`${r}diff`,e,r].join(`
`)}function mo(e,t,r){if(t==="summary")return"";let n=[],o=e.dataReadsInMarkdown?[...e.resources,...e.dataReads??[]]:e.resources;if(o.length===0)n.push("_No resource changes._");else{let s=o.map(i=>po(i,t==="full"));n.push(br(s.join(`

`)))}e.resourcesTruncated&&n.push(`_Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources._`);let a=(e.dataReads??[]).length;if(e.dataReadsInMarkdown&&e.counts.read>a&&n.push(`_Showing ${a} of ${e.counts.read} data source reads._`),t==="full"&&e.outputs.length>0){let s=e.outputs.map(i=>{let l={path:i.name,segments:[i.name],kind:i.action==="create"?"add":i.action==="delete"?"remove":"update",before:i.before,after:i.after,beforeSensitive:i.sensitive,afterSensitive:i.sensitive,unknown:i.unknown,forcesReplacement:!1};return`${ho(l)} ${i.name} = ${Kt(l,{maxLength:160})}`});n.push(`**Outputs**

${br(s.join(`
`))}`)}if(t==="full"&&(r.includeDrift??!0)&&e.drift.length>0){let s=e.drift.map(i=>po(i,!0));n.push(`**Drift detected outside terraform**

${br(s.join(`

`))}`)}return n.filter(Boolean).join(`

`)}function Ds(e){let t=e.workspaces.some(a=>a.reportUrl),r=t?"| | Workspace | Add | Change | Replace | Destroy | Report |":"| | Workspace | Add | Change | Replace | Destroy |",n=t?"|:--:|---|--:|--:|--:|--:|---|":"|:--:|---|--:|--:|--:|--:|",o=e.workspaces.map(a=>{let s=[vr(a),go(a.label),String(a.counts.create),String(a.counts.update),String(a.counts.replace),String(a.counts.delete)];return t&&s.push(Y(a.reportUrl)?`[open](${Y(a.reportUrl)})`:"\u2013"),`| ${s.join(" | ")} |`});return[r,n,...o].join(`
`)}function zs(e,t,r){let n=r.marker??Us,o=r.title??"Terraform plan",a=e.workspaces.length>1,s=[];(r.includeMarker??!0)&&s.push(fo(n)),s.push(`### \u25C8 ${o}`,"");let i=r.missingWorkspaces??[];if(e.workspaces.length===0&&i.length===0)return s.push("_No terraform plans were found for this run._"),s.join(`
`);a&&s.push(Ds(e),""),s.push(`**${de(e.counts)}.**`,"");let l=se(e.counts);if(l>0&&s.push("> [!WARNING]",`> ${l} resource${l===1?"":"s"} will be destroyed or replaced.`,""),e.workspaces.some(c=>c.errored)&&s.push("> [!CAUTION]","> At least one plan errored, so the diff below may be incomplete.",""),i.length>0&&s.push("> [!CAUTION]",`> No plan was reported for ${i.map(c=>`\`${c}\``).join(", ")}. Those jobs most likely failed, so this summary is incomplete.`,""),t!=="summary")for(let c of e.workspaces){let u=mo(c,t,r);if(a){let f=se(c.counts)>0?" open":"",g=`${vr(c)} <b>${go(c.label)}</b> \u2014 ${de(c.counts)}`;s.push(`<details${f}><summary>${g}</summary>

${u}

</details>`,"")}else Y(c.reportUrl)&&s.push(`[Open the full report](${Y(c.reportUrl)})`,""),s.push(u,"")}else s.push("_The diff is too large for a comment. Open the full report or the job summary._","");let d=[];return Y(r.runUrl)&&d.push(`[workflow run](${Y(r.runUrl)})`),e.meta.sha&&d.push(`\`${e.meta.sha.slice(0,7)}\``),d.push(`updated ${e.generatedAt.replace("T"," ").slice(0,19)} UTC`),s.push("---",`<sub>${d.join(" \xB7 ")} \xB7 generated by tf-diff-viz</sub>`),s.join(`
`)}function Hs(e,t={}){let r=t.maxLength??Ps-2e3,n=["full","resources","summary"],o="";for(let a of n)if(o=zs(e,a,t),o.length<=r)return{body:o,level:a};return{body:D(o,r),level:"summary"}}function bo(e,t={}){return Hs(e,{...t,maxLength:t.maxLength??Ms-4096}).body}function vo(e,t={}){let r=e.errored?`Plan errored \u2014 ${de(e.counts)}`:de(e.counts),n=[`### ${vr(e)} ${e.label}`,""];e.directory&&n.push(`Directory: \`${e.directory}\``),e.workspace&&n.push(`Workspace: \`${e.workspace}\``),n.push(`Terraform: \`${e.terraformVersion}\``,"",`**${de(e.counts)}.**`),Y(e.reportUrl)&&n.push("",`[Open the full visual diff](${Y(e.reportUrl)})`),se(e.counts)>0&&n.push("","> [!WARNING]",`> ${se(e.counts)} resource(s) will be destroyed or replaced.`);let o="";for(let a of["full","resources"])if(o=mo(e,a,t),o.length<=mr-500)break;return{title:D(r,255),summary:D(n.join(`
`),mr),text:D(o,mr)}}function Ot(e,t){let r=e.split(`
`),n=[];for(let o=0;o<r.length;o++){let a=(r[o]??"").trimStart();if(a.trim()===""||t&&a.startsWith("//"))continue;if(a.startsWith("/*")){let i=o,l=a.indexOf("*/",2);for(;l===-1&&i+1<r.length;)i++,l=(r[i]??"").indexOf("*/");let d=i===o?a:r[i]??"";if(l!==-1&&d.slice(l+2).trim()===""){o=i;continue}for(let c=o;c<=i;c++)n.push((r[c]??"").trimStart());o=i;continue}n.push(a);let s=a.lastIndexOf("/*");if(s!==-1&&a.indexOf("*/",s+2)===-1){n.push(...r.slice(o+1));break}}return n.join(`
`)+`
`}var qs=String.raw`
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

  // A pill adds its action to the filter or takes it out again; with none
  // left, everything shows.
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

  function setFilter(section, filter) {
    section.setAttribute("data-filter", filter);
    var panel = changesPanel(section);
    var pills = panel ? panel.querySelectorAll(".pill") : [];
    var i;
    for (i = 0; i < pills.length; i++) {
      var on = hasToken(filter, pills[i].getAttribute("data-filter"));
      pills[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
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
    var expand = st.panel.querySelector(".js-expand");
    if (expand) {
      var all = level === "attributes";
      expand.setAttribute("data-state", all ? "open" : "closed");
      expand.textContent = all ? "Collapse all" : "Expand all";
    }
  }

  // Expand to: every fold of the current grouping, filtered or not, so the
  // level still holds once the filter is cleared.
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

  // Expand all / Collapse all: the extremes of Expand to, for what is visible.
  function expandAll(section, open) {
    var st = stateOf(section);
    var root = st.alt || st.tree;
    if (!root) return;
    var items = root.querySelectorAll(".grp:not([hidden]), .res:not([hidden])");
    for (var i = 0; i < items.length; i++) items[i].open = open;
    setBlocks(root.querySelectorAll(".res:not([hidden]) details.nb"), open);
    setLevel(st, open ? "attributes" : "modules");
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

  function wireSection(section) {
    var panel = changesPanel(section);
    var input = panel ? panel.querySelector(".search") : null;
    if (input) {
      input.addEventListener("input", function () { applyFilters(section); });
      input.addEventListener("keydown", function (event) {
        if (event.key === "Escape") { input.value = ""; applyFilters(section); }
      });
    }

    var pills = panel ? panel.querySelectorAll(".pill") : [];
    for (var i = 0; i < pills.length; i++) {
      pills[i].addEventListener("click", function (event) {
        var value = event.currentTarget.getAttribute("data-filter");
        setFilter(section, toggleFilter(section.getAttribute("data-filter") || "all", value));
      });
    }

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

    var expand = panel ? panel.querySelector(".js-expand") : null;
    if (expand) {
      expand.addEventListener("click", function () {
        expandAll(section, expand.getAttribute("data-state") !== "open");
      });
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
  var REVIEW_PREFIX = ${JSON.stringify(Vt)};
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
      var left = 0, leftShown = 0;
      for (j = 0; j < pat.cards.length; j++) {
        if (pat.cards[j].done) continue;
        left++;
        if (pat.cards[j].pass) leftShown++;
      }
      setToggle(pat.el, pat.label, markText(pat.text, left, leftShown), pat.cards.length > 0 && left === 0, "Reviewed");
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

  // Clears a fully reviewed group; otherwise marks what the filter shows of
  // it, after a confirm when that includes a destroy or replace.
  function toggleGroup(rv, entry) {
    if (allDone(entry.cards)) {
      setMarks(rv, entry.cards, false);
      announce("Cleared " + plural(entry.cards.length, "resource") + ". " + rv.done + " of " + rv.cards.length + " reviewed.");
      return;
    }
    var cards = shownLeft(entry.cards);
    if (cards.length === 0) {
      announce("Every resource shown here is reviewed.");
      return;
    }
    var risky = riskyIn(cards);
    if (risky > 0 && !window.confirm(risky + " destroy/replace not reviewed yet in this module. Mark them reviewed?")) return;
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
        toggleGroup(rv, rv.pats[j]);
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
`,wr=Ot(qs,!0);var Fs=40,Vs=8,yr=3,Js=2,xr=["create","update","replace","delete","forget"];function He(e){return e==="delete"||e==="replace"}function wo(e){let t={create:0,update:0,replace:0,delete:0,forget:0};for(let r of e)xr.includes(r.action)&&(t[r.action]+=1);return t}function yo(e){return e.delete+e.replace>0}function Ws(e,t){let r=t[0];return r===void 0?e:V([r])}function kr(e){let t=[],r=[];for(let n of e.attrs){let o=Ws(n.path,n.segments);o!==""&&(n.forcesReplacement?t.includes(o)||t.push(o):r.includes(o)||r.push(o))}return[...t.map(n=>({path:n,forces:!0})),...r.filter(n=>!t.includes(n)).map(n=>({path:n,forces:!1}))]}function xo(e){let t={update:0,add:0,remove:0};for(let r of e.attrs)t[r.kind]+=1;return t}function ko(e){return e.forcesReplacementPaths.length>0||e.attrs.some(t=>t.forcesReplacement)}function Ks(e,t=Js){if(e.length<2)return[];let r=new Map;for(let n of e)if(!(n.action!=="update"&&n.action!=="replace"))for(let{path:o}of kr(n))r.set(o,(r.get(o)??0)+1);return[...r.entries()].filter(([,n])=>n>=2).sort(([n,o],[a,s])=>s-o||(n<a?-1:n>a?1:0)).slice(0,t)}function Gs(e){return e.length===0?"":`most changed: ${e.map(([t,r])=>`${t} (${r})`).join(", ")}`}function Et(e){return e===""?"root module":e}function Ys(e,t){return e.localeCompare(t)}function $o(e,t){let r=new Map;for(let n of e){let o=t(n),a=r.get(o);a?a.push(n):r.set(o,[n])}return[...r.entries()].sort(([n],[o])=>Ys(n,o))}function lt(e){return $o(e,t=>t.module||"")}function Xs(e){return $o(e,t=>t.res.type)}function So(e,t,r=n=>Gs(Ks(n))){let n=e.length<=Fs,o=new Map,a=new Map;for(let{res:i}of e){let l=o.get(i.type)??new Set;l.add(i.module||""),o.set(i.type,l);let d=a.get(i.type)??[];d.push(i),a.set(i.type,d)}let s=new Set;return lt(e.map(i=>({module:i.res.module,p:i}))).map(([i,l])=>{let d=l.map(g=>g.p),c=wo(d.map(g=>g.res)),u=t(`group-${i||"root"}`),f=Xs(d).map(([g,h])=>{let m=wo(h.map(x=>x.res)),w={type:g,id:t(`group-${i||"root"}--${g}`),members:h,tally:m,open:h.length<=Vs||yo(m),hint:r(h.map(x=>x.res))};return(o.get(g)?.size??0)>1&&!s.has(g)&&(s.add(g),w.typeHint=r(a.get(g)??[])),w});return{module:i,id:u,types:f,size:d.length,tally:c,open:n||yo(c)}})}var Qs=Sn(),Zs=$n(),$r=Ot(String.raw`
*, *::before, *::after { box-sizing: border-box; }

:root {
  color-scheme: light dark;

  /* Kept in sync with the real element by the client script: the top bar grows
     when its contents wrap, and every sticky offset below depends on it. */
  --topbar-h: 54px;
  --main-pad: 28px;
}

${Qs}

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
.anchor-btn { margin-top: 10px; }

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
.pill .n { font-variant-numeric: tabular-nums; opacity: 0.75; margin-left: 4px; }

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

.rep-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  margin-bottom: 14px;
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
   or an Outputs table. */
:root:not(.rv-on):not(.ko-on) .kb-ui { display: none !important; }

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

${Zs}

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
  /* The search box plus the filter pills wrap to three rows here; pinning that
     would permanently cost a quarter of a phone screen. */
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
}
`,!1);var ti=10,ri=encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#7b42bc" d="M8 1l6 7-6 7-6-7z"/></svg>'),b=ie;function ni(e){let t=[e.address,e.type,e.name,e.module,e.provider,e.action];for(let r of e.attrs.slice(0,80)){t.push(r.path);for(let n of[r.before,r.after])typeof n=="string"&&n.length<=60?t.push(n):(typeof n=="number"||typeof n=="boolean")&&t.push(String(n))}return t.join(" ").toLowerCase().slice(0,4e3)}function _t(e,t,r){let n=`${e}--${t.replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"")}`;if(!r.has(n))return r.add(n),n;for(let o=2;;o++){let a=`${n}-${o}`;if(!r.has(a))return r.add(a),a}}function oi(e){let t=e.module&&e.address.startsWith(`${e.module}.`)?`${e.module}.`:"",r=`<span class="addr-own">${b(e.address.slice(t.length))}</span>`;return`<span class="addr">${t?`<span class="addr-mod">${b(t)}</span>`:""}${r}</span>`}function ai(e,t){let r=kr(e);if(r.length===0)return"";let n=r.slice(0,yr).map(({path:a,forces:s})=>`<span class="chip${s?" chip-forces":""}">${b(a)}</span>`),o=r.length-yr;return o>0&&n.push(`<span class="chip chip-more">+${o}${F(" more")}</span>`),t&&n.push('<span class="chip chip-rep">only repeated changes</span>'),`<span class="chips">${n.join("")}</span>`}var Ao=3;function _o(e){let t=e.length,r=e.slice(0,Ao).map(n=>n.path);return t>Ao&&r.push("\u2026"),`<div class="hidden-note rep-note">+${t} repeated change${t===1?"":"s"} folded (${b(r.join(", "))})</div>`}function si(e){let t=xo(e),r=[["update","~",t.update],["create","+",t.add],["delete","-",t.remove]].filter(([,,n])=>n>0).map(([n,o,a])=>`<span class="c-${n}">${o}${a}</span>`);return r.length===0?"":`<span class="acnt">${r.join("")}</span>`}function jo(e,t){return e.action!=="update"||e.attrsTruncated||e.attrs.length===0||!t?!1:e.attrs.every((r,n)=>(t[n]??-1)>=0)}function ii(e){return`<label class="rvl" title="Reviewed"><input type="checkbox" aria-label="Reviewed: ${b(e.address)}"></label>`}function Or(e,t,r,n=!1,o,a=!1,s=!1,i){let l=[];ko(e)&&l.push('<span class="flag flag-forces">forces replacement</span>'),e.action==="replace"&&l.push(`<span class="flag flag-replace">${e.createBeforeDestroy?"create before destroy":"destroy then create"}</span>`),e.importId&&l.push(`<span class="flag flag-import">import ${b(e.importId)}</span>`),e.previousAddress&&l.push(`<span class="flag flag-move">moved from ${b(e.previousAddress)}</span>`),e.deposed&&l.push('<span class="flag flag-replace">deposed</span>');let d=x=>o?.[x]??-1,c=x=>e.action==="update"&&d(x)>=0,u=e.attrs.filter((x,p)=>c(p)),f=[...new Set(e.attrs.map((x,p)=>d(p)).filter(x=>x>=0))].sort((x,p)=>x-p),g=jo(e,o),h,m="";if(s)h=li(e,t,c,u,a,l,x=>m=Jt(x));else{let x=Fn(e,e.attrs.map((p,k)=>c(k)),u.length>0?_o(u):"",i);h=`<div class="res-body cb">${x.html}</div>`,a&&(m=Jt([e.address,e.action,l.join(""),...x.fingerprint]))}let w=a?` data-rv="${b(m)}"`:"";return[`<details class="res res-${e.action}" id="${b(t)}" data-action="${b(e.action)}" data-search="${b(ni(e))}"${f.length>0?` data-rep="${f.join(" ")}"`:""}${w}${r?" open":""}>`,"<summary>",'<span class="chev">\u25B6</span>',`<span class="tag tag-${e.action}">${b(le[e.action])} ${b(et[e.action])}</span>`,oi(e),ai(e,g),l.join(""),si(e),n?`<span class="kind">${b(e.provider)}${e.provider&&e.type?" \xB7 ":""}${b(e.type)}</span>`:"",a?ii(e):"","</summary>",h,"</details>"].join("")}function li(e,t,r,n,o,a,s){let i=yt(e.actionReason),l=i?`<p class="reason">${b(i)}</p>`:"",d=e.attrs.map(f=>be(f)),c=e.attrs.map((f,g)=>r(g)?be(f,!0):d[g]).join(""),u=[];return e.unchangedCount>0&&u.push(`<div class="hidden-note"># (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)</div>`),e.attrsTruncated&&u.push('<div class="hidden-note"># attribute list truncated \u2014 see the full plan output</div>'),e.attrs.length===0&&e.unchangedCount===0&&u.push('<div class="hidden-note"># no attribute level diff available</div>'),o&&s([e.address,e.action,a.join(""),l,...d,...u]),n.length>0&&u.unshift(_o(n)),[`<div class="res-body">${l}${c}${u.join("")}`,`<button type="button" class="icon-btn anchor-btn js-anchor" data-anchor="${b(t)}">link</button>`,"</div>"].join("")}function di(e){let t;return e.redacted?t='<span class="val val-special">(withheld \u2014 the key name looks like a credential)</span>':e.references&&e.references.length>0?t=`<span class="val val-special">from ${b(e.references.join(", "))}</span>`:e.computed?t='<span class="val val-special">(set by an expression or a nested block)</span>':t=`<span class="val val-only">${b(H(e.value,{maxLength:200}))}</span>`,`<div class="ps"><span class="ps-k">${b(e.name)}</span><span class="dl-eq">=</span>${t}</div>`}function ci(e){let t=[];e.alias&&t.push(`<span class="prov-badge alias">alias ${b(e.alias)}</span>`),e.module&&t.push(`<span class="prov-badge">${b(e.module)}</span>`),e.versionConstraint&&t.push(`<span class="prov-badge">${b(e.versionConstraint)}</span>`),e.inferred&&t.push('<span class="prov-badge">inferred</span>');let r=e.resourceCount===0?"no resources":`${e.resourceCount} resource${e.resourceCount===1?"":"s"}`+(e.changeCount>0?` \xB7 ${e.changeCount} changing`:" \xB7 unchanged"),n=e.settings.length>0?`<div class="prov-settings">${e.settings.map(di).join("")}</div>`:'<div class="prov-none">No configuration in the provider block.</div>';return['<div class="prov">',`<div class="prov-head"><span class="prov-name">${b(e.label)}</span>`,t.join(""),`<span class="prov-count">${b(r)}</span></div>`,e.fullName?`<div class="prov-source">${b(e.fullName)}</div>`:"",n,"</div>"].join("")}function ui(e){let t=e.providers??[];return t.length===0?'<div class="empty"><div class="big">\u2205</div><div>This plan declares no providers.</div></div>':(t.some(o=>o.inferred)?'<p class="prov-note">This plan carries no configuration block, so the list was reconstructed from the resources: aliases and provider settings are unavailable.</p>':`<p class="prov-note">Read from the plan's provider blocks. A root can configure several providers, aliased or not, across different clouds \u2014 region and cloud are properties of these blocks, never of the directory.</p>`)+t.map(ci).join("")}function pi(e){return`<div class="stats">${Je.filter(r=>r!=="read"||e.read>0).map(r=>{let n=e[r];return[`<div class="stat stat-${r}${n===0?" is-zero":""}">`,`<span class="glyph">${b(le[r])}</span>`,`<b>${n}</b>`,`<span>${b(Ue[r])}</span>`,"</div>"].join("")}).join("")}</div>`}var fi=[["module","Module \u203A type"],["type","Type"],["action","Action"],["flat","Flat"]],gi=[["modules","Modules"],["types","Types"],["resources","Resources"],["attributes","Attributes"]];function Co(e,t,r,n){let o=r.map(([a,s])=>`<button type="button" ${t}="${a}" aria-pressed="${a===n}">${b(s)}</button>`).join("");return`<span class="seg-wrap"><span class="seg-label" aria-hidden="true">${b(e)}</span><span class="seg" role="group" aria-label="${b(e)}">${o}</span></span>`}var Lo=!0;function hi(e,t,r){let n=new Set(t.map(a=>a.action));return['<div class="toolbar">','<input type="search" class="search" placeholder="Filter by address, type or attribute\u2026" aria-label="Filter resources">',`<div class="pills">${Je.filter(a=>e[a]>0&&n.has(a)).map(a=>`<button type="button" class="pill" data-filter="${a}" aria-pressed="false">${b(et[a])}<span class="n">${e[a]}</span></button>`).join("")}</div>`,'<button type="button" class="icon-btn js-expand" data-state="closed">Expand all</button>','<div class="views">',Co("Group by","data-group",fi,"module"),Co("Expand to","data-level",gi,""),`<span class="seg${r?"":" rv-ui"}">`,r?`<button type="button" class="fold-btn js-fold" aria-pressed="${Lo}">Fold repeated changes</button>`:"",'<button type="button" class="fold-btn js-hide-rv rv-ui" aria-pressed="false">Hide reviewed</button></span>',"</div>",r?'<div class="rep-active" role="status" hidden><span class="rep-active-label">Only resources with</span><code class="rep-active-what"></code><button type="button" class="icon-btn js-rep-clear">Clear</button></div>':"","</div>"].join("")}function mi(e){let t=xr.filter(r=>e[r]>0).map(r=>`<span class="c-${r}">${b(le[r])}${e[r]}${F(` ${Ue[r]}`)}</span>`);return t.length===0?"":`<span class="mini">${t.join("")}</span>`}function No(e,t,r,n,o=!1){return['<summary class="grp-sum">','<span class="chev">\u25B6</span>',`<span class="grp-name">${b(e)}</span>`,`<span class="badge">${t}${F(t===1?" resource":" resources")}</span>`,mi(r),n?`<span class="hint">${b(n)}</span>`:"",`<span class="rv-n rv-ui">0 of ${t} reviewed</span>`,o?bi(e):"","</summary>"].join("")}function bi(e){return`<button type="button" class="icon-btn rv-tog rv-mod rv-ui" aria-pressed="false"><span class="rv-bl">Mark module reviewed</span>${F(` ${e}`)}</button>`}function vi(e,t,r){let n=e.members.map(a=>Or(a.res,a.anchor,a.open,!1,t.rows[a.index],!0,!1,r)).join(""),o=e.typeHint===void 0?"":` data-type-hint="${b(e.typeHint)}"`;return[`<details class="grp grp-type" id="${b(e.id)}" data-type="${b(e.type)}"${o}${e.open?" open":""}>`,No(e.type,e.members.length,e.tally,e.hint),`<div class="grp-body">${n}</div>`,"</details>"].join("")}function wi(e,t,r){return[`<details class="grp grp-mod" id="${b(e.id)}"${e.open?" open":""}>`,No(Et(e.module),e.size,e.tally,"",!0),`<div class="grp-body">${e.types.map(n=>vi(n,t,r)).join("")}</div>`,"</details>"].join("")}function yi(e,t){return lt(e.map(r=>({module:r.res.module,p:r}))).map(([r,n])=>{let o=n.map(({p:a})=>Or(a.res,a.anchor,a.open,!0,void 0,!1,!1,t)).join("");return`<div class="module" data-module="${b(r)}"><h3>${b(Et(r))}</h3>${o}</div>`}).join("")}function xi(e){if(e.length===0)return"";let t=e.map(r=>Or(r.res,r.anchor,!1,!0,void 0,!1,!0)).join("");return['<section class="block">',`<h2>Drift detected outside terraform (${e.length})</h2>`,`<div class="module">${t}</div>`,"</section>"].join("")}function ki(e){return e.length<=1?e.join(""):`${e.slice(0,-1).join(", ")} and ${e[e.length-1]}`}function $i(e,t,r){if(ae(e.counts)===0&&e.resources.length===0){let n=[["outputs",e.outputs.length],["drift",e.drift.length],["data-reads",Er(e)]].filter(([,a])=>a>0).map(([a,s])=>`${Po[a]} (${s})`),o=n.length===0?"No changes. Infrastructure matches the configuration.":`No resource changes. See ${ki(n)}.`;return`<div class="empty"><div class="big">\u2713</div><div>${b(o)}</div></div>`}return hi(e.counts,e.resources,t.repeat.patterns.length>0)+Ti(e,t.repeat)+`<div class="tree">${t.groups.map(n=>wi(n,t.repeat,r)).join("")}</div><div class="no-results">No resources match the current filter.</div><div class="rv-empty rv-ui" hidden>Every resource that matches is reviewed and hidden. <button type="button" class="icon-btn js-show-rv">Show reviewed</button></div>`}var To=5;function Si(e,t,r){if(e.length+t.length<=r)return[e,t];let n=Math.floor(r/2);return e.length<=n?[e,D(t,r-e.length)]:t.length<=n?[D(e,r-t.length),t]:[D(e,n),D(t,r-n)]}var Sr=2e4;function Ro(e){let t={path:e.path,segments:[],kind:e.kind,before:e.before,after:e.after,beforeSensitive:!1,afterSensitive:!1,unknown:!1,forcesReplacement:!1},r=e.kind==="add"?"":H(e.before),n=e.kind==="remove"?"":H(e.after),[o,a]=Si(r,n,rt);return{attr:t,line:er(t,o,a," rep-line"),cut:o!==r||a!==n}}function Ai(e,t,r,n){let o=r-n;if(n===0)return`<span class="rep-skip rv-ui">${r===1?"It has":`All ${r} have`} other changes</span>`;let a=o===0?"Mark reviewed":`Mark ${n} of ${r} reviewed`;return[`<button type="button" class="icon-btn rv-tog rv-pat rv-ui" data-rep-mark="${t}" aria-pressed="false">`,`<span class="rv-bl">${a}</span>`,F(` the ${n===1?"resource":`${n} resources`} that only change ${e.path} and other repeated changes`),"</button>",o>0?`<span class="rep-skip rv-ui">${o} ha${o===1?"s":"ve"} other changes</span>`:""].join("")}function Ci(e,{attr:t,line:r,cut:n},o,a,s,i,l){let d="";n&&(d=`<details class="rep-full"><summary>${[e.kind==="add"?void 0:e.before,e.kind==="remove"?void 0:e.after].some(m=>m!==void 0&&H(m,{pretty:!0,expand:!0,exact:!0,maxLength:1/0}).length>Sr)?`First ${Sr} characters`:"Whole value"}</summary>${be(t,!1,Sr,void 0,{exact:!0})}</details>`);let c=i?'<span class="rep-same">differs from a change shown alike</span>':"",u=(f,g)=>`<b>${f}</b> ${g}${f===1?"":"s"}`;return['<div class="rep-row">',`<div class="rep-diff">${r}${c}${d}</div>`,`<span class="rep-n">${u(a,"resource")} \xB7 ${u(s,"module")}</span>`,'<span class="rep-acts">',`<button type="button" class="icon-btn rep-list js-rep-list" data-rep-list="${o}" aria-pressed="false">`,`List${F(` the ${a} resources changing ${e.path}`)}</button>`,Ai(e,o,a,l),"</span>","</div>"].join("")}function Ti(e,t){let r=t.patterns.length;if(r===0)return"";let n=t.patterns.map(({change:l})=>Ro(l)),o=new Map;for(let{line:l}of n)o.set(l,(o.get(l)??0)+1);let a=t.patterns.map(({change:l,members:d},c)=>{let u=n[c]??Ro(l),f=new Set(d.map(h=>e.resources[h]?.module??"")).size,g=d.filter(h=>{let m=e.resources[h];return m!==void 0&&jo(m,t.rows[h])}).length;return Ci(l,u,c,d.length,f,(o.get(u.line)??0)>1,g)}),s=a.length>To+1?To:a.length,i=e.resourcesTruncated?`<p class="rep-cap">Counted over the ${e.resources.length} resources listed here, of ${e.resourcesTruncated.total} in the plan.</p>`:"";return['<details class="rep-card" open>','<summary class="rep-sum">','<span class="chev">\u25B6</span>','<span class="rep-title">Repeated changes</span>',`<span class="badge">${r}${F(r===1?" change":" changes")}</span>`,'<span class="hint">Identical attribute changes, shown once. While Fold repeated changes is on, the cards of updates below leave them out.</span>',"</summary>",`<div class="rep-body">${i}${a.slice(0,s).join("")}`,s<a.length?`<details class="rep-more"><summary>+${a.length-s} more</summary>${a.slice(s).join("")}</details>`:"","</div>","</details>"].join("")}function Er(e){let t=(e.dataReads??[]).length;return t===0?0:Math.max(t,e.counts.read)}function Ri(e,t,r){let n=e.counts.read>t.length?`<div class="banner">Showing ${t.length} of ${e.counts.read} data source reads. Raise <code>max-resources</code> to see the rest.</div>`:"";return['<section class="block">',`<h2>Data source reads (${t.length})</h2>`,'<p class="panel-note">Data sources terraform will read when this plan is applied. Reading a data source changes no infrastructure.</p>',n,yi(t,r),"</section>"].join("")}function Oi(e,t){let r=e.resources.filter(d=>He(d.action)).length,n=r>0&&r<=ti,o=e.resources.map((d,c)=>({module:d.module,res:d,index:c})),a=lt(o).flatMap(([,d])=>d.map(({res:c,index:u})=>({res:c,index:u,anchor:_t(e.slug,c.address,t),open:n&&He(c.action)}))),s=e.drift.map((d,c)=>({res:d,index:c,anchor:_t(`${e.slug}-drift`,d.address,t),open:!1})),i=(e.dataReads??[]).map((d,c)=>({module:d.module,res:d,index:c})),l=Er(e)===0?[]:lt(i).flatMap(([,d])=>d.map(({res:c,index:u})=>({res:c,index:u,anchor:_t(e.slug,c.address,t),open:!1})));return{changes:a,drift:s,reads:l}}function Ei(e,t){return e.map(n=>Oi(n,t)).map((n,o)=>{let a=e[o];return{...n,groups:So(n.changes,s=>_t(a.slug,s,t)),repeat:Gr(a.resources,a.repeated??[])}})}var Ar=3;function _i(e,t,r){return`#${encodeURIComponent(e)}/${t}/${encodeURIComponent(r)}`}function ji(e,t){let r=e.counts.delete+e.counts.replace;if(r===0)return"";let n=t.filter(a=>He(a.res.action)).sort((a,s)=>a.index-s.index),o=n.slice(0,Ar).map(a=>`<a class="risk-link js-jump" href="${b(_i(e.slug,"changes",a.anchor))}">${b(a.res.address)}</a>`);return n.length>Ar&&o.push(`<span class="risk-more">+${n.length-Ar} more</span>`),['<div class="banner danger risk">',`<div class="risk-text"><strong>${r} resource(s) will be destroyed or replaced.</strong> Review the highlighted entries before approving.</div>`,o.length>0?`<div class="risk-list">${o.join('<span class="risk-sep" aria-hidden="true">\xB7</span>')}</div>`:"",n.length>0?`<button type="button" class="icon-btn risk-only js-only-risky">Show only these ${n.length}</button>`:"","</div>"].join("")}function Li(e){return["replace","delete"].filter(t=>e[t]>0).map(t=>`<span class="ol-mark c-${t}">${b(le[t])}${e[t]}${F(` ${Ue[t]}`)}</span>`).join("")}function Oo(e,t,r,n){return`<button type="button" class="ol-link" data-target="${b(e)}"><span class="ol-name">${b(t)}</span>${Li(n)}<span class="ol-rv rv-ui">0<span aria-hidden="true">/</span><span class="sr"> of</span></span><span class="ol-n">${r}${F(r===1?" resource":" resources")}</span><span class="sr rv-ui"> reviewed</span></button>`}function Ni(e,t,r){if(t.length===0)return"";let n=t.map(o=>{let a=Et(o.module),s=o.types.map(i=>`<li>${Oo(i.id,i.type,i.members.length,i.tally)}</li>`).join("");return['<li class="ol-mod">','<div class="ol-row">',`<button type="button" class="ol-toggle" aria-expanded="${o.open}" aria-label="Types in ${b(a)}"><span class="chev">\u25B6</span></button>`,Oo(o.id,a,o.size,o.tally),"</div>",`<ul class="ol-types"${o.open?"":" hidden"}>${s}</ul>`,"</li>"].join("")}).join("");return`<nav class="outline" data-ws="${b(e.slug)}" aria-label="Outline"${r?"":" hidden"}><ul>${n}</ul></nav>`}var Io=["changes","outputs","drift","modules","data-reads","providers"],Po={changes:"Changes",outputs:"Outputs",drift:"Drift",modules:"Modules","data-reads":"Data reads",providers:"Providers"},Cr=(e,t)=>`${e}--tab-${t}`,Tr=(e,t)=>`${e}--panel-${t}`,Rr="main",Ii=["ws-picker","skin-select","theme-toggle",Rr];function Pi(e){let t=new Set(Ii);for(let r of e)for(let n of Io)t.add(Cr(r.slug,n)),t.add(Tr(r.slug,n));return t}function Mi(e,t){return['<div class="rv-head rv-ui">',`<span class="rv-count"><b class="rv-d">0</b> of ${e} reviewed</span>`,'<button type="button" class="icon-btn js-rv-next rv-narrow">Next unreviewed</button>',t>0?'<button type="button" class="icon-btn js-rv-risky rv-narrow">Destructive first</button>':"",'<button type="button" class="icon-btn rv-tog js-rv-plan" aria-pressed="false"><span class="rv-bl">Mark plan reviewed</span></button>','<button type="button" class="link-btn js-rv-reset rv-narrow" disabled>Clear all marks</button>',"</div>"].join("")}function Ui(e,t,r,n,o,a){let s=[];e.directory&&s.push(`<span>dir <code>${b(e.directory)}</code></span>`),e.workspace&&s.push(`<span>workspace <code>${b(e.workspace)}</code></span>`),s.push(`<span>terraform <code>${b(e.terraformVersion)}</code></span>`),s.push(`<span>generated <code>${b(e.generatedAt)}</code></span>`);let i=[];e.errored&&i.push('<div class="banner danger"><strong>This plan errored.</strong> Terraform could not complete planning, so the changes below may be incomplete.</div>'),i.push(ji(e,t.changes)),e.resourcesTruncated&&i.push(`<div class="banner">Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources. Raise <code>max-resources</code> to see the rest.</div>`);let l={changes:{count:ae(e.counts),render:()=>$i(e,t,o)},outputs:{count:e.outputs.length,render:()=>uo(e,r,a)},drift:{count:e.drift.length,render:()=>xi(t.drift)},modules:{count:0,render:()=>""},"data-reads":{count:Er(e),render:()=>Ri(e,t.reads,o)},providers:{count:(e.providers??[]).length,render:()=>ui(e)}},d=Lo&&t.repeat.patterns.length>0,c=Io.filter(x=>x==="changes"||l[x].count>0),u=c.map(x=>{let p=x==="changes";return`<button type="button" class="tab" role="tab" id="${b(Cr(e.slug,x))}" data-tab="${x}" aria-controls="${b(Tr(e.slug,x))}" aria-selected="${p}" tabindex="${p?0:-1}">${b(Po[x])}<span class="tab-sep"> </span><span class="n">${l[x].count}</span></button>`}).join(""),f=l.changes.render(),g=c.map(x=>`<div class="tabpanel${x==="changes"&&d?" fold-rep":""}" role="tabpanel" id="${b(Tr(e.slug,x))}" aria-labelledby="${b(Cr(e.slug,x))}" data-panel="${x}" tabindex="0"${x==="changes"?"":" hidden"}>${x==="changes"?f:l[x].render()}</div>`).join(""),h=t.changes.length>0,m=h?` data-rv-key="${b(fn(n,e.slug,()=>f))}"`:"",w=t.changes.filter(x=>He(x.res.action)).length;return[`<section class="ws" data-ws="${b(e.slug)}" data-filter="all"${m} hidden>`,`<div class="ws-head"><h1>${b(e.label)}</h1>${h?Mi(t.changes.length,w):""}<div class="sub">${s.join("")}</div></div>`,pi(e.counts),i.join(""),`<div class="tabs" role="tablist" aria-label="Plan sections">${u}</div>`,g,"</section>"].join("")}function Bi(e){return['<div class="ws-picker-wrap">','<label for="ws-picker">Workspace</label>',`<select class="ws-picker" id="ws-picker">${e.map(r=>`<option value="${b(r.slug)}">${b(r.label)} \u2014 ${b(de(r.counts))}</option>`).join("")}</select>`,"</div>"].join("")}function Di(e,t){let r=e.map((o,a)=>Ni(o,t[a]?.groups??[],a===0)).join("");return r===""?"":[`<div class="outline-box"${(t[0]?.groups.length??0)===0?" hidden":""}>`,'<div class="ol-head"><h2>Outline</h2><span class="ol-sub">module \u203A type</span></div>','<input type="search" class="ol-filter" placeholder="Filter outline\u2026" aria-label="Filter outline">',r,'<p class="ol-note">Red and purple counts mark groups that destroy or replace.</p>',"</div>"].join("")}function zi(e,t,r){let n=t.changes.length;if(n===0)return"";let o=t.changes.filter(s=>He(s.res.action)).length,a=t.groups.length;return[`<div class="rv-box rv-ui" data-ws="${b(e.slug)}"${r?"":" hidden"}>`,`<div class="rv-top"><h2>Review</h2><span class="rv-count"><b class="rv-d">0</b> of ${n} reviewed</span></div>`,`<progress class="rv-bar" max="${n}" value="0" aria-label="Review progress"></progress>`,`<p class="rv-mods">0 of ${a} module${a===1?"":"s"} fully reviewed</p>`,'<div class="rv-acts">','<button type="button" class="icon-btn js-rv-next">Next unreviewed<span class="kbd kb-hint" aria-hidden="true">n</span></button>',o>0?'<button type="button" class="icon-btn js-rv-risky">Destructive first</button>':"","</div>",'<button type="button" class="icon-btn rv-tog js-rv-plan" aria-pressed="false"><span class="rv-bl">Mark entire plan reviewed</span></button>','<p class="rv-note">',o>0?`Asks to confirm while a destroy or replace is unreviewed (<span class="rv-dn">${o}</span> now). `:"",'<button type="button" class="link-btn js-rv-reset" disabled>Clear all marks</button>',"</p>","</div>"].join("")}function Hi(e,t){let n=e.map((a,s)=>zi(a,t[s],s===0)).join("")+Di(e,t);if(e.length<2)return n===""?"<div></div>":`<aside class="sidebar">${n}</aside>`;let o=e.map(a=>{let s=["create","update","replace","delete"].map(i=>{let l=a.counts[i];return`<span class="${l===0?"zero":`c-${i}`}">${b(le[i])}${l}</span>`}).join("");return[`<button type="button" class="ws-link" data-ws="${b(a.slug)}">`,`<span class="name">${b(a.label)}</span>`,a.directory?`<span class="dir">${b(a.directory)}</span>`:"",`<span class="mini">${s}</span>`,"</button>"].join("")}).join("");return`<aside class="sidebar"><h2>Workspaces (${e.length})</h2><nav aria-label="Workspaces">${o}</nav>${n}</aside>`}function qi(e){let t=e.meta,r=[];if(t.repo&&r.push(`<span>${b(t.repo)}</span>`),t.prNumber){let o=t.repo?Y(`https://github.com/${t.repo}/pull/${t.prNumber}`):void 0,a=`#${t.prNumber}`;r.push(o?`<a href="${b(o)}" rel="noopener noreferrer">${b(a)}</a>`:`<span>${b(a)}</span>`)}t.sha&&r.push(`<code>${b(t.sha.slice(0,7))}</code>`);let n=Y(t.runUrl);return n&&r.push(`<a href="${b(n)}" rel="noopener noreferrer">workflow run</a>`),`<div class="meta">${r.join("")}</div>`}var Fi=[[["j","k"],"next / previous resource"],[["[","]"],"previous / next module"],[["o"],"open or close"],[["v"],"mark reviewed"],[["Shift","v"],"mark module reviewed"],[["n"],"next unreviewed"],[["/"],"filter"]],Vi=[[["j","k"],"next / previous output, in the Outputs tab"]];function Ji(e,t){let n=[...e?Fi:[],...t?Vi:[]].map(([a,s])=>`<li>${a.map(l=>`<span class="kbd">${b(l)}</span>`).join(a[0]==="Shift"?" + ":" / ")} ${b(s)}</li>`).join("");return['<details class="keys kb-ui" open>',"<summary>Keyboard shortcuts</summary>",`<label class="keys-on"><input type="checkbox" class="js-keys" checked>Single-key shortcuts in ${e&&t?"the Changes and Outputs tabs":e?"the Changes tab":"the Outputs tab"}</label>`,`<ul class="keys-list">${n}</ul>`,"</details>",e?'<div class="sr rv-live rv-ui" role="status"></div>':""].join("")}function Eo(e){return`'sha256-${ei("sha256").update(e,"utf8").digest("base64")}'`}var Wi=["default-src 'none'",`script-src ${Eo(wr)}`,`style-src ${Eo($r)}`,"img-src data:","base-uri 'none'","form-action 'none'"].join("; ");function Mo(e,t={}){let r=t.title??"Terraform plan",n=e.workspaces.length>1,o=t.theme??wt,a=Pi(e.workspaces),s=Ei(e.workspaces,a),i=e.workspaces.map(h=>no(h,a)),l=Ze.map(h=>`<option value="${b(h)}"${h===o?" selected":""}>${b(mn[h])}</option>`).join(""),d=zn(),c=e.workspaces.filter(h=>h.outputs.length>0).length,u=ao(c),f=s.some(h=>h.changes.length>0),g=c>0;return["<!doctype html>",`<html lang="en" data-theme="light" data-skin="${b(o)}">`,"<head>",'<meta charset="utf-8">',`<meta http-equiv="Content-Security-Policy" content="${b(Wi)}">`,'<meta name="referrer" content="no-referrer">','<meta name="viewport" content="width=device-width, initial-scale=1">','<meta name="robots" content="noindex, nofollow">',`<title>${b(r)}</title>`,`<link rel="icon" href="data:image/svg+xml,${ri}">`,`<style>${$r}</style>`,"</head>","<body>",`<a class="skip-link" href="#${Rr}">Skip to changes</a>`,'<header class="topbar">',`<div class="brand"><span class="mark">\u25C8</span><span>${b(r)}</span></div>`,qi(e),'<div class="spacer"></div>','<div class="controls">',`<select class="icon-btn" id="skin-select" aria-label="Colour theme">${l}</select>`,'<button type="button" class="icon-btn" id="theme-toggle">\u263E Dark</button>',"</div>","</header>",'<div class="app">',Hi(e.workspaces,s),`<main id="${Rr}" tabindex="-1">${n?Bi(e.workspaces):""}${e.workspaces.map((h,m)=>Ui(h,s[m],i[m],e.meta??{},d,u)).join("")}${f||g?Ji(f,g):""}</main>`,"</div>",`<footer>Generated by <strong>tf-diff-viz</strong>${t.version?` ${b(t.version)}`:""} \xB7 ${b(e.generatedAt)} \xB7 sensitive values are redacted before this file is written.</footer>`,`<script>${wr}</script>`,"</body>","</html>"].join(`
`)}function _r(e){return e instanceof Error?e.message:String(e)}async function Ki(e){let{octokit:t,owner:r,repo:n,headSha:o,name:a}=e;return(await t.request("GET",["repos",r,n,"commits",o,"check-runs"],{query:{check_name:a,per_page:100}})).check_runs?.[0]?.id}async function Uo(e){let{octokit:t,owner:r,repo:n,headSha:o,name:a,conclusion:s,title:i,summary:l,text:d,detailsUrl:c}=e,u={title:i,summary:l,...d?{text:d}:{}},f={conclusion:s,status:"completed",completed_at:new Date().toISOString(),output:u,...c?{details_url:c}:{}},g=async()=>{let h=await t.request("POST",["repos",r,n,"check-runs"],{body:{...f,name:a,head_sha:o}});return{id:h.id,url:h.html_url??void 0,action:"created"}};try{let h=await Ki(e);if(h!==void 0)try{let m=await t.request("PATCH",["repos",r,n,"check-runs",h],{body:f});return{id:m.id,url:m.html_url??void 0,action:"updated"}}catch(m){return Ne(`Updating check run ${h} failed, creating a new one: ${_r(m)}`),await g()}return await g()}catch(h){let m=_r(h);return m.includes("Resource not accessible")?ue(`Could not publish the check run "${a}". Grant \`checks: write\` to the job, or set \`check: false\`. Pull requests from forks cannot create checks with the default token; see the workflow_run recipe in the docs.`):ue(`Could not publish the check run "${a}": ${m}`),{action:"failed"}}}import{readFileSync as Gi}from"node:fs";var dt;function Bo(){if(dt)return dt;dt={};let e=process.env.GITHUB_EVENT_PATH;if(e)try{let t=JSON.parse(Gi(e,"utf8"));typeof t=="object"&&t!==null&&!Array.isArray(t)&&(dt=t)}catch{}return dt}function Do(){let e=Bo().pull_request;return typeof e=="object"&&e!==null?e:void 0}function Yi(){let e=Do();if(e?.number)return e.number;let t=Bo().issue;if(t?.pull_request!==void 0&&t.number)return t.number}function Xi(){let e=process.env.GITHUB_REPOSITORY??"",[t,r,...n]=e.split("/");if(!t||!r||n.length>0)throw new Error("GITHUB_REPOSITORY is missing or malformed; this action must run inside a GitHub workflow.");return{owner:t,repo:r}}function zo(e={}){let t=process.env.GITHUB_SERVER_URL||"https://github.com",{owner:r,repo:n}=Xi(),o=`${r}/${n}`,a=Do(),s=process.env.GITHUB_RUN_ID,i={owner:r,repo:n,slug:o,headSha:e.headSha||a?.head?.sha||process.env.GITHUB_SHA||"",serverUrl:t},l=e.prNumber??Yi();l&&(i.prNumber=l);let d=a?.head?.ref||process.env.GITHUB_REF;d&&(i.ref=d),s&&(i.runId=s,i.runUrl=`${t}/${o}/actions/runs/${s}`);let c=process.env.GITHUB_ACTOR;return c&&(i.actor=c),i}function qe(e,t){let r=ye(e).trim().toLowerCase();if(r==="")return t;if(["true","yes","on","1"].includes(r))return!0;if(["false","no","off","0"].includes(r))return!1;throw new Error(`Input "${e}" must be a boolean, got "${r}".`)}function jt(e,t){let r=ye(e).trim();if(r==="")return t;let n=Number(r);if(!Number.isFinite(n)||n<0)throw new Error(`Input "${e}" must be a non-negative number, got "${r}".`);return n}function W(e,t=""){let r=ye(e).trim();return r===""?t:r}function Ho(e="github-token"){let t=ye(e).trim();return t===""?void 0:t}function Lt(e){return e instanceof Error?e.stack||e.message:String(e)}import{spawn as Qi}from"node:child_process";function qo(e,t,r={}){return new Promise(n=>{let o=[],a=[],s=!1,i=(d,c="")=>{s||(s=!0,n({code:d,stdout:Buffer.concat(o),stderr:Buffer.concat(a).toString("utf8")+c}))},l=Qi(e,[...t],{cwd:r.cwd,shell:!1,windowsHide:!0,stdio:["ignore","pipe","pipe"]});l.stdout.on("data",d=>o.push(d)),l.stderr.on("data",d=>a.push(d)),l.on("error",d=>i(-1,d.message)),l.on("close",d=>i(d??-1))})}import{readFile as Zi}from"node:fs/promises";import{basename as el}from"node:path";async function Fo(e,t={}){let r=await Zi(e).catch(o=>{throw o.code==="ENOENT"?new Error(`Plan file not found: ${e}. Did the plan step run, and does the path match?`):o});if(!(r.length>=2&&r[0]===80&&r[1]===75)){let o=r.toString("utf8");try{return JSON.parse(o)}catch(a){let s=o.trimStart().startsWith("Terraform")?" The file looks like human-readable plan output; use `terraform show -json` instead of `terraform show`.":"";throw new Error(`Could not parse ${e} as JSON.${s} ${a.message}`)}}return Re(`${el(e)} is a binary plan file, converting with terraform show -json.`),tl(e,t)}async function tl(e,t){let r=t.terraformBin||"terraform",{code:n,stdout:o,stderr:a}=await qo(r,["show","-json",e],{cwd:t.workingDirectory||process.cwd()});if(n!==0)throw new Error(`\`${r} show -json ${e}\` exited with ${n}. The working directory must be initialised with the same backend and providers that produced the plan.
${a.trim()}`);let s=o.toString("utf8");try{return JSON.parse(s)}catch(i){throw new Error(`terraform produced output that is not valid JSON: ${i.message}`)}}async function Vo(e){if(!process.env.GITHUB_STEP_SUMMARY){Ne("GITHUB_STEP_SUMMARY is not set; skipping the job summary.");return}try{Nr(e)}catch(t){ue(`Could not write the job summary: ${Lt(t)}`)}}var Wo="tf-diff-viz.json",jr="index.html";function al(e="repeat-threshold"){return Fr(ye(e),`Input "${e}"`)}function sl(e,t){let{counts:r}=e;z("slug",e.slug),z("label",e.label),z("out-dir",t),z("report-file",ct(t,jr)),z("model-file",ct(t,Wo)),z("create",r.create),z("update",r.update),z("delete",r.delete),z("replace",r.replace),z("read",r.read),z("total",ae(r)),z("destructive",se(r)),z("has-changes",ae(r)>0),z("errored",e.errored),z("summary",de(r))}async function il(){let e=ye("plan",{required:!0}),t=W("working-directory"),r=ol(W("out-dir","tf-diff-viz-report")),n=ln(W("fail-on")),o=zo({prNumber:jt("pr-number",0)||void 0,headSha:W("head-sha")||void 0}),a=W("label")||W("workspace")||t||nl(process.cwd());Re(`Reading plan ${e} for "${a}".`);let s=await Fo(e,{workingDirectory:t||void 0,terraformBin:W("terraform-bin")||void 0}),i=an(s,{label:a,slug:W("slug")||ut(a),directory:t||void 0,workspace:W("workspace")||void 0,includeDataSources:qe("include-data-sources",!1),includeDrift:qe("include-drift",!0),maxAttrsPerResource:jt("max-attributes",500),maxResources:jt("max-resources",2e3),repeatThreshold:al(),meta:{repo:o.slug,sha:o.headSha,...o.ref?{ref:o.ref}:{},...o.prNumber?{prNumber:o.prNumber}:{},...o.runId?{runId:o.runId}:{},...o.runUrl?{runUrl:o.runUrl}:{},...o.actor?{actor:o.actor}:{}}}),l=W("report-url");l&&(i.reportUrl=l),Re(`${i.label}: ${de(i.counts)}.`);let d={schema:i.schema,generatedAt:i.generatedAt,workspaces:[i],counts:Pr(We(),i.counts),meta:i.meta},c=W("title","Terraform plan"),u=bn(W("theme"));await rl(r,{recursive:!0}),await Jo(ct(r,Wo),`${JSON.stringify(i,null,2)}
`,"utf8"),await Jo(ct(r,jr),Mo(d,{title:`${c} \u2014 ${i.label}`,theme:u}),"utf8"),Re(`Wrote ${ct(r,jr)}`),qe("job-summary",!0)&&await Vo(bo(d,{title:c,...o.runUrl?{runUrl:o.runUrl}:{}}));let f=dn(i.counts,i.errored,n);if(qe("check",!0)){let g=Ho();if(!g)ue("`check` is enabled but no `github-token` was provided; skipping the check run.");else{let h=W("check-name")||`terraform plan (${i.label})`,m=vo(i),w=await Uo({octokit:Ir(g),owner:o.owner,repo:o.repo,headSha:o.headSha,name:h,conclusion:f.conclusion,title:m.title,summary:m.summary,text:m.text,detailsUrl:i.reportUrl||o.runUrl||""});w.url&&(Re(`Check run ${w.action}: ${w.url}`),z("check-url",w.url))}}sl(i,r),f.conclusion==="failure"&&qe("fail-step",!0)?It(f.reason):f.conclusion==="failure"&&ue(f.reason)}il().catch(e=>{It(Lt(e))});
