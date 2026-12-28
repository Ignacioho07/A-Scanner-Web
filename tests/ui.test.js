import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { JSDOM } from "jsdom";
import { card, renderList, accessState, formatMetric, EMPTY } from "../ui.js";
import { pushCapability, enablePush } from "../push.js";
const fixture = (type = "GAP", event = "DETECTED") => ({
  type,
  event,
  ticker: "NVDA.BA",
  title: type === "GAP" ? "Precio desalineado" : "Actividad inusual",
  timestamp: "2026-10-13T14:00:00Z",
  relevance: "Alta",
  mode: "SHADOW",
  plain_summary: "Observación ficticia sólo para pruebas",
  simple_metrics: [
    {
      label: type === "GAP" ? "Diferencia neta estimada" : "Volumen relativo",
      value: 3.5,
      unit: type === "GAP" ? "pct_points" : "x_baseline",
    },
  ],
  technical_metrics: { rvol: 3.5 },
  explanation: "Contexto de prueba",
  disclaimer: "No es recomendación de inversión.",
});
beforeEach(() => {
  globalThis.document = new JSDOM('<main id="items"></main>').window.document;
});
test("GAP renders human title and net difference unit", () => {
  const el = card(fixture());
  assert.match(el.textContent, /Precio desalineado/);
  assert.match(el.textContent, /puntos porcentuales/);
});
test("FLOW renders relative volume without financial return", () => {
  const el = card(fixture("FLOW"));
  assert.match(el.textContent, /3,5× lo habitual/);
  assert.doesNotMatch(el.textContent, /ganaste|rentabilidad|retorno/i);
});
for (const event of ["DETECTED", "UPDATE", "CLOSED"])
  test(`render lifecycle ${event}`, () => {
    const el = card(fixture("FLOW", event));
    assert.match(
      el.textContent,
      {
        DETECTED: /Detección registrada/,
        UPDATE: /Actualización registrada/,
        CLOSED: /Seguimiento finalizado/,
      }[event],
    );
  });
test("advanced details retain technical metrics", () => {
  const el = card(fixture());
  assert.equal(
    el.querySelector("details:last-of-type summary").textContent,
    "Ver análisis avanzado",
  );
  assert.match(el.querySelector("dl").textContent, /rvol3.5/);
});
test("empty list explains absence of verified observations", () => {
  const host = document.querySelector("main");
  renderList(host, []);
  assert.equal(host.textContent, EMPTY);
});
test("non premium does not render financial data", () => {
  const el = accessState(false);
  assert.match(el.textContent, /Premium/);
  assert.equal(el.querySelector("article"), null);
});
test("malicious strings are plain text and cannot execute HTML", () => {
  const item = fixture();
  item.ticker = "<img src=x onerror=alert(1)>";
  item.technical_metrics.test = "<script>unsafe()</script>";
  const el = card(item);
  assert.equal(el.querySelector("img,script"), null);
  assert.match(el.textContent, /<img/);
});
test("outcome without data shows verified empty state", () =>
  assert.match(
    card(fixture(), { result: true }).textContent,
    /observaciones verificadas/,
  ));
test("FLOW result uses only x_baseline observations", () => {
  const item = fixture("FLOW");
  item.outcome = {
    metric_unit: "x_baseline",
    initial_value: 4,
    observations: [
      { horizon: "5", status: "OBSERVED", value: 2, timestamp: item.timestamp },
    ],
    explanation: "Evolución de actividad",
  };
  const text = card(item, { result: true }).textContent;
  assert.match(text, /Inicial: 4× lo habitual/);
  assert.match(text, /5 min: 2× lo habitual/);
  assert.doesNotMatch(text, /MFE|MAE|retorno/);
});
test("missing horizon is not shown as zero", () => {
  const item = fixture();
  item.outcome = {
    metric_unit: "pct_points",
    initial_value: 4,
    observations: [{ horizon: "5", status: "MISSED", value: null }],
  };
  assert.match(
    card(item, { result: true }).textContent,
    /Sin observación verificada/,
  );
});
test("non finite metric is unavailable", () =>
  assert.equal(formatMetric({ value: Infinity }), "Sin datos"));
