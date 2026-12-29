import { describe, expect, test } from "bun:test";
import {
  buildVariantMessages,
  repairGeneratedVariant,
} from "../src/backend/ai/generator.ts";
import { createStarterWorld } from "../src/core/fixtures.ts";
import { layoutVariant } from "../src/core/isoLayout.ts";
import type { VariantDef } from "../src/core/schema.ts";

function crampedVariant(): VariantDef {
  return {
    schemaVersion: 1,
    id: "cramped",
    slotId: "slot_hq",
    name: "Cramped HQ",
    floors: [
      { z: 0, name: "Ground floor" },
      { z: 1, name: "Upper floor" },
    ],
    rooms: [
      { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0, zone: "public" },
      {
        id: "hall",
        name: "Hall corridor",
        role: "hall",
        size: "medium",
        floor: 0,
        zone: "circulation",
        links: [{ to: "entry", relation: "north_of" }],
      },
      {
        id: "living",
        name: "Drawing room",
        role: "living",
        size: "medium",
        floor: 0,
        zone: "public",
        links: [{ to: "hall", relation: "east_of" }],
      },
      {
        id: "dining",
        name: "Dining room",
        role: "dining",
        size: "medium",
        floor: 0,
        zone: "public",
        links: [{ to: "living", relation: "east_of" }],
      },
      {
        id: "kitchen",
        name: "Kitchen",
        role: "kitchen",
        size: "medium",
        floor: 0,
        zone: "service",
        links: [{ to: "dining", relation: "south_of" }],
      },
      {
        id: "study",
        name: "Study",
        role: "study",
        size: "small",
        floor: 0,
        zone: "private",
        links: [{ to: "hall", relation: "south_of" }],
      },
      {
        id: "landing",
        name: "Landing",
        role: "hall",
        size: "small",
        floor: 1,
        zone: "circulation",
        links: [{ to: "hall", relation: "above" }],
      },
      {
        id: "bedroom",
        name: "Bedroom",
        role: "sleep",
        size: "large",
        floor: 1,
        zone: "private",
        links: [{ to: "landing", relation: "east_of" }],
      },
      {
        id: "bath",
        name: "Bath",
        role: "bath",
        size: "small",
        floor: 1,
        zone: "service",
        links: [{ to: "landing", relation: "south_of" }],
      },
      {
        id: "store",
        name: "Store",
        role: "storage",
        size: "small",
        floor: 1,
        zone: "service",
        links: [{ to: "landing", relation: "west_of" }],
      },
    ],
    anchors: [],
    doors: [],
    stairs: [{ id: "stair", fromRoomId: "hall", toRoomId: "landing", kind: "stairs" }],
  };
}

describe("expansive generated interiors", () => {
  test("scales a cramped generated interior up to expansive minimums", () => {
    const repaired = repairGeneratedVariant(crampedVariant(), {
      location: { kind: "hq_tower", scale: "large", category: "commercial" },
      brief: "",
    });
    const layout = layoutVariant(repaired);
    const byId = new Map(layout.rooms.map((placement) => [placement.room.id, placement]));
    const living = byId.get("living")!;
    const hall = byId.get("hall")!;
    const kitchen = byId.get("kitchen")!;
    const bath = byId.get("bath")!;
    expect(living.w * living.h).toBeGreaterThanOrEqual(70);
    expect(Math.max(hall.w, hall.h)).toBeGreaterThanOrEqual(10);
    expect(kitchen.w * kitchen.h).toBeGreaterThanOrEqual(20);
    expect(bath.w * bath.h).toBeGreaterThanOrEqual(7.5);
    const total = layout.rooms.reduce((sum, placement) => sum + placement.w * placement.h, 0);
    expect(total / layout.rooms.length).toBeGreaterThanOrEqual(10);
    for (const placement of layout.rooms) {
      const name = placement.room.name.toLowerCase();
      if (/\b(bath|wc|toilet|restroom|closet|linen|landing|stair)\b/.test(name)) continue;
      expect(placement.w * placement.h, placement.room.name).toBeGreaterThanOrEqual(6);
    }
  });

  test("leaves legacy fixtures untouched when no generation context is supplied", () => {
    const repaired = repairGeneratedVariant(crampedVariant());
    const layout = layoutVariant(repaired);
    const living = layout.rooms.find((placement) => placement.room.id === "living")!;
    expect(living.w * living.h).toBeLessThan(70);
  });

  test("interior prompts carry the expansive sizing rules and a big hero shape", () => {
    const world = createStarterWorld();
    const location = {
      ...world.locations[0]!,
      id: "hq_x",
      name: "Dialhouse HQ",
      kind: "hq_tower" as const,
      category: "commercial" as const,
      scale: "large" as const,
      slotId: "slot_hq",
    };
    const messages = buildVariantMessages(
      "A large headquarters tower.",
      { ...world, locations: [...world.locations, location] },
      "slot_hq",
      crampedVariant(),
    );
    const body = messages.map((message) => String(message.content)).join("\n");
    expect(body).toContain("Make interiors big and expansive");
    expect(body).toContain("10x7 or 12x8");
    expect(body).toContain("Use the upper end of each floor and room range");
    const shapeIndex = body.lastIndexOf("Shape:\n");
    const shape = JSON.parse(body.slice(shapeIndex + "Shape:\n".length));
    const living = shape.variant.rooms.find((room: { id: string }) => room.id === "room_living");
    expect(living.sizeOverride).toEqual({ w: 10, h: 7 });
    const hall = shape.variant.rooms.find((room: { id: string }) => room.id === "room_hall");
    expect(hall.sizeOverride).toEqual({ w: 10, h: 3 });
  });
});
