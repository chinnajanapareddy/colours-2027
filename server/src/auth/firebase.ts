import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { env } from "../config/env.js";
import { query } from "../db/pool.js";
import { HttpError } from "../middleware/error.js";

export interface VerifiedGoogleUser {
  uid: string;
  email: string;
  name: string;
  picture: string | null;
}

let firebaseApp: App | null = null;
let hasServiceAccount = false;
let schemaEnsured = false;

function getFirebaseApp(): App {
  if (firebaseApp) return firebaseApp;
  const existing = getApps()[0];
  if (existing) {
    firebaseApp = existing;
    return firebaseApp;
  }

  const projectId = env.FIREBASE_PROJECT_ID || "colours-a7dce";

  if (env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()) {
    const parsed = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON) as {
      project_id?: string;
      client_email?: string;
      private_key?: string;
    };
    if (parsed.client_email && parsed.private_key) {
      hasServiceAccount = true;
      firebaseApp = initializeApp({
        credential: cert({
          projectId: parsed.project_id ?? projectId,
          clientEmail: parsed.client_email,
          privateKey: parsed.private_key.replace(/\\n/g, "\n"),
        }),
        projectId: parsed.project_id ?? projectId,
      });
      return firebaseApp;
    }
  }

  if (env.FIREBASE_CLIENT_EMAIL?.trim() && env.FIREBASE_PRIVATE_KEY?.trim()) {
    hasServiceAccount = true;
    firebaseApp = initializeApp({
      credential: cert({
        projectId,
        clientEmail: env.FIREBASE_CLIENT_EMAIL.trim(),
        privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
      }),
      projectId,
    });
    return firebaseApp;
  }

  hasServiceAccount = false;
  firebaseApp = initializeApp({ projectId });
  return firebaseApp;
}

export async function ensureFirebaseSchema(): Promise<void> {
  if (schemaEnsured) return;
  await query("ALTER TABLE app_users ADD COLUMN IF NOT EXISTS firebase_uid text");
  await query(
    "CREATE UNIQUE INDEX IF NOT EXISTS app_users_firebase_uid_uq ON app_users (firebase_uid) WHERE firebase_uid IS NOT NULL",
  );
  schemaEnsured = true;
}

export async function verifyFirebaseGoogleToken(idToken: string): Promise<VerifiedGoogleUser> {
  let decoded;
  try {
    const auth = getAuth(getFirebaseApp());
    decoded = await auth.verifyIdToken(idToken, hasServiceAccount);
  } catch {
    throw new HttpError(401, "Invalid or expired Google sign-in token. Please try again.");
  }

  if (!decoded.email || !decoded.email_verified) {
    throw new HttpError(401, "A verified Google email address is required to sign in.");
  }

  return {
    uid: decoded.uid,
    email: decoded.email.toLowerCase(),
    name: typeof decoded.name === "string" ? decoded.name.trim() : "",
    picture: typeof decoded.picture === "string" ? decoded.picture : null,
  };
}
