import { PUSH_VAPID_PUBLIC_KEY, FIREBASE_SDK_VERSION } from "./app-config.js";
export function pushCapability({
  available = false,
  supported = "Notification" in globalThis &&
    "serviceWorker" in navigator &&
    window.isSecureContext,
  vapid = PUSH_VAPID_PUBLIC_KEY,
} = {}) {
  return available && supported && Boolean(vapid);
}
let messagingModule, messaging;
export async function enablePush({
  firebaseApp,
  api,
  registration,
  available,
}) {
  if (!pushCapability({ available }) || !registration)
    throw new Error(
      "Push no está configurado para este dispositivo. Podés seguir usando la app.",
    );
  // This function is called only by the explicit profile button.
  if ((await Notification.requestPermission()) !== "granted")
    throw new Error("No habilitaste los permisos de notificación.");
  messagingModule = await import(
    `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-messaging.js`
  );
  if (!(await messagingModule.isSupported()))
    throw new Error("Este navegador no admite Push.");
  messaging = messagingModule.getMessaging(firebaseApp);
  const token = await messagingModule.getToken(messaging, {
    vapidKey: PUSH_VAPID_PUBLIC_KEY,
    serviceWorkerRegistration: registration,
  });
  let device;
  try {
    device = await api("/v1/devices", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
    sessionStorage.setItem("ascanner-device", device.id);
    await api("/v1/notification-preferences", {
      method: "PUT",
      body: JSON.stringify({ push: true }),
    });
  } catch (error) {
    if (device?.id)
      await api(`/v1/devices/${encodeURIComponent(device.id)}`, {
        method: "DELETE",
      }).catch(() => {});
    await messagingModule.deleteToken(messaging).catch(() => {});
    throw error;
  }
}
export async function disablePush({ api, firebaseApp }) {
  const id = sessionStorage.getItem("ascanner-device");
  await api("/v1/notification-preferences", {
    method: "PUT",
    body: JSON.stringify({ push: false }),
  });
  if (id)
    await api(`/v1/devices/${encodeURIComponent(id)}`, { method: "DELETE" });
  // Delete the SDK registration even after a browser restart or sign-out.
  messagingModule ||= await import(
    `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-messaging.js`
  );
  messaging ||= messagingModule.getMessaging(firebaseApp);
  await messagingModule.deleteToken(messaging);
  sessionStorage.removeItem("ascanner-device");
}
