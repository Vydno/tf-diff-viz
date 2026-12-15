#!/usr/bin/env node
import{spawn as Cn,spawnSync as Rn}from"node:child_process";import{mkdtempSync as On}from"node:fs";import{mkdir as Ft,readFile as _n,writeFile as Wt}from"node:fs/promises";import{tmpdir as En}from"node:os";import{extname as Ln,join as J,resolve as de}from"node:path";import{pathToFileURL as In}from"node:url";function $(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}function P(e,t){if(e===t)return!0;if(e===null||t===null||e===void 0||t===void 0||typeof e!=typeof t)return!1;if(Array.isArray(e)||Array.isArray(t))return!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length?!1:e.every((r,n)=>P(r,t[n]));if(typeof e=="object"){let r=e,n=t,a=Object.keys(r),o=Object.keys(n);return a.length!==o.length?!1:a.every(l=>Object.hasOwn(n,l)&&P(r[l],n[l]))}return!1}var Yt=/^[A-Za-z_][A-Za-z0-9_]*$/;function X(e){let t="";for(let r of e)typeof r=="number"?t+=`[${r}]`:Yt.test(r)?t+=t===""?r:`.${r}`:t+=`[${JSON.stringify(r)}]`;return t}function Q(e){return e.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80)||"workspace"}function Me(e,t){if(!t.has(e))return t.add(e),e;for(let r=2;;r++){let n=`${e}-${r}`;if(!t.has(n))return t.add(n),n}}function Z(e){if(typeof e!="string"||e.length>2048)return;let t;try{t=new URL(e.trim())}catch{return}if(!(t.protocol!=="https:"&&t.protocol!=="http:")&&!(t.username||t.password))return t.href.replace(/[()<>[\]\s"'`]/g,r=>encodeURIComponent(r).replace(/[()']/g,n=>`%${n.charCodeAt(0).toString(16).toUpperCase()}`))}function De(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function R(e,t){return e.length<=t?e:`${e.slice(0,Math.max(0,t-1))}\u2026`}var Xt=12,Qt=500;function C(e,t){return e===!0?!0:e===!1||e===null||e===void 0?!1:Array.isArray(e)?typeof t=="number"?e[t]??!1:!1:$(e)&&Object.hasOwn(e,String(t))?e[String(t)]:!1}var Zt=64;function O(e,t=0){return e===!0?!0:e===!1||e===null||e===void 0?!1:t>=Zt?!0:Array.isArray(e)?e.some(r=>O(r,t+1)):$(e)?Object.values(e).some(r=>O(r,t+1)):!1}function qe(e){return $(e)||Array.isArray(e)}function er(e,t){let r=e===void 0,n=t===void 0;return r&&!n?"add":!r&&n?"remove":"update"}function tr(e,t){return t.some(r=>{if(r.length===0)return!1;let n=Math.min(r.length,e.length);for(let a=0;a<n;a++)if(String(r[a])!==String(e[a]))return!1;return!0})}function He(e,t,r,n,a,o={}){let l=o.replacePaths??[],i=o.maxDepth??Xt,c=o.maxAttrs??Qt,s=[],p=!1,u=(h,y,k,A,S,T,q)=>{if(s.length>=c){p=!0;return}let G=O(T),K=O(q),pe=!A&&O(S);s.push({path:X(h),segments:[...h],kind:A?y===void 0?"add":"update":er(y,k),before:G?void 0:y,after:K||A?void 0:k,beforeSensitive:G,afterSensitive:K,unknown:A,...pe?{partlyUnknown:!0}:{},forcesReplacement:tr(h,l)})},f=(h,y,k,A,S,T,q)=>{if(p)return;let G=A===!0,K=S===!0,pe=T===!0;if(G){u(h,y,k,!0,A,S,T);return}if(K||pe){P(y,k)||u(h,y,k,!1,A,S,T);return}if(!qe(y)&&!qe(k)||q>=i){P(y,k)||u(h,y,k,!1,A,S,T);return}let ue=Array.isArray(y),fe=Array.isArray(k),ge=$(y),he=$(k),Gt=(ue||y==null)&&(fe||k==null)&&(ue||fe),Kt=(ge||y==null)&&(he||k==null)&&(ge||he);if(Gt){let _=ue?y:[],E=fe?k:[],Y=Math.max(_.length,E.length);for(let x=0;x<Y;x++){if(p)return;f([...h,x],x<_.length?_[x]:void 0,x<E.length?E[x]:void 0,C(A,x),C(S,x),C(T,x),q+1)}return}if(Kt){let _=ge?y:{},E=he?k:{},Y=new Set([...Object.keys(_),...Object.keys(E)]);if($(A))for(let x of Object.keys(A))Y.add(x);for(let x of[...Y].sort()){if(p)return;f([...h,x],Object.hasOwn(_,x)?_[x]:void 0,Object.hasOwn(E,x)?E[x]:void 0,C(A,x),C(S,x),C(T,x),q+1)}return}P(y,k)||u(h,y,k,!1,A,S,T)},g=$(e)?e:{},m=$(t)?t:{},b=new Set([...Object.keys(g),...Object.keys(m)]);if($(r))for(let h of Object.keys(r))b.add(h);let v=0;for(let h of[...b].sort()){let y=s.length;f([h],Object.hasOwn(g,h)?g[h]:void 0,Object.hasOwn(m,h)?m[h]:void 0,C(r,h),C(n,h),C(a,h),1),s.length===y&&!p&&v++}return{attrs:s,unchangedCount:v,truncated:p}}var rr=/(secret|password|passwd|token|credential|private|auth|api[_-]?key|access[_-]?key|client[_-]?secret|session|signature|certificate)/i,nr=200;function ar(e,t){if(rr.test(e))return{name:e,redacted:!0,computed:!1};if($(t)){let r=t;if(Object.hasOwn(r,"constant_value")){let n=r.constant_value,a=typeof n=="string"?n:JSON.stringify(n);return a!==void 0&&a.length>nr?{name:e,redacted:!1,computed:!0}:{name:e,redacted:!1,computed:!1,value:n??null}}if(Array.isArray(r.references)&&r.references.length>0)return{name:e,redacted:!1,computed:!0,references:r.references}}return{name:e,redacted:!1,computed:!0}}function Fe(e,t,r){if(e){for(let n of e.resources??[])!n.address||!n.provider_config_key||r.set(`${t}${n.address}`,n.provider_config_key);for(let[n,a]of Object.entries(e.module_calls??{}))Fe(a?.module,`${t}module.${n}.`,r)}}function or(e){return e.replace(/\[[^\]]*\]$/,"")}function sr(e,t){return t?`${e}.${t}`:e}function We(e,t){let r=$(e)?e:{},n=r.provider_config??{},a=t,o=new Map;for(let[c,s]of Object.entries(n)){let p=s.name??c.split(":").pop()?.split(".")[0]??c,u={key:c,name:p,label:sr(p,s.alias),fullName:s.full_name??"",module:s.module_address??"",settings:Object.entries(s.expressions??{}).map(([f,g])=>ar(f,g)).sort((f,g)=>f.name.localeCompare(g.name)),resourceCount:0,changeCount:0,inferred:!1};s.alias&&(u.alias=s.alias),s.version_constraint&&(u.versionConstraint=s.version_constraint),o.set(c,u)}let l=new Map;Fe(r.root_module,"",l);let i=c=>{for(let[s,p]of o)if(p.name===c&&!p.alias&&p.module==="")return s;for(let[s,p]of o)if(p.name===c)return s};for(let c of a){let s=c.address;if(!s)continue;let p=(c.provider_name??"").split("/").pop()??"",u=l.get(or(s)),f=u&&o.has(u)?u:void 0;f??=i(p),f===void 0&&(f=p||"(unknown)",o.has(f)||o.set(f,{key:f,name:p||"(unknown)",label:p||"(unknown)",fullName:c.provider_name??"",module:"",settings:[],resourceCount:0,changeCount:0,inferred:!0}));let g=o.get(f);!g.fullName&&c.provider_name&&(g.fullName=c.provider_name),g.resourceCount+=1;let m=c.change?.actions??[];m.length===0||m.length===1&&m[0]==="no-op"||(g.changeCount+=1)}return[...o.values()].sort((c,s)=>s.changeCount-c.changeCount||c.module.localeCompare(s.module)||c.label.localeCompare(s.label))}import{createHash as ir}from"node:crypto";var te=5,H=2,me=1e6,Je=50,lr=500,dr=100,cr=64,pr=256;function Ve(e,t){let r=(e??"").trim();if(r==="")return te;let n=/^\d{1,16}$/.test(r)?Number(r):NaN;if(n===0||n>=H&&n<=me)return n;throw new Error(`${t} must be 0 (off) or a whole number from ${H} to ${me}, got "${e??""}".`)}function Ge(e){return e===0?0:typeof e=="number"&&Number.isSafeInteger(e)&&e>=H&&e<=me?e:te}function ee(e,t=0){if(t>=cr)return;if(e===null||typeof e!="object")return JSON.stringify(e);let r=[];if(Array.isArray(e)){for(let n of e){let a=ee(n??null,t+1);if(a===void 0)return;r.push(a)}return`[${r.join(",")}]`}for(let n of Object.keys(e).sort()){let a=e[n];if(a===void 0)continue;let o=ee(a,t+1);if(o===void 0)return;r.push(`${JSON.stringify(n)}:${o}`)}return`{${r.join(",")}}`}var Ue="-";function be(e){let t=e.before===void 0?Ue:ee(e.before),r=e.after===void 0?Ue:ee(e.after);if(t===void 0||r===void 0)return;let n=`${JSON.stringify(e.path)}${e.kind}
${t}
${r}`;return n.length<=pr?`=${n}`:`#${ir("sha256").update(n,"utf8").digest("base64")}`}function Ke(e){return e.action==="update"||e.action==="replace"}function Ye(e){return!e.beforeSensitive&&!e.afterSensitive&&!e.unknown&&e.partlyUnknown!==!0&&!e.forcesReplacement}function ve(e,t){return e<t?-1:e>t?1:0}function Be(e,t){for(let r=0;r<e.length;r++){let n=e[r];if(Ke(n))for(let a of n.attrs)Ye(a)&&t(r,a)}}function Xe(e,t){if(!(t>=H))return[];let r=new Map;Be(e,(o,l)=>{let i=r.get(l.path);i?i.last!==o&&(i.count+=1,i.last=o):r.set(l.path,{count:1,last:o})});let n=new Map;Be(e,(o,l)=>{if((r.get(l.path)?.count??0)<t)return;let i=be(l);if(i===void 0)return;let c=n.get(i);c?c.members[c.members.length-1]!==o&&c.members.push(o):n.set(i,{attr:l,members:[o]})});let a=[];for(let o of n.values())o.members.length>=t&&a.push(o);return a.sort((o,l)=>l.members.length-o.members.length||ve(o.attr.path,l.attr.path)||ve(o.attr.kind,l.attr.kind)||o.members[0]-l.members[0]),a.slice(0,Je).map(o=>ur(o,e))}function ur(e,t){let r=new Set;for(let n of e.members)r.add(t[n].module);return{path:e.attr.path,kind:e.attr.kind,before:e.attr.before,after:e.attr.after,addresses:e.members.slice(0,lr).map(n=>t[n].address),modules:[...r].sort(ve).slice(0,dr),resourceCount:e.members.length,moduleCount:r.size}}function Qe(e,t){let r=new Map,n=new Set,a=t.slice(0,Je);a.forEach((s,p)=>{let u=be(s);u===void 0||r.has(u)||(r.set(u,p),n.add(s.path))});let o=a.map(()=>[]),l=[];for(let s=0;s<e.length;s++){let p=e[s],u;Ke(p)&&p.attrs.forEach((f,g)=>{if(!n.has(f.path)||!Ye(f))return;let m=be(f),b=m===void 0?void 0:r.get(m);if(b===void 0)return;u??=new Array(p.attrs.length).fill(-1),u[g]=b;let v=o[b];v[v.length-1]!==s&&v.push(s)}),l.push(u)}let i=new Map,c=[];return a.forEach((s,p)=>{let u=o[p];u.length<H||(i.set(p,c.length),c.push({change:s,members:u}))}),{patterns:c,rows:l.map(s=>{if(!s)return;let p=s.map(u=>i.get(u)??-1);return p.some(u=>u>=0)?p:void 0})}}var F=["create","update","replace","delete","forget","read"];function W(){return{create:0,update:0,replace:0,delete:0,forget:0,read:0,"no-op":0}}function Ze(e,t){let r=W();for(let n of Object.keys(r))r[n]=e[n]+t[n];return r}function z(e){return e.create+e.update+e.replace+e.delete+e.forget}function ye(e){return e.delete+e.replace}var L=class extends Error{};function nt(e){let t=e??[];if(t.length===0||t.length===1&&t[0]==="no-op")return{action:"no-op",createBeforeDestroy:!1};if(t.length===1){let a=t[0];if(a==="create"||a==="read"||a==="update"||a==="delete"||a==="forget")return{action:a,createBeforeDestroy:!1}}let r=t.includes("create"),n=t.includes("delete");return r&&n?{action:"replace",createBeforeDestroy:t[0]==="create"}:n?{action:"delete",createBeforeDestroy:!1}:r?{action:"create",createBeforeDestroy:!1}:t.includes("forget")?{action:"forget",createBeforeDestroy:!1}:{action:"update",createBeforeDestroy:!1}}function fr(e){if(!e)return"";let t=e.split("/");return t[t.length-1]??""}function et(e,t){let r=e.change??{},{action:n,createBeforeDestroy:a}=nt(r.actions),{attrs:o,unchangedCount:l,truncated:i}=He(r.before,r.after,r.after_unknown,r.before_sensitive,r.after_sensitive,{replacePaths:r.replace_paths??[],maxAttrs:t}),c=e.module_address??"",s={address:e.address??"(unknown)",module:c,type:e.type??"",name:e.name??"",mode:e.mode==="data"?"data":"managed",provider:fr(e.provider_name),action:n,createBeforeDestroy:a,attrs:o,unchangedCount:l,attrsTruncated:i,forcesReplacementPaths:o.filter(p=>p.forcesReplacement).map(p=>p.path)};return e.index!==void 0&&(s.index=e.index),e.action_reason&&(s.actionReason=e.action_reason),e.previous_address&&e.previous_address!==e.address&&(s.previousAddress=e.previous_address),r.importing?.id&&(s.importId=r.importing.id),e.deposed&&(s.deposed=e.deposed),s}function gr(e,t){let{action:r}=nt(t.actions),n=O(t.before_sensitive)||O(t.after_sensitive),a=t.after_unknown===!0;return{name:e,action:r,before:n?void 0:t.before,after:n||a?void 0:t.after,sensitive:n,unknown:a}}var tt={delete:0,replace:1,forget:2,update:3,create:4,read:5,"no-op":6};function rt(e,t){let r=tt[e.action]-tt[t.action];return r!==0?r:e.address.localeCompare(t.address)}function at(e,t){if(!$(e))throw new L("Plan JSON root is not an object.");let r=e;if(!Array.isArray(r.resource_changes))throw r.values!==void 0?new L("This file looks like terraform state, not a plan. Run `terraform show -json <planfile>` against a saved plan (`terraform plan -out=tfplan`), not `terraform show -json` with no argument."):new L("Plan JSON has no `resource_changes` array. Expected the output of `terraform show -json <planfile>`.");let n=t.maxAttrsPerResource??500,a=t.maxResources??2e3,o=t.includeDataSources??!1,l=Ge(t.repeatThreshold??te),i=W(),c=[],s=[];for(let v of r.resource_changes){let h=et(v,n);i[h.action]+=1,h.action!=="no-op"&&(h.mode==="data"||h.action==="read"?s.push(h):c.push(h))}c.sort(rt),s.sort(rt);let p=c.slice(0,a),u=s.slice(0,a),f=[];if((t.includeDrift??!0)&&Array.isArray(r.resource_drift))for(let v of r.resource_drift){let h=et(v,n);h.action!=="no-op"&&f.push(h)}let g=[];if($(r.output_changes)){for(let[v,h]of Object.entries(r.output_changes)){let y=gr(v,h);y.action!=="no-op"&&g.push(y)}g.sort((v,h)=>v.name.localeCompare(h.name))}let m=(t.now??(()=>new Date))(),b={schema:2,label:t.label,slug:t.slug??Q(t.label),terraformVersion:r.terraform_version??"unknown",formatVersion:r.format_version??"unknown",generatedAt:m.toISOString(),errored:r.errored===!0,counts:i,resources:p,dataReads:u,repeated:Xe(p,l),repeatThreshold:l,drift:f,outputs:g,providers:We(r.configuration,r.resource_changes),meta:t.meta??{}};return o&&(b.dataReadsInMarkdown=!0),t.directory&&(b.directory=t.directory),t.workspace&&(b.workspace=t.workspace),r.timestamp&&(b.planTimestamp=r.timestamp),c.length>p.length&&(b.resourcesTruncated={shown:p.length,total:c.length}),b}import{createHash as Nr}from"node:crypto";var U=["terraform","github","aws"],re="terraform",it={terraform:"Terraform",github:"GitHub",aws:"AWS"};function lt(e){let t=(e??"").trim().toLowerCase();if(t==="")return re;if(U.includes(t))return t;throw new Error(`Invalid theme "${e}". Expected one of: ${U.join(", ")}.`)}var dt='ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',ct='-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif',pt={"font-ui":ct,"font-mono":dt,bg:"#ffffff","bg-sunken":"#fafafa",surface:"#ffffff","surface-alt":"#f1f2f3",border:"#dedfe3","border-strong":"#b1b2b7",text:"#0c0c0e","text-muted":"#3b3d45","text-faint":"#656a76",accent:"#1060ff","accent-contrast":"#ffffff",focus:"#1060ff",link:"#1060ff",create:"#00781e",update:"#9e4b00",delete:"#c00005",replace:"#911ced",read:"#0c56e9",forget:"#656a76","create-bg":"#f2fbf6","update-bg":"#fff9e8","delete-bg":"#fff5f5","replace-bg":"#f9f2ff","read-bg":"#f2f8ff","forget-bg":"#f1f2f3","topbar-bg":"#0c0c0e","topbar-text":"#efeff1","topbar-muted":"#b2b6bd","topbar-border":"#3b3d45","topbar-link":"#8ac5ff",mark:"#a067da",shadow:"0 1px 1px rgba(101, 106, 118, 0.05), 0 2px 2px rgba(101, 106, 118, 0.05)",radius:"6px","radius-sm":"5px","radius-btn":"5px"},hr={...pt,bg:"#15181e","bg-sunken":"#0d0e12",surface:"#15181e","surface-alt":"#1e2128",border:"#373a42","border-strong":"#656a76",text:"#efeff1","text-muted":"#c2c5cb","text-faint":"#8c909c",accent:"#2b89ff",focus:"#2b89ff",link:"#6aa9ff",create:"#4cc45a",update:"#f0a030",delete:"#ff6b70",replace:"#c18bff",read:"#6aa9ff",forget:"#8c909c","create-bg":"rgba(76, 196, 90, 0.12)","update-bg":"rgba(240, 160, 48, 0.12)","delete-bg":"rgba(255, 107, 112, 0.12)","replace-bg":"rgba(193, 139, 255, 0.12)","read-bg":"rgba(106, 169, 255, 0.12)","forget-bg":"rgba(140, 144, 156, 0.16)","topbar-bg":"#000000","topbar-border":"#373a42","topbar-link":"#6aa9ff",shadow:"0 1px 2px rgba(0, 0, 0, 0.5)"},ut={"font-ui":ct,"font-mono":dt,bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f6f8fa",border:"#d1d9e0","border-strong":"#818b98",text:"#1f2328","text-muted":"#59636e","text-faint":"#6e7781",accent:"#0969da","accent-contrast":"#ffffff",focus:"#0969da",link:"#0969da",create:"#1a7f37",update:"#9a6700",delete:"#d1242f",replace:"#8250df",read:"#0969da",forget:"#59636e","create-bg":"#dafbe1","update-bg":"#fff8c5","delete-bg":"#ffebe9","replace-bg":"#fbefff","read-bg":"#ddf4ff","forget-bg":"#f6f8fa","topbar-bg":"#f6f8fa","topbar-text":"#1f2328","topbar-muted":"#59636e","topbar-border":"#d1d9e0","topbar-link":"#0969da",mark:"#1f2328",shadow:"0 1px 0 rgba(31, 35, 40, 0.04)",radius:"6px","radius-sm":"6px","radius-btn":"6px"},mr={...ut,bg:"#0d1117","bg-sunken":"#0d1117",surface:"#0d1117","surface-alt":"#151b23",border:"#3d444d","border-strong":"#656c76",text:"#f0f6fc","text-muted":"#9198a1","text-faint":"#7d8590",accent:"#4493f8",focus:"#1f6feb",link:"#4493f8",create:"#3fb950",update:"#d29922",delete:"#f85149",replace:"#ab7df8",read:"#4493f8",forget:"#9198a1","create-bg":"rgba(46, 160, 67, 0.15)","update-bg":"rgba(187, 128, 9, 0.15)","delete-bg":"rgba(248, 81, 73, 0.15)","replace-bg":"rgba(171, 125, 248, 0.15)","read-bg":"rgba(56, 139, 253, 0.15)","forget-bg":"rgba(101, 108, 118, 0.2)","topbar-bg":"#010409","topbar-text":"#f0f6fc","topbar-muted":"#9198a1","topbar-border":"#3d444d","topbar-link":"#4493f8",mark:"#f0f6fc",shadow:"0 0 0 transparent"},ft={"font-ui":'"Amazon Ember", "Open Sans", "Helvetica Neue", Roboto, Arial, sans-serif',"font-mono":'Monaco, Menlo, Consolas, "Courier Prime", Courier, "Courier New", monospace',bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f9f9fa",border:"#c6c6cd","border-strong":"#8c8c94",text:"#0f141a","text-muted":"#424650","text-faint":"#656871",accent:"#006ce0","accent-contrast":"#ffffff",focus:"#006ce0",link:"#006ce0",create:"#00802f",update:"#855900",delete:"#db0000",replace:"#7300e5",read:"#006ce0",forget:"#656871","create-bg":"#effff1","update-bg":"#fffef0","delete-bg":"#fff5f5","replace-bg":"#f7f0ff","read-bg":"#f0fbff","forget-bg":"#f3f3f7","topbar-bg":"#161d26","topbar-text":"#dedee3","topbar-muted":"#a4a4ad","topbar-border":"#424650","topbar-link":"#75cfff",mark:"#ff9900",shadow:"0 0 0 transparent",radius:"16px","radius-sm":"8px","radius-btn":"20px"},br={...ft,bg:"#161d26","bg-sunken":"#161d26",surface:"#161d26","surface-alt":"#1b232d",border:"#424650","border-strong":"#656871",text:"#dedee3","text-muted":"#c6c6cd","text-faint":"#8c8c94",accent:"#42b4ff","accent-contrast":"#0f141a",focus:"#42b4ff",link:"#42b4ff",create:"#2bb534",update:"#fbd332",delete:"#ff7a7a",replace:"#bf80ff",read:"#42b4ff",forget:"#a4a4ad","create-bg":"rgba(43, 181, 52, 0.12)","update-bg":"rgba(251, 211, 50, 0.1)","delete-bg":"rgba(255, 122, 122, 0.12)","replace-bg":"rgba(191, 128, 255, 0.12)","read-bg":"rgba(66, 180, 255, 0.12)","forget-bg":"rgba(164, 164, 173, 0.12)","topbar-bg":"#0f141a"},ot={terraform:{light:pt,dark:hr},github:{light:ut,dark:mr},aws:{light:ft,dark:br}},vr=String.raw`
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
`,yr=String.raw`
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
`,xr=String.raw`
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
`;function gt(){return[vr,yr,xr].map(e=>e.trim()).join(`

`)}function st(e,t){let r=Object.entries(t).map(([n,a])=>`  --${n}: ${a};`).join(`
`);return`${e} {
${r}
}`}function ht(){let e=[];for(let t of U){let r=t===re?`:root, [data-skin="${t}"]`:`[data-skin="${t}"]`;e.push(st(r,ot[t].light)),e.push(st(`[data-skin="${t}"][data-theme="dark"]`,ot[t].dark))}return e.join(`

`)}var mt="(known after apply)",we="(sensitive value)",I={create:"+",update:"~",delete:"-",replace:"\xB1",read:"<=",forget:"\u2298","no-op":" "},M={create:"to add",update:"to change",delete:"to destroy",replace:"to replace",read:"to read",forget:"to forget","no-op":"unchanged"},ke={create:"create",update:"update",delete:"destroy",replace:"replace",read:"read",forget:"forget","no-op":"no change"},wr={replace_because_tainted:"resource is tainted, so it must be replaced",replace_because_cannot_update:"an immutable attribute changed, so it must be replaced",replace_by_request:"replacement was requested with -replace",replace_by_triggers:"a replace_triggered_by reference changed",delete_because_no_resource_config:"the resource block was removed from the configuration",delete_because_no_module:"the containing module call was removed",delete_because_wrong_repetition:"count/for_each repetition changed",delete_because_count_index:"the count index is out of range",delete_because_each_key:"the for_each key no longer exists",delete_because_no_move_target:"the move target does not exist",read_because_config_unknown:"the configuration contains unknown values",read_because_dependency_pending:"a dependency has pending changes",read_because_check_nested:"read as part of a check block"};function $e(e){if(e)return wr[e]??e.replace(/_/g," ")}var kr=2e4;function $r(e){if(e.length>kr)return;let t=e.trim();if(t.startsWith("{")||t.startsWith("["))try{let r=JSON.parse(t);if(typeof r=="object"&&r!==null)return JSON.stringify(r,null,2)}catch{}if(e.includes(`
`))return e}function j(e,t={}){let r=t.maxLength??400;if(e===void 0||e===null)return"null";let n;return typeof e=="string"?n=(t.expand?$r(e):void 0)??JSON.stringify(e):n=t.pretty?JSON.stringify(e,null,2):JSON.stringify(e),R(n,r)}function ne(e){return e.kind==="add"?"+":e.kind==="remove"?"-":"~"}var ca=1024*1024;function ae(e){let t=F.filter(r=>r!=="read"&&e[r]>0).map(r=>`${e[r]} ${M[r]}`);return t.length>0?t.join(", "):"no changes"}function oe(e,t){let r=e.split(`
`),n=[];for(let a=0;a<r.length;a++){let o=(r[a]??"").trimStart();if(o.trim()===""||t&&o.startsWith("//"))continue;if(o.startsWith("/*")){let i=a,c=o.indexOf("*/",2);for(;c===-1&&i+1<r.length;)i++,c=(r[i]??"").indexOf("*/");let s=i===a?o:r[i]??"";if(c!==-1&&s.slice(c+2).trim()===""){a=i;continue}for(let p=a;p<=i;p++)n.push((r[p]??"").trimStart());a=i;continue}n.push(o);let l=o.lastIndexOf("/*");if(l!==-1&&o.indexOf("*/",l+2)===-1){n.push(...r.slice(a+1));break}}return n.join(`
`)+`
`}var Ar=String.raw`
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
`,Ae=oe(Ar,!0);var Sr=40,Tr=8,Se=3,Cr=2,Te=["create","update","replace","delete","forget"];function se(e){return e==="delete"||e==="replace"}function bt(e){let t={create:0,update:0,replace:0,delete:0,forget:0};for(let r of e)Te.includes(r.action)&&(t[r.action]+=1);return t}function vt(e){return e.delete+e.replace>0}function Rr(e,t){let r=t[0];return r===void 0?e:X([r])}function Ce(e){let t=[],r=[];for(let n of e.attrs){let a=Rr(n.path,n.segments);a!==""&&(n.forcesReplacement?t.includes(a)||t.push(a):r.includes(a)||r.push(a))}return[...t.map(n=>({path:n,forces:!0})),...r.filter(n=>!t.includes(n)).map(n=>({path:n,forces:!1}))]}function yt(e){let t={update:0,add:0,remove:0};for(let r of e.attrs)t[r.kind]+=1;return t}function xt(e){return e.forcesReplacementPaths.length>0||e.attrs.some(t=>t.forcesReplacement)}function Or(e,t=Cr){if(e.length<2)return[];let r=new Map;for(let n of e)if(!(n.action!=="update"&&n.action!=="replace"))for(let{path:a}of Ce(n))r.set(a,(r.get(a)??0)+1);return[...r.entries()].filter(([,n])=>n>=2).sort(([n,a],[o,l])=>l-a||(n<o?-1:n>o?1:0)).slice(0,t)}function _r(e){return e.length===0?"":`most changed: ${e.map(([t,r])=>`${t} (${r})`).join(", ")}`}function ie(e){return e===""?"root module":e}function Er(e,t){return e.localeCompare(t)}function wt(e,t){let r=new Map;for(let n of e){let a=t(n),o=r.get(a);o?o.push(n):r.set(a,[n])}return[...r.entries()].sort(([n],[a])=>Er(n,a))}function B(e){return wt(e,t=>t.module||"")}function Lr(e){return wt(e,t=>t.res.type)}function kt(e,t,r=n=>_r(Or(n))){let n=e.length<=Sr,a=new Map,o=new Map;for(let{res:i}of e){let c=a.get(i.type)??new Set;c.add(i.module||""),a.set(i.type,c);let s=o.get(i.type)??[];s.push(i),o.set(i.type,s)}let l=new Set;return B(e.map(i=>({module:i.res.module,p:i}))).map(([i,c])=>{let s=c.map(g=>g.p),p=bt(s.map(g=>g.res)),u=t(`group-${i||"root"}`),f=Lr(s).map(([g,m])=>{let b=bt(m.map(h=>h.res)),v={type:g,id:t(`group-${i||"root"}--${g}`),members:m,tally:b,open:m.length<=Tr||vt(b),hint:r(m.map(h=>h.res))};return(a.get(g)?.size??0)>1&&!l.has(g)&&(l.add(g),v.typeHint=r(o.get(g)??[])),v});return{module:i,id:u,types:f,size:s.length,tally:p,open:n||vt(p)}})}var Ir=ht(),jr=gt(),Re=oe(String.raw`
*, *::before, *::after { box-sizing: border-box; }

:root {
  color-scheme: light dark;

  /* Kept in sync with the real element by the client script: the top bar grows
     when its contents wrap, and every sticky offset below depends on it. */
  --topbar-h: 54px;
  --main-pad: 28px;
}

${Ir}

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

${jr}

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
`,!1);var Ot=110,Pr=10,zr=encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#7b42bc" d="M8 1l6 7-6 7-6-7z"/></svg>'),d=De;function D(e,t,r){return`<span class="val ${r?"val-special":t}">${d(e)}</span>`}function _t(e){return e.kind==="add"?"dl-add":e.kind==="remove"?"dl-remove":"dl-update"}function Et(e,t,r,n){let a=e.beforeSensitive,o=e.unknown||e.afterSensitive,l=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",i=`<span class="dl-g">${d(ne(e))}</span>`,c=`<span class="dl-p">${d(e.path)}</span>`,s;return e.kind==="add"?s=D(r,"val-after",o):e.kind==="remove"?s=D(t,"val-before",a):s=D(t,"val-before",a)+'<span class="arrow">\u2192</span>'+D(r,"val-after",o),`<div class="dl ${_t(e)}${n}">${i}<div class="dl-body">${c}<span class="dl-eq">=</span>${s}${l}</div></div>`}function je(e,t=!1,r){let n=t?" dl-rep":"",a=e.beforeSensitive,o=e.unknown||e.afterSensitive,l=m=>({before:e.beforeSensitive?we:j(e.before,{pretty:!0,expand:m,maxLength:r}),after:e.unknown?mt:e.afterSensitive?we:j(e.after,{pretty:!0,expand:m,maxLength:r})}),i=l(!1);if(i.before.length+i.after.length<=Ot&&!i.before.includes(`
`)&&!i.after.includes(`
`))return Et(e,i.before,i.after,n);let s=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",p=`<span class="dl-g">${d(ne(e))}</span>`,u=`<span class="dl-p">${d(e.path)}</span>`,f=l(!0),g=[];return e.kind!=="add"&&g.push(D(`- ${f.before}`,"val-before",a)),e.kind!=="remove"&&g.push(D(`+ ${f.after}`,"val-after",o)),`<div class="dl ${_t(e)}${n}">${p}<div class="dl-body">${u}${s}</div><pre>${g.join(`
`)}</pre></div>`}function Mr(e){let t=[e.address,e.type,e.name,e.module,e.provider,e.action];for(let r of e.attrs.slice(0,80)){t.push(r.path);for(let n of[r.before,r.after])typeof n=="string"&&n.length<=60?t.push(n):(typeof n=="number"||typeof n=="boolean")&&t.push(String(n))}return t.join(" ").toLowerCase().slice(0,4e3)}function le(e,t,r){let n=`${e}--${t.replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"")}`;if(!r.has(n))return r.add(n),n;for(let a=2;;a++){let o=`${n}-${a}`;if(!r.has(o))return r.add(o),o}}var N=e=>`<span class="sr">${d(e)}</span>`;function Dr(e){let t=e.module&&e.address.startsWith(`${e.module}.`)?`${e.module}.`:"",r=`<span class="addr-own">${d(e.address.slice(t.length))}</span>`;return`<span class="addr">${t?`<span class="addr-mod">${d(t)}</span>`:""}${r}</span>`}function qr(e,t){let r=Ce(e);if(r.length===0)return"";let n=r.slice(0,Se).map(({path:o,forces:l})=>`<span class="chip${l?" chip-forces":""}">${d(o)}</span>`),a=r.length-Se;return a>0&&n.push(`<span class="chip chip-more">+${a}${N(" more")}</span>`),t&&n.push('<span class="chip chip-rep">only repeated changes</span>'),`<span class="chips">${n.join("")}</span>`}var $t=3;function Hr(e){let t=e.length,r=e.slice(0,$t).map(n=>n.path);return t>$t&&r.push("\u2026"),`<div class="hidden-note rep-note">+${t} repeated change${t===1?"":"s"} folded (${d(r.join(", "))})</div>`}function Fr(e){let t=yt(e),r=[["update","~",t.update],["create","+",t.add],["delete","-",t.remove]].filter(([,,n])=>n>0).map(([n,a,o])=>`<span class="c-${n}">${a}${o}</span>`);return r.length===0?"":`<span class="acnt">${r.join("")}</span>`}function Ne(e,t,r,n=!1,a){let o=[];xt(e)&&o.push('<span class="flag flag-forces">forces replacement</span>'),e.action==="replace"&&o.push(`<span class="flag flag-replace">${e.createBeforeDestroy?"create before destroy":"destroy then create"}</span>`),e.importId&&o.push(`<span class="flag flag-import">import ${d(e.importId)}</span>`),e.previousAddress&&o.push(`<span class="flag flag-move">moved from ${d(e.previousAddress)}</span>`),e.deposed&&o.push('<span class="flag flag-replace">deposed</span>');let l=$e(e.actionReason),i=l?`<p class="reason">${d(l)}</p>`:"",c=b=>a?.[b]??-1,s=b=>e.action==="update"&&c(b)>=0,p=e.attrs.map((b,v)=>je(b,s(v))).join(""),u=e.attrs.filter((b,v)=>s(v)),f=[...new Set(e.attrs.map((b,v)=>c(v)).filter(b=>b>=0))].sort((b,v)=>b-v),g=u.length>0&&u.length===e.attrs.length&&!e.attrsTruncated,m=[];return u.length>0&&m.push(Hr(u)),e.unchangedCount>0&&m.push(`<div class="hidden-note"># (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)</div>`),e.attrsTruncated&&m.push('<div class="hidden-note"># attribute list truncated \u2014 see the full plan output</div>'),e.attrs.length===0&&e.unchangedCount===0&&m.push('<div class="hidden-note"># no attribute level diff available</div>'),[`<details class="res res-${e.action}" id="${d(t)}" data-action="${d(e.action)}" data-search="${d(Mr(e))}"${f.length>0?` data-rep="${f.join(" ")}"`:""}${r?" open":""}>`,"<summary>",'<span class="chev">\u25B6</span>',`<span class="tag tag-${e.action}">${d(I[e.action])} ${d(ke[e.action])}</span>`,Dr(e),qr(e,g),o.join(""),Fr(e),n?`<span class="kind">${d(e.provider)}${e.provider&&e.type?" \xB7 ":""}${d(e.type)}</span>`:"","</summary>",`<div class="res-body">${i}${p}${m.join("")}`,`<button type="button" class="icon-btn anchor-btn js-anchor" data-anchor="${d(t)}">link</button>`,"</div>","</details>"].join("")}function Wr(e){let t;return e.redacted?t='<span class="val val-special">(withheld \u2014 the key name looks like a credential)</span>':e.references&&e.references.length>0?t=`<span class="val val-special">from ${d(e.references.join(", "))}</span>`:e.computed?t='<span class="val val-special">(set by an expression or a nested block)</span>':t=`<span class="val val-only">${d(j(e.value,{maxLength:200}))}</span>`,`<div class="ps"><span class="ps-k">${d(e.name)}</span><span class="dl-eq">=</span>${t}</div>`}function Ur(e){let t=[];e.alias&&t.push(`<span class="prov-badge alias">alias ${d(e.alias)}</span>`),e.module&&t.push(`<span class="prov-badge">${d(e.module)}</span>`),e.versionConstraint&&t.push(`<span class="prov-badge">${d(e.versionConstraint)}</span>`),e.inferred&&t.push('<span class="prov-badge">inferred</span>');let r=e.resourceCount===0?"no resources":`${e.resourceCount} resource${e.resourceCount===1?"":"s"}`+(e.changeCount>0?` \xB7 ${e.changeCount} changing`:" \xB7 unchanged"),n=e.settings.length>0?`<div class="prov-settings">${e.settings.map(Wr).join("")}</div>`:'<div class="prov-none">No configuration in the provider block.</div>';return['<div class="prov">',`<div class="prov-head"><span class="prov-name">${d(e.label)}</span>`,t.join(""),`<span class="prov-count">${d(r)}</span></div>`,e.fullName?`<div class="prov-source">${d(e.fullName)}</div>`:"",n,"</div>"].join("")}function Br(e){let t=e.providers??[];return t.length===0?'<div class="empty"><div class="big">\u2205</div><div>This plan declares no providers.</div></div>':(t.some(a=>a.inferred)?'<p class="prov-note">This plan carries no configuration block, so the list was reconstructed from the resources: aliases and provider settings are unavailable.</p>':`<p class="prov-note">Read from the plan's provider blocks. A root can configure several providers, aliased or not, across different clouds \u2014 region and cloud are properties of these blocks, never of the directory.</p>`)+t.map(Ur).join("")}function Jr(e){return`<div class="stats">${F.filter(r=>r!=="read"||e.read>0).map(r=>{let n=e[r];return[`<div class="stat stat-${r}${n===0?" is-zero":""}">`,`<span class="glyph">${d(I[r])}</span>`,`<b>${n}</b>`,`<span>${d(M[r])}</span>`,"</div>"].join("")}).join("")}</div>`}var Vr=[["module","Module \u203A type"],["type","Type"],["action","Action"],["flat","Flat"]],Gr=[["modules","Modules"],["types","Types"],["resources","Resources"],["attributes","Attributes"]];function At(e,t,r,n){let a=r.map(([o,l])=>`<button type="button" ${t}="${o}" aria-pressed="${o===n}">${d(l)}</button>`).join("");return`<span class="seg-wrap"><span class="seg-label" aria-hidden="true">${d(e)}</span><span class="seg" role="group" aria-label="${d(e)}">${a}</span></span>`}var Lt=!0;function Kr(e,t,r){let n=new Set(t.map(o=>o.action));return['<div class="toolbar">','<input type="search" class="search" placeholder="Filter by address, type or attribute\u2026" aria-label="Filter resources">',`<div class="pills">${F.filter(o=>e[o]>0&&n.has(o)).map(o=>`<button type="button" class="pill" data-filter="${o}" aria-pressed="false">${d(ke[o])}<span class="n">${e[o]}</span></button>`).join("")}</div>`,'<button type="button" class="icon-btn js-expand" data-state="closed">Expand all</button>','<div class="views">',At("Group by","data-group",Vr,"module"),At("Expand to","data-level",Gr,""),r?`<span class="seg"><button type="button" class="fold-btn js-fold" aria-pressed="${Lt}">Fold repeated changes</button></span>`:"","</div>",r?'<div class="rep-active" role="status" hidden><span class="rep-active-label">Only resources with</span><code class="rep-active-what"></code><button type="button" class="icon-btn js-rep-clear">Clear</button></div>':"","</div>"].join("")}function Yr(e){let t=Te.filter(r=>e[r]>0).map(r=>`<span class="c-${r}">${d(I[r])}${e[r]}${N(` ${M[r]}`)}</span>`);return t.length===0?"":`<span class="mini">${t.join("")}</span>`}function It(e,t,r,n){return['<summary class="grp-sum">','<span class="chev">\u25B6</span>',`<span class="grp-name">${d(e)}</span>`,`<span class="badge">${t}${N(t===1?" resource":" resources")}</span>`,Yr(r),n?`<span class="hint">${d(n)}</span>`:"","</summary>"].join("")}function Xr(e,t){let r=e.members.map(a=>Ne(a.res,a.anchor,a.open,!1,t.rows[a.index])).join(""),n=e.typeHint===void 0?"":` data-type-hint="${d(e.typeHint)}"`;return[`<details class="grp grp-type" id="${d(e.id)}" data-type="${d(e.type)}"${n}${e.open?" open":""}>`,It(e.type,e.members.length,e.tally,e.hint),`<div class="grp-body">${r}</div>`,"</details>"].join("")}function Qr(e,t){return[`<details class="grp grp-mod" id="${d(e.id)}"${e.open?" open":""}>`,It(ie(e.module),e.size,e.tally,""),`<div class="grp-body">${e.types.map(r=>Xr(r,t)).join("")}</div>`,"</details>"].join("")}function Zr(e){return B(e.map(t=>({module:t.res.module,p:t}))).map(([t,r])=>{let n=r.map(({p:a})=>Ne(a.res,a.anchor,a.open,!0)).join("");return`<div class="module" data-module="${d(t)}"><h3>${d(ie(t))}</h3>${n}</div>`}).join("")}function en(e){if(e.length===0)return"";let t=e.map(r=>{let n={path:r.name,segments:[r.name],kind:r.action==="create"?"add":r.action==="delete"?"remove":"update",before:r.before,after:r.after,beforeSensitive:r.sensitive,afterSensitive:r.sensitive,unknown:r.unknown,forcesReplacement:!1};return je(n)}).join("");return`<section class="block"><h2>Output changes (${e.length})</h2>${t}</section>`}function tn(e){if(e.length===0)return"";let t=e.map(r=>Ne(r.res,r.anchor,!1,!0)).join("");return['<section class="block">',`<h2>Drift detected outside terraform (${e.length})</h2>`,`<div class="module">${t}</div>`,"</section>"].join("")}function rn(e){return e.length<=1?e.join(""):`${e.slice(0,-1).join(", ")} and ${e[e.length-1]}`}function nn(e,t){if(z(e.counts)===0&&e.resources.length===0){let r=[["outputs",e.outputs.length],["drift",e.drift.length],["data-reads",Pe(e)]].filter(([,a])=>a>0).map(([a,o])=>`${Nt[a]} (${o})`),n=r.length===0?"No changes. Infrastructure matches the configuration.":`No resource changes. See ${rn(r)}.`;return`<div class="empty"><div class="big">\u2713</div><div>${d(n)}</div></div>`}return Kr(e.counts,e.resources,t.repeat.patterns.length>0)+sn(e,t.repeat)+`<div class="tree">${t.groups.map(r=>Qr(r,t.repeat)).join("")}</div><div class="no-results">No resources match the current filter.</div>`}var St=5;function an(e,t,r){if(e.length+t.length<=r)return[e,t];let n=Math.floor(r/2);return e.length<=n?[e,R(t,r-e.length)]:t.length<=n?[R(e,r-t.length),t]:[R(e,n),R(t,r-n)]}var Oe=2e4;function Tt(e){let t={path:e.path,segments:[],kind:e.kind,before:e.before,after:e.after,beforeSensitive:!1,afterSensitive:!1,unknown:!1,forcesReplacement:!1},r=e.kind==="add"?"":j(e.before),n=e.kind==="remove"?"":j(e.after),[a,o]=an(r,n,Ot);return{attr:t,line:Et(t,a,o," rep-line"),cut:a!==r||o!==n}}function on(e,{attr:t,line:r,cut:n},a,o,l,i){let c="";n&&(c=`<details class="rep-full"><summary>${[e.kind==="add"?void 0:e.before,e.kind==="remove"?void 0:e.after].some(m=>m!==void 0&&j(m,{pretty:!0,expand:!0,maxLength:1/0}).length>Oe)?`First ${Oe} characters`:"Whole value"}</summary>${je(t,!1,Oe)}</details>`);let s=i?'<span class="rep-same">differs from a change shown alike</span>':"",p=(u,f)=>`<b>${u}</b> ${f}${u===1?"":"s"}`;return['<div class="rep-row">',`<div class="rep-diff">${r}${s}${c}</div>`,`<span class="rep-n">${p(o,"resource")} \xB7 ${p(l,"module")}</span>`,'<span class="rep-acts">',`<button type="button" class="icon-btn rep-list js-rep-list" data-rep-list="${a}" aria-pressed="false">`,`List${N(` the ${o} resources changing ${e.path}`)}</button>`,"</span>","</div>"].join("")}function sn(e,t){let r=t.patterns.length;if(r===0)return"";let n=t.patterns.map(({change:c})=>Tt(c)),a=new Map;for(let{line:c}of n)a.set(c,(a.get(c)??0)+1);let o=t.patterns.map(({change:c,members:s},p)=>{let u=n[p]??Tt(c),f=new Set(s.map(g=>e.resources[g]?.module??"")).size;return on(c,u,p,s.length,f,(a.get(u.line)??0)>1)}),l=o.length>St+1?St:o.length,i=e.resourcesTruncated?`<p class="rep-cap">Counted over the ${e.resources.length} resources listed here, of ${e.resourcesTruncated.total} in the plan.</p>`:"";return['<details class="rep-card" open>','<summary class="rep-sum">','<span class="chev">\u25B6</span>','<span class="rep-title">Repeated changes</span>',`<span class="badge">${r}${N(r===1?" change":" changes")}</span>`,'<span class="hint">Identical attribute changes, shown once. While Fold repeated changes is on, the cards of updates below leave them out.</span>',"</summary>",`<div class="rep-body">${i}${o.slice(0,l).join("")}`,l<o.length?`<details class="rep-more"><summary>+${o.length-l} more</summary>${o.slice(l).join("")}</details>`:"","</div>","</details>"].join("")}function Pe(e){let t=(e.dataReads??[]).length;return t===0?0:Math.max(t,e.counts.read)}function ln(e,t){let r=e.counts.read>t.length?`<div class="banner">Showing ${t.length} of ${e.counts.read} data source reads. Raise <code>max-resources</code> to see the rest.</div>`:"";return['<section class="block">',`<h2>Data source reads (${t.length})</h2>`,'<p class="panel-note">Data sources terraform will read when this plan is applied. Reading a data source changes no infrastructure.</p>',r,Zr(t),"</section>"].join("")}function dn(e,t){let r=e.resources.filter(s=>se(s.action)).length,n=r>0&&r<=Pr,a=e.resources.map((s,p)=>({module:s.module,res:s,index:p})),o=B(a).flatMap(([,s])=>s.map(({res:p,index:u})=>({res:p,index:u,anchor:le(e.slug,p.address,t),open:n&&se(p.action)}))),l=e.drift.map((s,p)=>({res:s,index:p,anchor:le(`${e.slug}-drift`,s.address,t),open:!1})),i=(e.dataReads??[]).map((s,p)=>({module:s.module,res:s,index:p})),c=Pe(e)===0?[]:B(i).flatMap(([,s])=>s.map(({res:p,index:u})=>({res:p,index:u,anchor:le(e.slug,p.address,t),open:!1})));return{changes:o,drift:l,reads:c}}function cn(e,t){return e.map(n=>dn(n,t)).map((n,a)=>{let o=e[a];return{...n,groups:kt(n.changes,l=>le(o.slug,l,t)),repeat:Qe(o.resources,o.repeated??[])}})}var _e=3;function pn(e,t,r){return`#${encodeURIComponent(e)}/${t}/${encodeURIComponent(r)}`}function un(e,t){let r=e.counts.delete+e.counts.replace;if(r===0)return"";let n=t.filter(o=>se(o.res.action)).sort((o,l)=>o.index-l.index),a=n.slice(0,_e).map(o=>`<a class="risk-link js-jump" href="${d(pn(e.slug,"changes",o.anchor))}">${d(o.res.address)}</a>`);return n.length>_e&&a.push(`<span class="risk-more">+${n.length-_e} more</span>`),['<div class="banner danger risk">',`<div class="risk-text"><strong>${r} resource(s) will be destroyed or replaced.</strong> Review the highlighted entries before approving.</div>`,a.length>0?`<div class="risk-list">${a.join('<span class="risk-sep" aria-hidden="true">\xB7</span>')}</div>`:"",n.length>0?`<button type="button" class="icon-btn risk-only js-only-risky">Show only these ${n.length}</button>`:"","</div>"].join("")}function fn(e){return["replace","delete"].filter(t=>e[t]>0).map(t=>`<span class="ol-mark c-${t}">${d(I[t])}${e[t]}${N(` ${M[t]}`)}</span>`).join("")}function Ct(e,t,r,n){return`<button type="button" class="ol-link" data-target="${d(e)}"><span class="ol-name">${d(t)}</span>${fn(n)}<span class="ol-n">${r}${N(r===1?" resource":" resources")}</span></button>`}function gn(e,t,r){if(t.length===0)return"";let n=t.map(a=>{let o=ie(a.module),l=a.types.map(i=>`<li>${Ct(i.id,i.type,i.members.length,i.tally)}</li>`).join("");return['<li class="ol-mod">','<div class="ol-row">',`<button type="button" class="ol-toggle" aria-expanded="${a.open}" aria-label="Types in ${d(o)}"><span class="chev">\u25B6</span></button>`,Ct(a.id,o,a.size,a.tally),"</div>",`<ul class="ol-types"${a.open?"":" hidden"}>${l}</ul>`,"</li>"].join("")}).join("");return`<nav class="outline" data-ws="${d(e.slug)}" aria-label="Outline"${r?"":" hidden"}><ul>${n}</ul></nav>`}var jt=["changes","outputs","drift","modules","data-reads","providers"],Nt={changes:"Changes",outputs:"Outputs",drift:"Drift",modules:"Modules","data-reads":"Data reads",providers:"Providers"},Ee=(e,t)=>`${e}--tab-${t}`,Le=(e,t)=>`${e}--panel-${t}`,Ie="main",hn=["ws-picker","skin-select","theme-toggle",Ie];function mn(e){let t=new Set(hn);for(let r of e)for(let n of jt)t.add(Ee(r.slug,n)),t.add(Le(r.slug,n));return t}function bn(e,t){let r=[];e.directory&&r.push(`<span>dir <code>${d(e.directory)}</code></span>`),e.workspace&&r.push(`<span>workspace <code>${d(e.workspace)}</code></span>`),r.push(`<span>terraform <code>${d(e.terraformVersion)}</code></span>`),r.push(`<span>generated <code>${d(e.generatedAt)}</code></span>`);let n=[];e.errored&&n.push('<div class="banner danger"><strong>This plan errored.</strong> Terraform could not complete planning, so the changes below may be incomplete.</div>'),n.push(un(e,t.changes)),e.resourcesTruncated&&n.push(`<div class="banner">Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources. Raise <code>max-resources</code> to see the rest.</div>`);let a={changes:{count:z(e.counts),render:()=>nn(e,t)},outputs:{count:e.outputs.length,render:()=>en(e.outputs)},drift:{count:e.drift.length,render:()=>tn(t.drift)},modules:{count:0,render:()=>""},"data-reads":{count:Pe(e),render:()=>ln(e,t.reads)},providers:{count:(e.providers??[]).length,render:()=>Br(e)}},o=Lt&&t.repeat.patterns.length>0,l=jt.filter(s=>s==="changes"||a[s].count>0),i=l.map(s=>{let p=s==="changes";return`<button type="button" class="tab" role="tab" id="${d(Ee(e.slug,s))}" data-tab="${s}" aria-controls="${d(Le(e.slug,s))}" aria-selected="${p}" tabindex="${p?0:-1}">${d(Nt[s])}<span class="tab-sep"> </span><span class="n">${a[s].count}</span></button>`}).join(""),c=l.map(s=>`<div class="tabpanel${s==="changes"&&o?" fold-rep":""}" role="tabpanel" id="${d(Le(e.slug,s))}" aria-labelledby="${d(Ee(e.slug,s))}" data-panel="${s}" tabindex="0"${s==="changes"?"":" hidden"}>${a[s].render()}</div>`).join("");return[`<section class="ws" data-ws="${d(e.slug)}" data-filter="all" hidden>`,`<div class="ws-head"><h1>${d(e.label)}</h1><div class="sub">${r.join("")}</div></div>`,Jr(e.counts),n.join(""),`<div class="tabs" role="tablist" aria-label="Plan sections">${i}</div>`,c,"</section>"].join("")}function vn(e){return['<div class="ws-picker-wrap">','<label for="ws-picker">Workspace</label>',`<select class="ws-picker" id="ws-picker">${e.map(r=>`<option value="${d(r.slug)}">${d(r.label)} \u2014 ${d(ae(r.counts))}</option>`).join("")}</select>`,"</div>"].join("")}function yn(e,t){let r=e.map((a,o)=>gn(a,t[o]?.groups??[],o===0)).join("");return r===""?"":[`<div class="outline-box"${(t[0]?.groups.length??0)===0?" hidden":""}>`,'<div class="ol-head"><h2>Outline</h2><span class="ol-sub">module \u203A type</span></div>','<input type="search" class="ol-filter" placeholder="Filter outline\u2026" aria-label="Filter outline">',r,'<p class="ol-note">Red and purple counts mark groups that destroy or replace.</p>',"</div>"].join("")}function xn(e,t){let r=yn(e,t);if(e.length<2)return r===""?"<div></div>":`<aside class="sidebar">${r}</aside>`;let n=e.map(a=>{let o=["create","update","replace","delete"].map(l=>{let i=a.counts[l];return`<span class="${i===0?"zero":`c-${l}`}">${d(I[l])}${i}</span>`}).join("");return[`<button type="button" class="ws-link" data-ws="${d(a.slug)}">`,`<span class="name">${d(a.label)}</span>`,a.directory?`<span class="dir">${d(a.directory)}</span>`:"",`<span class="mini">${o}</span>`,"</button>"].join("")}).join("");return`<aside class="sidebar"><h2>Workspaces (${e.length})</h2><nav aria-label="Workspaces">${n}</nav>${r}</aside>`}function wn(e){let t=e.meta,r=[];if(t.repo&&r.push(`<span>${d(t.repo)}</span>`),t.prNumber){let a=t.repo?Z(`https://github.com/${t.repo}/pull/${t.prNumber}`):void 0,o=`#${t.prNumber}`;r.push(a?`<a href="${d(a)}" rel="noopener noreferrer">${d(o)}</a>`:`<span>${d(o)}</span>`)}t.sha&&r.push(`<code>${d(t.sha.slice(0,7))}</code>`);let n=Z(t.runUrl);return n&&r.push(`<a href="${d(n)}" rel="noopener noreferrer">workflow run</a>`),`<div class="meta">${r.join("")}</div>`}function Rt(e){return`'sha256-${Nr("sha256").update(e,"utf8").digest("base64")}'`}var kn=["default-src 'none'",`script-src ${Rt(Ae)}`,`style-src ${Rt(Re)}`,"img-src data:","base-uri 'none'","form-action 'none'"].join("; ");function Pt(e,t={}){let r=t.title??"Terraform plan",n=e.workspaces.length>1,a=t.theme??re,o=mn(e.workspaces),l=cn(e.workspaces,o),i=U.map(c=>`<option value="${d(c)}"${c===a?" selected":""}>${d(it[c])}</option>`).join("");return["<!doctype html>",`<html lang="en" data-theme="light" data-skin="${d(a)}">`,"<head>",'<meta charset="utf-8">',`<meta http-equiv="Content-Security-Policy" content="${d(kn)}">`,'<meta name="referrer" content="no-referrer">','<meta name="viewport" content="width=device-width, initial-scale=1">','<meta name="robots" content="noindex, nofollow">',`<title>${d(r)}</title>`,`<link rel="icon" href="data:image/svg+xml,${zr}">`,`<style>${Re}</style>`,"</head>","<body>",`<a class="skip-link" href="#${Ie}">Skip to changes</a>`,'<header class="topbar">',`<div class="brand"><span class="mark">\u25C8</span><span>${d(r)}</span></div>`,wn(e),'<div class="spacer"></div>','<div class="controls">',`<select class="icon-btn" id="skin-select" aria-label="Colour theme">${i}</select>`,'<button type="button" class="icon-btn" id="theme-toggle">\u263E Dark</button>',"</div>","</header>",'<div class="app">',xn(e.workspaces,l),`<main id="${Ie}" tabindex="-1">${n?vn(e.workspaces):""}${e.workspaces.map((c,s)=>bn(c,l[s])).join("")}</main>`,"</div>",`<footer>Generated by <strong>tf-diff-viz</strong>${t.version?` ${d(t.version)}`:""} \xB7 ${d(e.generatedAt)} \xB7 sensitive values are redacted before this file is written.</footer>`,`<script>${Ae}</script>`,"</body>","</html>"].join(`
`)}import{parseArgs as $n}from"node:util";import{basename as Mt,dirname as An,resolve as Dt}from"node:path";var w=class extends Error{},qt=`tf-diff-viz \u2014 visual terraform plan diffs, locally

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
      --title <text>     Report heading. Default: Terraform plan
      --theme <name>     terraform, github or aws. Default: terraform
  -q, --quiet            Only print the output path.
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
`;function Sn(e){let t=e.indexOf("="),r=t>1,n=r?e.slice(0,t):"",a=r?e.slice(t+1):e;if(a==="")throw new w(`Missing a plan path in "${e}".`);let o=An(Dt(a));return{label:n||Mt(o)||"plan",path:a,dir:o}}function zt(e,t,r){if(e===void 0)return t;let n=Number(e);if(!Number.isInteger(n)||n<=0)throw new w(`--${r} must be a positive integer, got "${e}".`);return n}function Tn(e){if(e!==void 0&&e.trim()==="")throw new w("--repeat-threshold needs a value.");try{return Ve(e,"--repeat-threshold")}catch(t){throw new w(t.message)}}function Ht(e){let t=e.indexOf("--"),r=t===-1?[...e]:e.slice(0,t),n=t===-1?[]:[...e.slice(t+1)],a;try{a=$n({args:r,allowPositionals:!0,options:{out:{type:"string",short:"o"},json:{type:"string"},run:{type:"boolean",default:!1},chdir:{type:"string",short:"C",multiple:!0},bin:{type:"string"},open:{type:"boolean",default:!1},"data-sources":{type:"boolean",default:!1},"no-drift":{type:"boolean",default:!1},"max-resources":{type:"string"},"max-attributes":{type:"string"},"repeat-threshold":{type:"string"},title:{type:"string"},theme:{type:"string"},quiet:{type:"boolean",short:"q",default:!1},help:{type:"boolean",short:"h",default:!1},version:{type:"boolean",short:"V",default:!1}}})}catch(f){throw new w(f.message)}let o=a.values;if(o.help)return"help";if(o.version)return"version";let l=o.run===!0,i=o.chdir??[];if(!l&&i.length>0)throw new w("--chdir only applies with --run. Pass a plan path instead.");if(l&&a.positionals.length>0)throw new w("--run generates the plans itself, so it takes no plan arguments.");if(!l&&a.positionals.length===0)throw new w("No plan given. Pass a plan file, or use --run to create one.");if(!l&&n.length>0)throw new w("Arguments after `--` are forwarded to terraform, which needs --run.");let c=l?(i.length>0?i:["."]).map(f=>{let g=Dt(f);return{label:Mt(g)||"plan",path:"",dir:g}}):a.positionals.map(Sn),s=new Set;for(let f of c){if(s.has(f.label))throw new w(`Duplicate workspace label "${f.label}". Give one an explicit \`label=path\` prefix.`);s.add(f.label)}let p={targets:c,out:o.out??"tf-diff-viz-report",run:l,bin:o.bin??"terraform",open:o.open===!0,includeDataSources:o["data-sources"]===!0,includeDrift:o["no-drift"]!==!0,maxResources:zt(o["max-resources"],2e3,"max-resources"),maxAttributes:zt(o["max-attributes"],500,"max-attributes"),repeatThreshold:Tn(o["repeat-threshold"]),title:o.title??"Terraform plan",theme:lt(o.theme),quiet:o.quiet===!0,terraformArgs:n},u=o.json;return u&&(p.json=u),p}var Ut="0.1.0",Bt="\x1B",V=(e,t)=>process.stdout.isTTY?`${Bt}[${e}m${t}${Bt}[0m`:t,jn=e=>V("1",e),ze=e=>V("2",e),ce=e=>V("31",e),Nn=e=>V("32",e),Jt=e=>V("33",e);function Vt(e,t,r){let n=Rn(e,t,{cwd:r,encoding:"utf8",maxBuffer:536870912,stdio:["ignore","pipe","inherit"]});if(n.error){let a=n.error;throw a.code==="ENOENT"?new w(`\`${e}\` is not on your PATH. Install terraform, or pass --bin (for example --bin tofu).`):a}return{code:n.status??1,stdout:n.stdout??""}}function Pn(e,t){let r=J(On(J(En(),"tf-diff-viz-")),"tfplan"),n=["plan","-input=false",`-out=${r}`,...t.terraformArgs];t.quiet||process.stderr.write(ze(`$ ${t.bin} ${n.join(" ")}  (in ${e.dir})`)+`
`);let{code:a}=Vt(t.bin,n,e.dir);if(a!==0)throw new w(`\`${t.bin} plan\` failed in ${e.dir}. Has the directory been initialised, and are your credentials set?`);return r}async function zn(e,t,r){let n=await _n(e).catch(i=>{throw i.code==="ENOENT"?new w(`Plan file not found: ${e}`):i.code==="EISDIR"?new w(`${e} is a directory. Point at the plan file itself, or use --run.`):i});if(!(n.length>=2&&n[0]===80&&n[1]===75))try{return JSON.parse(n.toString("utf8"))}catch{}let{code:o,stdout:l}=Vt(r.bin,["show","-json",de(e)],t.dir);if(o!==0)throw new w(`\`${r.bin} show -json\` failed in ${t.dir}. A saved plan can only be read from the directory it was created in, after \`terraform init\`.`);try{return JSON.parse(l)}catch{throw new w(`${r.bin} did not produce valid JSON for ${e}.`)}}function Mn(e){let t=process.platform==="darwin"?"open":process.platform==="win32"?"start":"xdg-open",r=Cn(t,[e],{detached:!0,stdio:"ignore",shell:process.platform==="win32"});r.on("error",()=>{process.stderr.write(Jt(`Could not open a browser. Open ${e} yourself.`)+`
`)}),r.unref()}function Dn(e){let t=ye(e.counts)>0?ce:z(e.counts)>0?Jt:Nn,r=(e.providers??[]).map(a=>a.label).join(", "),n=`  ${jn(e.label.padEnd(22))} ${t(ae(e.counts))}`;return r?`${n}
  ${" ".repeat(22)} ${ze(`providers: ${r}`)}`:n}async function qn(e){let t=Ht(e);if(t==="help")return process.stdout.write(qt),0;if(t==="version")return process.stdout.write(`${Ut}
`),0;let r=t,n=[],a=new Set;for(let i of r.targets){let c=r.run?Pn(i,r):i.path,s=await zn(c,i,r);n.push(at(s,{label:i.label,slug:Me(Q(i.label),a),directory:i.dir,includeDataSources:r.includeDataSources,includeDrift:r.includeDrift,maxResources:r.maxResources,maxAttrsPerResource:r.maxAttributes,repeatThreshold:r.repeatThreshold}))}let o={schema:2,generatedAt:new Date().toISOString(),workspaces:n,counts:n.reduce((i,c)=>Ze(i,c.counts),W()),meta:{}},l=Ln(r.out)===".html"?de(r.out):J(de(r.out),"index.html");if(await Ft(J(l,".."),{recursive:!0}),await Wt(l,Pt(o,{title:r.title,theme:r.theme,version:`v${Ut}`}),"utf8"),r.json){let i=de(r.json);await Ft(J(i,".."),{recursive:!0}),await Wt(i,`${JSON.stringify(o,null,2)}
`,"utf8")}if(r.quiet)process.stdout.write(`${l}
`);else{process.stdout.write(`
`);for(let i of n)process.stdout.write(`${Dn(i)}
`);process.stdout.write(`
  ${ze("report")} ${In(l).href}

`)}return r.open&&Mn(l),0}qn(process.argv.slice(2)).then(e=>process.exit(e)).catch(e=>{e instanceof w?process.stderr.write(`${ce("error")} ${e.message}

Run \`tf-diff-viz --help\`.
`):e instanceof L?process.stderr.write(`${ce("error")} ${e.message}
`):process.stderr.write(`${ce("error")} ${e instanceof Error?e.stack:String(e)}
`),process.exit(1)});
