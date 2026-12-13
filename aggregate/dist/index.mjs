import{randomUUID as xt}from"node:crypto";import{appendFileSync as ye}from"node:fs";import{EOL as L}from"node:os";function kt(e){return e.replace(/%/g,"%25").replace(/\r/g,"%0D").replace(/\n/g,"%0A")}function yt(e){return e.replace(/^[ \t]*::/gm,t=>` ${t}`)}function ie(e,t){process.stdout.write(`::${e}::${kt(t)}${L}`)}function D(e,t={}){let r=(process.env[`INPUT_${e.replace(/ /g,"_").toUpperCase()}`]??"").trim();if(t.required&&r==="")throw new Error(`Input required and not supplied: ${e}`);return r}function I(e){process.stdout.write(yt(e)+L)}function E(e){ie("debug",e)}function h(e){ie("warning",e)}function wt(e){ie("error",e)}function ce(e){process.exitCode=1,wt(e)}function $t(e,t,r){let n=`tfdv_${xt()}`;if(t.includes(n)||r.includes(n))throw new Error("Refusing to write a value that contains the output delimiter.");if(/[\r\n]/.test(t))throw new Error(`Invalid output name: ${JSON.stringify(t)}`);ye(e,`${t}<<${n}${L}${r}${L}${n}${L}`,"utf8")}function x(e,t){let r=process.env.GITHUB_OUTPUT;if(!r){E(`GITHUB_OUTPUT is not set; dropping output "${e}".`);return}let n=typeof t=="string"?t:t==null?"":JSON.stringify(t);$t(r,e,n)}function we(e){let t=process.env.GITHUB_STEP_SUMMARY;if(!t)throw new Error("GITHUB_STEP_SUMMARY is not set.");ye(t,e.endsWith(`
`)?e:`${e}${L}`,"utf8")}var Ct="https://api.github.com",St="2022-11-28";var G=class extends Error{constructor(r,n){super(r);this.status=n;this.name="GitHubApiError"}status};function At(e){let t;try{t=new URL(e)}catch{throw new Error(`GITHUB_API_URL is not a valid URL: ${e}`)}let r=t.hostname==="localhost"||t.hostname==="127.0.0.1";if(t.protocol!=="https:"&&!(t.protocol==="http:"&&r))throw new Error(`Refusing to send a token to a non-HTTPS API URL: ${t.origin}`);if(t.username||t.password)throw new Error("GITHUB_API_URL must not contain credentials.");return`${t.origin}${t.pathname.replace(/\/+$/,"")}`}var de=class{#e;#t;constructor(t,r=process.env.GITHUB_API_URL||Ct){if(/[\r\n]/.test(t))throw new Error("The GitHub token contains a line break.");this.#e=t,this.#t=At(r)}async request(t,r,n={}){let o=r.map(d=>encodeURIComponent(String(d))).join("/"),a=new URL(`${this.#t}/${o}`);for(let[d,f]of Object.entries(n.query??{}))f!==void 0&&a.searchParams.set(d,String(f));let s={accept:"application/vnd.github+json",authorization:`Bearer ${this.#e}`,"user-agent":"tf-diff-viz","x-github-api-version":St},l={method:t,headers:s,redirect:"error",signal:AbortSignal.timeout(3e4)};n.body!==void 0&&(s["content-type"]="application/json",l.body=JSON.stringify(n.body));let c;try{c=await fetch(a,l)}catch(d){let f=d instanceof Error?d.message:String(d);throw new G(`${t} /${o} failed: ${f}`,0)}let p=await c.text();if(!c.ok){let d=c.statusText;try{let f=JSON.parse(p);typeof f.message=="string"&&(d=f.message)}catch{}throw new G(`${t} /${o} returned ${c.status}: ${d}`,c.status)}if(p!=="")try{return JSON.parse(p)}catch{throw new G(`${t} /${o} returned a body that is not JSON.`,c.status)}}async*paginate(t,r={},n=100){for(let o=1;o<=100;o++){let a=await this.request("GET",t,{query:{...r,per_page:n,page:o}});if(!Array.isArray(a)||(yield a,a.length<n))return}}};function le(e){return new de(e)}import{mkdir as Rr,readdir as _r,readFile as Ir,stat as Er,writeFile as ft}from"node:fs/promises";import{join as Y,resolve as gt}from"node:path";var F=["create","update","replace","delete","forget","read"];function W(){return{create:0,update:0,replace:0,delete:0,forget:0,read:0,"no-op":0}}function $e(e,t){let r=W();for(let n of Object.keys(r))r[n]=e[n]+t[n];return r}function C(e){return e.create+e.update+e.replace+e.delete+e.forget}function T(e){return e.delete+e.replace}var Ce=["none","error","destroy","changes"];function Se(e){let t=(e??"").trim().toLowerCase();if(t==="")return"error";if(Ce.includes(t))return t;throw new Error(`Invalid fail-on value "${e}". Expected one of: ${Ce.join(", ")}.`)}function Ae(e,t,r){if(r==="none")return{conclusion:"success",reason:"fail-on is set to none, so this check never fails."};if(t)return{conclusion:"failure",reason:"Terraform reported an error while planning."};let n=T(e),o=C(e);return r==="destroy"&&n>0?{conclusion:"failure",reason:`${n} resource(s) would be destroyed or replaced and fail-on is set to destroy.`}:r==="changes"&&o>0?{conclusion:"failure",reason:`${o} resource(s) would change and fail-on is set to changes.`}:{conclusion:"success",reason:"No condition matched the configured fail-on policy."}}import{createHash as Wt}from"node:crypto";var V=["terraform","github","aws"],Q="terraform",_e={terraform:"Terraform",github:"GitHub",aws:"AWS"};function Ie(e){let t=(e??"").trim().toLowerCase();if(t==="")return Q;if(V.includes(t))return t;throw new Error(`Invalid theme "${e}". Expected one of: ${V.join(", ")}.`)}var Ee='ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',Oe='-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif',Ne={"font-ui":Oe,"font-mono":Ee,bg:"#ffffff","bg-sunken":"#fafafa",surface:"#ffffff","surface-alt":"#f1f2f3",border:"#dedfe3","border-strong":"#b1b2b7",text:"#0c0c0e","text-muted":"#3b3d45","text-faint":"#656a76",accent:"#1060ff","accent-contrast":"#ffffff",focus:"#1060ff",link:"#1060ff",create:"#00781e",update:"#9e4b00",delete:"#c00005",replace:"#911ced",read:"#0c56e9",forget:"#656a76","create-bg":"#f2fbf6","update-bg":"#fff9e8","delete-bg":"#fff5f5","replace-bg":"#f9f2ff","read-bg":"#f2f8ff","forget-bg":"#f1f2f3","topbar-bg":"#0c0c0e","topbar-text":"#efeff1","topbar-muted":"#b2b6bd","topbar-border":"#3b3d45","topbar-link":"#8ac5ff",mark:"#a067da",shadow:"0 1px 1px rgba(101, 106, 118, 0.05), 0 2px 2px rgba(101, 106, 118, 0.05)",radius:"6px","radius-sm":"5px","radius-btn":"5px"},Tt={...Ne,bg:"#15181e","bg-sunken":"#0d0e12",surface:"#15181e","surface-alt":"#1e2128",border:"#373a42","border-strong":"#656a76",text:"#efeff1","text-muted":"#c2c5cb","text-faint":"#8c909c",accent:"#2b89ff",focus:"#2b89ff",link:"#6aa9ff",create:"#4cc45a",update:"#f0a030",delete:"#ff6b70",replace:"#c18bff",read:"#6aa9ff",forget:"#8c909c","create-bg":"rgba(76, 196, 90, 0.12)","update-bg":"rgba(240, 160, 48, 0.12)","delete-bg":"rgba(255, 107, 112, 0.12)","replace-bg":"rgba(193, 139, 255, 0.12)","read-bg":"rgba(106, 169, 255, 0.12)","forget-bg":"rgba(140, 144, 156, 0.16)","topbar-bg":"#000000","topbar-border":"#373a42","topbar-link":"#6aa9ff",shadow:"0 1px 2px rgba(0, 0, 0, 0.5)"},Ue={"font-ui":Oe,"font-mono":Ee,bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f6f8fa",border:"#d1d9e0","border-strong":"#818b98",text:"#1f2328","text-muted":"#59636e","text-faint":"#6e7781",accent:"#0969da","accent-contrast":"#ffffff",focus:"#0969da",link:"#0969da",create:"#1a7f37",update:"#9a6700",delete:"#d1242f",replace:"#8250df",read:"#0969da",forget:"#59636e","create-bg":"#dafbe1","update-bg":"#fff8c5","delete-bg":"#ffebe9","replace-bg":"#fbefff","read-bg":"#ddf4ff","forget-bg":"#f6f8fa","topbar-bg":"#f6f8fa","topbar-text":"#1f2328","topbar-muted":"#59636e","topbar-border":"#d1d9e0","topbar-link":"#0969da",mark:"#1f2328",shadow:"0 1px 0 rgba(31, 35, 40, 0.04)",radius:"6px","radius-sm":"6px","radius-btn":"6px"},Rt={...Ue,bg:"#0d1117","bg-sunken":"#0d1117",surface:"#0d1117","surface-alt":"#151b23",border:"#3d444d","border-strong":"#656c76",text:"#f0f6fc","text-muted":"#9198a1","text-faint":"#7d8590",accent:"#4493f8",focus:"#1f6feb",link:"#4493f8",create:"#3fb950",update:"#d29922",delete:"#f85149",replace:"#ab7df8",read:"#4493f8",forget:"#9198a1","create-bg":"rgba(46, 160, 67, 0.15)","update-bg":"rgba(187, 128, 9, 0.15)","delete-bg":"rgba(248, 81, 73, 0.15)","replace-bg":"rgba(171, 125, 248, 0.15)","read-bg":"rgba(56, 139, 253, 0.15)","forget-bg":"rgba(101, 108, 118, 0.2)","topbar-bg":"#010409","topbar-text":"#f0f6fc","topbar-muted":"#9198a1","topbar-border":"#3d444d","topbar-link":"#4493f8",mark:"#f0f6fc",shadow:"0 0 0 transparent"},Le={"font-ui":'"Amazon Ember", "Open Sans", "Helvetica Neue", Roboto, Arial, sans-serif',"font-mono":'Monaco, Menlo, Consolas, "Courier Prime", Courier, "Courier New", monospace',bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f9f9fa",border:"#c6c6cd","border-strong":"#8c8c94",text:"#0f141a","text-muted":"#424650","text-faint":"#656871",accent:"#006ce0","accent-contrast":"#ffffff",focus:"#006ce0",link:"#006ce0",create:"#00802f",update:"#855900",delete:"#db0000",replace:"#7300e5",read:"#006ce0",forget:"#656871","create-bg":"#effff1","update-bg":"#fffef0","delete-bg":"#fff5f5","replace-bg":"#f7f0ff","read-bg":"#f0fbff","forget-bg":"#f3f3f7","topbar-bg":"#161d26","topbar-text":"#dedee3","topbar-muted":"#a4a4ad","topbar-border":"#424650","topbar-link":"#75cfff",mark:"#ff9900",shadow:"0 0 0 transparent",radius:"16px","radius-sm":"8px","radius-btn":"20px"},_t={...Le,bg:"#161d26","bg-sunken":"#161d26",surface:"#161d26","surface-alt":"#1b232d",border:"#424650","border-strong":"#656871",text:"#dedee3","text-muted":"#c6c6cd","text-faint":"#8c8c94",accent:"#42b4ff","accent-contrast":"#0f141a",focus:"#42b4ff",link:"#42b4ff",create:"#2bb534",update:"#fbd332",delete:"#ff7a7a",replace:"#bf80ff",read:"#42b4ff",forget:"#a4a4ad","create-bg":"rgba(43, 181, 52, 0.12)","update-bg":"rgba(251, 211, 50, 0.1)","delete-bg":"rgba(255, 122, 122, 0.12)","replace-bg":"rgba(191, 128, 255, 0.12)","read-bg":"rgba(66, 180, 255, 0.12)","forget-bg":"rgba(164, 164, 173, 0.12)","topbar-bg":"#0f141a"},Te={terraform:{light:Ne,dark:Tt},github:{light:Ue,dark:Rt},aws:{light:Le,dark:_t}},It=String.raw`
[data-skin="terraform"] .tab .n { opacity: 1; background: var(--forget-bg); border-radius: 5px; padding: 1px 6px; }
[data-skin="terraform"] .tag { font-family: var(--font-ui); font-size: 12px; font-weight: 500; letter-spacing: 0; text-transform: capitalize; border-radius: 5px; }
[data-skin="terraform"] .pill, [data-skin="terraform"] .stat { border-radius: 5px; }
[data-skin="terraform"] .icon-btn { font-weight: 500; }
[data-skin="terraform"] .banner { border-left-width: 1px; border-radius: 6px; border-color: rgba(187, 90, 0, 0.35); }
[data-skin="terraform"] .banner.danger { border-color: rgba(229, 34, 40, 0.35); }
[data-skin="terraform"] .module > h3 { border-bottom-style: solid; }
`,Et=String.raw`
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
`,Ot=String.raw`
[data-skin="aws"] .ws-head h1 { font-size: 24px; font-weight: 700; letter-spacing: 0; }
[data-skin="aws"] .tab { position: relative; font-size: 16px; font-weight: 700; border-bottom-width: 4px; margin-bottom: -2px; border-radius: 0; }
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
`;function je(){return[It,Et,Ot].map(e=>e.trim()).join(`

`)}function Re(e,t){let r=Object.entries(t).map(([n,o])=>`  --${n}: ${o};`).join(`
`);return`${e} {
${r}
}`}function Pe(){let e=[];for(let t of V){let r=t===Q?`:root, [data-skin="${t}"]`:`[data-skin="${t}"]`;e.push(Re(r,Te[t].light)),e.push(Re(`[data-skin="${t}"][data-theme="dark"]`,Te[t].dark))}return e.join(`

`)}function Me(e){return e.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80)||"workspace"}function ze(e,t){if(!t.has(e))return t.add(e),e;for(let r=2;;r++){let n=`${e}-${r}`;if(!t.has(n))return t.add(n),n}}function k(e){if(typeof e!="string"||e.length>2048)return;let t;try{t=new URL(e.trim())}catch{return}if(!(t.protocol!=="https:"&&t.protocol!=="http:")&&!(t.username||t.password))return t.href.replace(/[()<>[\]\s"'`]/g,r=>encodeURIComponent(r).replace(/[()']/g,n=>`%${n.charCodeAt(0).toString(16).toUpperCase()}`))}function He(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function qe(e){return e.replace(/\|/g,"\\|").replace(/\r?\n/g," ")}function Z(e,t){return e.length<=t?e:`${e.slice(0,Math.max(0,t-1))}\u2026`}var pe="(known after apply)",K="(sensitive value)",j={create:"+",update:"~",delete:"-",replace:"\xB1",read:"<=",forget:"\u2298","no-op":" "},ee={create:"to add",update:"to change",delete:"to destroy",replace:"to replace",read:"to read",forget:"to forget","no-op":"unchanged"},ue={create:"create",update:"update",delete:"destroy",replace:"replace",read:"read",forget:"forget","no-op":"no change"},Nt={replace_because_tainted:"resource is tainted, so it must be replaced",replace_because_cannot_update:"an immutable attribute changed, so it must be replaced",replace_by_request:"replacement was requested with -replace",replace_by_triggers:"a replace_triggered_by reference changed",delete_because_no_resource_config:"the resource block was removed from the configuration",delete_because_no_module:"the containing module call was removed",delete_because_wrong_repetition:"count/for_each repetition changed",delete_because_count_index:"the count index is out of range",delete_because_each_key:"the for_each key no longer exists",delete_because_no_move_target:"the move target does not exist",read_because_config_unknown:"the configuration contains unknown values",read_because_dependency_pending:"a dependency has pending changes",read_because_check_nested:"read as part of a check block"};function te(e){if(e)return Nt[e]??e.replace(/_/g," ")}var Ut=2e4;function Lt(e){if(e.length>Ut)return;let t=e.trim();if(t.startsWith("{")||t.startsWith("["))try{let r=JSON.parse(t);if(typeof r=="object"&&r!==null)return JSON.stringify(r,null,2)}catch{}if(e.includes(`
`))return e}function P(e,t={}){let r=t.maxLength??400;if(e===void 0||e===null)return"null";let n;return typeof e=="string"?n=(t.expand?Lt(e):void 0)??JSON.stringify(e):n=t.pretty?JSON.stringify(e,null,2):JSON.stringify(e),Z(n,r)}function jt(e,t){return e.beforeSensitive?K:P(e.before,t)}function Pt(e,t){return e.unknown?pe:e.afterSensitive?K:P(e.after,t)}function fe(e,t){let r=jt(e,t),n=Pt(e,t);return e.kind==="add"?n:e.kind==="remove"?r:`${r} -> ${n}`}function re(e){return e.kind==="add"?"+":e.kind==="remove"?"-":"~"}var Mt=65536,zt=1024*1024,Be=65535,be="tf-diff-viz";function me(e){return`<!-- ${e} -->`}function Ge(e){return qe(e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"))}function S(e){let t=F.filter(r=>r!=="read"&&e[r]>0).map(r=>`${e[r]} ${ee[r]}`);return t.length>0?t.join(", "):"no changes"}function Fe(e){return e.errored?"\u274C":T(e.counts)>0?"\u26A0\uFE0F":C(e.counts)>0?"\u{1F4DD}":"\u2705"}function We(e){let t=re(e);return t==="~"?"!":t}function Ht(e){let t=[`${j[e.action]} ${e.action}`,e.address];return e.action==="replace"&&t.push(e.createBeforeDestroy?"(create before destroy)":"(destroy then create)"),e.importId&&t.push(`(import ${e.importId})`),e.previousAddress&&t.push(`(moved from ${e.previousAddress})`),`@@ ${t.join("  ")} @@`}function De(e,t){let r=[Ht(e)],n=te(e.actionReason);if(n&&r.push(`# ${n}`),t){for(let o of e.attrs){let a=fe(o,{maxLength:160}),s=o.forcesReplacement?"  # forces replacement":"";r.push(`${We(o)} ${o.path} = ${a}${s}`)}e.unchangedCount>0&&r.push(`# (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)`),e.attrsTruncated&&r.push("# attribute list truncated")}return r.join(`
`)}function ge(e){if(e.trim()==="")return"";let t=(e.match(/`+/g)??[]).reduce((n,o)=>Math.max(n,o.length),0),r="`".repeat(Math.max(3,t+1));return[`${r}diff`,e,r].join(`
`)}function qt(e,t,r){if(t==="summary")return"";let n=[];if(e.resources.length===0)n.push("_No resource changes._");else{let o=e.resources.map(a=>De(a,t==="full"));n.push(ge(o.join(`

`)))}if(e.resourcesTruncated&&n.push(`_Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources._`),t==="full"&&e.outputs.length>0){let o=e.outputs.map(a=>{let s={path:a.name,segments:[a.name],kind:a.action==="create"?"add":a.action==="delete"?"remove":"update",before:a.before,after:a.after,beforeSensitive:a.sensitive,afterSensitive:a.sensitive,unknown:a.unknown,forcesReplacement:!1};return`${We(s)} ${a.name} = ${fe(s,{maxLength:160})}`});n.push(`**Outputs**

${ge(o.join(`
`))}`)}if(t==="full"&&(r.includeDrift??!0)&&e.drift.length>0){let o=e.drift.map(a=>De(a,!0));n.push(`**Drift detected outside terraform**

${ge(o.join(`

`))}`)}return n.filter(Boolean).join(`

`)}function Dt(e){let t=e.workspaces.some(a=>a.reportUrl),r=t?"| | Workspace | Add | Change | Replace | Destroy | Report |":"| | Workspace | Add | Change | Replace | Destroy |",n=t?"|:--:|---|--:|--:|--:|--:|---|":"|:--:|---|--:|--:|--:|--:|",o=e.workspaces.map(a=>{let s=[Fe(a),Ge(a.label),String(a.counts.create),String(a.counts.update),String(a.counts.replace),String(a.counts.delete)];return t&&s.push(k(a.reportUrl)?`[open](${k(a.reportUrl)})`:"\u2013"),`| ${s.join(" | ")} |`});return[r,n,...o].join(`
`)}function Bt(e,t,r){let n=r.marker??be,o=r.title??"Terraform plan",a=e.workspaces.length>1,s=[];(r.includeMarker??!0)&&s.push(me(n)),s.push(`### \u25C8 ${o}`,"");let l=r.missingWorkspaces??[];if(e.workspaces.length===0&&l.length===0)return s.push("_No terraform plans were found for this run._"),s.join(`
`);a&&s.push(Dt(e),""),s.push(`**${S(e.counts)}.**`,"");let c=T(e.counts);if(c>0&&s.push("> [!WARNING]",`> ${c} resource${c===1?"":"s"} will be destroyed or replaced.`,""),e.workspaces.some(d=>d.errored)&&s.push("> [!CAUTION]","> At least one plan errored, so the diff below may be incomplete.",""),l.length>0&&s.push("> [!CAUTION]",`> No plan was reported for ${l.map(d=>`\`${d}\``).join(", ")}. Those jobs most likely failed, so this summary is incomplete.`,""),t!=="summary")for(let d of e.workspaces){let f=qt(d,t,r);if(a){let b=T(d.counts)>0?" open":"",v=`${Fe(d)} <b>${Ge(d.label)}</b> \u2014 ${S(d.counts)}`;s.push(`<details${b}><summary>${v}</summary>

${f}

</details>`,"")}else k(d.reportUrl)&&s.push(`[Open the full report](${k(d.reportUrl)})`,""),s.push(f,"")}else s.push("_The diff is too large for a comment. Open the full report or the job summary._","");let p=[];return k(r.runUrl)&&p.push(`[workflow run](${k(r.runUrl)})`),e.meta.sha&&p.push(`\`${e.meta.sha.slice(0,7)}\``),p.push(`updated ${e.generatedAt.replace("T"," ").slice(0,19)} UTC`),s.push("---",`<sub>${p.join(" \xB7 ")} \xB7 generated by tf-diff-viz</sub>`),s.join(`
`)}function ne(e,t={}){let r=t.maxLength??Mt-2e3,n=["full","resources","summary"],o="";for(let a of n)if(o=Bt(e,a,t),o.length<=r)return{body:o,level:a};return{body:Z(o,r),level:"summary"}}function Ve(e,t={}){return ne(e,{...t,maxLength:t.maxLength??zt-4096}).body}var he=String.raw`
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

  function applyFilters(section) {
    var input = section.querySelector(".search");
    var query = input ? input.value.trim().toLowerCase() : "";
    var filter = section.getAttribute("data-filter") || "all";
    var resources = section.querySelectorAll(".res");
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

    var groups = section.querySelectorAll(".module");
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

    var empty = section.querySelector(".no-results");
    if (empty) empty.style.display = visible === 0 ? "block" : "none";
  }

  function wireSection(section) {
    var input = section.querySelector(".search");
    if (input) {
      input.addEventListener("input", function () { applyFilters(section); });
      input.addEventListener("keydown", function (event) {
        if (event.key === "Escape") { input.value = ""; applyFilters(section); }
      });
    }

    var pills = section.querySelectorAll(".pill");
    for (var i = 0; i < pills.length; i++) {
      pills[i].addEventListener("click", function (event) {
        var pill = event.currentTarget;
        var value = pill.getAttribute("data-filter");
        var current = section.getAttribute("data-filter") || "all";
        var next = current === value ? "all" : value;
        section.setAttribute("data-filter", next);
        var all = section.querySelectorAll(".pill");
        for (var j = 0; j < all.length; j++) {
          all[j].setAttribute("aria-pressed", all[j].getAttribute("data-filter") === next ? "true" : "false");
        }
        applyFilters(section);
      });
    }

    var tabs = section.querySelectorAll(".tab");
    for (var t = 0; t < tabs.length; t++) {
      tabs[t].addEventListener("click", function (event) {
        var wanted = event.currentTarget.getAttribute("data-tab");
        var buttons = section.querySelectorAll(".tab");
        for (var b = 0; b < buttons.length; b++) {
          buttons[b].setAttribute(
            "aria-selected",
            buttons[b].getAttribute("data-tab") === wanted ? "true" : "false",
          );
        }
        var panels = section.querySelectorAll(".tabpanel");
        for (var q = 0; q < panels.length; q++) {
          panels[q].hidden = panels[q].getAttribute("data-panel") !== wanted;
        }
      });
    }

    var expand = section.querySelector(".js-expand");
    if (expand) {
      expand.addEventListener("click", function () {
        var open = expand.getAttribute("data-state") !== "open";
        var items = section.querySelectorAll(".res:not([hidden])");
        for (var i = 0; i < items.length; i++) items[i].open = open;
        expand.setAttribute("data-state", open ? "open" : "closed");
        expand.textContent = open ? "Collapse all" : "Expand all";
      });
    }
  }

  var sections = document.querySelectorAll(".ws");
  for (var s = 0; s < sections.length; s++) wireSection(sections[s]);

  /* ---------- workspace navigation ---------- */

  function selectWorkspace(slug, updateHash) {
    // Resolve first: a stale or unknown hash must not hide every section and
    // leave the reader staring at a blank page.
    var target = null;
    for (var i = 0; i < sections.length; i++) {
      if (sections[i].getAttribute("data-ws") === slug) {
        target = sections[i];
        break;
      }
    }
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
    if (updateHash && window.history && window.history.replaceState) {
      window.history.replaceState(null, "", "#" + slug);
    }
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
    var hash = decodeURIComponent((window.location.hash || "").replace(/^#/, ""));
    if (!hash) return;

    if (selectWorkspace(hash, false)) return;

    // A resource anchor also tells us which workspace to reveal.
    var target = document.getElementById(hash);
    if (!target) return;
    var owner = target.closest ? target.closest(".ws") : null;
    if (owner) selectWorkspace(owner.getAttribute("data-ws"), false);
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
    var url = window.location.href.split("#")[0] + "#" + button.getAttribute("data-anchor");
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
`;var Gt=Pe(),Ft=je(),ve=String.raw`
*, *::before, *::after { box-sizing: border-box; }

:root {
  color-scheme: light dark;

  /* Kept in sync with the real element by the client script: the top bar grows
     when its contents wrap, and every sticky offset below depends on it. */
  --topbar-h: 54px;
  --main-pad: 28px;
}

${Gt}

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

.tabs {
  display: flex;
  gap: 4px;
  border-bottom: 1px solid var(--border);
  margin: 18px 0 0;
}
.tab {
  border: none;
  background: none;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-muted);
  padding: 8px 14px;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
  border-radius: var(--radius-sm) var(--radius-sm) 0 0;
}
.tab:hover { color: var(--text); background: var(--surface-alt); }
.tab[aria-selected="true"] { color: var(--accent); border-bottom-color: var(--accent); }
.tab .n {
  font-variant-numeric: tabular-nums;
  font-weight: 500;
  opacity: 0.7;
  margin-left: 6px;
  font-size: 12px;
}
.tabpanel { padding-top: 4px; }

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

${Ft}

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
  .app { grid-template-columns: 1fr; }
  .res { break-inside: avoid; }
  .res-body { display: block !important; }
}
`;var Vt=110,Kt=10,Jt=encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#7b42bc" d="M8 1l6 7-6 7-6-7z"/></svg>'),i=He;function M(e,t,r){return`<span class="val ${r?"val-special":t}">${i(e)}</span>`}function Je(e){let t=e.kind==="add"?"dl-add":e.kind==="remove"?"dl-remove":"dl-update",r=e.beforeSensitive,n=e.unknown||e.afterSensitive,o=b=>({before:e.beforeSensitive?K:P(e.before,{pretty:!0,expand:b}),after:e.unknown?pe:e.afterSensitive?K:P(e.after,{pretty:!0,expand:b})}),a=o(!1),s=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",l=`<span class="dl-g">${i(re(e))}</span>`,c=`<span class="dl-p">${i(e.path)}</span>`;if(a.before.length+a.after.length<=Vt&&!a.before.includes(`
`)&&!a.after.includes(`
`)){let b;return e.kind==="add"?b=M(a.after,"val-after",n):e.kind==="remove"?b=M(a.before,"val-before",r):b=M(a.before,"val-before",r)+'<span class="arrow">\u2192</span>'+M(a.after,"val-after",n),`<div class="dl ${t}">${l}<div class="dl-body">${c}<span class="dl-eq">=</span>${b}${s}</div></div>`}let d=o(!0),f=[];return e.kind!=="add"&&f.push(M(`- ${d.before}`,"val-before",r)),e.kind!=="remove"&&f.push(M(`+ ${d.after}`,"val-after",n)),`<div class="dl ${t}">${l}<div class="dl-body">${c}${s}</div><pre>${f.join(`
`)}</pre></div>`}function Yt(e){let t=[e.address,e.type,e.name,e.module,e.provider,e.action];for(let r of e.attrs.slice(0,80)){t.push(r.path);for(let n of[r.before,r.after])typeof n=="string"&&n.length<=60?t.push(n):(typeof n=="number"||typeof n=="boolean")&&t.push(String(n))}return t.join(" ").toLowerCase().slice(0,4e3)}function Ye(e,t,r){let n=`${e}--${t.replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"")}`;if(!r.has(n))return r.add(n),n;for(let o=2;;o++){let a=`${n}-${o}`;if(!r.has(a))return r.add(a),a}}function Xe(e,t,r){let n=[];e.action==="replace"&&n.push(`<span class="flag flag-replace">${e.createBeforeDestroy?"create before destroy":"destroy then create"}</span>`),e.importId&&n.push(`<span class="flag flag-import">import ${i(e.importId)}</span>`),e.previousAddress&&n.push(`<span class="flag flag-move">moved from ${i(e.previousAddress)}</span>`),e.deposed&&n.push('<span class="flag flag-replace">deposed</span>');let o=te(e.actionReason),a=o?`<p class="reason">${i(o)}</p>`:"",s=e.attrs.map(Je).join(""),l=[];return e.unchangedCount>0&&l.push(`<div class="hidden-note"># (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)</div>`),e.attrsTruncated&&l.push('<div class="hidden-note"># attribute list truncated \u2014 see the full plan output</div>'),e.attrs.length===0&&e.unchangedCount===0&&l.push('<div class="hidden-note"># no attribute level diff available</div>'),[`<details class="res res-${e.action}" id="${i(t)}" data-action="${i(e.action)}" data-search="${i(Yt(e))}"${r?" open":""}>`,"<summary>",'<span class="chev">\u25B6</span>',`<span class="tag tag-${e.action}">${i(j[e.action])} ${i(ue[e.action])}</span>`,`<span class="addr">${i(e.address)}</span>`,n.join(""),`<span class="kind">${i(e.provider)}${e.provider&&e.type?" \xB7 ":""}${i(e.type)}</span>`,"</summary>",`<div class="res-body">${a}${s}${l.join("")}`,`<button type="button" class="icon-btn anchor-btn js-anchor" data-anchor="${i(t)}">link</button>`,"</div>","</details>"].join("")}function Xt(e){let t;return e.redacted?t='<span class="val val-special">(withheld \u2014 the key name looks like a credential)</span>':e.references&&e.references.length>0?t=`<span class="val val-special">from ${i(e.references.join(", "))}</span>`:e.computed?t='<span class="val val-special">(set by an expression or a nested block)</span>':t=`<span class="val val-only">${i(P(e.value,{maxLength:200}))}</span>`,`<div class="ps"><span class="ps-k">${i(e.name)}</span><span class="dl-eq">=</span>${t}</div>`}function Qt(e){let t=[];e.alias&&t.push(`<span class="prov-badge alias">alias ${i(e.alias)}</span>`),e.module&&t.push(`<span class="prov-badge">${i(e.module)}</span>`),e.versionConstraint&&t.push(`<span class="prov-badge">${i(e.versionConstraint)}</span>`),e.inferred&&t.push('<span class="prov-badge">inferred</span>');let r=e.resourceCount===0?"no resources":`${e.resourceCount} resource${e.resourceCount===1?"":"s"}`+(e.changeCount>0?` \xB7 ${e.changeCount} changing`:" \xB7 unchanged"),n=e.settings.length>0?`<div class="prov-settings">${e.settings.map(Xt).join("")}</div>`:'<div class="prov-none">No configuration in the provider block.</div>';return['<div class="prov">',`<div class="prov-head"><span class="prov-name">${i(e.label)}</span>`,t.join(""),`<span class="prov-count">${i(r)}</span></div>`,e.fullName?`<div class="prov-source">${i(e.fullName)}</div>`:"",n,"</div>"].join("")}function Zt(e){let t=e.providers??[];return t.length===0?'<div class="empty"><div class="big">\u2205</div><div>This plan declares no providers.</div></div>':(t.some(o=>o.inferred)?'<p class="prov-note">This plan carries no configuration block, so the list was reconstructed from the resources: aliases and provider settings are unavailable.</p>':`<p class="prov-note">Read from the plan's provider blocks. A root can configure several providers, aliased or not, across different clouds \u2014 region and cloud are properties of these blocks, never of the directory.</p>`)+t.map(Qt).join("")}function er(e){return`<div class="stats">${F.filter(r=>r!=="read"||e.read>0).map(r=>{let n=e[r];return[`<div class="stat stat-${r}${n===0?" is-zero":""}">`,`<span class="glyph">${i(j[r])}</span>`,`<b>${n}</b>`,`<span>${i(ee[r])}</span>`,"</div>"].join("")}).join("")}</div>`}function tr(e){return['<div class="toolbar">','<input type="search" class="search" placeholder="Filter by address, type or attribute\u2026" aria-label="Filter resources">',`<div class="pills">${F.filter(r=>e[r]>0).map(r=>`<button type="button" class="pill" data-filter="${r}" aria-pressed="false">${i(ue[r])}<span class="n">${e[r]}</span></button>`).join("")}</div>`,'<button type="button" class="icon-btn js-expand" data-state="closed">Expand all</button>',"</div>"].join("")}function rr(e){let t=new Map;for(let r of e){let n=r.module||"",o=t.get(n);o?o.push(r):t.set(n,[r])}return new Map([...t.entries()].sort(([r],[n])=>r.localeCompare(n)))}function nr(e){if(e.length===0)return"";let t=e.map(r=>{let n={path:r.name,segments:[r.name],kind:r.action==="create"?"add":r.action==="delete"?"remove":"update",before:r.before,after:r.after,beforeSensitive:r.sensitive,afterSensitive:r.sensitive,unknown:r.unknown,forcesReplacement:!1};return Je(n)}).join("");return`<section class="block"><h2>Output changes (${e.length})</h2>${t}</section>`}function or(e,t,r){if(e.length===0)return"";let n=e.map(o=>Xe(o,Ye(`${t}-drift`,o.address,r),!1)).join("");return['<section class="block">',`<h2>Drift detected outside terraform (${e.length})</h2>`,`<div class="module">${n}</div>`,"</section>"].join("")}function ar(e){let t=new Set,r=C(e.counts),n=[];e.directory&&n.push(`<span>dir <code>${i(e.directory)}</code></span>`),e.workspace&&n.push(`<span>workspace <code>${i(e.workspace)}</code></span>`),n.push(`<span>terraform <code>${i(e.terraformVersion)}</code></span>`),n.push(`<span>generated <code>${i(e.generatedAt)}</code></span>`);let o=[];e.errored&&o.push('<div class="banner danger"><strong>This plan errored.</strong> Terraform could not complete planning, so the changes below may be incomplete.</div>'),e.counts.delete+e.counts.replace>0&&o.push(`<div class="banner danger"><strong>${e.counts.delete+e.counts.replace} resource(s) will be destroyed or replaced.</strong> Review the highlighted entries before approving.</div>`),e.resourcesTruncated&&o.push(`<div class="banner">Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources. Raise <code>max-resources</code> to see the rest.</div>`);let a;if(r===0&&e.resources.length===0)a='<div class="empty"><div class="big">\u2713</div><div>No changes. Infrastructure matches the configuration.</div></div>';else{let c=e.resources.filter(f=>f.action==="delete"||f.action==="replace"),p=c.length>0&&c.length<=Kt,d=[...rr(e.resources)].map(([f,b])=>{let v=f===""?"root module":f,u=b.map(m=>Xe(m,Ye(e.slug,m.address,t),p&&(m.action==="delete"||m.action==="replace"))).join("");return`<div class="module" data-module="${i(f)}"><h3>${i(v)}</h3>${u}</div>`});a=tr(e.counts)+d.join("")+'<div class="no-results">No resources match the current filter.</div>'}a+=nr(e.outputs)+or(e.drift,e.slug,t);let s=(e.providers??[]).length,l=['<div class="tabs" role="tablist">',`<button type="button" class="tab" role="tab" data-tab="diff" aria-selected="true">Diff<span class="n">${r}</span></button>`,`<button type="button" class="tab" role="tab" data-tab="providers" aria-selected="false">Providers<span class="n">${s}</span></button>`,"</div>"].join("");return[`<section class="ws" data-ws="${i(e.slug)}" data-filter="all" hidden>`,`<div class="ws-head"><h1>${i(e.label)}</h1><div class="sub">${n.join("")}</div></div>`,er(e.counts),o.join(""),l,`<div class="tabpanel" data-panel="diff">${a}</div>`,`<div class="tabpanel" data-panel="providers" hidden>${Zt(e)}</div>`,"</section>"].join("")}function sr(e){return['<div class="ws-picker-wrap">','<label for="ws-picker">Workspace</label>',`<select class="ws-picker" id="ws-picker">${e.map(r=>`<option value="${i(r.slug)}">${i(r.label)} \u2014 ${i(S(r.counts))}</option>`).join("")}</select>`,"</div>"].join("")}function ir(e){let t=e.map(r=>{let n=["create","update","replace","delete"].map(o=>{let a=r.counts[o];return`<span class="${a===0?"zero":`c-${o}`}">${i(j[o])}${a}</span>`}).join("");return[`<button type="button" class="ws-link" data-ws="${i(r.slug)}">`,`<span class="name">${i(r.label)}</span>`,r.directory?`<span class="dir">${i(r.directory)}</span>`:"",`<span class="mini">${n}</span>`,"</button>"].join("")}).join("");return`<aside class="sidebar"><h2>Workspaces (${e.length})</h2><nav>${t}</nav></aside>`}function cr(e){let t=e.meta,r=[];if(t.repo&&r.push(`<span>${i(t.repo)}</span>`),t.prNumber){let o=t.repo?k(`https://github.com/${t.repo}/pull/${t.prNumber}`):void 0,a=`#${t.prNumber}`;r.push(o?`<a href="${i(o)}" rel="noopener noreferrer">${i(a)}</a>`:`<span>${i(a)}</span>`)}t.sha&&r.push(`<code>${i(t.sha.slice(0,7))}</code>`);let n=k(t.runUrl);return n&&r.push(`<a href="${i(n)}" rel="noopener noreferrer">workflow run</a>`),`<div class="meta">${r.join("")}</div>`}function Ke(e){return`'sha256-${Wt("sha256").update(e,"utf8").digest("base64")}'`}var dr=["default-src 'none'",`script-src ${Ke(he)}`,`style-src ${Ke(ve)}`,"img-src data:","base-uri 'none'","form-action 'none'"].join("; ");function Qe(e,t={}){let r=t.title??"Terraform plan",n=e.workspaces.length>1,o=t.theme??Q,a=V.map(s=>`<option value="${i(s)}"${s===o?" selected":""}>${i(_e[s])}</option>`).join("");return["<!doctype html>",`<html lang="en" data-theme="light" data-skin="${i(o)}">`,"<head>",'<meta charset="utf-8">',`<meta http-equiv="Content-Security-Policy" content="${i(dr)}">`,'<meta name="referrer" content="no-referrer">','<meta name="viewport" content="width=device-width, initial-scale=1">','<meta name="robots" content="noindex, nofollow">',`<title>${i(r)}</title>`,`<link rel="icon" href="data:image/svg+xml,${Jt}">`,`<style>${ve}</style>`,"</head>","<body>",'<header class="topbar">',`<div class="brand"><span class="mark">\u25C8</span><span>${i(r)}</span></div>`,cr(e),'<div class="spacer"></div>','<div class="controls">',`<select class="icon-btn" id="skin-select" aria-label="Colour theme">${a}</select>`,'<button type="button" class="icon-btn" id="theme-toggle">\u263E Dark</button>',"</div>","</header>",'<div class="app">',n?ir(e.workspaces):"<div></div>",`<main>${n?sr(e.workspaces):""}${e.workspaces.map(ar).join("")}</main>`,"</div>",`<footer>Generated by <strong>tf-diff-viz</strong>${t.version?` ${i(t.version)}`:""} \xB7 ${i(e.generatedAt)} \xB7 sensitive values are redacted before this file is written.</footer>`,`<script>${he}</script>`,"</body>","</html>"].join(`
`)}var et=4096,lr=2e4,pr=5e3,oe=2e3,ur=64,fr=["no-op","create","read","update","delete","replace","forget"],gr=["add","remove","update"],z=class extends Error{constructor(t){super(t),this.name="ModelError"}};function A(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}function g(e,t=""){return typeof e=="string"?e.slice(0,et):t}function y(e){return typeof e=="string"&&e!==""?e.slice(0,et):void 0}function H(e){return typeof e=="number"&&Number.isSafeInteger(e)&&e>=0?e:0}function O(e,t){return Array.isArray(e)?e.slice(0,t):[]}function tt(e){return O(e,oe).filter(t=>typeof t=="string").map(t=>g(t))}function N(e,t=0){if(e!==void 0){if(e===null||typeof e=="string"||typeof e=="boolean")return e;if(typeof e=="number")return Number.isFinite(e)?e:null;if(t>=ur)return null;if(Array.isArray(e))return e.map(r=>N(r,t+1)??null);if(typeof e=="object"){let r=Object.create(null);for(let[n,o]of Object.entries(e))r[n]=N(o,t+1)??null;return{...r}}return null}}function rt(e){return fr.includes(e)?e:"no-op"}function br(e){let t=W();if(!A(e))return t;for(let r of Object.keys(t))t[r]=H(e[r]);return t}function mr(e){if(A(e))return{path:g(e.path),segments:O(e.segments,256).filter(t=>typeof t=="string"||typeof t=="number"&&Number.isFinite(t)),kind:gr.includes(e.kind)?e.kind:"update",before:N(e.before),after:N(e.after),beforeSensitive:e.beforeSensitive===!0,afterSensitive:e.afterSensitive===!0,unknown:e.unknown===!0,forcesReplacement:e.forcesReplacement===!0}}function hr(e){if(!A(e)||typeof e.address!="string")return;let t=e.index,r=y(e.actionReason),n=y(e.importId),o=y(e.previousAddress),a=y(e.deposed);return{address:g(e.address),module:g(e.module),type:g(e.type),name:g(e.name),...typeof t=="string"||typeof t=="number"&&Number.isFinite(t)?{index:typeof t=="string"?g(t):t}:{},mode:e.mode==="data"?"data":"managed",provider:g(e.provider),action:rt(e.action),...r?{actionReason:r}:{},createBeforeDestroy:e.createBeforeDestroy===!0,...n?{importId:n}:{},...o?{previousAddress:o}:{},...a?{deposed:a}:{},attrs:O(e.attrs,pr).map(mr).filter(s=>s!==void 0),unchangedCount:H(e.unchangedCount),forcesReplacementPaths:tt(e.forcesReplacementPaths),attrsTruncated:e.attrsTruncated===!0}}function Ze(e){return O(e,lr).map(hr).filter(t=>t!==void 0)}function vr(e){if(!(!A(e)||typeof e.name!="string"))return{name:g(e.name),action:rt(e.action),before:N(e.before),after:N(e.after),sensitive:e.sensitive===!0,unknown:e.unknown===!0}}function xr(e){if(!A(e)||typeof e.name!="string")return;let t=e.redacted===!0,r=t?void 0:N(e.value),n=tt(e.references);return{name:g(e.name),...r!==void 0?{value:r}:{},computed:e.computed===!0,redacted:t,...n.length>0?{references:n}:{}}}function kr(e){if(!A(e)||typeof e.name!="string")return;let t=y(e.alias),r=y(e.versionConstraint);return{key:g(e.key,g(e.name)),name:g(e.name),label:g(e.label,g(e.name)),...t?{alias:t}:{},fullName:g(e.fullName),...r?{versionConstraint:r}:{},module:g(e.module),settings:O(e.settings,oe).map(xr).filter(n=>n!==void 0),resourceCount:H(e.resourceCount),changeCount:H(e.changeCount),inferred:e.inferred===!0}}function yr(e){if(!A(e))return{};let t={},r=y(e.repo);r&&/^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/.test(r)&&(t.repo=r);let n=y(e.sha);n&&/^[0-9a-f]{7,64}$/i.test(n)&&(t.sha=n);let o=y(e.ref);o&&(t.ref=o.slice(0,256));let a=e.prNumber;typeof a=="number"&&Number.isSafeInteger(a)&&a>0&&(t.prNumber=a);let s=y(e.runId);s&&/^[0-9]{1,20}$/.test(s)&&(t.runId=s);let l=k(e.runUrl);l&&(t.runUrl=l);let c=y(e.actor);return c&&(t.actor=c.slice(0,100)),t}function nt(e){if(!A(e))throw new z("not a JSON object");if(typeof e.schema!="number"||!Number.isInteger(e.schema))throw new z("missing schema version");if(typeof e.label!="string"||e.label.trim()==="")throw new z("missing label");if(!Array.isArray(e.resources))throw new z("missing resources");let t=e.label.slice(0,200),r=y(e.directory),n=y(e.workspace),o=y(e.planTimestamp),a=k(e.reportUrl),s=e.resourcesTruncated;return{schema:e.schema,label:t,slug:Me(g(e.slug,t)),...r?{directory:r}:{},...n?{workspace:n}:{},terraformVersion:g(e.terraformVersion).slice(0,64),formatVersion:g(e.formatVersion).slice(0,64),...o?{planTimestamp:o.slice(0,64)}:{},generatedAt:g(e.generatedAt).slice(0,64),errored:e.errored===!0,counts:br(e.counts),resources:Ze(e.resources),drift:Ze(e.drift),outputs:O(e.outputs,oe).map(vr).filter(l=>l!==void 0),providers:O(e.providers,oe).map(kr).filter(l=>l!==void 0),...a?{reportUrl:a}:{},meta:yr(e.meta),...A(s)?{resourcesTruncated:{shown:H(s.shown),total:H(s.total)}}:{}}}function ot(e,t){let r=k(t.replace(/[?#].*$/,"").replace(/\/+$/,""))?.replace(/\/+$/,"");for(let n of e)r?n.reportUrl=`${r}/index.html#${n.slug}`:delete n.reportUrl;return r}async function wr(e){try{let t=await e.request("GET",["user"]);if(typeof t?.login=="string"&&t.login!==""){let r=t.login.toLowerCase();return n=>n.user?.login?.toLowerCase()===r}}catch{}return t=>t.user?.type==="Bot"}async function $r(e){let{octokit:t,owner:r,repo:n,issueNumber:o,marker:a}=e,s=me(a),l=await wr(t),c=t.paginate(["repos",r,n,"issues",o,"comments"]);for await(let p of c)for(let d of p)if(!(typeof d.body!="string"||!d.body.includes(s))){if(!l(d)){E(`Ignoring comment ${d.id}: it carries the marker but was written by someone else.`);continue}return{id:d.id,url:d.html_url}}}async function at(e){let{octokit:t,owner:r,repo:n,issueNumber:o,body:a,mode:s}=e;if(s==="none")return{action:"skipped"};let l=s==="new"?void 0:await $r(e);if(l&&s==="upsert"){let p=await t.request("PATCH",["repos",r,n,"issues","comments",l.id],{body:{body:a}});return{id:p.id,url:p.html_url,action:"updated"}}if(l&&s==="recreate")try{await t.request("DELETE",["repos",r,n,"issues","comments",l.id])}catch(p){h(`Could not remove the previous comment: ${ae(p)}`)}let c=await t.request("POST",["repos",r,n,"issues",o,"comments"],{body:{body:a}});return{id:c.id,url:c.html_url,action:"created"}}function ae(e){return e instanceof Error?e.message:String(e)}async function Cr(e){let{octokit:t,owner:r,repo:n,headSha:o,name:a}=e;return(await t.request("GET",["repos",r,n,"commits",o,"check-runs"],{query:{check_name:a,per_page:100}})).check_runs?.[0]?.id}async function st(e){let{octokit:t,owner:r,repo:n,headSha:o,name:a,conclusion:s,title:l,summary:c,text:p,detailsUrl:d}=e,f={title:l,summary:c,...p?{text:p}:{}},b={conclusion:s,status:"completed",completed_at:new Date().toISOString(),output:f,...d?{details_url:d}:{}},v=async()=>{let u=await t.request("POST",["repos",r,n,"check-runs"],{body:{...b,name:a,head_sha:o}});return{id:u.id,url:u.html_url??void 0,action:"created"}};try{let u=await Cr(e);if(u!==void 0)try{let m=await t.request("PATCH",["repos",r,n,"check-runs",u],{body:b});return{id:m.id,url:m.html_url??void 0,action:"updated"}}catch(m){return E(`Updating check run ${u} failed, creating a new one: ${ae(m)}`),await v()}return await v()}catch(u){let m=ae(u);return m.includes("Resource not accessible")?h(`Could not publish the check run "${a}". Grant \`checks: write\` to the job, or set \`check: false\`. Pull requests from forks cannot create checks with the default token; see the workflow_run recipe in the docs.`):h(`Could not publish the check run "${a}": ${m}`),{action:"failed"}}}import{readFileSync as Sr}from"node:fs";var J;function it(){if(J)return J;J={};let e=process.env.GITHUB_EVENT_PATH;if(e)try{let t=JSON.parse(Sr(e,"utf8"));typeof t=="object"&&t!==null&&!Array.isArray(t)&&(J=t)}catch{}return J}function ct(){let e=it().pull_request;return typeof e=="object"&&e!==null?e:void 0}function Ar(){let e=ct();if(e?.number)return e.number;let t=it().issue;if(t?.pull_request!==void 0&&t.number)return t.number}function Tr(){let e=process.env.GITHUB_REPOSITORY??"",[t,r,...n]=e.split("/");if(!t||!r||n.length>0)throw new Error("GITHUB_REPOSITORY is missing or malformed; this action must run inside a GitHub workflow.");return{owner:t,repo:r}}function dt(e={}){let t=process.env.GITHUB_SERVER_URL||"https://github.com",{owner:r,repo:n}=Tr(),o=`${r}/${n}`,a=ct(),s=process.env.GITHUB_RUN_ID,l={owner:r,repo:n,slug:o,headSha:e.headSha||a?.head?.sha||process.env.GITHUB_SHA||"",serverUrl:t},c=e.prNumber??Ar();c&&(l.prNumber=c);let p=a?.head?.ref||process.env.GITHUB_REF;p&&(l.ref=p),s&&(l.runId=s,l.runUrl=`${t}/${o}/actions/runs/${s}`);let d=process.env.GITHUB_ACTOR;return d&&(l.actor=d),l}function se(e,t){let r=D(e).trim().toLowerCase();if(r==="")return t;if(["true","yes","on","1"].includes(r))return!0;if(["false","no","off","0"].includes(r))return!1;throw new Error(`Input "${e}" must be a boolean, got "${r}".`)}function lt(e,t){let r=D(e).trim();if(r==="")return t;let n=Number(r);if(!Number.isFinite(n)||n<0)throw new Error(`Input "${e}" must be a non-negative number, got "${r}".`);return n}function w(e,t=""){let r=D(e).trim();return r===""?t:r}function pt(e="github-token"){let t=D(e).trim();return t===""?void 0:t}function q(e){return e instanceof Error?e.stack||e.message:String(e)}async function ut(e){if(!process.env.GITHUB_STEP_SUMMARY){E("GITHUB_STEP_SUMMARY is not set; skipping the job summary.");return}try{we(e)}catch(t){h(`Could not write the job summary: ${q(t)}`)}}var bt=["upsert","recreate","new","none"];function Or(e){let t=e.trim().toLowerCase();if(t==="")return"upsert";if(bt.includes(t))return t;throw new Error(`Invalid comment value "${e}". Expected one of: ${bt.join(", ")}.`)}function Nr(e){return e.split(/[\n,]/).map(t=>t.trim()).filter(t=>t!=="")}var Ur="tf-diff-viz.json",Lr=12,mt=64*1024*1024;async function ht(e,t){if(t>Lr)return[];let r=await _r(e,{withFileTypes:!0}).catch(()=>[]),n=[];for(let o of r){let a=Y(e,o.name);o.isDirectory()?n.push(...await ht(a,t+1)):o.isFile()&&o.name===Ur&&n.push(a)}return n}async function jr(e){let t=(await ht(e,0)).sort();I(`Found ${t.length} plan model(s) under ${e}.`);let r=[];for(let o of t)try{let{size:a}=await Er(o);if(a>mt){h(`Skipping ${o}: larger than ${mt} bytes.`);continue}let s=nt(JSON.parse(await Ir(o,"utf8")));if(s.schema>2){h(`Skipping ${o}: it was written by a newer tf-diff-viz (schema ${s.schema} > ${2}). Use the same action version for the report and aggregate steps.`);continue}r.push(s)}catch(a){h(`Skipping ${o}: ${q(a)}`)}r.sort((o,a)=>o.label.localeCompare(a.label));let n=new Set;for(let o of r)o.slug=ze(o.slug,n);return r}async function Pr(){let e=gt(w("reports-dir","tf-diff-viz-reports")),t=gt(w("out-dir","tf-diff-viz-site")),r=w("title","Terraform plan"),n=Ie(w("theme")),o=w("marker",be),a=Se(w("fail-on")),s=Or(w("comment")),l=w("base-url"),c=dt({prNumber:lt("pr-number",0)||void 0,headSha:w("head-sha")||void 0}),p=await jr(e),d=ot(p,l);l&&!d&&h("Ignoring base-url: it must be an http(s) URL without credentials. Report links are omitted.");let f=Nr(w("expected-workspaces")),b=new Set(p.map($=>$.label)),v=f.filter($=>!b.has($));v.length>0&&h(`No plan model was found for: ${v.join(", ")}.`);let u={schema:2,generatedAt:new Date().toISOString(),workspaces:p,counts:p.reduce(($,_)=>$e($,_.counts),W()),meta:{repo:c.slug,sha:c.headSha,...c.ref?{ref:c.ref}:{},...c.prNumber?{prNumber:c.prNumber}:{},...c.runId?{runId:c.runId}:{},...c.runUrl?{runUrl:c.runUrl}:{}}};I(`Aggregated ${p.length} workspace(s): ${S(u.counts)}.`);let m={title:r,marker:o,...c.runUrl?{runUrl:c.runUrl}:{},...v.length>0?{missingWorkspaces:v}:{}};await Rr(t,{recursive:!0}),await ft(Y(t,"index.html"),Qe(u,{title:r,theme:n}),"utf8"),await ft(Y(t,"tf-diff-viz.json"),`${JSON.stringify(u,null,2)}
`,"utf8"),I(`Wrote ${Y(t,"index.html")}`),se("job-summary",!0)&&await ut(Ve(u,m));let ke=p.some($=>$.errored),vt=ke||v.length>0,R=Ae(u.counts,ke,a);R.conclusion==="success"&&v.length>0&&a!=="none"&&(R={conclusion:"failure",reason:`No plan was reported for: ${v.join(", ")}. Those jobs most likely failed.`});let X=pt();if(s!=="none")if(!c.prNumber)I("Not running against a pull request; skipping the comment.");else if(!X)h("No `github-token` provided; skipping the pull request comment.");else{let{body:$,level:_}=ne(u,m);_!=="full"&&I(`The full diff did not fit in a comment, posted at "${_}" detail instead. Publish the HTML report or read the job summary for everything.`);try{let U=await at({octokit:le(X),owner:c.owner,repo:c.repo,issueNumber:c.prNumber,marker:o,body:$,mode:s});U.url&&(I(`Comment ${U.action}: ${U.url}`),x("comment-url",U.url))}catch(U){h(`Could not post the pull request comment: ${q(U)}. The job needs \`pull-requests: write\`.`)}}if(se("check",!0)&&X){let $=vt?`Plan errored \u2014 ${S(u.counts)}`:S(u.counts),_=await st({octokit:le(X),owner:c.owner,repo:c.repo,headSha:c.headSha,name:w("check-name","terraform plan"),conclusion:R.conclusion,title:$,summary:ne(u,{...m,includeMarker:!1,maxLength:Be-512}).body,detailsUrl:d?`${d}/index.html`:c.runUrl||""});_.url&&x("check-url",_.url)}x("workspaces",p.length),x("create",u.counts.create),x("update",u.counts.update),x("delete",u.counts.delete),x("replace",u.counts.replace),x("total",C(u.counts)),x("destructive",T(u.counts)),x("has-changes",C(u.counts)>0),x("missing",v.join(",")),x("summary",S(u.counts)),x("out-dir",t),x("report-file",Y(t,"index.html")),R.conclusion==="failure"&&se("fail-step",!0)?ce(R.reason):R.conclusion==="failure"&&h(R.reason)}Pr().catch(e=>{ce(q(e))});
