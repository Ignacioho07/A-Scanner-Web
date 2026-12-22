// Development server only: loopback, no external proxy, no Firebase/MP/Push transport.
import http from "node:http";
import {readFile,stat} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import path from "node:path";
export const projectRoot=fileURLToPath(new URL("../",import.meta.url));
const types={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".png":"image/png",".webmanifest":"application/manifest+json"};
export function assertReviewEnvironment(env={},demo=false) {
  if(env.NODE_ENV==="production" || env.RENDER==="true" || env.NETLIFY==="true" || env.VERCEL==="1")throw Error("El servidor de revisión no puede ejecutarse en producción.");
  return demo===true;
}
export const demoMarkup=`<aside id="demo-banner" role="status" style="position:sticky;top:0;z-index:60;background:#ffd477;color:#201b0c;padding:13px 20px;font:700 13px/1.5 system-ui">MODO DEMO — Datos de ejemplo. No corresponden al mercado actual.</aside>
<section id="demo-controls" aria-label="Controles exclusivos de demostración" style="padding:14px 20px;border-bottom:1px solid #354039;display:flex;gap:10px;flex-wrap:wrap;align-items:center"><button class="button secondary" id="demo-replay-flow">Reproducir demostración · Actividad</button><button class="button secondary" id="demo-replay-gap">Reproducir demostración · Precios</button><button class="button secondary" id="demo-next">Siguiente etapa</button><button class="button secondary" id="demo-reset">Ver todos los ejemplos</button><label>Escena de mercado <select id="demo-market" aria-label="Escena ficticia de mercado"><option value="OPEN">Abierto · ficticio</option><option value="CLOSED">Cerrado · ficticio</option></select></label><p id="demo-step" aria-live="polite">Ejemplos completos · sesión ficticia 03/01/2000</p></section>`;
export function injectDemo(html) {return html.replace(/<body([^>]*)>/i,`<body$1>${demoMarkup}`).replace('src="radar-app.js"','src="demo/demo-app.js"');}
export function startPreview({offline=true,demo=false,port=5500,env=typeof process!=="undefined"?process.env:{}}={}) {
  assertReviewEnvironment(env,demo);
  const server=http.createServer(async(req,res)=>{
    try {
      const url=new URL(req.url,"http://localhost");const pathname=decodeURIComponent(url.pathname);
      if(pathname.split(/[\\/]/).some(p=>p.startsWith(".")||["node_modules","tools","tests","dist","artifacts"].includes(p)))throw Error();
      if(!demo && pathname.startsWith("/demo/"))throw Error();
      if(demo && pathname==="/"){res.writeHead(302,{Location:"/radar.html","Cache-Control":"no-store"});res.end();return;}
      const file=path.resolve(projectRoot,"."+(pathname==="/"?"/index.html":pathname));
      if(!file.startsWith(projectRoot)||!(await stat(file)).isFile())throw Error();
      let data=await readFile(file);
      if(demo&&path.basename(file)==="radar.html")data=Buffer.from(injectDemo(data.toString("utf8")));
      if(offline || demo) {
        if(["auth.js","firebase-client.js"].includes(path.basename(file)))data=Buffer.from("// Local review: no external authentication.");
        if(path.basename(file)==="pwa.js")data=Buffer.from("export async function registerPwa(){return null;}");
        if(!demo&&path.basename(file)==="radar-app.js")data=Buffer.from(`import {emptyState} from './ui.js';document.getElementById('app-status').textContent='REVISIÓN LOCAL · Sin sesión real. Usá npm run demo para reproducir ejemplos.';for(const id of ['radar-items','alert-items','result-items'])document.getElementById(id).replaceChildren(emptyState());`);
        if(path.basename(file)==="sw.js"){res.writeHead(410,{"Cache-Control":"no-store"});res.end("No worker in local review");return;}
      }
      res.writeHead(200,{"Content-Type":types[path.extname(file)]||"application/octet-stream","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"});res.end(data);
    } catch {res.writeHead(404,{"Cache-Control":"no-store"});res.end("Not found");}
  });
  server.listen(port,"127.0.0.1",()=>console.log(`Revisión ${demo?"DEMO":"offline"}: http://127.0.0.1:${server.address().port}`));return server;
}
if(typeof process!=="undefined"&&process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))startPreview({demo:process.argv.includes("--demo"),port:Number(process.env.PORT||5500)});
