import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {JSDOM} from "jsdom";
import {createAppController} from "../app-controller.js";
test("invite without paid membership opens radar; purchase and transports stay disabled",async()=>{
 const d=new JSDOM(readFileSync(new URL("../radar.html",import.meta.url),"utf8"),{url:"http://localhost/radar.html"});
 globalThis.document=d.window.document;
 const calls=[];
 const controller=createAppController({window:d.window,document:d.window.document,privateBeta:true,api:async path=>{
  calls.push(path);if(path==="/v1/me")return {isPremium:false,beta_access:true,mode:"LIVE",push_available:false};
  if(path==="/v1/notification-preferences")return {push:false,telegram:false};
  return {items:[]};
 }});
 await controller.start({});
 assert.ok(calls.includes("/v1/radar"));assert.ok(calls.includes("/v1/results?limit=30"));
 assert.equal(d.window.document.getElementById("plan-offer").hidden,true);
 for(const id of ["enable-push","telegram-toggle","save-preferences"])assert.equal(d.window.document.getElementById(id).disabled,true);
 assert.match(d.window.document.getElementById("account-state").textContent,/privado/i);
});
test("private service unavailable does not imply payment or premium requirement",async()=>{
 const d=new JSDOM(readFileSync(new URL("../radar.html",import.meta.url),"utf8"),{url:"https://offline.test/radar.html"});
 globalThis.document=d.window.document;
 const controller=createAppController({window:d.window,document:d.window.document,privateBeta:true,api:async()=>{throw Object.assign(Error("private"),{status:503});}});
 await controller.start({email:"guest@example.test"});
 const doc=d.window.document;
 assert.match(doc.getElementById("app-status").textContent,/Firebase/);
 assert.doesNotMatch(doc.getElementById("account-state").textContent,/Premium/);
 assert.equal(doc.getElementById("commercial-settings").hidden,true);
 assert.equal(doc.getElementById("beta-notification-info").hidden,false);
 assert.equal(doc.getElementById("plan-offer").hidden,true);
});
test("private authorized profile identifies access and account without payment",async()=>{
 const d=new JSDOM(readFileSync(new URL("../radar.html",import.meta.url),"utf8"),{url:"https://offline.test/radar.html#perfil"});
 globalThis.document=d.window.document;
 const controller=createAppController({window:d.window,document:d.window.document,privateBeta:true,api:async path=>path==="/v1/me"?{beta_access:true,mode:"LIVE",isPremium:false}:{items:[]}});
 await controller.start({email:"guest@example.test"});
 const doc=d.window.document;
 assert.match(doc.getElementById("account-state").textContent,/Acceso privado autorizado/);
 assert.equal(doc.getElementById("account-email").textContent,"guest@example.test");
 assert.match(doc.getElementById("access-description").textContent,/No necesitás pagar/);
 assert.equal(doc.getElementById("mode").textContent,"Registros reales");
 assert.equal(doc.getElementById("page-title").textContent,"Mi cuenta");
});
