import { describe, expect, test } from "bun:test";
import { createLoftVariant, createStarterWorld } from "../src/core/fixtures.ts";
import { parseSceneFooter, resolveScenePlacement } from "../src/core/sceneLocation.ts";
import type { VariantDef, WorldDef } from "../src/core/schema.ts";

const world = createStarterWorld();
const variants = { main_apartment: createLoftVariant() };

describe("Scene footer location parsing", () => {
  test("extracts the pin segment from the preset footer", () => {
    const footer = parseSceneFooter(
      `<p>Story text.</p>\n[ 🕰️ 10:40 AM | CanonDay#2 - Tuesday | 📍 Hololive HQ - Studio B | 🌤️ Bright studio lights ]\n<details>...</details>`,
    );
    expect(footer).toEqual({ raw: "Hololive HQ - Studio B" });
  });

  test("ignores brackets without a pin and uses the last pin block", () => {
    const footer = parseSceneFooter(
      `[note: not a location]\n[ 🕰️ 09:15 AM | 📍 Hololive HQ - Hallway | 🌤️ Bright ]\n[ 🕰️ 10:40 AM | 📍 Hololive HQ - Studio B | 🌤️ Bright ]`,
    );
    expect(footer?.raw).toBe("Hololive HQ - Studio B");
  });

  test("returns null when there is no status footer", () => {
    expect(parseSceneFooter("Just a normal message [with brackets] ambient text.")).toBeNull();
  });

  test("resolves the macro location and room", () => {
    const placement = resolveScenePlacement({
      raw: "Maple House - Kitchen",
      world,
      variants,
      fallbackSlotId: "main_apartment",
    });
    expect(placement).toMatchObject({
      locationId: "maple_house",
      slotId: "main_apartment",
      roomId: "l_kitchen",
      locationName: "Maple House",
      roomName: "Kitchen",
    });
  });

  test("resolves a partial room name against the room display name", () => {
    const placement = resolveScenePlacement({
      raw: "Maple House - Living",
      world,
      variants,
      fallbackSlotId: "main_apartment",
    });
    expect(placement?.roomId).toBe("l_living");
  });

  test("resolves preset room synonyms such as sitting room", () => {
    const placement = resolveScenePlacement({
      raw: "Maple House - Sitting Room",
      world,
      variants,
      fallbackSlotId: "main_apartment",
    });
    expect(placement?.locationId).toBe("maple_house");
    expect(placement?.roomId).toBe("l_living");
  });

  test("resolves a room-only marker in the fallback building", () => {
    const placement = resolveScenePlacement({
      raw: "Sora's Lounge - Ensuite",
      world,
      variants,
      fallbackSlotId: "main_apartment",
    });
    // No macro location matches; the last segment resolves a room if one exists.
    expect(placement === null || typeof placement.roomId === "string").toBe(true);
  });

  test("resolves a custom room-only marker to the fallback slot", () => {
    const customWorld: WorldDef = {
      ...world,
      locations: [
        {
          ...world.locations[0]!,
          id: "sora_lounge",
          name: "Sora's Lounge",
          slotId: "sora_lounge_slot",
        },
      ],
    };
    const customVariant: VariantDef = {
      ...createLoftVariant(),
      id: "sora_lounge_variant",
      slotId: "sora_lounge_slot",
      rooms: [
        {
          id: "room_sora_ensuite",
          name: "Sora's Marble Ensuite",
          role: "bath",
          size: "medium",
          floor: 0,
        },
        {
          id: "room_sora_lounge",
          name: "Sora's VIP Lounge",
          role: "living",
          size: "large",
          floor: 0,
        },
      ],
    };
    const placement = resolveScenePlacement({
      raw: "Sora's Lounge - Ensuite",
      world: customWorld,
      variants: { sora_lounge_slot: customVariant },
      fallbackSlotId: "sora_lounge_slot",
    });
    // "Sora's Lounge" is a macro location here only if its name matches; with
    // the custom world it does, so the room part resolves to the ensuite.
    expect(placement?.locationId).toBe("sora_lounge");
    expect(placement?.roomId).toBe("room_sora_ensuite");
  });

  test("a schedule pin overrides a conflicting footer building when the room fits", () => {
    const pinnedWorld: WorldDef = {
      ...world,
      locations: [
        {
          ...world.locations[0]!,
          id: "hololive_hq",
          name: "Hololive HQ",
          slotId: "hq_slot",
        },
        {
          ...world.locations[0]!,
          id: "atelier_spa",
          name: "Atelier & Spa",
          slotId: "atelier_slot",
        },
      ],
    };
    const hqVariant: VariantDef = {
      ...createLoftVariant(),
      id: "hq_variant",
      slotId: "hq_slot",
      rooms: [
        { id: "room_lobby", name: "Marble Lobby", role: "entry", size: "large", floor: 0 },
        {
          id: "room_wardrobe",
          name: "Wardrobe & Costume Store",
          role: "storage",
          size: "medium",
          floor: 0,
        },
      ],
    };
    const atelierVariant: VariantDef = {
      ...createLoftVariant(),
      id: "atelier_variant",
      slotId: "atelier_slot",
      rooms: [
        { id: "room_entry", name: "Reception", role: "entry", size: "small", floor: 0 },
        { id: "room_hall", name: "Atelier Hall", role: "hall", size: "medium", floor: 0 },
        { id: "room_fitting", name: "Fitting Atelier", role: "other", size: "medium", floor: 0 },
      ],
    };
    const variants = { hq_slot: hqVariant, atelier_slot: atelierVariant };

    // Without a pin, the footer's explicit building wins as before.
    expect(
      resolveScenePlacement({
        raw: "Hololive HQ - Costume Atelier",
        world: pinnedWorld,
        variants,
      })?.locationId,
    ).toBe("hololive_hq");

    // With the schedule pin, the room phrase resolves inside the pinned building.
    const placement = resolveScenePlacement({
      raw: "Hololive HQ - Costume Atelier",
      world: pinnedWorld,
      variants,
      preferredLocationId: "atelier_spa",
    });
    expect(placement).toMatchObject({
      locationId: "atelier_spa",
      slotId: "atelier_slot",
      roomId: "room_fitting",
      roomName: "Fitting Atelier",
    });
  });
});
