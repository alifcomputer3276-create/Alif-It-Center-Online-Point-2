import { firebaseConfig } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-storage.js";
import { getFunctions } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-functions.js";
import { getAnalytics, isSupported } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-analytics.js";

const required = ["apiKey", "authDomain", "projectId", "appId", "storageBucket"];
export const firebaseReady = required.every((key) => {
  const value = String(firebaseConfig?.[key] ?? "").trim();
  return value && !value.includes("PASTE_") && !value.includes("YOUR_PROJECT_ID");
});

let app = null;
export let auth = null;
export let db = null;
export let storage = null;
export let functions = null;
export let analytics = null;

if (firebaseReady) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  storage = getStorage(app);
  functions = getFunctions(app, "asia-south1");
  if (firebaseConfig.measurementId && !String(firebaseConfig.measurementId).includes("PASTE_")) {
    isSupported().then((supported) => { if (supported) analytics = getAnalytics(app); }).catch((error) => console.warn("Analytics unavailable", error));
  }
}

export { app };
