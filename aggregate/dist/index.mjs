import{randomUUID as _a}from"node:crypto";import{appendFileSync as Gr}from"node:fs";import{EOL as qe}from"node:os";function ja(e){return e.replace(/%/g,"%25").replace(/\r/g,"%0D").replace(/\n/g,"%0A")}function La(e){return e.replace(/^[ \t]*::/gm,t=>` ${t}`)}function Ut(e,t){process.stdout.write(`::${e}::${ja(t)}${qe}`)}function Ze(e,t={}){let r=(process.env[`INPUT_${e.replace(/ /g,"_").toUpperCase()}`]??"").trim();if(t.required&&r==="")throw new Error(`Input required and not supplied: ${e}`);return r}function Ie(e){process.stdout.write(La(e)+qe)}function Ne(e){Ut("debug",e)}function K(e){Ut("warning",e)}function Ia(e){Ut("error",e)}function Bt(e){process.exitCode=1,Ia(e)}function Na(e,t,r){let n=`tfdv_${_a()}`;if(t.includes(n)||r.includes(n))throw new Error("Refusing to write a value that contains the output delimiter.");if(/[\r\n]/.test(t))throw new Error(`Invalid output name: ${JSON.stringify(t)}`);Gr(e,`${t}<<${n}${qe}${r}${qe}${n}${qe}`,"utf8")}function J(e,t){let r=process.env.GITHUB_OUTPUT;if(!r){Ne(`GITHUB_OUTPUT is not set; dropping output "${e}".`);return}let n=typeof t=="string"?t:t==null?"":JSON.stringify(t);Na(r,e,n)}function Yr(e){let t=process.env.GITHUB_STEP_SUMMARY;if(!t)throw new Error("GITHUB_STEP_SUMMARY is not set.");Gr(t,e.endsWith(`
`)?e:`${e}${qe}`,"utf8")}var Pa="https://api.github.com",Ma="2022-11-28";var tt=class extends Error{constructor(r,n){super(r);this.status=n;this.name="GitHubApiError"}status};function Da(e){let t;try{t=new URL(e)}catch{throw new Error(`GITHUB_API_URL is not a valid URL: ${e}`)}let r=t.hostname==="localhost"||t.hostname==="127.0.0.1";if(t.protocol!=="https:"&&!(t.protocol==="http:"&&r))throw new Error(`Refusing to send a token to a non-HTTPS API URL: ${t.origin}`);if(t.username||t.password)throw new Error("GITHUB_API_URL must not contain credentials.");return`${t.origin}${t.pathname.replace(/\/+$/,"")}`}var zt=class{#e;#t;constructor(t,r=process.env.GITHUB_API_URL||Pa){if(/[\r\n]/.test(t))throw new Error("The GitHub token contains a line break.");this.#e=t,this.#t=Da(r)}async request(t,r,n={}){let o=r.map(c=>encodeURIComponent(String(c))).join("/"),a=new URL(`${this.#t}/${o}`);for(let[c,u]of Object.entries(n.query??{}))u!==void 0&&a.searchParams.set(c,String(u));let i={accept:"application/vnd.github+json",authorization:`Bearer ${this.#e}`,"user-agent":"tf-diff-viz","x-github-api-version":Ma},s={method:t,headers:i,redirect:"error",signal:AbortSignal.timeout(3e4)};n.body!==void 0&&(i["content-type"]="application/json",s.body=JSON.stringify(n.body));let l;try{l=await fetch(a,s)}catch(c){let u=c instanceof Error?c.message:String(c);throw new tt(`${t} /${o} failed: ${u}`,0)}let d=await l.text();if(!l.ok){let c=l.statusText;try{let u=JSON.parse(d);typeof u.message=="string"&&(c=u.message)}catch{}throw new tt(`${t} /${o} returned ${l.status}: ${c}`,l.status)}if(d!=="")try{return JSON.parse(d)}catch{throw new tt(`${t} /${o} returned a body that is not JSON.`,l.status)}}async*paginate(t,r={},n=100){for(let o=1;o<=100;o++){let a=await this.request("GET",t,{query:{...r,per_page:n,page:o}});if(!Array.isArray(a)||(yield a,a.length<n))return}}};function Ht(e){return new zt(e)}import{mkdir as cd,readdir as ud,readFile as pd,stat as fd,writeFile as Aa}from"node:fs/promises";import{join as gt,resolve as Sa}from"node:path";var Pe=["create","update","replace","delete","forget","read"],qt=["touched","untouched","unplanned","deleted-create","deleted-unplanned","planned-other","incomplete","cut","other"];function Fe(){return{create:0,update:0,replace:0,delete:0,forget:0,read:0,"no-op":0}}function Xr(e,t){let r=Fe();for(let n of Object.keys(r))r[n]=e[n]+t[n];return r}function ce(e){return e.create+e.update+e.replace+e.delete+e.forget}function Ae(e){return e.delete+e.replace}var Qr=["none","error","destroy","changes"];function Zr(e){let t=(e??"").trim().toLowerCase();if(t==="")return"error";if(Qr.includes(t))return t;throw new Error(`Invalid fail-on value "${e}". Expected one of: ${Qr.join(", ")}.`)}function en(e,t,r){if(r==="none")return{conclusion:"success",reason:"fail-on is set to none, so this check never fails."};if(t)return{conclusion:"failure",reason:"Terraform reported an error while planning."};let n=Ae(e),o=ce(e);return r==="destroy"&&n>0?{conclusion:"failure",reason:`${n} resource(s) would be destroyed or replaced and fail-on is set to destroy.`}:r==="changes"&&o>0?{conclusion:"failure",reason:`${o} resource(s) would change and fail-on is set to changes.`}:{conclusion:"success",reason:"No condition matched the configured fail-on policy."}}import{createHash as Ki}from"node:crypto";import{createHash as tn}from"node:crypto";var Vt="tf-diff-viz:review:",Ua=/^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/,Ba=/^[0-9a-f]{7,64}$/i,za=/^[A-Za-z0-9._-]{1,100}$/,rn=16;function Ft(e){return tn("sha256").update(e,"utf8").digest("hex").slice(0,rn)}function nn(e){return Ft(JSON.stringify(e))}function on(e){let t=tn("sha256");for(let r of e)t.update(JSON.stringify(r)??"null","utf8");return t.digest("hex").slice(0,rn)}function an(e,t,r){let n=typeof e.repo=="string"&&Ua.test(e.repo)&&typeof e.sha=="string"&&Ba.test(e.sha),o=n?e.repo:"~",a=n?e.sha.toLowerCase():`~${Ft(r())}`,i=za.test(t)?t:`~${Ft(t)}`;return`${Vt}${o}:${a}:${i}`}var rt=["terraform","github","aws"],mt="terraform",dn={terraform:"Terraform",github:"GitHub",aws:"AWS"};function cn(e){let t=(e??"").trim().toLowerCase();if(t==="")return mt;if(rt.includes(t))return t;throw new Error(`Invalid theme "${e}". Expected one of: ${rt.join(", ")}.`)}var un='ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',pn='-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif',fn={"font-ui":pn,"font-mono":un,bg:"#ffffff","bg-sunken":"#fafafa",surface:"#ffffff","surface-alt":"#f1f2f3",border:"#dedfe3","border-strong":"#b1b2b7",text:"#0c0c0e","text-muted":"#3b3d45","text-faint":"#656a76",accent:"#1060ff","accent-contrast":"#ffffff",focus:"#1060ff",link:"#1060ff",create:"#00781e",update:"#9e4b00",delete:"#c00005",replace:"#911ced",read:"#0c56e9",forget:"#656a76","create-bg":"#f2fbf6",ok:"#00781e","ok-bg":"#f2fbf6","update-bg":"#fff9e8","delete-bg":"#fff5f5","replace-bg":"#f9f2ff","read-bg":"#f2f8ff","forget-bg":"#f1f2f3","topbar-bg":"#0c0c0e","topbar-text":"#efeff1","topbar-muted":"#b2b6bd","topbar-border":"#3b3d45","topbar-link":"#8ac5ff",mark:"#a067da",shadow:"0 1px 1px rgba(101, 106, 118, 0.05), 0 2px 2px rgba(101, 106, 118, 0.05)",radius:"6px","radius-sm":"5px","radius-btn":"5px"},Ha={...fn,bg:"#15181e","bg-sunken":"#0d0e12",surface:"#15181e","surface-alt":"#1e2128",border:"#373a42","border-strong":"#656a76",text:"#efeff1","text-muted":"#c2c5cb","text-faint":"#8c909c",accent:"#2b89ff","accent-contrast":"#0d0e12",focus:"#2b89ff",link:"#6aa9ff",create:"#4cc45a",update:"#f0a030",delete:"#ff6b70",replace:"#c18bff",read:"#6aa9ff",forget:"#8c909c","create-bg":"rgba(76, 196, 90, 0.12)",ok:"#4cc45a","ok-bg":"rgba(76, 196, 90, 0.06)","update-bg":"rgba(240, 160, 48, 0.12)","delete-bg":"rgba(255, 107, 112, 0.12)","replace-bg":"rgba(193, 139, 255, 0.12)","read-bg":"rgba(106, 169, 255, 0.12)","forget-bg":"rgba(140, 144, 156, 0.16)","topbar-bg":"#000000","topbar-border":"#373a42","topbar-link":"#6aa9ff",shadow:"0 1px 2px rgba(0, 0, 0, 0.5)"},hn={"font-ui":pn,"font-mono":un,bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f6f8fa",border:"#d1d9e0","border-strong":"#818b98",text:"#1f2328","text-muted":"#59636e","text-faint":"#6e7781",accent:"#0969da","accent-contrast":"#ffffff",focus:"#0969da",link:"#0969da",create:"#1a7f37",update:"#9a6700",delete:"#d1242f",replace:"#8250df",read:"#0969da",forget:"#59636e","create-bg":"#dafbe1",ok:"#1a7f37","ok-bg":"#dafbe1","update-bg":"#fff8c5","delete-bg":"#ffebe9","replace-bg":"#fbefff","read-bg":"#ddf4ff","forget-bg":"#f6f8fa","topbar-bg":"#f6f8fa","topbar-text":"#1f2328","topbar-muted":"#59636e","topbar-border":"#d1d9e0","topbar-link":"#0969da",mark:"#1f2328",shadow:"0 1px 0 rgba(31, 35, 40, 0.04)",radius:"6px","radius-sm":"6px","radius-btn":"6px"},qa={...hn,bg:"#0d1117","bg-sunken":"#0d1117",surface:"#0d1117","surface-alt":"#151b23",border:"#3d444d","border-strong":"#656c76",text:"#f0f6fc","text-muted":"#9198a1","text-faint":"#7d8590",accent:"#4493f8",focus:"#1f6feb",link:"#4493f8",create:"#3fb950",update:"#d29922",delete:"#f85149",replace:"#ab7df8",read:"#4493f8",forget:"#9198a1","create-bg":"rgba(46, 160, 67, 0.15)",ok:"#3fb950","ok-bg":"rgba(46, 160, 67, 0.15)","update-bg":"rgba(187, 128, 9, 0.15)","delete-bg":"rgba(248, 81, 73, 0.15)","replace-bg":"rgba(171, 125, 248, 0.15)","read-bg":"rgba(56, 139, 253, 0.15)","forget-bg":"rgba(101, 108, 118, 0.2)","topbar-bg":"#010409","topbar-text":"#f0f6fc","topbar-muted":"#9198a1","topbar-border":"#3d444d","topbar-link":"#4493f8",mark:"#f0f6fc",shadow:"0 0 0 transparent"},gn={"font-ui":'"Amazon Ember", "Open Sans", "Helvetica Neue", Roboto, Arial, sans-serif',"font-mono":'Monaco, Menlo, Consolas, "Courier Prime", Courier, "Courier New", monospace',bg:"#ffffff","bg-sunken":"#ffffff",surface:"#ffffff","surface-alt":"#f9f9fa",border:"#c6c6cd","border-strong":"#8c8c94",text:"#0f141a","text-muted":"#424650","text-faint":"#656871",accent:"#006ce0","accent-contrast":"#ffffff",focus:"#006ce0",link:"#006ce0",create:"#00802f",update:"#855900",delete:"#db0000",replace:"#7300e5",read:"#006ce0",forget:"#656871","create-bg":"#effff1",ok:"#00802f","ok-bg":"#effff1","update-bg":"#fffef0","delete-bg":"#fff5f5","replace-bg":"#f7f0ff","read-bg":"#f0fbff","forget-bg":"#f3f3f7","topbar-bg":"#161d26","topbar-text":"#dedee3","topbar-muted":"#a4a4ad","topbar-border":"#424650","topbar-link":"#75cfff",mark:"#ff9900",shadow:"0 0 0 transparent",radius:"16px","radius-sm":"8px","radius-btn":"20px"},Fa={...gn,bg:"#161d26","bg-sunken":"#161d26",surface:"#161d26","surface-alt":"#1b232d",border:"#424650","border-strong":"#656871",text:"#dedee3","text-muted":"#c6c6cd","text-faint":"#8c8c94",accent:"#42b4ff","accent-contrast":"#0f141a",focus:"#42b4ff",link:"#42b4ff",create:"#2bb534",update:"#fbd332",delete:"#ff7a7a",replace:"#bf80ff",read:"#42b4ff",forget:"#a4a4ad","create-bg":"rgba(43, 181, 52, 0.12)",ok:"#2bb534","ok-bg":"rgba(43, 181, 52, 0.06)","update-bg":"rgba(251, 211, 50, 0.1)","delete-bg":"rgba(255, 122, 122, 0.12)","replace-bg":"rgba(191, 128, 255, 0.12)","read-bg":"rgba(66, 180, 255, 0.12)","forget-bg":"rgba(164, 164, 173, 0.12)","topbar-bg":"#0f141a"},sn={terraform:{light:fn,dark:Ha},github:{light:hn,dark:qa},aws:{light:gn,dark:Fa}},Va=String.raw`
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
`,Wa=String.raw`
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
[data-skin="github"] .grp > summary, [data-skin="github"] .grp > summary:hover,
[data-skin="github"] .rep-card > summary, [data-skin="github"] .rep-card > summary:hover { background: var(--surface-alt); }
[data-skin="github"] .badge { border: none; background: rgba(129, 139, 152, 0.12); color: var(--text); font-weight: 500; border-radius: 2em; }
[data-skin="github"] .seg { border-radius: 6px; background: var(--surface-alt); }
[data-skin="github"] .seg button { color: var(--text); font-weight: 500; }
[data-skin="github"] .chip { border-radius: 6px; background: var(--surface); }
`,Ka=String.raw`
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
`;function mn(){return[Va,Wa,Ka].map(e=>e.trim()).join(`

`)}function ln(e,t){let r=Object.entries(t).map(([n,o])=>`  --${n}: ${o};`).join(`
`);return`${e} {
${r}
}`}function bn(){let e=[];for(let t of rt){let r=t===mt?`:root, [data-skin="${t}"]`:`[data-skin="${t}"]`;e.push(ln(r,sn[t].light)),e.push(ln(`[data-skin="${t}"][data-theme="dark"]`,sn[t].dark))}return e.join(`

`)}function G(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}function fe(e,t){if(e===t)return!0;if(e===null||t===null||e===void 0||t===void 0||typeof e!=typeof t)return!1;if(Array.isArray(e)||Array.isArray(t))return!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length?!1:e.every((r,n)=>fe(r,t[n]));if(typeof e=="object"){let r=e,n=t,o=Object.keys(r),a=Object.keys(n);return o.length!==a.length?!1:o.every(i=>Object.hasOwn(n,i)&&fe(r[i],n[i]))}return!1}var Ja=/^[A-Za-z_][A-Za-z0-9_]*$/;function q(e){let t="";for(let r of e)typeof r=="number"?t+=`[${r}]`:Ja.test(r)?t+=t===""?r:`.${r}`:t+=`[${JSON.stringify(r)}]`;return t}function vn(e){return e.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80)||"workspace"}function wn(e,t){if(!t.has(e))return t.add(e),e;for(let r=2;;r++){let n=`${e}-${r}`;if(!t.has(n))return t.add(n),n}}function Y(e){if(typeof e!="string"||e.length>2048)return;let t;try{t=new URL(e.trim())}catch{return}if(!(t.protocol!=="https:"&&t.protocol!=="http:")&&!(t.username||t.password))return t.href.replace(/[()<>[\]\s"'`]/g,r=>encodeURIComponent(r).replace(/[()']/g,n=>`%${n.charCodeAt(0).toString(16).toUpperCase()}`))}function te(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function yn(e){return e.replace(/\|/g,"\\|").replace(/\r?\n/g," ")}function z(e,t){return e.length<=t?e:`${e.slice(0,Math.max(0,t-1))}\u2026`}import{createHash as Ga}from"node:crypto";var Ya=5,Jt=2,Xa=1e6,$n=50,Qa=500,Za=100,es=64,ts=256;function An(e){return e===0?0:typeof e=="number"&&Number.isSafeInteger(e)&&e>=Jt&&e<=Xa?e:Ya}function bt(e,t=0){if(t>=es)return;if(e===null||typeof e!="object")return JSON.stringify(e);let r=[];if(Array.isArray(e)){for(let n of e){let o=bt(n??null,t+1);if(o===void 0)return;r.push(o)}return`[${r.join(",")}]`}for(let n of Object.keys(e).sort()){let o=e[n];if(o===void 0)continue;let a=bt(o,t+1);if(a===void 0)return;r.push(`${JSON.stringify(n)}:${a}`)}return`{${r.join(",")}}`}var xn="-";function Wt(e){let t=e.before===void 0?xn:bt(e.before),r=e.after===void 0?xn:bt(e.after);if(t===void 0||r===void 0)return;let n=`${JSON.stringify(e.path)}${e.kind}
${t}
${r}`;return n.length<=ts?`=${n}`:`#${Ga("sha256").update(n,"utf8").digest("base64")}`}function Sn(e){return e.action==="update"||e.action==="replace"}function Cn(e){return!e.beforeSensitive&&!e.afterSensitive&&!e.unknown&&e.partlyUnknown!==!0&&!e.forcesReplacement}function Kt(e,t){return e<t?-1:e>t?1:0}function kn(e,t){for(let r=0;r<e.length;r++){let n=e[r];if(Sn(n))for(let o of n.attrs)Cn(o)&&t(r,o)}}function Tn(e,t){if(!(t>=Jt))return[];let r=new Map;kn(e,(a,i)=>{let s=r.get(i.path);s?s.last!==a&&(s.count+=1,s.last=a):r.set(i.path,{count:1,last:a})});let n=new Map;kn(e,(a,i)=>{if((r.get(i.path)?.count??0)<t)return;let s=Wt(i);if(s===void 0)return;let l=n.get(s);l?l.members[l.members.length-1]!==a&&l.members.push(a):n.set(s,{attr:i,members:[a]})});let o=[];for(let a of n.values())a.members.length>=t&&o.push(a);return o.sort((a,i)=>i.members.length-a.members.length||Kt(a.attr.path,i.attr.path)||Kt(a.attr.kind,i.attr.kind)||a.members[0]-i.members[0]),o.slice(0,$n).map(a=>rs(a,e))}function rs(e,t){let r=new Set;for(let n of e.members)r.add(t[n].module);return{path:e.attr.path,kind:e.attr.kind,before:e.attr.before,after:e.attr.after,addresses:e.members.slice(0,Qa).map(n=>t[n].address),modules:[...r].sort(Kt).slice(0,Za),resourceCount:e.members.length,moduleCount:r.size}}function On(e,t){let r=new Map,n=new Set,o=t.slice(0,$n);o.forEach((d,c)=>{let u=Wt(d);u===void 0||r.has(u)||(r.set(u,c),n.add(d.path))});let a=o.map(()=>[]),i=[];for(let d=0;d<e.length;d++){let c=e[d],u;Sn(c)&&c.attrs.forEach((h,f)=>{if(!n.has(h.path)||!Cn(h))return;let g=Wt(h),m=g===void 0?void 0:r.get(g);if(m===void 0)return;u??=new Array(c.attrs.length).fill(-1),u[f]=m;let w=a[m];w[w.length-1]!==d&&w.push(d)}),i.push(u)}let s=new Map,l=[];return o.forEach((d,c)=>{let u=a[c];u.length<Jt||(s.set(c,l.length),l.push({change:d,members:u}))}),{patterns:l,rows:i.map(d=>{if(!d)return;let c=d.map(u=>s.get(u)??-1);return c.some(u=>u>=0)?c:void 0})}}var he="(known after apply)",ge="(sensitive value)",re={create:"+",update:"~",delete:"-",replace:"\xB1",read:"<=",forget:"\u2298","no-op":" "},Ve={create:"to add",update:"to change",delete:"to destroy",replace:"to replace",read:"to read",forget:"to forget","no-op":"unchanged"},me={create:"create",update:"update",delete:"destroy",replace:"replace",read:"read",forget:"forget","no-op":"no change"},Rn={replace_because_tainted:"the resource instance is tainted",replace_because_cannot_update:"the provider cannot update this resource in place",replace_by_request:"replacement was requested",replace_by_triggers:"replacement was triggered by replace_triggered_by",delete_because_no_resource_config:"no configuration exists for this resource instance",delete_because_no_module:"no module instance is declared for it any more",delete_because_wrong_repetition:"wrong repetition (count or for_each) for this instance",delete_because_count_index:"because of its count index",delete_because_each_key:"because of its for_each key",delete_because_no_move_target:"there is no move target for it",read_because_config_unknown:"its configuration is unknown",read_because_dependency_pending:"a dependency is pending",read_because_check_nested:"it is nested in a check block"};function Gt(e){return e&&Object.hasOwn(Rn,e)?Rn[e]:void 0}function En(e){if(e)return Gt(e)??e.replace(/_/g," ")}var ns=2e4;function os(e){return e.length<=ns&&e.includes(`
`)?e:void 0}function F(e,t={}){let r=t.maxLength??400;if(e===void 0||e===null)return"null";let n;return typeof e=="string"?n=(t.expand?os(e):void 0)??JSON.stringify(e):n=t.pretty?JSON.stringify(e,null,2):JSON.stringify(e),z(n,r)}function as(e,t){return e.beforeSensitive?ge:F(e.before,t)}function ss(e,t){return e.unknown?he:e.afterSensitive?ge:F(e.after,t)}function Yt(e,t){let r=as(e,t),n=ss(e,t);return e.kind==="add"?n:e.kind==="remove"?r:`${r} -> ${n}`}function se(e){return e.kind==="add"?"+":e.kind==="remove"?"-":"~"}var We=class extends Error{},Xt=new Set([" ","	",`
`,"\r"]);function _n(e,t){return e<t?-1:e>t?1:0}function is(e){let t=0,r=()=>{for(;t<e.length&&Xt.has(e[t]);)t++},n=a=>{let i=a+1;for(;i<e.length;){let s=e[i];if(s==="\\")i+=2;else{if(s==='"')return i+1;i++}}return i},o=a=>{if(a>64)throw new We;r();let i=e[t];if(i==="{"){t++;let l=[];if(r(),e[t]==="}")return t++,{t:"object",entries:l};for(;;){r();let d=n(t),c=e.slice(t,d);t=d,r(),t++;let u=o(a+1),h=c.includes("\\")?JSON.parse(c):c.slice(1,-1);if(l.push({key:h,raw:c,value:u}),r(),e[t]===","){t++;continue}return t++,{t:"object",entries:l}}}if(i==="["){t++;let l=[];if(r(),e[t]==="]")return t++,{t:"array",items:l};for(;;){if(l.push(o(a+1)),r(),e[t]===","){t++;continue}return t++,{t:"array",items:l}}}if(i==='"'){let l=n(t),d=e.slice(t,l);return t=l,{t:"scalar",raw:d}}let s=t;for(;t<e.length&&!Xt.has(e[t])&&e[t]!==","&&e[t]!=="]"&&e[t]!=="}";)t++;return{t:"scalar",raw:e.slice(s,t)}};return o(1)}function Qt(e,t,r,n,o){if(e.t==="scalar"){o.push(`${t}${r}${e.raw}${n}`);return}let a=`${t}  `;if(e.t==="array"){if(e.items.length===0){o.push(`${t}${r}[]${n}`);return}o.push(`${t}${r}[`),e.items.forEach((s,l)=>Qt(s,a,"",l<e.items.length-1?",":"",o)),o.push(`${t}]${n}`);return}if(e.entries.length===0){o.push(`${t}${r}{}${n}`);return}let i=[...e.entries].sort((s,l)=>_n(s.key,l.key));o.push(`${t}${r}{`),i.forEach((s,l)=>Qt(s.value,a,`${s.raw}: `,l<i.length-1?",":"",o)),o.push(`${t}}${n}`)}function Zt(e){return Number.isFinite(e)?Object.is(e,-0)?"-0":String(e):"null"}var vt=class extends Error{};function jn(e,t){let r=[],n=0,o=s=>{if(r.push(s),n+=s.length,r.length>t.lines||n>t.chars)throw new vt},a=s=>typeof s=="number"?Zt(s):s==null?"null":JSON.stringify(s),i=(s,l,d,c,u)=>{if(s===null||typeof s!="object"){o(`${l}${d}${a(s)}${c}`);return}if(u>64)throw new We;let h=`${l}  `;if(Array.isArray(s)){if(s.length===0){o(`${l}${d}[]${c}`);return}o(`${l}${d}[`);for(let m=0;m<s.length;m++)i(s[m],h,"",m<s.length-1?",":"",u+1);o(`${l}]${c}`);return}let f=Object.keys(s).sort(_n);if(f.length===0){o(`${l}${d}{}${c}`);return}o(`${l}${d}{`);let g=s;for(let m=0;m<f.length;m++){let w=f[m];i(g[w],h,`${JSON.stringify(w)}: `,m<f.length-1?",":"",u+1)}o(`${l}}${c}`)};try{i(e,"","","",1)}catch(s){if(s instanceof We||s instanceof vt||s instanceof RangeError)return;throw s}return r}function er(e){let t=0;for(;t<e.length&&Xt.has(e[t]);)t++;if(e[t]!=="{"&&e[t]!=="[")return;let r;try{r=JSON.parse(e)}catch{return}if(typeof r!="object"||r===null)return;let n;try{n=is(e)}catch(a){if(a instanceof We||a instanceof RangeError)return;throw a}let o=[];return Qt(n,"","","",o),o}function Ln(e){let t=e.split(`
`),r=t.length>1&&t[t.length-1]==="";return r&&t.pop(),{lines:t,finalNewline:r}}var ls=1e3,ds=1e7,nt=0,In=1,cs=2;function us(e,t,r,n){let o=e.length,a=t.length,i=Math.min(o+a,r),s=i+1,l=new Int32Array(2*i+3),d=[],c=0;for(let u=0;u<=i;u++){for(let h=-u;h<=u;h+=2){let g=h===-u||h!==u&&l[s+h-1]<l[s+h+1]?l[s+h+1]:l[s+h-1]+1,m=g-h,w=g;for(;g<o&&m<a&&e[g]===t[m];)g++,m++;if(c+=g-w+1,l[s+h]=g,g>=o&&m>=a)return d.push(l.slice(s-u,s+u+1)),ps(d,o,a)}if(d.push(l.slice(s-u,s+u+1)),c>n)return}}function ps(e,t,r){let n=new Uint8Array(t+r),o=n.length,a=t,i=r;for(let s=e.length-1;s>0;s--){let l=e[s-1],d=w=>l[w+s-1],c=a-i,u=c===-s||c!==s&&d(c-1)<d(c+1),h=u?c+1:c-1,f=d(h),g=f-h,m=u?f:f+1;for(;a>m;)n[--o]=nt,a--,i--;n[--o]=u?cs:In,a=f,i=g}for(;a>0;)n[--o]=nt,a--,i--;return n.subarray(o)}function be(e,t,r,n,o){if(o<=0)return;let a=e[e.length-1];if(a&&a.op===t&&a.a+(t==="insert"?0:a.n)===r&&a.b+(t==="delete"?0:a.n)===n){a.n+=o;return}e.push({op:t,a:r,b:n,n:o})}function fs(e,t,r,n){let o=t,a=r,i=0;for(;i<e.length;){if(e[i]===nt){let d=0;for(;i<e.length&&e[i]===nt;)d++,i++;be(n,"equal",o,a,d),o+=d,a+=d;continue}let s=0,l=0;for(;i<e.length&&e[i]!==nt;)e[i]===In?s++:l++,i++;be(n,"delete",o,a,s),be(n,"insert",o+s,a,l),o+=s,a+=l}}function Nn(e,t,r={}){let n=Math.max(0,Math.floor(r.maxEdits??ls)),o=Math.max(0,r.maxCost??ds),a=e.length,i=t.length,s=0;for(;s<a&&s<i&&e[s]===t[s];)s++;let l=0;for(;l<a-s&&l<i-s&&e[a-1-l]===t[i-1-l];)l++;let d=[];be(d,"equal",0,0,s);let c=a-s-l,u=i-s-l,h=!0;if(c===0||u===0)be(d,"delete",s,s,c),be(d,"insert",s+c,s,u);else{let f=new Map,g=p=>{let y=f.get(p);return y===void 0&&(y=f.size,f.set(p,y)),y},m=new Int32Array(c),w=new Int32Array(u);for(let p=0;p<c;p++)m[p]=g(e[s+p]);for(let p=0;p<u;p++)w[p]=g(t[s+p]);let k=us(m,w,n,o);k?fs(k,s,s,d):(h=!1,be(d,"delete",s,s,c),be(d,"insert",s+c,s,u))}return be(d,"equal",a-l,i-l,l),{ops:d,aligned:h}}function tr(e,t=3,r=2){let n=[],o=e.map(s=>s.op!=="equal"),a=o.indexOf(!0),i=o.lastIndexOf(!0);for(let s=0;s<e.length;s++){let l=e[s];if(l.op!=="equal"){let h=n[n.length-1];h&&h.kind==="change"&&h.a+h.del===l.a&&h.b+h.ins===l.b?l.op==="delete"?h.del+=l.n:h.ins+=l.n:n.push({kind:"change",a:l.a,b:l.b,del:l.op==="delete"?l.n:0,ins:l.op==="insert"?l.n:0});continue}let d=a!==-1&&s>a?t:0,c=i!==-1&&s<i?t:0,u=l.n-d-c;if(u<Math.max(1,r)){n.push({kind:"context",a:l.a,b:l.b,n:l.n});continue}d>0&&n.push({kind:"context",a:l.a,b:l.b,n:d}),n.push({kind:"fold",a:l.a+d,b:l.b+d,n:u}),c>0&&n.push({kind:"context",a:l.a+d+u,b:l.b+d+u,n:c})}return n}var hs=40,gs=8,rr=3,ms=2,nr=["create","update","replace","delete","forget"];function Ke(e){return e==="delete"||e==="replace"}function Pn(e){let t={create:0,update:0,replace:0,delete:0,forget:0};for(let r of e)nr.includes(r.action)&&(t[r.action]+=1);return t}function Mn(e){return e.delete+e.replace>0}function bs(e,t){let r=t[0];return r===void 0?e:q([r])}function or(e){let t=[],r=[];for(let n of e.attrs){let o=bs(n.path,n.segments);o!==""&&(n.forcesReplacement?t.includes(o)||t.push(o):r.includes(o)||r.push(o))}return[...t.map(n=>({path:n,forces:!0})),...r.filter(n=>!t.includes(n)).map(n=>({path:n,forces:!1}))]}function Dn(e){let t={update:0,add:0,remove:0};for(let r of e.attrs)t[r.kind]+=1;return t}function Un(e){return e.forcesReplacementPaths.length>0||e.attrs.some(t=>t.forcesReplacement)}function vs(e,t=ms){if(e.length<2)return[];let r=new Map;for(let n of e)if(!(n.action!=="update"&&n.action!=="replace"))for(let{path:o}of or(n))r.set(o,(r.get(o)??0)+1);return[...r.entries()].filter(([,n])=>n>=2).sort(([n,o],[a,i])=>i-o||(n<a?-1:n>a?1:0)).slice(0,t)}function ws(e){return e.length===0?"":`most changed: ${e.map(([t,r])=>`${t} (${r})`).join(", ")}`}function wt(e){return e===""?"root module":e}function ys(e,t){return e.localeCompare(t)}function Bn(e,t){let r=new Map;for(let n of e){let o=t(n),a=r.get(o);a?a.push(n):r.set(o,[n])}return[...r.entries()].sort(([n],[o])=>ys(n,o))}function ot(e){return Bn(e,t=>t.module||"")}function xs(e){return Bn(e,t=>t.res.type)}function zn(e,t,r=n=>ws(vs(n))){let n=e.length<=hs,o=new Map,a=new Map;for(let{res:s}of e){let l=o.get(s.type)??new Set;l.add(s.module||""),o.set(s.type,l);let d=a.get(s.type)??[];d.push(s),a.set(s.type,d)}let i=new Set;return ot(e.map(s=>({module:s.res.module,p:s}))).map(([s,l])=>{let d=l.map(f=>f.p),c=Pn(d.map(f=>f.res)),u=t(`group-${s||"root"}`),h=xs(d).map(([f,g])=>{let m=Pn(g.map(k=>k.res)),w={type:f,id:t(`group-${s||"root"}--${f}`),members:g,tally:m,open:g.length<=gs||Mn(m),hint:r(g.map(k=>k.res))};return(o.get(f)?.size??0)>1&&!i.has(f)&&(i.add(f),w.typeHint=r(a.get(f)??[])),w});return{module:s,id:u,types:h,size:d.length,tally:c,open:n||Mn(c)}})}var at=110,ve=te,H=e=>`<span class="sr">${ve(e)}</span>`;function yt(e){let t=e.module&&e.address.startsWith(`${e.module}.`)?`${e.module}.`:"",r=`<span class="addr-own">${ve(e.address.slice(t.length))}</span>`;return`<span class="addr">${t?`<span class="addr-mod">${ve(t)}</span>`:""}${r}</span>`}function xt(e,t){let r=or(e);if(r.length===0)return"";let n=r.slice(0,rr).map(({path:a,forces:i})=>`<span class="chip${i?" chip-forces":""}">${ve(a)}</span>`),o=r.length-rr;return o>0&&n.push(`<span class="chip chip-more">+${o}${H(" more")}</span>`),t&&n.push('<span class="chip chip-rep">only repeated changes</span>'),`<span class="chips">${n.join("")}</span>`}function ie(e,t,r){return`<span class="val ${r?"val-special":t}">${ve(e)}</span>`}function Se(e){return e.kind==="add"?"dl-add":e.kind==="remove"?"dl-remove":"dl-update"}function ar(e,t,r,n,o,a=""){let i=e.beforeSensitive,s=e.unknown||e.afterSensitive,l=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",d=`<span class="dl-g">${ve(se(e))}</span>`,c=`<span class="dl-p">${o??ve(e.path)}</span>`,u;return e.kind==="add"?u=ie(r,"val-after",s):e.kind==="remove"?u=ie(t,"val-before",i):u=ie(t,"val-before",i)+'<span class="arrow">\u2192</span>'+ie(r,"val-after",s),`<div class="dl ${Se(e)}${n}">${d}<div class="dl-body">${c}<span class="dl-eq">=</span>${u}${l}</div>${a}</div>`}function Me(e,t=!1,r,n,o={}){let a=t?" dl-rep":"",i=e.beforeSensitive,s=e.unknown||e.afterSensitive,l=w=>({before:e.beforeSensitive?ge:F(e.before,{pretty:!0,expand:w,maxLength:r}),after:e.unknown?he:e.afterSensitive?ge:F(e.after,{pretty:!0,expand:w,maxLength:r})}),d=l(!1);if(d.before.length+d.after.length<=at&&!d.before.includes(`
`)&&!d.after.includes(`
`))return ar(e,d.before,d.after,a,n,o.note);let u=e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",h=`<span class="dl-g">${ve(se(e))}</span>`,f=`<span class="dl-p">${n??ve(e.path)}</span>`,g=l(!0),m=[];return e.kind!=="add"&&m.push(ie(`- ${g.before}`,"val-before",i)),e.kind!=="remove"&&m.push(ie(`+ ${g.after}`,"val-after",s)),`<div class="dl ${Se(e)}${a}">${h}<div class="dl-body">${f}${u}</div><pre>${m.join(`
`)}</pre>${o.note??""}</div>`}var ne=te,lt=2e6,ks=1e3,$s=1e5,Vn=2e3,Wn=2e5,Kn=1e5,Jn=1e7,it=1e4,As=1e5,Je=20,Ss=3,Gn=2;function Yn(){return{rows:Vn,chars:Wn}}function Xn(){return{rows:Kn,chars:Jn}}var Cs=/\u0000|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;function Ts(e){return!Cs.test(e)}function Os(e){let t=e.includes(`\r
`),r=/(?:^|[^\r])\n/.test(e);return t?r?"mixed":"CRLF":r?"LF":"none"}function kt(e){let{lines:t,finalNewline:r}=Ln(e);return{text:e,lines:t,finalNewline:r,eol:Os(e)}}function lr(e){return!(e.beforeSensitive||e.afterSensitive||e.unknown||e.partlyUnknown===!0)}function $t(e){if(!lr(e)||[e.before,e.after].some(c=>c!=null&&typeof c!="string"))return;let r=typeof e.before=="string"&&e.kind!=="add"?e.before:void 0,n=typeof e.after=="string"&&e.kind!=="remove"?e.after:void 0,o=[r,n].filter(c=>c!==void 0);if(o.length===0||o.some(c=>c.length>lt))return;let a=o.some(c=>c.includes(`
`));if(!a&&F(e.before,{pretty:!0}).length+F(e.after,{pretty:!0}).length<=at)return;let i=c=>c===""?void 0:c,s={before:i(r),after:i(n)},l={before:s.before===void 0?void 0:er(s.before),after:s.after===void 0?void 0:er(s.after)};if((s.before!==void 0||s.after!==void 0)&&(s.before===void 0||l.before!==void 0)&&(s.after===void 0||l.after!==void 0)){let c=(f,g)=>f===void 0||g===void 0?void 0:{text:f,lines:g,finalNewline:!1,eol:"none"},u={before:c(s.before,l.before),after:c(s.after,l.after)};return u.before!==void 0&&u.after!==void 0&&u.before.lines.length===u.after.lines.length&&u.before.lines.every((f,g)=>f===u.after.lines[g])?{format:"text",sameJson:!0,...sr({before:kt(r),after:kt(n)})}:{format:"json",sameJson:!1,...sr(u)}}if(a)return{format:"text",sameJson:!1,...sr({before:r===void 0?void 0:kt(r),after:n===void 0?void 0:kt(n)})}}function sr(e){return{...e.before?{before:e.before}:{},...e.after?{after:e.after}:{}}}function C(e){let t=String(e);return e<1e3&&e>-1e3?t:t.replace(/\B(?=(\d{3})+(?!\d))/g,",")}function Ue(e){return e<1e3?`${e} B`:e<1e6?`${(e/1e3).toFixed(1)} kB`:`${(e/1e6).toFixed(1)} MB`}function st(e){return Ue(e.bytes??Buffer.byteLength(e.text,"utf8"))}function De(e,t){return`${C(e)} ${t}${e===1?"":"s"}`}function ir(e){return ne(e).replace(/\r/g,"&#13;").replace(/\u0000/g,"\uFFFD")}function Rs(e){return`
${ir(e)}`}function Hn(e){return e.length<=it?ir(e):`<span>${ir(e.slice(0,it))}<span class="lcut">\u2026 ${De(e.length-it,"more character")}</span></span>`}var le=e=>Math.min(e.length,it);function qn(e,t,r){return e===t?`(${C(e+1)}\u2013${C(e+r)})`:`(${C(e+1)}\u2013${C(e+r)} before, ${C(t+1)}\u2013${C(t+r)} after)`}function Es(e){return e-Je<Gn?[{kind:"context",a:0,b:0,n:e}]:[{kind:"context",a:0,b:0,n:Je},{kind:"fold",a:Je,b:Je,n:e-Je}]}function _s(e,t){let r=0,n=0;for(;r<e.length&&r<t.rows;){let o=le(e[r]);if(n+o>t.chars)break;n+=o,r++}return r}function js(e){let t=[e.del>0?`${C(e.del)} removed`:"",e.ins>0?`${C(e.ins)} added`:"",e.same>0?`${C(e.same)} unchanged`:""].filter(o=>o!==""),r=e.del+e.ins+e.same;return`${t.length>1?`${t.slice(0,-1).join(", ")} and ${t[t.length-1]}`:t.join("")} line${r===1?"":"s"}`}function Fn(e,t,r,n,o){let a={rows:0,chars:0};for(let p of e)if(p.kind==="context"){a.rows+=p.n;for(let y=0;y<p.n;y++)a.chars+=le(t[p.a+y])}else if(p.kind==="change"){a.rows+=p.del+p.ins;for(let y=0;y<p.del;y++)a.chars+=le(t[p.a+y]);for(let y=0;y<p.ins;y++)a.chars+=le(r[p.b+y])}let i={rows:o.rows-a.rows,chars:o.chars-a.chars},s=[],l=0,d=0,c=0,u=!0,h=!1,f={del:0,ins:0,same:0},g=p=>l+1<=o.rows&&d+p<=o.chars,m=p=>{l++,d+=le(p),p.length>it&&(u=!1)},w=(p,y,A,O)=>{m(O);let R=y===void 0?"":` data-o="${y+1}"`,b=A===void 0?"":` data-n="${A+1}"`;return`<li class="${p}"${R}${b}>${Hn(O)}</li>`},k=(p,y)=>n?w("ls",p,void 0,t[p]):w("lc",p,y,t[p]);for(let p of e){if(h){p.kind==="change"?(f.del+=p.del,f.ins+=p.ins):f.same+=p.n;continue}if(p.kind==="fold"){let b=0;for(let L=0;L<p.n;L++)b+=le(t[p.a+L]);let j=n?`\u22EF ${De(p.n,"more line")} ${qn(p.a,p.b,p.n)}`:`\u22EF ${De(p.n,"unchanged line")} ${qn(p.a,p.b,p.n)}`;if(p.n<=i.rows&&b<=i.chars){i.rows-=p.n,i.chars-=b;let L=[];for(let W=0;W<p.n;W++){let _=t[p.a+W];m(_),L.push(Hn(_))}let D=n?` data-o="${p.a+1}"`:` data-o="${p.a+1}" data-n="${p.b+1}"`;s.push(`<li class="lf"${D}><details><summary>${ne(j)}</summary><pre class="lfp">
${L.join(`
`)}</pre></details></li>`),c++}else s.push(`<li class="lf lf-x">${ne(j)}, not included in this page</li>`),u=!1;continue}if(p.kind==="context"){for(let b=0;b<p.n;b++){if(!g(le(t[p.a+b]))){h=!0,f.same+=p.n-b;break}s.push(k(p.a+b,p.b+b))}continue}let y=p.del,A=p.ins,O=0;for(let b=0;b<p.del;b++)O+=le(t[p.a+b]);for(let b=0;b<p.ins;b++)O+=le(r[p.b+b]);if(l+y+A>o.rows||d+O>o.chars){h=!0;let b=l,j=d,L=0,D=0,W=L<p.del,_=D<p.ins;for(;W||_;){if(_){let I=le(r[p.b+D]);b+1<=o.rows&&j+I<=o.chars?(b++,j+=I,D++,_=D<p.ins):_=!1}if(W){let I=le(t[p.a+L]);b+1<=o.rows&&j+I<=o.chars?(b++,j+=I,L++,W=L<p.del):W=!1}}f.del+=p.del-L,f.ins+=p.ins-D,y=L,A=D}let R=[];for(let b=0;b<y;b++)R.push(w("ld",p.a+b,void 0,t[p.a+b]));for(let b=0;b<A;b++)R.push(w("la",void 0,p.b+b,r[p.b+b]));R.length>0&&s.push(`<li class="lh"><ul>${R.join("")}</ul></li>`)}if(h){u=!1;let p=n?De(f.same,"more line"):js(f);s.push(`<li class="lf lf-x">${ne(`${p} of this value not included in this page`)}</li>`)}return{html:s.join(""),rows:l,chars:d,folds:c,complete:u}}function Ls(e){return`lw${Math.min(7,Math.max(1,String(e).length))}`}function dr(e){let t=e==="page"?`No line diff: this page reached its budget for long values (${C(Kn)} lines, ${C(Jn)} characters) before this one.`:`No line diff: this card reached its budget for long values (${C(Vn)} lines, ${C(Wn)} characters) before this one.`;return`<p class="lv-note">${ne(t)}</p>`}function Is(e){let t=e.map(n=>n.eol).filter(n=>n!=="none");if(t.length===2&&t[0]!==t[1])return`line endings ${t[0]} \u2192 ${t[1]}`;let r=t[0];if(r==="CRLF")return"CRLF line endings";if(r==="mixed")return"mixed line endings"}function dt(e,t,r,n,o,a){let{before:i,after:s}=t,l=i!==void 0&&s!==void 0,d=s??i,c={rows:Math.min(ks,...r.map(_=>_.rows)),chars:Math.min($s,...r.map(_=>_.chars))},u,h=0,f=0,g=!0;if(l){let _=(N,ke)=>N.finalNewline===ke.finalNewline||N.finalNewline||N.lines.length===0?N.lines:[...N.lines.slice(0,-1),`${N.lines[N.lines.length-1]}
`],I=Nn(_(i,s),_(s,i));g=I.aligned;let ee=0;for(let N of I.ops)ee+=N.n,N.op==="delete"&&(h+=N.n),N.op==="insert"&&(f+=N.n);let de=ee<=Je?tr(I.ops,0,1/0):tr(I.ops,Ss,Gn);u=Fn(de,i.lines,s.lines,!1,c)}else{let _=d.lines.length,I=_s(d.lines,c);u=Fn(Es(I),d.lines,d.lines,!0,c),I<_&&(u.html+=`<li class="lf lf-x">${ne(`${De(_-I,"more line")} of this value not included in this page`)}</li>`,u.complete=!1)}let m="",w=!1;if(t.origin==="value")w=u.complete;else if(Ts(d.text))if(t.format==="json"){let _=d.text.length,I=Math.min(...r.map(ee=>ee.chars))-u.chars;_<=As&&_<=I&&(u.chars+=_,m=`<details class="lv-raw"><summary>${l?"After, as in the plan":"Value as in the plan"}</summary><pre class="lv-orig">${Rs(d.text)}</pre></details>`)}else w=u.complete;for(let _ of r)_.rows-=u.rows,_.chars-=u.chars;let k=[];t.format==="json"&&k.push("formatted, keys sorted"),k.push(l?`${C(i.lines.length)} \u2192 ${De(s.lines.length,"line")}`:De(d.lines.length,"line")),k.push(l&&st(i)!==st(s)&&(i.text!==s.text||t.origin==="value")?`${st(i)} \u2192 ${st(s)}`:st(d));let p=Is(l?[i,s]:[d]);p&&k.push(p);let y=[];t.sameJson&&y.push("Both values are the same JSON once formatted with sorted keys; this is how their text differs."),l&&i.finalNewline!==s.finalNewline&&y.push(`The ${i.finalNewline?"after":"before"} value has no line break at the end.`),g||y.push("Too many lines differ to pair them up: the changed part is shown removed, then added.");let A=a===void 0?H(` of ${e.path}`):"",O=a===void 0?"":` aria-describedby="${ne(a)}"`,R=[];if(u.folds>0&&R.push(`<button type="button" class="icon-btn js-lv-all" aria-pressed="false"${O}>Expand all${A}</button>`),m!==""||w){let _=w&&d.finalNewline?' data-nl="1"':"";R.push(`<button type="button" class="icon-btn js-lv-copy"${_}${O}><span class="btl">${l?"Copy after":"Copy value"}</span>${A}</button>`)}let b=!l&&e.kind==="update"?s===void 0?"after":"before":"",j=b===""?"":ne(F(b==="before"?e.before:e.after)),L=[`<span class="dl-g">${ne(n)}</span>`,'<div class="dl-body">',`<span class="dl-p">${o}</span>`,b==="before"?`<span class="val val-before">${j}</span><span class="arrow">\u2192</span>`:"",`<span class="lv-fmt">${t.format==="json"?"JSON":"text"}</span>`,`<span class="lv-meta">${ne(k.join(" \xB7 "))}</span>`,l?`<span class="lv-n"><span class="c-delete">-${C(h)}</span><span class="c-create">+${C(f)}</span></span>`:"",b==="after"?`<span class="arrow">\u2192</span><span class="val val-after">${j}</span>`:"",e.forcesReplacement?'<span class="forces"># forces replacement</span>':"",R.length>0?`<span class="lv-acts dv-js">${R.join("")}</span>`:"","</div>"].join(""),D=l?Math.max(i.lines.length,s.lines.length):d.lines.length,W=['<div class="lv">',y.map(_=>`<p class="lv-note">${ne(_)}</p>`).join(""),`<div class="ldv ${Ls(D)}${l?"":" ldv1"}" role="group" aria-label="${ne(`${l?"Line diff":"Lines"}${a===void 0?` of ${e.path}`:""}`)}"${O}>`,`<ul class="ldi">${u.html}</ul></div>`,m,"</div>"].join("");return L+W}var oe=te,Ns=10;function At(e){return e.kind==="row"?[e.index]:e.rows}var Zn=e=>`${typeof e}:${e}`;function Ps(e){let t=[],r=new Map;return e.forEach((n,o)=>{let a=n.segments[0];if(n.segments.length<2||a===void 0){t.push({kind:"row",index:o});return}let i=Zn(a),s=r.get(i);s||(s={kind:"group",name:a,rows:[]},r.set(i,s),t.push(s)),s.rows.push(o)}),t.map(n=>n.kind==="group"&&n.rows.length===1?{kind:"row",index:n.rows[0]}:n)}function Qn(e,t){return[...e.filter(r=>!t[r].unknown),...e.filter(r=>t[r].unknown)]}function St(e,t,r){return r===0?e:`<span class="n-all">${e}</span><span class="n-fold">${t}</span>`}function Ct(e,t,r,n){let o=e.attrs,a=Yn(),i=new Map,s=(x,S)=>{if(i.has(x))return i.get(x);let E=o[x],$=$t(E),P;if($){let Q=U=>U!==void 0&&(U.rows<=0||U.chars<=0);Q(n)?P={note:dr("page")}:Q(a)?P={note:dr("card")}:P={html:dt(E,$,n?[a,n]:[a],se(E),S)}}return i.set(x,P),P},l=(x,S)=>{if(S===0)return oe(x.path);let E=q(x.segments.slice(0,S));return E===""||x.path.length<=E.length||!x.path.startsWith(E)?oe(x.path):`<span class="dl-pp">${oe(E)}</span>${oe(x.path.slice(E.length))}`},d=(x,S,E,$)=>{let P=o[x],Q=l(P,S),U=s(x,Q);return U!==void 0&&$?`<lv ${x}>`:U!==void 0&&"html"in U?`<div class="dl ${Se(P)} dl-lv${E?" dl-rep":""}">${U.html}</div>`:Me(P,E,void 0,Q,{note:U?.note})},c=x=>x.some(S=>o[S].forcesReplacement),u=(x,S)=>x.length>0&&x.every(S),h=Ps(o),f=h.filter(x=>c(At(x))),g=h.filter(x=>!c(At(x))),m=x=>At(x).every(S=>o[S].unknown),w=[...g.filter(x=>!m(x)),...g.filter(m)],k=e.action==="update"||e.action==="replace",p=(x,S)=>{let E=x.length,$=x.filter(S).length;return k?St(`${E} changed`,`${E-$} changed, ${$} folded`,$):St(`${E} attribute${E===1?"":"s"}`,`${E-$} shown, ${$} folded`,$)},y=(x,S,E,$,P)=>{let Q=Qn(x.rows,o),U=[],Ee=new Map,Qe=[];for(let $e of Q){let je=o[$e].segments;if(je.length<3){Qe.push({row:$e});continue}let pe=Zn(je[1]),Le=Ee.get(pe);if(!Le){let Ea=q(je.slice(0,1));Le={label:q(je.slice(0,2)).slice(Ea.length),rows:[]},Ee.set(pe,Le),Qe.push({sub:pe})}Le.rows.push($e)}for(let $e of Qe){if("row"in $e){U.push(d($e.row,1,S($e.row),P));continue}let je=Ee.get($e.sub),pe=Qn(je.rows,o);if(pe.length===1){U.push(d(pe[0],1,S(pe[0]),P));continue}U.push(`<div class="nb-sub${u(pe,S)?" dl-rep":""}"><div class="nb-sh">${oe(je.label)}</div>${pe.map(Le=>d(Le,2,S(Le),P)).join("")}</div>`)}let _e=$||E||x.rows.length<=Ns,Ra=q([x.name]);return[`<details class="nb${u(x.rows,S)?" dl-rep":""}${_e?"":" nb-c"}"${_e?" open":""}>`,`<summary><span class="nb-name">${oe(Ra)}</span>`,`<span class="nb-n">${p(x.rows,S)}</span>`,c(x.rows)?'<span class="flag flag-forces">forces replacement</span>':"","</summary>",`<div class="nb-body">${U.join("")}</div>`,"</details>"].join("")},A=(x,S,E)=>{let $=x.length,P=x.filter(S).length,Q=E?x.filter(Ee=>o[Ee].forcesReplacement).length:$;if(Q===$)return St(`${$}`,`${$-P} shown, ${P} folded`,P);let U=`${Q} forcing \xB7 `;return St(`${U}${$} row${$===1?"":"s"}`,`${U}${$-P} shown, ${P} folded`,P)},O=(x,S,E,$,P,Q)=>{if(S.length===0)return"";let U=S.flatMap(At),Ee=S.map(_e=>_e.kind==="row"?d(_e.index,0,E(_e.index),Q):y(_e,E,S.length===1,$,Q)).join(""),Qe=P?`<div class="cs-h">${oe(x)} <span class="badge">${A(U,E,$)}</span></div>`:"";return`<div class="cs${$?" cs-forces":""}${u(U,E)?" dl-rep":""}">${Qe}${Ee}</div>`},R=f.length>0?"Other changes":k?"Changed attributes":"Attributes",b=f.length>0&&w.length>0,j=(x,S)=>O("Forces replacement",f,x,!0,b,S)+O(R,w,x,!1,b,S),L=j(x=>t[x]===!0,!1),D=[...i.values()].some(x=>x!==void 0),W=t.some(x=>x)||D?j(()=>!1,!0):L,_=on(o.flatMap((x,S)=>lr(x)?[[S,x.kind,x.before,x.after]]:[])),I=e.actionReason,ee=Gt(I),de=I?ee?`${oe(ee)} <code class="rcode">${oe(I)}</code>`:`<code class="rcode">${oe(I)}</code>`:"",N="";e.action==="replace"?N=`<div class="rsum">${[de?`<div class="rsum-i"><span class="rsum-k">Why replaced</span><span class="rsum-v">${de}</span></div>`:"",`<div class="rsum-i"><span class="rsum-k">Order</span><span class="rsum-v">${e.createBeforeDestroy?"create before destroy":"destroy then create"}</span></div>`].join("")}</div>`:de&&(N=`<p class="reason">${de}</p>`);let ke="";if(e.unchangedCount>0){let x=e.unchangedPaths;if(k&&x&&x.length>0){let S=e.unchangedCount-x.length,E=x.map($=>q([$])).join(", ");ke=`<details class="un"><summary>Unchanged attributes <span class="badge">${e.unchangedCount}</span></summary><div class="un-list">${oe(E)}${S>0?oe(` and ${S} more`):""}</div></details>`}else ke=`<div class="hidden-note"># (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)</div>`}let He=[];return e.attrsTruncated&&He.push('<div class="hidden-note"># attribute list truncated \u2014 see the full plan output</div>'),e.attrs.length===0&&e.unchangedCount===0&&He.push('<div class="hidden-note"># no attribute level diff available</div>'),{html:N+L+r+ke+He.join(""),fingerprint:[N,W,ke,...He,_]}}function ur(e){return e.length<4096}function pr(e){let t=new Map,r=new Set;for(let n of e)if(!(n.mode!=="managed"||!ur(n.address))){if(n.deposed!==void 0){r.add(n.address);continue}t.set(n.address,t.has(n.address)?null:n)}return{byAddress:t,deposed:r}}function fr(e,t){return ur(t)?e.byAddress.get(t):void 0}function Tt(e){return e.segments.length>0&&q(e.segments)===e.path}var to=e=>JSON.stringify(e);function hr(e,t){let r=t.get(e);if(r)return r;let n={root:{next:new Map},exact:new Map,unread:0,partial:e.attrsTruncated};for(let o of e.attrs){if(!Tt(o)){n.unread+=1,n.partial=!0;continue}let a=n.root;for(let s of o.segments){let l=String(s),d=a.next.get(l);d||(d={next:new Map},a.next.set(l,d)),a=d}a.end=o.path;let i=to(o.segments);n.exact.set(i,n.exact.has(i)?null:o)}return t.set(e,n),n}function ro(e,t){let r=e.root,n;for(let o of t){r.end!==void 0&&(n=r.end);let a=r.next.get(String(o));if(!a)return n;r=a}return!0}function eo(e){return e.action==="delete"?"deleted-unplanned":"unplanned"}function Ms(e,t,r,n){if(e.mode!=="managed"||e.deposed!==void 0||e.action!=="update"&&e.action!=="delete"||!ur(e.address))return"other";let o=fr(t,e.address);if(o===null)return"other";if(o===void 0)return t.deposed.has(e.address)?"other":r(e)==="cut"?"cut":eo(e);if(o.action==="no-op")return eo(e);if(e.action==="delete")return o.action==="create"?"deleted-create":"planned-other";if(o.action!=="update"&&o.action!=="replace")return"planned-other";if(e.attrs.length===0)return"other";let a=hr(o,n),i=a.partial||e.attrsTruncated;for(let s of e.attrs){if(!Tt(s)){i=!0;continue}if(ro(a,s.segments)!==void 0)return"touched"}return i?"incomplete":"untouched"}var Ds=64;function cr(e,t,r=0){if(r>=Ds)return!1;if(e===null||t===null)return e===t;if(typeof e=="number"||typeof t=="number")return typeof e=="number"&&typeof t=="number"&&Number.isSafeInteger(e)&&e===t;if(typeof e!="object"||typeof t!="object")return e===t;if(Array.isArray(e)||Array.isArray(t)){if(!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length)return!1;for(let o=0;o<e.length;o++)if(!cr(e[o],t[o],r+1))return!1;return!0}let n=Object.keys(e);if(n.length!==Object.keys(t).length)return!1;for(let o of n)if(!Object.hasOwn(t,o)||!cr(e[o],t[o],r+1))return!1;return!0}function Us(e,t){if(e.beforeSensitive||e.unknown||e.partlyUnknown===!0||t.afterSensitive||t.unknown||t.partlyUnknown===!0)return!1;let r=e.before,n=t.after;return r===void 0!=(e.kind==="add")||n===void 0!=(t.kind==="remove")?!1:r===void 0||n===void 0?r===n:cr(r,n)}function no(e,t,r){let n=hr(t,r),o=[],a=[],i=new Map,s=[];for(let l of e.attrs){if(!Tt(l))continue;let d=ro(n,l.segments);if(d===void 0)continue;if(d!==!0){let u=i.get(d);u||(u=[],i.set(d,u),a.push({path:d,attrs:u})),u.push(l);continue}o.push(l);let c=n.exact.get(to(l.segments));c&&Us(l,c)&&s.push(l)}return{changed:o,held:a,restored:s}}function oo(e,t,r){return{driftCut:e.attrsTruncated,plannedCut:t.attrsTruncated,driftUnread:e.attrs.filter(n=>!Tt(n)).length,plannedUnread:hr(t,r).unread}}function ao(e,t,r){let n=pr(t),o=new Map;return e.map(a=>Ms(a,n,r,o))}var io=64;function mr(e){if(e.length<=256)return e;let t=255,r=e.charCodeAt(t-1);return r>=55296&&r<=56319&&t--,`${e.slice(0,t)}\u2026`}function br(e){let t=[[e,0]];for(;t.length>0;){let[r,n]=t.pop();if(r===null||typeof r!="object")continue;if(n>=64)return!0;let o=Array.isArray(r)?r:Object.values(r);for(let a of o)a!==null&&typeof a=="object"&&t.push([a,n+1])}return!1}var lo=1e4,Bs=/^[\x20\x21\x23-\x5b\x5d-\x7e]*$/;function co(e){if(Bs.test(e))return e.length+2;let t=2;for(let r=0;r<e.length;r++){let n=e.charCodeAt(r);if(n===34||n===92)t+=2;else if(n<32)t+=n===8||n===9||n===10||n===12||n===13?2:6;else if(n<128)t+=1;else if(n<2048)t+=2;else if(n>=55296&&n<=56319){let o=r+1<e.length?e.charCodeAt(r+1):0;o>=56320&&o<=57343?(t+=4,r++):t+=6}else n>=56320&&n<=57343?t+=6:t+=3}return t}function Ot(e){let t=0,r=[e];for(;r.length>0;){let n=r.pop();if(n===null)t+=4;else if(typeof n=="string")t+=co(n);else if(typeof n=="number")t+=String(n).length;else if(typeof n=="boolean")t+=n?4:5;else if(Array.isArray(n)){t+=2+Math.max(0,n.length-1);for(let o=n.length-1;o>=0;o--)r.push(n[o])}else{let o=Object.keys(n);t+=2+Math.max(0,o.length-1)+o.length;for(let a of o)t+=co(a),r.push(n[a])}}return t}function we(e){return e===null?"null":Array.isArray(e)?"array":typeof e=="object"?"object":typeof e=="boolean"?"bool":typeof e=="number"?"number":"string"}function zs(e){if(Array.isArray(e))return e.length;if(e!==null&&typeof e=="object")return Object.keys(e).length}function Hs(e){let t=String(e);return e<1e3&&e>-1e3?t:t.replace(/\B(?=(\d{3})+(?!\d))/g,",")}function V(e,t){return`${Hs(e)} ${t}${e===1?"":"s"}`}var gr={object:"JSON object",array:"JSON array",string:"JSON string",number:"JSON number",bool:"JSON boolean",null:"JSON null"};function ct(e,t){return e==="object"&&t!==void 0?`${gr.object} \xB7 ${V(t,"key")}`:e==="array"&&t!==void 0?`${gr.array} \xB7 ${V(t,"item")}`:gr[e]}function ut(e){return ct(we(e),zs(e))}function uo(e){let t="",r=0;for(;r<e.length;){let n=e.startsWith("object(",r)?"object":e.startsWith("tuple(",r)?"tuple":"";if(n===""){t+=e[r],r++;continue}t+=n;let o=0,a=r+n.length;for(;a<e.length;a++){let i=e[a];if(i==='"')for(a++;a<e.length&&e[a]!=='"';a++)e[a]==="\\"&&a++;else if(i==="("||i==="{"||i==="[")o++;else if((i===")"||i==="}"||i==="]")&&(o--,o===0))break}if(a>=e.length)return`${t}\u2026`;r=a+1}return t}function po(e){let t=0,r=(o,a)=>{if(o===!0)return!0;if(a>io||o===null||typeof o!="object")return!1;let i=Array.isArray(o)?o:Object.values(o);for(let s of i)if(++t>lo*2||r(s,a+1))return!0;return!1},n=(o,a)=>{if(o===!0)return!0;if(o===null||typeof o!="object")return;if(a>=io||t>=lo)return r(o,a)?!0:void 0;if(t++,Array.isArray(o)){let l=[],d=-1;for(let c=0;c<o.length;c++){let u=n(o[c],a+1);l.push(u??!1),u!==void 0&&(d=c)}return d===-1?void 0:l.slice(0,d+1)}let i=Object.create(null),s=!1;for(let l of Object.keys(o)){let d=n(o[l],a+1);d!==void 0&&(i[l]=d,s=!0)}return s?{...i}:void 0};return n(e,0)}var M=te,Rt=1e7,fo=5e4,ho=3e6,qs=4e3,vr=10,Fs=200,Vs=["touched","not-touched","deleted","other"],wr={touched:"touched",untouched:"not-touched",unplanned:"not-touched","deleted-create":"deleted","deleted-unplanned":"deleted","planned-other":"other",incomplete:"other",cut:"other",other:"other"},Ws={touched:"Planned change touches this","not-touched":"No planned change to the drifted attributes",deleted:"Deleted outside terraform",other:"Other outcomes"},Ks={touched:"\u25CF",untouched:"\u25CB",unplanned:"\u25CB","deleted-create":"+","deleted-unplanned":"\u2212","planned-other":"\u25C6",incomplete:"?",cut:"?",other:"\xB7"};function Js(e){return e.driftCut&&e.plannedCut?"both":e.driftCut?"drift":e.plannedCut?"planned":"paths"}var Gs={drift:"Drifted attributes not all in this report",planned:"Planned change not fully in this report (attributes cut)",both:"Drifted and planned attributes not all in this report",paths:"Overlap not known"};function mo(e,t,r,n="planned"){switch(e){case"touched":return"Planned change touches this";case"untouched":return"Planned change does not touch these attributes";case"unplanned":return"No change planned for this resource";case"deleted-create":return"Deleted outside terraform; create planned";case"deleted-unplanned":return"Deleted outside terraform; no change planned";case"planned-other":return t?`Planned change: ${me[t]}`:"Other planned change";case"incomplete":return Gs[n];case"cut":return`Planned change not in this report (list cut at ${C(r)})`;case"other":return"Drift detected"}}var Ys={drift:"An update or replace is planned and no drifted path this report lists overlaps a path it changes, but the list of drifted attributes was cut, so the rest cannot be ruled out.",planned:"An update or replace is planned and no drifted path overlaps a path this report lists for it, but the planned change's attribute list was cut, so the rest cannot be ruled out.",both:"An update or replace is planned and no drifted path this report lists overlaps a path it lists for that change, but both attribute lists were cut, so the rest cannot be ruled out.",paths:"An update or replace is planned and no drifted path compared overlaps a path it changes, but an attribute row's path text does not match its path segments, so that row is not compared and an overlap cannot be ruled out."};function Xs(e,t,r){switch(e){case"touched":return"The plan has an update or replace for this address in its resource changes, and at least one drifted attribute path equals, contains or lies inside a path that change changes. Where a planned path equals or lies inside the drifted one, the row says the planned change also changes that attribute; where only a planned path above it holds it, the row names that path, and this report does not say which part of it changes. The planned value may be a third one; a row says where it is the value from before the drift.";case"untouched":return"The plan has an update or replace for this address, and no drifted attribute path overlaps a path it changes.";case"unplanned":return"The address is not in the plan's resource changes, or is a no-op there.";case"deleted-create":return"Refresh found the resource deleted, and the plan creates the same address.";case"deleted-unplanned":return"Refresh found the resource deleted, and the plan has no change for the address.";case"planned-other":return"The plan has a change of another kind for this address; the label names it.";case"incomplete":return Ys[r]+(r==="paths"?"":" The row's sentence names every reason that holds.");case"cut":return`The resource list in this report was cut at ${C(t)} and this address is not in what is left.`;case"other":return`Terraform reports drift here, and this report does not relate it to a planned change: drift other than a change or a deletion, a data source, drift of a deposed object, a planned change at this address that is for a deposed object, an address two planned changes claim, an address of ${C(4096)} characters or more (one that long may be cut in a model, so it is never matched), a drifted change with no attribute rows, or a model written before outcomes were kept.`}}function Qs(e){let t=e==="update"?"changed":e==="delete"?"deleted":me[e];return`<span class="tag tag-${e}">${M(re[e])} ${M(t)}</span>`}var bo=e=>`<code>${M(z(e,Fs))}</code>`;function vo(e){return e.length<=1?e.join(""):`${e.slice(0,-1).join(", ")} and ${e[e.length-1]}`}function yr(e){let t=e.slice(0,vr).map(n=>bo(n.path)),r=e.length-t.length;return r>0&&t.push(M(`${V(r,"more attribute")}`)),vo(t)}function Zs(e,t){let r=t.slice(0,vr).map(o=>` The planned ${e} changes ${bo(o.path)}, which holds ${o.attrs.length===1?"the drifted":"drifted"} ${yr(o.attrs)}.`),n=t.length-vr;return n>0&&r.push(M(` It changes ${V(n,"more attribute")} that ${n===1?"holds":"hold"} drifted ones.`)),r.join("")}function ei(e,t){let r=[];e.driftCut&&r.push("the list of drifted attributes was cut"),e.plannedCut&&r.push(`the planned ${t}'s attribute list was cut`);let n=(o,a)=>o===1?`1 ${a} row is not compared, as its path text does not match its segments`:`${C(o)} ${a} rows are not compared, as their path text does not match their segments`;return e.driftUnread>0&&r.push(n(e.driftUnread,"drifted")),e.plannedUnread>0&&r.push(n(e.plannedUnread,"planned")),vo(r)}function ti(e,t,r,n,o,a){let i=r?.action==="replace"?"replacement":"update";switch(t){case"touched":{if(!n||n.changed.length===0&&n.held.length===0)return`The planned ${i} also changes drifted attributes.`;let s=[];n.changed.length>0&&s.push(`The planned ${i} also changes ${yr(n.changed)}.`),s.push(Zs(i,n.held));let l=n.restored;return l.length>0&&l.length===n.changed.length&&n.held.length===0?s.push(l.length===1?" Its planned value is the value from before the drift.":" Each one's planned value is its value from before the drift."):l.length>0&&s.push(` The planned value of ${yr(l)} is the value from before the drift.`),s.join("").trimStart()}case"untouched":return`The planned ${i} changes none of the drifted attributes.`;case"unplanned":return"The plan has no change for this resource: it is not in the plan's resource changes, or is a no-op there.";case"deleted-create":return"Deleted outside terraform. The plan creates this address.";case"deleted-unplanned":return"Deleted outside terraform. The plan has no change for this address.";case"planned-other":return r?M(`The plan's change for this resource: ${me[r.action]}.`):"The plan has another kind of change for this resource.";case"incomplete":{let s=o?ei(o,i):"";return s===""?`No drifted path compared here overlaps a path the planned ${i} changes, but this report cannot rule an overlap out.`:M(`No drifted path compared here overlaps a path the planned ${i} changes, but ${s}, so this report cannot rule an overlap out.`)}case"cut":return M(`The resource list in this report was cut at ${C(a)} and this resource is not in what is left: any planned change for it is not in this report.`);case"other":return e.outcome===void 0?"The model this report was built from does not say what the plan does about this drift.":"This report does not relate this drift to a planned change."}}function xr(e){let t=e.outcome;return t!==void 0&&qt.includes(t)?t:"other"}function wo(e=1){let t=Math.max(1,e),r=n=>Math.floor(n/t);return{long:{rows:fo,chars:ho},chars:Rt,waiting:t,share:{long:{rows:r(fo),chars:r(ho)},chars:r(Rt)}}}function go(e,t,r){let n=r*t;e.long.rows-=n*e.share.long.rows,e.long.chars-=n*e.share.long.chars,e.chars-=n*e.share.chars}var ri=`this page reached its budget for drift (${C(Rt)} characters)`,kr=`what is left of this page's budget for drift (${C(Rt)} characters)`,$r=`<p class="lv-note">${M(`No detail drawn: it does not fit in ${kr}.`)}</p>`,ni=64;function oi(e,t,r){return`#${encodeURIComponent(e)}/${t}/${encodeURIComponent(r)}`}function ai(e,t,r){let n=pr(e.resources),o=new Map;for(let u of r)o.set(u.res,u.anchor);let a=new Map,i=e.resources.length,s=u=>fr(n,u.address)??void 0,l=(u,h,f)=>h==="incomplete"&&f?oo(u,f,a):void 0,d=new Map;for(let u of t){let h=xr(u.res),f=l(u.res,h,s(u.res));h==="incomplete"&&d.set(u,f?Js(f):"planned")}return{ws:e,placed:t,rowOf:u=>{let h=u.res,f=xr(h),g=s(h),m=f==="touched"&&g?no(h,g,a):void 0,w=l(h,f,g),k=m!==void 0&&!h.attrsTruncated&&h.attrs.length>0&&m.restored.length===h.attrs.length?`<span class="flag dr-back">${h.attrs.length===1?"back to the value before the drift":"back to the values before the drift"}</span>`:"",p=mo(f,g?.action,i,d.get(u)),y=[`<details class="res res-${M(h.action)} dr-row" id="${M(u.anchor)}" data-dr="${wr[f]}">`,"<summary>",'<span class="chev">\u25B6</span>',Qs(h.action),yt(h),xt(h,!1),k,`<span class="kind">${M(h.provider)}${h.provider&&h.type?" \xB7 ":""}${M(h.type)}</span>`,`<span class="dr-badge dr-${f}"><span class="dr-g" aria-hidden="true">${M(Ks[f])}</span>${M(p)}</span>`,"</summary>"].join(""),A=g?o.get(g):void 0,O=A?` <a class="dr-link js-jump" href="${M(oi(e.slug,"changes",A))}">See planned change in Changes${H(` for ${h.address}`)}</a>`:"",R=`<p class="dr-fact">${ti(h,f,g,m,w,i)}${O}</p>`;return{placed:u,outcome:f,head:y,fact:R}},kinds:d,rows:[],bodies:[],tried:[]}}function yo(e,t){for(;e.rows.length<e.placed.length;){let r=e.rowOf(e.placed[e.rows.length]),n=r.head.length+r.fact.length+ni+$r.length;if(n>t.chars)break;t.chars-=n,e.rows.push(r),e.bodies.push(void 0),e.tried.push(0)}e.rows.forEach((r,n)=>{if(e.bodies[n]!==void 0)return;let o=t.chars+$r.length;if(o<qs||o<e.tried[n])return;let a=r.placed.res,i=Ct(a,a.attrs.map(()=>!1),"",t.long);i.html.length<=o?(e.bodies[n]=i.html,t.chars=o-i.html.length):e.tried[n]=i.html.length})}function si(e,t){t.waiting=Math.max(0,t.waiting-1);let r=t.waiting;go(t,r,1),yo(e,t),go(t,r,-1)}function ii(e){let{ws:t,placed:r,rows:n}=e,o=t.resources.length,a=e.bodies.filter(f=>f===void 0).length,i=r.length-n.length,s=new Map;for(let f of n)s.set(wr[f.outcome],(s.get(wr[f.outcome])??0)+1);let l=(f,g,m,w)=>`<button type="button" class="pill" data-dr-f="${f}" aria-pressed="${w}">${M(g)}<span class="n">${m}</span></button>`,d=Vs.filter(f=>f!=="other"||(s.get("other")??0)>0),c=n.length>0?'<div class="dr-tools dv-js"><div class="pills dr-bar" role="group" aria-label="Filter drift by outcome">'+l("all","All",n.length,!0)+d.map(f=>l(f,Ws[f],s.get(f)??0,!1)).join("")+'</div><button type="button" class="icon-btn dr-all" aria-expanded="false">Expand all</button></div>':"",u=[];for(let f of qt){let g=r.filter(w=>xr(w.res)===f);if(g.length===0)continue;let m=f==="incomplete"?li.filter(w=>g.some(k=>e.kinds.get(k)===w)):["planned"];for(let w of m)u.push(`<li><b>${M(mo(f,void 0,o,w))}</b><span>${M(Xs(f,o,w))}</span></li>`)}let h=r.length;return['<section class="block">',`<h2>Drift detected outside terraform (${h})</h2>`,`<p class="panel-note">${M(`${V(h,"resource")} changed outside terraform, as terraform's refresh found ${h===1?"it":"them"}. Each row says what this plan's own changes do at the same address, as the plan states it. The plan does not say why a change is or is not planned, and neither does this tab.`)}</p>`,`<details class="dr-defs"><summary>How each outcome is decided</summary><ul class="dr-defs-l">${u.join("")}</ul></details>`,c,i>0?`<div class="banner">${M(`${V(i,"more drifted resource")} not drawn: ${ri}.`)}</div>`:"",a>0?`<div class="banner">${M(a===1?`No detail drawn for 1 drifted resource: it does not fit in ${kr}. Its row still says what the plan does about it.`:`No detail drawn for ${V(a,"drifted resource")}: they do not fit in ${kr}. Their rows still say what the plan does about them.`)}</div>`:"",`<div class="dr-list">${n.map((f,g)=>`${f.head}<div class="res-body cb">${f.fact}${e.bodies[g]??$r}</div></details>`).join("")}</div>`,'<p class="dr-none" hidden>No drifted resource listed here has this outcome.</p>','<div class="sr dr-live" role="status"></div>',"</section>"].join("")}var li=["drift","planned","both","paths"];function xo(e,t){let r=e.map(n=>ai(n.ws,n.placed,n.changes));for(let n of r)si(n,t);for(let n of r)yo(n,t);return r.map(ii)}var di=12,ci=500;function ye(e,t){return e===!0?!0:e===!1||e===null||e===void 0?!1:Array.isArray(e)?typeof t=="number"?e[t]??!1:!1:G(e)&&Object.hasOwn(e,String(t))?e[String(t)]:!1}var ui=64;function Te(e,t=0){return e===!0?!0:e===!1||e===null||e===void 0?!1:t>=ui?!0:Array.isArray(e)?e.some(r=>Te(r,t+1)):G(e)?Object.values(e).some(r=>Te(r,t+1)):!1}function ko(e){return G(e)||Array.isArray(e)}function pi(e,t){let r=e===void 0,n=t===void 0;return r&&!n?"add":!r&&n?"remove":"update"}function fi(e,t){return t.some(r=>{if(r.length===0)return!1;let n=Math.min(r.length,e.length);for(let o=0;o<n;o++)if(String(r[o])!==String(e[o]))return!1;return!0})}function $o(e,t,r,n,o,a={}){let i=a.replacePaths??[],s=a.maxDepth??di,l=a.maxAttrs??ci,d=[],c=!1,u=(p,y,A,O,R,b,j)=>{if(d.length>=l){c=!0;return}let L=Te(b),D=Te(j),W=!O&&Te(R);d.push({path:q(p),segments:[...p],kind:O?y===void 0?"add":"update":pi(y,A),before:L?void 0:y,after:D||O?void 0:A,beforeSensitive:L,afterSensitive:D,unknown:O,...W?{partlyUnknown:!0}:{},forcesReplacement:fi(p,i)})},h=(p,y,A,O,R,b,j)=>{if(c)return;let L=O===!0,D=R===!0,W=b===!0;if(L){u(p,y,A,!0,O,R,b);return}if(D||W){fe(y,A)||u(p,y,A,!1,O,R,b);return}if(!ko(y)&&!ko(A)||j>=s){fe(y,A)||u(p,y,A,!1,O,R,b);return}let I=Array.isArray(y),ee=Array.isArray(A),de=G(y),N=G(A),ke=(I||y==null)&&(ee||A==null)&&(I||ee),He=(de||y==null)&&(N||A==null)&&(de||N);if(ke){let x=I?y:[],S=ee?A:[],E=Math.max(x.length,S.length);for(let $=0;$<E;$++){if(c)return;h([...p,$],$<x.length?x[$]:void 0,$<S.length?S[$]:void 0,ye(O,$),ye(R,$),ye(b,$),j+1)}return}if(He){let x=de?y:{},S=N?A:{},E=new Set([...Object.keys(x),...Object.keys(S)]);if(G(O))for(let $ of Object.keys(O))E.add($);for(let $ of[...E].sort()){if(c)return;h([...p,$],Object.hasOwn(x,$)?x[$]:void 0,Object.hasOwn(S,$)?S[$]:void 0,ye(O,$),ye(R,$),ye(b,$),j+1)}return}fe(y,A)||u(p,y,A,!1,O,R,b)},f=G(e)?e:{},g=G(t)?t:{},m=new Set([...Object.keys(f),...Object.keys(g)]);if(G(r))for(let p of Object.keys(r))m.add(p);let w=0,k=[];for(let p of[...m].sort()){let y=d.length;h([p],Object.hasOwn(f,p)?f[p]:void 0,Object.hasOwn(g,p)?g[p]:void 0,ye(r,p),ye(n,p),ye(o,p),1),d.length===y&&!c&&(w++,k.length<50&&k.push(p))}return{attrs:d,unchangedCount:w,unchangedPaths:k,truncated:c}}var T=te,Ao=100,Nr=500,Rr=2e4,So=12,hi=60,gi=40,Er=200,mi=2e4,bi=2e5,Io=300,No=3e4,_r=5e4,jr=3e6,Lr=6e6,vi=4e3,wi=64,_t=`nested deeper than ${64} levels`,Co={delete:0,replace:1,forget:2,update:3,create:4,read:5,"no-op":6};function Po(e,t){let r=new Map,n=a=>{let i=r.get(a)??1,s=i===1?a:`${a}-${i}`;for(;t.has(s);)s=`${a}-${++i}`;return t.add(s),r.set(a,i+1),s},o=a=>{let i=a.replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,wi);return`${e.slug}--output${i?`-${i}`:""}`};return[...e.outputs.map(a=>{let i=n(o(a.name));return{name:a.name,action:a.action,sensitive:a.sensitive,change:a,id:i,heading:n(`${i}-h`)}}),...(e.unchangedOutputs?.outputs??[]).map(a=>({name:a.name,action:"no-op",sensitive:a.sensitive,unchanged:a,id:n(o(a.name))}))]}function pt(e){return e.action==="create"?{before:void 0,after:e.after??null}:e.action==="delete"?{before:e.before??null,after:void 0}:{before:e.before??null,after:e.after??null}}function yi(e){return e.tooDeep===!0||br(e.before)||br(e.after)}function Sr(e,t){return typeof t=="number"?Array.isArray(e)&&t<e.length?e[t]:void 0:G(e)&&Object.hasOwn(e,t)?e[t]:void 0}function Et(e,t){return typeof t=="number"?Array.isArray(e)&&t<e.length:G(e)&&Object.hasOwn(e,t)}var Ir=(e,t)=>e<t?-1:e>t?1:0;function xi(e){let{before:t,after:r}=pt(e),n=[t,r].filter(u=>u!==void 0).map(u=>we(u));if(n.some(u=>u!==n[0])||n[0]!=="object"&&n[0]!=="array")return;let o=n[0],a=e.afterUnknown,i,s=0,l=[0,0];if(o==="array"){l[0]=Array.isArray(t)?t.length:0,l[1]=Array.isArray(r)?r.length:0,s=Math.min(l[0],l[1]);let u=Math.max(l[0],l[1]);i=Array.from({length:u},(h,f)=>f)}else{let u=new Set;for(let h of[t,r])if(G(h))for(let f of Object.keys(h))u.add(f);if(G(a))for(let h of Object.keys(a))u.add(h);i=[...u].sort(Ir)}let d={changed:0,added:0,removed:0,unknown:0,partly:0,same:0},c=i.map(u=>{let h=Sr(t,u),f=Sr(r,u),g=Sr(a,u),m;return g===!0?m="unknown":!Et(t,u)&&Et(r,u)?m=Te(g)?"partly":"added":Et(t,u)&&!Et(r,u)?m="removed":Te(g)?m="partly":m=fe(h,f)?"same":"changed",d[m]++,{key:u,status:m,before:h,after:f,shadow:g}});return{container:o,keys:c,counts:d,common:s,lengths:l}}function jt(e){return`Terraform plans ${e==="update"?"an update":"this change"}; before and after read as the same JSON value in this report.`}function ki(e,t,r){let n=e.filter(([o])=>o>0);return n.length===0?jt(r):n.map(([o,a],i)=>i===0?`${V(o,t)} ${a}`:`${C(o)} ${a}`).join(", ")}function $i(e,t){let r=e.counts;return ki([[r.changed,"changed"],[r.added,"added"],[r.removed,"removed"],[r.unknown,"known after apply"],[r.partly,"partly known after apply"]],"key",t)}function Ai(e,t){let r=e.counts,n=[];r.changed>0&&n.push(`${C(r.changed)} of ${V(e.common,"position")} differ${r.changed===1?"s":""}`);let o=(a,i)=>{a>0&&n.push(n.length===0?`${V(a,"item")} ${i}`:`${C(a)} ${i}`)};return o(r.added,"added at the end"),o(r.removed,"removed from the end"),o(r.unknown,"known after apply"),o(r.partly,"partly known after apply"),n.length===0?jt(t):n.join(", ")}function To(e){if(typeof e=="string")return e.length<=gi&&!e.includes(`
`)?JSON.stringify(e):void 0;if(typeof e=="number")return Zt(e);if(typeof e=="boolean"||e===null)return String(e)}function Oo(e){let t=1;for(let r=e.indexOf(`
`);r!==-1;r=e.indexOf(`
`,r+1))t++;return t}function Ro(e,t){return t?ct(we(e)):ut(e)}function Si(e,t,r){let n=e.change;if(!n)return e.sensitive?ge:"no change";if(n.sensitive)return ge;if(n.unknown)return n.action==="create"?he:`\u2192 ${he}`;let o=n.afterUnknown!==void 0;if(n.action==="create")return o?"new output, partly known after apply":"new output";if(n.action==="delete")return"output removed";if(r)return`${_t}: not compared`;let{before:a,after:i}=pt(n),s=a??null,l=i??null;if(t)return t.container==="object"?$i(t,n.action):Ai(t,n.action);if(we(s)!==we(l))return`${ut(s)} \u2192 ${o?"partly known after apply":ut(l)}`;if(fe(s,l))return jt(n.action);let d=To(s),c=To(l);return d!==void 0&&c!==void 0?`${d} \u2192 ${c}`:typeof s=="string"&&typeof l=="string"&&(s.includes(`
`)||l.includes(`
`))?`string changed, ${C(Oo(s))} \u2192 ${V(Oo(l),"line")}`:`${ct(we(l))} changed`}function Eo(e,t,r=!1){let n=u=>`<code class="ty">${T(r?uo(u):u)}</code>`;if(e.sensitive)return"sensitive";let o=e.unchanged;if(o)return o.type?n(o.type):o.kind?T(ct(o.kind,o.count)):"";let a=e.change,{before:i,after:s}=pt(a),l=a.afterUnknown!==void 0,d=a.unknown?T(he):l?T("partly known after apply"):a.type?n(a.type):T(Ro(s??null,t));if(a.action==="create")return d;let c=a.priorType?n(a.priorType):T(Ro(i??null,t));if(a.action==="delete")return c;if(!a.unknown&&!l){if(a.type&&a.priorType){if(a.type===a.priorType)return d}else if(we(i??null)===we(s??null))return d}return r&&c===d?d:`${c} \u2192 ${d}`}function Ci(e,t){if(e.sensitive)return{why:"sensitive"};let r=e.unchanged;if(r)return r.size!==void 0?{bytes:r.size}:{why:"not recorded"};let n=e.change;if(n.unknown)return{why:"known after apply"};if(t)return{why:_t};if(n.afterUnknown!==void 0)return{why:"partly known after apply"};let o=n.action==="delete"?n.before:n.after;return o===void 0?{why:"not recorded"}:{bytes:Ot(o)}}function Mo(e){return e==="no-op"?'<span class="tag tag-no-op">no change</span>':`<span class="tag tag-${e}">${T(re[e])} ${T(me[e])}</span>`}function Do(e=1){let t=Math.max(1,e),r=n=>Math.floor(n/t);return{long:{rows:_r,chars:jr},rows:Rr,chars:Lr,waiting:t,share:{long:{rows:r(_r),chars:r(jr)},rows:r(Rr),chars:r(Lr)}}}function _o(e,t,r){let n=r*t;e.long.rows-=n*e.share.long.rows,e.long.chars-=n*e.share.long.chars,e.rows-=n*e.share.rows,e.chars-=n*e.share.chars}var jo=e=>e.rows<=0||e.chars<=0,Re=`this page reached its budget for outputs (${C(Lr)} characters)`;function Uo(e){let t=e.page.chars<=0?`No line diff: ${Re} before this one.`:jo(e.page.long)?`No line diff: this page reached its budget for long values in outputs (${C(_r)} lines, ${C(jr)} characters) before this one.`:jo(e.long)?`No line diff: this output reached its budget for long values (${C(Io)} lines, ${C(No)} characters) before this one.`:void 0;return t===void 0?void 0:`<p class="lv-note">${T(t)}</p>`}function Lo(e){if(e==null||typeof e!="object")return;let t=Ot(e);return t>mi?`${ut(e)}, ${Ue(t)} as JSON: too large for a row`:void 0}function Bo(e,t,r,n){let o=[Lo(e.before),e.unknown?void 0:Lo(e.after)];if(o[0]!==void 0||o[1]!==void 0){let i=o[0]??F(e.before),s=e.unknown?he:o[1]??F(e.after),l=e.unknown||o[1]!==void 0,d=e.kind==="add"?ie(s,"val-after",l):e.kind==="remove"?ie(i,"val-before",o[0]!==void 0):`${ie(i,"val-before",o[0]!==void 0)}<span class="arrow">\u2192</span>${ie(s,"val-after",l)}`;return`<div class="dl ${Se(e)}"><span class="dl-g">${T(se(e))}</span><div class="dl-body"><span class="dl-p">${t}</span><span class="dl-eq">=</span>${d}</div></div>`}let a=$t(e);if(a){let i=Uo(r);return i?Me(e,!1,void 0,t,{note:i}):`<div class="dl ${Se(e)} dl-lv">${dt(e,a,[r.long,r.page.long],se(e),t,n)}</div>`}return Me(e,!1,void 0,t)}var Ti=2e3,zo='<span class="dl-pp">value</span>';function Oi(e,t,r){let{before:n,after:o}=pt(e),a={path:"value",segments:["value"],kind:e.action==="create"?"add":e.action==="delete"?"remove":"update",before:n,after:e.unknown?void 0:o,beforeSensitive:!1,afterSensitive:!1,unknown:e.unknown,...e.afterUnknown!==void 0?{partlyUnknown:!0}:{},forcesReplacement:!1};t.rows--,t.page.rows--;let i=Bo(a,zo,t,r);return i.length<=t.page.chars?i:`<p class="hidden-note">${T(`# The value's row is not shown: ${Re}.`)}</p>`}function Ho(e){if(e.page.chars<=0)return Re;if(e.page.rows<=0)return`this page reached its budget of ${C(Rr)} rows for output details`;if(e.rows<=0)return`this output reached its budget of ${C(Nr)} rows`}function Ri(e,t){let r=typeof e.key=="number"?String(e.key):e.key,n=c=>c===void 0?{}:{[r]:c},o=Math.min(t.rows,t.page.rows),a=$o(n(e.before),n(e.after),e.shadow===void 0?{}:{[r]:e.shadow},!1,!1,{maxAttrs:Math.max(1,o)}),i=q([e.key]),s="",l=0,d;for(let c of a.attrs){let u=typeof e.key=="number"?[e.key,...c.segments.slice(1)]:c.segments,h=typeof e.key=="number"?q(u):c.path,f=z(h,Er),g=h.length<=Er&&h.length>i.length&&h.startsWith(i)?`<span class="dl-pp">${T(i)}</span>${T(h.slice(i.length))}`:T(f),m=Bo({...c,segments:u,path:f},g,t);if(s.length+m.length+Ti>t.page.chars){d=Re;break}s+=m,l++}return t.rows-=l,t.page.rows-=l,d===void 0&&a.truncated&&(d=Ho(t)??`this output reached its budget of ${C(Nr)} rows`),{html:s,rows:l,...d!==void 0?{cut:d}:{}}}var Ei={changed:"~",added:"+",removed:"-",unknown:"~",partly:"~"};function _i(e,t,r,n){if(e.status==="added")return n?"new position":"new key";if(e.status==="removed")return n?"removed position":"removed key";if(e.status==="unknown")return he;let o=`${C(t)}${r?"+":""} changed`;return e.status==="partly"?`${o}, partly known after apply`:o}function ji(e){let t=e.counts;return[V(e.keys.length,e.container==="object"?"key":"position"),...[[t.changed,e.container==="object"?"changed":"differ"],[t.added,"added"],[t.removed,"removed"],[t.unknown,"known after apply"],[t.partly,"partly known after apply"],[t.same,"unchanged"]].filter(([n])=>n>0).map(([n,o])=>`${C(n)} ${o}`)].join(" \xB7 ")}function Li(e,t){let r=[],n=e.keys.filter(d=>d.status!=="same"),o=e.container==="array",a=0,i;for(let d of n){if(i=a>=Ao?`this view draws at most ${C(Ao)}`:Ho(t),i!==void 0)break;let c=Ri(d,t);if(c.rows===0&&c.cut!==void 0){i=c.cut;break}let u=d.status,h=c.rows===1&&c.cut===void 0?c.html:`<details class="nb os-k os-${u}" open><summary><span class="os-g">${T(Ei[u])}</span><span class="nb-name">${T(z(q([d.key]),Er))}</span><span class="nb-n">${T(_i(d,c.rows,c.cut!==void 0,o))}</span></summary><div class="nb-body">${c.html}${c.cut!==void 0?`<div class="hidden-note">${T(`# more rows under this ${o?"position":"key"} not shown: ${c.cut}`)}</div>`:""}</div></details>`;t.page.chars-=h.length,r.push(h),a++}let s=i===void 0?void 0:`# ${V(n.length-a,`more ${o?"changed position":"changed key"}`)} not shown: ${i}.`,l=e.keys.filter(d=>d.status==="same");if(l.length>0){let d=l.slice(0,So).map(u=>z(q([u.key]),hi)),c=l.length>So?", \u2026":"";r.push(`<p class="os-un">${T(`${C(l.length)} unchanged: ${d.join(", ")}${c}`)}</p>`)}return{html:r.join(""),...s!==void 0?{stopped:s}:{}}}var Oe=e=>`<p class="od-note">${T(e)}</p>`;function Ii(e,t,r){let n=w=>({html:w,drawn:!1});if(e.unknown)return n(Oe("The value after apply is not known yet, so there is nothing to compare."));if(e.afterUnknown!==void 0)return n(Oe("No line diff: parts of the value after apply are not known yet, and the plan leaves them out of it. Structure marks them."));let{before:o,after:a}=pt(e),i=[["before",o],["after",a]].filter(([,w])=>w!==void 0),s=i.map(([,w])=>Ot(w));if(s.some(w=>w>lt))return n(Oe(`No line diff: the value is ${Ue(Math.max(...s))} as JSON, over the ${Ue(lt)} a line diff takes.`));let l=Uo(t);if(l)return n(l);let d=[];for(let w=0;w<i.length;w++){let k=jn(i[w][1],{lines:bi,chars:lt});if(!k)return n(Oe("No line diff: the value runs to too many lines to format."));d.push({text:"",lines:k,finalNewline:!1,eol:"none",bytes:s[w]})}let c=d.length===2,u={format:"json",sameJson:!1,origin:"value",...i[0][0]==="before"?{before:d[0]}:{},...c?{after:d[1]}:i[0][0]==="after"?{after:d[0]}:{}},h={path:"value",segments:["value"],kind:c?"update":i[0][0]==="after"?"add":"remove",before:o,after:a,beforeSensitive:!1,afterSensitive:!1,unknown:!1,forcesReplacement:!1},m=`${c&&d[0].lines.length===d[1].lines.length&&d[0].lines.every((w,k)=>w===d[1].lines[k])?Oe(jt(e.action)):""}<div class="dl ${Se(h)} dl-lv">${dt(h,u,[t.long,t.page.long],se(h),zo,r)}</div>`;return m.length>t.page.chars?n(Oe(`No line diff: ${Re} before this one.`)):{html:m,drawn:!0}}function Ni(e){let t=e.change,r=t!==void 0&&!t.sensitive&&yi(t),n=t&&!t.sensitive&&!t.unknown&&!r?xi(t):void 0;return{entry:e,deep:r,split:n,size:Ci(e,r),summary:Si(e,n,r),type:e.change?Eo(e,r):"",shortType:Eo(e,r,!0)}}function Pi(e,t){let{entry:r}=e,n=r.change,o=r.heading,a=['<div class="od-head">',`<h3 class="od-name" id="${T(o)}" tabindex="-1">${H("Output ")}${T(r.name)}</h3>`,Mo(r.action),e.type?`<span class="od-ty">${e.type}</span>`:"",e.size.bytes!==void 0?`<span class="od-chip">${T(Ue(e.size.bytes))}${H(" as JSON")}</span>`:"","</div>"].join(""),i=t.page.chars,s;if(n.sensitive)s=`<div class="od-v od-vn">${Oe(`${ge} Terraform marks this output sensitive, so the report holds nothing of its value: no size, shape or comparison.`)}</div>`;else if(e.deep)s=`<div class="od-v od-vn">${Oe(`The value is ${_t}: not compared, measured or counted. A report keeps no value that deep.`)}</div>`;else{let l,d;if(e.split){let h=Li(e.split,t);l=`<p class="od-sum">${T(ji(e.split))}</p>${h.html}`,d=h.stopped}else l=`<p class="od-sum">${T(e.summary)}</p>${Oi(n,t,o)}`;t.page.chars=i-a.length-l.length;let c=Ii(n,t,o),u=d===void 0?"":`<p class="hidden-note">${T(`${d}${c.drawn?" See Raw JSON.":""}`)}</p>`;s=`<div class="od-v od-vs"><div class="od-vh">Structure</div>${l}${u}</div><div class="od-v od-vr"><div class="od-vh">Raw JSON</div>${c.html}</div>`}return`<section class="od" id="${T(r.id)}" aria-labelledby="${T(o)}">${a}${s}</section>`}function Cr(e,t){let r=Array.from({length:e},(o,a)=>a).sort((o,a)=>t(o,a)||o-a),n=new Array(e);return r.forEach((o,a)=>n[o]=a),n}function Mi(e,t){let r=e.map(o=>o.name.toLowerCase()),n=(o,a)=>Ir(r[o],r[a])||Ir(e[o].name,e[a].name);return{size:Cr(e.length,(o,a)=>{let i=t[o],s=t[a];return i===void 0||s===void 0?i===s?n(o,a):i===void 0?1:-1:s-i||n(o,a)}),name:Cr(e.length,n),change:Cr(e.length,(o,a)=>Co[e[o].action]-Co[e[a].action]||n(o,a))}}function Tr(e,t,r,n){return`<th scope="col" class="oc-${e}" data-os-col="${r}"${r!==n?"":r==="size"?' aria-sort="descending"':r==="name"?' aria-sort="ascending"':' aria-sort="other"'}><button type="button" class="ot-sort dv-js" data-os="${r}">${T(t)}</button><span class="ot-nojs">${T(t)}</span></th>`}function Or(e,t,r,n,o){let{entry:a,size:i,summary:s,shortType:l}=t,d=`${a.sensitive?' data-sens="1"':""}${a.action==="no-op"?' data-noop="1"':""}`,c=i.bytes!==void 0?T(Ue(i.bytes)):`<span aria-hidden="true">\u2014</span>${H(`no size: ${i.why??""}`)}`,u=o?` data-od="${T(a.id)}"`:` id="${T(a.id)}"`,h=o?`<a class="or-link" href="#${T(encodeURIComponent(e.slug))}/outputs/${T(encodeURIComponent(a.id))}">${T(a.name)}</a>`:`<span class="or-nm">${T(a.name)}</span>`,f=a.change&&!o?`<span class="or-nd">No detail: ${T(Re)}.</span>`:"";return`<tr class="or"${u} data-rs="${r.size[n]}" data-rn="${r.name[n]}" data-rc="${r.change[n]}"${d}><th scope="row" class="or-name">${h}${l?`<span class="or-ty">${l}</span>`:""}</th><td class="or-act">${Mo(a.action)}</td><td class="or-size">${c}</td><td class="or-sum">${T(s)}${f}</td></tr>`}function qo(e,t,r){r.waiting=Math.max(0,r.waiting-1);let n=r.waiting;_o(r,n,1);let o=r.chars,a=t.map(Ni),i=Mi(t,a.map(b=>b.size.bytes)),s=a.map((b,j)=>j).sort((b,j)=>i.size[b]-i.size[j]),l=[];for(let b of s){let j=Math.max(Or(e,a[b],i,b,!1).length,a[b].entry.change?Or(e,a[b],i,b,!0).length:0);if(j>r.chars)break;r.chars-=j,l.push(b)}let d=new Map;for(let b of l){let j=a[b];if(!j.entry.change||r.chars<vi)continue;let L=r.chars,D=Pi(j,{long:{rows:Io,chars:No},rows:Nr,page:r});r.chars=L-D.length,d.set(b,D)}let c=s.length-l.length,u=l.filter(b=>a[b].entry.change&&!d.has(b)).length,h=e.outputs.length,f=t.length-h,g=l.filter(b=>a[b].entry.sensitive&&a[b].entry.change).length,m=l.some(b=>a[b].entry.sensitive),w=[];f>0&&w.push(`<span class="seg" role="group" aria-label="Outputs shown"><button type="button" data-of="changed" aria-pressed="true">Changed <span class="n">${h}</span></button><button type="button" data-of="all" aria-pressed="false">All <span class="n">${t.length}</span></button></span>`),m&&w.push(`<span class="seg"><button type="button" class="fold-btn js-osens" aria-pressed="false"${g===0?" disabled":""}>Sensitive only <span class="n">${g}</span></button></span>`);let k=w.length>0?`<div class="ot-bar dv-js" role="group" aria-label="Filter outputs">${w.join("")}</div>`:"",p=['<div class="ot-scroll"><table class="ot-table">',`<caption class="sr">${T(`Outputs of ${e.label}`)}</caption>`,"<thead><tr>",Tr("name","Output","name","size"),Tr("act","Change","change","size"),Tr("size","Size (JSON)","size","size"),'<th scope="col" class="oc-sum">Summary</th>',"</tr></thead>",`<tbody>${l.map(b=>Or(e,a[b],i,b,d.has(b))).join("")}</tbody></table></div>`,'<p class="ot-none" hidden>No output matches these filters.</p>'].join(""),y=e.unchangedOutputs?.total??0,A=[y>f?`<div class="banner">Showing ${C(f)} of ${C(y)} unchanged outputs; the rest are only counted.</div>`:"",c>0?`<div class="banner">${T(`${V(c,"more output")} not drawn: ${Re}.`)}</div>`:"",u>0?`<div class="banner">${T(`No detail drawn for ${V(u,"changed output")}: ${Re}. Their rows still say what changed.`)}</div>`:"",`<p class="panel-note ot-note">Size (JSON) is the value's UTF-8 bytes, written as compact JSON; a sensitive value, one not known until apply, or one ${_t} has none. A type set as code, like <code class="ty">map(string)</code>, is terraform's own, from the plan; where the plan states none, plain text names the JSON value, like "JSON object \xB7 3 keys". Lists are compared position by position. An output this plan leaves alone is listed with its type and size, never its value; a sensitive one by name only.</p>`].join(""),O=['<div class="od-pane">','<div class="od-bar dv-js">','<span class="seg" role="group" aria-label="Detail view">','<button type="button" data-ov="structure" aria-pressed="true">Structure</button>','<button type="button" data-ov="raw" aria-pressed="false">Raw JSON</button></span>','<span class="od-nav">','<button type="button" class="icon-btn js-ostep" data-step="-1">Previous output <span class="kbd" aria-hidden="true">k</span></button>','<button type="button" class="icon-btn js-ostep" data-step="1">Next output <span class="kbd" aria-hidden="true">j</span></button>','<button type="button" class="icon-btn js-oback">Back to table</button>',"</span></div>",'<p class="od-note od-empty dv-js" hidden>The selected output has no detail: its row is all this page shows of it.</p>',`<div class="od-list">${l.filter(b=>d.has(b)).map(b=>d.get(b)).join("")}</div>`,"</div>"].join(""),R=[k,'<div class="ot-host"><div class="ot">',`<div class="ot-main">${p}${A}</div>`,O,"</div></div>",'<div class="sr ot-live" role="status"></div>'].join("");return r.chars=o-R.length,_o(r,n,-1),R}var Di=65536,Ui=1024*1024,Vo=65535,Mr="tf-diff-viz";function Dr(e){return`<!-- ${e} -->`}function Wo(e){return yn(e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"))}function xe(e){let t=Pe.filter(r=>r!=="read"&&e[r]>0).map(r=>`${e[r]} ${Ve[r]}`);return t.length>0?t.join(", "):"no changes"}function Ko(e){return e.errored?"\u274C":Ae(e.counts)>0?"\u26A0\uFE0F":ce(e.counts)>0?"\u{1F4DD}":"\u2705"}function Jo(e){let t=se(e);return t==="~"?"!":t}function Bi(e){let t=[`${re[e.action]} ${e.action}`,e.address];return e.action==="replace"&&t.push(e.createBeforeDestroy?"(create before destroy)":"(destroy then create)"),e.importId&&t.push(`(import ${e.importId})`),e.previousAddress&&t.push(`(moved from ${e.previousAddress})`),`@@ ${t.join("  ")} @@`}function Fo(e,t){let r=[Bi(e)],n=En(e.actionReason);if(n&&r.push(`# ${n}`),t){for(let o of e.attrs){let a=Yt(o,{maxLength:160}),i=o.forcesReplacement?"  # forces replacement":"";r.push(`${Jo(o)} ${o.path} = ${a}${i}`)}e.unchangedCount>0&&r.push(`# (${e.unchangedCount} unchanged attribute${e.unchangedCount===1?"":"s"} hidden)`),e.attrsTruncated&&r.push("# attribute list truncated")}return r.join(`
`)}function Pr(e){if(e.trim()==="")return"";let t=(e.match(/`+/g)??[]).reduce((n,o)=>Math.max(n,o.length),0),r="`".repeat(Math.max(3,t+1));return[`${r}diff`,e,r].join(`
`)}function zi(e,t,r){if(t==="summary")return"";let n=[],o=e.dataReadsInMarkdown?[...e.resources,...e.dataReads??[]]:e.resources;if(o.length===0)n.push("_No resource changes._");else{let i=o.map(s=>Fo(s,t==="full"));n.push(Pr(i.join(`

`)))}e.resourcesTruncated&&n.push(`_Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources._`);let a=(e.dataReads??[]).length;if(e.dataReadsInMarkdown&&e.counts.read>a&&n.push(`_Showing ${a} of ${e.counts.read} data source reads._`),t==="full"&&e.outputs.length>0){let i=e.outputs.map(s=>{let l={path:s.name,segments:[s.name],kind:s.action==="create"?"add":s.action==="delete"?"remove":"update",before:s.before,after:s.after,beforeSensitive:s.sensitive,afterSensitive:s.sensitive,unknown:s.unknown,forcesReplacement:!1};return`${Jo(l)} ${s.name} = ${Yt(l,{maxLength:160})}`});n.push(`**Outputs**

${Pr(i.join(`
`))}`)}if(t==="full"&&(r.includeDrift??!0)&&e.drift.length>0){let i=e.drift.map(s=>Fo(s,!0));n.push(`**Drift detected outside terraform**

${Pr(i.join(`

`))}`)}return n.filter(Boolean).join(`

`)}function Hi(e){let t=e.workspaces.some(a=>a.reportUrl),r=t?"| | Workspace | Add | Change | Replace | Destroy | Report |":"| | Workspace | Add | Change | Replace | Destroy |",n=t?"|:--:|---|--:|--:|--:|--:|---|":"|:--:|---|--:|--:|--:|--:|",o=e.workspaces.map(a=>{let i=[Ko(a),Wo(a.label),String(a.counts.create),String(a.counts.update),String(a.counts.replace),String(a.counts.delete)];return t&&i.push(Y(a.reportUrl)?`[open](${Y(a.reportUrl)})`:"\u2013"),`| ${i.join(" | ")} |`});return[r,n,...o].join(`
`)}function qi(e,t,r){let n=r.marker??Mr,o=r.title??"Terraform plan",a=e.workspaces.length>1,i=[];(r.includeMarker??!0)&&i.push(Dr(n)),i.push(`### \u25C8 ${o}`,"");let s=r.missingWorkspaces??[];if(e.workspaces.length===0&&s.length===0)return i.push("_No terraform plans were found for this run._"),i.join(`
`);a&&i.push(Hi(e),""),i.push(`**${xe(e.counts)}.**`,"");let l=Ae(e.counts);if(l>0&&i.push("> [!WARNING]",`> ${l} resource${l===1?"":"s"} will be destroyed or replaced.`,""),e.workspaces.some(c=>c.errored)&&i.push("> [!CAUTION]","> At least one plan errored, so the diff below may be incomplete.",""),s.length>0&&i.push("> [!CAUTION]",`> No plan was reported for ${s.map(c=>`\`${c}\``).join(", ")}. Those jobs most likely failed, so this summary is incomplete.`,""),t!=="summary")for(let c of e.workspaces){let u=zi(c,t,r);if(a){let h=Ae(c.counts)>0?" open":"",f=`${Ko(c)} <b>${Wo(c.label)}</b> \u2014 ${xe(c.counts)}`;i.push(`<details${h}><summary>${f}</summary>

${u}

</details>`,"")}else Y(c.reportUrl)&&i.push(`[Open the full report](${Y(c.reportUrl)})`,""),i.push(u,"")}else i.push("_The diff is too large for a comment. Open the full report or the job summary._","");let d=[];return Y(r.runUrl)&&d.push(`[workflow run](${Y(r.runUrl)})`),e.meta.sha&&d.push(`\`${e.meta.sha.slice(0,7)}\``),d.push(`updated ${e.generatedAt.replace("T"," ").slice(0,19)} UTC`),i.push("---",`<sub>${d.join(" \xB7 ")} \xB7 generated by tf-diff-viz</sub>`),i.join(`
`)}function Lt(e,t={}){let r=t.maxLength??Di-2e3,n=["full","resources","summary"],o="";for(let a of n)if(o=qi(e,a,t),o.length<=r)return{body:o,level:a};return{body:z(o,r),level:"summary"}}function Go(e,t={}){return Lt(e,{...t,maxLength:t.maxLength??Ui-4096}).body}function It(e,t){let r=e.split(`
`),n=[];for(let o=0;o<r.length;o++){let a=(r[o]??"").trimStart();if(a.trim()===""||t&&a.startsWith("//"))continue;if(a.startsWith("/*")){let s=o,l=a.indexOf("*/",2);for(;l===-1&&s+1<r.length;)s++,l=(r[s]??"").indexOf("*/");let d=s===o?a:r[s]??"";if(l!==-1&&d.slice(l+2).trim()===""){o=s;continue}for(let c=o;c<=s;c++)n.push((r[c]??"").trimStart());o=s;continue}n.push(a);let i=a.lastIndexOf("/*");if(i!==-1&&a.indexOf("*/",i+2)===-1){n.push(...r.slice(o+1));break}}return n.join(`
`)+`
`}var Fi=String.raw`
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
`,Ur=It(Fi,!0);var Vi=bn(),Wi=mn(),Br=It(String.raw`
*, *::before, *::after { box-sizing: border-box; }

:root {
  color-scheme: light dark;

  /* Kept in sync with the real element by the client script: the top bar grows
     when its contents wrap, and every sticky offset below depends on it. */
  --topbar-h: 54px;
  --main-pad: 28px;
}

${Vi}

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

${Wi}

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
  /* Drift: every row the page holds, whatever the filter; no controls. */
  .dr-list > .dr-row[hidden] { display: block !important; }
  .dr-tools, .dr-bar, .dr-all, .dr-none, .dr-link { display: none !important; }
}
`,!1);var Ji=10,Gi=encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#7b42bc" d="M8 1l6 7-6 7-6-7z"/></svg>'),v=te;function Yi(e){let t=[e.address,e.type,e.name,e.module,e.provider,e.action];for(let r of e.attrs.slice(0,80)){t.push(r.path);for(let n of[r.before,r.after])typeof n=="string"&&n.length<=60?t.push(n):(typeof n=="number"||typeof n=="boolean")&&t.push(String(n))}return t.join(" ").toLowerCase().slice(0,4e3)}function Nt(e,t,r){let n=`${e}--${t.replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"")}`;if(!r.has(n))return r.add(n),n;for(let o=2;;o++){let a=`${n}-${o}`;if(!r.has(a))return r.add(a),a}}var Yo=3;function Xi(e){let t=e.length,r=e.slice(0,Yo).map(n=>n.path);return t>Yo&&r.push("\u2026"),`<div class="hidden-note rep-note">+${t} repeated change${t===1?"":"s"} folded (${v(r.join(", "))})</div>`}function Qi(e){let t=Dn(e),r=[["update","~",t.update],["create","+",t.add],["delete","-",t.remove]].filter(([,,n])=>n>0).map(([n,o,a])=>`<span class="c-${n}">${o}${a}</span>`);return r.length===0?"":`<span class="acnt">${r.join("")}</span>`}function ra(e,t){return e.action!=="update"||e.attrsTruncated||e.attrs.length===0||!t?!1:e.attrs.every((r,n)=>(t[n]??-1)>=0)}function Zi(e){return`<label class="rvl" title="Reviewed"><input type="checkbox" aria-label="Reviewed: ${v(e.address)}"></label>`}function na(e,t,r,n=!1,o,a=!1,i){let s=[];Un(e)&&s.push('<span class="flag flag-forces">forces replacement</span>'),e.action==="replace"&&s.push(`<span class="flag flag-replace">${e.createBeforeDestroy?"create before destroy":"destroy then create"}</span>`),e.importId&&s.push(`<span class="flag flag-import">import ${v(e.importId)}</span>`),e.previousAddress&&s.push(`<span class="flag flag-move">moved from ${v(e.previousAddress)}</span>`),e.deposed&&s.push('<span class="flag flag-replace">deposed</span>');let l=k=>o?.[k]??-1,d=k=>e.action==="update"&&l(k)>=0,c=e.attrs.filter((k,p)=>d(p)),u=[...new Set(e.attrs.map((k,p)=>l(p)).filter(k=>k>=0))].sort((k,p)=>k-p),h=ra(e,o),f=Ct(e,e.attrs.map((k,p)=>d(p)),c.length>0?Xi(c):"",i),g=`<div class="res-body cb">${f.html}</div>`,m=a?nn([e.address,e.action,s.join(""),...f.fingerprint]):"",w=a?` data-rv="${v(m)}"`:"";return[`<details class="res res-${e.action}" id="${v(t)}" data-action="${v(e.action)}" data-search="${v(Yi(e))}"${u.length>0?` data-rep="${u.join(" ")}"`:""}${w}${r?" open":""}>`,"<summary>",'<span class="chev">\u25B6</span>',`<span class="tag tag-${e.action}">${v(re[e.action])} ${v(me[e.action])}</span>`,yt(e),xt(e,h),s.join(""),Qi(e),n?`<span class="kind">${v(e.provider)}${e.provider&&e.type?" \xB7 ":""}${v(e.type)}</span>`:"",a?Zi(e):"","</summary>",g,"</details>"].join("")}function el(e){let t;return e.redacted?t='<span class="val val-special">(withheld \u2014 the key name looks like a credential)</span>':e.references&&e.references.length>0?t=`<span class="val val-special">from ${v(e.references.join(", "))}</span>`:e.computed?t='<span class="val val-special">(set by an expression or a nested block)</span>':t=`<span class="val val-only">${v(F(e.value,{maxLength:200}))}</span>`,`<div class="ps"><span class="ps-k">${v(e.name)}</span><span class="dl-eq">=</span>${t}</div>`}function tl(e){let t=[];e.alias&&t.push(`<span class="prov-badge alias">alias ${v(e.alias)}</span>`),e.module&&t.push(`<span class="prov-badge">${v(e.module)}</span>`),e.versionConstraint&&t.push(`<span class="prov-badge">${v(e.versionConstraint)}</span>`),e.inferred&&t.push('<span class="prov-badge">inferred</span>');let r=e.resourceCount===0?"no resources":`${e.resourceCount} resource${e.resourceCount===1?"":"s"}`+(e.changeCount>0?` \xB7 ${e.changeCount} changing`:" \xB7 unchanged"),n=e.settings.length>0?`<div class="prov-settings">${e.settings.map(el).join("")}</div>`:'<div class="prov-none">No configuration in the provider block.</div>';return['<div class="prov">',`<div class="prov-head"><span class="prov-name">${v(e.label)}</span>`,t.join(""),`<span class="prov-count">${v(r)}</span></div>`,e.fullName?`<div class="prov-source">${v(e.fullName)}</div>`:"",n,"</div>"].join("")}function rl(e){let t=e.providers??[];return t.length===0?'<div class="empty"><div class="big">\u2205</div><div>This plan declares no providers.</div></div>':(t.some(o=>o.inferred)?'<p class="prov-note">This plan carries no configuration block, so the list was reconstructed from the resources: aliases and provider settings are unavailable.</p>':`<p class="prov-note">Read from the plan's provider blocks. A root can configure several providers, aliased or not, across different clouds \u2014 region and cloud are properties of these blocks, never of the directory.</p>`)+t.map(tl).join("")}function nl(e){return`<div class="stats">${Pe.filter(r=>r!=="read"||e.read>0).map(r=>{let n=e[r];return[`<div class="stat stat-${r}${n===0?" is-zero":""}">`,`<span class="glyph">${v(re[r])}</span>`,`<b>${n}</b>`,`<span>${v(Ve[r])}</span>`,"</div>"].join("")}).join("")}</div>`}var ol=[["module","Module \u203A type"],["type","Type"],["action","Action"],["flat","Flat"]],al=[["modules","Modules"],["types","Types"],["resources","Resources"],["attributes","Attributes"]];function Xo(e,t,r,n){let o=r.map(([a,i])=>`<button type="button" ${t}="${a}" aria-pressed="${a===n}">${v(i)}</button>`).join("");return`<span class="seg-wrap"><span class="seg-label" aria-hidden="true">${v(e)}</span><span class="seg" role="group" aria-label="${v(e)}">${o}</span></span>`}var oa=!0;function sl(e,t,r){let n=new Set(t.map(a=>a.action));return['<div class="toolbar">','<input type="search" class="search" placeholder="Filter by address, type or attribute\u2026" aria-label="Filter resources">',`<div class="pills">${Pe.filter(a=>e[a]>0&&n.has(a)).map(a=>`<button type="button" class="pill" data-filter="${a}" aria-pressed="false">${v(me[a])}<span class="n">${e[a]}</span></button>`).join("")}</div>`,'<button type="button" class="icon-btn js-expand" data-state="closed">Expand all</button>','<div class="views">',Xo("Group by","data-group",ol,"module"),Xo("Expand to","data-level",al,""),`<span class="seg${r?"":" rv-ui"}">`,r?`<button type="button" class="fold-btn js-fold" aria-pressed="${oa}">Fold repeated changes</button>`:"",'<button type="button" class="fold-btn js-hide-rv rv-ui" aria-pressed="false">Hide reviewed</button></span>',"</div>",r?'<div class="rep-active" role="status" hidden><span class="rep-active-label">Only resources with</span><code class="rep-active-what"></code><button type="button" class="icon-btn js-rep-clear">Clear</button></div>':"","</div>"].join("")}function il(e){let t=nr.filter(r=>e[r]>0).map(r=>`<span class="c-${r}">${v(re[r])}${e[r]}${H(` ${Ve[r]}`)}</span>`);return t.length===0?"":`<span class="mini">${t.join("")}</span>`}function aa(e,t,r,n,o=!1){return['<summary class="grp-sum">','<span class="chev">\u25B6</span>',`<span class="grp-name">${v(e)}</span>`,`<span class="badge">${t}${H(t===1?" resource":" resources")}</span>`,il(r),n?`<span class="hint">${v(n)}</span>`:"",`<span class="rv-n rv-ui">0 of ${t} reviewed</span>`,o?ll(e):"","</summary>"].join("")}function ll(e){return`<button type="button" class="icon-btn rv-tog rv-mod rv-ui" aria-pressed="false"><span class="rv-bl">Mark module reviewed</span>${H(` ${e}`)}</button>`}function dl(e,t,r){let n=e.members.map(a=>na(a.res,a.anchor,a.open,!1,t.rows[a.index],!0,r)).join(""),o=e.typeHint===void 0?"":` data-type-hint="${v(e.typeHint)}"`;return[`<details class="grp grp-type" id="${v(e.id)}" data-type="${v(e.type)}"${o}${e.open?" open":""}>`,aa(e.type,e.members.length,e.tally,e.hint),`<div class="grp-body">${n}</div>`,"</details>"].join("")}function cl(e,t,r){return[`<details class="grp grp-mod" id="${v(e.id)}"${e.open?" open":""}>`,aa(wt(e.module),e.size,e.tally,"",!0),`<div class="grp-body">${e.types.map(n=>dl(n,t,r)).join("")}</div>`,"</details>"].join("")}function ul(e,t){return ot(e.map(r=>({module:r.res.module,p:r}))).map(([r,n])=>{let o=n.map(({p:a})=>na(a.res,a.anchor,a.open,!0,void 0,!1,t)).join("");return`<div class="module" data-module="${v(r)}"><h3>${v(wt(r))}</h3>${o}</div>`}).join("")}function pl(e){return e.length<=1?e.join(""):`${e.slice(0,-1).join(", ")} and ${e[e.length-1]}`}function fl(e,t,r){if(ce(e.counts)===0&&e.resources.length===0){let n=[["outputs",e.outputs.length],["drift",e.drift.length],["data-reads",Wr(e)]].filter(([,a])=>a>0).map(([a,i])=>`${ia[a]} (${i})`),o=n.length===0?"No changes. Infrastructure matches the configuration.":`No resource changes. See ${pl(n)}.`;return`<div class="empty"><div class="big">\u2713</div><div>${v(o)}</div></div>`}return sl(e.counts,e.resources,t.repeat.patterns.length>0)+bl(e,t.repeat)+`<div class="tree">${t.groups.map(n=>cl(n,t.repeat,r)).join("")}</div><div class="no-results">No resources match the current filter.</div><div class="rv-empty rv-ui" hidden>Every resource that matches is reviewed and hidden. <button type="button" class="icon-btn js-show-rv">Show reviewed</button></div>`}var Qo=5;function hl(e,t,r){if(e.length+t.length<=r)return[e,t];let n=Math.floor(r/2);return e.length<=n?[e,z(t,r-e.length)]:t.length<=n?[z(e,r-t.length),t]:[z(e,n),z(t,r-n)]}var zr=2e4;function Zo(e){let t={path:e.path,segments:[],kind:e.kind,before:e.before,after:e.after,beforeSensitive:!1,afterSensitive:!1,unknown:!1,forcesReplacement:!1},r=e.kind==="add"?"":F(e.before),n=e.kind==="remove"?"":F(e.after),[o,a]=hl(r,n,at);return{attr:t,line:ar(t,o,a," rep-line"),cut:o!==r||a!==n}}function gl(e,t,r,n){let o=r-n;if(n===0)return`<span class="rep-skip rv-ui">${r===1?"It has":`All ${r} have`} other changes</span>`;let a=o===0?"Mark reviewed":`Mark ${n} of ${r} reviewed`;return[`<button type="button" class="icon-btn rv-tog rv-pat rv-ui" data-rep-mark="${t}" aria-pressed="false">`,`<span class="rv-bl">${a}</span>`,H(` the ${n===1?"resource":`${n} resources`} that only change ${e.path} and other repeated changes`),"</button>",o>0?`<span class="rep-skip rv-ui">${o} ha${o===1?"s":"ve"} other changes</span>`:""].join("")}function ml(e,{attr:t,line:r,cut:n},o,a,i,s,l){let d="";n&&(d=`<details class="rep-full"><summary>${[e.kind==="add"?void 0:e.before,e.kind==="remove"?void 0:e.after].some(m=>m!==void 0&&F(m,{pretty:!0,expand:!0,maxLength:1/0}).length>zr)?`First ${zr} characters`:"Whole value"}</summary>${Me(t,!1,zr)}</details>`);let c=s?'<span class="rep-same">differs from a change shown alike</span>':"",u=(h,f)=>`<b>${h}</b> ${f}${h===1?"":"s"}`;return['<div class="rep-row">',`<div class="rep-diff">${r}${c}${d}</div>`,`<span class="rep-n">${u(a,"resource")} \xB7 ${u(i,"module")}</span>`,'<span class="rep-acts">',`<button type="button" class="icon-btn rep-list js-rep-list" data-rep-list="${o}" aria-pressed="false">`,`List${H(` the ${a} resources changing ${e.path}`)}</button>`,gl(e,o,a,l),"</span>","</div>"].join("")}function bl(e,t){let r=t.patterns.length;if(r===0)return"";let n=t.patterns.map(({change:l})=>Zo(l)),o=new Map;for(let{line:l}of n)o.set(l,(o.get(l)??0)+1);let a=t.patterns.map(({change:l,members:d},c)=>{let u=n[c]??Zo(l),h=new Set(d.map(g=>e.resources[g]?.module??"")).size,f=d.filter(g=>{let m=e.resources[g];return m!==void 0&&ra(m,t.rows[g])}).length;return ml(l,u,c,d.length,h,(o.get(u.line)??0)>1,f)}),i=a.length>Qo+1?Qo:a.length,s=e.resourcesTruncated?`<p class="rep-cap">Counted over the ${e.resources.length} resources listed here, of ${e.resourcesTruncated.total} in the plan.</p>`:"";return['<details class="rep-card" open>','<summary class="rep-sum">','<span class="chev">\u25B6</span>','<span class="rep-title">Repeated changes</span>',`<span class="badge">${r}${H(r===1?" change":" changes")}</span>`,'<span class="hint">Identical attribute changes, shown once. While Fold repeated changes is on, the cards of updates below leave them out.</span>',"</summary>",`<div class="rep-body">${s}${a.slice(0,i).join("")}`,i<a.length?`<details class="rep-more"><summary>+${a.length-i} more</summary>${a.slice(i).join("")}</details>`:"","</div>","</details>"].join("")}function Wr(e){let t=(e.dataReads??[]).length;return t===0?0:Math.max(t,e.counts.read)}function vl(e,t,r){let n=e.counts.read>t.length?`<div class="banner">Showing ${t.length} of ${e.counts.read} data source reads. Raise <code>max-resources</code> to see the rest.</div>`:"";return['<section class="block">',`<h2>Data source reads (${t.length})</h2>`,'<p class="panel-note">Data sources terraform will read when this plan is applied. Reading a data source changes no infrastructure.</p>',n,ul(t,r),"</section>"].join("")}function wl(e,t){let r=e.resources.filter(d=>Ke(d.action)).length,n=r>0&&r<=Ji,o=e.resources.map((d,c)=>({module:d.module,res:d,index:c})),a=ot(o).flatMap(([,d])=>d.map(({res:c,index:u})=>({res:c,index:u,anchor:Nt(e.slug,c.address,t),open:n&&Ke(c.action)}))),i=e.drift.map((d,c)=>({res:d,index:c,anchor:Nt(`${e.slug}-drift`,d.address,t),open:!1})),s=(e.dataReads??[]).map((d,c)=>({module:d.module,res:d,index:c})),l=Wr(e)===0?[]:ot(s).flatMap(([,d])=>d.map(({res:c,index:u})=>({res:c,index:u,anchor:Nt(e.slug,c.address,t),open:!1})));return{changes:a,drift:i,reads:l}}function yl(e,t){return e.map(n=>wl(n,t)).map((n,o)=>{let a=e[o];return{...n,groups:zn(n.changes,i=>Nt(a.slug,i,t)),repeat:On(a.resources,a.repeated??[])}})}var Hr=3;function xl(e,t,r){return`#${encodeURIComponent(e)}/${t}/${encodeURIComponent(r)}`}function kl(e,t){let r=e.counts.delete+e.counts.replace;if(r===0)return"";let n=t.filter(a=>Ke(a.res.action)).sort((a,i)=>a.index-i.index),o=n.slice(0,Hr).map(a=>`<a class="risk-link js-jump" href="${v(xl(e.slug,"changes",a.anchor))}">${v(a.res.address)}</a>`);return n.length>Hr&&o.push(`<span class="risk-more">+${n.length-Hr} more</span>`),['<div class="banner danger risk">',`<div class="risk-text"><strong>${r} resource(s) will be destroyed or replaced.</strong> Review the highlighted entries before approving.</div>`,o.length>0?`<div class="risk-list">${o.join('<span class="risk-sep" aria-hidden="true">\xB7</span>')}</div>`:"",n.length>0?`<button type="button" class="icon-btn risk-only js-only-risky">Show only these ${n.length}</button>`:"","</div>"].join("")}function $l(e){return["replace","delete"].filter(t=>e[t]>0).map(t=>`<span class="ol-mark c-${t}">${v(re[t])}${e[t]}${H(` ${Ve[t]}`)}</span>`).join("")}function ea(e,t,r,n){return`<button type="button" class="ol-link" data-target="${v(e)}"><span class="ol-name">${v(t)}</span>${$l(n)}<span class="ol-rv rv-ui">0<span aria-hidden="true">/</span><span class="sr"> of</span></span><span class="ol-n">${r}${H(r===1?" resource":" resources")}</span><span class="sr rv-ui"> reviewed</span></button>`}function Al(e,t,r){if(t.length===0)return"";let n=t.map(o=>{let a=wt(o.module),i=o.types.map(s=>`<li>${ea(s.id,s.type,s.members.length,s.tally)}</li>`).join("");return['<li class="ol-mod">','<div class="ol-row">',`<button type="button" class="ol-toggle" aria-expanded="${o.open}" aria-label="Types in ${v(a)}"><span class="chev">\u25B6</span></button>`,ea(o.id,a,o.size,o.tally),"</div>",`<ul class="ol-types"${o.open?"":" hidden"}>${i}</ul>`,"</li>"].join("")}).join("");return`<nav class="outline" data-ws="${v(e.slug)}" aria-label="Outline"${r?"":" hidden"}><ul>${n}</ul></nav>`}var sa=["changes","outputs","drift","modules","data-reads","providers"],ia={changes:"Changes",outputs:"Outputs",drift:"Drift",modules:"Modules","data-reads":"Data reads",providers:"Providers"},qr=(e,t)=>`${e}--tab-${t}`,Fr=(e,t)=>`${e}--panel-${t}`,Vr="main",Sl=["ws-picker","skin-select","theme-toggle",Vr];function Cl(e){let t=new Set(Sl);for(let r of e)for(let n of sa)t.add(qr(r.slug,n)),t.add(Fr(r.slug,n));return t}function Tl(e,t){return['<div class="rv-head rv-ui">',`<span class="rv-count"><b class="rv-d">0</b> of ${e} reviewed</span>`,'<button type="button" class="icon-btn js-rv-next rv-narrow">Next unreviewed</button>',t>0?'<button type="button" class="icon-btn js-rv-risky rv-narrow">Destructive first</button>':"",'<button type="button" class="icon-btn rv-tog js-rv-plan" aria-pressed="false"><span class="rv-bl">Mark plan reviewed</span></button>','<button type="button" class="link-btn js-rv-reset rv-narrow" disabled>Clear all marks</button>',"</div>"].join("")}function Ol(e,t,r,n,o,a,i){let s=[];e.directory&&s.push(`<span>dir <code>${v(e.directory)}</code></span>`),e.workspace&&s.push(`<span>workspace <code>${v(e.workspace)}</code></span>`),s.push(`<span>terraform <code>${v(e.terraformVersion)}</code></span>`),s.push(`<span>generated <code>${v(e.generatedAt)}</code></span>`);let l=[];e.errored&&l.push('<div class="banner danger"><strong>This plan errored.</strong> Terraform could not complete planning, so the changes below may be incomplete.</div>'),l.push(kl(e,t.changes)),e.resourcesTruncated&&l.push(`<div class="banner">Showing ${e.resourcesTruncated.shown} of ${e.resourcesTruncated.total} changed resources. Raise <code>max-resources</code> to see the rest.</div>`);let d={changes:{count:ce(e.counts),render:()=>fl(e,t,o)},outputs:{count:e.outputs.length,render:()=>qo(e,r,a)},drift:{count:e.drift.length,render:()=>i},modules:{count:0,render:()=>""},"data-reads":{count:Wr(e),render:()=>vl(e,t.reads,o)},providers:{count:(e.providers??[]).length,render:()=>rl(e)}},c=oa&&t.repeat.patterns.length>0,u=sa.filter(p=>p==="changes"||d[p].count>0),h=u.map(p=>{let y=p==="changes";return`<button type="button" class="tab" role="tab" id="${v(qr(e.slug,p))}" data-tab="${p}" aria-controls="${v(Fr(e.slug,p))}" aria-selected="${y}" tabindex="${y?0:-1}">${v(ia[p])}<span class="tab-sep"> </span><span class="n">${d[p].count}</span></button>`}).join(""),f=d.changes.render(),g=u.map(p=>`<div class="tabpanel${p==="changes"&&c?" fold-rep":""}" role="tabpanel" id="${v(Fr(e.slug,p))}" aria-labelledby="${v(qr(e.slug,p))}" data-panel="${p}" tabindex="0"${p==="changes"?"":" hidden"}>${p==="changes"?f:d[p].render()}</div>`).join(""),m=t.changes.length>0,w=m?` data-rv-key="${v(an(n,e.slug,()=>f))}"`:"",k=t.changes.filter(p=>Ke(p.res.action)).length;return[`<section class="ws" data-ws="${v(e.slug)}" data-filter="all"${w} hidden>`,`<div class="ws-head"><h1>${v(e.label)}</h1>${m?Tl(t.changes.length,k):""}<div class="sub">${s.join("")}</div></div>`,nl(e.counts),l.join(""),`<div class="tabs" role="tablist" aria-label="Plan sections">${h}</div>`,g,"</section>"].join("")}function Rl(e){return['<div class="ws-picker-wrap">','<label for="ws-picker">Workspace</label>',`<select class="ws-picker" id="ws-picker">${e.map(r=>`<option value="${v(r.slug)}">${v(r.label)} \u2014 ${v(xe(r.counts))}</option>`).join("")}</select>`,"</div>"].join("")}function El(e,t){let r=e.map((o,a)=>Al(o,t[a]?.groups??[],a===0)).join("");return r===""?"":[`<div class="outline-box"${(t[0]?.groups.length??0)===0?" hidden":""}>`,'<div class="ol-head"><h2>Outline</h2><span class="ol-sub">module \u203A type</span></div>','<input type="search" class="ol-filter" placeholder="Filter outline\u2026" aria-label="Filter outline">',r,'<p class="ol-note">Red and purple counts mark groups that destroy or replace.</p>',"</div>"].join("")}function _l(e,t,r){let n=t.changes.length;if(n===0)return"";let o=t.changes.filter(i=>Ke(i.res.action)).length,a=t.groups.length;return[`<div class="rv-box rv-ui" data-ws="${v(e.slug)}"${r?"":" hidden"}>`,`<div class="rv-top"><h2>Review</h2><span class="rv-count"><b class="rv-d">0</b> of ${n} reviewed</span></div>`,`<progress class="rv-bar" max="${n}" value="0" aria-label="Review progress"></progress>`,`<p class="rv-mods">0 of ${a} module${a===1?"":"s"} fully reviewed</p>`,'<div class="rv-acts">','<button type="button" class="icon-btn js-rv-next">Next unreviewed<span class="kbd kb-hint" aria-hidden="true">n</span></button>',o>0?'<button type="button" class="icon-btn js-rv-risky">Destructive first</button>':"","</div>",'<button type="button" class="icon-btn rv-tog js-rv-plan" aria-pressed="false"><span class="rv-bl">Mark entire plan reviewed</span></button>','<p class="rv-note">',o>0?`Asks to confirm while a destroy or replace is unreviewed (<span class="rv-dn">${o}</span> now). `:"",'<button type="button" class="link-btn js-rv-reset" disabled>Clear all marks</button>',"</p>","</div>"].join("")}function jl(e,t){let n=e.map((a,i)=>_l(a,t[i],i===0)).join("")+El(e,t);if(e.length<2)return n===""?"<div></div>":`<aside class="sidebar">${n}</aside>`;let o=e.map(a=>{let i=["create","update","replace","delete"].map(s=>{let l=a.counts[s];return`<span class="${l===0?"zero":`c-${s}`}">${v(re[s])}${l}</span>`}).join("");return[`<button type="button" class="ws-link" data-ws="${v(a.slug)}">`,`<span class="name">${v(a.label)}</span>`,a.directory?`<span class="dir">${v(a.directory)}</span>`:"",`<span class="mini">${i}</span>`,"</button>"].join("")}).join("");return`<aside class="sidebar"><h2>Workspaces (${e.length})</h2><nav aria-label="Workspaces">${o}</nav>${n}</aside>`}function Ll(e){let t=e.meta,r=[];if(t.repo&&r.push(`<span>${v(t.repo)}</span>`),t.prNumber){let o=t.repo?Y(`https://github.com/${t.repo}/pull/${t.prNumber}`):void 0,a=`#${t.prNumber}`;r.push(o?`<a href="${v(o)}" rel="noopener noreferrer">${v(a)}</a>`:`<span>${v(a)}</span>`)}t.sha&&r.push(`<code>${v(t.sha.slice(0,7))}</code>`);let n=Y(t.runUrl);return n&&r.push(`<a href="${v(n)}" rel="noopener noreferrer">workflow run</a>`),`<div class="meta">${r.join("")}</div>`}var Il=[[["j","k"],"next / previous resource"],[["[","]"],"previous / next module"],[["o"],"open or close"],[["v"],"mark reviewed"],[["Shift","v"],"mark module reviewed"],[["n"],"next unreviewed"],[["/"],"filter"]],Nl=[[["j","k"],"next / previous output, in the Outputs tab"]],Pl=[[["j","k"],"next / previous drifted resource, in the Drift tab"],[["o"],"open or close the current drifted resource"]];function Ml(e,t,r){let o=[...e?Il:[],...t?Nl:[],...r?Pl:[]].map(([s,l])=>`<li>${s.map(c=>`<span class="kbd">${v(c)}</span>`).join(s[0]==="Shift"?" + ":" / ")} ${v(l)}</li>`).join(""),a=[...e?["Changes"]:[],...t?["Outputs"]:[],...r?["Drift"]:[]];return['<details class="keys kb-ui" open>',"<summary>Keyboard shortcuts</summary>",`<label class="keys-on"><input type="checkbox" class="js-keys" checked>Single-key shortcuts in ${a.length===1?`the ${a[0]} tab`:`the ${a.slice(0,-1).join(", ")} and ${a[a.length-1]} tabs`}</label>`,`<ul class="keys-list">${o}</ul>`,"</details>",e?'<div class="sr rv-live rv-ui" role="status"></div>':""].join("")}function ta(e){return`'sha256-${Ki("sha256").update(e,"utf8").digest("base64")}'`}var Dl=["default-src 'none'",`script-src ${ta(Ur)}`,`style-src ${ta(Br)}`,"img-src data:","base-uri 'none'","form-action 'none'"].join("; ");function la(e,t={}){let r=t.title??"Terraform plan",n=e.workspaces.length>1,o=t.theme??mt,a=Cl(e.workspaces),i=yl(e.workspaces,a),s=e.workspaces.map(p=>Po(p,a)),l=rt.map(p=>`<option value="${v(p)}"${p===o?" selected":""}>${v(dn[p])}</option>`).join(""),d=Xn(),c=e.workspaces.filter(p=>p.outputs.length>0).length,u=Do(c),h=e.workspaces.flatMap((p,y)=>p.drift.length>0?[{i:y,ws:p,placed:i[y].drift,changes:i[y].changes}]:[]),f=xo(h,wo(h.length)),g=e.workspaces.map(()=>"");h.forEach((p,y)=>g[p.i]=f[y]);let m=i.some(p=>p.changes.length>0),w=c>0,k=i.some(p=>p.drift.length>0);return["<!doctype html>",`<html lang="en" data-theme="light" data-skin="${v(o)}">`,"<head>",'<meta charset="utf-8">',`<meta http-equiv="Content-Security-Policy" content="${v(Dl)}">`,'<meta name="referrer" content="no-referrer">','<meta name="viewport" content="width=device-width, initial-scale=1">','<meta name="robots" content="noindex, nofollow">',`<title>${v(r)}</title>`,`<link rel="icon" href="data:image/svg+xml,${Gi}">`,`<style>${Br}</style>`,"</head>","<body>",`<a class="skip-link" href="#${Vr}">Skip to changes</a>`,'<header class="topbar">',`<div class="brand"><span class="mark">\u25C8</span><span>${v(r)}</span></div>`,Ll(e),'<div class="spacer"></div>','<div class="controls">',`<select class="icon-btn" id="skin-select" aria-label="Colour theme">${l}</select>`,'<button type="button" class="icon-btn" id="theme-toggle">\u263E Dark</button>',"</div>","</header>",'<div class="app">',jl(e.workspaces,i),`<main id="${Vr}" tabindex="-1">${n?Rl(e.workspaces):""}${e.workspaces.map((p,y)=>Ol(p,i[y],s[y],e.meta??{},d,u,g[y])).join("")}${m||w||k?Ml(m,w,k):""}</main>`,"</div>",`<footer>Generated by <strong>tf-diff-viz</strong>${t.version?` ${v(t.version)}`:""} \xB7 ${v(e.generatedAt)} \xB7 sensitive values are redacted before this file is written.</footer>`,`<script>${Ur}</script>`,"</body>","</html>"].join(`
`)}var Pt=2e4,zl=5e3,ft=2e3,Hl=256,ql=["no-op","create","read","update","delete","replace","forget"],Fl=["add","remove","update"],Ye=class extends Error{constructor(t){super(t),this.name="ModelError"}};function Z(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}function B(e,t=""){return typeof e=="string"?e.slice(0,4096):t}function X(e){return typeof e=="string"&&e!==""?e.slice(0,4096):void 0}function Be(e){return typeof e=="number"&&Number.isSafeInteger(e)&&e>=0?e:0}function ue(e,t){return Array.isArray(e)?e.slice(0,t):[]}function ua(e){return ue(e,ft).filter(t=>typeof t=="string").map(t=>B(t))}function ze(e,t=0,r){if(e!==void 0){if(e===null||typeof e=="string"||typeof e=="boolean")return e;if(typeof e=="number")return Number.isFinite(e)?e:null;if(t>=64)return r&&typeof e=="object"&&(r.hit=!0),null;if(Array.isArray(e))return e.map(n=>ze(n,t+1,r)??null);if(typeof e=="object"){let n=Object.create(null);for(let[o,a]of Object.entries(e))n[o]=ze(a,t+1,r)??null;return{...n}}return null}}function pa(e){return ql.includes(e)?e:"no-op"}function Vl(e){let t=Fe();if(!Z(e))return t;for(let r of Object.keys(t))t[r]=Be(e[r]);return t}function Wl(e,t){let r=Vl(e),n=Fe();for(let o of t)for(let a of o)n[a.action]+=1;for(let o of Pe)r[o]=Math.max(r[o],n[o]);return r}function Kl(e){if(Z(e))return{path:B(e.path),segments:ue(e.segments,256).filter(t=>typeof t=="string"||typeof t=="number"&&Number.isFinite(t)),kind:Fl.includes(e.kind)?e.kind:"update",before:ze(e.before),after:ze(e.after),beforeSensitive:e.beforeSensitive===!0,afterSensitive:e.afterSensitive===!0,unknown:e.unknown===!0,...e.partlyUnknown===!0?{partlyUnknown:!0}:{},forcesReplacement:e.forcesReplacement===!0}}function Jl(e,t){if(!Array.isArray(e))return;let r=new Set;for(let n of ue(e,ft))typeof n=="string"&&n!==""&&n.length<=Hl&&r.add(n);return[...r].sort().slice(0,Math.min(50,t))}function fa(e){if(!Z(e)||typeof e.address!="string")return;let t=e.index,r=X(e.actionReason),n=X(e.importId),o=X(e.previousAddress),a=X(e.deposed),i=Be(e.unchangedCount),s=Jl(e.unchangedPaths,i),l=e.attrs,d=ue(l,zl).map(Kl).filter(c=>c!==void 0);return{address:B(e.address),module:B(e.module),type:B(e.type),name:B(e.name),...typeof t=="string"||typeof t=="number"&&Number.isFinite(t)?{index:typeof t=="string"?B(t):t}:{},mode:e.mode==="data"?"data":"managed",provider:B(e.provider),action:pa(e.action),...r?{actionReason:r}:{},createBeforeDestroy:e.createBeforeDestroy===!0,...n?{importId:n}:{},...o?{previousAddress:o}:{},...a?{deposed:a}:{},attrs:d,unchangedCount:i,...s?{unchangedPaths:s}:{},forcesReplacementPaths:ua(e.forcesReplacementPaths),attrsTruncated:e.attrsTruncated===!0||Array.isArray(l)&&d.length<l.length}}function da(e){return ue(e,Pt).map(fa).filter(t=>t!==void 0)}function Gl(e,t){let r=[],n=new Map;for(let i of ue(e.drift,Pt)){let s=fa(i);s&&(r.push(s),Z(i)&&i.outcome!==void 0&&n.set(s,i.outcome))}let o=!Z(e.resourcesTruncated)&&Array.isArray(e.resources)&&e.resources.length<=Pt,a=ao(r,t,i=>{if(o)return"unplanned";let s=i.action==="delete"?"deleted-unplanned":"unplanned";return n.get(i)===s?"unplanned":"cut"});return r.forEach((i,s)=>{n.has(i)&&(i.outcome=a[s])}),r}function Kr(e){return typeof e=="string"&&e!==""?z(e,512):void 0}function Yl(e){if(!Z(e)||typeof e.name!="string")return;let t=e.sensitive===!0,r=e.unknown===!0,n={hit:!1},o={name:mr(e.name),action:pa(e.action),before:t?void 0:ze(e.before,0,n),after:t||r?void 0:ze(e.after,0,n),sensitive:t,unknown:r};if(t)return o;let a=Kr(e.type),i=Kr(e.priorType);if(a&&(o.type=a),i&&(o.priorType=i),(n.hit||e.tooDeep===!0)&&(o.tooDeep=!0),!r){let s=po(e.afterUnknown);s!==void 0&&(o.afterUnknown=s)}return o}var Xl=["object","array","string","number","bool","null"];function ca(e){return typeof e=="number"&&Number.isSafeInteger(e)&&e>=0?e:void 0}function Ql(e){if(!Z(e)||typeof e.name!="string")return;let t=mr(e.name);if(e.sensitive===!0)return{name:t,sensitive:!0};let r={name:t,sensitive:!1},n=Kr(e.type);n&&(r.type=n);let o=e.kind;if(Xl.includes(o)){r.kind=o;let i=ca(e.count);(o==="object"||o==="array")&&i!==void 0&&(r.count=i)}let a=ca(e.size);return a!==void 0&&(r.size=a),r}function Zl(e){if(!Z(e)||!Array.isArray(e.outputs))return;let t=ue(e.outputs,2e3).map(Ql).filter(r=>r!==void 0);if(t.length!==0)return{total:Math.max(Be(e.total),t.length),outputs:t}}function ed(e){if(!Z(e)||typeof e.name!="string")return;let t=e.redacted===!0,r=t?void 0:ze(e.value),n=ua(e.references);return{name:B(e.name),...r!==void 0?{value:r}:{},computed:e.computed===!0,redacted:t,...n.length>0?{references:n}:{}}}function td(e){if(!Z(e)||typeof e.name!="string")return;let t=X(e.alias),r=X(e.versionConstraint);return{key:B(e.key,B(e.name)),name:B(e.name),label:B(e.label,B(e.name)),...t?{alias:t}:{},fullName:B(e.fullName),...r?{versionConstraint:r}:{},module:B(e.module),settings:ue(e.settings,ft).map(ed).filter(n=>n!==void 0),resourceCount:Be(e.resourceCount),changeCount:Be(e.changeCount),inferred:e.inferred===!0}}function rd(e){if(!Z(e))return{};let t={},r=X(e.repo);r&&/^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/.test(r)&&(t.repo=r);let n=X(e.sha);n&&/^[0-9a-f]{7,64}$/i.test(n)&&(t.sha=n);let o=X(e.ref);o&&(t.ref=o.slice(0,256));let a=e.prNumber;typeof a=="number"&&Number.isSafeInteger(a)&&a>0&&(t.prNumber=a);let i=X(e.runId);i&&/^[0-9]{1,20}$/.test(i)&&(t.runId=i);let s=Y(e.runUrl);s&&(t.runUrl=s);let l=X(e.actor);return l&&(t.actor=l.slice(0,100)),t}function ha(e){if(!Z(e))throw new Ye("not a JSON object");if(typeof e.schema!="number"||!Number.isInteger(e.schema))throw new Ye("missing schema version");if(typeof e.label!="string"||e.label.trim()==="")throw new Ye("missing label");if(!Array.isArray(e.resources))throw new Ye("missing resources");let t=e.label.slice(0,200),r=X(e.directory),n=X(e.workspace),o=X(e.planTimestamp),a=Y(e.reportUrl),i=da(e.resources),s=nd(e.resourcesTruncated,e.resources.length,i.length),l=da(e.dataReads),d=An(e.repeatThreshold),c=Zl(e.unchangedOutputs);return{schema:e.schema,label:t,slug:vn(B(e.slug,t)),...r?{directory:r}:{},...n?{workspace:n}:{},terraformVersion:B(e.terraformVersion).slice(0,64),formatVersion:B(e.formatVersion).slice(0,64),...o?{planTimestamp:o.slice(0,64)}:{},generatedAt:B(e.generatedAt).slice(0,64),errored:e.errored===!0,counts:Wl(e.counts,[i,l]),resources:i,dataReads:l,...e.dataReadsInMarkdown===!0?{dataReadsInMarkdown:!0}:{},repeated:Array.isArray(e.repeated)?Tn(i,d):[],repeatThreshold:d,drift:Gl(e,i),outputs:ue(e.outputs,ft).map(Yl).filter(u=>u!==void 0),...c?{unchangedOutputs:c}:{},providers:ue(e.providers,ft).map(td).filter(u=>u!==void 0),...a?{reportUrl:a}:{},meta:rd(e.meta),...s?{resourcesTruncated:s}:{}}}function nd(e,t,r){let n=Z(e)?{shown:Be(e.shown),total:Be(e.total)}:void 0;return t<=Pt?n:{shown:r,total:Math.max(n?.total??0,t)}}function ga(e,t){let r=Y(t.replace(/[?#].*$/,"").replace(/\/+$/,""))?.replace(/\/+$/,"");for(let n of e)r?n.reportUrl=`${r}/index.html#${n.slug}`:delete n.reportUrl;return r}async function od(e){try{let t=await e.request("GET",["user"]);if(typeof t?.login=="string"&&t.login!==""){let r=t.login.toLowerCase();return n=>n.user?.login?.toLowerCase()===r}}catch{}return t=>t.user?.type==="Bot"}async function ad(e){let{octokit:t,owner:r,repo:n,issueNumber:o,marker:a}=e,i=Dr(a),s=await od(t),l=t.paginate(["repos",r,n,"issues",o,"comments"]);for await(let d of l)for(let c of d)if(!(typeof c.body!="string"||!c.body.includes(i))){if(!s(c)){Ne(`Ignoring comment ${c.id}: it carries the marker but was written by someone else.`);continue}return{id:c.id,url:c.html_url}}}async function ma(e){let{octokit:t,owner:r,repo:n,issueNumber:o,body:a,mode:i}=e;if(i==="none")return{action:"skipped"};let s=i==="new"?void 0:await ad(e);if(s&&i==="upsert"){let d=await t.request("PATCH",["repos",r,n,"issues","comments",s.id],{body:{body:a}});return{id:d.id,url:d.html_url,action:"updated"}}if(s&&i==="recreate")try{await t.request("DELETE",["repos",r,n,"issues","comments",s.id])}catch(d){K(`Could not remove the previous comment: ${Mt(d)}`)}let l=await t.request("POST",["repos",r,n,"issues",o,"comments"],{body:{body:a}});return{id:l.id,url:l.html_url,action:"created"}}function Mt(e){return e instanceof Error?e.message:String(e)}async function sd(e){let{octokit:t,owner:r,repo:n,headSha:o,name:a}=e;return(await t.request("GET",["repos",r,n,"commits",o,"check-runs"],{query:{check_name:a,per_page:100}})).check_runs?.[0]?.id}async function ba(e){let{octokit:t,owner:r,repo:n,headSha:o,name:a,conclusion:i,title:s,summary:l,text:d,detailsUrl:c}=e,u={title:s,summary:l,...d?{text:d}:{}},h={conclusion:i,status:"completed",completed_at:new Date().toISOString(),output:u,...c?{details_url:c}:{}},f=async()=>{let g=await t.request("POST",["repos",r,n,"check-runs"],{body:{...h,name:a,head_sha:o}});return{id:g.id,url:g.html_url??void 0,action:"created"}};try{let g=await sd(e);if(g!==void 0)try{let m=await t.request("PATCH",["repos",r,n,"check-runs",g],{body:h});return{id:m.id,url:m.html_url??void 0,action:"updated"}}catch(m){return Ne(`Updating check run ${g} failed, creating a new one: ${Mt(m)}`),await f()}return await f()}catch(g){let m=Mt(g);return m.includes("Resource not accessible")?K(`Could not publish the check run "${a}". Grant \`checks: write\` to the job, or set \`check: false\`. Pull requests from forks cannot create checks with the default token; see the workflow_run recipe in the docs.`):K(`Could not publish the check run "${a}": ${m}`),{action:"failed"}}}import{readFileSync as id}from"node:fs";var ht;function va(){if(ht)return ht;ht={};let e=process.env.GITHUB_EVENT_PATH;if(e)try{let t=JSON.parse(id(e,"utf8"));typeof t=="object"&&t!==null&&!Array.isArray(t)&&(ht=t)}catch{}return ht}function wa(){let e=va().pull_request;return typeof e=="object"&&e!==null?e:void 0}function ld(){let e=wa();if(e?.number)return e.number;let t=va().issue;if(t?.pull_request!==void 0&&t.number)return t.number}function dd(){let e=process.env.GITHUB_REPOSITORY??"",[t,r,...n]=e.split("/");if(!t||!r||n.length>0)throw new Error("GITHUB_REPOSITORY is missing or malformed; this action must run inside a GitHub workflow.");return{owner:t,repo:r}}function ya(e={}){let t=process.env.GITHUB_SERVER_URL||"https://github.com",{owner:r,repo:n}=dd(),o=`${r}/${n}`,a=wa(),i=process.env.GITHUB_RUN_ID,s={owner:r,repo:n,slug:o,headSha:e.headSha||a?.head?.sha||process.env.GITHUB_SHA||"",serverUrl:t},l=e.prNumber??ld();l&&(s.prNumber=l);let d=a?.head?.ref||process.env.GITHUB_REF;d&&(s.ref=d),i&&(s.runId=i,s.runUrl=`${t}/${o}/actions/runs/${i}`);let c=process.env.GITHUB_ACTOR;return c&&(s.actor=c),s}function Dt(e,t){let r=Ze(e).trim().toLowerCase();if(r==="")return t;if(["true","yes","on","1"].includes(r))return!0;if(["false","no","off","0"].includes(r))return!1;throw new Error(`Input "${e}" must be a boolean, got "${r}".`)}function xa(e,t){let r=Ze(e).trim();if(r==="")return t;let n=Number(r);if(!Number.isFinite(n)||n<0)throw new Error(`Input "${e}" must be a non-negative number, got "${r}".`);return n}function ae(e,t=""){let r=Ze(e).trim();return r===""?t:r}function ka(e="github-token"){let t=Ze(e).trim();return t===""?void 0:t}function Xe(e){return e instanceof Error?e.stack||e.message:String(e)}async function $a(e){if(!process.env.GITHUB_STEP_SUMMARY){Ne("GITHUB_STEP_SUMMARY is not set; skipping the job summary.");return}try{Yr(e)}catch(t){K(`Could not write the job summary: ${Xe(t)}`)}}var Ca=["upsert","recreate","new","none"];function hd(e){let t=e.trim().toLowerCase();if(t==="")return"upsert";if(Ca.includes(t))return t;throw new Error(`Invalid comment value "${e}". Expected one of: ${Ca.join(", ")}.`)}function gd(e){return e.split(/[\n,]/).map(t=>t.trim()).filter(t=>t!=="")}var md="tf-diff-viz.json",bd=12,Ta=64*1024*1024;async function Oa(e,t){if(t>bd)return[];let r=await ud(e,{withFileTypes:!0}).catch(()=>[]),n=[];for(let o of r){let a=gt(e,o.name);o.isDirectory()?n.push(...await Oa(a,t+1)):o.isFile()&&o.name===md&&n.push(a)}return n}async function vd(e){let t=(await Oa(e,0)).sort();Ie(`Found ${t.length} plan model(s) under ${e}.`);let r=[];for(let o of t)try{let{size:a}=await fd(o);if(a>Ta){K(`Skipping ${o}: larger than ${Ta} bytes.`);continue}let i=ha(JSON.parse(await pd(o,"utf8")));if(i.schema>2){K(`Skipping ${o}: it was written by a newer tf-diff-viz (schema ${i.schema} > ${2}). Use the same action version for the report and aggregate steps.`);continue}r.push(i)}catch(a){K(`Skipping ${o}: ${Xe(a)}`)}r.sort((o,a)=>o.label.localeCompare(a.label));let n=new Set;for(let o of r)o.slug=wn(o.slug,n);return r}async function wd(){let e=Sa(ae("reports-dir","tf-diff-viz-reports")),t=Sa(ae("out-dir","tf-diff-viz-site")),r=ae("title","Terraform plan"),n=cn(ae("theme")),o=ae("marker",Mr),a=Zr(ae("fail-on")),i=hd(ae("comment")),s=ae("base-url"),l=ya({prNumber:xa("pr-number",0)||void 0,headSha:ae("head-sha")||void 0}),d=await vd(e),c=ga(d,s);s&&!c&&K("Ignoring base-url: it must be an http(s) URL without credentials. Report links are omitted.");let u=gd(ae("expected-workspaces")),h=new Set(d.map(A=>A.label)),f=u.filter(A=>!h.has(A));f.length>0&&K(`No plan model was found for: ${f.join(", ")}.`);let g={schema:2,generatedAt:new Date().toISOString(),workspaces:d,counts:d.reduce((A,O)=>Xr(A,O.counts),Fe()),meta:{repo:l.slug,sha:l.headSha,...l.ref?{ref:l.ref}:{},...l.prNumber?{prNumber:l.prNumber}:{},...l.runId?{runId:l.runId}:{},...l.runUrl?{runUrl:l.runUrl}:{}}};Ie(`Aggregated ${d.length} workspace(s): ${xe(g.counts)}.`);let m={title:r,marker:o,...l.runUrl?{runUrl:l.runUrl}:{},...f.length>0?{missingWorkspaces:f}:{}};await cd(t,{recursive:!0}),await Aa(gt(t,"index.html"),la(g,{title:r,theme:n}),"utf8"),await Aa(gt(t,"tf-diff-viz.json"),`${JSON.stringify(g,null,2)}
`,"utf8"),Ie(`Wrote ${gt(t,"index.html")}`),Dt("job-summary",!0)&&await $a(Go(g,m));let w=d.some(A=>A.errored),k=w||f.length>0,p=en(g.counts,w,a);p.conclusion==="success"&&f.length>0&&a!=="none"&&(p={conclusion:"failure",reason:`No plan was reported for: ${f.join(", ")}. Those jobs most likely failed.`});let y=ka();if(i!=="none")if(!l.prNumber)Ie("Not running against a pull request; skipping the comment.");else if(!y)K("No `github-token` provided; skipping the pull request comment.");else{let{body:A,level:O}=Lt(g,m);O!=="full"&&Ie(`The full diff did not fit in a comment, posted at "${O}" detail instead. Publish the HTML report or read the job summary for everything.`);try{let R=await ma({octokit:Ht(y),owner:l.owner,repo:l.repo,issueNumber:l.prNumber,marker:o,body:A,mode:i});R.url&&(Ie(`Comment ${R.action}: ${R.url}`),J("comment-url",R.url))}catch(R){K(`Could not post the pull request comment: ${Xe(R)}. The job needs \`pull-requests: write\`.`)}}if(Dt("check",!0)&&y){let A=k?`Plan errored \u2014 ${xe(g.counts)}`:xe(g.counts),O=await ba({octokit:Ht(y),owner:l.owner,repo:l.repo,headSha:l.headSha,name:ae("check-name","terraform plan"),conclusion:p.conclusion,title:A,summary:Lt(g,{...m,includeMarker:!1,maxLength:Vo-512}).body,detailsUrl:c?`${c}/index.html`:l.runUrl||""});O.url&&J("check-url",O.url)}J("workspaces",d.length),J("create",g.counts.create),J("update",g.counts.update),J("delete",g.counts.delete),J("replace",g.counts.replace),J("total",ce(g.counts)),J("destructive",Ae(g.counts)),J("has-changes",ce(g.counts)>0),J("missing",f.join(",")),J("summary",xe(g.counts)),J("out-dir",t),J("report-file",gt(t,"index.html")),p.conclusion==="failure"&&Dt("fail-step",!0)?Bt(p.reason):p.conclusion==="failure"&&K(p.reason)}wd().catch(e=>{Bt(Xe(e))});
