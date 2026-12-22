import { describe, expect, it } from "vitest";
import { mapCentralEvent } from "../src/events/centralEvents.js";

describe("central event mapping", () => {
  it("normalizes published event fields for the existing festival event UI", () => {
    const event = mapCentralEvent({
      _id: "event-123",
      slug: "skit-or-drama",
      title: "Skit or Drama",
      categoryName: "Culturals Events",
      description: "<p>Perform with &amp; inspire.</p>",
      status: "PUBLISHED",
      schedule: {
        fromDate: "2027-01-07T04:30:00.000Z",
        startTime: "10:00",
        endTime: "16:00",
        regDeadline: "2027-01-07T10:30:00.000Z",
      },
      venue: { name: "Seminar Hall", address: "Cotton Bhavan - Room 208" },
      participation: { type: "TEAM", minTeamSize: 3, maxTeamSize: 15 },
      fee: { amount: 100000, currency: "INR" },
      banner: { url: "/uploads/central_events/2026-2027/events/event-banner.webp" },
      rules: ["Open to students.", "Teams must register."],
    });

    expect(event).toMatchObject({
      id: "event-123",
      image: "https://colours.adityauniversity.in/uploads/central_events/2026-2027/events/event-banner.webp",
      section: "culturals",
      title: "Skit or Drama",
      description: "Perform with & inspire.",
      dayIso: "2027-01-07",
      startTime: "10:00",
      endTime: "16:00",
      venue: "Cotton Bhavan - Room 208",
      participationType: "Team (3-15)",
      feeInfo: "₹1,000",
      eligibility: "Open to students.",
      rules: ["Open to students.", "Teams must register."],
      timingConfirmed: true,
      registrationDeadline: "07 Jan 2027, 16:00 IST",
    });
  });

  it("ignores unpublished or unrelated records", () => {
    expect(mapCentralEvent({
      _id: "draft",
      title: "Draft",
      categoryName: "Creo Events",
      status: "DRAFT",
    })).toBeNull();
    expect(mapCentralEvent({
      _id: "other",
      title: "Other",
      categoryName: "Food Stalls",
      status: "PUBLISHED",
    })).toBeNull();
  });

  it("does not invent a date when the published event has no schedule", () => {
    const event = mapCentralEvent({
      _id: "unscheduled",
      title: "Unscheduled Event",
      categoryName: "Sports & Games",
      status: "PUBLISHED",
    });
    expect(event).toMatchObject({
      dayIso: "",
      startTime: "Pending",
      endTime: "Pending",
      timingConfirmed: false,
    });
    expect(event?.registrationDeadline).toBeUndefined();
  });

  it("only prefixes supported relative central-event image paths", () => {
    expect(mapCentralEvent({
      _id: "unsafe-image",
      title: "Test Event",
      categoryName: "Creo Events",
      banner: { url: "https://other.example/image.webp" },
    })?.image).toBeUndefined();
  });

  it.each([
    ["Sports & Games", "sports"],
    ["Culturals Events", "culturals"],
    ["Creo Events", "creo"],
  ] as const)("maps %s into the %s section", (categoryName, section) => {
    expect(mapCentralEvent({
      _id: "published",
      title: "Published Event",
      categoryName,
      status: "PUBLISHED",
    })?.section).toBe(section);
  });
});
