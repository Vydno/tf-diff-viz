import{randomUUID as Cr}from"node:crypto";import{appendFileSync as tt}from"node:fs";import{EOL as F}from"node:os";function Ar(e){return e.replace(/%/g,"%25").replace(/\r/g,"%0D").replace(/\n/g,"%0A")}function Tr(e){return e.replace(/^[ \t]*::/gm,t=>` ${t}`)}function Se(e,t){process.stdout.write(`::${e}::${Ar(t)}${F}`)}function j(e,t={}){let r=(process.env[`INPUT_${e.replace(/ /g,"_").toUpperCase()}`]??"").trim();if(t.required&&r==="")throw new Error(`Input required and not supplied: ${e}`);return r}function H(e){process.stdout.write(Tr(e)+F)}function B(e){Se("debug",e)}function L(e){Se("warning",e)}function Rr(e){Se("error",e)}function _e(e){process.exitCode=1,Rr(e)}function Sr(e,t,r){let n=`tfdv_${Cr()}`;if(t.includes(n)||r.includes(n))throw new Error("Refusing to write a value that contains the output delimiter.");if(/[\r\n]/.test(t))throw new Error(`Invalid output name: ${JSON.stringify(t)}`);tt(e,`${t}<<${n}${F}${r}${F}${n}${F}`,"utf8")}function k(e,t){let r=process.env.GITHUB_OUTPUT;if(!r){B(`GITHUB_OUTPUT is not set; dropping output "${e}".`);return}let n=typeof t=="string"?t:t==null?"":JSON.stringify(t);Sr(r,e,n)}function rt(e){let t=process.env.GITHUB_STEP_SUMMARY;if(!t)throw new Error("GITHUB_STEP_SUMMARY is not set.");tt(t,e.endsWith(`
`)?e:`${e}${F}`,"utf8")}var _r="https://api.github.com",Or="2022-11-28";var X=class extends Error{constructor(r,n){super(r);this.status=n;this.name="GitHubApiError"}status};function Er(e){let t;try{t=new URL(e)}catch{throw new Error(`GITHUB_API_URL is not a valid URL: ${e}`)}let r=t.hostname==="localhost"||t.hostname==="127.0.0.1";if(t.protocol!=="https:"&&!(t.protocol==="http:"&&r))throw new Error(`Refusing to send a token to a non-HTTPS API URL: ${t.origin}`);if(t.username||t.password)throw new Error("GITHUB_API_URL must not contain credentials.");return`${t.origin}${t.pathname.replace(/\/+$/,"")}`}var Oe=class{#e;#t;constructor(t,r=process.env.GITHUB_API_URL||_r){if(/[\r\n]/.test(t))throw new Error("The GitHub token contains a line break.");this.#e=t,this.#t=Er(r)}async request(t,r,n={}){let o=r.map(c=>encodeURIComponent(String(c))).join("/"),a=new URL(`${this.#t}/${o}`);for(let[c,p]of Object.entries(n.query??{}))p!==void 0&&a.searchParams.set(c,String(p));let l={accept:"application/vnd.github+json",authorization:`Bearer ${this.#e}`,"user-agent":"tf-diff-viz","x-github-api-version":Or},i={method:t,headers:l,redirect:"error",signal:AbortSignal.timeout(3e4)};n.body!==void 0&&(l["content-type"]="application/json",i.body=JSON.stringify(n.body));let d;try{d=await fetch(a,i)}catch(c){let p=c instanceof Error?c.message:String(c);throw new X(`${t} /${o} failed: ${p}`,0)}let s=await d.text();if(!d.ok){let c=d.statusText;try{let p=JSON.parse(s);typeof p.message=="string"&&(c=p.message)}catch{}throw new X(`${t} /${o} returned ${d.status}: ${c}`,d.status)}if(s!=="")try{return JSON.parse(s)}catch{throw new X(`${t} /${o} returned a body that is not JSON.`,d.status)}}async*paginate(t,r={},n=100){for(let o=1;o<=100;o++){let a=await this.request("GET",t,{query:{...r,per_page:n,page:o}});if(!Array.isArray(a)||(yield a,a.length<n))return}}};function nt(e){return new Oe(e)}import{mkdir as Co,writeFile as xr}from"node:fs/promises";import{basename as Ao,join as ie,resolve as To}from"node:path";function $(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}function W(e,t){if(e===t)return!0;if(e===null||t===null||e===void 0||t===void 0||typeof e!=typeof t)return!1;if(Array.isArray(e)||Array.isArray(t))return!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length?!1:e.every((r,n)=>W(r,t[n]));if(typeof e=="object"){let r=e,n=t,o=Object.keys(r),a=Object.keys(n);return o.length!==a.length?!1:o.every(l=>Object.hasOwn(n,l)&&W(r[l],n[l]))}return!1}var Ir=/^[A-Za-z_][A-Za-z0-9_]*$/;function ue(e){let t="";for(let r of e)typeof r=="number"?t+=`[${r}]`:Ir.test(r)?t+=t===""?r:`.${r}`:t+=`[${JSON.stringify(r)}]`;return t}function pe(e){return e.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80)||"workspace"}function T(e){if(typeof e!="string"||e.length>2048)return;let t;try{t=new URL(e.trim())}catch{return}if(!(t.protocol!=="https:"&&t.protocol!=="http:")&&!(t.username||t.password))return t.href.replace(/[()<>[\]\s"'`]/g,r=>encodeURIComponent(r).replace(/[()']/g,n=>`%${n.charCodeAt(0).toString(16).toUpperCase()}`))}function ot(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function at(e){return e.replace(/\|/g,"\\|").replace(/\r?\n/g," ")}function R(e,t){return e.length<=t?e:`${e.slice(0,Math.max(0,t-1))}\u2026`}var Lr=12,Pr=500;function P(e,t){return e===!0?!0:e===!1||e===null||e===void 0?!1:Array.isArray(e)?typeof t=="number"?e[t]??!1:!1:$(e)&&Object.hasOwn(e,String(t))?e[String(t)]:!1}var Nr=64;function U(e,t=0){return e===!0?!0:e===!1||e===null||e===void 0?!1:t>=Nr?!0:Array.isArray(e)?e.some(r=>U(r,t+1)):$(e)?Object.values(e).some(r=>U(r,t+1)):!1}function st(e){return $(e)||Array.isArray(e)}function jr(e,t){let r=e===void 0,n=t===void 0;return r&&!n?"add":!r&&n?"remove":"update"}function Ur(e,t){return t.some(r=>{if(r.length===0)return!1;let n=Math.min(r.length,e.length);for(let o=0;o<n;o++)if(String(r[o])!==String(e[o]))return!1;return!0})}function it(e,t,r,n,o,a={}){let l=a.replacePaths??[],i=a.maxDepth??Lr,d=a.maxAttrs??Pr,s=[],c=!1,p=(b,y,w,C,E,I,Y)=>{if(s.length>=d){c=!0;return}let le=U(I),ce=U(Y),$e=!C&&U(E);s.push({path:ue(b),segments:[...b],kind:C?y===void 0?"add":"update":jr(y,w),before:le?void 0:y,after:ce||C?void 0:w,beforeSensitive:le,afterSensitive:ce,unknown:C,...$e?{partlyUnknown:!0}:{},forcesReplacement:Ur(b,l)})},f=(b,y,w,C,E,I,Y)=>{if(c)return;let le=C===!0,ce=E===!0,$e=I===!0;if(le){p(b,y,w,!0,C,E,I);return}if(ce||$e){W(y,w)||p(b,y,w,!1,C,E,I);return}if(!st(y)&&!st(w)||Y>=i){W(y,w)||p(b,y,w,!1,C,E,I);return}let Ce=Array.isArray(y),Ae=Array.isArray(w),Te=$(y),Re=$(w),kr=(Ce||y==null)&&(Ae||w==null)&&(Ce||Ae),$r=(Te||y==null)&&(Re||w==null)&&(Te||Re);if(kr){let D=Ce?y:[],z=Ae?w:[],de=Math.max(D.length,z.length);for(let x=0;x<de;x++){if(c)return;f([...b,x],x<D.length?D[x]:void 0,x<z.length?z[x]:void 0,P(C,x),P(E,x),P(I,x),Y+1)}return}if($r){let D=Te?y:{},z=Re?w:{},de=new Set([...Object.keys(D),...Object.keys(z)]);if($(C))for(let x of Object.keys(C))de.add(x);for(let x of[...de].sort()){if(c)return;f([...b,x],Object.hasOwn(D,x)?D[x]:void 0,Object.hasOwn(z,x)?z[x]:void 0,P(C,x),P(E,x),P(I,x),Y+1)}return}W(y,w)||p(b,y,w,!1,C,E,I)},g=$(e)?e:{},m=$(t)?t:{},h=new Set([...Object.keys(g),...Object.keys(m)]);if($(r))for(let b of Object.keys(r))h.add(b);let v=0;for(let b of[...h].sort()){let y=s.length;f([b],Object.hasOwn(g,b)?g[b]:void 0,Object.hasOwn(m,b)?m[b]:void 0,P(r,b),P(n,b),P(o,b),1),s.length===y&&!c&&v++}return{attrs:s,unchangedCount:v,truncated:c}}var Mr=/(secret|password|passwd|token|credential|private|auth|api[_-]?key|access[_-]?key|client[_-]?secret|session|signature|certificate)/i,Dr=200;function zr(e,t){if(Mr.test(e))return{name:e,redacted:!0,computed:!1};if($(t)){let r=t;if(Object.hasOwn(r,"constant_value")){let n=r.constant_value,o=typeof n=="string"?n:JSON.stringify(n);return o!==void 0&&o.length>Dr?{name:e,redacted:!1,computed:!0}:{name:e,redacted:!1,computed:!1,value:n??null}}if(Array.isArray(r.references)&&r.references.length>0)return{name:e,redacted:!1,computed:!0,references:r.references}}return{name:e,redacted:!1,computed:!0}}function lt(e,t,r){if(e){for(let n of e.resources??[])!n.address||!n.provider_config_key||r.set(`${t}${n.address}`,n.provider_config_key);for(let[n,o]of Object.entries(e.module_calls??{}))lt(o?.module,`${t}module.${n}.`,r)}}function Hr(e){return e.replace(/\[[^\]]*\]$/,"")}function qr(e,t){return t?`${e}.${t}`:e}function ct(e,t){let r=$(e)?e:{},n=r.provider_config??{},o=t,a=new Map;for(let[d,s]of Object.entries(n)){let c=s.name??d.split(":").pop()?.split(".")[0]??d,p={key:d,name:c,label:qr(c,s.alias),fullName:s.full_name??"",module:s.module_address??"",settings:Object.entries(s.expressions??{}).map(([f,g])=>zr(f,g)).sort((f,g)=>f.name.localeCompare(g.name)),resourceCount:0,changeCount:0,inferred:!1};s.alias&&(p.alias=s.alias),s.version_constraint&&(p.versionConstraint=s.version_constraint),a.set(d,p)}let l=new Map;lt(r.root_module,"",l);let i=d=>{for(let[s,c]of a)if(c.name===d&&!c.alias&&c.module==="")return s;for(let[s,c]of a)if(c.name===d)return s};for(let d of o){let s=d.address;if(!s)continue;let c=(d.provider_name??"").split("/").pop()??"",p=l.get(Hr(s)),f=p&&a.has(p)?p:void 0;f??=i(c),f===void 0&&(f=c||"(unknown)",a.has(f)||a.set(f,{key:f,name:c||"(unknown)",label:c||"(unknown)",fullName:d.provider_name??"",module:"",settings:[],resourceCount:0,changeCount:0,inferred:!0}));let g=a.get(f);!g.fullName&&d.provider_name&&(g.fullName=d.provider_name),g.resourceCount+=1;let m=d.change?.actions??[];m.length===0||m.length===1&&m[0]==="no-op"||(g.changeCount+=1)}return[...a.values()].sort((d,s)=>s.changeCount-d.changeCount||d.module.localeCompare(s.module)||d.label.localeCompare(s.label))}import{createHash as Fr}from"node:crypto";var ge=5,Q=2,Ee=1e6,pt=50,Br=500,Gr=100,Wr=64,Jr=256;function ft(e,t){let r=(e??"").trim();if(r==="")return ge;let n=/^\d{1,16}$/.test(r)?Number(r):NaN;if(n===0||n>=Q&&n<=Ee)return n;throw new Error(`${t} must be 0 (off) or a whole number from ${Q} to ${Ee}, got "${e??""}".`)}function gt(e){return e===0?0:typeof e=="number"&&Number.isSafeInteger(e)&&e>=Q&&e<=Ee?e:ge}function fe(e,t=0){if(t>=Wr)return;if(e===null||typeof e!="object")return JSON.stringify(e);let r=[];if(Array.isArray(e)){for(let n of e){let o=fe(n??null,t+1);if(o===void 0)return;r.push(o)}return`[${r.join(",")}]`}for(let n of Object.keys(e).sort()){let o=e[n];if(o===void 0)continue;let a=fe(o,t+1);if(a===void 0)return;r.push(`${JSON.stringify(n)}:${a}`)}return`{${r.join(",")}}`}var dt="-";function Ie(e){let t=e.before===void 0?dt:fe(e.before),r=e.after===void 0?dt:fe(e.after);if(t===void 0||r===void 0)return;let n=`${JSON.stringify(e.path)}${e.kind}
${t}
${r}`;return n.length<=Jr?`=${n}`:`#${Fr("sha256").update(n,"utf8").digest("base64")}`}function ht(e){return e.action==="update"||e.action==="replace"}function mt(e){return!e.beforeSensitive&&!e.afterSensitive&&!e.unknown&&e.partlyUnknown!==!0&&!e.forcesReplacement}function Le(e,t){return e<t?-1:e>t?1:0}function ut(e,t){for(let r=0;r<e.length;r++){let n=e[r];if(ht(n))for(let o of n.attrs)mt(o)&&t(r,o)}}function bt(e,t){if(!(t>=Q))return[];let r=new Map;ut(e,(a,l)=>{let i=r.get(l.path);i?i.last!==a&&(i.count+=1,i.last=a):r.set(l.path,{count:1,last:a})});let n=new Map;ut(e,(a,l)=>{if((r.get(l.path)?.count??0)<t)return;let i=Ie(l);if(i===void 0)return;let d=n.get(i);d?d.members[d.members.length-1]!==a&&d.members.push(a):n.set(i,{attr:l,members:[a]})});let o=[];for(let a of n.values())a.members.length>=t&&o.push(a);return o.sort((a,l)=>l.members.length-a.members.length||Le(a.attr.path,l.attr.path)||Le(a.attr.kind,l.attr.kind)||a.members[0]-l.members[0]),o.slice(0,pt).map(a=>Vr(a,e))}function Vr(e,t){let r=new Set;for(let n of e.members)r.add(t[n].module);return{path:e.attr.path,kind:e.attr.kind,before:e.attr.before,after:e.attr.after,addresses:e.members.slice(0,Br).map(n=>t[n].address),modules:[...r].sort(Le).slice(0,Gr),resourceCount:e.members.length,moduleCount:r.size}}function vt(e,t){let r=new Map,n=new Set,o=t.slice(0,pt);o.forEach((s,c)=>{let p=Ie(s);p===void 0||r.has(p)||(r.set(p,c),n.add(s.path))});let a=o.map(()=>[]),l=[];for(let s=0;s<e.length;s++){let c=e[s],p;ht(c)&&c.attrs.forEach((f,g)=>{if(!n.has(f.path)||!mt(f))return;let m=Ie(f),h=m===void 0?void 0:r.get(m);if(h===void 0)return;p??=new Array(c.attrs.length).fill(-1),p[g]=h;let v=a[h];v[v.length-1]!==s&&v.push(s)}),l.push(p)}let i=new Map,d=[];return o.forEach((s,c)=>{let p=a[c];p.length<Q||(i.set(c,d.length),d.push({change:s,members:p}))}),{patterns:d,rows:l.map(s=>{if(!s)return;let c=s.map(p=>i.get(p)??-1);return c.some(p=>p>=0)?c:void 0})}}var Z=["create","update","replace","delete","forget","read"];function ee(){return{create:0,update:0,replace:0,delete:0,forget:0,read:0,"no-op":0}}function yt(e,t){let r=ee();for(let n of Object.keys(r))r[n]=e[n]+t[n];return r}function S(e){return e.create+e.update+e.replace+e.delete+e.forget}function _(e){return e.delete+e.replace}var te=class extends Error{};function $t(e){let t=e??[];if(t.length===0||t.length===1&&t[0]==="no-op")return{action:"no-op",createBeforeDestroy:!1};if(t.length===1){let o=t[0];if(o==="create"||o==="read"||o==="update"||o==="delete"||o==="forget")return{action:o,createBeforeDestroy:!1}}let r=t.includes("create"),n=t.includes("delete");return r&&n?{action:"replace",createBeforeDestroy:t[0]==="create"}:n?{action:"delete",createBeforeDestroy:!1}:r?{action:"create",createBeforeDestroy:!1}:t.includes("forget")?{action:"forget",createBeforeDestroy:!1}:{action:"update",createBeforeDestroy:!1}}function Yr(e){if(!e)return"";let t=e.split("/");return t[t.length-1]??""}function xt(e,t){let r=e.change??{},{action:n,createBeforeDestroy:o}=$t(r.actions),{attrs:a,unchangedCount:l,truncated:i}=it(r.before,r.after,r.after_unknown,r.before_sensitive,r.after_sensitive,{replacePaths:r.replace_paths??[],maxAttrs:t}),d=e.module_address??"",s={address:e.address??"(unknown)",module:d,type:e.type??"",name:e.name??"",mode:e.mode==="data"?"data":"managed",provider:Yr(e.provider_name),action:n,createBeforeDestroy:o,attrs:a,unchangedCount:l,attrsTruncated:i,forcesReplacementPaths:a.filter(c=>c.forcesReplacement).map(c=>c.path)};return e.index!==void 0&&(s.index=e.index),e.action_reason&&(s.actionReason=e.action_reason),e.previous_address&&e.previous_address!==e.address&&(s.previousAddress=e.previous_address),r.importing?.id&&(s.importId=r.importing.id),e.deposed&&(s.deposed=e.deposed),s}function Xr(e,t){let{action:r}=$t(t.actions),n=U(t.before_sensitive)||U(t.after_sensitive),o=t.after_unknown===!0;return{name:e,action:r,before:n?void 0:t.before,after:n||o?void 0:t.after,sensitive:n,unknown:o}}var wt={delete:0,replace:1,forget:2,update:3,create:4,read:5,"no-op":6};function kt(e,t){let r=wt[e.action]-wt[t.action];return r!==0?r:e.address.localeCompare(t.address)}function Ct(e,t){if(!$(e))throw new te("Plan JSON root is not an object.");let r=e;if(!Array.isArray(r.resource_changes))throw r.values!==void 0?new te("This file looks like terraform state, not a plan. Run `terraform show -json <planfile>` against a saved plan (`terraform plan -out=tfplan`), not `terraform show -json` with no argument."):new te("Plan JSON has no `resource_changes` array. Expected the output of `terraform show -json <planfile>`.");let n=t.maxAttrsPerResource??500,o=t.maxResources??2e3,a=t.includeDataSources??!1,l=gt(t.repeatThreshold??ge),i=ee(),d=[],s=[];for(let v of r.resource_changes){let b=xt(v,n);i[b.action]+=1,b.action!=="no-op"&&(b.mode==="data"||b.action==="read"?s.push(b):d.push(b))}d.sort(kt),s.sort(kt);let c=d.slice(0,o),p=s.slice(0,o),f=[];if((t.includeDrift??!0)&&Array.isArray(r.resource_drift))for(let v of r.resource_drift){let b=xt(v,n);b.action!=="no-op"&&f.push(b)}let g=[];if($(r.output_changes)){for(let[v,b]of Object.entries(r.output_changes)){let y=Xr(v,b);y.action!=="no-op"&&g.push(y)}g.sort((v,b)=>v.name.localeCompare(b.name))}let m=(t.now??(()=>new Date))(),h={schema:2,label:t.label,slug:t.slug??pe(t.label),terraformVersion:r.terraform_version??"unknown",formatVersion:r.format_version??"unknown",generatedAt:m.toISOString(),errored:r.errored===!0,counts:i,resources:c,dataReads:p,repeated:bt(c,l),repeatThreshold:l,drift:f,outputs:g,providers:ct(r.configuration,r.resource_changes),meta:t.meta??{}};return a&&(h.dataReadsInMarkdown=!0),t.directory&&(h.directory=t.directory),t.workspace&&(h.workspace=t.workspace),r.timestamp&&(h.planTimestamp=r.timestamp),d.length>c.length&&(h.resourcesTruncated={shown:c.length,total:d.length}),h}var At=["none","error","destroy","changes"];function Tt(e){let t=(e??"").trim().toLowerCase();if(t==="")return"error";if(At.includes(t))return t;throw new Error(`Invalid fail-on value "${e}". Expected one of: ${At.join(", ")}.`)}function Rt(e,t,r){if(r==="none")return{conclusion:"success",reason:"fail-on is set to none, so this check never fails."};if(t)return{conclusion:"failure",reason:"Terraform reported an error while planning."};let n=_(e),o=S(e);return r==="destroy"&&n>0?{conclusion:"failure",reason:`${n} resource(s) would be destroyed or replaced and fail-on is set to destroy.`}:r==="changes"&&o>0?{conclusion:"failure",reason:`${o} resource(s) would change and fail-on is set to changes.`}:{conclusion:"success",reason:"No condition matched the configured fail-on policy."}}import{createHash as Sn}from"node:crypto";var re=["terraform","github","aws"],he="terraform",Ot={terraform:"Terraform",github:"GitHub",aws:"AWS"};function Et(e){let t=(e??"").trim().toLowerCase();if(t==="")return he;if(re.includes(t))return t;throw new Error(`Invalid theme "${e}". Expected one of: ${re.join(", ")}.`)}var It='ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',Lt='-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif',Pt={"font-ui":Lt,"font-mono":It,bg:"#ffffff","bg-sunken":"#fafafa",surface:"#ffffff","surface-alt":"#f1f2f3",border:"#dedfe3","border-strong":"#b1b2b7",text:"#0c0c0e","text-muted":"#3b3d45","text-faint":"#656a76",accent:"#1060ff","accent-contrast":"#ffffff",focus:"#1060ff",link:"#1060ff",create:"#00781e",update:"#9e4b00",delete:"#c00005",replace:"#911ced",read:"#0c56e9",forget:"#656a76","create-bg":"#f2fbf6","update-bg":"#fff9e8","delete-bg":"#fff5f5","replace-bg":"#f9f2ff","read-bg":"#f2f8ff","forget-bg":"#f1f2f3","topbar-bg":"#0c0c0e","topbar-text":"#efeff1","topbar-muted":"#b2b6bd","topbar-border":"#3b3d45","topbar-link":"#8ac5ff",mark:"#a067da",shadow:"0 1px 1px rgba(101, 106, 118, 0.05), 0 2px 2px rgba(101, 106, 118, 0.05)",radius:"6px","radius-sm":"5px","radius-btn":"5px"},Qr={...Pt,bg:"#15181e","bg-sunken":"#0d0e12",surface:"#15181e","surface-alt":"#1e2128",border:"#373a42","border-strong":"#656a76",text:"#efeff1","text-muted":"#c2c5cb","text-faint":"#8c909c",accent:"#2b89ff",focus:"#2b89ff",link:"#6aa9ff",create:"#4cc45a",update:"#f0a030",delete:"#ff6b70",replace:"#c18bff",read:"#6aa9ff",forget:"#8c909c","create-bg":"rgba(76, 196, 90, 0.12)","update-bg":"rgba(240, 160, 48, 0.12)","delete-bg":"rgba(255, 107, 112, 0.12)","replace-bg":"rgba(193, 139, 255, 0.12)","read-bg":"rgba(106, 169, 255, 0.12)","forget-bg":"rgba(140, 144, 156, 0.16)","topbar-bg":"#000000","topbar-border":"#373a42","topbar-link":"#6aa9ff",shadow:"0 1px 2px rgba(0, 0, 0, 0.5)"},Nt={"font-ui":Lt,"font-mono":It,bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f6f8fa",border:"#d1d9e0","border-strong":"#818b98",text:"#1f2328","text-muted":"#59636e","text-faint":"#6e7781",accent:"#0969da","accent-contrast":"#ffffff",focus:"#0969da",link:"#0969da",create:"#1a7f37",update:"#9a6700",delete:"#d1242f",replace:"#8250df",read:"#0969da",forget:"#59636e","create-bg":"#dafbe1","update-bg":"#fff8c5","delete-bg":"#ffebe9","replace-bg":"#fbefff","read-bg":"#ddf4ff","forget-bg":"#f6f8fa","topbar-bg":"#f6f8fa","topbar-text":"#1f2328","topbar-muted":"#59636e","topbar-border":"#d1d9e0","topbar-link":"#0969da",mark:"#1f2328",shadow:"0 1px 0 rgba(31, 35, 40, 0.04)",radius:"6px","radius-sm":"6px","radius-btn":"6px"},Zr={...Nt,bg:"#0d1117","bg-sunken":"#0d1117",surface:"#0d1117","surface-alt":"#151b23",border:"#3d444d","border-strong":"#656c76",text:"#f0f6fc","text-muted":"#9198a1","text-faint":"#7d8590",accent:"#4493f8",focus:"#1f6feb",link:"#4493f8",create:"#3fb950",update:"#d29922",delete:"#f85149",replace:"#ab7df8",read:"#4493f8",forget:"#9198a1","create-bg":"rgba(46, 160, 67, 0.15)","update-bg":"rgba(187, 128, 9, 0.15)","delete-bg":"rgba(248, 81, 73, 0.15)","replace-bg":"rgba(171, 125, 248, 0.15)","read-bg":"rgba(56, 139, 253, 0.15)","forget-bg":"rgba(101, 108, 118, 0.2)","topbar-bg":"#010409","topbar-text":"#f0f6fc","topbar-muted":"#9198a1","topbar-border":"#3d444d","topbar-link":"#4493f8",mark:"#f0f6fc",shadow:"0 0 0 transparent"},jt={"font-ui":'"Amazon Ember", "Open Sans", "Helvetica Neue", Roboto, Arial, sans-serif',"font-mono":'Monaco, Menlo, Consolas, "Courier Prime", Courier, "Courier New", monospace',bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f9f9fa",border:"#c6c6cd","border-strong":"#8c8c94",text:"#0f141a","text-muted":"#424650","text-faint":"#656871",accent:"#006ce0","accent-contrast":"#ffffff",focus:"#006ce0",link:"#006ce0",create:"#00802f",update:"#855900",delete:"#db0000",replace:"#7300e5",read:"#006ce0",forget:"#656871","create-bg":"#effff1","update-bg":"#fffef0","delete-bg":"#fff5f5","replace-bg":"#f7f0ff","read-bg":"#f0fbff","forget-bg":"#f3f3f7","topbar-bg":"#161d26","topbar-text":"#dedee3","topbar-muted":"#a4a4ad","topbar-border":"#424650","topbar-link":"#75cfff",mark:"#ff9900",shadow:"0 0 0 transparent",radius:"16px","radius-sm":"8px","radius-btn":"20px"},en={...jt,bg:"#161d26","bg-sunken":"#161d26",surface:"#161d26","surface-alt":"#1b232d",border:"#424650","border-strong":"#656871",text:"#dedee3","text-muted":"#c6c6cd","text-faint":"#8c8c94",accent:"#42b4ff","accent-contrast":"#0f141a",focus:"#42b4ff",link:"#42b4ff",create:"#2bb534",update:"#fbd332",delete:"#ff7a7a",replace:"#bf80ff",read:"#42b4ff",forget:"#a4a4ad","create-bg":"rgba(43, 181, 52, 0.12)","update-bg":"rgba(251, 211, 50, 0.1)","delete-bg":"rgba(255, 122, 122, 0.12)","replace-bg":"rgba(191, 128, 255, 0.12)","read-bg":"rgba(66, 180, 255, 0.12)","forget-bg":"rgba(164, 164, 173, 0.12)","topbar-bg":"#0f141a"},St={terraform:{light:Pt,dark:Qr},github:{light:Nt,dark:Zr},aws:{light:jt,dark:en}},tn=String.raw`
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
`,rn=String.raw`
[data-skin="github"] .ws-head h1 { font-weight: 600; letter-spacing: 0; }
[data-skin="github"] .tab { font-size: 14px; font-weight: 400; color: var(--text); border-radius: 0; }
[data-skin="github"] .tab:hover { background: none; border-bottom-color: var(--border); }
[data-skin="github"] .tab[aria-selected="true"] { color: var(--text); font-weight: 600; background: none; border-bottom-color: #fd8c73; }
[data-skin="github"][data-theme="dark"] .tab[aria-selected="true"] { border-bottom-color: #f78166; }
[data-skin="github"] .tab .n { opacity: 1; display: inline-block; min-width: 20px; padding: 0 6px; font-size: 12px; font-weight: 500; line-height: 18px; text-align: center; color: var(--text); background: rgba(129, 139, 152, 0.12); border-radius: 2em; }
[data-skin="github"] .tag { font-family: var(--font-ui); font-size: 12px; font-weight: 500; letter-spacing: 0; text-transform: capitalize; line-height: 18px; padding: 0 7px; border: 1px solid currentColor; border-radius: 2em; background: transparent; }
[data-skin="github"] .flag { border-radius: 2em; font-weight: 500; }
[data-skin="github"] .res, [data-skin="github"] .prov { border-left: 1px solid var(--border); }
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
`,nn=String.raw`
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
[data-skin="aws"] .seg button { font-size: 13px; font-weight: 700; padding: 3px 14px; color: var(--text); }
[data-skin="aws"] .seg button[aria-pressed="true"] { background: var(--accent); color: var(--accent-contrast); }
[data-skin="aws"] .chip { border-radius: 8px; }
`;function Ut(){return[tn,rn,nn].map(e=>e.trim()).join(`

`)}function _t(e,t){let r=Object.entries(t).map(([n,o])=>`  --${n}: ${o};`).join(`
`);return`${e} {
${r}
}`}function Mt(){let e=[];for(let t of re){let r=t===he?`:root, [data-skin="${t}"]`:`[data-skin="${t}"]`;e.push(_t(r,St[t].light)),e.push(_t(`[data-skin="${t}"][data-theme="dark"]`,St[t].dark))}return e.join(`

`)}var Pe="(known after apply)",ne="(sensitive value)",M={create:"+",update:"~",delete:"-",replace:"\xB1",read:"<=",forget:"\u2298","no-op":" "},J={create:"to add",update:"to change",delete:"to destroy",replace:"to replace",read:"to read",forget:"to forget","no-op":"unchanged"},Ne={create:"create",update:"update",delete:"destroy",replace:"replace",read:"read",forget:"forget","no-op":"no change"},on={replace_because_tainted:"resource is tainted, so it must be replaced",replace_because_cannot_update:"an immutable attribute changed, so it must be replaced",replace_by_request:"replacement was requested with -replace",replace_by_triggers:"a replace_triggered_by reference changed",delete_because_no_resource_config:"the resource block was removed from the configuration",delete_because_no_module:"the containing module call was removed",delete_because_wrong_repetition:"count/for_each repetition changed",delete_because_count_index:"the count index is out of range",delete_because_each_key:"the for_each key no longer exists",delete_because_no_move_target:"the move target does not exist",read_because_config_unknown:"the configuration contains unknown values",read_because_dependency_pending:"a dependency has pending changes",read_because_check_nested:"read as part of a check block"};function me(e){if(e)return on[e]??e.replace(/_/g," ")}var an=2e4;function sn(e){if(e.length>an)return;let t=e.trim();if(t.startsWith("{")||t.startsWith("["))try{let r=JSON.parse(t);if(typeof r=="object"&&r!==null)return JSON.stringify(r,null,2)}catch{}if(e.includes(`
`))return e}function N(e,t={}){let r=t.maxLength??400;if(e===void 0||e===null)return"null";let n;return typeof e=="string"?n=(t.expand?sn(e):void 0)??JSON.stringify(e):n=t.pretty?JSON.stringify(e,null,2):JSON.stringify(e),R(n,r)}function ln(e,t){return e.beforeSensitive?ne:N(e.before,t)}function cn(e,t){return e.unknown?Pe:e.afterSensitive?ne:N(e.after,t)}function je(e,t){let r=ln(e,t),n=cn(e,t);return e.kind==="add"?n:e.kind==="remove"?r:`${r} -> ${n}`}function oe(e){return e.kind==="add"?"+":e.kind==="remove"?"-":"~"}var dn=65536,un=1024*1024,Ue=65535,pn="tf-diff-viz";function zt(e){return`<!-- ${e} -->`}function Ht(e){return at(e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"))}function O(e){let t=Z.filter(r=>r!=="read"&&e[r]>0).map(r=>`${e[r]} ${J[r]}`);return t.length>0?t.join(", "):"no changes"}function De(e){return e.errored?"\u274C":_(e.counts)>0?"\u26A0\uFE0F":S(e.counts)>0?"\u{1F4DD}":"\u2705"}function qt(e){let t=oe(e);return t==="~"?"!":t}function fn(e){let t=[`${M[e.action]} ${e.action}`,e.address];return e.action==="replace"&&t.push(e.createBeforeDestroy?"(create before destroy)":"(destroy then create)"),e.importId&&t.push(`(import ${e.importId})`),e.previousAddress&&t.push(`(moved from ${e.previousAddress})`),`@@ ${t.join("  ")} @@`}function Dt(e,t){let r=[fn(e)],n=me(e.actionReason);if(n&&r.push(`# ${n}`),t){for(let o of e.attrs){let a=je(o,{maxLength:160}),l=o.forcesReplacement?"  # forces replacement":"";r.push(`${qt(o)} ${o.path} = ${a}${l}`)}e.unchangedCount>0&&r.push(`# (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)`),e.attrsTruncated&&r.push("# attribute list truncated")}return r.join(`
`)}function Me(e){if(e.trim()==="")return"";let t=(e.match(/`+/g)??[]).reduce((n,o)=>Math.max(n,o.length),0),r="`".repeat(Math.max(3,t+1));return[`${r}diff`,e,r].join(`
`)}function Ft(e,t,r){if(t==="summary")return"";let n=[],o=e.dataReadsInMarkdown?[...e.resources,...e.dataReads??[]]:e.resources;if(o.length===0)n.push("_No resource changes._");else{let l=o.map(i=>Dt(i,t==="full"));n.push(Me(l.join(`

`)))}e.resourcesTruncated&&n.push(`_Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources._`);let a=(e.dataReads??[]).length;if(e.dataReadsInMarkdown&&e.counts.read>a&&n.push(`_Showing ${a} of ${e.counts.read} data source reads._`),t==="full"&&e.outputs.length>0){let l=e.outputs.map(i=>{let d={path:i.name,segments:[i.name],kind:i.action==="create"?"add":i.action==="delete"?"remove":"update",before:i.before,after:i.after,beforeSensitive:i.sensitive,afterSensitive:i.sensitive,unknown:i.unknown,forcesReplacement:!1};return`${qt(d)} ${i.name} = ${je(d,{maxLength:160})}`});n.push(`**Outputs**

${Me(l.join(`
`))}`)}if(t==="full"&&(r.includeDrift??!0)&&e.drift.length>0){let l=e.drift.map(i=>Dt(i,!0));n.push(`**Drift detected outside terraform**

${Me(l.join(`

`))}`)}return n.filter(Boolean).join(`

`)}function gn(e){let t=e.workspaces.some(a=>a.reportUrl),r=t?"| | Workspace | Add | Change | Replace | Destroy | Report |":"| | Workspace | Add | Change | Replace | Destroy |",n=t?"|:--:|---|--:|--:|--:|--:|---|":"|:--:|---|--:|--:|--:|--:|",o=e.workspaces.map(a=>{let l=[De(a),Ht(a.label),String(a.counts.create),String(a.counts.update),String(a.counts.replace),String(a.counts.delete)];return t&&l.push(T(a.reportUrl)?`[open](${T(a.reportUrl)})`:"\u2013"),`| ${l.join(" | ")} |`});return[r,n,...o].join(`
`)}function hn(e,t,r){let n=r.marker??pn,o=r.title??"Terraform plan",a=e.workspaces.length>1,l=[];(r.includeMarker??!0)&&l.push(zt(n)),l.push(`### \u25C8 ${o}`,"");let i=r.missingWorkspaces??[];if(e.workspaces.length===0&&i.length===0)return l.push("_No terraform plans were found for this run._"),l.join(`
`);a&&l.push(gn(e),""),l.push(`**${O(e.counts)}.**`,"");let d=_(e.counts);if(d>0&&l.push("> [!WARNING]",`> ${d} resource${d===1?"":"s"} will be destroyed or replaced.`,""),e.workspaces.some(c=>c.errored)&&l.push("> [!CAUTION]","> At least one plan errored, so the diff below may be incomplete.",""),i.length>0&&l.push("> [!CAUTION]",`> No plan was reported for ${i.map(c=>`\`${c}\``).join(", ")}. Those jobs most likely failed, so this summary is incomplete.`,""),t!=="summary")for(let c of e.workspaces){let p=Ft(c,t,r);if(a){let f=_(c.counts)>0?" open":"",g=`${De(c)} <b>${Ht(c.label)}</b> \u2014 ${O(c.counts)}`;l.push(`<details${f}><summary>${g}</summary>

${p}

</details>`,"")}else T(c.reportUrl)&&l.push(`[Open the full report](${T(c.reportUrl)})`,""),l.push(p,"")}else l.push("_The diff is too large for a comment. Open the full report or the job summary._","");let s=[];return T(r.runUrl)&&s.push(`[workflow run](${T(r.runUrl)})`),e.meta.sha&&s.push(`\`${e.meta.sha.slice(0,7)}\``),s.push(`updated ${e.generatedAt.replace("T"," ").slice(0,19)} UTC`),l.push("---",`<sub>${s.join(" \xB7 ")} \xB7 generated by tf-diff-viz</sub>`),l.join(`
`)}function mn(e,t={}){let r=t.maxLength??dn-2e3,n=["full","resources","summary"],o="";for(let a of n)if(o=hn(e,a,t),o.length<=r)return{body:o,level:a};return{body:R(o,r),level:"summary"}}function Bt(e,t={}){return mn(e,{...t,maxLength:t.maxLength??un-4096}).body}function Gt(e,t={}){let r=e.errored?`Plan errored \u2014 ${O(e.counts)}`:O(e.counts),n=[`### ${De(e)} ${e.label}`,""];e.directory&&n.push(`Directory: \`${e.directory}\``),e.workspace&&n.push(`Workspace: \`${e.workspace}\``),n.push(`Terraform: \`${e.terraformVersion}\``,"",`**${O(e.counts)}.**`),T(e.reportUrl)&&n.push("",`[Open the full visual diff](${T(e.reportUrl)})`),_(e.counts)>0&&n.push("","> [!WARNING]",`> ${_(e.counts)} resource(s) will be destroyed or replaced.`);let o="";for(let a of["full","resources"])if(o=Ft(e,a,t),o.length<=Ue-500)break;return{title:R(r,255),summary:R(n.join(`
`),Ue),text:R(o,Ue)}}function be(e,t){let r=e.split(`
`),n=[];for(let o=0;o<r.length;o++){let a=(r[o]??"").trimStart();if(a.trim()===""||t&&a.startsWith("//"))continue;if(a.startsWith("/*")){let i=o,d=a.indexOf("*/",2);for(;d===-1&&i+1<r.length;)i++,d=(r[i]??"").indexOf("*/");let s=i===o?a:r[i]??"";if(d!==-1&&s.slice(d+2).trim()===""){o=i;continue}for(let c=o;c<=i;c++)n.push((r[c]??"").trimStart());o=i;continue}n.push(a);let l=a.lastIndexOf("/*");if(l!==-1&&a.indexOf("*/",l+2)===-1){n.push(...r.slice(o+1));break}}return n.join(`
`)+`
`}var bn=String.raw`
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
    var hits = [];
    var i;

    for (i = 0; i < resources.length; i++) {
      var res = resources[i];
      var show = filterHas(filter, res.getAttribute("data-action")) &&
        (rep === "" || hasToken(res.getAttribute("data-rep"), rep)) &&
        (query === "" || (res.getAttribute("data-search") || "").indexOf(query) !== -1);
      if (res.hidden === show) res.hidden = !show;
      if (show) hits.push(res);
    }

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
      level: ""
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

  // Same markup as a server-rendered group, written with textContent only.
  function buildGroup(kind, name, nameClass, rows, hint) {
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
        if (mode === "flat") {
          for (var r = 0; r < bucket.rows.length; r++) alt.appendChild(bucket.rows[r].el);
          continue;
        }
        var group = mode === "type"
          ? buildGroup("type", bucket.key, "", bucket.rows, st.hints["k" + bucket.key] || "")
          : buildGroup("act", ACTION_LABEL.hasOwnProperty(bucket.key) ? ACTION_LABEL[bucket.key] : bucket.key, " c-" + bucket.key, bucket.rows, "");
        group.open = st.level ? levelOpens(st.level, "group") : defaultOpen(bucket.rows);
        alt.appendChild(group);
      }
      st.tree.parentNode.insertBefore(alt, st.tree.nextSibling);
      st.alt = alt;
    }
    st.mode = mode;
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
    setLevel(st, level);
  }

  // Expand all / Collapse all: the extremes of Expand to, for what is visible.
  function expandAll(section, open) {
    var st = stateOf(section);
    var root = st.alt || st.tree;
    if (!root) return;
    var items = root.querySelectorAll(".grp:not([hidden]), .res:not([hidden])");
    for (var i = 0; i < items.length; i++) items[i].open = open;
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
    }
    if (target.tagName === "DETAILS") target.open = true;
    openAncestors(target, panel || section);
    var top = target.getBoundingClientRect().top + window.pageYOffset - pinnedHeight(section) - 8;
    window.scrollTo(0, Math.max(0, top));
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
`,ze=be(bn,!0);var vn=40,yn=8,He=3,xn=2,qe=["create","update","replace","delete","forget"];function ve(e){return e==="delete"||e==="replace"}function Wt(e){let t={create:0,update:0,replace:0,delete:0,forget:0};for(let r of e)qe.includes(r.action)&&(t[r.action]+=1);return t}function Jt(e){return e.delete+e.replace>0}function wn(e,t){let r=t[0];return r===void 0?e:ue([r])}function Fe(e){let t=[],r=[];for(let n of e.attrs){let o=wn(n.path,n.segments);o!==""&&(n.forcesReplacement?t.includes(o)||t.push(o):r.includes(o)||r.push(o))}return[...t.map(n=>({path:n,forces:!0})),...r.filter(n=>!t.includes(n)).map(n=>({path:n,forces:!1}))]}function Vt(e){let t={update:0,add:0,remove:0};for(let r of e.attrs)t[r.kind]+=1;return t}function Kt(e){return e.forcesReplacementPaths.length>0||e.attrs.some(t=>t.forcesReplacement)}function kn(e,t=xn){if(e.length<2)return[];let r=new Map;for(let n of e)if(!(n.action!=="update"&&n.action!=="replace"))for(let{path:o}of Fe(n))r.set(o,(r.get(o)??0)+1);return[...r.entries()].filter(([,n])=>n>=2).sort(([n,o],[a,l])=>l-o||(n<a?-1:n>a?1:0)).slice(0,t)}function $n(e){return e.length===0?"":`most changed: ${e.map(([t,r])=>`${t} (${r})`).join(", ")}`}function ye(e){return e===""?"root module":e}function Cn(e,t){return e.localeCompare(t)}function Yt(e,t){let r=new Map;for(let n of e){let o=t(n),a=r.get(o);a?a.push(n):r.set(o,[n])}return[...r.entries()].sort(([n],[o])=>Cn(n,o))}function ae(e){return Yt(e,t=>t.module||"")}function An(e){return Yt(e,t=>t.res.type)}function Xt(e,t,r=n=>$n(kn(n))){let n=e.length<=vn,o=new Map,a=new Map;for(let{res:i}of e){let d=o.get(i.type)??new Set;d.add(i.module||""),o.set(i.type,d);let s=a.get(i.type)??[];s.push(i),a.set(i.type,s)}let l=new Set;return ae(e.map(i=>({module:i.res.module,p:i}))).map(([i,d])=>{let s=d.map(g=>g.p),c=Wt(s.map(g=>g.res)),p=t(`group-${i||"root"}`),f=An(s).map(([g,m])=>{let h=Wt(m.map(b=>b.res)),v={type:g,id:t(`group-${i||"root"}--${g}`),members:m,tally:h,open:m.length<=yn||Jt(h),hint:r(m.map(b=>b.res))};return(o.get(g)?.size??0)>1&&!l.has(g)&&(l.add(g),v.typeHint=r(a.get(g)??[])),v});return{module:i,id:p,types:f,size:s.length,tally:c,open:n||Jt(c)}})}var Tn=Mt(),Rn=Ut(),Be=be(String.raw`
*, *::before, *::after { box-sizing: border-box; }

:root {
  color-scheme: light dark;

  /* Kept in sync with the real element by the client script: the top bar grows
     when its contents wrap, and every sticky offset below depends on it. */
  --topbar-h: 54px;
  --main-pad: 28px;
}

${Tn}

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

.ws-head { margin-bottom: 18px; }
.ws-head h1 { font-size: 22px; margin: 0 0 6px; letter-spacing: -0.02em; }
.ws-head .sub { color: var(--text-muted); font-size: 12.5px; display: flex; gap: 14px; flex-wrap: wrap; }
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
.fold-btn[aria-pressed="true"]::before { content: "\2713"; }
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

/* Fold repeated changes: the panel's class hides the rows the Repeated
   changes card already shows, and each card says what it left out. A search
   pauses folding so a hit can show, and paper always shows every row. */
.rep-note { display: none; }
@media screen {
  .fold-rep:not(.fold-paused) .rep-note { display: block; }
  .fold-rep:not(.fold-paused) .dl-rep { display: none; }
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

${Rn}

/* ---------- responsive ---------- *
 * These must come last: the overrides below share their specificity with the
 * base rules, so source order is what decides the winner.
 */
@media (max-width: 900px) {
  .app { grid-template-columns: minmax(0, 1fr); }
  .sidebar { display: none; }
  /* Without the sidebar this is the only way to reach the other workspaces. */
  .ws-picker-wrap { display: flex; }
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
  /* Paper has no tabs: print every section of the workspace in turn. */
  .tabs { display: none; }
  .tabpanel[hidden] { display: block !important; }
  .app { grid-template-columns: 1fr; }
  .res { break-inside: avoid; }
  .res-body, .grp-body { display: block !important; }
  /* The client opens every closed fold before printing; without it, a
     browser that draws closed content through this pseudo-element shows it. */
  details::details-content { content-visibility: visible; }
}
`,!1);var or=110,_n=10,On=encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#7b42bc" d="M8 1l6 7-6 7-6-7z"/></svg>'),u=ot;function V(e,t,r){return`<span class="val ${r?"val-special":t}">${u(e)}</span>`}function ar(e){return e.kind==="add"?"dl-add":e.kind==="remove"?"dl-remove":"dl-update"}function sr(e,t,r,n){let o=e.beforeSensitive,a=e.unknown||e.afterSensitive,l=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",i=`<span class="dl-g">${u(oe(e))}</span>`,d=`<span class="dl-p">${u(e.path)}</span>`,s;return e.kind==="add"?s=V(r,"val-after",a):e.kind==="remove"?s=V(t,"val-before",o):s=V(t,"val-before",o)+'<span class="arrow">\u2192</span>'+V(r,"val-after",a),`<div class="dl ${ar(e)}${n}">${i}<div class="dl-body">${d}<span class="dl-eq">=</span>${s}${l}</div></div>`}function Ye(e,t=!1,r){let n=t?" dl-rep":"",o=e.beforeSensitive,a=e.unknown||e.afterSensitive,l=m=>({before:e.beforeSensitive?ne:N(e.before,{pretty:!0,expand:m,maxLength:r}),after:e.unknown?Pe:e.afterSensitive?ne:N(e.after,{pretty:!0,expand:m,maxLength:r})}),i=l(!1);if(i.before.length+i.after.length<=or&&!i.before.includes(`
`)&&!i.after.includes(`
`))return sr(e,i.before,i.after,n);let s=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",c=`<span class="dl-g">${u(oe(e))}</span>`,p=`<span class="dl-p">${u(e.path)}</span>`,f=l(!0),g=[];return e.kind!=="add"&&g.push(V(`- ${f.before}`,"val-before",o)),e.kind!=="remove"&&g.push(V(`+ ${f.after}`,"val-after",a)),`<div class="dl ${ar(e)}${n}">${c}<div class="dl-body">${p}${s}</div><pre>${g.join(`
`)}</pre></div>`}function En(e){let t=[e.address,e.type,e.name,e.module,e.provider,e.action];for(let r of e.attrs.slice(0,80)){t.push(r.path);for(let n of[r.before,r.after])typeof n=="string"&&n.length<=60?t.push(n):(typeof n=="number"||typeof n=="boolean")&&t.push(String(n))}return t.join(" ").toLowerCase().slice(0,4e3)}function xe(e,t,r){let n=`${e}--${t.replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"")}`;if(!r.has(n))return r.add(n),n;for(let o=2;;o++){let a=`${n}-${o}`;if(!r.has(a))return r.add(a),a}}var q=e=>`<span class="sr">${u(e)}</span>`;function In(e){let t=e.module&&e.address.startsWith(`${e.module}.`)?`${e.module}.`:"",r=`<span class="addr-own">${u(e.address.slice(t.length))}</span>`;return`<span class="addr">${t?`<span class="addr-mod">${u(t)}</span>`:""}${r}</span>`}function Ln(e,t){let r=Fe(e);if(r.length===0)return"";let n=r.slice(0,He).map(({path:a,forces:l})=>`<span class="chip${l?" chip-forces":""}">${u(a)}</span>`),o=r.length-He;return o>0&&n.push(`<span class="chip chip-more">+${o}${q(" more")}</span>`),t&&n.push('<span class="chip chip-rep">only repeated changes</span>'),`<span class="chips">${n.join("")}</span>`}var Qt=3;function Pn(e){let t=e.length,r=e.slice(0,Qt).map(n=>n.path);return t>Qt&&r.push("\u2026"),`<div class="hidden-note rep-note">+${t} repeated change${t===1?"":"s"} folded (${u(r.join(", "))})</div>`}function Nn(e){let t=Vt(e),r=[["update","~",t.update],["create","+",t.add],["delete","-",t.remove]].filter(([,,n])=>n>0).map(([n,o,a])=>`<span class="c-${n}">${o}${a}</span>`);return r.length===0?"":`<span class="acnt">${r.join("")}</span>`}function Xe(e,t,r,n=!1,o){let a=[];Kt(e)&&a.push('<span class="flag flag-forces">forces replacement</span>'),e.action==="replace"&&a.push(`<span class="flag flag-replace">${e.createBeforeDestroy?"create before destroy":"destroy then create"}</span>`),e.importId&&a.push(`<span class="flag flag-import">import ${u(e.importId)}</span>`),e.previousAddress&&a.push(`<span class="flag flag-move">moved from ${u(e.previousAddress)}</span>`),e.deposed&&a.push('<span class="flag flag-replace">deposed</span>');let l=me(e.actionReason),i=l?`<p class="reason">${u(l)}</p>`:"",d=h=>o?.[h]??-1,s=h=>e.action==="update"&&d(h)>=0,c=e.attrs.map((h,v)=>Ye(h,s(v))).join(""),p=e.attrs.filter((h,v)=>s(v)),f=[...new Set(e.attrs.map((h,v)=>d(v)).filter(h=>h>=0))].sort((h,v)=>h-v),g=p.length>0&&p.length===e.attrs.length&&!e.attrsTruncated,m=[];return p.length>0&&m.push(Pn(p)),e.unchangedCount>0&&m.push(`<div class="hidden-note"># (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)</div>`),e.attrsTruncated&&m.push('<div class="hidden-note"># attribute list truncated \u2014 see the full plan output</div>'),e.attrs.length===0&&e.unchangedCount===0&&m.push('<div class="hidden-note"># no attribute level diff available</div>'),[`<details class="res res-${e.action}" id="${u(t)}" data-action="${u(e.action)}" data-search="${u(En(e))}"${f.length>0?` data-rep="${f.join(" ")}"`:""}${r?" open":""}>`,"<summary>",'<span class="chev">\u25B6</span>',`<span class="tag tag-${e.action}">${u(M[e.action])} ${u(Ne[e.action])}</span>`,In(e),Ln(e,g),a.join(""),Nn(e),n?`<span class="kind">${u(e.provider)}${e.provider&&e.type?" \xB7 ":""}${u(e.type)}</span>`:"","</summary>",`<div class="res-body">${i}${c}${m.join("")}`,`<button type="button" class="icon-btn anchor-btn js-anchor" data-anchor="${u(t)}">link</button>`,"</div>","</details>"].join("")}function jn(e){let t;return e.redacted?t='<span class="val val-special">(withheld \u2014 the key name looks like a credential)</span>':e.references&&e.references.length>0?t=`<span class="val val-special">from ${u(e.references.join(", "))}</span>`:e.computed?t='<span class="val val-special">(set by an expression or a nested block)</span>':t=`<span class="val val-only">${u(N(e.value,{maxLength:200}))}</span>`,`<div class="ps"><span class="ps-k">${u(e.name)}</span><span class="dl-eq">=</span>${t}</div>`}function Un(e){let t=[];e.alias&&t.push(`<span class="prov-badge alias">alias ${u(e.alias)}</span>`),e.module&&t.push(`<span class="prov-badge">${u(e.module)}</span>`),e.versionConstraint&&t.push(`<span class="prov-badge">${u(e.versionConstraint)}</span>`),e.inferred&&t.push('<span class="prov-badge">inferred</span>');let r=e.resourceCount===0?"no resources":`${e.resourceCount} resource${e.resourceCount===1?"":"s"}`+(e.changeCount>0?` \xB7 ${e.changeCount} changing`:" \xB7 unchanged"),n=e.settings.length>0?`<div class="prov-settings">${e.settings.map(jn).join("")}</div>`:'<div class="prov-none">No configuration in the provider block.</div>';return['<div class="prov">',`<div class="prov-head"><span class="prov-name">${u(e.label)}</span>`,t.join(""),`<span class="prov-count">${u(r)}</span></div>`,e.fullName?`<div class="prov-source">${u(e.fullName)}</div>`:"",n,"</div>"].join("")}function Mn(e){let t=e.providers??[];return t.length===0?'<div class="empty"><div class="big">\u2205</div><div>This plan declares no providers.</div></div>':(t.some(o=>o.inferred)?'<p class="prov-note">This plan carries no configuration block, so the list was reconstructed from the resources: aliases and provider settings are unavailable.</p>':`<p class="prov-note">Read from the plan's provider blocks. A root can configure several providers, aliased or not, across different clouds \u2014 region and cloud are properties of these blocks, never of the directory.</p>`)+t.map(Un).join("")}function Dn(e){return`<div class="stats">${Z.filter(r=>r!=="read"||e.read>0).map(r=>{let n=e[r];return[`<div class="stat stat-${r}${n===0?" is-zero":""}">`,`<span class="glyph">${u(M[r])}</span>`,`<b>${n}</b>`,`<span>${u(J[r])}</span>`,"</div>"].join("")}).join("")}</div>`}var zn=[["module","Module \u203A type"],["type","Type"],["action","Action"],["flat","Flat"]],Hn=[["modules","Modules"],["types","Types"],["resources","Resources"],["attributes","Attributes"]];function Zt(e,t,r,n){let o=r.map(([a,l])=>`<button type="button" ${t}="${a}" aria-pressed="${a===n}">${u(l)}</button>`).join("");return`<span class="seg-wrap"><span class="seg-label" aria-hidden="true">${u(e)}</span><span class="seg" role="group" aria-label="${u(e)}">${o}</span></span>`}var ir=!0;function qn(e,t,r){let n=new Set(t.map(a=>a.action));return['<div class="toolbar">','<input type="search" class="search" placeholder="Filter by address, type or attribute\u2026" aria-label="Filter resources">',`<div class="pills">${Z.filter(a=>e[a]>0&&n.has(a)).map(a=>`<button type="button" class="pill" data-filter="${a}" aria-pressed="false">${u(Ne[a])}<span class="n">${e[a]}</span></button>`).join("")}</div>`,'<button type="button" class="icon-btn js-expand" data-state="closed">Expand all</button>','<div class="views">',Zt("Group by","data-group",zn,"module"),Zt("Expand to","data-level",Hn,""),r?`<span class="seg"><button type="button" class="fold-btn js-fold" aria-pressed="${ir}">Fold repeated changes</button></span>`:"","</div>",r?'<div class="rep-active" role="status" hidden><span class="rep-active-label">Only resources with</span><code class="rep-active-what"></code><button type="button" class="icon-btn js-rep-clear">Clear</button></div>':"","</div>"].join("")}function Fn(e){let t=qe.filter(r=>e[r]>0).map(r=>`<span class="c-${r}">${u(M[r])}${e[r]}${q(` ${J[r]}`)}</span>`);return t.length===0?"":`<span class="mini">${t.join("")}</span>`}function lr(e,t,r,n){return['<summary class="grp-sum">','<span class="chev">\u25B6</span>',`<span class="grp-name">${u(e)}</span>`,`<span class="badge">${t}${q(t===1?" resource":" resources")}</span>`,Fn(r),n?`<span class="hint">${u(n)}</span>`:"","</summary>"].join("")}function Bn(e,t){let r=e.members.map(o=>Xe(o.res,o.anchor,o.open,!1,t.rows[o.index])).join(""),n=e.typeHint===void 0?"":` data-type-hint="${u(e.typeHint)}"`;return[`<details class="grp grp-type" id="${u(e.id)}" data-type="${u(e.type)}"${n}${e.open?" open":""}>`,lr(e.type,e.members.length,e.tally,e.hint),`<div class="grp-body">${r}</div>`,"</details>"].join("")}function Gn(e,t){return[`<details class="grp grp-mod" id="${u(e.id)}"${e.open?" open":""}>`,lr(ye(e.module),e.size,e.tally,""),`<div class="grp-body">${e.types.map(r=>Bn(r,t)).join("")}</div>`,"</details>"].join("")}function Wn(e){return ae(e.map(t=>({module:t.res.module,p:t}))).map(([t,r])=>{let n=r.map(({p:o})=>Xe(o.res,o.anchor,o.open,!0)).join("");return`<div class="module" data-module="${u(t)}"><h3>${u(ye(t))}</h3>${n}</div>`}).join("")}function Jn(e){if(e.length===0)return"";let t=e.map(r=>{let n={path:r.name,segments:[r.name],kind:r.action==="create"?"add":r.action==="delete"?"remove":"update",before:r.before,after:r.after,beforeSensitive:r.sensitive,afterSensitive:r.sensitive,unknown:r.unknown,forcesReplacement:!1};return Ye(n)}).join("");return`<section class="block"><h2>Output changes (${e.length})</h2>${t}</section>`}function Vn(e){if(e.length===0)return"";let t=e.map(r=>Xe(r.res,r.anchor,!1,!0)).join("");return['<section class="block">',`<h2>Drift detected outside terraform (${e.length})</h2>`,`<div class="module">${t}</div>`,"</section>"].join("")}function Kn(e){return e.length<=1?e.join(""):`${e.slice(0,-1).join(", ")} and ${e[e.length-1]}`}function Yn(e,t){if(S(e.counts)===0&&e.resources.length===0){let r=[["outputs",e.outputs.length],["drift",e.drift.length],["data-reads",Qe(e)]].filter(([,o])=>o>0).map(([o,a])=>`${dr[o]} (${a})`),n=r.length===0?"No changes. Infrastructure matches the configuration.":`No resource changes. See ${Kn(r)}.`;return`<div class="empty"><div class="big">\u2713</div><div>${u(n)}</div></div>`}return qn(e.counts,e.resources,t.repeat.patterns.length>0)+Zn(e,t.repeat)+`<div class="tree">${t.groups.map(r=>Gn(r,t.repeat)).join("")}</div><div class="no-results">No resources match the current filter.</div>`}var er=5;function Xn(e,t,r){if(e.length+t.length<=r)return[e,t];let n=Math.floor(r/2);return e.length<=n?[e,R(t,r-e.length)]:t.length<=n?[R(e,r-t.length),t]:[R(e,n),R(t,r-n)]}var Ge=2e4;function tr(e){let t={path:e.path,segments:[],kind:e.kind,before:e.before,after:e.after,beforeSensitive:!1,afterSensitive:!1,unknown:!1,forcesReplacement:!1},r=e.kind==="add"?"":N(e.before),n=e.kind==="remove"?"":N(e.after),[o,a]=Xn(r,n,or);return{attr:t,line:sr(t,o,a," rep-line"),cut:o!==r||a!==n}}function Qn(e,{attr:t,line:r,cut:n},o,a,l,i){let d="";n&&(d=`<details class="rep-full"><summary>${[e.kind==="add"?void 0:e.before,e.kind==="remove"?void 0:e.after].some(m=>m!==void 0&&N(m,{pretty:!0,expand:!0,maxLength:1/0}).length>Ge)?`First ${Ge} characters`:"Whole value"}</summary>${Ye(t,!1,Ge)}</details>`);let s=i?'<span class="rep-same">differs from a change shown alike</span>':"",c=(p,f)=>`<b>${p}</b> ${f}${p===1?"":"s"}`;return['<div class="rep-row">',`<div class="rep-diff">${r}${s}${d}</div>`,`<span class="rep-n">${c(a,"resource")} \xB7 ${c(l,"module")}</span>`,'<span class="rep-acts">',`<button type="button" class="icon-btn rep-list js-rep-list" data-rep-list="${o}" aria-pressed="false">`,`List${q(` the ${a} resources changing ${e.path}`)}</button>`,"</span>","</div>"].join("")}function Zn(e,t){let r=t.patterns.length;if(r===0)return"";let n=t.patterns.map(({change:d})=>tr(d)),o=new Map;for(let{line:d}of n)o.set(d,(o.get(d)??0)+1);let a=t.patterns.map(({change:d,members:s},c)=>{let p=n[c]??tr(d),f=new Set(s.map(g=>e.resources[g]?.module??"")).size;return Qn(d,p,c,s.length,f,(o.get(p.line)??0)>1)}),l=a.length>er+1?er:a.length,i=e.resourcesTruncated?`<p class="rep-cap">Counted over the ${e.resources.length} resources listed here, of ${e.resourcesTruncated.total} in the plan.</p>`:"";return['<details class="rep-card" open>','<summary class="rep-sum">','<span class="chev">\u25B6</span>','<span class="rep-title">Repeated changes</span>',`<span class="badge">${r}${q(r===1?" change":" changes")}</span>`,'<span class="hint">Identical attribute changes, shown once. While Fold repeated changes is on, the cards of updates below leave them out.</span>',"</summary>",`<div class="rep-body">${i}${a.slice(0,l).join("")}`,l<a.length?`<details class="rep-more"><summary>+${a.length-l} more</summary>${a.slice(l).join("")}</details>`:"","</div>","</details>"].join("")}function Qe(e){let t=(e.dataReads??[]).length;return t===0?0:Math.max(t,e.counts.read)}function eo(e,t){let r=e.counts.read>t.length?`<div class="banner">Showing ${t.length} of ${e.counts.read} data source reads. Raise <code>max-resources</code> to see the rest.</div>`:"";return['<section class="block">',`<h2>Data source reads (${t.length})</h2>`,'<p class="panel-note">Data sources terraform will read when this plan is applied. Reading a data source changes no infrastructure.</p>',r,Wn(t),"</section>"].join("")}function to(e,t){let r=e.resources.filter(s=>ve(s.action)).length,n=r>0&&r<=_n,o=e.resources.map((s,c)=>({module:s.module,res:s,index:c})),a=ae(o).flatMap(([,s])=>s.map(({res:c,index:p})=>({res:c,index:p,anchor:xe(e.slug,c.address,t),open:n&&ve(c.action)}))),l=e.drift.map((s,c)=>({res:s,index:c,anchor:xe(`${e.slug}-drift`,s.address,t),open:!1})),i=(e.dataReads??[]).map((s,c)=>({module:s.module,res:s,index:c})),d=Qe(e)===0?[]:ae(i).flatMap(([,s])=>s.map(({res:c,index:p})=>({res:c,index:p,anchor:xe(e.slug,c.address,t),open:!1})));return{changes:a,drift:l,reads:d}}function ro(e,t){return e.map(n=>to(n,t)).map((n,o)=>{let a=e[o];return{...n,groups:Xt(n.changes,l=>xe(a.slug,l,t)),repeat:vt(a.resources,a.repeated??[])}})}var We=3;function no(e,t,r){return`#${encodeURIComponent(e)}/${t}/${encodeURIComponent(r)}`}function oo(e,t){let r=e.counts.delete+e.counts.replace;if(r===0)return"";let n=t.filter(a=>ve(a.res.action)).sort((a,l)=>a.index-l.index),o=n.slice(0,We).map(a=>`<a class="risk-link js-jump" href="${u(no(e.slug,"changes",a.anchor))}">${u(a.res.address)}</a>`);return n.length>We&&o.push(`<span class="risk-more">+${n.length-We} more</span>`),['<div class="banner danger risk">',`<div class="risk-text"><strong>${r} resource(s) will be destroyed or replaced.</strong> Review the highlighted entries before approving.</div>`,o.length>0?`<div class="risk-list">${o.join('<span class="risk-sep" aria-hidden="true">\xB7</span>')}</div>`:"",n.length>0?`<button type="button" class="icon-btn risk-only js-only-risky">Show only these ${n.length}</button>`:"","</div>"].join("")}function ao(e){return["replace","delete"].filter(t=>e[t]>0).map(t=>`<span class="ol-mark c-${t}">${u(M[t])}${e[t]}${q(` ${J[t]}`)}</span>`).join("")}function rr(e,t,r,n){return`<button type="button" class="ol-link" data-target="${u(e)}"><span class="ol-name">${u(t)}</span>${ao(n)}<span class="ol-n">${r}${q(r===1?" resource":" resources")}</span></button>`}function so(e,t,r){if(t.length===0)return"";let n=t.map(o=>{let a=ye(o.module),l=o.types.map(i=>`<li>${rr(i.id,i.type,i.members.length,i.tally)}</li>`).join("");return['<li class="ol-mod">','<div class="ol-row">',`<button type="button" class="ol-toggle" aria-expanded="${o.open}" aria-label="Types in ${u(a)}"><span class="chev">\u25B6</span></button>`,rr(o.id,a,o.size,o.tally),"</div>",`<ul class="ol-types"${o.open?"":" hidden"}>${l}</ul>`,"</li>"].join("")}).join("");return`<nav class="outline" data-ws="${u(e.slug)}" aria-label="Outline"${r?"":" hidden"}><ul>${n}</ul></nav>`}var cr=["changes","outputs","drift","modules","data-reads","providers"],dr={changes:"Changes",outputs:"Outputs",drift:"Drift",modules:"Modules","data-reads":"Data reads",providers:"Providers"},Je=(e,t)=>`${e}--tab-${t}`,Ve=(e,t)=>`${e}--panel-${t}`,Ke="main",io=["ws-picker","skin-select","theme-toggle",Ke];function lo(e){let t=new Set(io);for(let r of e)for(let n of cr)t.add(Je(r.slug,n)),t.add(Ve(r.slug,n));return t}function co(e,t){let r=[];e.directory&&r.push(`<span>dir <code>${u(e.directory)}</code></span>`),e.workspace&&r.push(`<span>workspace <code>${u(e.workspace)}</code></span>`),r.push(`<span>terraform <code>${u(e.terraformVersion)}</code></span>`),r.push(`<span>generated <code>${u(e.generatedAt)}</code></span>`);let n=[];e.errored&&n.push('<div class="banner danger"><strong>This plan errored.</strong> Terraform could not complete planning, so the changes below may be incomplete.</div>'),n.push(oo(e,t.changes)),e.resourcesTruncated&&n.push(`<div class="banner">Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources. Raise <code>max-resources</code> to see the rest.</div>`);let o={changes:{count:S(e.counts),render:()=>Yn(e,t)},outputs:{count:e.outputs.length,render:()=>Jn(e.outputs)},drift:{count:e.drift.length,render:()=>Vn(t.drift)},modules:{count:0,render:()=>""},"data-reads":{count:Qe(e),render:()=>eo(e,t.reads)},providers:{count:(e.providers??[]).length,render:()=>Mn(e)}},a=ir&&t.repeat.patterns.length>0,l=cr.filter(s=>s==="changes"||o[s].count>0),i=l.map(s=>{let c=s==="changes";return`<button type="button" class="tab" role="tab" id="${u(Je(e.slug,s))}" data-tab="${s}" aria-controls="${u(Ve(e.slug,s))}" aria-selected="${c}" tabindex="${c?0:-1}">${u(dr[s])}<span class="tab-sep"> </span><span class="n">${o[s].count}</span></button>`}).join(""),d=l.map(s=>`<div class="tabpanel${s==="changes"&&a?" fold-rep":""}" role="tabpanel" id="${u(Ve(e.slug,s))}" aria-labelledby="${u(Je(e.slug,s))}" data-panel="${s}" tabindex="0"${s==="changes"?"":" hidden"}>${o[s].render()}</div>`).join("");return[`<section class="ws" data-ws="${u(e.slug)}" data-filter="all" hidden>`,`<div class="ws-head"><h1>${u(e.label)}</h1><div class="sub">${r.join("")}</div></div>`,Dn(e.counts),n.join(""),`<div class="tabs" role="tablist" aria-label="Plan sections">${i}</div>`,d,"</section>"].join("")}function uo(e){return['<div class="ws-picker-wrap">','<label for="ws-picker">Workspace</label>',`<select class="ws-picker" id="ws-picker">${e.map(r=>`<option value="${u(r.slug)}">${u(r.label)} \u2014 ${u(O(r.counts))}</option>`).join("")}</select>`,"</div>"].join("")}function po(e,t){let r=e.map((o,a)=>so(o,t[a]?.groups??[],a===0)).join("");return r===""?"":[`<div class="outline-box"${(t[0]?.groups.length??0)===0?" hidden":""}>`,'<div class="ol-head"><h2>Outline</h2><span class="ol-sub">module \u203A type</span></div>','<input type="search" class="ol-filter" placeholder="Filter outline\u2026" aria-label="Filter outline">',r,'<p class="ol-note">Red and purple counts mark groups that destroy or replace.</p>',"</div>"].join("")}function fo(e,t){let r=po(e,t);if(e.length<2)return r===""?"<div></div>":`<aside class="sidebar">${r}</aside>`;let n=e.map(o=>{let a=["create","update","replace","delete"].map(l=>{let i=o.counts[l];return`<span class="${i===0?"zero":`c-${l}`}">${u(M[l])}${i}</span>`}).join("");return[`<button type="button" class="ws-link" data-ws="${u(o.slug)}">`,`<span class="name">${u(o.label)}</span>`,o.directory?`<span class="dir">${u(o.directory)}</span>`:"",`<span class="mini">${a}</span>`,"</button>"].join("")}).join("");return`<aside class="sidebar"><h2>Workspaces (${e.length})</h2><nav aria-label="Workspaces">${n}</nav>${r}</aside>`}function go(e){let t=e.meta,r=[];if(t.repo&&r.push(`<span>${u(t.repo)}</span>`),t.prNumber){let o=t.repo?T(`https://github.com/${t.repo}/pull/${t.prNumber}`):void 0,a=`#${t.prNumber}`;r.push(o?`<a href="${u(o)}" rel="noopener noreferrer">${u(a)}</a>`:`<span>${u(a)}</span>`)}t.sha&&r.push(`<code>${u(t.sha.slice(0,7))}</code>`);let n=T(t.runUrl);return n&&r.push(`<a href="${u(n)}" rel="noopener noreferrer">workflow run</a>`),`<div class="meta">${r.join("")}</div>`}function nr(e){return`'sha256-${Sn("sha256").update(e,"utf8").digest("base64")}'`}var ho=["default-src 'none'",`script-src ${nr(ze)}`,`style-src ${nr(Be)}`,"img-src data:","base-uri 'none'","form-action 'none'"].join("; ");function ur(e,t={}){let r=t.title??"Terraform plan",n=e.workspaces.length>1,o=t.theme??he,a=lo(e.workspaces),l=ro(e.workspaces,a),i=re.map(d=>`<option value="${u(d)}"${d===o?" selected":""}>${u(Ot[d])}</option>`).join("");return["<!doctype html>",`<html lang="en" data-theme="light" data-skin="${u(o)}">`,"<head>",'<meta charset="utf-8">',`<meta http-equiv="Content-Security-Policy" content="${u(ho)}">`,'<meta name="referrer" content="no-referrer">','<meta name="viewport" content="width=device-width, initial-scale=1">','<meta name="robots" content="noindex, nofollow">',`<title>${u(r)}</title>`,`<link rel="icon" href="data:image/svg+xml,${On}">`,`<style>${Be}</style>`,"</head>","<body>",`<a class="skip-link" href="#${Ke}">Skip to changes</a>`,'<header class="topbar">',`<div class="brand"><span class="mark">\u25C8</span><span>${u(r)}</span></div>`,go(e),'<div class="spacer"></div>','<div class="controls">',`<select class="icon-btn" id="skin-select" aria-label="Colour theme">${i}</select>`,'<button type="button" class="icon-btn" id="theme-toggle">\u263E Dark</button>',"</div>","</header>",'<div class="app">',fo(e.workspaces,l),`<main id="${Ke}" tabindex="-1">${n?uo(e.workspaces):""}${e.workspaces.map((d,s)=>co(d,l[s])).join("")}</main>`,"</div>",`<footer>Generated by <strong>tf-diff-viz</strong>${t.version?` ${u(t.version)}`:""} \xB7 ${u(e.generatedAt)} \xB7 sensitive values are redacted before this file is written.</footer>`,`<script>${ze}</script>`,"</body>","</html>"].join(`
`)}function Ze(e){return e instanceof Error?e.message:String(e)}async function mo(e){let{octokit:t,owner:r,repo:n,headSha:o,name:a}=e;return(await t.request("GET",["repos",r,n,"commits",o,"check-runs"],{query:{check_name:a,per_page:100}})).check_runs?.[0]?.id}async function pr(e){let{octokit:t,owner:r,repo:n,headSha:o,name:a,conclusion:l,title:i,summary:d,text:s,detailsUrl:c}=e,p={title:i,summary:d,...s?{text:s}:{}},f={conclusion:l,status:"completed",completed_at:new Date().toISOString(),output:p,...c?{details_url:c}:{}},g=async()=>{let m=await t.request("POST",["repos",r,n,"check-runs"],{body:{...f,name:a,head_sha:o}});return{id:m.id,url:m.html_url??void 0,action:"created"}};try{let m=await mo(e);if(m!==void 0)try{let h=await t.request("PATCH",["repos",r,n,"check-runs",m],{body:f});return{id:h.id,url:h.html_url??void 0,action:"updated"}}catch(h){return B(`Updating check run ${m} failed, creating a new one: ${Ze(h)}`),await g()}return await g()}catch(m){let h=Ze(m);return h.includes("Resource not accessible")?L(`Could not publish the check run "${a}". Grant \`checks: write\` to the job, or set \`check: false\`. Pull requests from forks cannot create checks with the default token; see the workflow_run recipe in the docs.`):L(`Could not publish the check run "${a}": ${h}`),{action:"failed"}}}import{readFileSync as bo}from"node:fs";var se;function fr(){if(se)return se;se={};let e=process.env.GITHUB_EVENT_PATH;if(e)try{let t=JSON.parse(bo(e,"utf8"));typeof t=="object"&&t!==null&&!Array.isArray(t)&&(se=t)}catch{}return se}function gr(){let e=fr().pull_request;return typeof e=="object"&&e!==null?e:void 0}function vo(){let e=gr();if(e?.number)return e.number;let t=fr().issue;if(t?.pull_request!==void 0&&t.number)return t.number}function yo(){let e=process.env.GITHUB_REPOSITORY??"",[t,r,...n]=e.split("/");if(!t||!r||n.length>0)throw new Error("GITHUB_REPOSITORY is missing or malformed; this action must run inside a GitHub workflow.");return{owner:t,repo:r}}function hr(e={}){let t=process.env.GITHUB_SERVER_URL||"https://github.com",{owner:r,repo:n}=yo(),o=`${r}/${n}`,a=gr(),l=process.env.GITHUB_RUN_ID,i={owner:r,repo:n,slug:o,headSha:e.headSha||a?.head?.sha||process.env.GITHUB_SHA||"",serverUrl:t},d=e.prNumber??vo();d&&(i.prNumber=d);let s=a?.head?.ref||process.env.GITHUB_REF;s&&(i.ref=s),l&&(i.runId=l,i.runUrl=`${t}/${o}/actions/runs/${l}`);let c=process.env.GITHUB_ACTOR;return c&&(i.actor=c),i}function K(e,t){let r=j(e).trim().toLowerCase();if(r==="")return t;if(["true","yes","on","1"].includes(r))return!0;if(["false","no","off","0"].includes(r))return!1;throw new Error(`Input "${e}" must be a boolean, got "${r}".`)}function we(e,t){let r=j(e).trim();if(r==="")return t;let n=Number(r);if(!Number.isFinite(n)||n<0)throw new Error(`Input "${e}" must be a non-negative number, got "${r}".`);return n}function A(e,t=""){let r=j(e).trim();return r===""?t:r}function mr(e="github-token"){let t=j(e).trim();return t===""?void 0:t}function ke(e){return e instanceof Error?e.stack||e.message:String(e)}import{spawn as xo}from"node:child_process";function br(e,t,r={}){return new Promise(n=>{let o=[],a=[],l=!1,i=(s,c="")=>{l||(l=!0,n({code:s,stdout:Buffer.concat(o),stderr:Buffer.concat(a).toString("utf8")+c}))},d=xo(e,[...t],{cwd:r.cwd,shell:!1,windowsHide:!0,stdio:["ignore","pipe","pipe"]});d.stdout.on("data",s=>o.push(s)),d.stderr.on("data",s=>a.push(s)),d.on("error",s=>i(-1,s.message)),d.on("close",s=>i(s??-1))})}import{readFile as wo}from"node:fs/promises";import{basename as ko}from"node:path";async function vr(e,t={}){let r=await wo(e).catch(o=>{throw o.code==="ENOENT"?new Error(`Plan file not found: ${e}. Did the plan step run, and does the path match?`):o});if(!(r.length>=2&&r[0]===80&&r[1]===75)){let o=r.toString("utf8");try{return JSON.parse(o)}catch(a){let l=o.trimStart().startsWith("Terraform")?" The file looks like human-readable plan output; use `terraform show -json` instead of `terraform show`.":"";throw new Error(`Could not parse ${e} as JSON.${l} ${a.message}`)}}return H(`${ko(e)} is a binary plan file, converting with terraform show -json.`),$o(e,t)}async function $o(e,t){let r=t.terraformBin||"terraform",{code:n,stdout:o,stderr:a}=await br(r,["show","-json",e],{cwd:t.workingDirectory||process.cwd()});if(n!==0)throw new Error(`\`${r} show -json ${e}\` exited with ${n}. The working directory must be initialised with the same backend and providers that produced the plan.
${a.trim()}`);let l=o.toString("utf8");try{return JSON.parse(l)}catch(i){throw new Error(`terraform produced output that is not valid JSON: ${i.message}`)}}async function yr(e){if(!process.env.GITHUB_STEP_SUMMARY){B("GITHUB_STEP_SUMMARY is not set; skipping the job summary.");return}try{rt(e)}catch(t){L(`Could not write the job summary: ${ke(t)}`)}}var wr="tf-diff-viz.json",et="index.html";function Ro(e="repeat-threshold"){return ft(j(e),`Input "${e}"`)}function So(e,t){let{counts:r}=e;k("slug",e.slug),k("label",e.label),k("out-dir",t),k("report-file",ie(t,et)),k("model-file",ie(t,wr)),k("create",r.create),k("update",r.update),k("delete",r.delete),k("replace",r.replace),k("read",r.read),k("total",S(r)),k("destructive",_(r)),k("has-changes",S(r)>0),k("errored",e.errored),k("summary",O(r))}async function _o(){let e=j("plan",{required:!0}),t=A("working-directory"),r=To(A("out-dir","tf-diff-viz-report")),n=Tt(A("fail-on")),o=hr({prNumber:we("pr-number",0)||void 0,headSha:A("head-sha")||void 0}),a=A("label")||A("workspace")||t||Ao(process.cwd());H(`Reading plan ${e} for "${a}".`);let l=await vr(e,{workingDirectory:t||void 0,terraformBin:A("terraform-bin")||void 0}),i=Ct(l,{label:a,slug:A("slug")||pe(a),directory:t||void 0,workspace:A("workspace")||void 0,includeDataSources:K("include-data-sources",!1),includeDrift:K("include-drift",!0),maxAttrsPerResource:we("max-attributes",500),maxResources:we("max-resources",2e3),repeatThreshold:Ro(),meta:{repo:o.slug,sha:o.headSha,...o.ref?{ref:o.ref}:{},...o.prNumber?{prNumber:o.prNumber}:{},...o.runId?{runId:o.runId}:{},...o.runUrl?{runUrl:o.runUrl}:{},...o.actor?{actor:o.actor}:{}}}),d=A("report-url");d&&(i.reportUrl=d),H(`${i.label}: ${O(i.counts)}.`);let s={schema:i.schema,generatedAt:i.generatedAt,workspaces:[i],counts:yt(ee(),i.counts),meta:i.meta},c=A("title","Terraform plan"),p=Et(A("theme"));await Co(r,{recursive:!0}),await xr(ie(r,wr),`${JSON.stringify(i,null,2)}
`,"utf8"),await xr(ie(r,et),ur(s,{title:`${c} \u2014 ${i.label}`,theme:p}),"utf8"),H(`Wrote ${ie(r,et)}`),K("job-summary",!0)&&await yr(Bt(s,{title:c,...o.runUrl?{runUrl:o.runUrl}:{}}));let f=Rt(i.counts,i.errored,n);if(K("check",!0)){let g=mr();if(!g)L("`check` is enabled but no `github-token` was provided; skipping the check run.");else{let m=A("check-name")||`terraform plan (${i.label})`,h=Gt(i),v=await pr({octokit:nt(g),owner:o.owner,repo:o.repo,headSha:o.headSha,name:m,conclusion:f.conclusion,title:h.title,summary:h.summary,text:h.text,detailsUrl:i.reportUrl||o.runUrl||""});v.url&&(H(`Check run ${v.action}: ${v.url}`),k("check-url",v.url))}}So(i,r),f.conclusion==="failure"&&K("fail-step",!0)?_e(f.reason):f.conclusion==="failure"&&L(f.reason)}_o().catch(e=>{_e(ke(e))});
