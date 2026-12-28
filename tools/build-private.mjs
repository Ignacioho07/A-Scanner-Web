import {mkdir,copyFile,rm} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import path from "node:path";
const root=fileURLToPath(new URL("../",import.meta.url));
const dest=path.join(root,"private-dist");
const files=["index.html","beta-login.js","radar.html","app-shell.css","style.css","firebase-client.js","app-config.js","radar-app.js","app-controller.js","ui.js","push.js","beta-push.js","pwa.js","sw.js","manifest.webmanifest","offline.html","logo.png","cocos.png","icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png"];
await rm(dest,{recursive:true,force:true});
for(const file of files){const target=path.join(dest,file);await mkdir(path.dirname(target),{recursive:true});await copyFile(path.join(root,file),target);}
console.log("Private PWA: "+files.length+" allowlisted files");
