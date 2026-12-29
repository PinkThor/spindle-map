import { describe, expect, test } from "bun:test";
import {
  buildVariantMessages,
  repairGeneratedVariant,
} from "../src/backend/ai/generator.ts";
import {
  inferRoomZone,
  openSpacePodZone,
  relationSatisfied,
  sharedWall,
} from "../src/core/floorplanLayout.ts";
import { inferFurnitureSpec } from "../src/core/furnitureKit.ts";
import { layoutVariant } from "../src/core/isoLayout.ts";
import { createStarterWorld } from "../src/core/fixtures.ts";
import type { VariantDef } from "../src/core/schema.ts";

function parkVariant(): VariantDef {
  return {
    schemaVersion: 1,
    id: "park_variant",
    slotId: "slot_park",
    name: "Lumen Promenade",
    floors: [{ z: 0, name: "Ground level" }],
    rooms: [
      {
        id: "room_gate_forecourt",
        name: "Gate Forecourt",
        role: "entry",
        size: "medium",
        floor: 0,
        zone: "outdoor",
        links: [{ to: "room_promenade", relation: "north_of" }],
      },
      {
        id: "room_promenade",
        name: "Lumen Promenade Walk",
        role: "hall",
        size: "large",
        floor: 0,
        zone: "outdoor",
        sizeOverride: { w: 8, h: 5 },
        links: [
          { to: "room_gate_forecourt", relation: "south_of" },
          { to: "room_great_lawn", relation: "west_of" },
          { to: "room_pond", relation: "east_of" },
          { to: "room_pavilion", relation: "north_of" },
          { to: "room_kiosk", relation: "east_of" },
        ],
      },
      {
        id: "room_great_lawn",
        name: "Great Lawn",
        role: "living",
        size: "large",
        floor: 0,
        zone: "outdoor",
        sizeOverride: { w: 7, h: 5 },
        links: [{ to: "room_promenade", relation: "east_of" }],
      },
      {
        id: "room_pond",
        name: "Reed Pond",
        role: "other",
        size: "medium",
        floor: 0,
        zone: "outdoor",
        links: [{ to: "room_promenade", relation: "west_of" }],
      },
      {
        id: "room_pavilion",
        name: "Lumen Pavilion Stage",
        role: "other",
        size: "small",
        floor: 0,
        zone: "public",
        links: [{ to: "room_promenade", relation: "south_of" }],
      },
      {
        id: "room_kiosk",
        name: "Riverwalk Kiosk",
        role: "kitchen",
        size: "small",
        floor: 0,
        zone: "outdoor",
        links: [{ to: "room_promenade", relation: "west_of" }],
      },
      {
        id: "room_restrooms",
        name: "Promenade Restrooms",
        role: "bath",
        size: "small",
        floor: 0,
        zone: "outdoor",
        links: [{ to: "room_promenade", relation: "north_of" }],
      },
      {
        id: "room_ranger_shed",
        name: "Ranger and Maintenance Shed",
        role: "storage",
        size: "small",
        floor: 0,
        zone: "service",
        links: [{ to: "room_promenade", relation: "east_of" }],
      },
    ],
    anchors: [
      { id: "anchor_pond_reeds", roomId: "room_pond", label: "Reed bed", semanticTag: "reeds" },
      { id: "anchor_kiosk_fridge", roomId: "room_kiosk", label: "Drinks fridge", semanticTag: "fridge" },
    ],
    doors: [],
    stairs: [],
  };
}

