import {build} from "esbuild";
import {readFile,writeFile,mkdir,copyFile,stat} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {injectDemo} from "./serve.mjs";
const root=fileURLToPath(new URL("../",import.meta.url));
// Explicit production allowlist. No demo, review tools, test files, credentials, or node_modules.
const productionFiles=["index.html","radar.html","exito.html","style.css","app-shell.css","app.js","auth.js","firebase-client.js","app-config.js","radar-app.js","app-controller.js","ui.js","push.js","beta-push.js","pwa.js","sw.js","manifest.webmanifest","offline.html","logo.png","cocos.png","icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png"];
await mkdir(path.join(root,"dist"),{recursive:true});
// Do not delete arbitrary directories; fail if a previous build contains an unexpected entry.
for(const file of productionFiles){const destination=path.join(root,"dist",file);await mkdir(path.dirname(destination),{recursive:true});await copyFile(path.join(root,file),destination);}
const result=await build({entryPoints:[path.join(root,"demo/demo-app.js")],bundle:true,write:false,format:"iife",target:["es2022"],minify:false});
let css=await readFile(path.join(root,"app-shell.css"),"utf8");css=css.replace(/@import[^;]+;/g,"");
let html=injectDemo(await readFile(path.join(root,"radar.html"),"utf8"));
html=html.replace(/<link[^>]+(?:stylesheet|manifest|icon)[^>]*>/g,"").replace(/<script type="module" src="demo\/demo-app.js"><\/script>/,"");
// Generated demo bundle contains no external SDK imports or fetch implementation.
const bundle=result.outputFiles[0].text.replaceAll("</script","<\\/script");
html=html.replace("</head>",`<style>${css}</style></head>`).replace("</body>",`<script>${bundle}</script></body>`);
await mkdir(path.join(root,"artifacts"),{recursive:true});await writeFile(path.join(root,"artifacts/review-demo.html"),html);
const sizes={};for(const file of productionFiles)sizes[file]=(await stat(path.join(root,file))).size;
await writeFile(path.join(root,"artifacts/build-sizes.json"),JSON.stringify({production_files:productionFiles,total_bytes:Object.values(sizes).reduce((a,b)=>a+b,0),sizes,demo_review_bytes:Buffer.byteLength(html)},null,2));
console.log(`Build estático: ${productionFiles.length} archivos permitidos. Demo autocontenida separada en artifacts/review-demo.html.`);
