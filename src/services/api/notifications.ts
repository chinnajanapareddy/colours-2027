import { getAnnouncements } from "./festival";
import type { AnnouncementRecord } from "./types";

/**
 * Backend truth:
 * - There is no dedicated /api/notifications table or endpoint.
 * - Notices are served from GET /api/announcements.
 */
export async function getNotices(): Promise<{ announcements: AnnouncementRecord[] }> {
  return getAnnouncements();
}
