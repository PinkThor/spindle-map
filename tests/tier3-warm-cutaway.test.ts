import { describe, expect, test } from "bun:test";
import type { LlmMessageDTO } from "lumiverse-spindle-types";
import {
  buildLocationMessages,
  buildVariantMessages,
  buildWorldMessages,
  generatedLocationValidator,
  generatedVariantValidator,
  generatedWorldValidator,
  repairGeneratedVariant,
} from "../src/backend/ai/generator.ts";
import { createLoftVariant, createStarterWorld } from "../src/core/fixtures.ts";
import { layoutVariant } from "../src/core/isoLayout.ts";
import { sharedWall } from "../src/core/floorplanLayout.ts";
import type { VariantDef } from "../src/core/schema.ts";
import { validateVariant, validateWorld } from "../src/core/validation.ts";

function messageText(messages: LlmMessageDTO[]): string {
  return messages
    .map((message) =>
      typeof message.content === "string"
        ? message.content
        : JSON.stringify(message.content),
    )
    .join("\n");
}

function promptShape<T>(messages: LlmMessageDTO[]): T {
  const user = [...messages].reverse().find((message) => message.role === "user");
  const content = typeof user?.content === "string" ? user.content : "";
  const marker = "Shape:\n";
  const index = content.lastIndexOf(marker);
  if (index < 0) throw new Error("prompt has no Shape JSON block");
  return JSON.parse(content.slice(index + marker.length)) as T;
}

function baseVariant(slotId = "main_apartment"): VariantDef {
  return {
    schemaVersion: 1,
    id: "variant_test",
    slotId,
    name: "Warm Cutaway test house",
    floors: [{ z: 0, name: "Ground floor" }],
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
        id: "kitchen",
        name: "Kitchen",
        role: "kitchen",
        size: "medium",
        floor: 0,
        zone: "service",
        links: [{ to: "hall", relation: "east_of" }],
      },
      {
        id: "study",
        name: "Study",
        role: "study",
        size: "small",
        floor: 0,
        zone: "private",
        links: [{ to: "kitchen", relation: "east_of" }],
      },
    ],
    anchors: [],
    doors: [],
    stairs: [],
  };
}

function hasDoorBetween(variant: VariantDef, a: string, b: string): boolean {
  return variant.doors.some(
    (door) =>
      (door.aRoomId === a && door.bRoomId === b) ||
      (door.aRoomId === b && door.bRoomId === a),
  );
}

/** BFS over links and doors that may not pass through a kitchen/bath/wet room. */
function reachableWithoutWetRooms(
  variant: VariantDef,
  from: string,
  to: string,
): boolean {
  const blocked = new Set(
    variant.rooms
      .filter(
        (room) =>
          room.role === "kitchen" ||
          room.role === "bath" ||
          /kitchen|bath|scullery|laundry|privy|washroom|\bwc\b/i.test(room.name),
      )
      .map((room) => room.id),
  );
  const adjacency = new Map<string, Set<string>>();
  const connect = (a: string, b: string) => {
    if (!adjacency.has(a)) adjacency.set(a, new Set());
    if (!adjacency.has(b)) adjacency.set(b, new Set());
    adjacency.get(a)!.add(b);
    adjacency.get(b)!.add(a);
  };
  for (const room of variant.rooms) {
    if (blocked.has(room.id)) continue;
    for (const link of room.links ?? []) {
      if (!blocked.has(link.to)) connect(room.id, link.to);
    }
  }
  for (const door of variant.doors) {
    if (blocked.has(door.aRoomId) || blocked.has(door.bRoomId)) continue;
    connect(door.aRoomId, door.bRoomId);
  }
  const queue = [from];
  const seen = new Set([from]);
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current === to) return true;
    for (const neighbor of adjacency.get(current) ?? []) {
      if (seen.has(neighbor)) continue;
      seen.add(neighbor);
      queue.push(neighbor);
    }
  }
  return false;
}

