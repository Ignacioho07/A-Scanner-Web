export const EMPTY = "Todavía no hay suficientes observaciones verificadas.";
export function formatMetric(metric) {
  if (typeof metric.value !== "number" || !Number.isFinite(metric.value))
    return "Sin datos";
  const value = new Intl.NumberFormat("es-AR", {
    maximumFractionDigits: 2,
  }).format(metric.value);
  return metric.unit === "x_baseline"
    ? `${value}× lo habitual`
    : metric.unit === "pct_points"
      ? `${value} puntos porcentuales`
      : value;
}
export function dateText(value) {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat("es-AR", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "America/Argentina/Buenos_Aires",
      }).format(date)
    : "Hora no disponible";
}
export function text(tag, value, className = "") {
  const el = document.createElement(tag);
  el.textContent = value;
  el.className = className;
  return el;
}
export function emptyState(message = EMPTY) {
  const el = text("div", message, "empty");
  el.setAttribute("role", "status");
  return el;
}
export function accessState(premium) {
  return emptyState(
    premium
      ? EMPTY
      : "Tu cuenta necesita una membresía Premium activa para consultar el Radar. Podés gestionar tu acceso desde la página principal.",
  );
}
export const AGGREGATES_EMPTY = "Todavía no hay suficientes observaciones verificadas para mostrar estadísticas agregadas.";
export const UX_LABELS = {OBSERVING:"En observación",VERIFIED:"Señal verificada",CLOSED:"Seguimiento finalizado"};
export function uxState(item) {
  return Object.hasOwn(UX_LABELS,item.ux_state) ? item.ux_state : item.event === "CLOSED" ? "CLOSED" : "OBSERVING";
}
export function contextualEmpty({market,kind="radar",error=false,auth=false}={}) {
  if(auth)return emptyState("Tu sesión venció. Volvé a ingresar para consultar tus observaciones.");
  if(error)return emptyState("No pudimos actualizar esta sección. Intentá de nuevo en unos momentos.");
  if(kind==="resultados")return emptyState(EMPTY);
  if(market?.status==="CLOSED")return emptyState("El mercado está cerrado. El historial conserva las observaciones registradas durante la rueda.");
  if(market?.status==="OPEN")return emptyState("No hay señales verificadas ahora. Las observaciones que aparezcan se mostrarán con su estado y hora de registro.");
  return emptyState("No hay observaciones para mostrar. Los datos del mercado todavía no pudieron verificarse; no significa que el sistema esté operativo o detenido.");
}
export function skeletons(host,count=2) {
  host.replaceChildren(...Array.from({length:count},()=>{const node=text("div","","skeleton");node.setAttribute("aria-label","Cargando observaciones");return node;}));host.setAttribute("aria-busy","true");
}
export function renderAggregates(host,aggregates) {
  host.replaceChildren();
  if(!aggregates || aggregates.available!==true || !Number.isInteger(aggregates.count) || !Number.isInteger(aggregates.minimum) || aggregates.count<aggregates.minimum) {host.append(emptyState(AGGREGATES_EMPTY));return;}
  host.append(text("h3",`${aggregates.count} seguimientos elegibles en la muestra`),text("p",`Umbral de presentación: ${aggregates.minimum}. Muestra acotada; no representa retornos ni garantiza comportamientos futuros.`,"meta"));
  for(const [type,value] of Object.entries(aggregates.by_type || {})) {
    if(!["GAP","FLOW"].includes(type) || !value || !Number.isInteger(value.count))continue;
    host.append(text("p",`${type==="GAP"?"Precio desalineado":"Actividad inusual"}: ${value.count} seguimientos elegibles.`,"meta"));
  }
}
export function card(item, { result = false } = {}) {
  const root = document.createElement("article");
  root.className = `signal-card ${item.type === "FLOW" ? "flow" : "gap"}`;
  root.dataset.alertId=item.id || "";root.dataset.uxState=uxState(item);root.tabIndex=-1;
  const top = text("div", "", "card-top");
  const asset=text("div","","asset");
  asset.append(text("h3",item.ticker || "Activo","ticker"),text("p",item.title || (item.type==="FLOW"?"Actividad inusual":"Precio desalineado"),"signal-kind"));
  top.append(asset,text("span",UX_LABELS[uxState(item)],`signal-state state-${uxState(item).toLowerCase()}`));
  root.append(top);
  if(item.name)root.append(text("p",item.name,"meta"));
  const labels = {
    DETECTED: "Detección registrada",
    UPDATE: "Actualización registrada",
    CLOSED: "Seguimiento finalizado",
    OBSERVATION: "Observación registrada",
  };
  root.append(
    text(
      "p",
      `${labels[item.event] || "Observación registrada"} · ${dateText(item.timestamp)} ART`,
      "meta",
    ),
  );
  if (item.mode === "SHADOW")
    root.append(
      text("p", "SHADOW · Investigación, sin alertas enviadas", "shadow-label"),
    );
  root.append(text("p", item.plain_summary, "summary"));
  const metrics = text("div", "", "metrics");
  for (const metric of item.simple_metrics || []) {
    const box = text("div", "", "metric");
    box.append(
      text("span", metric.label),
      text("strong", formatMetric(metric)),
    );
    metrics.append(box);
  }
  root.append(metrics);
  const qualityLabels={VERIFIED:"Datos verificados",ESTIMATED:"Datos con timestamp estimado",UNVERIFIED:"Datos sin verificar"};
  const quality=item.data_quality?.status || "UNVERIFIED";
  const detail=text("p",qualityLabels[quality] || qualityLabels.UNVERIFIED,"quality-line");
  const observations=item.persistence?.observations ?? item.data_quality?.persistence_count ?? item.technical_metrics?.persistence_cycles;
  if(Number.isInteger(observations) && observations>=0)detail.append(text("span",` · Persistencia: ${observations} observaciones`));
  root.append(detail);
  const guide=text("div","","signal-guide");
  const state=uxState(item);
  guide.append(text("strong",state==="OBSERVING"?"En evaluación — no es una señal operativa":state==="CLOSED"?"Seguimiento terminado": "Señal para revisar"));
  guide.append(text("p",state==="OBSERVING"?"Todavía no pasó todos los controles. Podés observar su evolución sin tomar una decisión sólo por esta detección.":state==="CLOSED"?"Es un registro histórico; no indica una oportunidad vigente.":"Pasó los filtros del scanner en el momento indicado. Revisá la cotización actual, costos y liquidez. No determina si corresponde comprar o vender."));
  guide.append(text("p",item.type==="FLOW"?"Más volumen significa que hubo más actividad de negociación, no necesariamente más compradores ni una suba futura.":"El precio local difiere de la referencia calculada. La diferencia no es una ganancia garantizada y puede cambiar rápidamente.","meta"));
  root.append(guide);
  if(typeof item.ticker==="string"&&/^[A-Z0-9][A-Z0-9.-]{0,23}\.BA$/.test(item.ticker)){
    const link=text("a","Consultar cotización ↗","asset-link");link.href="https://finance.yahoo.com/quote/"+encodeURIComponent(item.ticker)+"/";link.target="_blank";link.rel="noopener noreferrer";root.append(link,text("p","Yahoo Finance · Puede tener demora. No ejecuta una compra.","footnote"));
  }
  const explain=item.explanations || {};
  const why=text("div","","explanations");
  for(const [title,body] of [["¿Qué observó A-Scanner?",explain.observed || item.plain_summary],["¿Por qué llama la atención?",explain.attention || item.explanation],["¿Qué NO significa?",explain.does_not_mean || "Esta observación no implica que el precio necesariamente vaya a subir o bajar. No es una recomendación de compra o venta."]]) {why.append(text("h4",title),text("p",body || "No se registró contexto suficiente."));}
  const explanationDetails=document.createElement("details");
  explanationDetails.append(text("summary","Entender esta observación"),why);
  root.append(explanationDetails);
  if (result) {
    if (!item.outcome) root.append(emptyState());
    else {
      const o = item.outcome;
      root.append(text("p",o.closed ? "Seguimiento: finalizado" : "Seguimiento: en curso","tracking-status"));
      root.append(
        text(
          "p",
          `Inicial: ${formatMetric({ value: o.initial_value, unit: o.metric_unit })}`,
          "initial",
        ),
      );
      const list = document.createElement("ul");
      list.className = "observations";
      for (const obs of o.observations || []) {
        const change =
          obs.status === "OBSERVED" &&
          Number.isFinite(obs.value) &&
          Number.isFinite(o.initial_value)
            ? obs.value - o.initial_value
            : null;
        const evolution =
          change === null
            ? ""
            : change === 0
              ? " · Sin cambio respecto del inicio"
              : item.type === "GAP"
                ? ` · ${change < 0 ? "Reducción" : "Ampliación"} del desalineamiento: ${formatMetric({ value: Math.abs(change), unit: "pct_points" })}`
                : ` · ${change < 0 ? "Menor" : "Mayor"} actividad relativa que al inicio`;
        list.append(
          text(
            "li",
            `${obs.horizon === "cierre" ? "Última observación de la rueda" : `${obs.horizon} min`}: ${obs.status === "OBSERVED" ? formatMetric({ value: obs.value, unit: o.metric_unit }) : "Sin observación verificada"}${obs.timestamp ? ` · ${dateText(obs.timestamp)} ART` : ""}${evolution}`,
          ),
        );
      }
      root.append(list, text("p", o.explanation, "meta"));
      const valid=(o.observations || []).filter(x=>x.status==="OBSERVED" && typeof x.value==="number" && Number.isFinite(x.value)).sort((a,b)=>String(a.timestamp||"").localeCompare(String(b.timestamp||"")));
      if(valid.length)root.append(text("p",`Último valor registrado: ${formatMetric({value:valid.at(-1).value,unit:o.metric_unit})}${valid.at(-1).timestamp?` · ${dateText(valid.at(-1).timestamp)} ART`:""}`,"final-observation"));
      if (!o.observations?.some((x) => x.status === "OBSERVED"))
        root.append(emptyState());
    }
  }
  const details = document.createElement("details");
  details.append(text("summary", "Ver análisis avanzado"));
  const dl = document.createElement("dl");
  for (const [key, value] of Object.entries(item.technical_metrics || {})) {
    dl.append(text("dt", key.replaceAll("_", " ")), text("dd", String(value)));
  }
  if (!dl.children.length)
    details.append(
      text("p", "No se registraron métricas técnicas para este evento."),
    );
  else details.append(dl);
  details.append(text("p", item.explanation || "", "meta"));
  root.append(details);
  details.append(text("p",item.disclaimer || "No constituye una recomendación de inversión.","disclaimer"));
  return root;
}
export function renderList(host, items, options = {}) {
  host.removeAttribute("aria-busy");
  host.replaceChildren(
    ...(items.length ? items.map((i) => card(i, options)) : [emptyState()]),
  );
}
