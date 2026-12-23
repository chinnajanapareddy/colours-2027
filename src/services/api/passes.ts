import { getCurrentUser, registerUser } from "./auth";
import type { UserProfile } from "./types";

/**
 * Backend truth:
 * - Public visitor account registration exists via POST /api/auth/register.
 * - Event-specific registration submission and payment gateway endpoints do NOT exist in this backend.
 */
export const registerVisitorPass = registerUser;

export async function getVisitorPassProfile(): Promise<UserProfile> {
  const { profile } = await getCurrentUser();
  return profile;
}
