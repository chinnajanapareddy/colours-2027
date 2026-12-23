import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const query = vi.fn();
const updateRow = vi.fn();
vi.mock("../src/db/pool.js", () => ({ query, pool: {} }));
vi.mock("../src/db/records.js", () => ({ updateRow }));

const { managersRouter } = await import("../src/routes/managers.js");

const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  req.user = { id: "manager-1", role: "manager", status: "active" } as NonNullable<typeof req.user>;
  next();
});
app.use(managersRouter);

describe("stall owner menu updates", () => {
  beforeEach(() => {
    query.mockReset();
    updateRow.mockReset();
    query
      .mockResolvedValueOnce({ rows: [{ stall_id: "stall-1" }] }) // the menu item
      .mockResolvedValueOnce({ rows: [{ stall_id: "stall-1" }] }); // the assignment
    updateRow.mockResolvedValue({ id: "item-1" });
  });

  it("changes only the fields that were sent", async () => {
    const res = await request(app).patch("/api/manager/menu/item-1").send({ available: false });
    expect(res.status).toBe(200);
    expect(updateRow).toHaveBeenCalledWith("menu_items", "id", "item-1", { available: false });
  });
});
