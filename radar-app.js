import {API_BASE} from "./app-config.js";
import {firebaseApp,auth} from "./firebase-client.js";
import {onAuthStateChanged,signOut} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import {createAppController} from "./app-controller.js";
import {enablePush,disablePush,pushCapability} from "./push.js";
import {setupBetaPush} from "./beta-push.js";
import {registerPwa} from "./pwa.js";
let currentUser=null,abortController=new AbortController();
async function api(path,options={}) {
  const user=currentUser;if(!user)throw Object.assign(Error("Sesión requerida"),{status:401});
  const token=await user.getIdToken();if(user!==currentUser)throw Object.assign(Error("La sesión cambió"),{status:401});
  const response=await fetch(`${API_BASE}${path}`,{...options,cache:"no-store",signal:abortController.signal,headers:{"Content-Type":"application/json",...options.headers,Authorization:`Bearer ${token}`}});
  const data=response.status===204?{}:await response.json();if(!response.ok)throw Object.assign(Error("No se pudo completar la consulta"),{status:response.status});return data;
}
const betaPush=setupBetaPush({api});
const controller=createAppController({api,privateBeta:true,pushAvailable:available=>pushCapability({available}),onSignOut:async()=>{try{await betaPush.revoke();}catch{}await signOut(auth);},onEnablePush:async account=>enablePush({firebaseApp,api,registration:await registerPwa(),available:account?.push_available}),onDisablePush:()=>disablePush({api,firebaseApp})});
onAuthStateChanged(auth,user=>{abortController.abort();abortController=new AbortController();currentUser=user;controller.start(user);void betaPush.refresh(user);if(!user&&typeof location.replace==="function"&&location.protocol==="https:")location.replace("index.html");});