test("GAP evolution describes desalignment reduction, not a financial return", () => {
  const item = fixture();
  item.outcome = {
    metric_unit: "pct_points",
    initial_value: 4,
    observations: [{ horizon: "5", status: "OBSERVED", value: 2 }],
  };
  const text = card(item, { result: true }).textContent;
  assert.match(text, /Reducción del desalineamiento: 2 puntos porcentuales/);
  assert.doesNotMatch(text, /ganaste|rentabilidad/);
});
test("push fallback when unsupported", () =>
  assert.equal(
    pushCapability({
      available: true,
      supported: false,
      vapid: "public-test-key",
    }),
    false,
  ));
test("push fallback without VAPID", () =>
  assert.equal(
    pushCapability({ available: true, supported: true, vapid: "" }),
    false,
  ));
test("push unavailable by server decision", () =>
  assert.equal(
    pushCapability({
      available: false,
      supported: true,
      vapid: "public-test-key",
    }),
    false,
  ));
test("unconfigured Push never requests permission or transport", async () => {
  let called = false;
  globalThis.Notification = {
    requestPermission() {
      called = true;
      throw Error("permission called");
    },
  };
  await assert.rejects(
    enablePush({ available: false, registration: null }),
    /no está configurado/,
  );
  assert.equal(called, false);
  delete globalThis.Notification;
});
test("manifest starts at app and contains install icons", () => {
  const m = JSON.parse(
    readFileSync(new URL("../manifest.webmanifest", import.meta.url)),
  );
  assert.equal(m.start_url, "./radar.html");
  assert.equal(m.display, "standalone");
  assert.ok(m.icons.some((i) => i.sizes === "512x512"));
  for (const icon of m.icons)
    assert.ok(
      readFileSync(new URL("../" + icon.src, import.meta.url)).length > 0,
    );
});
test("service worker never intercepts auth, API, POST, external or config", () => {
  const events = {};
  const scope = "https://offline.test/";
  vm.runInNewContext(
    readFileSync(new URL("../sw.js", import.meta.url), "utf8"),
    {
      URL,
      self: {
        registration: { scope },
        location: { origin: "https://offline.test" },
        addEventListener: (name, fn) => (events[name] = fn),
      },
    },
  );
  for (const [url, method, auth] of [
    ["/v1/radar", "GET", false],
    ["/ui.js", "GET", true],
    ["https://api.test/private", "GET", false],
    ["/v1/devices", "POST", false],
    ["/firebase-client.js", "GET", false],
    ["/app-config.js", "GET", false],
  ]) {
    let intercepted = false;
    events.fetch({
      request: {
        url: new URL(url, scope).href,
        method,
        headers: { has: () => auth },
        mode: "cors",
      },
      respondWith() {
        intercepted = true;
      },
    });
    assert.equal(intercepted, false, url);
  }
});
test("PWA refuses untrusted push kinds", () => {
  const events = {};
  let sent = false;
  vm.runInNewContext(
    readFileSync(new URL("../sw.js", import.meta.url), "utf8"),
    {
      URL,
      self: {
        registration: {
          scope: "https://offline.test/",
          showNotification() {
            sent = true;
          },
        },
        location: { origin: "https://offline.test" },
        addEventListener: (name, fn) => (events[name] = fn),
      },
    },
  );
  events.push({
    data: { json: () => ({ data: { kind: "OTHER", body: "private" } }) },
    waitUntil() {
      throw Error("unexpected");
    },
  });
  assert.equal(sent, false);
});
test("navigation includes exactly app sections and optional Telegram", () => {
  const dom = new JSDOM(
    readFileSync(new URL("../radar.html", import.meta.url), "utf8"),
  );
  assert.deepEqual(
    [...dom.window.document.querySelectorAll(".bottom-nav a")].map((e) =>
      e.textContent.trim().replace(/^[^\p{L}]+/u, ""),
    ),
    ["Radar", "Alertas", "Resultados", "Mi cuenta"],
  );
  assert.match(
    dom.window.document.querySelector("[data-panel=perfil]").textContent,
    /Telegram/,
  );
});
