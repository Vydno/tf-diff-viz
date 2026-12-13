import{randomUUID as St}from"node:crypto";import{appendFileSync as Se}from"node:fs";import{EOL as L}from"node:os";function At(e){return e.replace(/%/g,"%25").replace(/\r/g,"%0D").replace(/\n/g,"%0A")}function Tt(e){return e.replace(/^[ \t]*::/gm,t=>` ${t}`)}function ie(e,t){process.stdout.write(`::${e}::${At(t)}${L}`)}function q(e,t={}){let r=(process.env[`INPUT_${e.replace(/ /g,"_").toUpperCase()}`]??"").trim();if(t.required&&r==="")throw new Error(`Input required and not supplied: ${e}`);return r}function I(e){process.stdout.write(Tt(e)+L)}function E(e){ie("debug",e)}function b(e){ie("warning",e)}function Rt(e){ie("error",e)}function ce(e){process.exitCode=1,Rt(e)}function _t(e,t,r){let n=`tfdv_${St()}`;if(t.includes(n)||r.includes(n))throw new Error("Refusing to write a value that contains the output delimiter.");if(/[\r\n]/.test(t))throw new Error(`Invalid output name: ${JSON.stringify(t)}`);Se(e,`${t}<<${n}${L}${r}${L}${n}${L}`,"utf8")}function h(e,t){let r=process.env.GITHUB_OUTPUT;if(!r){E(`GITHUB_OUTPUT is not set; dropping output "${e}".`);return}let n=typeof t=="string"?t:t==null?"":JSON.stringify(t);_t(r,e,n)}function Ae(e){let t=process.env.GITHUB_STEP_SUMMARY;if(!t)throw new Error("GITHUB_STEP_SUMMARY is not set.");Se(t,e.endsWith(`
`)?e:`${e}${L}`,"utf8")}var It="https://api.github.com",Et="2022-11-28";var F=class extends Error{constructor(r,n){super(r);this.status=n;this.name="GitHubApiError"}status};function Ot(e){let t;try{t=new URL(e)}catch{throw new Error(`GITHUB_API_URL is not a valid URL: ${e}`)}let r=t.hostname==="localhost"||t.hostname==="127.0.0.1";if(t.protocol!=="https:"&&!(t.protocol==="http:"&&r))throw new Error(`Refusing to send a token to a non-HTTPS API URL: ${t.origin}`);if(t.username||t.password)throw new Error("GITHUB_API_URL must not contain credentials.");return`${t.origin}${t.pathname.replace(/\/+$/,"")}`}var de=class{#e;#t;constructor(t,r=process.env.GITHUB_API_URL||It){if(/[\r\n]/.test(t))throw new Error("The GitHub token contains a line break.");this.#e=t,this.#t=Ot(r)}async request(t,r,n={}){let o=r.map(l=>encodeURIComponent(String(l))).join("/"),a=new URL(`${this.#t}/${o}`);for(let[l,g]of Object.entries(n.query??{}))g!==void 0&&a.searchParams.set(l,String(g));let s={accept:"application/vnd.github+json",authorization:`Bearer ${this.#e}`,"user-agent":"tf-diff-viz","x-github-api-version":Et},i={method:t,headers:s,redirect:"error",signal:AbortSignal.timeout(3e4)};n.body!==void 0&&(s["content-type"]="application/json",i.body=JSON.stringify(n.body));let c;try{c=await fetch(a,i)}catch(l){let g=l instanceof Error?l.message:String(l);throw new F(`${t} /${o} failed: ${g}`,0)}let u=await c.text();if(!c.ok){let l=c.statusText;try{let g=JSON.parse(u);typeof g.message=="string"&&(l=g.message)}catch{}throw new F(`${t} /${o} returned ${c.status}: ${l}`,c.status)}if(u!=="")try{return JSON.parse(u)}catch{throw new F(`${t} /${o} returned a body that is not JSON.`,c.status)}}async*paginate(t,r={},n=100){for(let o=1;o<=100;o++){let a=await this.request("GET",t,{query:{...r,per_page:n,page:o}});if(!Array.isArray(a)||(yield a,a.length<n))return}}};function le(e){return new de(e)}import{mkdir as zr,readdir as Hr,readFile as Dr,stat as qr,writeFile as kt}from"node:fs/promises";import{join as Y,resolve as xt}from"node:path";var G=["create","update","replace","delete","forget","read"];function W(){return{create:0,update:0,replace:0,delete:0,forget:0,read:0,"no-op":0}}function Te(e,t){let r=W();for(let n of Object.keys(r))r[n]=e[n]+t[n];return r}function C(e){return e.create+e.update+e.replace+e.delete+e.forget}function T(e){return e.delete+e.replace}var Re=["none","error","destroy","changes"];function _e(e){let t=(e??"").trim().toLowerCase();if(t==="")return"error";if(Re.includes(t))return t;throw new Error(`Invalid fail-on value "${e}". Expected one of: ${Re.join(", ")}.`)}function Ie(e,t,r){if(r==="none")return{conclusion:"success",reason:"fail-on is set to none, so this check never fails."};if(t)return{conclusion:"failure",reason:"Terraform reported an error while planning."};let n=T(e),o=C(e);return r==="destroy"&&n>0?{conclusion:"failure",reason:`${n} resource(s) would be destroyed or replaced and fail-on is set to destroy.`}:r==="changes"&&o>0?{conclusion:"failure",reason:`${o} resource(s) would change and fail-on is set to changes.`}:{conclusion:"success",reason:"No condition matched the configured fail-on policy."}}import{createHash as Qt}from"node:crypto";var V=["terraform","github","aws"],Q="terraform",Ne={terraform:"Terraform",github:"GitHub",aws:"AWS"};function Ue(e){let t=(e??"").trim().toLowerCase();if(t==="")return Q;if(V.includes(t))return t;throw new Error(`Invalid theme "${e}". Expected one of: ${V.join(", ")}.`)}var Le='ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',Pe='-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif',je={"font-ui":Pe,"font-mono":Le,bg:"#ffffff","bg-sunken":"#fafafa",surface:"#ffffff","surface-alt":"#f1f2f3",border:"#dedfe3","border-strong":"#b1b2b7",text:"#0c0c0e","text-muted":"#3b3d45","text-faint":"#656a76",accent:"#1060ff","accent-contrast":"#ffffff",focus:"#1060ff",link:"#1060ff",create:"#00781e",update:"#9e4b00",delete:"#c00005",replace:"#911ced",read:"#0c56e9",forget:"#656a76","create-bg":"#f2fbf6","update-bg":"#fff9e8","delete-bg":"#fff5f5","replace-bg":"#f9f2ff","read-bg":"#f2f8ff","forget-bg":"#f1f2f3","topbar-bg":"#0c0c0e","topbar-text":"#efeff1","topbar-muted":"#b2b6bd","topbar-border":"#3b3d45","topbar-link":"#8ac5ff",mark:"#a067da",shadow:"0 1px 1px rgba(101, 106, 118, 0.05), 0 2px 2px rgba(101, 106, 118, 0.05)",radius:"6px","radius-sm":"5px","radius-btn":"5px"},Nt={...je,bg:"#15181e","bg-sunken":"#0d0e12",surface:"#15181e","surface-alt":"#1e2128",border:"#373a42","border-strong":"#656a76",text:"#efeff1","text-muted":"#c2c5cb","text-faint":"#8c909c",accent:"#2b89ff",focus:"#2b89ff",link:"#6aa9ff",create:"#4cc45a",update:"#f0a030",delete:"#ff6b70",replace:"#c18bff",read:"#6aa9ff",forget:"#8c909c","create-bg":"rgba(76, 196, 90, 0.12)","update-bg":"rgba(240, 160, 48, 0.12)","delete-bg":"rgba(255, 107, 112, 0.12)","replace-bg":"rgba(193, 139, 255, 0.12)","read-bg":"rgba(106, 169, 255, 0.12)","forget-bg":"rgba(140, 144, 156, 0.16)","topbar-bg":"#000000","topbar-border":"#373a42","topbar-link":"#6aa9ff",shadow:"0 1px 2px rgba(0, 0, 0, 0.5)"},Me={"font-ui":Pe,"font-mono":Le,bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f6f8fa",border:"#d1d9e0","border-strong":"#818b98",text:"#1f2328","text-muted":"#59636e","text-faint":"#6e7781",accent:"#0969da","accent-contrast":"#ffffff",focus:"#0969da",link:"#0969da",create:"#1a7f37",update:"#9a6700",delete:"#d1242f",replace:"#8250df",read:"#0969da",forget:"#59636e","create-bg":"#dafbe1","update-bg":"#fff8c5","delete-bg":"#ffebe9","replace-bg":"#fbefff","read-bg":"#ddf4ff","forget-bg":"#f6f8fa","topbar-bg":"#f6f8fa","topbar-text":"#1f2328","topbar-muted":"#59636e","topbar-border":"#d1d9e0","topbar-link":"#0969da",mark:"#1f2328",shadow:"0 1px 0 rgba(31, 35, 40, 0.04)",radius:"6px","radius-sm":"6px","radius-btn":"6px"},Ut={...Me,bg:"#0d1117","bg-sunken":"#0d1117",surface:"#0d1117","surface-alt":"#151b23",border:"#3d444d","border-strong":"#656c76",text:"#f0f6fc","text-muted":"#9198a1","text-faint":"#7d8590",accent:"#4493f8",focus:"#1f6feb",link:"#4493f8",create:"#3fb950",update:"#d29922",delete:"#f85149",replace:"#ab7df8",read:"#4493f8",forget:"#9198a1","create-bg":"rgba(46, 160, 67, 0.15)","update-bg":"rgba(187, 128, 9, 0.15)","delete-bg":"rgba(248, 81, 73, 0.15)","replace-bg":"rgba(171, 125, 248, 0.15)","read-bg":"rgba(56, 139, 253, 0.15)","forget-bg":"rgba(101, 108, 118, 0.2)","topbar-bg":"#010409","topbar-text":"#f0f6fc","topbar-muted":"#9198a1","topbar-border":"#3d444d","topbar-link":"#4493f8",mark:"#f0f6fc",shadow:"0 0 0 transparent"},ze={"font-ui":'"Amazon Ember", "Open Sans", "Helvetica Neue", Roboto, Arial, sans-serif',"font-mono":'Monaco, Menlo, Consolas, "Courier Prime", Courier, "Courier New", monospace',bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f9f9fa",border:"#c6c6cd","border-strong":"#8c8c94",text:"#0f141a","text-muted":"#424650","text-faint":"#656871",accent:"#006ce0","accent-contrast":"#ffffff",focus:"#006ce0",link:"#006ce0",create:"#00802f",update:"#855900",delete:"#db0000",replace:"#7300e5",read:"#006ce0",forget:"#656871","create-bg":"#effff1","update-bg":"#fffef0","delete-bg":"#fff5f5","replace-bg":"#f7f0ff","read-bg":"#f0fbff","forget-bg":"#f3f3f7","topbar-bg":"#161d26","topbar-text":"#dedee3","topbar-muted":"#a4a4ad","topbar-border":"#424650","topbar-link":"#75cfff",mark:"#ff9900",shadow:"0 0 0 transparent",radius:"16px","radius-sm":"8px","radius-btn":"20px"},Lt={...ze,bg:"#161d26","bg-sunken":"#161d26",surface:"#161d26","surface-alt":"#1b232d",border:"#424650","border-strong":"#656871",text:"#dedee3","text-muted":"#c6c6cd","text-faint":"#8c8c94",accent:"#42b4ff","accent-contrast":"#0f141a",focus:"#42b4ff",link:"#42b4ff",create:"#2bb534",update:"#fbd332",delete:"#ff7a7a",replace:"#bf80ff",read:"#42b4ff",forget:"#a4a4ad","create-bg":"rgba(43, 181, 52, 0.12)","update-bg":"rgba(251, 211, 50, 0.1)","delete-bg":"rgba(255, 122, 122, 0.12)","replace-bg":"rgba(191, 128, 255, 0.12)","read-bg":"rgba(66, 180, 255, 0.12)","forget-bg":"rgba(164, 164, 173, 0.12)","topbar-bg":"#0f141a"},Ee={terraform:{light:je,dark:Nt},github:{light:Me,dark:Ut},aws:{light:ze,dark:Lt}},Pt=String.raw`
[data-skin="terraform"] .tab .n { opacity: 1; background: var(--forget-bg); border-radius: 5px; padding: 1px 6px; }
[data-skin="terraform"] .tag { font-family: var(--font-ui); font-size: 12px; font-weight: 500; letter-spacing: 0; text-transform: capitalize; border-radius: 5px; }
[data-skin="terraform"] .pill, [data-skin="terraform"] .stat { border-radius: 5px; }
[data-skin="terraform"] .icon-btn { font-weight: 500; }
[data-skin="terraform"] .banner { border-left-width: 1px; border-radius: 6px; border-color: rgba(187, 90, 0, 0.35); }
[data-skin="terraform"] .banner.danger { border-color: rgba(229, 34, 40, 0.35); }
[data-skin="terraform"] .module > h3 { border-bottom-style: solid; }
`,jt=String.raw`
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
`,Mt=String.raw`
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
`;function He(){return[Pt,jt,Mt].map(e=>e.trim()).join(`

`)}function Oe(e,t){let r=Object.entries(t).map(([n,o])=>`  --${n}: ${o};`).join(`
`);return`${e} {
${r}
}`}function De(){let e=[];for(let t of V){let r=t===Q?`:root, [data-skin="${t}"]`:`[data-skin="${t}"]`;e.push(Oe(r,Ee[t].light)),e.push(Oe(`[data-skin="${t}"][data-theme="dark"]`,Ee[t].dark))}return e.join(`

`)}function qe(e){return e.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80)||"workspace"}function Be(e,t){if(!t.has(e))return t.add(e),e;for(let r=2;;r++){let n=`${e}-${r}`;if(!t.has(n))return t.add(n),n}}function v(e){if(typeof e!="string"||e.length>2048)return;let t;try{t=new URL(e.trim())}catch{return}if(!(t.protocol!=="https:"&&t.protocol!=="http:")&&!(t.username||t.password))return t.href.replace(/[()<>[\]\s"'`]/g,r=>encodeURIComponent(r).replace(/[()']/g,n=>`%${n.charCodeAt(0).toString(16).toUpperCase()}`))}function Fe(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function Ge(e){return e.replace(/\|/g,"\\|").replace(/\r?\n/g," ")}function Z(e,t){return e.length<=t?e:`${e.slice(0,Math.max(0,t-1))}\u2026`}var ue="(known after apply)",K="(sensitive value)",P={create:"+",update:"~",delete:"-",replace:"\xB1",read:"<=",forget:"\u2298","no-op":" "},ee={create:"to add",update:"to change",delete:"to destroy",replace:"to replace",read:"to read",forget:"to forget","no-op":"unchanged"},pe={create:"create",update:"update",delete:"destroy",replace:"replace",read:"read",forget:"forget","no-op":"no change"},zt={replace_because_tainted:"resource is tainted, so it must be replaced",replace_because_cannot_update:"an immutable attribute changed, so it must be replaced",replace_by_request:"replacement was requested with -replace",replace_by_triggers:"a replace_triggered_by reference changed",delete_because_no_resource_config:"the resource block was removed from the configuration",delete_because_no_module:"the containing module call was removed",delete_because_wrong_repetition:"count/for_each repetition changed",delete_because_count_index:"the count index is out of range",delete_because_each_key:"the for_each key no longer exists",delete_because_no_move_target:"the move target does not exist",read_because_config_unknown:"the configuration contains unknown values",read_because_dependency_pending:"a dependency has pending changes",read_because_check_nested:"read as part of a check block"};function te(e){if(e)return zt[e]??e.replace(/_/g," ")}var Ht=2e4;function Dt(e){if(e.length>Ht)return;let t=e.trim();if(t.startsWith("{")||t.startsWith("["))try{let r=JSON.parse(t);if(typeof r=="object"&&r!==null)return JSON.stringify(r,null,2)}catch{}if(e.includes(`
`))return e}function j(e,t={}){let r=t.maxLength??400;if(e===void 0||e===null)return"null";let n;return typeof e=="string"?n=(t.expand?Dt(e):void 0)??JSON.stringify(e):n=t.pretty?JSON.stringify(e,null,2):JSON.stringify(e),Z(n,r)}function qt(e,t){return e.beforeSensitive?K:j(e.before,t)}function Bt(e,t){return e.unknown?ue:e.afterSensitive?K:j(e.after,t)}function fe(e,t){let r=qt(e,t),n=Bt(e,t);return e.kind==="add"?n:e.kind==="remove"?r:`${r} -> ${n}`}function re(e){return e.kind==="add"?"+":e.kind==="remove"?"-":"~"}var Ft=65536,Gt=1024*1024,Ve=65535,be="tf-diff-viz";function he(e){return`<!-- ${e} -->`}function Ke(e){return Ge(e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"))}function S(e){let t=G.filter(r=>r!=="read"&&e[r]>0).map(r=>`${e[r]} ${ee[r]}`);return t.length>0?t.join(", "):"no changes"}function Je(e){return e.errored?"\u274C":T(e.counts)>0?"\u26A0\uFE0F":C(e.counts)>0?"\u{1F4DD}":"\u2705"}function Ye(e){let t=re(e);return t==="~"?"!":t}function Wt(e){let t=[`${P[e.action]} ${e.action}`,e.address];return e.action==="replace"&&t.push(e.createBeforeDestroy?"(create before destroy)":"(destroy then create)"),e.importId&&t.push(`(import ${e.importId})`),e.previousAddress&&t.push(`(moved from ${e.previousAddress})`),`@@ ${t.join("  ")} @@`}function We(e,t){let r=[Wt(e)],n=te(e.actionReason);if(n&&r.push(`# ${n}`),t){for(let o of e.attrs){let a=fe(o,{maxLength:160}),s=o.forcesReplacement?"  # forces replacement":"";r.push(`${Ye(o)} ${o.path} = ${a}${s}`)}e.unchangedCount>0&&r.push(`# (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)`),e.attrsTruncated&&r.push("# attribute list truncated")}return r.join(`
`)}function ge(e){if(e.trim()==="")return"";let t=(e.match(/`+/g)??[]).reduce((n,o)=>Math.max(n,o.length),0),r="`".repeat(Math.max(3,t+1));return[`${r}diff`,e,r].join(`
`)}function Vt(e,t,r){if(t==="summary")return"";let n=[],o=e.dataReadsInMarkdown?[...e.resources,...e.dataReads??[]]:e.resources;if(o.length===0)n.push("_No resource changes._");else{let s=o.map(i=>We(i,t==="full"));n.push(ge(s.join(`

`)))}e.resourcesTruncated&&n.push(`_Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources._`);let a=(e.dataReads??[]).length;if(e.dataReadsInMarkdown&&e.counts.read>a&&n.push(`_Showing ${a} of ${e.counts.read} data source reads._`),t==="full"&&e.outputs.length>0){let s=e.outputs.map(i=>{let c={path:i.name,segments:[i.name],kind:i.action==="create"?"add":i.action==="delete"?"remove":"update",before:i.before,after:i.after,beforeSensitive:i.sensitive,afterSensitive:i.sensitive,unknown:i.unknown,forcesReplacement:!1};return`${Ye(c)} ${i.name} = ${fe(c,{maxLength:160})}`});n.push(`**Outputs**

${ge(s.join(`
`))}`)}if(t==="full"&&(r.includeDrift??!0)&&e.drift.length>0){let s=e.drift.map(i=>We(i,!0));n.push(`**Drift detected outside terraform**

${ge(s.join(`

`))}`)}return n.filter(Boolean).join(`

`)}function Kt(e){let t=e.workspaces.some(a=>a.reportUrl),r=t?"| | Workspace | Add | Change | Replace | Destroy | Report |":"| | Workspace | Add | Change | Replace | Destroy |",n=t?"|:--:|---|--:|--:|--:|--:|---|":"|:--:|---|--:|--:|--:|--:|",o=e.workspaces.map(a=>{let s=[Je(a),Ke(a.label),String(a.counts.create),String(a.counts.update),String(a.counts.replace),String(a.counts.delete)];return t&&s.push(v(a.reportUrl)?`[open](${v(a.reportUrl)})`:"\u2013"),`| ${s.join(" | ")} |`});return[r,n,...o].join(`
`)}function Jt(e,t,r){let n=r.marker??be,o=r.title??"Terraform plan",a=e.workspaces.length>1,s=[];(r.includeMarker??!0)&&s.push(he(n)),s.push(`### \u25C8 ${o}`,"");let i=r.missingWorkspaces??[];if(e.workspaces.length===0&&i.length===0)return s.push("_No terraform plans were found for this run._"),s.join(`
`);a&&s.push(Kt(e),""),s.push(`**${S(e.counts)}.**`,"");let c=T(e.counts);if(c>0&&s.push("> [!WARNING]",`> ${c} resource${c===1?"":"s"} will be destroyed or replaced.`,""),e.workspaces.some(l=>l.errored)&&s.push("> [!CAUTION]","> At least one plan errored, so the diff below may be incomplete.",""),i.length>0&&s.push("> [!CAUTION]",`> No plan was reported for ${i.map(l=>`\`${l}\``).join(", ")}. Those jobs most likely failed, so this summary is incomplete.`,""),t!=="summary")for(let l of e.workspaces){let g=Vt(l,t,r);if(a){let m=T(l.counts)>0?" open":"",x=`${Je(l)} <b>${Ke(l.label)}</b> \u2014 ${S(l.counts)}`;s.push(`<details${m}><summary>${x}</summary>

${g}

</details>`,"")}else v(l.reportUrl)&&s.push(`[Open the full report](${v(l.reportUrl)})`,""),s.push(g,"")}else s.push("_The diff is too large for a comment. Open the full report or the job summary._","");let u=[];return v(r.runUrl)&&u.push(`[workflow run](${v(r.runUrl)})`),e.meta.sha&&u.push(`\`${e.meta.sha.slice(0,7)}\``),u.push(`updated ${e.generatedAt.replace("T"," ").slice(0,19)} UTC`),s.push("---",`<sub>${u.join(" \xB7 ")} \xB7 generated by tf-diff-viz</sub>`),s.join(`
`)}function ne(e,t={}){let r=t.maxLength??Ft-2e3,n=["full","resources","summary"],o="";for(let a of n)if(o=Jt(e,a,t),o.length<=r)return{body:o,level:a};return{body:Z(o,r),level:"summary"}}function Xe(e,t={}){return ne(e,{...t,maxLength:t.maxLength??Gt-4096}).body}var me=String.raw`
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
`;var Yt=De(),Xt=He(),ve=String.raw`
*, *::before, *::after { box-sizing: border-box; }

:root {
  color-scheme: light dark;

  /* Kept in sync with the real element by the client script: the top bar grows
     when its contents wrap, and every sticky offset below depends on it. */
  --topbar-h: 54px;
  --main-pad: 28px;
}

${Yt}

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

${Xt}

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
`;var Zt=110,er=10,tr=encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#7b42bc" d="M8 1l6 7-6 7-6-7z"/></svg>'),d=Fe;function M(e,t,r){return`<span class="val ${r?"val-special":t}">${d(e)}</span>`}function Ze(e){let t=e.kind==="add"?"dl-add":e.kind==="remove"?"dl-remove":"dl-update",r=e.beforeSensitive,n=e.unknown||e.afterSensitive,o=m=>({before:e.beforeSensitive?K:j(e.before,{pretty:!0,expand:m}),after:e.unknown?ue:e.afterSensitive?K:j(e.after,{pretty:!0,expand:m})}),a=o(!1),s=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",i=`<span class="dl-g">${d(re(e))}</span>`,c=`<span class="dl-p">${d(e.path)}</span>`;if(a.before.length+a.after.length<=Zt&&!a.before.includes(`
`)&&!a.after.includes(`
`)){let m;return e.kind==="add"?m=M(a.after,"val-after",n):e.kind==="remove"?m=M(a.before,"val-before",r):m=M(a.before,"val-before",r)+'<span class="arrow">\u2192</span>'+M(a.after,"val-after",n),`<div class="dl ${t}">${i}<div class="dl-body">${c}<span class="dl-eq">=</span>${m}${s}</div></div>`}let l=o(!0),g=[];return e.kind!=="add"&&g.push(M(`- ${l.before}`,"val-before",r)),e.kind!=="remove"&&g.push(M(`+ ${l.after}`,"val-after",n)),`<div class="dl ${t}">${i}<div class="dl-body">${c}${s}</div><pre>${g.join(`
`)}</pre></div>`}function rr(e){let t=[e.address,e.type,e.name,e.module,e.provider,e.action];for(let r of e.attrs.slice(0,80)){t.push(r.path);for(let n of[r.before,r.after])typeof n=="string"&&n.length<=60?t.push(n):(typeof n=="number"||typeof n=="boolean")&&t.push(String(n))}return t.join(" ").toLowerCase().slice(0,4e3)}function we(e,t,r){let n=`${e}--${t.replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"")}`;if(!r.has(n))return r.add(n),n;for(let o=2;;o++){let a=`${n}-${o}`;if(!r.has(a))return r.add(a),a}}function et(e,t,r){let n=[];e.action==="replace"&&n.push(`<span class="flag flag-replace">${e.createBeforeDestroy?"create before destroy":"destroy then create"}</span>`),e.importId&&n.push(`<span class="flag flag-import">import ${d(e.importId)}</span>`),e.previousAddress&&n.push(`<span class="flag flag-move">moved from ${d(e.previousAddress)}</span>`),e.deposed&&n.push('<span class="flag flag-replace">deposed</span>');let o=te(e.actionReason),a=o?`<p class="reason">${d(o)}</p>`:"",s=e.attrs.map(Ze).join(""),i=[];return e.unchangedCount>0&&i.push(`<div class="hidden-note"># (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)</div>`),e.attrsTruncated&&i.push('<div class="hidden-note"># attribute list truncated \u2014 see the full plan output</div>'),e.attrs.length===0&&e.unchangedCount===0&&i.push('<div class="hidden-note"># no attribute level diff available</div>'),[`<details class="res res-${e.action}" id="${d(t)}" data-action="${d(e.action)}" data-search="${d(rr(e))}"${r?" open":""}>`,"<summary>",'<span class="chev">\u25B6</span>',`<span class="tag tag-${e.action}">${d(P[e.action])} ${d(pe[e.action])}</span>`,`<span class="addr">${d(e.address)}</span>`,n.join(""),`<span class="kind">${d(e.provider)}${e.provider&&e.type?" \xB7 ":""}${d(e.type)}</span>`,"</summary>",`<div class="res-body">${a}${s}${i.join("")}`,`<button type="button" class="icon-btn anchor-btn js-anchor" data-anchor="${d(t)}">link</button>`,"</div>","</details>"].join("")}function nr(e){let t;return e.redacted?t='<span class="val val-special">(withheld \u2014 the key name looks like a credential)</span>':e.references&&e.references.length>0?t=`<span class="val val-special">from ${d(e.references.join(", "))}</span>`:e.computed?t='<span class="val val-special">(set by an expression or a nested block)</span>':t=`<span class="val val-only">${d(j(e.value,{maxLength:200}))}</span>`,`<div class="ps"><span class="ps-k">${d(e.name)}</span><span class="dl-eq">=</span>${t}</div>`}function or(e){let t=[];e.alias&&t.push(`<span class="prov-badge alias">alias ${d(e.alias)}</span>`),e.module&&t.push(`<span class="prov-badge">${d(e.module)}</span>`),e.versionConstraint&&t.push(`<span class="prov-badge">${d(e.versionConstraint)}</span>`),e.inferred&&t.push('<span class="prov-badge">inferred</span>');let r=e.resourceCount===0?"no resources":`${e.resourceCount} resource${e.resourceCount===1?"":"s"}`+(e.changeCount>0?` \xB7 ${e.changeCount} changing`:" \xB7 unchanged"),n=e.settings.length>0?`<div class="prov-settings">${e.settings.map(nr).join("")}</div>`:'<div class="prov-none">No configuration in the provider block.</div>';return['<div class="prov">',`<div class="prov-head"><span class="prov-name">${d(e.label)}</span>`,t.join(""),`<span class="prov-count">${d(r)}</span></div>`,e.fullName?`<div class="prov-source">${d(e.fullName)}</div>`:"",n,"</div>"].join("")}function ar(e){let t=e.providers??[];return t.length===0?'<div class="empty"><div class="big">\u2205</div><div>This plan declares no providers.</div></div>':(t.some(o=>o.inferred)?'<p class="prov-note">This plan carries no configuration block, so the list was reconstructed from the resources: aliases and provider settings are unavailable.</p>':`<p class="prov-note">Read from the plan's provider blocks. A root can configure several providers, aliased or not, across different clouds \u2014 region and cloud are properties of these blocks, never of the directory.</p>`)+t.map(or).join("")}function sr(e){return`<div class="stats">${G.filter(r=>r!=="read"||e.read>0).map(r=>{let n=e[r];return[`<div class="stat stat-${r}${n===0?" is-zero":""}">`,`<span class="glyph">${d(P[r])}</span>`,`<b>${n}</b>`,`<span>${d(ee[r])}</span>`,"</div>"].join("")}).join("")}</div>`}function ir(e,t){let r=new Set(t.map(o=>o.action));return['<div class="toolbar">','<input type="search" class="search" placeholder="Filter by address, type or attribute\u2026" aria-label="Filter resources">',`<div class="pills">${G.filter(o=>e[o]>0&&r.has(o)).map(o=>`<button type="button" class="pill" data-filter="${o}" aria-pressed="false">${d(pe[o])}<span class="n">${e[o]}</span></button>`).join("")}</div>`,'<button type="button" class="icon-btn js-expand" data-state="closed">Expand all</button>',"</div>"].join("")}function cr(e){let t=new Map;for(let r of e){let n=r.module||"",o=t.get(n);o?o.push(r):t.set(n,[r])}return new Map([...t.entries()].sort(([r],[n])=>r.localeCompare(n)))}function tt(e,t,r){return[...cr(e)].map(([n,o])=>{let a=n===""?"root module":n,s=o.map(i=>et(i,t(i),r(i))).join("");return`<div class="module" data-module="${d(n)}"><h3>${d(a)}</h3>${s}</div>`}).join("")}function dr(e){if(e.length===0)return"";let t=e.map(r=>{let n={path:r.name,segments:[r.name],kind:r.action==="create"?"add":r.action==="delete"?"remove":"update",before:r.before,after:r.after,beforeSensitive:r.sensitive,afterSensitive:r.sensitive,unknown:r.unknown,forcesReplacement:!1};return Ze(n)}).join("");return`<section class="block"><h2>Output changes (${e.length})</h2>${t}</section>`}function lr(e,t,r){if(e.length===0)return"";let n=e.map(o=>et(o,we(`${t}-drift`,o.address,r),!1)).join("");return['<section class="block">',`<h2>Drift detected outside terraform (${e.length})</h2>`,`<div class="module">${n}</div>`,"</section>"].join("")}function ur(e){return e.length<=1?e.join(""):`${e.slice(0,-1).join(", ")} and ${e[e.length-1]}`}function pr(e,t){if(C(e.counts)===0&&e.resources.length===0){let a=[["outputs",e.outputs.length],["drift",e.drift.length],["data-reads",rt(e)]].filter(([,i])=>i>0).map(([i,c])=>`${ot[i]} (${c})`),s=a.length===0?"No changes. Infrastructure matches the configuration.":`No resource changes. See ${ur(a)}.`;return`<div class="empty"><div class="big">\u2713</div><div>${d(s)}</div></div>`}let r=a=>a.action==="delete"||a.action==="replace",n=e.resources.filter(r).length,o=n>0&&n<=er;return ir(e.counts,e.resources)+tt(e.resources,a=>we(e.slug,a.address,t),a=>o&&r(a))+'<div class="no-results">No resources match the current filter.</div>'}function rt(e){let t=(e.dataReads??[]).length;return t===0?0:Math.max(t,e.counts.read)}function fr(e,t){let r=e.dataReads??[],n=e.counts.read>r.length?`<div class="banner">Showing ${r.length} of ${e.counts.read} data source reads. Raise <code>max-resources</code> to see the rest.</div>`:"";return['<section class="block">',`<h2>Data source reads (${r.length})</h2>`,'<p class="panel-note">Data sources terraform will read when this plan is applied. Reading a data source changes no infrastructure.</p>',n,tt(r,o=>we(e.slug,o.address,t),()=>!1),"</section>"].join("")}var nt=["changes","outputs","drift","modules","data-reads","providers"],ot={changes:"Changes",outputs:"Outputs",drift:"Drift",modules:"Modules","data-reads":"Data reads",providers:"Providers"},ke=(e,t)=>`${e}--tab-${t}`,xe=(e,t)=>`${e}--panel-${t}`,gr=["ws-picker","skin-select","theme-toggle"];function br(e){let t=new Set(gr);for(let r of e)for(let n of nt)t.add(ke(r.slug,n)),t.add(xe(r.slug,n));return t}function hr(e,t){let r=[];e.directory&&r.push(`<span>dir <code>${d(e.directory)}</code></span>`),e.workspace&&r.push(`<span>workspace <code>${d(e.workspace)}</code></span>`),r.push(`<span>terraform <code>${d(e.terraformVersion)}</code></span>`),r.push(`<span>generated <code>${d(e.generatedAt)}</code></span>`);let n=[];e.errored&&n.push('<div class="banner danger"><strong>This plan errored.</strong> Terraform could not complete planning, so the changes below may be incomplete.</div>'),e.counts.delete+e.counts.replace>0&&n.push(`<div class="banner danger"><strong>${e.counts.delete+e.counts.replace} resource(s) will be destroyed or replaced.</strong> Review the highlighted entries before approving.</div>`),e.resourcesTruncated&&n.push(`<div class="banner">Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources. Raise <code>max-resources</code> to see the rest.</div>`);let o={changes:{count:C(e.counts),render:()=>pr(e,t)},outputs:{count:e.outputs.length,render:()=>dr(e.outputs)},drift:{count:e.drift.length,render:()=>lr(e.drift,e.slug,t)},modules:{count:0,render:()=>""},"data-reads":{count:rt(e),render:()=>fr(e,t)},providers:{count:(e.providers??[]).length,render:()=>ar(e)}},a=nt.filter(c=>c==="changes"||o[c].count>0),s=a.map(c=>{let u=c==="changes";return`<button type="button" class="tab" role="tab" id="${d(ke(e.slug,c))}" data-tab="${c}" aria-controls="${d(xe(e.slug,c))}" aria-selected="${u}" tabindex="${u?0:-1}">${d(ot[c])}<span class="tab-sep"> </span><span class="n">${o[c].count}</span></button>`}).join(""),i=a.map(c=>`<div class="tabpanel" role="tabpanel" id="${d(xe(e.slug,c))}" aria-labelledby="${d(ke(e.slug,c))}" data-panel="${c}" tabindex="0"${c==="changes"?"":" hidden"}>${o[c].render()}</div>`).join("");return[`<section class="ws" data-ws="${d(e.slug)}" data-filter="all" hidden>`,`<div class="ws-head"><h1>${d(e.label)}</h1><div class="sub">${r.join("")}</div></div>`,sr(e.counts),n.join(""),`<div class="tabs" role="tablist" aria-label="Plan sections">${s}</div>`,i,"</section>"].join("")}function mr(e){return['<div class="ws-picker-wrap">','<label for="ws-picker">Workspace</label>',`<select class="ws-picker" id="ws-picker">${e.map(r=>`<option value="${d(r.slug)}">${d(r.label)} \u2014 ${d(S(r.counts))}</option>`).join("")}</select>`,"</div>"].join("")}function vr(e){let t=e.map(r=>{let n=["create","update","replace","delete"].map(o=>{let a=r.counts[o];return`<span class="${a===0?"zero":`c-${o}`}">${d(P[o])}${a}</span>`}).join("");return[`<button type="button" class="ws-link" data-ws="${d(r.slug)}">`,`<span class="name">${d(r.label)}</span>`,r.directory?`<span class="dir">${d(r.directory)}</span>`:"",`<span class="mini">${n}</span>`,"</button>"].join("")}).join("");return`<aside class="sidebar"><h2>Workspaces (${e.length})</h2><nav>${t}</nav></aside>`}function kr(e){let t=e.meta,r=[];if(t.repo&&r.push(`<span>${d(t.repo)}</span>`),t.prNumber){let o=t.repo?v(`https://github.com/${t.repo}/pull/${t.prNumber}`):void 0,a=`#${t.prNumber}`;r.push(o?`<a href="${d(o)}" rel="noopener noreferrer">${d(a)}</a>`:`<span>${d(a)}</span>`)}t.sha&&r.push(`<code>${d(t.sha.slice(0,7))}</code>`);let n=v(t.runUrl);return n&&r.push(`<a href="${d(n)}" rel="noopener noreferrer">workflow run</a>`),`<div class="meta">${r.join("")}</div>`}function Qe(e){return`'sha256-${Qt("sha256").update(e,"utf8").digest("base64")}'`}var xr=["default-src 'none'",`script-src ${Qe(me)}`,`style-src ${Qe(ve)}`,"img-src data:","base-uri 'none'","form-action 'none'"].join("; ");function at(e,t={}){let r=t.title??"Terraform plan",n=e.workspaces.length>1,o=t.theme??Q,a=br(e.workspaces),s=V.map(i=>`<option value="${d(i)}"${i===o?" selected":""}>${d(Ne[i])}</option>`).join("");return["<!doctype html>",`<html lang="en" data-theme="light" data-skin="${d(o)}">`,"<head>",'<meta charset="utf-8">',`<meta http-equiv="Content-Security-Policy" content="${d(xr)}">`,'<meta name="referrer" content="no-referrer">','<meta name="viewport" content="width=device-width, initial-scale=1">','<meta name="robots" content="noindex, nofollow">',`<title>${d(r)}</title>`,`<link rel="icon" href="data:image/svg+xml,${tr}">`,`<style>${ve}</style>`,"</head>","<body>",'<header class="topbar">',`<div class="brand"><span class="mark">\u25C8</span><span>${d(r)}</span></div>`,kr(e),'<div class="spacer"></div>','<div class="controls">',`<select class="icon-btn" id="skin-select" aria-label="Colour theme">${s}</select>`,'<button type="button" class="icon-btn" id="theme-toggle">\u263E Dark</button>',"</div>","</header>",'<div class="app">',n?vr(e.workspaces):"<div></div>",`<main>${n?mr(e.workspaces):""}${e.workspaces.map(i=>hr(i,a)).join("")}</main>`,"</div>",`<footer>Generated by <strong>tf-diff-viz</strong>${t.version?` ${d(t.version)}`:""} \xB7 ${d(e.generatedAt)} \xB7 sensitive values are redacted before this file is written.</footer>`,`<script>${me}</script>`,"</body>","</html>"].join(`
`)}var st=4096,wr=2e4,yr=5e3,oe=2e3,$r=64,Cr=["no-op","create","read","update","delete","replace","forget"],Sr=["add","remove","update"],z=class extends Error{constructor(t){super(t),this.name="ModelError"}};function A(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}function f(e,t=""){return typeof e=="string"?e.slice(0,st):t}function k(e){return typeof e=="string"&&e!==""?e.slice(0,st):void 0}function H(e){return typeof e=="number"&&Number.isSafeInteger(e)&&e>=0?e:0}function O(e,t){return Array.isArray(e)?e.slice(0,t):[]}function it(e){return O(e,oe).filter(t=>typeof t=="string").map(t=>f(t))}function N(e,t=0){if(e!==void 0){if(e===null||typeof e=="string"||typeof e=="boolean")return e;if(typeof e=="number")return Number.isFinite(e)?e:null;if(t>=$r)return null;if(Array.isArray(e))return e.map(r=>N(r,t+1)??null);if(typeof e=="object"){let r=Object.create(null);for(let[n,o]of Object.entries(e))r[n]=N(o,t+1)??null;return{...r}}return null}}function ct(e){return Cr.includes(e)?e:"no-op"}function Ar(e){let t=W();if(!A(e))return t;for(let r of Object.keys(t))t[r]=H(e[r]);return t}function Tr(e){if(A(e))return{path:f(e.path),segments:O(e.segments,256).filter(t=>typeof t=="string"||typeof t=="number"&&Number.isFinite(t)),kind:Sr.includes(e.kind)?e.kind:"update",before:N(e.before),after:N(e.after),beforeSensitive:e.beforeSensitive===!0,afterSensitive:e.afterSensitive===!0,unknown:e.unknown===!0,forcesReplacement:e.forcesReplacement===!0}}function Rr(e){if(!A(e)||typeof e.address!="string")return;let t=e.index,r=k(e.actionReason),n=k(e.importId),o=k(e.previousAddress),a=k(e.deposed);return{address:f(e.address),module:f(e.module),type:f(e.type),name:f(e.name),...typeof t=="string"||typeof t=="number"&&Number.isFinite(t)?{index:typeof t=="string"?f(t):t}:{},mode:e.mode==="data"?"data":"managed",provider:f(e.provider),action:ct(e.action),...r?{actionReason:r}:{},createBeforeDestroy:e.createBeforeDestroy===!0,...n?{importId:n}:{},...o?{previousAddress:o}:{},...a?{deposed:a}:{},attrs:O(e.attrs,yr).map(Tr).filter(s=>s!==void 0),unchangedCount:H(e.unchangedCount),forcesReplacementPaths:it(e.forcesReplacementPaths),attrsTruncated:e.attrsTruncated===!0}}function ye(e){return O(e,wr).map(Rr).filter(t=>t!==void 0)}function _r(e){if(!(!A(e)||typeof e.name!="string"))return{name:f(e.name),action:ct(e.action),before:N(e.before),after:N(e.after),sensitive:e.sensitive===!0,unknown:e.unknown===!0}}function Ir(e){if(!A(e)||typeof e.name!="string")return;let t=e.redacted===!0,r=t?void 0:N(e.value),n=it(e.references);return{name:f(e.name),...r!==void 0?{value:r}:{},computed:e.computed===!0,redacted:t,...n.length>0?{references:n}:{}}}function Er(e){if(!A(e)||typeof e.name!="string")return;let t=k(e.alias),r=k(e.versionConstraint);return{key:f(e.key,f(e.name)),name:f(e.name),label:f(e.label,f(e.name)),...t?{alias:t}:{},fullName:f(e.fullName),...r?{versionConstraint:r}:{},module:f(e.module),settings:O(e.settings,oe).map(Ir).filter(n=>n!==void 0),resourceCount:H(e.resourceCount),changeCount:H(e.changeCount),inferred:e.inferred===!0}}function Or(e){if(!A(e))return{};let t={},r=k(e.repo);r&&/^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/.test(r)&&(t.repo=r);let n=k(e.sha);n&&/^[0-9a-f]{7,64}$/i.test(n)&&(t.sha=n);let o=k(e.ref);o&&(t.ref=o.slice(0,256));let a=e.prNumber;typeof a=="number"&&Number.isSafeInteger(a)&&a>0&&(t.prNumber=a);let s=k(e.runId);s&&/^[0-9]{1,20}$/.test(s)&&(t.runId=s);let i=v(e.runUrl);i&&(t.runUrl=i);let c=k(e.actor);return c&&(t.actor=c.slice(0,100)),t}function dt(e){if(!A(e))throw new z("not a JSON object");if(typeof e.schema!="number"||!Number.isInteger(e.schema))throw new z("missing schema version");if(typeof e.label!="string"||e.label.trim()==="")throw new z("missing label");if(!Array.isArray(e.resources))throw new z("missing resources");let t=e.label.slice(0,200),r=k(e.directory),n=k(e.workspace),o=k(e.planTimestamp),a=v(e.reportUrl),s=e.resourcesTruncated;return{schema:e.schema,label:t,slug:qe(f(e.slug,t)),...r?{directory:r}:{},...n?{workspace:n}:{},terraformVersion:f(e.terraformVersion).slice(0,64),formatVersion:f(e.formatVersion).slice(0,64),...o?{planTimestamp:o.slice(0,64)}:{},generatedAt:f(e.generatedAt).slice(0,64),errored:e.errored===!0,counts:Ar(e.counts),resources:ye(e.resources),dataReads:ye(e.dataReads),...e.dataReadsInMarkdown===!0?{dataReadsInMarkdown:!0}:{},drift:ye(e.drift),outputs:O(e.outputs,oe).map(_r).filter(i=>i!==void 0),providers:O(e.providers,oe).map(Er).filter(i=>i!==void 0),...a?{reportUrl:a}:{},meta:Or(e.meta),...A(s)?{resourcesTruncated:{shown:H(s.shown),total:H(s.total)}}:{}}}function lt(e,t){let r=v(t.replace(/[?#].*$/,"").replace(/\/+$/,""))?.replace(/\/+$/,"");for(let n of e)r?n.reportUrl=`${r}/index.html#${n.slug}`:delete n.reportUrl;return r}async function Nr(e){try{let t=await e.request("GET",["user"]);if(typeof t?.login=="string"&&t.login!==""){let r=t.login.toLowerCase();return n=>n.user?.login?.toLowerCase()===r}}catch{}return t=>t.user?.type==="Bot"}async function Ur(e){let{octokit:t,owner:r,repo:n,issueNumber:o,marker:a}=e,s=he(a),i=await Nr(t),c=t.paginate(["repos",r,n,"issues",o,"comments"]);for await(let u of c)for(let l of u)if(!(typeof l.body!="string"||!l.body.includes(s))){if(!i(l)){E(`Ignoring comment ${l.id}: it carries the marker but was written by someone else.`);continue}return{id:l.id,url:l.html_url}}}async function ut(e){let{octokit:t,owner:r,repo:n,issueNumber:o,body:a,mode:s}=e;if(s==="none")return{action:"skipped"};let i=s==="new"?void 0:await Ur(e);if(i&&s==="upsert"){let u=await t.request("PATCH",["repos",r,n,"issues","comments",i.id],{body:{body:a}});return{id:u.id,url:u.html_url,action:"updated"}}if(i&&s==="recreate")try{await t.request("DELETE",["repos",r,n,"issues","comments",i.id])}catch(u){b(`Could not remove the previous comment: ${ae(u)}`)}let c=await t.request("POST",["repos",r,n,"issues",o,"comments"],{body:{body:a}});return{id:c.id,url:c.html_url,action:"created"}}function ae(e){return e instanceof Error?e.message:String(e)}async function Lr(e){let{octokit:t,owner:r,repo:n,headSha:o,name:a}=e;return(await t.request("GET",["repos",r,n,"commits",o,"check-runs"],{query:{check_name:a,per_page:100}})).check_runs?.[0]?.id}async function pt(e){let{octokit:t,owner:r,repo:n,headSha:o,name:a,conclusion:s,title:i,summary:c,text:u,detailsUrl:l}=e,g={title:i,summary:c,...u?{text:u}:{}},m={conclusion:s,status:"completed",completed_at:new Date().toISOString(),output:g,...l?{details_url:l}:{}},x=async()=>{let p=await t.request("POST",["repos",r,n,"check-runs"],{body:{...m,name:a,head_sha:o}});return{id:p.id,url:p.html_url??void 0,action:"created"}};try{let p=await Lr(e);if(p!==void 0)try{let y=await t.request("PATCH",["repos",r,n,"check-runs",p],{body:m});return{id:y.id,url:y.html_url??void 0,action:"updated"}}catch(y){return E(`Updating check run ${p} failed, creating a new one: ${ae(y)}`),await x()}return await x()}catch(p){let y=ae(p);return y.includes("Resource not accessible")?b(`Could not publish the check run "${a}". Grant \`checks: write\` to the job, or set \`check: false\`. Pull requests from forks cannot create checks with the default token; see the workflow_run recipe in the docs.`):b(`Could not publish the check run "${a}": ${y}`),{action:"failed"}}}import{readFileSync as Pr}from"node:fs";var J;function ft(){if(J)return J;J={};let e=process.env.GITHUB_EVENT_PATH;if(e)try{let t=JSON.parse(Pr(e,"utf8"));typeof t=="object"&&t!==null&&!Array.isArray(t)&&(J=t)}catch{}return J}function gt(){let e=ft().pull_request;return typeof e=="object"&&e!==null?e:void 0}function jr(){let e=gt();if(e?.number)return e.number;let t=ft().issue;if(t?.pull_request!==void 0&&t.number)return t.number}function Mr(){let e=process.env.GITHUB_REPOSITORY??"",[t,r,...n]=e.split("/");if(!t||!r||n.length>0)throw new Error("GITHUB_REPOSITORY is missing or malformed; this action must run inside a GitHub workflow.");return{owner:t,repo:r}}function bt(e={}){let t=process.env.GITHUB_SERVER_URL||"https://github.com",{owner:r,repo:n}=Mr(),o=`${r}/${n}`,a=gt(),s=process.env.GITHUB_RUN_ID,i={owner:r,repo:n,slug:o,headSha:e.headSha||a?.head?.sha||process.env.GITHUB_SHA||"",serverUrl:t},c=e.prNumber??jr();c&&(i.prNumber=c);let u=a?.head?.ref||process.env.GITHUB_REF;u&&(i.ref=u),s&&(i.runId=s,i.runUrl=`${t}/${o}/actions/runs/${s}`);let l=process.env.GITHUB_ACTOR;return l&&(i.actor=l),i}function se(e,t){let r=q(e).trim().toLowerCase();if(r==="")return t;if(["true","yes","on","1"].includes(r))return!0;if(["false","no","off","0"].includes(r))return!1;throw new Error(`Input "${e}" must be a boolean, got "${r}".`)}function ht(e,t){let r=q(e).trim();if(r==="")return t;let n=Number(r);if(!Number.isFinite(n)||n<0)throw new Error(`Input "${e}" must be a non-negative number, got "${r}".`);return n}function w(e,t=""){let r=q(e).trim();return r===""?t:r}function mt(e="github-token"){let t=q(e).trim();return t===""?void 0:t}function D(e){return e instanceof Error?e.stack||e.message:String(e)}async function vt(e){if(!process.env.GITHUB_STEP_SUMMARY){E("GITHUB_STEP_SUMMARY is not set; skipping the job summary.");return}try{Ae(e)}catch(t){b(`Could not write the job summary: ${D(t)}`)}}var wt=["upsert","recreate","new","none"];function Br(e){let t=e.trim().toLowerCase();if(t==="")return"upsert";if(wt.includes(t))return t;throw new Error(`Invalid comment value "${e}". Expected one of: ${wt.join(", ")}.`)}function Fr(e){return e.split(/[\n,]/).map(t=>t.trim()).filter(t=>t!=="")}var Gr="tf-diff-viz.json",Wr=12,yt=64*1024*1024;async function $t(e,t){if(t>Wr)return[];let r=await Hr(e,{withFileTypes:!0}).catch(()=>[]),n=[];for(let o of r){let a=Y(e,o.name);o.isDirectory()?n.push(...await $t(a,t+1)):o.isFile()&&o.name===Gr&&n.push(a)}return n}async function Vr(e){let t=(await $t(e,0)).sort();I(`Found ${t.length} plan model(s) under ${e}.`);let r=[];for(let o of t)try{let{size:a}=await qr(o);if(a>yt){b(`Skipping ${o}: larger than ${yt} bytes.`);continue}let s=dt(JSON.parse(await Dr(o,"utf8")));if(s.schema>2){b(`Skipping ${o}: it was written by a newer tf-diff-viz (schema ${s.schema} > ${2}). Use the same action version for the report and aggregate steps.`);continue}r.push(s)}catch(a){b(`Skipping ${o}: ${D(a)}`)}r.sort((o,a)=>o.label.localeCompare(a.label));let n=new Set;for(let o of r)o.slug=Be(o.slug,n);return r}async function Kr(){let e=xt(w("reports-dir","tf-diff-viz-reports")),t=xt(w("out-dir","tf-diff-viz-site")),r=w("title","Terraform plan"),n=Ue(w("theme")),o=w("marker",be),a=_e(w("fail-on")),s=Br(w("comment")),i=w("base-url"),c=bt({prNumber:ht("pr-number",0)||void 0,headSha:w("head-sha")||void 0}),u=await Vr(e),l=lt(u,i);i&&!l&&b("Ignoring base-url: it must be an http(s) URL without credentials. Report links are omitted.");let g=Fr(w("expected-workspaces")),m=new Set(u.map($=>$.label)),x=g.filter($=>!m.has($));x.length>0&&b(`No plan model was found for: ${x.join(", ")}.`);let p={schema:2,generatedAt:new Date().toISOString(),workspaces:u,counts:u.reduce(($,_)=>Te($,_.counts),W()),meta:{repo:c.slug,sha:c.headSha,...c.ref?{ref:c.ref}:{},...c.prNumber?{prNumber:c.prNumber}:{},...c.runId?{runId:c.runId}:{},...c.runUrl?{runUrl:c.runUrl}:{}}};I(`Aggregated ${u.length} workspace(s): ${S(p.counts)}.`);let y={title:r,marker:o,...c.runUrl?{runUrl:c.runUrl}:{},...x.length>0?{missingWorkspaces:x}:{}};await zr(t,{recursive:!0}),await kt(Y(t,"index.html"),at(p,{title:r,theme:n}),"utf8"),await kt(Y(t,"tf-diff-viz.json"),`${JSON.stringify(p,null,2)}
`,"utf8"),I(`Wrote ${Y(t,"index.html")}`),se("job-summary",!0)&&await vt(Xe(p,y));let Ce=u.some($=>$.errored),Ct=Ce||x.length>0,R=Ie(p.counts,Ce,a);R.conclusion==="success"&&x.length>0&&a!=="none"&&(R={conclusion:"failure",reason:`No plan was reported for: ${x.join(", ")}. Those jobs most likely failed.`});let X=mt();if(s!=="none")if(!c.prNumber)I("Not running against a pull request; skipping the comment.");else if(!X)b("No `github-token` provided; skipping the pull request comment.");else{let{body:$,level:_}=ne(p,y);_!=="full"&&I(`The full diff did not fit in a comment, posted at "${_}" detail instead. Publish the HTML report or read the job summary for everything.`);try{let U=await ut({octokit:le(X),owner:c.owner,repo:c.repo,issueNumber:c.prNumber,marker:o,body:$,mode:s});U.url&&(I(`Comment ${U.action}: ${U.url}`),h("comment-url",U.url))}catch(U){b(`Could not post the pull request comment: ${D(U)}. The job needs \`pull-requests: write\`.`)}}if(se("check",!0)&&X){let $=Ct?`Plan errored \u2014 ${S(p.counts)}`:S(p.counts),_=await pt({octokit:le(X),owner:c.owner,repo:c.repo,headSha:c.headSha,name:w("check-name","terraform plan"),conclusion:R.conclusion,title:$,summary:ne(p,{...y,includeMarker:!1,maxLength:Ve-512}).body,detailsUrl:l?`${l}/index.html`:c.runUrl||""});_.url&&h("check-url",_.url)}h("workspaces",u.length),h("create",p.counts.create),h("update",p.counts.update),h("delete",p.counts.delete),h("replace",p.counts.replace),h("total",C(p.counts)),h("destructive",T(p.counts)),h("has-changes",C(p.counts)>0),h("missing",x.join(",")),h("summary",S(p.counts)),h("out-dir",t),h("report-file",Y(t,"index.html")),R.conclusion==="failure"&&se("fail-step",!0)?ce(R.reason):R.conclusion==="failure"&&b(R.reason)}Kr().catch(e=>{ce(D(e))});
