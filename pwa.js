let registrationPromise;
export async function registerPwa() {
  if(!globalThis.navigator?.serviceWorker || !globalThis.window?.isSecureContext)return null;
  registrationPromise ||= navigator.serviceWorker.register(new URL("./sw.js",import.meta.url),{scope:"./"}).catch(()=>null);
  return registrationPromise;
}
export function installState({standalone=false,promptAvailable=false}={}) {return {showInstall:!standalone&&promptAvailable,installed:standalone};}
export function setupInstallUI({win=globalThis.window,doc=globalThis.document,nav=globalThis.navigator,register=registerPwa}={}) {
  if(!win||!doc)return;
  let prompt=null,updating=false,registration;const hadController=Boolean(nav?.serviceWorker?.controller);
  const button=doc.getElementById("install-app"),update=doc.getElementById("update-app");
  const standalone=()=>Boolean(win.matchMedia?.("(display-mode: standalone)").matches || nav?.standalone);
  const render=()=>{if(button)button.hidden=!installState({standalone:standalone(),promptAvailable:Boolean(prompt)}).showInstall;};render();
  win.addEventListener("beforeinstallprompt",event=>{event.preventDefault();prompt=event;render();});
  win.addEventListener("appinstalled",()=>{prompt=null;if(button)button.hidden=true;});
  button?.addEventListener("click",async()=>{if(!prompt||standalone())return;await prompt.prompt();prompt=null;render();});
  const offerUpdate=()=>{if(update)update.hidden=!registration?.waiting;};
  register().then(value=>{registration=value;offerUpdate();registration?.update().catch(()=>{});registration?.addEventListener("updatefound",()=>{const worker=registration.installing;worker?.addEventListener("statechange",()=>{if(worker.state==="installed"&&nav?.serviceWorker?.controller)offerUpdate();});});});
  update?.addEventListener("click",()=>{if(registration?.waiting){updating=true;registration.waiting.postMessage({type:"SKIP_WAITING"});}});
  nav?.serviceWorker?.addEventListener("controllerchange",()=>{if(updating||hadController)win.location.reload();});
  return {render};
}
if(globalThis.window&&globalThis.document)setupInstallUI();
