// Fully synthetic review data. Not imported by any production entry point.
export const DEMO_BANNER = "MODO DEMO — Datos de ejemplo. No corresponden al mercado actual.";
export const REPLAY_STEPS = ["T0 · En observación", "T+5 · Verificación registrada", "T+10 · Actualización", "T+15 · Seguimiento finalizado"];
const date = minute => `2000-01-03T14:${String(minute).padStart(2,"0")}:00.000Z`;
const disclaimer = "Datos ficticios exclusivamente para demostración. No son cotizaciones reales ni recomendaciones de compra o venta.";
export function demoSignal(type, step=3, extra={}) {
  const isGap=type==="GAP";
  const event=["OBSERVATION","DETECTED","UPDATE","CLOSED"][step];
  const values=isGap?[4.8,4.6,3.3,1.8]:[2.7,3.8,4.2,1.4];
  const unit=isGap?"pct_points":"x_baseline", metric=isGap?"net_gap_pct":"rvol";
  const id=(isGap?"a":"b").repeat(30)+String(step).padStart(2,"0");
  const outcome=step===3?{metric_name:metric,metric_unit:unit,initial_value:values[1],detected_at:date(5),closed:true,finalized_at:date(15),observations:[{horizon:"5",status:"OBSERVED",timestamp:date(10),value:values[2]},{horizon:"cierre",status:"OBSERVED",timestamp:date(15),value:values[3]}],explanation:isGap?"Evolución ficticia del desalineamiento neto; no es retorno financiero.":"Evolución ficticia del volumen relativo; no es rentabilidad."}:null;
  return {id,episode_id:`demo-${type.toLowerCase()}`,type,event,ticker:isGap?"DEMOA.BA":"DEMOB.BA",name:isGap?"Activo ficticio A":"Activo ficticio B",title:isGap?"Precio desalineado":"Actividad inusual",plain_summary:isGap?"El precio local ficticio se alejó de una referencia internacional también ficticia.":"El activo ficticio muestra mayor volumen relativo frente a su referencia de ejemplo.",relevance:step===0?"Media":"Alta",timestamp:date(step*5),ux_state:step===0?"OBSERVING":step===3?"CLOSED":"VERIFIED",mode:"DEMO",origin:step===0?"RESEARCH":"LIFECYCLE",simulation:true,
    simple_metrics:[{key:metric,label:isGap?"Diferencia neta estimada":"Volumen relativo",value:values[step],unit},...(!isGap?[{key:"price_move_pct",label:"Movimiento observado de ejemplo",value:1.2,unit:"pct_points"}]:[])],
    technical_metrics:{[metric]:values[step],persistence_cycles:step===0?1:3,...(isGap?{raw_gap_pct:5.2,ccl_reference:1234,spread_pct:0.35,quote_quality:"OK",gap_score:82}:{volume_zscore:2.4,notional_ars:2500000,flow_score:84,rvol_source:"HISTORICO_MULTIDIA"}),quote_age_seconds:9,freshness_class:"VERIFIED",source_arg:"DEMO",quote_timestamp_arg:date(step*5)},
    persistence:{observations:step===0?1:3,minutes:step*5},freshness:{classification:"VERIFIED",age_arg_seconds:9,age_usa_seconds:11},data_quality:{status:"VERIFIED",freshness:"VERIFIED",source:"DEMO",persistence_count:step===0?1:3},
    explanations:{observed:isGap?"Una diferencia de precios de ejemplo.":"Un volumen relativo de ejemplo por encima de su referencia.",attention:"La demostración representa una decisión ya registrada; no ejecuta ni recalcula filtros financieros.",does_not_mean:"Esta observación no implica que el precio necesariamente vaya a subir o bajar."},
    explanation:"La verificación mostrada es simulada. No representa una decisión real del scanner.",disclaimer,outcome,tracking_status:step===3?"FINALIZED":"OBSERVED",...extra};
}
export function createDemoApi() {
  let stage=3,kind=null,market="OPEN",prefs={push:false,telegram:false,min_relevance:"ALL",types:["GAP","FLOW"]};
  const all=()=>[...(["GAP","FLOW"].flatMap(type=>Array.from({length:(kind&&kind!==type?4:stage+1)},(_,step)=>demoSignal(type,step)))),demoSignal("GAP",0,{id:"c".repeat(32),episode_id:"c".repeat(32),ticker:"DEMOC.BA",plain_summary:"Observación ficticia descartada: los datos de ejemplo no permiten verificarla.",discarded:true,ux_state:"OBSERVING",relevance:"Sin clasificar",data_quality:{status:"UNVERIFIED",freshness:"QUOTE_UNVERIFIED",persistence_count:1},technical_metrics:{freshness_class:"QUOTE_UNVERIFIED"},simple_metrics:[]})];
  const current=()=>{const list=all();return [demoSignal("GAP",kind&&kind!=="GAP"?3:stage),demoSignal("FLOW",kind&&kind!=="FLOW"?3:stage),list.at(-1)];};
  const api=async(path,options={})=>{
    const url=new URL(path,"http://demo.invalid");const route=url.pathname;
    if(route==="/v1/me")return {isPremium:true,mode:"DEMO",push_available:false,telegram_optional:true,simulation:true};
    if(route==="/v1/system-status")return {scanner:"UNVERIFIED",argentina:"UNVERIFIED",usa:"UNVERIFIED",persistence:"UNVERIFIED",last_cycle:null,simulation:true};
    if(route==="/v1/notification-preferences") {if(options.method==="PUT")prefs={...prefs,...JSON.parse(options.body)};return {...prefs,push_available:false};}
    if(route==="/v1/radar") {const items=current();return {items,mode:"DEMO",simulation:true,observed_at:date(stage*5),checked_at:date(stage*5),market:{status:market,timezone:"America/Argentina/Buenos_Aires",description:`Escena ficticia: mercado ${market==="OPEN"?"abierto":"cerrado"}.`},summary:{verified:items.filter(x=>x.ux_state==="VERIFIED").length,observing:items.filter(x=>x.ux_state==="OBSERVING").length,closed_today:items.filter(x=>x.ux_state==="CLOSED").length,monitored_assets:null,scope:"DEMO"},system:{scanner:"UNVERIFIED",argentina:"UNVERIFIED",usa:"UNVERIFIED",persistence:"UNVERIFIED",last_cycle:null},coverage:{bounded:true,simulation:true}};}
    if(route==="/v1/alerts"||route==="/v1/results") {
      let rows=route.endsWith("results")?all().filter(x=>x.event==="CLOSED"):all();
      const type=url.searchParams.get("type"),state=url.searchParams.get("state"),ticker=url.searchParams.get("ticker"),day=url.searchParams.get("date");
      rows=rows.filter(x=>(!type||x.type===type)&&(!state||x.ux_state===state)&&(!ticker||x.ticker.includes(ticker.toUpperCase()))&&(!day||x.timestamp.startsWith(day)));
      rows.sort((a,b)=>b.timestamp.localeCompare(a.timestamp)||a.id.localeCompare(b.id));
      const size=Math.min(30,Number(url.searchParams.get("limit")||10)),offset=Number(url.searchParams.get("cursor")?.replace("demo-","")||0),items=rows.slice(offset,offset+size);
      return {items,mode:"DEMO",simulation:true,next_cursor:offset+size<rows.length?`demo-${offset+size}`:null,aggregates:{available:false,count:route.endsWith("results")?rows.length:0,minimum:20,message:"Todavía no hay suficientes observaciones verificadas para mostrar estadísticas agregadas."},coverage:{bounded:true,simulation:true},empty_message:"Todavía no hay suficientes observaciones verificadas."};
    }
    throw new Error("La demostración no usa servicios externos ni modifica una cuenta real.");
  };
  return {api,replay(type){kind=type;stage=0;},advance(){stage=Math.min(3,stage+1);return stage;},setStage(value){stage=value;},reset(){stage=3;kind=null;},setMarket(value){market=value==="CLOSED"?"CLOSED":"OPEN";},get stage(){return stage;}};
}



