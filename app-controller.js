import {renderList,accessState,emptyState,dateText,text,contextualEmpty,renderAggregates,skeletons} from "./ui.js";
import {SUBSCRIPTION_PRICE_LABEL} from "./app-config.js";
export function deepLinkId(hash) {
  const params=new URLSearchParams(String(hash).split("?")[1] || "");
  const id=params.get("alert");return id && /^[a-f0-9]{32}$/.test(id)?id:null;
}
export function historyQuery({type="",state="",date="",ticker="",cursor=""}={}) {
  const q=new URLSearchParams({limit:"30"});
  if(["GAP","FLOW"].includes(type))q.set("type",type);
  if(["OBSERVING","VERIFIED","CLOSED"].includes(state))q.set("state",state);
  if(/^\d{4}-\d{2}-\d{2}$/.test(date))q.set("date",date);
  const symbol=ticker.toUpperCase().trim();if(/^[A-Z0-9][A-Z0-9.^-]{0,24}$/.test(symbol))q.set("ticker",symbol);
  if(typeof cursor==="string"&&cursor.length<=2000&&cursor)q.set("cursor",cursor);
  return `/v1/alerts?${q}`;
}
export function createAppController({api,window:win=globalThis.window,document:doc=globalThis.document,onSignOut=async()=>{},pushAvailable=()=>false,onEnablePush=async()=>{},onDisablePush=async()=>{},demo=false,privateBeta=false}={}) {
  if(typeof api!=="function")throw Error("API requerida");
  let user=null,account=null,prefs=null,generation=0,historyGeneration=0,market=null,history=[],cursor=null,filter={};
  const hasAccess=()=>privateBeta?account?.beta_access===true:account?.isPremium===true;
  const el=id=>doc.getElementById(id),status=el("app-status");
  el("commercial-settings").hidden=privateBeta;el("beta-notification-info").hidden=!privateBeta;
  const notice=(message,error=false)=>{status.className=error?"notice error":"notice";status.textContent=message;};
  function clear(){generation++;historyGeneration++;account=null;prefs=null;market=null;history=[];cursor=null;for(const id of ["radar-items","alert-items","result-items","result-summary","radar-summary"]){el(id)?.replaceChildren();el(id)?.removeAttribute("aria-busy");}el("history-more").hidden=true;el("plan-offer").hidden=true;el("last-observation").textContent="Sin observación disponible";el("market-state").textContent="Estado de rueda sin verificar";el("monitored-assets").textContent="Activos monitoreados: sin verificar";el("telegram-link").hidden=true;el("telegram-link").removeAttribute("href");renderSystem();updateProfile();}
  function updateProfile(){
    el("account-state").textContent=privateBeta?(account?.beta_access?"Acceso privado autorizado":user?"Acceso pendiente de verificar":"Sin sesión"):account?.beta_access?"Acceso privado autorizado":account?.isPremium?"Membresía Premium activa":user?"Sin membresía Premium activa":"Sin sesión";
    el("account-email").textContent=user?.email || "";
    el("access-description").textContent=privateBeta?(account?.beta_access?"Tenés acceso a Radar, Alertas y Resultados. No necesitás pagar.":user?"Verificá tu conexión o cambiá de cuenta. No se requiere membresía.":"Ingresá con tu correo invitado."):account?.isPremium?"Acceso completo activo.":"Gestioná tu acceso desde el inicio.";
    el("mode").textContent=account?.mode==="LIVE"?"Registros reales":account?.mode==="SHADOW"?"Modo de investigación": "Sin verificar";
    const available=!privateBeta && !demo && account?.isPremium && pushAvailable(account?.push_available);
    el("enable-push").disabled=!available;el("disable-push").disabled=!prefs?.push || demo;
    el("push-state").textContent=prefs?.push?"Preferencia Push activa. Revisá también el permiso de este dispositivo.":available?"Desactivado. Sólo pediremos permiso cuando lo habilites.":"Push no está disponible o todavía no fue configurado. La app sigue disponible.";
    el("telegram-toggle").disabled=privateBeta || demo || !account?.isPremium || account?.mode!=="LIVE";
    el("telegram-toggle").textContent=privateBeta?"No disponible en beta de lectura":account?.mode==="SHADOW"?"No disponible durante Shadow":prefs?.telegram?"Desactivar preferencia Telegram":"También recibir por Telegram";
    el("preference-min").value=prefs?.min_relevance || "ALL";
    for(const type of ["GAP","FLOW"])el(`preference-${type.toLowerCase()}`).checked=(prefs?.types || ["GAP","FLOW"]).includes(type);
    el("save-preferences").disabled=privateBeta || !user;
    el("test-push").hidden=demo || account?.can_test_notifications!==true;
    el("test-push").disabled=!available;
  }
  function renderSystem(value={}) {
    const keys=[["scanner","Scanner"],["argentina","Datos Argentina"],["usa","Datos USA"],["persistence","Persistencia"]];
    el("system-state").replaceChildren(...keys.map(([key,label])=>text("p",`${label}: ${value[key]==="OK"?"Verificado por backend":value[key]==="DEGRADED"?"Degradado":"Sin verificar"}`,"meta")),text("p",value.last_cycle?`Último ciclo informado: ${dateText(value.last_cycle)} ART`:"Último ciclo: sin verificar","meta"));
  }
  function selectTab(){
    const key=win.location.hash.slice(1).split("?")[0];
    const tab=["radar","alertas","resultados","perfil"].includes(key)?key:"radar";
    for(const panel of doc.querySelectorAll("[data-panel]"))panel.hidden=panel.dataset.panel!==tab;
    for(const link of doc.querySelectorAll(".bottom-nav a")){if(link.hash===`#${tab}`)link.setAttribute("aria-current","page");else link.removeAttribute("aria-current");}
    const headings={radar:["Radar","Seguí las observaciones del mercado."],alertas:["Alertas","Consultá el historial de señales."],resultados:["Resultados","Observá cómo evolucionaron las detecciones."],perfil:["Mi cuenta","Gestioná tu acceso y conocé el sistema."]};
    el("page-title").textContent=headings[tab][0];el("page-subtitle").textContent=headings[tab][1];
    doc.title=`${({radar:"Radar",alertas:"Alertas",resultados:"Resultados",perfil:"Perfil"})[tab]} · A-Scanner Ultra v8.1`;
    const id=deepLinkId(win.location.hash);
    for(const card of doc.querySelectorAll("[data-alert-id]")){const selected=card.dataset.alertId===id;card.classList.toggle("deep-linked",selected);if(selected&&!card.closest("[hidden]")){card.focus({preventScroll:true});card.scrollIntoView?.({block:"center",behavior:"auto"});}}
  }
  function renderRadar(data){
    market=data.market;
    const states={OPEN:"Mercado abierto",CLOSED:"Mercado cerrado",UNVERIFIED:"Estado de rueda sin verificar"};
    el("market-state").textContent=states[market?.status] || states.UNVERIFIED;
    el("last-observation").textContent=data.observed_at?`Última observación: ${dateText(data.observed_at)} ART`:"Sin observación disponible";
    const monitored=data.monitored_assets ?? data.summary?.monitored_assets;
    el("monitored-assets").textContent=Number.isInteger(monitored)&&monitored>=0?`${monitored} activos monitoreados según backend`:"Activos monitoreados: sin verificar";
    const summary=data.summary;
    el("radar-summary").replaceChildren();
    if(summary && [summary.verified,summary.observing,summary.closed_today].every(n=>Number.isInteger(n)&&n>=0)){
      el("radar-summary").append(...[[summary.verified,"Verificadas"],[summary.observing,"En observación"],[summary.closed_today,"Finalizadas hoy"]].map(([n,label])=>{const tile=text("div","","summary-tile");tile.append(text("strong",String(n)),text("span",label));return tile;}),text("p",summary.scope==="DEMO"?"Resumen de la demostración, sin datos de mercado reales.":"Conteos de la muestra consultada; no son totales de todo el mercado.","summary-scope"));
    }
    const items=Array.isArray(data.items)?data.items:[];
    if(items.length)renderList(el("radar-items"),items);else{el("radar-items").removeAttribute("aria-busy");el("radar-items").replaceChildren(contextualEmpty({market}));}
  }
  function renderHistory(data,append=false){
    const items=Array.isArray(data.items)?data.items:[];history=append?[...history,...items.filter(item=>!history.some(old=>old.id===item.id))]:items;cursor=typeof data.next_cursor==="string"?data.next_cursor:null;
    if(history.length)renderList(el("alert-items"),history);else{el("alert-items").removeAttribute("aria-busy");el("alert-items").replaceChildren(emptyState("No hay observaciones que coincidan con estos filtros."));}
    el("history-more").hidden=!cursor;el("history-more").disabled=false;
  }
  function renderResults(data){renderAggregates(el("result-summary"),data.aggregates);if(data.items?.length)renderList(el("result-items"),data.items,{result:true});else{el("result-items").removeAttribute("aria-busy");el("result-items").replaceChildren(contextualEmpty({kind:"resultados"}));}}
  const humanError=(error,section)=>error?.status===401?"Tu sesión venció. Volvé a ingresar.":error?.status===403?(privateBeta?"Acceso privado: cuenta no invitada o email sin verificar.":"Tu membresía Premium no está activa."):error?.status===503&&privateBeta?"No pudimos conectar con Firebase. No es un problema de membresía. Reintentá más tarde.":error?.status===429?"Hiciste varias consultas seguidas. Esperá un momento para intentar de nuevo.":`No pudimos actualizar ${section}. Intentá de nuevo.`;
  async function loadHistory(append=false){if(!hasAccess())return;const run=generation,historyRun=++historyGeneration;el("history-more").disabled=true;if(!append)skeletons(el("alert-items"));try{const data=await api(historyQuery({...filter,cursor:append?cursor:""}));if(run!==generation||historyRun!==historyGeneration)return;renderHistory(data,append);selectTab();}catch(error){if(run!==generation||historyRun!==historyGeneration)return;if([401,403].includes(error?.status))clear();el("alert-items").removeAttribute("aria-busy");el("alert-items").replaceChildren(emptyState(humanError(error,"el historial")));el("history-more").hidden=true;}finally{el("history-more").disabled=false;}}
  async function refresh(){
    const run=++generation;if(!user)return;notice("Consultando tus observaciones…");el("refresh").disabled=true;
    for(const id of ["radar-items","alert-items","result-items"])skeletons(el(id));
    try{
      const [me,preferences]=await Promise.all([api("/v1/me"),api("/v1/notification-preferences")]);if(run!==generation)return;account=me;prefs=preferences;updateProfile();
      if(!hasAccess()){for(const id of ["radar-items","alert-items","result-items"]){el(id).removeAttribute("aria-busy");el(id).replaceChildren(privateBeta?emptyState("No se pudo confirmar tu invitación. Volvé a ingresar con tu cuenta autorizada."):accessState(false));}el("plan-offer").hidden=privateBeta;notice(privateBeta?"No se pudo confirmar el acceso privado.":"Tu cuenta está conectada.",privateBeta);return;}
      el("plan-offer").hidden=true;
      const responses=await Promise.allSettled([api("/v1/radar"),api(historyQuery(filter)),api("/v1/results?limit=30"),api("/v1/system-status")]);if(run!==generation)return;
      if(responses.some(r=>r.status==="rejected"&&[401,403].includes(r.reason?.status)))throw responses.find(r=>r.status==="rejected"&&[401,403].includes(r.reason?.status)).reason;
      const renderers=[renderRadar,renderHistory,renderResults,renderSystem];
      responses.forEach((result,i)=>{if(result.status==="fulfilled")renderers[i](result.value);else if(i===3)renderSystem();else{const host=el(["radar-items","alert-items","result-items"][i]);host.removeAttribute("aria-busy");host.replaceChildren(emptyState(humanError(result.reason,["el radar","el historial","los resultados"][i])));}});
      notice(responses.slice(0,3).every(r=>r.status==="fulfilled")?"Consulta actualizada. Revisá la fecha de cada registro.":"Algunas secciones no pudieron actualizarse. Volvé a intentar.",!responses.slice(0,3).every(r=>r.status==="fulfilled"));selectTab();
    }catch(error){if(run!==generation)return;clear();notice(humanError(error,"tu acceso"),true);for(const id of ["radar-items","alert-items","result-items"])el(id).replaceChildren(emptyState("No pudimos verificar tu acceso. Intentá de nuevo."));}
    finally{el("refresh").disabled=false;}
  }
  async function start(value){user=value;clear();el("signout").hidden=!user || demo;el("signin").hidden=Boolean(user);updateProfile();if(user)return refresh();notice("Iniciá sesión para consultar tus observaciones.");for(const id of ["radar-items","alert-items","result-items"])el(id).replaceChildren(emptyState("Tu sesión es necesaria para acceder. Ingresá desde la página principal."));}
  async function action(button,fn){button.disabled=true;try{const message=await fn();notice(typeof message==="string"?message:"Preferencias actualizadas.");}catch(error){notice(error?.userMessage || humanError(error,"tus preferencias"),true);}finally{updateProfile();}}
  el("plan-price").textContent=SUBSCRIPTION_PRICE_LABEL;
  el("refresh").addEventListener("click",refresh);
  el("history-more").addEventListener("click",()=>loadHistory(true));
  for(const button of doc.querySelectorAll("[data-history-filter]"))button.addEventListener("click",()=>{filter={...filter,type:"",state:""};if(["GAP","FLOW"].includes(button.dataset.historyFilter))filter.type=button.dataset.historyFilter;else if(["VERIFIED","CLOSED"].includes(button.dataset.historyFilter))filter.state=button.dataset.historyFilter;for(const b of doc.querySelectorAll("[data-history-filter]"))b.setAttribute("aria-pressed",String(b===button));loadHistory();});
  el("history-filters").addEventListener("submit",event=>{event.preventDefault();filter={...filter,date:el("history-date").value,ticker:el("history-ticker").value};loadHistory();});
  el("save-preferences").addEventListener("click",event=>action(event.currentTarget,async()=>{const types=["GAP","FLOW"].filter(type=>el(`preference-${type.toLowerCase()}`).checked);if(!types.length)throw Object.assign(Error(),{userMessage:"Elegí al menos un tipo de observación."});await api("/v1/notification-preferences",{method:"PUT",body:JSON.stringify({min_relevance:el("preference-min").value,types})});prefs={...prefs,min_relevance:el("preference-min").value,types};}));
  el("enable-push").addEventListener("click",event=>action(event.currentTarget,async()=>{await onEnablePush(account);prefs={...prefs,push:true};}));
  el("disable-push").addEventListener("click",event=>action(event.currentTarget,async()=>{await onDisablePush();prefs={...prefs,push:false};}));
  el("test-push").addEventListener("click",event=>action(event.currentTarget,async()=>{const id=win.crypto?.randomUUID?.();if(!id)throw Error();await api("/v1/notifications/test",{method:"POST",headers:{"Idempotency-Key":id},body:JSON.stringify({})});return "Notificación de prueba encolada para tu cuenta. La recepción depende del dispositivo.";}));
  el("telegram-toggle").addEventListener("click",event=>action(event.currentTarget,async()=>{const enabled=!prefs?.telegram;if(enabled){const data=await api("/generar-acceso-vip",{method:"POST"});const url=new URL(data.link);if(url.protocol!=="https:"||url.hostname!=="t.me")throw Error();el("telegram-link").href=url.href;el("telegram-link").hidden=false;}else el("telegram-link").hidden=true;await api("/v1/notification-preferences",{method:"PUT",body:JSON.stringify({telegram:enabled})});prefs={...prefs,telegram:enabled};}));
  el("signout").addEventListener("click",async()=>{clear();await onSignOut();await start(null);});
  for(const link of doc.querySelectorAll(".bottom-nav a,.account-link,.brand"))link.addEventListener("click",()=>{win.scrollTo?.(0,0);});
  win.addEventListener("hashchange",selectTab);win.addEventListener("offline",()=>notice("Sin conexión. No podemos verificar si las observaciones siguen vigentes."));selectTab();
  return {start,refresh,clear,loadHistory,selectTab};
}
