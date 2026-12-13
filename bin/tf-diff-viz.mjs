#!/usr/bin/env node
import{spawn as or,spawnSync as sr}from"node:child_process";import{mkdtempSync as ir}from"node:fs";import{mkdir as Qe,readFile as cr,writeFile as et}from"node:fs/promises";import{tmpdir as lr}from"node:os";import{extname as dr,join as U,resolve as Y}from"node:path";import{pathToFileURL as ur}from"node:url";function w(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}function j(e,t){if(e===t)return!0;if(e===null||t===null||e===void 0||t===void 0||typeof e!=typeof t)return!1;if(Array.isArray(e)||Array.isArray(t))return!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length?!1:e.every((r,n)=>j(r,t[n]));if(typeof e=="object"){let r=e,n=t,a=Object.keys(r),o=Object.keys(n);return a.length!==o.length?!1:a.every(d=>Object.hasOwn(n,d)&&j(r[d],n[d]))}return!1}var lt=/^[A-Za-z_][A-Za-z0-9_]*$/;function he(e){let t="";for(let r of e)typeof r=="number"?t+=`[${r}]`:lt.test(r)?t+=t===""?r:`.${r}`:t+=`[${JSON.stringify(r)}]`;return t}function J(e){return e.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80)||"workspace"}function be(e,t){if(!t.has(e))return t.add(e),e;for(let r=2;;r++){let n=`${e}-${r}`;if(!t.has(n))return t.add(n),n}}function B(e){if(typeof e!="string"||e.length>2048)return;let t;try{t=new URL(e.trim())}catch{return}if(!(t.protocol!=="https:"&&t.protocol!=="http:")&&!(t.username||t.password))return t.href.replace(/[()<>[\]\s"'`]/g,r=>encodeURIComponent(r).replace(/[()']/g,n=>`%${n.charCodeAt(0).toString(16).toUpperCase()}`))}function me(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function re(e,t){return e.length<=t?e:`${e.slice(0,Math.max(0,t-1))}\u2026`}var dt=12,ut=500;function R(e,t){return e===!0?!0:e===!1||e===null||e===void 0?!1:Array.isArray(e)?typeof t=="number"?e[t]??!1:!1:w(e)&&Object.hasOwn(e,String(t))?e[String(t)]:!1}var pt=64;function O(e,t=0){return e===!0?!0:e===!1||e===null||e===void 0?!1:t>=pt?!0:Array.isArray(e)?e.some(r=>O(r,t+1)):w(e)?Object.values(e).some(r=>O(r,t+1)):!1}function ve(e){return w(e)||Array.isArray(e)}function ft(e,t){let r=e===void 0,n=t===void 0;return r&&!n?"add":!r&&n?"remove":"update"}function gt(e,t){return t.some(r=>r.length>0&&r.length<=e.length&&r.every((n,a)=>String(n)===String(e[a])))}function xe(e,t,r,n,a,o={}){let d=o.replacePaths??[],i=o.maxDepth??dt,c=o.maxAttrs??ut,l=[],p=!1,g=(f,b,x,S,C,A)=>{if(l.length>=c){p=!0;return}let I=O(C),V=O(A);l.push({path:he(f),segments:[...f],kind:S?b===void 0?"add":"update":ft(b,x),before:I?void 0:b,after:V||S?void 0:x,beforeSensitive:I,afterSensitive:V,unknown:S,forcesReplacement:gt(f,d)})},u=(f,b,x,S,C,A,I)=>{if(p)return;let V=S===!0,ot=C===!0,st=A===!0;if(V){g(f,b,x,!0,C,A);return}if(ot||st){j(b,x)||g(f,b,x,!1,C,A);return}if(!ve(b)&&!ve(x)||I>=i){j(b,x)||g(f,b,x,!1,C,A);return}let Z=Array.isArray(b),Q=Array.isArray(x),ee=w(b),te=w(x),it=(Z||b==null)&&(Q||x==null)&&(Z||Q),ct=(ee||b==null)&&(te||x==null)&&(ee||te);if(it){let T=Z?b:[],_=Q?x:[],W=Math.max(T.length,_.length);for(let h=0;h<W;h++){if(p)return;u([...f,h],h<T.length?T[h]:void 0,h<_.length?_[h]:void 0,R(S,h),R(C,h),R(A,h),I+1)}return}if(ct){let T=ee?b:{},_=te?x:{},W=new Set([...Object.keys(T),...Object.keys(_)]);if(w(S))for(let h of Object.keys(S))W.add(h);for(let h of[...W].sort()){if(p)return;u([...f,h],Object.hasOwn(T,h)?T[h]:void 0,Object.hasOwn(_,h)?_[h]:void 0,R(S,h),R(C,h),R(A,h),I+1)}return}j(b,x)||g(f,b,x,!1,C,A)},v=w(e)?e:{},y=w(t)?t:{},$=new Set([...Object.keys(v),...Object.keys(y)]);if(w(r))for(let f of Object.keys(r))$.add(f);let k=0;for(let f of[...$].sort()){let b=l.length;u([f],Object.hasOwn(v,f)?v[f]:void 0,Object.hasOwn(y,f)?y[f]:void 0,R(r,f),R(n,f),R(a,f),1),l.length===b&&!p&&k++}return{attrs:l,unchangedCount:k,truncated:p}}var ht=/(secret|password|passwd|token|credential|private|auth|api[_-]?key|access[_-]?key|client[_-]?secret|session|signature|certificate)/i,bt=200;function mt(e,t){if(ht.test(e))return{name:e,redacted:!0,computed:!1};if(w(t)){let r=t;if(Object.hasOwn(r,"constant_value")){let n=r.constant_value,a=typeof n=="string"?n:JSON.stringify(n);return a!==void 0&&a.length>bt?{name:e,redacted:!1,computed:!0}:{name:e,redacted:!1,computed:!1,value:n??null}}if(Array.isArray(r.references)&&r.references.length>0)return{name:e,redacted:!1,computed:!0,references:r.references}}return{name:e,redacted:!1,computed:!0}}function ke(e,t,r){if(e){for(let n of e.resources??[])!n.address||!n.provider_config_key||r.set(`${t}${n.address}`,n.provider_config_key);for(let[n,a]of Object.entries(e.module_calls??{}))ke(a?.module,`${t}module.${n}.`,r)}}function vt(e){return e.replace(/\[[^\]]*\]$/,"")}function xt(e,t){return t?`${e}.${t}`:e}function we(e,t){let r=w(e)?e:{},n=r.provider_config??{},a=t,o=new Map;for(let[c,l]of Object.entries(n)){let p=l.name??c.split(":").pop()?.split(".")[0]??c,g={key:c,name:p,label:xt(p,l.alias),fullName:l.full_name??"",module:l.module_address??"",settings:Object.entries(l.expressions??{}).map(([u,v])=>mt(u,v)).sort((u,v)=>u.name.localeCompare(v.name)),resourceCount:0,changeCount:0,inferred:!1};l.alias&&(g.alias=l.alias),l.version_constraint&&(g.versionConstraint=l.version_constraint),o.set(c,g)}let d=new Map;ke(r.root_module,"",d);let i=c=>{for(let[l,p]of o)if(p.name===c&&!p.alias&&p.module==="")return l;for(let[l,p]of o)if(p.name===c)return l};for(let c of a){let l=c.address;if(!l)continue;let p=(c.provider_name??"").split("/").pop()??"",g=d.get(vt(l)),u=g&&o.has(g)?g:void 0;u??=i(p),u===void 0&&(u=p||"(unknown)",o.has(u)||o.set(u,{key:u,name:p||"(unknown)",label:p||"(unknown)",fullName:c.provider_name??"",module:"",settings:[],resourceCount:0,changeCount:0,inferred:!0}));let v=o.get(u);!v.fullName&&c.provider_name&&(v.fullName=c.provider_name),v.resourceCount+=1;let y=c.change?.actions??[];y.length===0||y.length===1&&y[0]==="no-op"||(v.changeCount+=1)}return[...o.values()].sort((c,l)=>l.changeCount-c.changeCount||c.module.localeCompare(l.module)||c.label.localeCompare(l.label))}var L=["create","update","replace","delete","forget","read"];function D(){return{create:0,update:0,replace:0,delete:0,forget:0,read:0,"no-op":0}}function ye(e,t){let r=D();for(let n of Object.keys(r))r[n]=e[n]+t[n];return r}function N(e){return e.create+e.update+e.replace+e.delete+e.forget}function ne(e){return e.delete+e.replace}var E=class extends Error{};function Ae(e){let t=e??[];if(t.length===0||t.length===1&&t[0]==="no-op")return{action:"no-op",createBeforeDestroy:!1};if(t.length===1){let a=t[0];if(a==="create"||a==="read"||a==="update"||a==="delete"||a==="forget")return{action:a,createBeforeDestroy:!1}}let r=t.includes("create"),n=t.includes("delete");return r&&n?{action:"replace",createBeforeDestroy:t[0]==="create"}:n?{action:"delete",createBeforeDestroy:!1}:r?{action:"create",createBeforeDestroy:!1}:t.includes("forget")?{action:"forget",createBeforeDestroy:!1}:{action:"update",createBeforeDestroy:!1}}function kt(e){if(!e)return"";let t=e.split("/");return t[t.length-1]??""}function $e(e,t){let r=e.change??{},{action:n,createBeforeDestroy:a}=Ae(r.actions),{attrs:o,unchangedCount:d,truncated:i}=xe(r.before,r.after,r.after_unknown,r.before_sensitive,r.after_sensitive,{replacePaths:r.replace_paths??[],maxAttrs:t}),c=e.module_address??"",l={address:e.address??"(unknown)",module:c,type:e.type??"",name:e.name??"",mode:e.mode==="data"?"data":"managed",provider:kt(e.provider_name),action:n,createBeforeDestroy:a,attrs:o,unchangedCount:d,attrsTruncated:i,forcesReplacementPaths:o.filter(p=>p.forcesReplacement).map(p=>p.path)};return e.index!==void 0&&(l.index=e.index),e.action_reason&&(l.actionReason=e.action_reason),e.previous_address&&e.previous_address!==e.address&&(l.previousAddress=e.previous_address),r.importing?.id&&(l.importId=r.importing.id),e.deposed&&(l.deposed=e.deposed),l}function wt(e,t){let{action:r}=Ae(t.actions),n=O(t.before_sensitive)||O(t.after_sensitive),a=t.after_unknown===!0;return{name:e,action:r,before:n?void 0:t.before,after:n||a?void 0:t.after,sensitive:n,unknown:a}}var Se={delete:0,replace:1,forget:2,update:3,create:4,read:5,"no-op":6};function Ce(e,t){let r=Se[e.action]-Se[t.action];return r!==0?r:e.address.localeCompare(t.address)}function Re(e,t){if(!w(e))throw new E("Plan JSON root is not an object.");let r=e;if(!Array.isArray(r.resource_changes))throw r.values!==void 0?new E("This file looks like terraform state, not a plan. Run `terraform show -json <planfile>` against a saved plan (`terraform plan -out=tfplan`), not `terraform show -json` with no argument."):new E("Plan JSON has no `resource_changes` array. Expected the output of `terraform show -json <planfile>`.");let n=t.maxAttrsPerResource??500,a=t.maxResources??2e3,o=t.includeDataSources??!1,d=D(),i=[],c=[];for(let $ of r.resource_changes){let k=$e($,n);d[k.action]+=1,k.action!=="no-op"&&(k.mode==="data"||k.action==="read"?c.push(k):i.push(k))}i.sort(Ce),c.sort(Ce);let l=i.slice(0,a),p=c.slice(0,a),g=[];if((t.includeDrift??!0)&&Array.isArray(r.resource_drift))for(let $ of r.resource_drift){let k=$e($,n);k.action!=="no-op"&&g.push(k)}let u=[];if(w(r.output_changes)){for(let[$,k]of Object.entries(r.output_changes)){let f=wt($,k);f.action!=="no-op"&&u.push(f)}u.sort(($,k)=>$.name.localeCompare(k.name))}let v=(t.now??(()=>new Date))(),y={schema:2,label:t.label,slug:t.slug??J(t.label),terraformVersion:r.terraform_version??"unknown",formatVersion:r.format_version??"unknown",generatedAt:v.toISOString(),errored:r.errored===!0,counts:d,resources:l,dataReads:p,drift:g,outputs:u,providers:we(r.configuration,r.resource_changes),meta:t.meta??{}};return o&&(y.dataReadsInMarkdown=!0),t.directory&&(y.directory=t.directory),t.workspace&&(y.workspace=t.workspace),r.timestamp&&(y.planTimestamp=r.timestamp),i.length>l.length&&(y.resourcesTruncated={shown:l.length,total:i.length}),y}import{createHash as jt}from"node:crypto";var z=["terraform","github","aws"],q="terraform",Oe={terraform:"Terraform",github:"GitHub",aws:"AWS"};function Ee(e){let t=(e??"").trim().toLowerCase();if(t==="")return q;if(z.includes(t))return t;throw new Error(`Invalid theme "${e}". Expected one of: ${z.join(", ")}.`)}var Ie='ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',je='-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif',Ne={"font-ui":je,"font-mono":Ie,bg:"#ffffff","bg-sunken":"#fafafa",surface:"#ffffff","surface-alt":"#f1f2f3",border:"#dedfe3","border-strong":"#b1b2b7",text:"#0c0c0e","text-muted":"#3b3d45","text-faint":"#656a76",accent:"#1060ff","accent-contrast":"#ffffff",focus:"#1060ff",link:"#1060ff",create:"#00781e",update:"#9e4b00",delete:"#c00005",replace:"#911ced",read:"#0c56e9",forget:"#656a76","create-bg":"#f2fbf6","update-bg":"#fff9e8","delete-bg":"#fff5f5","replace-bg":"#f9f2ff","read-bg":"#f2f8ff","forget-bg":"#f1f2f3","topbar-bg":"#0c0c0e","topbar-text":"#efeff1","topbar-muted":"#b2b6bd","topbar-border":"#3b3d45","topbar-link":"#8ac5ff",mark:"#a067da",shadow:"0 1px 1px rgba(101, 106, 118, 0.05), 0 2px 2px rgba(101, 106, 118, 0.05)",radius:"6px","radius-sm":"5px","radius-btn":"5px"},yt={...Ne,bg:"#15181e","bg-sunken":"#0d0e12",surface:"#15181e","surface-alt":"#1e2128",border:"#373a42","border-strong":"#656a76",text:"#efeff1","text-muted":"#c2c5cb","text-faint":"#8c909c",accent:"#2b89ff",focus:"#2b89ff",link:"#6aa9ff",create:"#4cc45a",update:"#f0a030",delete:"#ff6b70",replace:"#c18bff",read:"#6aa9ff",forget:"#8c909c","create-bg":"rgba(76, 196, 90, 0.12)","update-bg":"rgba(240, 160, 48, 0.12)","delete-bg":"rgba(255, 107, 112, 0.12)","replace-bg":"rgba(193, 139, 255, 0.12)","read-bg":"rgba(106, 169, 255, 0.12)","forget-bg":"rgba(140, 144, 156, 0.16)","topbar-bg":"#000000","topbar-border":"#373a42","topbar-link":"#6aa9ff",shadow:"0 1px 2px rgba(0, 0, 0, 0.5)"},Pe={"font-ui":je,"font-mono":Ie,bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f6f8fa",border:"#d1d9e0","border-strong":"#818b98",text:"#1f2328","text-muted":"#59636e","text-faint":"#6e7781",accent:"#0969da","accent-contrast":"#ffffff",focus:"#0969da",link:"#0969da",create:"#1a7f37",update:"#9a6700",delete:"#d1242f",replace:"#8250df",read:"#0969da",forget:"#59636e","create-bg":"#dafbe1","update-bg":"#fff8c5","delete-bg":"#ffebe9","replace-bg":"#fbefff","read-bg":"#ddf4ff","forget-bg":"#f6f8fa","topbar-bg":"#f6f8fa","topbar-text":"#1f2328","topbar-muted":"#59636e","topbar-border":"#d1d9e0","topbar-link":"#0969da",mark:"#1f2328",shadow:"0 1px 0 rgba(31, 35, 40, 0.04)",radius:"6px","radius-sm":"6px","radius-btn":"6px"},$t={...Pe,bg:"#0d1117","bg-sunken":"#0d1117",surface:"#0d1117","surface-alt":"#151b23",border:"#3d444d","border-strong":"#656c76",text:"#f0f6fc","text-muted":"#9198a1","text-faint":"#7d8590",accent:"#4493f8",focus:"#1f6feb",link:"#4493f8",create:"#3fb950",update:"#d29922",delete:"#f85149",replace:"#ab7df8",read:"#4493f8",forget:"#9198a1","create-bg":"rgba(46, 160, 67, 0.15)","update-bg":"rgba(187, 128, 9, 0.15)","delete-bg":"rgba(248, 81, 73, 0.15)","replace-bg":"rgba(171, 125, 248, 0.15)","read-bg":"rgba(56, 139, 253, 0.15)","forget-bg":"rgba(101, 108, 118, 0.2)","topbar-bg":"#010409","topbar-text":"#f0f6fc","topbar-muted":"#9198a1","topbar-border":"#3d444d","topbar-link":"#4493f8",mark:"#f0f6fc",shadow:"0 0 0 transparent"},Le={"font-ui":'"Amazon Ember", "Open Sans", "Helvetica Neue", Roboto, Arial, sans-serif',"font-mono":'Monaco, Menlo, Consolas, "Courier Prime", Courier, "Courier New", monospace',bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f9f9fa",border:"#c6c6cd","border-strong":"#8c8c94",text:"#0f141a","text-muted":"#424650","text-faint":"#656871",accent:"#006ce0","accent-contrast":"#ffffff",focus:"#006ce0",link:"#006ce0",create:"#00802f",update:"#855900",delete:"#db0000",replace:"#7300e5",read:"#006ce0",forget:"#656871","create-bg":"#effff1","update-bg":"#fffef0","delete-bg":"#fff5f5","replace-bg":"#f7f0ff","read-bg":"#f0fbff","forget-bg":"#f3f3f7","topbar-bg":"#161d26","topbar-text":"#dedee3","topbar-muted":"#a4a4ad","topbar-border":"#424650","topbar-link":"#75cfff",mark:"#ff9900",shadow:"0 0 0 transparent",radius:"16px","radius-sm":"8px","radius-btn":"20px"},St={...Le,bg:"#161d26","bg-sunken":"#161d26",surface:"#161d26","surface-alt":"#1b232d",border:"#424650","border-strong":"#656871",text:"#dedee3","text-muted":"#c6c6cd","text-faint":"#8c8c94",accent:"#42b4ff","accent-contrast":"#0f141a",focus:"#42b4ff",link:"#42b4ff",create:"#2bb534",update:"#fbd332",delete:"#ff7a7a",replace:"#bf80ff",read:"#42b4ff",forget:"#a4a4ad","create-bg":"rgba(43, 181, 52, 0.12)","update-bg":"rgba(251, 211, 50, 0.1)","delete-bg":"rgba(255, 122, 122, 0.12)","replace-bg":"rgba(191, 128, 255, 0.12)","read-bg":"rgba(66, 180, 255, 0.12)","forget-bg":"rgba(164, 164, 173, 0.12)","topbar-bg":"#0f141a"},Te={terraform:{light:Ne,dark:yt},github:{light:Pe,dark:$t},aws:{light:Le,dark:St}},Ct=String.raw`
[data-skin="terraform"] .tab .n { opacity: 1; background: var(--forget-bg); border-radius: 5px; padding: 1px 6px; }
[data-skin="terraform"] .tag { font-family: var(--font-ui); font-size: 12px; font-weight: 500; letter-spacing: 0; text-transform: capitalize; border-radius: 5px; }
[data-skin="terraform"] .pill, [data-skin="terraform"] .stat { border-radius: 5px; }
[data-skin="terraform"] .icon-btn { font-weight: 500; }
[data-skin="terraform"] .banner { border-left-width: 1px; border-radius: 6px; border-color: rgba(187, 90, 0, 0.35); }
[data-skin="terraform"] .banner.danger { border-color: rgba(229, 34, 40, 0.35); }
[data-skin="terraform"] .module > h3 { border-bottom-style: solid; }
`,At=String.raw`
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
`,Rt=String.raw`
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
[data-skin="aws"] .pill[aria-pressed="true"] { background: var(--accent); color: var(--accent-contrast); }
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
`;function De(){return[Ct,At,Rt].map(e=>e.trim()).join(`

`)}function _e(e,t){let r=Object.entries(t).map(([n,a])=>`  --${n}: ${a};`).join(`
`);return`${e} {
${r}
}`}function ze(){let e=[];for(let t of z){let r=t===q?`:root, [data-skin="${t}"]`:`[data-skin="${t}"]`;e.push(_e(r,Te[t].light)),e.push(_e(`[data-skin="${t}"][data-theme="dark"]`,Te[t].dark))}return e.join(`

`)}var Me="(known after apply)",oe="(sensitive value)",M={create:"+",update:"~",delete:"-",replace:"\xB1",read:"<=",forget:"\u2298","no-op":" "},K={create:"to add",update:"to change",delete:"to destroy",replace:"to replace",read:"to read",forget:"to forget","no-op":"unchanged"},se={create:"create",update:"update",delete:"destroy",replace:"replace",read:"read",forget:"forget","no-op":"no change"},Tt={replace_because_tainted:"resource is tainted, so it must be replaced",replace_because_cannot_update:"an immutable attribute changed, so it must be replaced",replace_by_request:"replacement was requested with -replace",replace_by_triggers:"a replace_triggered_by reference changed",delete_because_no_resource_config:"the resource block was removed from the configuration",delete_because_no_module:"the containing module call was removed",delete_because_wrong_repetition:"count/for_each repetition changed",delete_because_count_index:"the count index is out of range",delete_because_each_key:"the for_each key no longer exists",delete_because_no_move_target:"the move target does not exist",read_because_config_unknown:"the configuration contains unknown values",read_because_dependency_pending:"a dependency has pending changes",read_because_check_nested:"read as part of a check block"};function ie(e){if(e)return Tt[e]??e.replace(/_/g," ")}var _t=2e4;function Ot(e){if(e.length>_t)return;let t=e.trim();if(t.startsWith("{")||t.startsWith("["))try{let r=JSON.parse(t);if(typeof r=="object"&&r!==null)return JSON.stringify(r,null,2)}catch{}if(e.includes(`
`))return e}function F(e,t={}){let r=t.maxLength??400;if(e===void 0||e===null)return"null";let n;return typeof e=="string"?n=(t.expand?Ot(e):void 0)??JSON.stringify(e):n=t.pretty?JSON.stringify(e,null,2):JSON.stringify(e),re(n,r)}function ce(e){return e.kind==="add"?"+":e.kind==="remove"?"-":"~"}var Mr=1024*1024;function G(e){let t=L.filter(r=>r!=="read"&&e[r]>0).map(r=>`${e[r]} ${K[r]}`);return t.length>0?t.join(", "):"no changes"}var le=String.raw`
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

  // Search, the action filter and "Expand all" only ever act on the Changes
  // panel; outputs, drift and data reads are not what they are filtering.
  function changesPanel(section) {
    return section.querySelector('[role="tabpanel"][data-panel="changes"]');
  }

  function applyFilters(section) {
    var panel = changesPanel(section);
    if (!panel) return;
    var input = panel.querySelector(".search");
    var query = input ? input.value.trim().toLowerCase() : "";
    var filter = section.getAttribute("data-filter") || "all";
    var resources = panel.querySelectorAll(".res");
    var visible = 0;
    var i;

    for (i = 0; i < resources.length; i++) {
      var res = resources[i];
      var haystack = res.getAttribute("data-search") || "";
      var matchesAction = filter === "all" || res.getAttribute("data-action") === filter;
      var matchesQuery = query === "" || haystack.indexOf(query) !== -1;
      var show = matchesAction && matchesQuery;
      res.hidden = !show;
      if (show) visible++;
    }

    var groups = panel.querySelectorAll(".module");
    for (i = 0; i < groups.length; i++) {
      groups[i].hidden = groups[i].querySelectorAll(".res:not([hidden])").length === 0;
    }

    // Searching is usually a hunt for a specific attribute, so open the hits -
    // but only when the result set is small enough to stay readable.
    if (query !== "" && visible > 0 && visible <= AUTO_OPEN_LIMIT) {
      for (i = 0; i < resources.length; i++) {
        if (!resources[i].hidden) resources[i].open = true;
      }
    }

    var empty = panel.querySelector(".no-results");
    if (empty) empty.style.display = visible === 0 ? "block" : "none";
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
        var pill = event.currentTarget;
        var value = pill.getAttribute("data-filter");
        var current = section.getAttribute("data-filter") || "all";
        var next = current === value ? "all" : value;
        section.setAttribute("data-filter", next);
        for (var j = 0; j < pills.length; j++) {
          pills[j].setAttribute("aria-pressed", pills[j].getAttribute("data-filter") === next ? "true" : "false");
        }
        applyFilters(section);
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
        var open = expand.getAttribute("data-state") !== "open";
        var items = panel.querySelectorAll(".res:not([hidden])");
        for (var i = 0; i < items.length; i++) items[i].open = open;
        expand.setAttribute("data-state", open ? "open" : "closed");
        expand.textContent = open ? "Collapse all" : "Expand all";
      });
    }
  }

  var sections = document.querySelectorAll(".ws");
  for (var s = 0; s < sections.length; s++) wireSection(sections[s]);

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

  /* ---------- deep links ---------- */

  function openFromHash() {
    var slugs = [];
    for (var i = 0; i < sections.length; i++) slugs.push(sections[i].getAttribute("data-ws"));
    var link = parseHash(window.location.hash, slugs);
    if (!link.ws && !link.anchor) return;

    var section = link.ws ? sectionFor(link.ws) : null;
    // An anchor names one card, and the panel holding it decides the tab
    // whatever the link says. It must sit in the workspace the link names, if
    // it names one.
    var target = link.anchor ? document.getElementById(link.anchor) : null;
    var owner = target && target.closest ? target.closest(".ws") : null;
    if (!owner || (section && owner !== section)) target = null;
    if (!section) section = target ? owner : null;
    // Nothing on this page matches: keep showing what is already there.
    if (!section) return;

    selectWorkspace(section.getAttribute("data-ws"), false);
    var panel = target ? target.closest('[role="tabpanel"]') : null;
    selectTab(section, panel ? panel.getAttribute("data-panel") : link.tab);
    if (!target) return;
    if (target.tagName === "DETAILS") target.open = true;
    if (target.scrollIntoView) target.scrollIntoView({ block: "center" });
  }

  if (sections.length > 0) {
    selectWorkspace(sections[0].getAttribute("data-ws"), false);
    openFromHash();
  }
  window.addEventListener("hashchange", openFromHash);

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
})();
`;var Et=ze(),It=De(),de=String.raw`
*, *::before, *::after { box-sizing: border-box; }

