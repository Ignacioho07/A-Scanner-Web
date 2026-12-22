import {createAppController} from "../app-controller.js";
import {createDemoApi,DEMO_BANNER,REPLAY_STEPS} from "./fixtures.js";
const banner=document.getElementById("demo-banner");
if(!banner || banner.textContent!==DEMO_BANNER)throw new Error("La demo sólo puede iniciarse mediante configuración de revisión.");
const dataset=createDemoApi();
const app=createAppController({api:dataset.api,demo:true});
let timer=null;
const displayStep=()=>{document.getElementById("demo-step").textContent=REPLAY_STEPS[dataset.stage]+" · tiempo de ejemplo acelerado";};
const stop=()=>{if(timer!==null)clearInterval(timer);timer=null;};
const next=async()=>{dataset.advance();displayStep();await app.refresh();if(dataset.stage===3)stop();};
async function replay(type) {stop();dataset.replay(type);displayStep();location.hash="#radar";await app.refresh();if(!matchMedia("(prefers-reduced-motion: reduce)").matches)timer=setInterval(next,5000);}
document.getElementById("demo-replay-gap").addEventListener("click",()=>replay("GAP"));
document.getElementById("demo-replay-flow").addEventListener("click",()=>replay("FLOW"));
document.getElementById("demo-next").addEventListener("click",()=>{stop();next();});
document.getElementById("demo-reset").addEventListener("click",async()=>{stop();dataset.reset();document.getElementById("demo-step").textContent="Ejemplos completos · sesión ficticia 03/01/2000";await app.refresh();});
document.getElementById("demo-market").addEventListener("change",async event=>{dataset.setMarket(event.target.value);await app.refresh();});
window.addEventListener("pagehide",stop);
app.start({uid:"demo-local-only"}).catch(()=>{document.getElementById("app-status").textContent="No pudimos cargar la demostración local.";});
