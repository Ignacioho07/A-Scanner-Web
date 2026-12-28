import {auth} from "./firebase-client.js";
import {GoogleAuthProvider,signInWithPopup,signInWithEmailAndPassword,onAuthStateChanged,signOut,sendEmailVerification} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
const $=id=>document.getElementById(id);
const message=text=>$("status").textContent=text;
async function check(user){
  $("logout").hidden=!user;$("verify").hidden=!user||user.emailVerified;
  if(!user)return;
  try{
    const token=await user.getIdToken(true);
    const response=await fetch("/v1/me",{headers:{Authorization:"Bearer "+token},cache:"no-store"});
    if(response.ok && (await response.json()).beta_access===true){location.replace("radar.html");return;}
    message(response.status===403?"Esta cuenta no está invitada o su correo no fue verificado.":response.status===503?"El acceso privado todavía se está configurando.":"No pudimos verificar el acceso. Intentá de nuevo.");
  } catch {message("No pudimos verificar el acceso. Intentá de nuevo.");}
}
onAuthStateChanged(auth,check);
$("google").addEventListener("click",async()=>{try{await signInWithPopup(auth,new GoogleAuthProvider());}catch{message("No pudimos completar el acceso con Google. Revisá el dominio autorizado o probá con tu cuenta existente.");}});
$("login").addEventListener("submit",async e=>{e.preventDefault();try{await signInWithEmailAndPassword(auth,$("email").value,$("password").value);}catch{message("No pudimos iniciar sesión con esos datos.");}});
$("logout").addEventListener("click",async()=>{await signOut(auth);message("Ingresá con otra cuenta invitada.");});
$("verify").addEventListener("click",async()=>{try{if(auth.currentUser)await sendEmailVerification(auth.currentUser);message("Revisá tu correo y volvé a ingresar después de verificarlo.");}catch{message("No pudimos enviar la verificación. Intentá más tarde.");}});