describe("Tier 3 Warm Cutaway generation", () => {
  test("variant prompt requests zoning, circulation and Warm Cutaway finish options", () => {
    const messages = buildVariantMessages(
      "A large Georgian manor with a service wing.",
      createStarterWorld(),
      "main_apartment",
      createLoftVariant(),
    );
    const prompt = messageText(messages);

    expect(prompt).toContain("circulation spine");
    expect(prompt).toContain("kitchen-dining");
    expect(prompt).toContain(
      "study or bedroom must never be reachable only through a kitchen or bathroom",
    );
    expect(prompt).toMatch(
      /room\.zone: public[\s\S]*circulation[\s\S]*service[\s\S]*private[\s\S]*outdoor/,
    );

    // Manor service wing and support/wet rooms.
    for (const role of [
      "Servants' Hall",
      "Butler's Pantry",
      "Scullery",
      "Larder/Cold Pantry",
      "Boot Room/Service Entry",
      "Housekeeper's/Steward's Room",
      "Servants' Quarters on F2",
      "Back Stair",
      "Baize Door/service buffer passage",
      "Guest WC/Cloakroom",
      "Servants' Privy/Washroom",
      "Wine/Root Cellar hatch",
      "Garden/Terrace door",
      "F2 Dressing Room",
      "Linen Cupboard",
      "Laundry",
      "Nursery",
    ]) {
      expect(prompt).toContain(role);
    }

    // Universal architectural rules and finish options.
    expect(prompt).toContain("wet-wall stacking");
    expect(prompt).toContain("chimney alignment");
    expect(prompt).toContain("cross-floor stair landings");
    expect(prompt).toContain("door-swing clearance");
    expect(prompt).toContain("70-90cm aisles");
    expect(prompt).toContain("multi-part furniture kinds");
    expect(prompt).toContain("dividers/seating");
    expect(prompt).toContain('placement:"under_stair"');
    expect(prompt).toContain("optional contents?: string[]");
    expect(prompt).toContain("variant.windows");
    expect(prompt).toContain('state "open", "closed", "locked", or "archway"');
    expect(prompt).toContain('hinge "a" or "b"');

    // The shared shape example must itself survive the strict validator.
    const shape = promptShape<{ variant: VariantDef }>(messages);
    expect(validateVariant(shape.variant).ok).toBe(true);
    expect(shape.variant.rooms.some((room) => room.zone === "circulation")).toBe(true);
    expect(
      shape.variant.anchors.some((anchor) => anchor.placement === "under_stair"),
    ).toBe(true);
    expect(shape.variant.anchors.some((anchor) => (anchor.contents?.length ?? 0) > 0)).toBe(
      true,
    );
    expect(shape.variant.windows?.length ?? 0).toBeGreaterThan(0);
    expect(
      shape.variant.doors.some((door) => door.state === "locked" && door.locked === true),
    ).toBe(true);
    expect(
      shape.variant.doors.some((door) => door.hinge === "a" || door.hinge === "b"),
    ).toBe(true);
  });

  test("the world prompt is macro-only and the location prompt carries the interior program", () => {
    const world = createStarterWorld();
    const worldMessages = buildWorldMessages("A market town with a large manor.");
    const locationMessages = buildLocationMessages("A guildhall.", world);

    const locationPrompt = messageText(locationMessages);
    expect(locationPrompt).toContain("circulation spine");
    expect(locationPrompt).toContain("kitchen-dining");
    expect(locationPrompt).toContain("Servants' Hall");
    expect(locationPrompt).toContain('placement:"under_stair"');
    expect(locationPrompt).toContain("variant.windows");

    const worldPrompt = messageText(worldMessages);
    expect(worldPrompt).toContain("macro world only");
    expect(worldPrompt).not.toContain("Warm Cutaway");
    expect(worldPrompt).not.toContain('"variants"');
    expect(worldPrompt).not.toContain('"slotId"');
    const worldShape = promptShape<{ world: unknown; variants?: unknown }>(worldMessages);
    expect(worldShape.variants).toBeUndefined();
    expect(validateWorld(worldShape.world).ok).toBe(true);
    const locationShape = promptShape<{ variant: VariantDef }>(locationMessages);
    expect(validateVariant(locationShape.variant).ok).toBe(true);
  });

  test("repairs a study reachable only through the kitchen with a safe route and door", () => {
    const original = baseVariant();
    expect(validateVariant(original).ok).toBe(true);

    const repaired = repairGeneratedVariant(original);
    const study = repaired.rooms.find((room) => room.id === "study");
    expect(study?.links?.some((link) => link.to === "hall")).toBe(true);
    expect(hasDoorBetween(repaired, "hall", "study")).toBe(true);
    expect(reachableWithoutWetRooms(repaired, "study", "entry")).toBe(true);
    expect(validateVariant(repaired).ok).toBe(true);

    // Repair must not mutate the caller's variant.
    expect(original.rooms.find((room) => room.id === "study")?.links).toEqual([
      { to: "kitchen", relation: "east_of" },
    ]);
    expect(original.doors).toEqual([]);

    // Every generated-content entry point applies the repair after validation.
    const variantResponse = generatedVariantValidator({ variant: original });
    expect(variantResponse.ok).toBe(true);
    expect(
      hasDoorBetween(variantResponse.value!.variant, "hall", "study"),
    ).toBe(true);

    const worldResponse = generatedWorldValidator({
      world: createStarterWorld(),
      variants: [original],
    });
    expect(worldResponse.ok).toBe(true);
    expect(worldResponse.value!.variants).toEqual([]);

    const locationResponse = generatedLocationValidator({
      location: {
        id: "new_location",
        name: "New location",
        category: "residential",
        importance: "secondary",
        districtId: createStarterWorld().districts[0]!.id,
        slotId: "new_slot",
        x: 0.5,
        y: 0.5,
      },
      variant: baseVariant("new_slot"),
    });
    expect(locationResponse.ok).toBe(true);
    expect(
      hasDoorBetween(locationResponse.value!.variant, "hall", "study"),
    ).toBe(true);
  });

  test("drops non-exterior windows and still fails closed on invalid schema", () => {
    const variant = baseVariant();
    variant.windows = [
      { id: "win_study_e", roomId: "study", wall: "e" },
      { id: "win_study_w", roomId: "study", wall: "w" },
      { id: "win_kitchen_s", roomId: "kitchen", wall: "s" },
      { id: "win_entry_n", roomId: "entry", wall: "n", curtain: true },
      { id: "win_entry_w", roomId: "entry", wall: "w", curtain: true },
    ];
    expect(validateVariant(variant).ok).toBe(true);

    const repaired = repairGeneratedVariant(variant);
    expect(repaired.windows?.map((window) => window.id)).toEqual([
      "win_study_e",
      "win_study_w",
      "win_kitchen_s",
      "win_entry_w",
    ]);
    expect(validateVariant(repaired).ok).toBe(true);

    const viaValidator = generatedVariantValidator({ variant });
    expect(viaValidator.ok).toBe(true);
    expect(viaValidator.value!.variant.windows?.map((window) => window.id)).toEqual([
      "win_study_e",
      "win_study_w",
      "win_kitchen_s",
      "win_entry_w",
    ]);

    const schemaInvalid = baseVariant();
    schemaInvalid.windows = [{ id: "win_ghost", roomId: "missing_room", wall: "e" }];
    const rejected = generatedVariantValidator({ variant: schemaInvalid });
    expect(rejected.ok).toBe(false);
    expect(rejected.errors.join(" ")).toContain("unknown room");
  });

  test("strips manual offsets when the solver reports MANUAL_OVERLAP", () => {
    const repairedBase = repairGeneratedVariant(baseVariant());
    const base = layoutVariant(repairedBase);
    const kitchen = base.rooms.find((room) => room.room.id === "kitchen")!;
    const study = base.rooms.find((room) => room.room.id === "study")!;
    const offset = {
      x: Math.round(kitchen.x - study.x),
      y: Math.round(kitchen.y - study.y),
    };
    const colliding = structuredClone(repairedBase);
    colliding.rooms.find((room) => room.id === "study")!.manualLayoutOffset = offset;
    expect(layoutVariant(colliding).warnings.map((warning) => warning.code)).toContain(
      "MANUAL_OVERLAP",
    );

    const variant = baseVariant();
    variant.rooms.find((room) => room.id === "study")!.manualLayoutOffset = offset;
    const repaired = repairGeneratedVariant(variant);
    expect(repaired.rooms.every((room) => room.manualLayoutOffset === undefined)).toBe(
      true,
    );
    expect(layoutVariant(repaired).warnings).toEqual([]);
    expect(validateVariant(repaired).ok).toBe(true);
  });

  test("repairGeneratedVariant adds a door for a same-floor link that has none", () => {
    const variant = baseVariant();
    const repaired = repairGeneratedVariant(variant);
    for (const room of repaired.rooms) {
      for (const link of room.links ?? []) {
        if (link.relation === "above" || link.relation === "below") continue;
        const target = repaired.rooms.find((candidate) => candidate.id === link.to);
        if (!target || (target.floor ?? 0) !== (room.floor ?? 0)) continue;
        expect(
          repaired.doors.some(
            (door) =>
              (door.aRoomId === room.id && door.bRoomId === link.to) ||
              (door.aRoomId === link.to && door.bRoomId === room.id),
          ),
          `${room.id} -> ${link.to}`,
        ).toBe(true);
      }
    }
    expect(validateVariant(repaired).ok).toBe(true);
  });

  test("repairGeneratedVariant turns a cross-floor door into a vertical connection", () => {
    const variant = createLoftVariant();
    variant.doors.push({
      id: "ld_cross_floor",
      aRoomId: "l_living",
      bRoomId: "l_bedroom",
      state: "open",
    });
    const repaired = repairGeneratedVariant(variant);
    expect(repaired.doors.some((door) => door.id === "ld_cross_floor")).toBe(false);
    // The malformed cross-floor door becomes a stair request, but hardening
    // never leaves a stair through a bedroom (or a duplicate landing): it
    // keeps the safe living-to-hall stair and still connects both floors.
    expect(
      repaired.stairs.some(
        (stair) =>
          stair.fromRoomId === "l_bedroom" || stair.toRoomId === "l_bedroom",
      ),
    ).toBe(false);
    expect(
      repaired.stairs.some(
        (stair) =>
          [stair.fromRoomId, stair.toRoomId].sort().join("|") ===
          ["l_loft_hall", "l_living"].sort().join("|"),
      ),
    ).toBe(true);
    expect(validateVariant(repaired).ok).toBe(true);
  });

  test("synchronizes door state and locked flags", () => {
    const variant = baseVariant();
    variant.doors = [
      {
        id: "d_state_locked",
        aRoomId: "hall",
        bRoomId: "study",
        locked: false,
        state: "locked",
      },
      {
        id: "d_locked_closed",
        aRoomId: "hall",
        bRoomId: "kitchen",
        locked: true,
        state: "closed",
      },
      {
        id: "d_open",
        aRoomId: "hall",
        bRoomId: "entry",
        locked: false,
        state: "open",
      },
      { id: "d_archway", aRoomId: "kitchen", bRoomId: "entry", state: "archway" },
      {
        id: "d_locked_only",
        aRoomId: "study",
        bRoomId: "kitchen",
        locked: true,
      },
    ];
    expect(validateVariant(variant).ok).toBe(true);

    const repaired = repairGeneratedVariant(variant);
    const byId = new Map(repaired.doors.map((door) => [door.id, door]));
    expect(byId.get("d_state_locked")).toEqual(
      expect.objectContaining({ state: "locked", locked: true }),
    );
    expect(byId.get("d_locked_closed")).toEqual(
      expect.objectContaining({ state: "locked", locked: true }),
    );
    expect(byId.get("d_open")).toEqual(
      expect.objectContaining({ state: "open", locked: false }),
    );
    expect(byId.get("d_archway")).toEqual(
      expect.objectContaining({ state: "archway", locked: false }),
    );
    expect(byId.get("d_locked_only")).toEqual(
      expect.objectContaining({ state: "locked", locked: true }),
    );
    for (const door of repaired.doors) {
      if (door.state === "locked") expect(door.locked).toBe(true);
      if (door.locked === true) expect(door.state).toBe("locked");
      if (door.state === "archway") expect(door.locked).not.toBe(true);
    }
    expect(validateVariant(repaired).ok).toBe(true);
  });

  test("keeps multiple repaired private rooms free of layout conflicts", () => {
    const variant = baseVariant();
    variant.rooms.push({
      id: "study_two",
      name: "Second study",
      role: "study",
      size: "small",
      floor: 0,
      zone: "private",
      links: [{ to: "kitchen", relation: "south_of" }],
    });
    expect(validateVariant(variant).ok).toBe(true);

    const repaired = repairGeneratedVariant(variant);
    expect(hasDoorBetween(repaired, "hall", "study")).toBe(true);
    expect(hasDoorBetween(repaired, "hall", "study_two")).toBe(true);
    expect(reachableWithoutWetRooms(repaired, "study", "entry")).toBe(true);
    expect(reachableWithoutWetRooms(repaired, "study_two", "entry")).toBe(true);
    expect(validateVariant(repaired).ok).toBe(true);
  });

  test("connects a kitchen/scullery to a dining/breakfast room with a link and door", () => {
    const variant = baseVariant();
    const kitchen = variant.rooms.find((room) => room.id === "kitchen")!;
    kitchen.name = "Scullery";
    kitchen.role = "storage";
    variant.rooms.push({
      id: "breakfast",
      name: "Breakfast room",
      role: "other",
      size: "medium",
      floor: 0,
      zone: "public",
      links: [{ to: "hall", relation: "east_of" }],
    });
    expect(validateVariant(variant).ok).toBe(true);
    expect(hasDoorBetween(variant, "kitchen", "breakfast")).toBe(false);

    const repaired = repairGeneratedVariant(variant);
    expect(hasDoorBetween(repaired, "kitchen", "breakfast")).toBe(true);
    const kitchenAfter = repaired.rooms.find((room) => room.id === "kitchen")!;
    const breakfastAfter = repaired.rooms.find((room) => room.id === "breakfast")!;
    expect(
      kitchenAfter.links?.some((link) => link.to === "breakfast") ||
        breakfastAfter.links?.some((link) => link.to === "kitchen"),
    ).toBe(true);
    const layout = layoutVariant(repaired);
    const placedKitchen = layout.rooms.find((room) => room.room.id === "kitchen")!;
    const placedBreakfast = layout.rooms.find((room) => room.room.id === "breakfast")!;
    expect(sharedWall(placedKitchen, placedBreakfast)).not.toBeNull();
    expect(validateVariant(repaired).ok).toBe(true);
  });

  test("drops a kitchen-dining serving link the plan cannot seat on a shared wall", () => {
    const variant = baseVariant();
    const kitchen = variant.rooms.find((room) => room.id === "kitchen")!;
    kitchen.name = "Scullery";
    kitchen.role = "storage";
    variant.rooms.push({
      id: "breakfast",
      name: "Breakfast room",
      role: "other",
      size: "medium",
      floor: 0,
      zone: "public",
      links: [{ to: "hall", relation: "south_of" }],
    });
    const repaired = repairGeneratedVariant(variant);
    const layout = layoutVariant(repaired);
    const placedKitchen = layout.rooms.find((room) => room.room.id === "kitchen")!;
    const placedBreakfast = layout.rooms.find((room) => room.room.id === "breakfast")!;
    if (!sharedWall(placedKitchen, placedBreakfast)) {
      expect(hasDoorBetween(repaired, "kitchen", "breakfast")).toBe(false);
      expect(
        repaired.rooms
          .find((room) => room.id === "kitchen")!
          .links?.some((link) => link.to === "breakfast") ?? false,
      ).toBe(false);
    }
    expect(validateVariant(repaired).ok).toBe(true);
  });
});
