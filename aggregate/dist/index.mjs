import{randomUUID as Gt}from"node:crypto";import{appendFileSync as Me}from"node:fs";import{EOL as j}from"node:os";function Bt(e){return e.replace(/%/g,"%25").replace(/\r/g,"%0D").replace(/\n/g,"%0A")}function Wt(e){return e.replace(/^[ \t]*::/gm,t=>` ${t}`)}function he(e,t){process.stdout.write(`::${e}::${Bt(t)}${j}`)}function K(e,t={}){let r=(process.env[`INPUT_${e.replace(/ /g,"_").toUpperCase()}`]??"").trim();if(t.required&&r==="")throw new Error(`Input required and not supplied: ${e}`);return r}function _(e){process.stdout.write(Wt(e)+j)}function E(e){he("debug",e)}function b(e){he("warning",e)}function Kt(e){he("error",e)}function me(e){process.exitCode=1,Kt(e)}function Vt(e,t,r){let n=`tfdv_${Gt()}`;if(t.includes(n)||r.includes(n))throw new Error("Refusing to write a value that contains the output delimiter.");if(/[\r\n]/.test(t))throw new Error(`Invalid output name: ${JSON.stringify(t)}`);Me(e,`${t}<<${n}${j}${r}${j}${n}${j}`,"utf8")}function v(e,t){let r=process.env.GITHUB_OUTPUT;if(!r){E(`GITHUB_OUTPUT is not set; dropping output "${e}".`);return}let n=typeof t=="string"?t:t==null?"":JSON.stringify(t);Vt(r,e,n)}function ze(e){let t=process.env.GITHUB_STEP_SUMMARY;if(!t)throw new Error("GITHUB_STEP_SUMMARY is not set.");Me(t,e.endsWith(`
`)?e:`${e}${j}`,"utf8")}var Jt="https://api.github.com",Yt="2022-11-28";var J=class extends Error{constructor(r,n){super(r);this.status=n;this.name="GitHubApiError"}status};function Xt(e){let t;try{t=new URL(e)}catch{throw new Error(`GITHUB_API_URL is not a valid URL: ${e}`)}let r=t.hostname==="localhost"||t.hostname==="127.0.0.1";if(t.protocol!=="https:"&&!(t.protocol==="http:"&&r))throw new Error(`Refusing to send a token to a non-HTTPS API URL: ${t.origin}`);if(t.username||t.password)throw new Error("GITHUB_API_URL must not contain credentials.");return`${t.origin}${t.pathname.replace(/\/+$/,"")}`}var be=class{#e;#t;constructor(t,r=process.env.GITHUB_API_URL||Jt){if(/[\r\n]/.test(t))throw new Error("The GitHub token contains a line break.");this.#e=t,this.#t=Xt(r)}async request(t,r,n={}){let o=r.map(p=>encodeURIComponent(String(p))).join("/"),a=new URL(`${this.#t}/${o}`);for(let[p,f]of Object.entries(n.query??{}))f!==void 0&&a.searchParams.set(p,String(f));let i={accept:"application/vnd.github+json",authorization:`Bearer ${this.#e}`,"user-agent":"tf-diff-viz","x-github-api-version":Yt},l={method:t,headers:i,redirect:"error",signal:AbortSignal.timeout(3e4)};n.body!==void 0&&(i["content-type"]="application/json",l.body=JSON.stringify(n.body));let s;try{s=await fetch(a,l)}catch(p){let f=p instanceof Error?p.message:String(p);throw new J(`${t} /${o} failed: ${f}`,0)}let d=await s.text();if(!s.ok){let p=s.statusText;try{let f=JSON.parse(d);typeof f.message=="string"&&(p=f.message)}catch{}throw new J(`${t} /${o} returned ${s.status}: ${p}`,s.status)}if(d!=="")try{return JSON.parse(d)}catch{throw new J(`${t} /${o} returned a body that is not JSON.`,s.status)}}async*paginate(t,r={},n=100){for(let o=1;o<=100;o++){let a=await this.request("GET",t,{query:{...r,per_page:n,page:o}});if(!Array.isArray(a)||(yield a,a.length<n))return}}};function ve(e){return new be(e)}import{mkdir as _n,readdir as En,readFile as Ln,stat as Nn,writeFile as zt}from"node:fs/promises";import{join as te,resolve as qt}from"node:path";var L=["create","update","replace","delete","forget","read"];function M(){return{create:0,update:0,replace:0,delete:0,forget:0,read:0,"no-op":0}}function qe(e,t){let r=M();for(let n of Object.keys(r))r[n]=e[n]+t[n];return r}function T(e){return e.create+e.update+e.replace+e.delete+e.forget}function S(e){return e.delete+e.replace}var He=["none","error","destroy","changes"];function De(e){let t=(e??"").trim().toLowerCase();if(t==="")return"error";if(He.includes(t))return t;throw new Error(`Invalid fail-on value "${e}". Expected one of: ${He.join(", ")}.`)}function Fe(e,t,r){if(r==="none")return{conclusion:"success",reason:"fail-on is set to none, so this check never fails."};if(t)return{conclusion:"failure",reason:"Terraform reported an error while planning."};let n=S(e),o=T(e);return r==="destroy"&&n>0?{conclusion:"failure",reason:`${n} resource(s) would be destroyed or replaced and fail-on is set to destroy.`}:r==="changes"&&o>0?{conclusion:"failure",reason:`${o} resource(s) would change and fail-on is set to changes.`}:{conclusion:"success",reason:"No condition matched the configured fail-on policy."}}import{createHash as Sr}from"node:crypto";var Y=["terraform","github","aws"],ne="terraform",We={terraform:"Terraform",github:"GitHub",aws:"AWS"};function Ke(e){let t=(e??"").trim().toLowerCase();if(t==="")return ne;if(Y.includes(t))return t;throw new Error(`Invalid theme "${e}". Expected one of: ${Y.join(", ")}.`)}var Ve='ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',Je='-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif',Ye={"font-ui":Je,"font-mono":Ve,bg:"#ffffff","bg-sunken":"#fafafa",surface:"#ffffff","surface-alt":"#f1f2f3",border:"#dedfe3","border-strong":"#b1b2b7",text:"#0c0c0e","text-muted":"#3b3d45","text-faint":"#656a76",accent:"#1060ff","accent-contrast":"#ffffff",focus:"#1060ff",link:"#1060ff",create:"#00781e",update:"#9e4b00",delete:"#c00005",replace:"#911ced",read:"#0c56e9",forget:"#656a76","create-bg":"#f2fbf6","update-bg":"#fff9e8","delete-bg":"#fff5f5","replace-bg":"#f9f2ff","read-bg":"#f2f8ff","forget-bg":"#f1f2f3","topbar-bg":"#0c0c0e","topbar-text":"#efeff1","topbar-muted":"#b2b6bd","topbar-border":"#3b3d45","topbar-link":"#8ac5ff",mark:"#a067da",shadow:"0 1px 1px rgba(101, 106, 118, 0.05), 0 2px 2px rgba(101, 106, 118, 0.05)",radius:"6px","radius-sm":"5px","radius-btn":"5px"},Qt={...Ye,bg:"#15181e","bg-sunken":"#0d0e12",surface:"#15181e","surface-alt":"#1e2128",border:"#373a42","border-strong":"#656a76",text:"#efeff1","text-muted":"#c2c5cb","text-faint":"#8c909c",accent:"#2b89ff",focus:"#2b89ff",link:"#6aa9ff",create:"#4cc45a",update:"#f0a030",delete:"#ff6b70",replace:"#c18bff",read:"#6aa9ff",forget:"#8c909c","create-bg":"rgba(76, 196, 90, 0.12)","update-bg":"rgba(240, 160, 48, 0.12)","delete-bg":"rgba(255, 107, 112, 0.12)","replace-bg":"rgba(193, 139, 255, 0.12)","read-bg":"rgba(106, 169, 255, 0.12)","forget-bg":"rgba(140, 144, 156, 0.16)","topbar-bg":"#000000","topbar-border":"#373a42","topbar-link":"#6aa9ff",shadow:"0 1px 2px rgba(0, 0, 0, 0.5)"},Xe={"font-ui":Je,"font-mono":Ve,bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f6f8fa",border:"#d1d9e0","border-strong":"#818b98",text:"#1f2328","text-muted":"#59636e","text-faint":"#6e7781",accent:"#0969da","accent-contrast":"#ffffff",focus:"#0969da",link:"#0969da",create:"#1a7f37",update:"#9a6700",delete:"#d1242f",replace:"#8250df",read:"#0969da",forget:"#59636e","create-bg":"#dafbe1","update-bg":"#fff8c5","delete-bg":"#ffebe9","replace-bg":"#fbefff","read-bg":"#ddf4ff","forget-bg":"#f6f8fa","topbar-bg":"#f6f8fa","topbar-text":"#1f2328","topbar-muted":"#59636e","topbar-border":"#d1d9e0","topbar-link":"#0969da",mark:"#1f2328",shadow:"0 1px 0 rgba(31, 35, 40, 0.04)",radius:"6px","radius-sm":"6px","radius-btn":"6px"},Zt={...Xe,bg:"#0d1117","bg-sunken":"#0d1117",surface:"#0d1117","surface-alt":"#151b23",border:"#3d444d","border-strong":"#656c76",text:"#f0f6fc","text-muted":"#9198a1","text-faint":"#7d8590",accent:"#4493f8",focus:"#1f6feb",link:"#4493f8",create:"#3fb950",update:"#d29922",delete:"#f85149",replace:"#ab7df8",read:"#4493f8",forget:"#9198a1","create-bg":"rgba(46, 160, 67, 0.15)","update-bg":"rgba(187, 128, 9, 0.15)","delete-bg":"rgba(248, 81, 73, 0.15)","replace-bg":"rgba(171, 125, 248, 0.15)","read-bg":"rgba(56, 139, 253, 0.15)","forget-bg":"rgba(101, 108, 118, 0.2)","topbar-bg":"#010409","topbar-text":"#f0f6fc","topbar-muted":"#9198a1","topbar-border":"#3d444d","topbar-link":"#4493f8",mark:"#f0f6fc",shadow:"0 0 0 transparent"},Qe={"font-ui":'"Amazon Ember", "Open Sans", "Helvetica Neue", Roboto, Arial, sans-serif',"font-mono":'Monaco, Menlo, Consolas, "Courier Prime", Courier, "Courier New", monospace',bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f9f9fa",border:"#c6c6cd","border-strong":"#8c8c94",text:"#0f141a","text-muted":"#424650","text-faint":"#656871",accent:"#006ce0","accent-contrast":"#ffffff",focus:"#006ce0",link:"#006ce0",create:"#00802f",update:"#855900",delete:"#db0000",replace:"#7300e5",read:"#006ce0",forget:"#656871","create-bg":"#effff1","update-bg":"#fffef0","delete-bg":"#fff5f5","replace-bg":"#f7f0ff","read-bg":"#f0fbff","forget-bg":"#f3f3f7","topbar-bg":"#161d26","topbar-text":"#dedee3","topbar-muted":"#a4a4ad","topbar-border":"#424650","topbar-link":"#75cfff",mark:"#ff9900",shadow:"0 0 0 transparent",radius:"16px","radius-sm":"8px","radius-btn":"20px"},er={...Qe,bg:"#161d26","bg-sunken":"#161d26",surface:"#161d26","surface-alt":"#1b232d",border:"#424650","border-strong":"#656871",text:"#dedee3","text-muted":"#c6c6cd","text-faint":"#8c8c94",accent:"#42b4ff","accent-contrast":"#0f141a",focus:"#42b4ff",link:"#42b4ff",create:"#2bb534",update:"#fbd332",delete:"#ff7a7a",replace:"#bf80ff",read:"#42b4ff",forget:"#a4a4ad","create-bg":"rgba(43, 181, 52, 0.12)","update-bg":"rgba(251, 211, 50, 0.1)","delete-bg":"rgba(255, 122, 122, 0.12)","replace-bg":"rgba(191, 128, 255, 0.12)","read-bg":"rgba(66, 180, 255, 0.12)","forget-bg":"rgba(164, 164, 173, 0.12)","topbar-bg":"#0f141a"},Ge={terraform:{light:Ye,dark:Qt},github:{light:Xe,dark:Zt},aws:{light:Qe,dark:er}},tr=String.raw`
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
`,rr=String.raw`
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
[data-skin="github"] .grp > summary, [data-skin="github"] .grp > summary:hover { background: var(--surface-alt); }
[data-skin="github"] .badge { border: none; background: rgba(129, 139, 152, 0.12); color: var(--text); font-weight: 500; border-radius: 2em; }
[data-skin="github"] .seg { border-radius: 6px; background: var(--surface-alt); }
[data-skin="github"] .seg button { color: var(--text); font-weight: 500; }
[data-skin="github"] .chip { border-radius: 6px; background: var(--surface); }
`,nr=String.raw`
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
[data-skin="aws"] .tree > .grp > summary .grp-name { font-family: var(--font-ui); font-size: 16px; font-weight: 700; }
[data-skin="aws"] .badge { border: none; background: none; padding: 0; color: var(--text-faint); font-size: 14px; font-weight: 400; }
[data-skin="aws"] .seg { border: 2px solid var(--border-strong); border-radius: 20px; }
[data-skin="aws"] .seg button { font-size: 13px; font-weight: 700; padding: 3px 14px; color: var(--text); }
[data-skin="aws"] .seg button[aria-pressed="true"] { background: var(--accent); color: var(--accent-contrast); }
[data-skin="aws"] .chip { border-radius: 8px; }
`;function Ze(){return[tr,rr,nr].map(e=>e.trim()).join(`

`)}function Be(e,t){let r=Object.entries(t).map(([n,o])=>`  --${n}: ${o};`).join(`
`);return`${e} {
${r}
}`}function et(){let e=[];for(let t of Y){let r=t===ne?`:root, [data-skin="${t}"]`:`[data-skin="${t}"]`;e.push(Be(r,Ge[t].light)),e.push(Be(`[data-skin="${t}"][data-theme="dark"]`,Ge[t].dark))}return e.join(`

`)}var or=/^[A-Za-z_][A-Za-z0-9_]*$/;function tt(e){let t="";for(let r of e)typeof r=="number"?t+=`[${r}]`:or.test(r)?t+=t===""?r:`.${r}`:t+=`[${JSON.stringify(r)}]`;return t}function rt(e){return e.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80)||"workspace"}function nt(e,t){if(!t.has(e))return t.add(e),e;for(let r=2;;r++){let n=`${e}-${r}`;if(!t.has(n))return t.add(n),n}}function x(e){if(typeof e!="string"||e.length>2048)return;let t;try{t=new URL(e.trim())}catch{return}if(!(t.protocol!=="https:"&&t.protocol!=="http:")&&!(t.username||t.password))return t.href.replace(/[()<>[\]\s"'`]/g,r=>encodeURIComponent(r).replace(/[()']/g,n=>`%${n.charCodeAt(0).toString(16).toUpperCase()}`))}function ot(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function at(e){return e.replace(/\|/g,"\\|").replace(/\r?\n/g," ")}function oe(e,t){return e.length<=t?e:`${e.slice(0,Math.max(0,t-1))}\u2026`}var ye="(known after apply)",X="(sensitive value)",R={create:"+",update:"~",delete:"-",replace:"\xB1",read:"<=",forget:"\u2298","no-op":" "},z={create:"to add",update:"to change",delete:"to destroy",replace:"to replace",read:"to read",forget:"to forget","no-op":"unchanged"},xe={create:"create",update:"update",delete:"destroy",replace:"replace",read:"read",forget:"forget","no-op":"no change"},ar={replace_because_tainted:"resource is tainted, so it must be replaced",replace_because_cannot_update:"an immutable attribute changed, so it must be replaced",replace_by_request:"replacement was requested with -replace",replace_by_triggers:"a replace_triggered_by reference changed",delete_because_no_resource_config:"the resource block was removed from the configuration",delete_because_no_module:"the containing module call was removed",delete_because_wrong_repetition:"count/for_each repetition changed",delete_because_count_index:"the count index is out of range",delete_because_each_key:"the for_each key no longer exists",delete_because_no_move_target:"the move target does not exist",read_because_config_unknown:"the configuration contains unknown values",read_because_dependency_pending:"a dependency has pending changes",read_because_check_nested:"read as part of a check block"};function ae(e){if(e)return ar[e]??e.replace(/_/g," ")}var sr=2e4;function ir(e){if(e.length>sr)return;let t=e.trim();if(t.startsWith("{")||t.startsWith("["))try{let r=JSON.parse(t);if(typeof r=="object"&&r!==null)return JSON.stringify(r,null,2)}catch{}if(e.includes(`
`))return e}function q(e,t={}){let r=t.maxLength??400;if(e===void 0||e===null)return"null";let n;return typeof e=="string"?n=(t.expand?ir(e):void 0)??JSON.stringify(e):n=t.pretty?JSON.stringify(e,null,2):JSON.stringify(e),oe(n,r)}function lr(e,t){return e.beforeSensitive?X:q(e.before,t)}function cr(e,t){return e.unknown?ye:e.afterSensitive?X:q(e.after,t)}function ke(e,t){let r=lr(e,t),n=cr(e,t);return e.kind==="add"?n:e.kind==="remove"?r:`${r} -> ${n}`}function se(e){return e.kind==="add"?"+":e.kind==="remove"?"-":"~"}var dr=65536,pr=1024*1024,it=65535,$e="tf-diff-viz";function Te(e){return`<!-- ${e} -->`}function lt(e){return at(e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"))}function C(e){let t=L.filter(r=>r!=="read"&&e[r]>0).map(r=>`${e[r]} ${z[r]}`);return t.length>0?t.join(", "):"no changes"}function ct(e){return e.errored?"\u274C":S(e.counts)>0?"\u26A0\uFE0F":T(e.counts)>0?"\u{1F4DD}":"\u2705"}function dt(e){let t=se(e);return t==="~"?"!":t}function ur(e){let t=[`${R[e.action]} ${e.action}`,e.address];return e.action==="replace"&&t.push(e.createBeforeDestroy?"(create before destroy)":"(destroy then create)"),e.importId&&t.push(`(import ${e.importId})`),e.previousAddress&&t.push(`(moved from ${e.previousAddress})`),`@@ ${t.join("  ")} @@`}function st(e,t){let r=[ur(e)],n=ae(e.actionReason);if(n&&r.push(`# ${n}`),t){for(let o of e.attrs){let a=ke(o,{maxLength:160}),i=o.forcesReplacement?"  # forces replacement":"";r.push(`${dt(o)} ${o.path} = ${a}${i}`)}e.unchangedCount>0&&r.push(`# (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)`),e.attrsTruncated&&r.push("# attribute list truncated")}return r.join(`
`)}function we(e){if(e.trim()==="")return"";let t=(e.match(/`+/g)??[]).reduce((n,o)=>Math.max(n,o.length),0),r="`".repeat(Math.max(3,t+1));return[`${r}diff`,e,r].join(`
`)}function fr(e,t,r){if(t==="summary")return"";let n=[],o=e.dataReadsInMarkdown?[...e.resources,...e.dataReads??[]]:e.resources;if(o.length===0)n.push("_No resource changes._");else{let i=o.map(l=>st(l,t==="full"));n.push(we(i.join(`

`)))}e.resourcesTruncated&&n.push(`_Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources._`);let a=(e.dataReads??[]).length;if(e.dataReadsInMarkdown&&e.counts.read>a&&n.push(`_Showing ${a} of ${e.counts.read} data source reads._`),t==="full"&&e.outputs.length>0){let i=e.outputs.map(l=>{let s={path:l.name,segments:[l.name],kind:l.action==="create"?"add":l.action==="delete"?"remove":"update",before:l.before,after:l.after,beforeSensitive:l.sensitive,afterSensitive:l.sensitive,unknown:l.unknown,forcesReplacement:!1};return`${dt(s)} ${l.name} = ${ke(s,{maxLength:160})}`});n.push(`**Outputs**

${we(i.join(`
`))}`)}if(t==="full"&&(r.includeDrift??!0)&&e.drift.length>0){let i=e.drift.map(l=>st(l,!0));n.push(`**Drift detected outside terraform**

${we(i.join(`

`))}`)}return n.filter(Boolean).join(`

`)}function gr(e){let t=e.workspaces.some(a=>a.reportUrl),r=t?"| | Workspace | Add | Change | Replace | Destroy | Report |":"| | Workspace | Add | Change | Replace | Destroy |",n=t?"|:--:|---|--:|--:|--:|--:|---|":"|:--:|---|--:|--:|--:|--:|",o=e.workspaces.map(a=>{let i=[ct(a),lt(a.label),String(a.counts.create),String(a.counts.update),String(a.counts.replace),String(a.counts.delete)];return t&&i.push(x(a.reportUrl)?`[open](${x(a.reportUrl)})`:"\u2013"),`| ${i.join(" | ")} |`});return[r,n,...o].join(`
`)}function hr(e,t,r){let n=r.marker??$e,o=r.title??"Terraform plan",a=e.workspaces.length>1,i=[];(r.includeMarker??!0)&&i.push(Te(n)),i.push(`### \u25C8 ${o}`,"");let l=r.missingWorkspaces??[];if(e.workspaces.length===0&&l.length===0)return i.push("_No terraform plans were found for this run._"),i.join(`
`);a&&i.push(gr(e),""),i.push(`**${C(e.counts)}.**`,"");let s=S(e.counts);if(s>0&&i.push("> [!WARNING]",`> ${s} resource${s===1?"":"s"} will be destroyed or replaced.`,""),e.workspaces.some(p=>p.errored)&&i.push("> [!CAUTION]","> At least one plan errored, so the diff below may be incomplete.",""),l.length>0&&i.push("> [!CAUTION]",`> No plan was reported for ${l.map(p=>`\`${p}\``).join(", ")}. Those jobs most likely failed, so this summary is incomplete.`,""),t!=="summary")for(let p of e.workspaces){let f=fr(p,t,r);if(a){let m=S(p.counts)>0?" open":"",g=`${ct(p)} <b>${lt(p.label)}</b> \u2014 ${C(p.counts)}`;i.push(`<details${m}><summary>${g}</summary>

${f}

</details>`,"")}else x(p.reportUrl)&&i.push(`[Open the full report](${x(p.reportUrl)})`,""),i.push(f,"")}else i.push("_The diff is too large for a comment. Open the full report or the job summary._","");let d=[];return x(r.runUrl)&&d.push(`[workflow run](${x(r.runUrl)})`),e.meta.sha&&d.push(`\`${e.meta.sha.slice(0,7)}\``),d.push(`updated ${e.generatedAt.replace("T"," ").slice(0,19)} UTC`),i.push("---",`<sub>${d.join(" \xB7 ")} \xB7 generated by tf-diff-viz</sub>`),i.join(`
`)}function ie(e,t={}){let r=t.maxLength??dr-2e3,n=["full","resources","summary"],o="";for(let a of n)if(o=hr(e,a,t),o.length<=r)return{body:o,level:a};return{body:oe(o,r),level:"summary"}}function pt(e,t={}){return ie(e,{...t,maxLength:t.maxLength??pr-4096}).body}function le(e,t){let r=e.split(`
`),n=[];for(let o=0;o<r.length;o++){let a=(r[o]??"").trimStart();if(a.trim()===""||t&&a.startsWith("//"))continue;if(a.startsWith("/*")){let l=o,s=a.indexOf("*/",2);for(;s===-1&&l+1<r.length;)l++,s=(r[l]??"").indexOf("*/");let d=l===o?a:r[l]??"";if(s!==-1&&d.slice(s+2).trim()===""){o=l;continue}for(let p=o;p<=l;p++)n.push((r[p]??"").trimStart());o=l;continue}n.push(a);let i=a.lastIndexOf("/*");if(i!==-1&&a.indexOf("*/",i+2)===-1){n.push(...r.slice(o+1));break}}return n.join(`
`)+`
`}var mr=String.raw`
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

  // The action filter is "all" or the actions to show, sorted and separated by
  // spaces. Pure string work, so the test suite can run it on its own.
  function filterHas(filter, action) {
    if (!filter || filter === "all") return true;
    return (" " + filter + " ").indexOf(" " + action + " ") !== -1;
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
    var resources = panel.querySelectorAll(".res");
    var hits = [];
    var i;

    for (i = 0; i < resources.length; i++) {
      var res = resources[i];
      var show = filterHas(filter, res.getAttribute("data-action")) &&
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
  }

  function setFilter(section, filter) {
    section.setAttribute("data-filter", filter);
    var panel = changesPanel(section);
    var pills = panel ? panel.querySelectorAll(".pill") : [];
    for (var i = 0; i < pills.length; i++) {
      var on = filter !== "all" && filterHas(filter, pills[i].getAttribute("data-filter"));
      pills[i].setAttribute("aria-pressed", on ? "true" : "false");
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

  /* ---------- outline, risk banner and skip link ---------- */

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
})();
`,Ce=le(mr,!0);var br=40,vr=8,Ae=3,yr=2,Se=["create","update","replace","delete","forget"];function ce(e){return e==="delete"||e==="replace"}function ut(e){let t={create:0,update:0,replace:0,delete:0,forget:0};for(let r of e)Se.includes(r.action)&&(t[r.action]+=1);return t}function ft(e){return e.delete+e.replace>0}function xr(e,t){let r=t[0];return r===void 0?e:tt([r])}function Re(e){let t=[],r=[];for(let n of e.attrs){let o=xr(n.path,n.segments);o!==""&&(n.forcesReplacement?t.includes(o)||t.push(o):r.includes(o)||r.push(o))}return[...t.map(n=>({path:n,forces:!0})),...r.filter(n=>!t.includes(n)).map(n=>({path:n,forces:!1}))]}function gt(e){let t={update:0,add:0,remove:0};for(let r of e.attrs)t[r.kind]+=1;return t}function ht(e){return e.forcesReplacementPaths.length>0||e.attrs.some(t=>t.forcesReplacement)}function kr(e,t=yr){if(e.length<2)return[];let r=new Map;for(let n of e)if(!(n.action!=="update"&&n.action!=="replace"))for(let{path:o}of Re(n))r.set(o,(r.get(o)??0)+1);return[...r.entries()].filter(([,n])=>n>=2).sort(([n,o],[a,i])=>i-o||(n<a?-1:n>a?1:0)).slice(0,t)}function wr(e){return e.length===0?"":`most changed: ${e.map(([t,r])=>`${t} (${r})`).join(", ")}`}function de(e){return e===""?"root module":e}function $r(e,t){return e.localeCompare(t)}function mt(e,t){let r=new Map;for(let n of e){let o=t(n),a=r.get(o);a?a.push(n):r.set(o,[n])}return[...r.entries()].sort(([n],[o])=>$r(n,o))}function Q(e){return mt(e,t=>t.module||"")}function Tr(e){return mt(e,t=>t.res.type)}function bt(e,t,r=n=>wr(kr(n))){let n=e.length<=br,o=new Map,a=new Map;for(let{res:l}of e){let s=o.get(l.type)??new Set;s.add(l.module||""),o.set(l.type,s);let d=a.get(l.type)??[];d.push(l),a.set(l.type,d)}let i=new Set;return Q(e.map(l=>({module:l.res.module,p:l}))).map(([l,s])=>{let d=s.map(g=>g.p),p=ut(d.map(g=>g.res)),f=t(`group-${l||"root"}`),m=Tr(d).map(([g,u])=>{let y=ut(u.map(W=>W.res)),B={type:g,id:t(`group-${l||"root"}--${g}`),members:u,tally:y,open:u.length<=vr||ft(y),hint:r(u.map(W=>W.res))};return(o.get(g)?.size??0)>1&&!i.has(g)&&(i.add(g),B.typeHint=r(a.get(g)??[])),B});return{module:l,id:f,types:m,size:d.length,tally:p,open:n||ft(p)}})}var Cr=et(),Ar=Ze(),Oe=le(String.raw`
*, *::before, *::after { box-sizing: border-box; }

:root {
  color-scheme: light dark;

  /* Kept in sync with the real element by the client script: the top bar grows
     when its contents wrap, and every sticky offset below depends on it. */
  --topbar-h: 54px;
  --main-pad: 28px;
}

${Cr}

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

${Ar}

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
}
`,!1);var Rr=110,Or=10,Ir=encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#7b42bc" d="M8 1l6 7-6 7-6-7z"/></svg>'),c=ot;function H(e,t,r){return`<span class="val ${r?"val-special":t}">${c(e)}</span>`}function kt(e){let t=e.kind==="add"?"dl-add":e.kind==="remove"?"dl-remove":"dl-update",r=e.beforeSensitive,n=e.unknown||e.afterSensitive,o=m=>({before:e.beforeSensitive?X:q(e.before,{pretty:!0,expand:m}),after:e.unknown?ye:e.afterSensitive?X:q(e.after,{pretty:!0,expand:m})}),a=o(!1),i=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",l=`<span class="dl-g">${c(se(e))}</span>`,s=`<span class="dl-p">${c(e.path)}</span>`;if(a.before.length+a.after.length<=Rr&&!a.before.includes(`
`)&&!a.after.includes(`
`)){let m;return e.kind==="add"?m=H(a.after,"val-after",n):e.kind==="remove"?m=H(a.before,"val-before",r):m=H(a.before,"val-before",r)+'<span class="arrow">\u2192</span>'+H(a.after,"val-after",n),`<div class="dl ${t}">${l}<div class="dl-body">${s}<span class="dl-eq">=</span>${m}${i}</div></div>`}let p=o(!0),f=[];return e.kind!=="add"&&f.push(H(`- ${p.before}`,"val-before",r)),e.kind!=="remove"&&f.push(H(`+ ${p.after}`,"val-after",n)),`<div class="dl ${t}">${l}<div class="dl-body">${s}${i}</div><pre>${f.join(`
`)}</pre></div>`}function _r(e){let t=[e.address,e.type,e.name,e.module,e.provider,e.action];for(let r of e.attrs.slice(0,80)){t.push(r.path);for(let n of[r.before,r.after])typeof n=="string"&&n.length<=60?t.push(n):(typeof n=="number"||typeof n=="boolean")&&t.push(String(n))}return t.join(" ").toLowerCase().slice(0,4e3)}function pe(e,t,r){let n=`${e}--${t.replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"")}`;if(!r.has(n))return r.add(n),n;for(let o=2;;o++){let a=`${n}-${o}`;if(!r.has(a))return r.add(a),a}}var Z=e=>`<span class="sr">${c(e)}</span>`;function Er(e){let t=e.module&&e.address.startsWith(`${e.module}.`)?`${e.module}.`:"",r=`<span class="addr-own">${c(e.address.slice(t.length))}</span>`;return`<span class="addr">${t?`<span class="addr-mod">${c(t)}</span>`:""}${r}</span>`}function Lr(e){let t=Re(e);if(t.length===0)return"";let r=t.slice(0,Ae).map(({path:o,forces:a})=>`<span class="chip${a?" chip-forces":""}">${c(o)}</span>`),n=t.length-Ae;return n>0&&r.push(`<span class="chip chip-more">+${n}${Z(" more")}</span>`),`<span class="chips">${r.join("")}</span>`}function Nr(e){let t=gt(e),r=[["update","~",t.update],["create","+",t.add],["delete","-",t.remove]].filter(([,,n])=>n>0).map(([n,o,a])=>`<span class="c-${n}">${o}${a}</span>`);return r.length===0?"":`<span class="acnt">${r.join("")}</span>`}function Ne(e,t,r,n=!1){let o=[];ht(e)&&o.push('<span class="flag flag-forces">forces replacement</span>'),e.action==="replace"&&o.push(`<span class="flag flag-replace">${e.createBeforeDestroy?"create before destroy":"destroy then create"}</span>`),e.importId&&o.push(`<span class="flag flag-import">import ${c(e.importId)}</span>`),e.previousAddress&&o.push(`<span class="flag flag-move">moved from ${c(e.previousAddress)}</span>`),e.deposed&&o.push('<span class="flag flag-replace">deposed</span>');let a=ae(e.actionReason),i=a?`<p class="reason">${c(a)}</p>`:"",l=e.attrs.map(kt).join(""),s=[];return e.unchangedCount>0&&s.push(`<div class="hidden-note"># (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)</div>`),e.attrsTruncated&&s.push('<div class="hidden-note"># attribute list truncated \u2014 see the full plan output</div>'),e.attrs.length===0&&e.unchangedCount===0&&s.push('<div class="hidden-note"># no attribute level diff available</div>'),[`<details class="res res-${e.action}" id="${c(t)}" data-action="${c(e.action)}" data-search="${c(_r(e))}"${r?" open":""}>`,"<summary>",'<span class="chev">\u25B6</span>',`<span class="tag tag-${e.action}">${c(R[e.action])} ${c(xe[e.action])}</span>`,Er(e),Lr(e),o.join(""),Nr(e),n?`<span class="kind">${c(e.provider)}${e.provider&&e.type?" \xB7 ":""}${c(e.type)}</span>`:"","</summary>",`<div class="res-body">${i}${l}${s.join("")}`,`<button type="button" class="icon-btn anchor-btn js-anchor" data-anchor="${c(t)}">link</button>`,"</div>","</details>"].join("")}function Pr(e){let t;return e.redacted?t='<span class="val val-special">(withheld \u2014 the key name looks like a credential)</span>':e.references&&e.references.length>0?t=`<span class="val val-special">from ${c(e.references.join(", "))}</span>`:e.computed?t='<span class="val val-special">(set by an expression or a nested block)</span>':t=`<span class="val val-only">${c(q(e.value,{maxLength:200}))}</span>`,`<div class="ps"><span class="ps-k">${c(e.name)}</span><span class="dl-eq">=</span>${t}</div>`}function Ur(e){let t=[];e.alias&&t.push(`<span class="prov-badge alias">alias ${c(e.alias)}</span>`),e.module&&t.push(`<span class="prov-badge">${c(e.module)}</span>`),e.versionConstraint&&t.push(`<span class="prov-badge">${c(e.versionConstraint)}</span>`),e.inferred&&t.push('<span class="prov-badge">inferred</span>');let r=e.resourceCount===0?"no resources":`${e.resourceCount} resource${e.resourceCount===1?"":"s"}`+(e.changeCount>0?` \xB7 ${e.changeCount} changing`:" \xB7 unchanged"),n=e.settings.length>0?`<div class="prov-settings">${e.settings.map(Pr).join("")}</div>`:'<div class="prov-none">No configuration in the provider block.</div>';return['<div class="prov">',`<div class="prov-head"><span class="prov-name">${c(e.label)}</span>`,t.join(""),`<span class="prov-count">${c(r)}</span></div>`,e.fullName?`<div class="prov-source">${c(e.fullName)}</div>`:"",n,"</div>"].join("")}function jr(e){let t=e.providers??[];return t.length===0?'<div class="empty"><div class="big">\u2205</div><div>This plan declares no providers.</div></div>':(t.some(o=>o.inferred)?'<p class="prov-note">This plan carries no configuration block, so the list was reconstructed from the resources: aliases and provider settings are unavailable.</p>':`<p class="prov-note">Read from the plan's provider blocks. A root can configure several providers, aliased or not, across different clouds \u2014 region and cloud are properties of these blocks, never of the directory.</p>`)+t.map(Ur).join("")}function Mr(e){return`<div class="stats">${L.filter(r=>r!=="read"||e.read>0).map(r=>{let n=e[r];return[`<div class="stat stat-${r}${n===0?" is-zero":""}">`,`<span class="glyph">${c(R[r])}</span>`,`<b>${n}</b>`,`<span>${c(z[r])}</span>`,"</div>"].join("")}).join("")}</div>`}var zr=[["module","Module \u203A type"],["type","Type"],["action","Action"],["flat","Flat"]],qr=[["modules","Modules"],["types","Types"],["resources","Resources"],["attributes","Attributes"]];function vt(e,t,r,n){let o=r.map(([a,i])=>`<button type="button" ${t}="${a}" aria-pressed="${a===n}">${c(i)}</button>`).join("");return`<span class="seg-wrap"><span class="seg-label" aria-hidden="true">${c(e)}</span><span class="seg" role="group" aria-label="${c(e)}">${o}</span></span>`}function Hr(e,t){let r=new Set(t.map(o=>o.action));return['<div class="toolbar">','<input type="search" class="search" placeholder="Filter by address, type or attribute\u2026" aria-label="Filter resources">',`<div class="pills">${L.filter(o=>e[o]>0&&r.has(o)).map(o=>`<button type="button" class="pill" data-filter="${o}" aria-pressed="false">${c(xe[o])}<span class="n">${e[o]}</span></button>`).join("")}</div>`,'<button type="button" class="icon-btn js-expand" data-state="closed">Expand all</button>','<div class="views">',vt("Group by","data-group",zr,"module"),vt("Expand to","data-level",qr,""),"</div>","</div>"].join("")}function Dr(e){let t=Se.filter(r=>e[r]>0).map(r=>`<span class="c-${r}">${c(R[r])}${e[r]}${Z(` ${z[r]}`)}</span>`);return t.length===0?"":`<span class="mini">${t.join("")}</span>`}function wt(e,t,r,n){return['<summary class="grp-sum">','<span class="chev">\u25B6</span>',`<span class="grp-name">${c(e)}</span>`,`<span class="badge">${t}${Z(t===1?" resource":" resources")}</span>`,Dr(r),n?`<span class="hint">${c(n)}</span>`:"","</summary>"].join("")}function Fr(e){let t=e.members.map(n=>Ne(n.res,n.anchor,n.open)).join(""),r=e.typeHint===void 0?"":` data-type-hint="${c(e.typeHint)}"`;return[`<details class="grp grp-type" id="${c(e.id)}" data-type="${c(e.type)}"${r}${e.open?" open":""}>`,wt(e.type,e.members.length,e.tally,e.hint),`<div class="grp-body">${t}</div>`,"</details>"].join("")}function Gr(e){return[`<details class="grp grp-mod" id="${c(e.id)}"${e.open?" open":""}>`,wt(de(e.module),e.size,e.tally,""),`<div class="grp-body">${e.types.map(Fr).join("")}</div>`,"</details>"].join("")}function Br(e){return Q(e.map(t=>({module:t.res.module,p:t}))).map(([t,r])=>{let n=r.map(({p:o})=>Ne(o.res,o.anchor,o.open,!0)).join("");return`<div class="module" data-module="${c(t)}"><h3>${c(de(t))}</h3>${n}</div>`}).join("")}function Wr(e){if(e.length===0)return"";let t=e.map(r=>{let n={path:r.name,segments:[r.name],kind:r.action==="create"?"add":r.action==="delete"?"remove":"update",before:r.before,after:r.after,beforeSensitive:r.sensitive,afterSensitive:r.sensitive,unknown:r.unknown,forcesReplacement:!1};return kt(n)}).join("");return`<section class="block"><h2>Output changes (${e.length})</h2>${t}</section>`}function Kr(e){if(e.length===0)return"";let t=e.map(r=>Ne(r.res,r.anchor,!1,!0)).join("");return['<section class="block">',`<h2>Drift detected outside terraform (${e.length})</h2>`,`<div class="module">${t}</div>`,"</section>"].join("")}function Vr(e){return e.length<=1?e.join(""):`${e.slice(0,-1).join(", ")} and ${e[e.length-1]}`}function Jr(e,t){if(T(e.counts)===0&&e.resources.length===0){let r=[["outputs",e.outputs.length],["drift",e.drift.length],["data-reads",Pe(e)]].filter(([,o])=>o>0).map(([o,a])=>`${Tt[o]} (${a})`),n=r.length===0?"No changes. Infrastructure matches the configuration.":`No resource changes. See ${Vr(r)}.`;return`<div class="empty"><div class="big">\u2713</div><div>${c(n)}</div></div>`}return Hr(e.counts,e.resources)+`<div class="tree">${t.groups.map(Gr).join("")}</div><div class="no-results">No resources match the current filter.</div>`}function Pe(e){let t=(e.dataReads??[]).length;return t===0?0:Math.max(t,e.counts.read)}function Yr(e,t){let r=e.counts.read>t.length?`<div class="banner">Showing ${t.length} of ${e.counts.read} data source reads. Raise <code>max-resources</code> to see the rest.</div>`:"";return['<section class="block">',`<h2>Data source reads (${t.length})</h2>`,'<p class="panel-note">Data sources terraform will read when this plan is applied. Reading a data source changes no infrastructure.</p>',r,Br(t),"</section>"].join("")}function Xr(e,t){let r=e.resources.filter(d=>ce(d.action)).length,n=r>0&&r<=Or,o=e.resources.map((d,p)=>({module:d.module,res:d,index:p})),a=Q(o).flatMap(([,d])=>d.map(({res:p,index:f})=>({res:p,index:f,anchor:pe(e.slug,p.address,t),open:n&&ce(p.action)}))),i=e.drift.map((d,p)=>({res:d,index:p,anchor:pe(`${e.slug}-drift`,d.address,t),open:!1})),l=(e.dataReads??[]).map((d,p)=>({module:d.module,res:d,index:p})),s=Pe(e)===0?[]:Q(l).flatMap(([,d])=>d.map(({res:p,index:f})=>({res:p,index:f,anchor:pe(e.slug,p.address,t),open:!1})));return{changes:a,drift:i,reads:s}}function Qr(e,t){return e.map(n=>Xr(n,t)).map((n,o)=>{let a=e[o].slug;return{...n,groups:bt(n.changes,i=>pe(a,i,t))}})}var Ie=3;function Zr(e,t,r){return`#${encodeURIComponent(e)}/${t}/${encodeURIComponent(r)}`}function en(e,t){let r=e.counts.delete+e.counts.replace;if(r===0)return"";let n=t.filter(a=>ce(a.res.action)).sort((a,i)=>a.index-i.index),o=n.slice(0,Ie).map(a=>`<a class="risk-link js-jump" href="${c(Zr(e.slug,"changes",a.anchor))}">${c(a.res.address)}</a>`);return n.length>Ie&&o.push(`<span class="risk-more">+${n.length-Ie} more</span>`),['<div class="banner danger risk">',`<div class="risk-text"><strong>${r} resource(s) will be destroyed or replaced.</strong> Review the highlighted entries before approving.</div>`,o.length>0?`<div class="risk-list">${o.join('<span class="risk-sep" aria-hidden="true">\xB7</span>')}</div>`:"",n.length>0?`<button type="button" class="icon-btn risk-only js-only-risky">Show only these ${n.length}</button>`:"","</div>"].join("")}function tn(e){return["replace","delete"].filter(t=>e[t]>0).map(t=>`<span class="ol-mark c-${t}">${c(R[t])}${e[t]}${Z(` ${z[t]}`)}</span>`).join("")}function yt(e,t,r,n){return`<button type="button" class="ol-link" data-target="${c(e)}"><span class="ol-name">${c(t)}</span>${tn(n)}<span class="ol-n">${r}${Z(r===1?" resource":" resources")}</span></button>`}function rn(e,t,r){if(t.length===0)return"";let n=t.map(o=>{let a=de(o.module),i=o.types.map(l=>`<li>${yt(l.id,l.type,l.members.length,l.tally)}</li>`).join("");return['<li class="ol-mod">','<div class="ol-row">',`<button type="button" class="ol-toggle" aria-expanded="${o.open}" aria-label="Types in ${c(a)}"><span class="chev">\u25B6</span></button>`,yt(o.id,a,o.size,o.tally),"</div>",`<ul class="ol-types"${o.open?"":" hidden"}>${i}</ul>`,"</li>"].join("")}).join("");return`<nav class="outline" data-ws="${c(e.slug)}" aria-label="Outline"${r?"":" hidden"}><ul>${n}</ul></nav>`}var $t=["changes","outputs","drift","modules","data-reads","providers"],Tt={changes:"Changes",outputs:"Outputs",drift:"Drift",modules:"Modules","data-reads":"Data reads",providers:"Providers"},_e=(e,t)=>`${e}--tab-${t}`,Ee=(e,t)=>`${e}--panel-${t}`,Le="main",nn=["ws-picker","skin-select","theme-toggle",Le];function on(e){let t=new Set(nn);for(let r of e)for(let n of $t)t.add(_e(r.slug,n)),t.add(Ee(r.slug,n));return t}function an(e,t){let r=[];e.directory&&r.push(`<span>dir <code>${c(e.directory)}</code></span>`),e.workspace&&r.push(`<span>workspace <code>${c(e.workspace)}</code></span>`),r.push(`<span>terraform <code>${c(e.terraformVersion)}</code></span>`),r.push(`<span>generated <code>${c(e.generatedAt)}</code></span>`);let n=[];e.errored&&n.push('<div class="banner danger"><strong>This plan errored.</strong> Terraform could not complete planning, so the changes below may be incomplete.</div>'),n.push(en(e,t.changes)),e.resourcesTruncated&&n.push(`<div class="banner">Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources. Raise <code>max-resources</code> to see the rest.</div>`);let o={changes:{count:T(e.counts),render:()=>Jr(e,t)},outputs:{count:e.outputs.length,render:()=>Wr(e.outputs)},drift:{count:e.drift.length,render:()=>Kr(t.drift)},modules:{count:0,render:()=>""},"data-reads":{count:Pe(e),render:()=>Yr(e,t.reads)},providers:{count:(e.providers??[]).length,render:()=>jr(e)}},a=$t.filter(s=>s==="changes"||o[s].count>0),i=a.map(s=>{let d=s==="changes";return`<button type="button" class="tab" role="tab" id="${c(_e(e.slug,s))}" data-tab="${s}" aria-controls="${c(Ee(e.slug,s))}" aria-selected="${d}" tabindex="${d?0:-1}">${c(Tt[s])}<span class="tab-sep"> </span><span class="n">${o[s].count}</span></button>`}).join(""),l=a.map(s=>`<div class="tabpanel" role="tabpanel" id="${c(Ee(e.slug,s))}" aria-labelledby="${c(_e(e.slug,s))}" data-panel="${s}" tabindex="0"${s==="changes"?"":" hidden"}>${o[s].render()}</div>`).join("");return[`<section class="ws" data-ws="${c(e.slug)}" data-filter="all" hidden>`,`<div class="ws-head"><h1>${c(e.label)}</h1><div class="sub">${r.join("")}</div></div>`,Mr(e.counts),n.join(""),`<div class="tabs" role="tablist" aria-label="Plan sections">${i}</div>`,l,"</section>"].join("")}function sn(e){return['<div class="ws-picker-wrap">','<label for="ws-picker">Workspace</label>',`<select class="ws-picker" id="ws-picker">${e.map(r=>`<option value="${c(r.slug)}">${c(r.label)} \u2014 ${c(C(r.counts))}</option>`).join("")}</select>`,"</div>"].join("")}function ln(e,t){let r=e.map((o,a)=>rn(o,t[a]?.groups??[],a===0)).join("");return r===""?"":[`<div class="outline-box"${(t[0]?.groups.length??0)===0?" hidden":""}>`,'<div class="ol-head"><h2>Outline</h2><span class="ol-sub">module \u203A type</span></div>','<input type="search" class="ol-filter" placeholder="Filter outline\u2026" aria-label="Filter outline">',r,'<p class="ol-note">Red and purple counts mark groups that destroy or replace.</p>',"</div>"].join("")}function cn(e,t){let r=ln(e,t);if(e.length<2)return r===""?"<div></div>":`<aside class="sidebar">${r}</aside>`;let n=e.map(o=>{let a=["create","update","replace","delete"].map(i=>{let l=o.counts[i];return`<span class="${l===0?"zero":`c-${i}`}">${c(R[i])}${l}</span>`}).join("");return[`<button type="button" class="ws-link" data-ws="${c(o.slug)}">`,`<span class="name">${c(o.label)}</span>`,o.directory?`<span class="dir">${c(o.directory)}</span>`:"",`<span class="mini">${a}</span>`,"</button>"].join("")}).join("");return`<aside class="sidebar"><h2>Workspaces (${e.length})</h2><nav aria-label="Workspaces">${n}</nav>${r}</aside>`}function dn(e){let t=e.meta,r=[];if(t.repo&&r.push(`<span>${c(t.repo)}</span>`),t.prNumber){let o=t.repo?x(`https://github.com/${t.repo}/pull/${t.prNumber}`):void 0,a=`#${t.prNumber}`;r.push(o?`<a href="${c(o)}" rel="noopener noreferrer">${c(a)}</a>`:`<span>${c(a)}</span>`)}t.sha&&r.push(`<code>${c(t.sha.slice(0,7))}</code>`);let n=x(t.runUrl);return n&&r.push(`<a href="${c(n)}" rel="noopener noreferrer">workflow run</a>`),`<div class="meta">${r.join("")}</div>`}function xt(e){return`'sha256-${Sr("sha256").update(e,"utf8").digest("base64")}'`}var pn=["default-src 'none'",`script-src ${xt(Ce)}`,`style-src ${xt(Oe)}`,"img-src data:","base-uri 'none'","form-action 'none'"].join("; ");function Ct(e,t={}){let r=t.title??"Terraform plan",n=e.workspaces.length>1,o=t.theme??ne,a=on(e.workspaces),i=Qr(e.workspaces,a),l=Y.map(s=>`<option value="${c(s)}"${s===o?" selected":""}>${c(We[s])}</option>`).join("");return["<!doctype html>",`<html lang="en" data-theme="light" data-skin="${c(o)}">`,"<head>",'<meta charset="utf-8">',`<meta http-equiv="Content-Security-Policy" content="${c(pn)}">`,'<meta name="referrer" content="no-referrer">','<meta name="viewport" content="width=device-width, initial-scale=1">','<meta name="robots" content="noindex, nofollow">',`<title>${c(r)}</title>`,`<link rel="icon" href="data:image/svg+xml,${Ir}">`,`<style>${Oe}</style>`,"</head>","<body>",`<a class="skip-link" href="#${Le}">Skip to changes</a>`,'<header class="topbar">',`<div class="brand"><span class="mark">\u25C8</span><span>${c(r)}</span></div>`,dn(e),'<div class="spacer"></div>','<div class="controls">',`<select class="icon-btn" id="skin-select" aria-label="Colour theme">${l}</select>`,'<button type="button" class="icon-btn" id="theme-toggle">\u263E Dark</button>',"</div>","</header>",'<div class="app">',cn(e.workspaces,i),`<main id="${Le}" tabindex="-1">${n?sn(e.workspaces):""}${e.workspaces.map((s,d)=>an(s,i[d])).join("")}</main>`,"</div>",`<footer>Generated by <strong>tf-diff-viz</strong>${t.version?` ${c(t.version)}`:""} \xB7 ${c(e.generatedAt)} \xB7 sensitive values are redacted before this file is written.</footer>`,`<script>${Ce}</script>`,"</body>","</html>"].join(`
`)}var At=4096,un=2e4,fn=5e3,ue=2e3,gn=64,hn=["no-op","create","read","update","delete","replace","forget"],mn=["add","remove","update"],D=class extends Error{constructor(t){super(t),this.name="ModelError"}};function A(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}function h(e,t=""){return typeof e=="string"?e.slice(0,At):t}function k(e){return typeof e=="string"&&e!==""?e.slice(0,At):void 0}function F(e){return typeof e=="number"&&Number.isSafeInteger(e)&&e>=0?e:0}function N(e,t){return Array.isArray(e)?e.slice(0,t):[]}function St(e){return N(e,ue).filter(t=>typeof t=="string").map(t=>h(t))}function P(e,t=0){if(e!==void 0){if(e===null||typeof e=="string"||typeof e=="boolean")return e;if(typeof e=="number")return Number.isFinite(e)?e:null;if(t>=gn)return null;if(Array.isArray(e))return e.map(r=>P(r,t+1)??null);if(typeof e=="object"){let r=Object.create(null);for(let[n,o]of Object.entries(e))r[n]=P(o,t+1)??null;return{...r}}return null}}function Rt(e){return hn.includes(e)?e:"no-op"}function bn(e){let t=M();if(!A(e))return t;for(let r of Object.keys(t))t[r]=F(e[r]);return t}function vn(e,t){let r=bn(e),n=M();for(let o of t)for(let a of o)n[a.action]+=1;for(let o of L)r[o]=Math.max(r[o],n[o]);return r}function yn(e){if(A(e))return{path:h(e.path),segments:N(e.segments,256).filter(t=>typeof t=="string"||typeof t=="number"&&Number.isFinite(t)),kind:mn.includes(e.kind)?e.kind:"update",before:P(e.before),after:P(e.after),beforeSensitive:e.beforeSensitive===!0,afterSensitive:e.afterSensitive===!0,unknown:e.unknown===!0,forcesReplacement:e.forcesReplacement===!0}}function xn(e){if(!A(e)||typeof e.address!="string")return;let t=e.index,r=k(e.actionReason),n=k(e.importId),o=k(e.previousAddress),a=k(e.deposed);return{address:h(e.address),module:h(e.module),type:h(e.type),name:h(e.name),...typeof t=="string"||typeof t=="number"&&Number.isFinite(t)?{index:typeof t=="string"?h(t):t}:{},mode:e.mode==="data"?"data":"managed",provider:h(e.provider),action:Rt(e.action),...r?{actionReason:r}:{},createBeforeDestroy:e.createBeforeDestroy===!0,...n?{importId:n}:{},...o?{previousAddress:o}:{},...a?{deposed:a}:{},attrs:N(e.attrs,fn).map(yn).filter(i=>i!==void 0),unchangedCount:F(e.unchangedCount),forcesReplacementPaths:St(e.forcesReplacementPaths),attrsTruncated:e.attrsTruncated===!0}}function Ue(e){return N(e,un).map(xn).filter(t=>t!==void 0)}function kn(e){if(!(!A(e)||typeof e.name!="string"))return{name:h(e.name),action:Rt(e.action),before:P(e.before),after:P(e.after),sensitive:e.sensitive===!0,unknown:e.unknown===!0}}function wn(e){if(!A(e)||typeof e.name!="string")return;let t=e.redacted===!0,r=t?void 0:P(e.value),n=St(e.references);return{name:h(e.name),...r!==void 0?{value:r}:{},computed:e.computed===!0,redacted:t,...n.length>0?{references:n}:{}}}function $n(e){if(!A(e)||typeof e.name!="string")return;let t=k(e.alias),r=k(e.versionConstraint);return{key:h(e.key,h(e.name)),name:h(e.name),label:h(e.label,h(e.name)),...t?{alias:t}:{},fullName:h(e.fullName),...r?{versionConstraint:r}:{},module:h(e.module),settings:N(e.settings,ue).map(wn).filter(n=>n!==void 0),resourceCount:F(e.resourceCount),changeCount:F(e.changeCount),inferred:e.inferred===!0}}function Tn(e){if(!A(e))return{};let t={},r=k(e.repo);r&&/^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/.test(r)&&(t.repo=r);let n=k(e.sha);n&&/^[0-9a-f]{7,64}$/i.test(n)&&(t.sha=n);let o=k(e.ref);o&&(t.ref=o.slice(0,256));let a=e.prNumber;typeof a=="number"&&Number.isSafeInteger(a)&&a>0&&(t.prNumber=a);let i=k(e.runId);i&&/^[0-9]{1,20}$/.test(i)&&(t.runId=i);let l=x(e.runUrl);l&&(t.runUrl=l);let s=k(e.actor);return s&&(t.actor=s.slice(0,100)),t}function Ot(e){if(!A(e))throw new D("not a JSON object");if(typeof e.schema!="number"||!Number.isInteger(e.schema))throw new D("missing schema version");if(typeof e.label!="string"||e.label.trim()==="")throw new D("missing label");if(!Array.isArray(e.resources))throw new D("missing resources");let t=e.label.slice(0,200),r=k(e.directory),n=k(e.workspace),o=k(e.planTimestamp),a=x(e.reportUrl),i=e.resourcesTruncated,l=Ue(e.resources),s=Ue(e.dataReads);return{schema:e.schema,label:t,slug:rt(h(e.slug,t)),...r?{directory:r}:{},...n?{workspace:n}:{},terraformVersion:h(e.terraformVersion).slice(0,64),formatVersion:h(e.formatVersion).slice(0,64),...o?{planTimestamp:o.slice(0,64)}:{},generatedAt:h(e.generatedAt).slice(0,64),errored:e.errored===!0,counts:vn(e.counts,[l,s]),resources:l,dataReads:s,...e.dataReadsInMarkdown===!0?{dataReadsInMarkdown:!0}:{},drift:Ue(e.drift),outputs:N(e.outputs,ue).map(kn).filter(d=>d!==void 0),providers:N(e.providers,ue).map($n).filter(d=>d!==void 0),...a?{reportUrl:a}:{},meta:Tn(e.meta),...A(i)?{resourcesTruncated:{shown:F(i.shown),total:F(i.total)}}:{}}}function It(e,t){let r=x(t.replace(/[?#].*$/,"").replace(/\/+$/,""))?.replace(/\/+$/,"");for(let n of e)r?n.reportUrl=`${r}/index.html#${n.slug}`:delete n.reportUrl;return r}async function Cn(e){try{let t=await e.request("GET",["user"]);if(typeof t?.login=="string"&&t.login!==""){let r=t.login.toLowerCase();return n=>n.user?.login?.toLowerCase()===r}}catch{}return t=>t.user?.type==="Bot"}async function An(e){let{octokit:t,owner:r,repo:n,issueNumber:o,marker:a}=e,i=Te(a),l=await Cn(t),s=t.paginate(["repos",r,n,"issues",o,"comments"]);for await(let d of s)for(let p of d)if(!(typeof p.body!="string"||!p.body.includes(i))){if(!l(p)){E(`Ignoring comment ${p.id}: it carries the marker but was written by someone else.`);continue}return{id:p.id,url:p.html_url}}}async function _t(e){let{octokit:t,owner:r,repo:n,issueNumber:o,body:a,mode:i}=e;if(i==="none")return{action:"skipped"};let l=i==="new"?void 0:await An(e);if(l&&i==="upsert"){let d=await t.request("PATCH",["repos",r,n,"issues","comments",l.id],{body:{body:a}});return{id:d.id,url:d.html_url,action:"updated"}}if(l&&i==="recreate")try{await t.request("DELETE",["repos",r,n,"issues","comments",l.id])}catch(d){b(`Could not remove the previous comment: ${fe(d)}`)}let s=await t.request("POST",["repos",r,n,"issues",o,"comments"],{body:{body:a}});return{id:s.id,url:s.html_url,action:"created"}}function fe(e){return e instanceof Error?e.message:String(e)}async function Sn(e){let{octokit:t,owner:r,repo:n,headSha:o,name:a}=e;return(await t.request("GET",["repos",r,n,"commits",o,"check-runs"],{query:{check_name:a,per_page:100}})).check_runs?.[0]?.id}async function Et(e){let{octokit:t,owner:r,repo:n,headSha:o,name:a,conclusion:i,title:l,summary:s,text:d,detailsUrl:p}=e,f={title:l,summary:s,...d?{text:d}:{}},m={conclusion:i,status:"completed",completed_at:new Date().toISOString(),output:f,...p?{details_url:p}:{}},g=async()=>{let u=await t.request("POST",["repos",r,n,"check-runs"],{body:{...m,name:a,head_sha:o}});return{id:u.id,url:u.html_url??void 0,action:"created"}};try{let u=await Sn(e);if(u!==void 0)try{let y=await t.request("PATCH",["repos",r,n,"check-runs",u],{body:m});return{id:y.id,url:y.html_url??void 0,action:"updated"}}catch(y){return E(`Updating check run ${u} failed, creating a new one: ${fe(y)}`),await g()}return await g()}catch(u){let y=fe(u);return y.includes("Resource not accessible")?b(`Could not publish the check run "${a}". Grant \`checks: write\` to the job, or set \`check: false\`. Pull requests from forks cannot create checks with the default token; see the workflow_run recipe in the docs.`):b(`Could not publish the check run "${a}": ${y}`),{action:"failed"}}}import{readFileSync as Rn}from"node:fs";var ee;function Lt(){if(ee)return ee;ee={};let e=process.env.GITHUB_EVENT_PATH;if(e)try{let t=JSON.parse(Rn(e,"utf8"));typeof t=="object"&&t!==null&&!Array.isArray(t)&&(ee=t)}catch{}return ee}function Nt(){let e=Lt().pull_request;return typeof e=="object"&&e!==null?e:void 0}function On(){let e=Nt();if(e?.number)return e.number;let t=Lt().issue;if(t?.pull_request!==void 0&&t.number)return t.number}function In(){let e=process.env.GITHUB_REPOSITORY??"",[t,r,...n]=e.split("/");if(!t||!r||n.length>0)throw new Error("GITHUB_REPOSITORY is missing or malformed; this action must run inside a GitHub workflow.");return{owner:t,repo:r}}function Pt(e={}){let t=process.env.GITHUB_SERVER_URL||"https://github.com",{owner:r,repo:n}=In(),o=`${r}/${n}`,a=Nt(),i=process.env.GITHUB_RUN_ID,l={owner:r,repo:n,slug:o,headSha:e.headSha||a?.head?.sha||process.env.GITHUB_SHA||"",serverUrl:t},s=e.prNumber??On();s&&(l.prNumber=s);let d=a?.head?.ref||process.env.GITHUB_REF;d&&(l.ref=d),i&&(l.runId=i,l.runUrl=`${t}/${o}/actions/runs/${i}`);let p=process.env.GITHUB_ACTOR;return p&&(l.actor=p),l}function ge(e,t){let r=K(e).trim().toLowerCase();if(r==="")return t;if(["true","yes","on","1"].includes(r))return!0;if(["false","no","off","0"].includes(r))return!1;throw new Error(`Input "${e}" must be a boolean, got "${r}".`)}function Ut(e,t){let r=K(e).trim();if(r==="")return t;let n=Number(r);if(!Number.isFinite(n)||n<0)throw new Error(`Input "${e}" must be a non-negative number, got "${r}".`);return n}function w(e,t=""){let r=K(e).trim();return r===""?t:r}function jt(e="github-token"){let t=K(e).trim();return t===""?void 0:t}function G(e){return e instanceof Error?e.stack||e.message:String(e)}async function Mt(e){if(!process.env.GITHUB_STEP_SUMMARY){E("GITHUB_STEP_SUMMARY is not set; skipping the job summary.");return}try{ze(e)}catch(t){b(`Could not write the job summary: ${G(t)}`)}}var Ht=["upsert","recreate","new","none"];function Pn(e){let t=e.trim().toLowerCase();if(t==="")return"upsert";if(Ht.includes(t))return t;throw new Error(`Invalid comment value "${e}". Expected one of: ${Ht.join(", ")}.`)}function Un(e){return e.split(/[\n,]/).map(t=>t.trim()).filter(t=>t!=="")}var jn="tf-diff-viz.json",Mn=12,Dt=64*1024*1024;async function Ft(e,t){if(t>Mn)return[];let r=await En(e,{withFileTypes:!0}).catch(()=>[]),n=[];for(let o of r){let a=te(e,o.name);o.isDirectory()?n.push(...await Ft(a,t+1)):o.isFile()&&o.name===jn&&n.push(a)}return n}async function zn(e){let t=(await Ft(e,0)).sort();_(`Found ${t.length} plan model(s) under ${e}.`);let r=[];for(let o of t)try{let{size:a}=await Nn(o);if(a>Dt){b(`Skipping ${o}: larger than ${Dt} bytes.`);continue}let i=Ot(JSON.parse(await Ln(o,"utf8")));if(i.schema>2){b(`Skipping ${o}: it was written by a newer tf-diff-viz (schema ${i.schema} > ${2}). Use the same action version for the report and aggregate steps.`);continue}r.push(i)}catch(a){b(`Skipping ${o}: ${G(a)}`)}r.sort((o,a)=>o.label.localeCompare(a.label));let n=new Set;for(let o of r)o.slug=nt(o.slug,n);return r}async function qn(){let e=qt(w("reports-dir","tf-diff-viz-reports")),t=qt(w("out-dir","tf-diff-viz-site")),r=w("title","Terraform plan"),n=Ke(w("theme")),o=w("marker",$e),a=De(w("fail-on")),i=Pn(w("comment")),l=w("base-url"),s=Pt({prNumber:Ut("pr-number",0)||void 0,headSha:w("head-sha")||void 0}),d=await zn(e),p=It(d,l);l&&!p&&b("Ignoring base-url: it must be an http(s) URL without credentials. Report links are omitted.");let f=Un(w("expected-workspaces")),m=new Set(d.map($=>$.label)),g=f.filter($=>!m.has($));g.length>0&&b(`No plan model was found for: ${g.join(", ")}.`);let u={schema:2,generatedAt:new Date().toISOString(),workspaces:d,counts:d.reduce(($,I)=>qe($,I.counts),M()),meta:{repo:s.slug,sha:s.headSha,...s.ref?{ref:s.ref}:{},...s.prNumber?{prNumber:s.prNumber}:{},...s.runId?{runId:s.runId}:{},...s.runUrl?{runUrl:s.runUrl}:{}}};_(`Aggregated ${d.length} workspace(s): ${C(u.counts)}.`);let y={title:r,marker:o,...s.runUrl?{runUrl:s.runUrl}:{},...g.length>0?{missingWorkspaces:g}:{}};await _n(t,{recursive:!0}),await zt(te(t,"index.html"),Ct(u,{title:r,theme:n}),"utf8"),await zt(te(t,"tf-diff-viz.json"),`${JSON.stringify(u,null,2)}
`,"utf8"),_(`Wrote ${te(t,"index.html")}`),ge("job-summary",!0)&&await Mt(pt(u,y));let B=d.some($=>$.errored),W=B||g.length>0,O=Fe(u.counts,B,a);O.conclusion==="success"&&g.length>0&&a!=="none"&&(O={conclusion:"failure",reason:`No plan was reported for: ${g.join(", ")}. Those jobs most likely failed.`});let re=jt();if(i!=="none")if(!s.prNumber)_("Not running against a pull request; skipping the comment.");else if(!re)b("No `github-token` provided; skipping the pull request comment.");else{let{body:$,level:I}=ie(u,y);I!=="full"&&_(`The full diff did not fit in a comment, posted at "${I}" detail instead. Publish the HTML report or read the job summary for everything.`);try{let U=await _t({octokit:ve(re),owner:s.owner,repo:s.repo,issueNumber:s.prNumber,marker:o,body:$,mode:i});U.url&&(_(`Comment ${U.action}: ${U.url}`),v("comment-url",U.url))}catch(U){b(`Could not post the pull request comment: ${G(U)}. The job needs \`pull-requests: write\`.`)}}if(ge("check",!0)&&re){let $=W?`Plan errored \u2014 ${C(u.counts)}`:C(u.counts),I=await Et({octokit:ve(re),owner:s.owner,repo:s.repo,headSha:s.headSha,name:w("check-name","terraform plan"),conclusion:O.conclusion,title:$,summary:ie(u,{...y,includeMarker:!1,maxLength:it-512}).body,detailsUrl:p?`${p}/index.html`:s.runUrl||""});I.url&&v("check-url",I.url)}v("workspaces",d.length),v("create",u.counts.create),v("update",u.counts.update),v("delete",u.counts.delete),v("replace",u.counts.replace),v("total",T(u.counts)),v("destructive",S(u.counts)),v("has-changes",T(u.counts)>0),v("missing",g.join(",")),v("summary",C(u.counts)),v("out-dir",t),v("report-file",te(t,"index.html")),O.conclusion==="failure"&&ge("fail-step",!0)?me(O.reason):O.conclusion==="failure"&&b(O.reason)}qn().catch(e=>{me(G(e))});