:root {
  color-scheme: light dark;

  /* Kept in sync with the real element by the client script: the top bar grows
     when its contents wrap, and every sticky offset below depends on it. */
  --topbar-h: 54px;
  --main-pad: 28px;
}

${Et}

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
.ws-link .mini .c-create { color: var(--create); }
.ws-link .mini .c-update { color: var(--update); }
.ws-link .mini .c-replace { color: var(--replace); }
.ws-link .mini .c-delete { color: var(--delete); }
.ws-link .mini .c-read { color: var(--read); }
.anchor-btn { margin-top: 10px; }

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

.chev { color: var(--text-faint); font-size: 10px; transition: transform 0.12s ease; flex: none; }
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
.res .kind { color: var(--text-faint); font-size: 11.5px; font-family: var(--font-mono); margin-left: auto; flex: none; }
.flag {
  font-size: 10.5px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 4px;
  border: 1px solid currentColor;
  flex: none;
}
.flag-replace { color: var(--replace); }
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

${It}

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
  .dl { padding: 3px 6px; }
}


@media print {
  .sidebar, .toolbar, .topbar .spacer, .icon-btn { display: none; }
  /* Paper has no tabs: print every section of the workspace in turn. */
  .tabs { display: none; }
  .tabpanel[hidden] { display: block !important; }
  .app { grid-template-columns: 1fr; }
  .res { break-inside: avoid; }
  .res-body { display: block !important; }
}
`;var Nt=110,Pt=10,Lt=encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#7b42bc" d="M8 1l6 7-6 7-6-7z"/></svg>'),s=me;function P(e,t,r){return`<span class="val ${r?"val-special":t}">${s(e)}</span>`}function He(e){let t=e.kind==="add"?"dl-add":e.kind==="remove"?"dl-remove":"dl-update",r=e.beforeSensitive,n=e.unknown||e.afterSensitive,a=u=>({before:e.beforeSensitive?oe:F(e.before,{pretty:!0,expand:u}),after:e.unknown?Me:e.afterSensitive?oe:F(e.after,{pretty:!0,expand:u})}),o=a(!1),d=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",i=`<span class="dl-g">${s(ce(e))}</span>`,c=`<span class="dl-p">${s(e.path)}</span>`;if(o.before.length+o.after.length<=Nt&&!o.before.includes(`
`)&&!o.after.includes(`
`)){let u;return e.kind==="add"?u=P(o.after,"val-after",n):e.kind==="remove"?u=P(o.before,"val-before",r):u=P(o.before,"val-before",r)+'<span class="arrow">\u2192</span>'+P(o.after,"val-after",n),`<div class="dl ${t}">${i}<div class="dl-body">${c}<span class="dl-eq">=</span>${u}${d}</div></div>`}let p=a(!0),g=[];return e.kind!=="add"&&g.push(P(`- ${p.before}`,"val-before",r)),e.kind!=="remove"&&g.push(P(`+ ${p.after}`,"val-after",n)),`<div class="dl ${t}">${i}<div class="dl-body">${c}${d}</div><pre>${g.join(`
`)}</pre></div>`}function Dt(e){let t=[e.address,e.type,e.name,e.module,e.provider,e.action];for(let r of e.attrs.slice(0,80)){t.push(r.path);for(let n of[r.before,r.after])typeof n=="string"&&n.length<=60?t.push(n):(typeof n=="number"||typeof n=="boolean")&&t.push(String(n))}return t.join(" ").toLowerCase().slice(0,4e3)}function fe(e,t,r){let n=`${e}--${t.replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"")}`;if(!r.has(n))return r.add(n),n;for(let a=2;;a++){let o=`${n}-${a}`;if(!r.has(o))return r.add(o),o}}function Ve(e,t,r){let n=[];e.action==="replace"&&n.push(`<span class="flag flag-replace">${e.createBeforeDestroy?"create before destroy":"destroy then create"}</span>`),e.importId&&n.push(`<span class="flag flag-import">import ${s(e.importId)}</span>`),e.previousAddress&&n.push(`<span class="flag flag-move">moved from ${s(e.previousAddress)}</span>`),e.deposed&&n.push('<span class="flag flag-replace">deposed</span>');let a=ie(e.actionReason),o=a?`<p class="reason">${s(a)}</p>`:"",d=e.attrs.map(He).join(""),i=[];return e.unchangedCount>0&&i.push(`<div class="hidden-note"># (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)</div>`),e.attrsTruncated&&i.push('<div class="hidden-note"># attribute list truncated \u2014 see the full plan output</div>'),e.attrs.length===0&&e.unchangedCount===0&&i.push('<div class="hidden-note"># no attribute level diff available</div>'),[`<details class="res res-${e.action}" id="${s(t)}" data-action="${s(e.action)}" data-search="${s(Dt(e))}"${r?" open":""}>`,"<summary>",'<span class="chev">\u25B6</span>',`<span class="tag tag-${e.action}">${s(M[e.action])} ${s(se[e.action])}</span>`,`<span class="addr">${s(e.address)}</span>`,n.join(""),`<span class="kind">${s(e.provider)}${e.provider&&e.type?" \xB7 ":""}${s(e.type)}</span>`,"</summary>",`<div class="res-body">${o}${d}${i.join("")}`,`<button type="button" class="icon-btn anchor-btn js-anchor" data-anchor="${s(t)}">link</button>`,"</div>","</details>"].join("")}function zt(e){let t;return e.redacted?t='<span class="val val-special">(withheld \u2014 the key name looks like a credential)</span>':e.references&&e.references.length>0?t=`<span class="val val-special">from ${s(e.references.join(", "))}</span>`:e.computed?t='<span class="val val-special">(set by an expression or a nested block)</span>':t=`<span class="val val-only">${s(F(e.value,{maxLength:200}))}</span>`,`<div class="ps"><span class="ps-k">${s(e.name)}</span><span class="dl-eq">=</span>${t}</div>`}function Mt(e){let t=[];e.alias&&t.push(`<span class="prov-badge alias">alias ${s(e.alias)}</span>`),e.module&&t.push(`<span class="prov-badge">${s(e.module)}</span>`),e.versionConstraint&&t.push(`<span class="prov-badge">${s(e.versionConstraint)}</span>`),e.inferred&&t.push('<span class="prov-badge">inferred</span>');let r=e.resourceCount===0?"no resources":`${e.resourceCount} resource${e.resourceCount===1?"":"s"}`+(e.changeCount>0?` \xB7 ${e.changeCount} changing`:" \xB7 unchanged"),n=e.settings.length>0?`<div class="prov-settings">${e.settings.map(zt).join("")}</div>`:'<div class="prov-none">No configuration in the provider block.</div>';return['<div class="prov">',`<div class="prov-head"><span class="prov-name">${s(e.label)}</span>`,t.join(""),`<span class="prov-count">${s(r)}</span></div>`,e.fullName?`<div class="prov-source">${s(e.fullName)}</div>`:"",n,"</div>"].join("")}function Ut(e){let t=e.providers??[];return t.length===0?'<div class="empty"><div class="big">\u2205</div><div>This plan declares no providers.</div></div>':(t.some(a=>a.inferred)?'<p class="prov-note">This plan carries no configuration block, so the list was reconstructed from the resources: aliases and provider settings are unavailable.</p>':`<p class="prov-note">Read from the plan's provider blocks. A root can configure several providers, aliased or not, across different clouds \u2014 region and cloud are properties of these blocks, never of the directory.</p>`)+t.map(Mt).join("")}function Ht(e){return`<div class="stats">${L.filter(r=>r!=="read"||e.read>0).map(r=>{let n=e[r];return[`<div class="stat stat-${r}${n===0?" is-zero":""}">`,`<span class="glyph">${s(M[r])}</span>`,`<b>${n}</b>`,`<span>${s(K[r])}</span>`,"</div>"].join("")}).join("")}</div>`}function Vt(e,t){let r=new Set(t.map(a=>a.action));return['<div class="toolbar">','<input type="search" class="search" placeholder="Filter by address, type or attribute\u2026" aria-label="Filter resources">',`<div class="pills">${L.filter(a=>e[a]>0&&r.has(a)).map(a=>`<button type="button" class="pill" data-filter="${a}" aria-pressed="false">${s(se[a])}<span class="n">${e[a]}</span></button>`).join("")}</div>`,'<button type="button" class="icon-btn js-expand" data-state="closed">Expand all</button>',"</div>"].join("")}function Wt(e){let t=new Map;for(let r of e){let n=r.module||"",a=t.get(n);a?a.push(r):t.set(n,[r])}return new Map([...t.entries()].sort(([r],[n])=>r.localeCompare(n)))}function We(e,t,r){return[...Wt(e)].map(([n,a])=>{let o=n===""?"root module":n,d=a.map(i=>Ve(i,t(i),r(i))).join("");return`<div class="module" data-module="${s(n)}"><h3>${s(o)}</h3>${d}</div>`}).join("")}function Jt(e){if(e.length===0)return"";let t=e.map(r=>{let n={path:r.name,segments:[r.name],kind:r.action==="create"?"add":r.action==="delete"?"remove":"update",before:r.before,after:r.after,beforeSensitive:r.sensitive,afterSensitive:r.sensitive,unknown:r.unknown,forcesReplacement:!1};return He(n)}).join("");return`<section class="block"><h2>Output changes (${e.length})</h2>${t}</section>`}function Bt(e,t,r){if(e.length===0)return"";let n=e.map(a=>Ve(a,fe(`${t}-drift`,a.address,r),!1)).join("");return['<section class="block">',`<h2>Drift detected outside terraform (${e.length})</h2>`,`<div class="module">${n}</div>`,"</section>"].join("")}function qt(e){return e.length<=1?e.join(""):`${e.slice(0,-1).join(", ")} and ${e[e.length-1]}`}function Kt(e,t){if(N(e.counts)===0&&e.resources.length===0){let o=[["outputs",e.outputs.length],["drift",e.drift.length],["data-reads",Je(e)]].filter(([,i])=>i>0).map(([i,c])=>`${qe[i]} (${c})`),d=o.length===0?"No changes. Infrastructure matches the configuration.":`No resource changes. See ${qt(o)}.`;return`<div class="empty"><div class="big">\u2713</div><div>${s(d)}</div></div>`}let r=o=>o.action==="delete"||o.action==="replace",n=e.resources.filter(r).length,a=n>0&&n<=Pt;return Vt(e.counts,e.resources)+We(e.resources,o=>fe(e.slug,o.address,t),o=>a&&r(o))+'<div class="no-results">No resources match the current filter.</div>'}function Je(e){let t=(e.dataReads??[]).length;return t===0?0:Math.max(t,e.counts.read)}function Ft(e,t){let r=e.dataReads??[],n=e.counts.read>r.length?`<div class="banner">Showing ${r.length} of ${e.counts.read} data source reads. Raise <code>max-resources</code> to see the rest.</div>`:"";return['<section class="block">',`<h2>Data source reads (${r.length})</h2>`,'<p class="panel-note">Data sources terraform will read when this plan is applied. Reading a data source changes no infrastructure.</p>',n,We(r,a=>fe(e.slug,a.address,t),()=>!1),"</section>"].join("")}var Be=["changes","outputs","drift","modules","data-reads","providers"],qe={changes:"Changes",outputs:"Outputs",drift:"Drift",modules:"Modules","data-reads":"Data reads",providers:"Providers"},ue=(e,t)=>`${e}--tab-${t}`,pe=(e,t)=>`${e}--panel-${t}`,Gt=["ws-picker","skin-select","theme-toggle"];function Yt(e){let t=new Set(Gt);for(let r of e)for(let n of Be)t.add(ue(r.slug,n)),t.add(pe(r.slug,n));return t}function Xt(e,t){let r=[];e.directory&&r.push(`<span>dir <code>${s(e.directory)}</code></span>`),e.workspace&&r.push(`<span>workspace <code>${s(e.workspace)}</code></span>`),r.push(`<span>terraform <code>${s(e.terraformVersion)}</code></span>`),r.push(`<span>generated <code>${s(e.generatedAt)}</code></span>`);let n=[];e.errored&&n.push('<div class="banner danger"><strong>This plan errored.</strong> Terraform could not complete planning, so the changes below may be incomplete.</div>'),e.counts.delete+e.counts.replace>0&&n.push(`<div class="banner danger"><strong>${e.counts.delete+e.counts.replace} resource(s) will be destroyed or replaced.</strong> Review the highlighted entries before approving.</div>`),e.resourcesTruncated&&n.push(`<div class="banner">Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources. Raise <code>max-resources</code> to see the rest.</div>`);let a={changes:{count:N(e.counts),render:()=>Kt(e,t)},outputs:{count:e.outputs.length,render:()=>Jt(e.outputs)},drift:{count:e.drift.length,render:()=>Bt(e.drift,e.slug,t)},modules:{count:0,render:()=>""},"data-reads":{count:Je(e),render:()=>Ft(e,t)},providers:{count:(e.providers??[]).length,render:()=>Ut(e)}},o=Be.filter(c=>c==="changes"||a[c].count>0),d=o.map(c=>{let l=c==="changes";return`<button type="button" class="tab" role="tab" id="${s(ue(e.slug,c))}" data-tab="${c}" aria-controls="${s(pe(e.slug,c))}" aria-selected="${l}" tabindex="${l?0:-1}">${s(qe[c])}<span class="tab-sep"> </span><span class="n">${a[c].count}</span></button>`}).join(""),i=o.map(c=>`<div class="tabpanel" role="tabpanel" id="${s(pe(e.slug,c))}" aria-labelledby="${s(ue(e.slug,c))}" data-panel="${c}" tabindex="0"${c==="changes"?"":" hidden"}>${a[c].render()}</div>`).join("");return[`<section class="ws" data-ws="${s(e.slug)}" data-filter="all" hidden>`,`<div class="ws-head"><h1>${s(e.label)}</h1><div class="sub">${r.join("")}</div></div>`,Ht(e.counts),n.join(""),`<div class="tabs" role="tablist" aria-label="Plan sections">${d}</div>`,i,"</section>"].join("")}function Zt(e){return['<div class="ws-picker-wrap">','<label for="ws-picker">Workspace</label>',`<select class="ws-picker" id="ws-picker">${e.map(r=>`<option value="${s(r.slug)}">${s(r.label)} \u2014 ${s(G(r.counts))}</option>`).join("")}</select>`,"</div>"].join("")}function Qt(e){let t=e.map(r=>{let n=["create","update","replace","delete"].map(a=>{let o=r.counts[a];return`<span class="${o===0?"zero":`c-${a}`}">${s(M[a])}${o}</span>`}).join("");return[`<button type="button" class="ws-link" data-ws="${s(r.slug)}">`,`<span class="name">${s(r.label)}</span>`,r.directory?`<span class="dir">${s(r.directory)}</span>`:"",`<span class="mini">${n}</span>`,"</button>"].join("")}).join("");return`<aside class="sidebar"><h2>Workspaces (${e.length})</h2><nav>${t}</nav></aside>`}function er(e){let t=e.meta,r=[];if(t.repo&&r.push(`<span>${s(t.repo)}</span>`),t.prNumber){let a=t.repo?B(`https://github.com/${t.repo}/pull/${t.prNumber}`):void 0,o=`#${t.prNumber}`;r.push(a?`<a href="${s(a)}" rel="noopener noreferrer">${s(o)}</a>`:`<span>${s(o)}</span>`)}t.sha&&r.push(`<code>${s(t.sha.slice(0,7))}</code>`);let n=B(t.runUrl);return n&&r.push(`<a href="${s(n)}" rel="noopener noreferrer">workflow run</a>`),`<div class="meta">${r.join("")}</div>`}function Ue(e){return`'sha256-${jt("sha256").update(e,"utf8").digest("base64")}'`}var tr=["default-src 'none'",`script-src ${Ue(le)}`,`style-src ${Ue(de)}`,"img-src data:","base-uri 'none'","form-action 'none'"].join("; ");function Ke(e,t={}){let r=t.title??"Terraform plan",n=e.workspaces.length>1,a=t.theme??q,o=Yt(e.workspaces),d=z.map(i=>`<option value="${s(i)}"${i===a?" selected":""}>${s(Oe[i])}</option>`).join("");return["<!doctype html>",`<html lang="en" data-theme="light" data-skin="${s(a)}">`,"<head>",'<meta charset="utf-8">',`<meta http-equiv="Content-Security-Policy" content="${s(tr)}">`,'<meta name="referrer" content="no-referrer">','<meta name="viewport" content="width=device-width, initial-scale=1">','<meta name="robots" content="noindex, nofollow">',`<title>${s(r)}</title>`,`<link rel="icon" href="data:image/svg+xml,${Lt}">`,`<style>${de}</style>`,"</head>","<body>",'<header class="topbar">',`<div class="brand"><span class="mark">\u25C8</span><span>${s(r)}</span></div>`,er(e),'<div class="spacer"></div>','<div class="controls">',`<select class="icon-btn" id="skin-select" aria-label="Colour theme">${d}</select>`,'<button type="button" class="icon-btn" id="theme-toggle">\u263E Dark</button>',"</div>","</header>",'<div class="app">',n?Qt(e.workspaces):"<div></div>",`<main>${n?Zt(e.workspaces):""}${e.workspaces.map(i=>Xt(i,o)).join("")}</main>`,"</div>",`<footer>Generated by <strong>tf-diff-viz</strong>${t.version?` ${s(t.version)}`:""} \xB7 ${s(e.generatedAt)} \xB7 sensitive values are redacted before this file is written.</footer>`,`<script>${le}</script>`,"</body>","</html>"].join(`
`)}import{parseArgs as rr}from"node:util";import{basename as Ge,dirname as nr,resolve as Ye}from"node:path";var m=class extends Error{},Xe=`tf-diff-viz \u2014 visual terraform plan diffs, locally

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
`;function ar(e){let t=e.indexOf("="),r=t>1,n=r?e.slice(0,t):"",a=r?e.slice(t+1):e;if(a==="")throw new m(`Missing a plan path in "${e}".`);let o=nr(Ye(a));return{label:n||Ge(o)||"plan",path:a,dir:o}}function Fe(e,t,r){if(e===void 0)return t;let n=Number(e);if(!Number.isInteger(n)||n<=0)throw new m(`--${r} must be a positive integer, got "${e}".`);return n}function Ze(e){let t=e.indexOf("--"),r=t===-1?[...e]:e.slice(0,t),n=t===-1?[]:[...e.slice(t+1)],a;try{a=rr({args:r,allowPositionals:!0,options:{out:{type:"string",short:"o"},json:{type:"string"},run:{type:"boolean",default:!1},chdir:{type:"string",short:"C",multiple:!0},bin:{type:"string"},open:{type:"boolean",default:!1},"data-sources":{type:"boolean",default:!1},"no-drift":{type:"boolean",default:!1},"max-resources":{type:"string"},"max-attributes":{type:"string"},title:{type:"string"},theme:{type:"string"},quiet:{type:"boolean",short:"q",default:!1},help:{type:"boolean",short:"h",default:!1},version:{type:"boolean",short:"V",default:!1}}})}catch(u){throw new m(u.message)}let o=a.values;if(o.help)return"help";if(o.version)return"version";let d=o.run===!0,i=o.chdir??[];if(!d&&i.length>0)throw new m("--chdir only applies with --run. Pass a plan path instead.");if(d&&a.positionals.length>0)throw new m("--run generates the plans itself, so it takes no plan arguments.");if(!d&&a.positionals.length===0)throw new m("No plan given. Pass a plan file, or use --run to create one.");if(!d&&n.length>0)throw new m("Arguments after `--` are forwarded to terraform, which needs --run.");let c=d?(i.length>0?i:["."]).map(u=>{let v=Ye(u);return{label:Ge(v)||"plan",path:"",dir:v}}):a.positionals.map(ar),l=new Set;for(let u of c){if(l.has(u.label))throw new m(`Duplicate workspace label "${u.label}". Give one an explicit \`label=path\` prefix.`);l.add(u.label)}let p={targets:c,out:o.out??"tf-diff-viz-report",run:d,bin:o.bin??"terraform",open:o.open===!0,includeDataSources:o["data-sources"]===!0,includeDrift:o["no-drift"]!==!0,maxResources:Fe(o["max-resources"],2e3,"max-resources"),maxAttributes:Fe(o["max-attributes"],500,"max-attributes"),title:o.title??"Terraform plan",theme:Ee(o.theme),quiet:o.quiet===!0,terraformArgs:n},g=o.json;return g&&(p.json=g),p}var tt="0.1.0",rt="\x1B",H=(e,t)=>process.stdout.isTTY?`${rt}[${e}m${t}${rt}[0m`:t,pr=e=>H("1",e),ge=e=>H("2",e),X=e=>H("31",e),fr=e=>H("32",e),nt=e=>H("33",e);function at(e,t,r){let n=sr(e,t,{cwd:r,encoding:"utf8",maxBuffer:536870912,stdio:["ignore","pipe","inherit"]});if(n.error){let a=n.error;throw a.code==="ENOENT"?new m(`\`${e}\` is not on your PATH. Install terraform, or pass --bin (for example --bin tofu).`):a}return{code:n.status??1,stdout:n.stdout??""}}function gr(e,t){let r=U(ir(U(lr(),"tf-diff-viz-")),"tfplan"),n=["plan","-input=false",`-out=${r}`,...t.terraformArgs];t.quiet||process.stderr.write(ge(`$ ${t.bin} ${n.join(" ")}  (in ${e.dir})`)+`
`);let{code:a}=at(t.bin,n,e.dir);if(a!==0)throw new m(`\`${t.bin} plan\` failed in ${e.dir}. Has the directory been initialised, and are your credentials set?`);return r}async function hr(e,t,r){let n=await cr(e).catch(i=>{throw i.code==="ENOENT"?new m(`Plan file not found: ${e}`):i.code==="EISDIR"?new m(`${e} is a directory. Point at the plan file itself, or use --run.`):i});if(!(n.length>=2&&n[0]===80&&n[1]===75))try{return JSON.parse(n.toString("utf8"))}catch{}let{code:o,stdout:d}=at(r.bin,["show","-json",Y(e)],t.dir);if(o!==0)throw new m(`\`${r.bin} show -json\` failed in ${t.dir}. A saved plan can only be read from the directory it was created in, after \`terraform init\`.`);try{return JSON.parse(d)}catch{throw new m(`${r.bin} did not produce valid JSON for ${e}.`)}}function br(e){let t=process.platform==="darwin"?"open":process.platform==="win32"?"start":"xdg-open",r=or(t,[e],{detached:!0,stdio:"ignore",shell:process.platform==="win32"});r.on("error",()=>{process.stderr.write(nt(`Could not open a browser. Open ${e} yourself.`)+`
`)}),r.unref()}function mr(e){let t=ne(e.counts)>0?X:N(e.counts)>0?nt:fr,r=(e.providers??[]).map(a=>a.label).join(", "),n=`  ${pr(e.label.padEnd(22))} ${t(G(e.counts))}`;return r?`${n}
  ${" ".repeat(22)} ${ge(`providers: ${r}`)}`:n}async function vr(e){let t=Ze(e);if(t==="help")return process.stdout.write(Xe),0;if(t==="version")return process.stdout.write(`${tt}
`),0;let r=t,n=[],a=new Set;for(let i of r.targets){let c=r.run?gr(i,r):i.path,l=await hr(c,i,r);n.push(Re(l,{label:i.label,slug:be(J(i.label),a),directory:i.dir,includeDataSources:r.includeDataSources,includeDrift:r.includeDrift,maxResources:r.maxResources,maxAttrsPerResource:r.maxAttributes}))}let o={schema:2,generatedAt:new Date().toISOString(),workspaces:n,counts:n.reduce((i,c)=>ye(i,c.counts),D()),meta:{}},d=dr(r.out)===".html"?Y(r.out):U(Y(r.out),"index.html");if(await Qe(U(d,".."),{recursive:!0}),await et(d,Ke(o,{title:r.title,theme:r.theme,version:`v${tt}`}),"utf8"),r.json){let i=Y(r.json);await Qe(U(i,".."),{recursive:!0}),await et(i,`${JSON.stringify(o,null,2)}
`,"utf8")}if(r.quiet)process.stdout.write(`${d}
`);else{process.stdout.write(`
`);for(let i of n)process.stdout.write(`${mr(i)}
`);process.stdout.write(`
  ${ge("report")} ${ur(d).href}

`)}return r.open&&br(d),0}vr(process.argv.slice(2)).then(e=>process.exit(e)).catch(e=>{e instanceof m?process.stderr.write(`${X("error")} ${e.message}

Run \`tf-diff-viz --help\`.
`):e instanceof E?process.stderr.write(`${X("error")} ${e.message}
`):process.stderr.write(`${X("error")} ${e instanceof Error?e.stack:String(e)}
`),process.exit(1)});
