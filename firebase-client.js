import {
  initializeApp,
  getApps,
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
// Optional server-controlled same-origin redirect support. Never expose Admin credentials.
let redirectConfig=false;
try {
  const response=await fetch("/auth-config",{cache:"no-store"});
  if(response.ok)redirectConfig=(await response.json()).google_redirect===true;
} catch {}
export const redirectEnabled=redirectConfig;
// Existing public Firebase browser configuration, never an Admin credential.
const firebaseConfig = {
  apiKey: "AIzaSyAwWCCHsbAtAhTof-_M4ACa1uiQxc1CcWI",
  authDomain: redirectEnabled ? location.host : "scanner-app-c00e9.firebaseapp.com",
  projectId: "scanner-app-c00e9",
  storageBucket: "scanner-app-c00e9.firebasestorage.app",
  messagingSenderId: "236724650270",
  appId: "1:236724650270:web:88d34f611a1154ff24890f",
};
export const firebaseApp = getApps()[0] || initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
