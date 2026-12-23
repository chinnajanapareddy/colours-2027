import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim() ?? "",
  authDomain:
    (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined)?.trim() ||
    "colours-a7dce.firebaseapp.com",
  projectId:
    (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim() ||
    "colours-a7dce",
  appId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined)?.trim() || undefined,
};

export function isFirebaseConfigured(): boolean {
  return firebaseConfig.apiKey.length > 0;
}

function getFirebaseAuth(): Auth {
  if (!isFirebaseConfigured()) {
    throw new Error(
      "Google Sign-In is not configured yet. Set VITE_FIREBASE_API_KEY in the frontend environment.",
    );
  }
  const app: FirebaseApp = getApps()[0] ?? initializeApp(firebaseConfig);
  return getAuth(app);
}

export async function signInWithGoogleIdToken(): Promise<string | null> {
  const auth = getFirebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  try {
    const credential = await signInWithPopup(auth, provider);
    return await credential.user.getIdToken();
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    if (
      code === "auth/popup-blocked" ||
      code === "auth/operation-not-supported-in-this-environment"
    ) {
      await signInWithRedirect(auth, provider);
      return null;
    }
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
      throw new Error("Google sign-in was cancelled.");
    }
    if (code === "auth/unauthorized-domain") {
      throw new Error(
        "This domain is not authorized in Firebase Console (Authentication → Settings → Authorized domains).",
      );
    }
    throw err instanceof Error ? err : new Error("Google sign-in failed.");
  }
}

export async function consumeGoogleRedirectIdToken(): Promise<string | null> {
  if (!isFirebaseConfigured()) return null;
  const auth = getFirebaseAuth();
  const result = await getRedirectResult(auth);
  if (!result?.user) return null;
  return await result.user.getIdToken();
}

export async function signOutFirebase(): Promise<void> {
  if (!isFirebaseConfigured() || getApps().length === 0) return;
  try {
    await signOut(getAuth(getApps()[0]));
  } catch {
    // Ignore Firebase client sign-out errors during local session cleanup
  }
}
