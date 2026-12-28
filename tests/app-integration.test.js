import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import * as ui from "../ui.js";
import {createAppController} from "../app-controller.js";
const code = readFileSync(
  new URL("../radar-app.js", import.meta.url),
  "utf8",
).replace(/^import\s[\s\S]*?;\r?\n/gm, "");
async function boot({ premium = true, fail = false } = {}) {
  const dom = new JSDOM(
    readFileSync(new URL("../radar.html", import.meta.url), "utf8"),
    { url: "http://offline.test/radar.html" },
  );
  globalThis.document = dom.window.document;
  let callback;
  const calls = [];
  const context = {
    document: dom.window.document,
    window: dom.window,
    location: dom.window.location,
    URL,
    AbortController,
    Promise,
    API_BASE: "https://offline.invalid",
    firebaseApp: {},
    auth: {},
    ...ui,
    createAppController:options=>createAppController({...options,window:dom.window,document:dom.window.document}),
    setupBetaPush:()=>({refresh:async()=>{},revoke:async()=>{}}),
    pushCapability: () => false,
    enablePush: () => {
      throw Error("push not expected");
    },
    disablePush: () => {},
    registerPwa: async () => null,
    signOut: async () => callback(null),
    onAuthStateChanged: (_auth, fn) => (callback = fn),
    fetch: async (url, opts) => {
      calls.push({ url, opts });
      if (fail) throw Error("offline");
      const path = new URL(url).pathname;
      const data =
        path === "/v1/me"
          ? { isPremium: false, beta_access: premium, mode: "LIVE", push_available: false }
          : path === "/v1/notification-preferences"
            ? { push: false, telegram: false }
            : { items: [], observed_at: null };
      return { ok: true, status: 200, json: async () => data };
    },
  };
  vm.runInNewContext(code, context);
  callback({ getIdToken: async () => "fictitious-id-token" });
  for (let i = 0; i < 15; i++) await new Promise((r) => setImmediate(r));
  return { dom, calls, callback };
}
test("app loads server authorized radar/history/results without Telegram transport", async () => {
  const f = await boot();
  assert.equal(f.calls.length, 6);
  assert.ok(
    f.calls.every(
      (c) => !c.url.includes("telegram") && !c.url.includes("generar-acceso"),
    ),
  );
  assert.match(
    f.dom.window.document.querySelector("#app-status").textContent,
    /Consulta actualizada/,
  );
  assert.ok(f.calls.every((c) => c.opts.cache === "no-store"));
});
test("uninvited beta account never fetches protected market datasets", async () => {
  const f = await boot({ premium: false });
  assert.equal(f.calls.length, 2);
  assert.match(
    f.dom.window.document.querySelector("#radar-items").textContent,
    /invitación/,
  );
});
test("network error removes protected stale data", async () => {
  const f = await boot({ fail: true });
  assert.match(
    f.dom.window.document.querySelector("#radar-items").textContent,
    /No pudimos verificar/,
  );
});
test("sign out clears all private cards and link", async () => {
  const f = await boot();
  f.dom.window.document.querySelector("#radar-items").textContent =
    "PRIVATE_PREVIOUS_USER_DATA";
  f.callback(null);
  assert.doesNotMatch(
    f.dom.window.document.body.textContent,
    /PRIVATE_PREVIOUS_USER_DATA/,
  );
  assert.ok(f.dom.window.document.querySelector("#telegram-link").hidden);
});
test("bottom navigation selects results without reloading or requesting permissions", async () => {
  const f = await boot();
  f.dom.window.location.hash = "#resultados";
  f.dom.window.dispatchEvent(new f.dom.window.HashChangeEvent("hashchange"));
  assert.equal(
    f.dom.window.document.querySelector("[data-panel=resultados]").hidden,
    false,
  );
  assert.equal(
    f.dom.window.document.querySelector("[data-panel=radar]").hidden,
    true,
  );
});
