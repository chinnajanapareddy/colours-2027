import { describe, expect, it } from "vitest";
import { loadFestivalContext } from "../src/ai/agents/context.js";
import { getActionsForCards, routeFestivalTools } from "../src/ai/tools.js";

describe("festival AI tools", () => {
  it("returns available food records with verified prices and no unapproved map link", async () => {
    const context = await loadFestivalContext();
    const result = routeFestivalTools(context, "recommend", "Suggest chai under ₹50", [], {
      budget: 50,
      diet: "veg",
    });

    expect(result.type).toBe("food");
    expect(result.cards).toEqual(expect.arrayContaining([
      expect.objectContaining({
        type: "food",
        stallId: "chai-adda",
        id: "chai-adda-1",
        price: 30,
        mapUnavailableReason: expect.any(String),
      }),
    ]));
    expect(getActionsForCards(result.cards)).toEqual([]);
  });

  it("does not create a map selection for a venue without a verified location mapping", async () => {
    const context = await loadFestivalContext();
    const result = routeFestivalTools(context, "map", "Where is Engineering Block Room 204?");

    expect(result.type).toBe("location");
    expect(result.cards).toEqual([]);
    expect(result.reply).toContain("couldn't match");
    expect(getActionsForCards(result.cards)).toEqual([]);
  });

  it("offers a map action only when an event venue exactly matches a mapped facility", async () => {
    const context = await loadFestivalContext();
    const event = {
      id: "robotics-event",
      title: "Robotics Competition",
      description: "",
      section: "sports" as const,
      venue: "Main Entrance",
      dayIso: "2027-01-08",
      startTime: "10:00",
      endTime: "11:00",
      timingConfirmed: true,
      registrationDeadline: "07 Jan 2027, 16:00 IST",
    };
    const result = routeFestivalTools({ ...context, events: [event] }, "chat", "Where is robotics?");

    expect(result.cards).toEqual([
      expect.objectContaining({
        type: "event",
        id: "robotics-event",
        mapLocationId: "main",
        registrationDeadline: "07 Jan 2027, 16:00 IST",
      }),
    ]);
    expect(result.reply).toContain("Registration deadline: 07 Jan 2027, 16:00 IST");
    expect(getActionsForCards(result.cards)).toEqual([
      { type: "OPEN_MAP", label: "View on map", locationId: "main" },
    ]);
  });

  it("filters prior event results by a follow-up date", async () => {
    const context = await loadFestivalContext();
    const events = [
      {
        id: "jan-7",
        title: "Robotics Competition",
        description: "",
        section: "sports" as const,
        venue: "Engineering Block",
        dayIso: "2027-01-07",
        startTime: "10:00",
        endTime: "11:00",
        timingConfirmed: true,
      },
      {
        id: "jan-8",
        title: "Robotics Workshop",
        description: "",
        section: "sports" as const,
        venue: "Engineering Block",
        dayIso: "2027-01-08",
        startTime: "12:00",
        endTime: "13:00",
        timingConfirmed: true,
      },
    ];
    const result = routeFestivalTools(
      { ...context, events },
      "chat",
      "Which ones are on January 8?",
      ["event:jan-7", "event:jan-8"],
    );

    expect(result.cards).toEqual([
      expect.objectContaining({ type: "event", id: "jan-8", date: "2027-01-08" }),
    ]);
  });
});