describe("open-space 2D layout", () => {
  test("pods keep an enclosed zone even when their name carries a place prefix", () => {
    expect(inferRoomZone({ role: "kitchen", name: "Riverwalk Kiosk" })).toBe("service");
    expect(inferRoomZone({ role: "bath", name: "Promenade Restrooms" })).toBe("service");
    expect(inferRoomZone({ role: "other", name: "Bandstand Pavilion" })).toBe("public");
    expect(inferRoomZone({ role: "other", name: "Promenade Pond" })).toBe("outdoor");
    expect(openSpacePodZone({ role: "kitchen", name: "Promenade Kiosk" })).toBe("service");
    expect(openSpacePodZone({ role: "other", name: "Promenade Pond" })).toBeNull();
  });

  test("outdoor prop names never resolve to sleeping furniture", () => {
    expect(inferFurnitureSpec({ label: "Reed bed", semanticTag: "reeds" }).kind).not.toMatch(/^bed/);
    expect(inferFurnitureSpec({ label: "Flower bed", semanticTag: "flower_bed" }).kind).not.toMatch(/^bed/);
    expect(inferFurnitureSpec({ label: "Pet bed", semanticTag: "pet_bed" }).kind).not.toMatch(/^bed/);
    expect(inferFurnitureSpec({ label: "Boardwalk edge", semanticTag: "boardwalk" }).kind).toBe("flat_zone");
    expect(inferFurnitureSpec({ label: "Raised stage", semanticTag: "stage" }).kind).toBe("flat_zone");
    expect(inferFurnitureSpec({ label: "Reed clump", semanticTag: "reeds" }).kind).toBe("organic_form");
  });

  test("repairs a park to a long thin promenade, hero lawn, enclosed pods and truthful links", () => {
    const repaired = repairGeneratedVariant(parkVariant(), {
      buildingKind: "park",
      brief: "An open park with a promenade, great lawn and pond.",
    });
    const layout = layoutVariant(repaired);
    const byId = new Map(layout.rooms.map((placement) => [placement.room.id, placement]));
    const promenade = byId.get("room_promenade")!;
    const lawn = byId.get("room_great_lawn")!;
    const pond = byId.get("room_pond")!;
    expect(Math.max(promenade.w, promenade.h) / Math.min(promenade.w, promenade.h)).toBeGreaterThanOrEqual(2);
    expect(lawn.w * lawn.h).toBeGreaterThan(promenade.w * promenade.h);
    expect(lawn.w * lawn.h).toBeGreaterThan(pond.w * pond.h);
    expect(repaired.rooms.find((room) => room.id === "room_kiosk")?.zone).toBe("service");
    expect(repaired.rooms.find((room) => room.id === "room_restrooms")?.zone).toBe("service");
    expect(repaired.rooms.find((room) => room.id === "room_pavilion")?.zone).toBe("public");
    // Every same-floor link shares a real wall and its direction matches the plan.
    for (const room of repaired.rooms) {
      for (const link of room.links ?? []) {
        if (link.relation === "above" || link.relation === "below") continue;
        const a = byId.get(room.id);
        const b = byId.get(link.to);
        if (!a || !b || a.floor !== b.floor) continue;
        expect(sharedWall(a, b), `${room.id} -> ${link.to}`).not.toBeNull();
        expect(
          relationSatisfied(a, b, link.relation),
          `${room.id} should be ${link.relation} ${link.to}`,
        ).toBe(true);
      }
    }
    // The hero lawn is seated on the promenade's long side before small pods.
    expect(sharedWall(promenade, lawn)).not.toBeNull();
    expect(sharedWall(promenade, pond)).not.toBeNull();
  });

  test("two rooms seated side by side on a long promenade wall are not a conflict", () => {
    const variant: VariantDef = {
      schemaVersion: 1,
      id: "long_wall",
      slotId: "slot_park",
      name: "Long wall park",
      floors: [{ z: 0, name: "Ground level" }],
      rooms: [
        {
          id: "promenade",
          name: "Promenade Walk",
          role: "hall",
          size: "large",
          floor: 0,
          zone: "outdoor",
          sizeOverride: { w: 8, h: 2 },
        },
        {
          id: "pond",
          name: "Reed Pond",
          role: "other",
          size: "medium",
          floor: 0,
          zone: "outdoor",
          links: [{ to: "promenade", relation: "north_of" }],
        },
        {
          id: "kiosk",
          name: "Kiosk Cafe",
          role: "kitchen",
          size: "small",
          floor: 0,
          zone: "service",
          links: [{ to: "promenade", relation: "north_of" }],
        },
        {
          id: "lawn",
          name: "Great Lawn",
          role: "living",
          size: "large",
          floor: 0,
          zone: "outdoor",
          sizeOverride: { w: 8, h: 6 },
          links: [{ to: "promenade", relation: "south_of" }],
        },
      ],
      anchors: [],
      doors: [],
      stairs: [],
    };
    const layout = layoutVariant(variant);
    const byId = new Map(layout.rooms.map((placement) => [placement.room.id, placement]));
    expect(relationSatisfied(byId.get("pond")!, byId.get("promenade")!, "north_of")).toBe(true);
    expect(relationSatisfied(byId.get("kiosk")!, byId.get("promenade")!, "north_of")).toBe(true);
    expect(layout.warnings.some((warning) => warning.code === "LAYOUT_CONFLICT")).toBe(false);
  });

  test("open-space prompts use an open-ground shape and 2D plan rules", () => {
    const world = createStarterWorld();
    const park = {
      ...world.locations[0]!,
      id: "park_x",
      name: "Lumen Promenade",
      kind: "park" as const,
      category: "park" as const,
      slotId: "slot_park",
    };
    const messages = buildVariantMessages(
      "An open park with a promenade, great lawn and pond.",
      { ...world, locations: [...world.locations, park] },
      "slot_park",
      parkVariant(),
    );
    const body = messages.map((message) => String(message.content)).join("\n");
    expect(body).toContain("Open-ground 2D plan");
    expect(body).toContain("long thin spine");
    expect(body).toContain("Never attach two rooms to the same side");
    const shapeIndex = body.lastIndexOf("Shape:\n");
    const shape = JSON.parse(body.slice(shapeIndex + "Shape:\n".length));
    expect(shape.variant.stairs).toEqual([]);
    expect(shape.variant.floors).toHaveLength(1);
    const promenade = shape.variant.rooms.find((room: { id: string }) => room.id === "room_promenade");
    expect(promenade.sizeOverride).toEqual({ w: 8, h: 2 });
    expect(shape.variant.rooms.every((room: { zone?: string }) => room.zone !== undefined)).toBe(true);
  });
});
