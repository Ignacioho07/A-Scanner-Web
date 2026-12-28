import {auth,redirectEnabled} from "./firebase-client.js";
import {GoogleAuthProvider,signInWithPopup,signInWithRedirect,getRedirectResult,signInWithEmailAndPassword,onAuthStateChanged,signOut,sendEmailVerification,sendPasswordResetEmail} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
const $=id=>document.getElementById(id);
const isApple=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const standalone=Boolean(navigator.standalone||matchMedia("(display-mode: standalone)").matches);
$("apple-hint").hidden=!(isApple&&standalone);
let generation=0;
const message=(value,error=false)=>{const box=$("status");box.hidden=!value;box.textContent=value;box.classList.toggle("error",error);};
const busy=value=>{for(const id of ["google","login-submit","retry","reset-password"])$(id).disabled=value;};
function errorCopy(code){
 const errors={"auth/popup-blocked":"El navegador bloqueó la ventana de Google. Abrí el sitio en Safari o ingresá con correo y contraseña.","auth/popup-closed-by-user":"Se cerró el inicio de sesión. Podés volver a intentarlo.","auth/cancelled-popup-request":"Volvé a elegir tu cuenta de Google.","auth/unauthorized-domain":"Google todavía no reconoce este dominio. Podés entrar con correo y contraseña.","auth/account-exists-with-different-credential":"Este correo ya está registrado con otro método. Ingresá con el método original o recuperá tu contraseña.","auth/operation-not-allowed":"Este método de ingreso todavía no está habilitado.","auth/network-request-failed":"No pudimos conectarnos. Revisá tu conexión y volvé a intentar.","auth/too-many-requests":"Esperá un momento antes de volver a intentar.","auth/invalid-credential":"El correo o la contraseña no coinciden. Revisalos o recuperá tu contraseña."};
 return errors[code]||"No pudimos completar el ingreso. Intentá nuevamente o usá tu correo.";
}
async function check(user){
 const run=++generation;$("account-actions").hidden=!user;$("verify").hidden=!user||user.emailVerified;
 if(!user){busy(false);return;}
 busy(true);message("Verificando tu acceso…");
 try{
  await user.reload();if(run!==generation)return;
  $("verify").hidden=user.emailVerified;
  const token=await user.getIdToken(true);
  const response=await fetch("/v1/me",{headers:{Authorization:"Bearer "+token},cache:"no-store"});
  if(run!==generation)return;
  if(response.ok&&(await response.json()).beta_access===true){if(run===generation)location.replace("radar.html");return;}
  message(response.status===403?(!user.emailVerified?"Verificá tu correo para habilitar tu acceso.":"Esta cuenta no está en la lista de invitados. Cambiá de cuenta."):response.status===503?"El servidor no pudo conectarse a Firebase. Tu cuenta no necesita pagar; estamos revisando la conexión.":response.status===401?"No pudimos validar la sesión. Cambiá de cuenta o reintentá.":"No pudimos verificar el acceso. Intentá de nuevo.",true);
 }catch(error){if(run===generation)message(errorCopy(error?.code),true);}
 finally{if(run===generation)busy(false);}
}
onAuthStateChanged(auth,check);
if(redirectEnabled)getRedirectResult(auth).catch(error=>message(errorCopy(error?.code),true));
$("google").addEventListener("click",async()=>{
 busy(true);message("Elegí tu cuenta de Google.");
 const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:"select_account"});
 try{if(redirectEnabled&&(isApple||standalone)){await signInWithRedirect(auth,provider);return;} const credential=await signInWithPopup(auth,provider);await check(credential.user);}
 catch(error){message(errorCopy(error?.code),true);busy(false);}
});
$("login").addEventListener("submit",async e=>{e.preventDefault();busy(true);message("Iniciando sesión…");try{const credential=await signInWithEmailAndPassword(auth,$("email").value.trim(),$("password").value);await check(credential.user);}catch(error){message(errorCopy(error?.code),true);busy(false);}});
$("show-password").addEventListener("click",()=>{const input=$("password"),show=input.type==="password";input.type=show?"text":"password";$("show-password").textContent=show?"Ocultar":"Ver";$("show-password").setAttribute("aria-label",show?"Ocultar contraseña":"Mostrar contraseña");});
$("reset-password").addEventListener("click",async()=>{const email=$("email");if(!email.checkValidity()){email.reportValidity();return;}busy(true);try{await sendPasswordResetEmail(auth,email.value.trim());message("Si tu cuenta permite el acceso con contraseña, revisá tu correo para restablecerla.");}catch(error){message(errorCopy(error?.code),true);}finally{busy(false);}});
$("retry").addEventListener("click",()=>check(auth.currentUser));
$("logout").addEventListener("click",async()=>{generation++;await signOut(auth);message("Ingresá con otra cuenta invitada.");});
$("verify").addEventListener("click",async()=>{try{if(auth.currentUser)await sendEmailVerification(auth.currentUser);message("Revisá tu correo. Después de verificarlo, tocá Reintentar conexión.");}catch(error){message(errorCopy(error?.code),true);}});
