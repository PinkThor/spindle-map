import { describe, expect, test } from "bun:test";
import {
  createDemoChatState,
  createHololiveQuarterWorld,
  createLoftVariant,
  createStarterWorld,
} from "../src/core/fixtures.ts";
import {
  DEFAULT_PROMPT_SCOPE,
  formatPromptContext,
  findPromptSubject,
  PROMPT_CHAR_LIMIT,
  type PromptScope,
} from "../src/core/promptFormat.ts";
import type { EntityDef } from "../src/core/schema.ts";

const slotId = "main_apartment";

function baseInput() {
  return {
    state: createDemoChatState(),
    variants: { [slotId]: createLoftVariant() },
    world: createStarterWorld(),
  };
}

describe("prompt formatting", () => {
  test("finds the POV entity by persona id before character id", () => {
    const state = createDemoChatState();
    expect(findPromptSubject(state, { personaId: "alex" })).toBe("persona:alex");
    expect(findPromptSubject(state, { characterId: "eldrin" })).toBe("character:eldrin");
    expect(findPromptSubject(state, { characterId: "missing" })).toBeNull();
  });

  test("is POV-scoped, bounded, and preserves the speaker stack", () => {
    const input = baseInput();
    const state = input.state;
    state.entities["npc:ghost"] = {
      id: "npc:ghost",
      name: "Ghost",
      kind: "character",
      tier: "supporting_npc",
      locationId: "maple_house",
      slotId,
      roomId: "l_bedroom",
      archived: true,
    } satisfies EntityDef;
    state.entities["character:listener"] = {
      id: "character:listener",
      name: "Listener",
      kind: "character",
      tier: "main_ensemble",
      locationId: "maple_house",
      slotId,
      roomId: "l_loft_hall",
    };
    const text = formatPromptContext({
      ...input,
      state,
      speakerEntityId: "character:eldrin",
    });
    expect(text).not.toBeNull();
    expect(text!.length).toBeLessThanOrEqual(PROMPT_CHAR_LIMIT);
    expect(text).toContain("POV: Eldrin");
    expect(text).toContain("Bedroom");
    expect(text).toContain("Eldrin [on Bed]");
    expect(text).toContain("Phone [held_by Lyra]");
    expect(text).toContain("Nearby: Loft Hall: 1 nearby");
    expect(text).not.toContain("Listener");
    expect(text).not.toContain("Ghost");
  });

  test("summarizes same-room unarchived supporting NPCs and does not leak archived ones", () => {
    const input = baseInput();
    input.state.entities["character:mara"] = {
      id: "character:mara",
      name: "Mara",
      kind: "character",
      tier: "main_ensemble",
      locationId: "maple_house",
      slotId,
      roomId: "l_living",
    };
    const text = formatPromptContext({
      ...input,
      speakerEntityId: "character:mara",
    });
    expect(text).toContain("Supporting: +2 (Patron, Courier)");
    expect(text).toContain("Sofa");
  });

  test("never names a locked room or its occupants in POV scope", () => {
    const input = baseInput();
    const variant = input.variants[slotId];
    variant.rooms.push({
      id: "l_vault",
      name: "Vault",
      role: "storage",
      size: "small",
      floor: 1,
    });
    variant.doors.push({
      id: "locked_vault_door",
      aRoomId: "l_bedroom",
      bRoomId: "l_vault",
      locked: true,
    });
    variant.anchors.push({
      id: "l_vault_safe",
      roomId: "l_vault",
      label: "Safe",
      semanticTag: "safe",
    });
    input.state.entities["npc:secret"] = {
      id: "npc:secret",
      name: "Secret Blob",
      kind: "character",
      tier: "main_ensemble",
      locationId: "maple_house",
      slotId,
      roomId: "l_vault",
    };
    const text = formatPromptContext({
      ...input,
      speakerEntityId: "character:eldrin",
    })!;
    expect(text).toContain("locked barrier");
    expect(text).not.toContain("Vault");
    expect(text).not.toContain("Secret Blob");
    expect(text).not.toContain("Safe");
  });

  test("lists reachable unlocked rooms as move targets and hides locked rooms", () => {
    const input = baseInput();
    const variant = input.variants[slotId];
    variant.rooms.push(
      {
        id: "l_study_target",
        name: "Study Target",
        role: "study",
        size: "small",
        floor: 1,
      },
      {
        id: "l_locked_target",
        name: "Locked Target",
        role: "storage",
        size: "small",
        floor: 1,
      },
    );
    variant.doors.push(
      {
        id: "closed_study_target",
        aRoomId: "l_bedroom",
        bRoomId: "l_study_target",
        state: "closed",
      },
      {
        id: "locked_target_door",
        aRoomId: "l_bedroom",
        bRoomId: "l_locked_target",
        state: "locked",
        locked: true,
      },
    );
    const text = formatPromptContext({
      ...input,
      speakerEntityId: "character:eldrin",
    })!;
    expect(text).toContain("Available rooms:");
    expect(text).toContain("Study Target");
    expect(text).toContain("Kitchen");
    expect(text).not.toContain("Locked Target");
  });

  test("omniscient_dm exposes the full room graph, including sealed rooms", () => {
    const input = baseInput();
    const variant = input.variants[slotId];
    variant.rooms.push({
      id: "l_vault",
      name: "Vault",
      role: "storage",
      size: "small",
      floor: 1,
    });
    variant.doors.push({
      id: "locked_vault_door",
      aRoomId: "l_bedroom",
      bRoomId: "l_vault",
      locked: true,
    });
    input.state.entities["npc:secret"] = {
      id: "npc:secret",
      name: "Secret Blob",
      kind: "character",
      tier: "main_ensemble",
      locationId: "maple_house",
      slotId,
      roomId: "l_vault",
    };
    const text = formatPromptContext({
      ...input,
      speakerEntityId: "character:eldrin",
      scope: "omniscient_dm",
    })!;
    expect(text).toContain("Vault");
    expect(text).toContain("Secret Blob");
  });

  test("trims optional context rather than exceeding the hard character cap", () => {
    const input = baseInput();
    for (let i = 0; i < 40; i += 1) {
      input.state.entities[`character:extra_${i}`] = {
        id: `character:extra_${i}`,
        name: `Very Long Ensemble Member Name Number ${i}`,
        kind: "character",
        tier: "main_ensemble",
        locationId: "maple_house",
        slotId,
        roomId: "l_bedroom",
      };
    }
    const text = formatPromptContext({
      ...input,
      speakerEntityId: "character:eldrin",
    })!;
    expect(text.length).toBeLessThanOrEqual(PROMPT_CHAR_LIMIT);
    expect(text).toContain("POV: Eldrin");
    expect(text).toContain("Bedroom");
  });

  test("defaults to pov_with_neighbors and maps legacy scope aliases", () => {
    expect(DEFAULT_PROMPT_SCOPE).toBe("pov_with_neighbors");
    const input = baseInput();
    const defaultText = formatPromptContext({
      ...input,
      speakerEntityId: "character:eldrin",
    });
    const neighborsText = formatPromptContext({
      ...input,
      speakerEntityId: "character:eldrin",
      scope: "pov_with_neighbors",
    });
    const legacyText = formatPromptContext({
      ...input,
      speakerEntityId: "character:eldrin",
      scope: "pov_scoped",
    });
    expect(defaultText).toBe(neighborsText);
    expect(legacyText).toBe(neighborsText);

    const omniscient = formatPromptContext({ ...input, scope: "scene_omniscient" });
    const legacyOmniscient = formatPromptContext({ ...input, scope: "omniscient_dm" });
    expect(legacyOmniscient).toBe(omniscient);
  });

  test("pov_strict keeps only the current room stack", () => {
    const input = baseInput();
    const text = formatPromptContext({
      ...input,
      speakerEntityId: "character:eldrin",
      scope: "pov_strict",
    })!;
    expect(text.length).toBeLessThanOrEqual(PROMPT_CHAR_LIMIT);
    expect(text).toBe(
      [
        "[Spatial Map]",
        "POV: Eldrin",
        "Location: Maple House / Loft / Bedroom (F2)",
        "Room flags: none",
        "Exits: Loft Hall",
        "Present: Eldrin [on Bed]; Lyra [on Eldrin]; Scarf [attached_to Eldrin]; Phone [held_by Lyra]",
        "Anchors: Bed, Wardrobe",
      ].join("\n"),
    );
    for (const excluded of [
      "Floors:",
      "Street:",
      "Vertical:",
      "Neighbors:",
      "Transit:",
      "Mapped places:",
      "Supporting:",
      "Nearby:",
      "Bed (Eldrin)",
    ]) {
      expect(text).not.toContain(excluded);
    }
  });

  test("pov_with_neighbors adds floors, vertical links, macro neighbors, and anchor occupants", () => {
    const input = baseInput();
    const text = formatPromptContext({
      ...input,
      speakerEntityId: "character:eldrin",
      scope: "pov_with_neighbors",
    })!;
    expect(text.length).toBeLessThanOrEqual(PROMPT_CHAR_LIMIT);
    expect(text).toContain("Anchors: Bed (Eldrin), Wardrobe");
    expect(text).toContain("Floors: 2");
    expect(text).toContain("Vertical: stairs (Living Room <-> Loft Hall)");
    expect(text).toContain(
      "Neighbors: Spin Cycle Laundromat, Harbor Corner Store, The Copper Spoon",
    );
    const mapped = text.split("\n").find((line) => line.startsWith("Mapped places: "))!;
    expect(mapped).not.toContain("Maple House");
    expect(mapped).toContain("Harbor Corner Store");
    expect(text).not.toContain("Street:");
    expect(text).not.toContain("Transit:");
  });

  test("resolves the street and shared-road neighbors from world data", () => {
    const state = createDemoChatState();
    const world = createHololiveQuarterWorld();
    state.worldId = world.id;
    const text = formatPromptContext({
      state,
      variants: { [slotId]: createLoftVariant() },
      world,
      speakerEntityId: "character:eldrin",
    })!;
    expect(text).toContain("Location: Hololive HQ / Loft / Bedroom (F2)");
    expect(text).toContain("Street: Holo Avenue");
    expect(text).toContain("Neighbors: Hololive Live Dome, Fan Plaza, Holo Gift Hall");
    const mapped = text.split("\n").find((line) => line.startsWith("Mapped places: "))!;
    expect(mapped).not.toContain("Hololive HQ");
    expect(mapped).toContain("Talent Dorms");
    expect(text.length).toBeLessThanOrEqual(PROMPT_CHAR_LIMIT);

    const strict = formatPromptContext({
      state,
      variants: { [slotId]: createLoftVariant() },
      world,
      speakerEntityId: "character:eldrin",
      scope: "pov_strict",
    })!;
    expect(strict).not.toContain("Street:");
    expect(strict).not.toContain("Neighbors:");
  });

  test("prefers transit co-stops for macro neighbors and reports serving lines", () => {
    const world = createStarterWorld();
    world.locations.find((location) => location.id === "maple_house")!.slotId = undefined;
    world.locations.find((location) => location.id === "station_central")!.slotId = slotId;
    const state = createDemoChatState();
    for (const entity of Object.values(state.entities)) entity.locationId = "station_central";
    const text = formatPromptContext({
      state,
      variants: { [slotId]: createLoftVariant() },
      world,
      speakerEntityId: "character:eldrin",
    })!;
    expect(text).toContain("Location: Central Station / Loft / Bedroom (F2)");
    expect(text).toContain("Neighbors: Riverside Station");
    expect(text.split("\n").find((line) => line.startsWith("Neighbors:"))).toBe(
      "Neighbors: Riverside Station",
    );
    expect(text).toContain("Transit: Bay Line");
  });

  test("lists anchor occupants deterministically while strict keeps labels only", () => {
    const input = baseInput();
    const variant = input.variants[slotId];
    variant.anchors.push(
      { id: "l_lobby_sofa", roomId: "l_living", label: "Lobby sofa", semanticTag: "sofa" },
      { id: "l_desk_new", roomId: "l_living", label: "Desk", semanticTag: "desk" },
    );
    input.state.entities["character:mara"] = {
      id: "character:mara",
      name: "Mara",
      kind: "character",
      tier: "main_ensemble",
      locationId: "maple_house",
      slotId,
      roomId: "l_living",
    };
    input.state.entities["character:sora"] = {
      id: "character:sora",
      name: "Sora",
      kind: "character",
      tier: "main_ensemble",
      locationId: "maple_house",
      slotId,
      roomId: "l_living",
      parentId: "l_lobby_sofa",
      elevationOrder: 0,
    };
    input.state.entities["character:pierce_sofa"] = {
      id: "character:pierce_sofa",
      name: "Pierce Peck",
      kind: "character",
      tier: "main_ensemble",
      locationId: "maple_house",
      slotId,
      roomId: "l_living",
      parentId: "l_lobby_sofa",
      elevationOrder: 1,
    };
    input.state.entities["character:pierce_desk"] = {
      id: "character:pierce_desk",
      name: "Pierce Peck",
      kind: "character",
      tier: "main_ensemble",
      locationId: "maple_house",
      slotId,
      roomId: "l_living",
      parentId: "l_desk_new",
    };
    input.state.entities["npc:archived_sofa"] = {
      id: "npc:archived_sofa",
      name: "Archived Sitter",
      kind: "character",
      tier: "supporting_npc",
      locationId: "maple_house",
      slotId,
      roomId: "l_living",
      parentId: "l_lobby_sofa",
      archived: true,
    };

    const strict = formatPromptContext({
      ...input,
      speakerEntityId: "character:mara",
      scope: "pov_strict",
    })!;
    expect(strict.split("\n").find((line) => line.startsWith("Anchors:"))).toBe(
      "Anchors: Sofa, Writing desk, Bookshelf, Lobby sofa, Desk",
    );

    const neighbors = formatPromptContext({
      ...input,
      speakerEntityId: "character:mara",
      scope: "pov_with_neighbors",
    })!;
    expect(neighbors).toContain(
      "Lobby sofa (Sora, Pierce Peck), Desk (Pierce Peck)",
    );
    expect(neighbors).not.toContain("Archived Sitter");
    expect(neighbors.length).toBeLessThanOrEqual(PROMPT_CHAR_LIMIT);
  });

  test("reports vertical links from the current room with kind labels", () => {
    const input = baseInput();
    const variant = input.variants[slotId];
    variant.stairs.push(
      {
        id: "bedroom_elevator",
        fromRoomId: "l_bedroom",
        toRoomId: "l_bath",
        kind: "elevator",
        locked: true,
      },
      {
        id: "bedroom_trapdoor",
        fromRoomId: "l_bedroom",
        toRoomId: "l_loft_bath",
        kind: "trapdoor",
      },
    );
    const text = formatPromptContext({
      ...input,
      speakerEntityId: "character:eldrin",
    })!;
    expect(text).toContain(
      "Vertical: elevator (Bedroom <-> Bath, locked); trapdoor (Bedroom <-> Loft Bath)",
    );
    expect(text).not.toContain("Vertical: stairs");
  });

  test("derives floor count from room floors when floors are missing", () => {
    const variant = createLoftVariant();
    variant.floors = [];
    const text = formatPromptContext({
      state: createDemoChatState(),
      variants: { [slotId]: variant },
      world: createStarterWorld(),
      speakerEntityId: "character:eldrin",
    })!;
    expect(text).toContain("Floors: 2");
  });

  test("keeps macro context on an unmapped interior only for pov_with_neighbors", () => {
    const input = baseInput();
    delete input.state.entities["character:eldrin"].roomId;
    const strict = formatPromptContext({
      ...input,
      speakerEntityId: "character:eldrin",
      scope: "pov_strict",
    })!;
    expect(strict).toBe(
      "[Spatial Map]\nPOV: Eldrin\nLocation: Maple House (interior not mapped)",
    );
    const neighbors = formatPromptContext({
      ...input,
      speakerEntityId: "character:eldrin",
      scope: "pov_with_neighbors",
    })!;
    expect(neighbors).toContain("Neighbors:");
    expect(neighbors).toContain("Mapped places:");
    expect(neighbors.length).toBeLessThanOrEqual(PROMPT_CHAR_LIMIT);
  });

  test("scene_omniscient keeps the room graph and truncates deterministically", () => {
    const input = baseInput();
    const variant = input.variants[slotId];
    for (let i = 0; i < 20; i += 1) {
      variant.rooms.push({
        id: `l_extra_${i}`,
        name: `Room ${i}`,
        role: "other",
        size: "small",
        floor: 1,
      });
    }
    const text = formatPromptContext({ ...input, scope: "scene_omniscient" })!;
    expect(text.length).toBeLessThanOrEqual(PROMPT_CHAR_LIMIT);
    for (const room of variant.rooms) expect(text).toContain(room.name);
    expect(text).toContain("Anchors: Bed (Eldrin), Wardrobe");

    const crowded = baseInput();
    const crowdedVariant = crowded.variants[slotId];
    for (let i = 0; i < 200; i += 1) {
      crowdedVariant.rooms.push({
        id: `l_crowded_${i}`,
        name: `Crowded Room ${i}`,
        role: "other",
        size: "small",
        floor: 1,
      });
    }
    const first = formatPromptContext({ ...crowded, scope: "scene_omniscient" })!;
    const second = formatPromptContext({ ...crowded, scope: "scene_omniscient" })!;
    expect(first).toBe(second);
    expect(first.length).toBeLessThanOrEqual(PROMPT_CHAR_LIMIT);
  });

  test("never exceeds maxChars for any scope", () => {
    const scopes: PromptScope[] = [
      "pov_strict",
      "pov_with_neighbors",
      "pov_scoped",
      "scene_omniscient",
      "omniscient_dm",
    ];
    for (const scope of scopes) {
      for (const maxChars of [0, 64, 220, PROMPT_CHAR_LIMIT]) {
        const input = baseInput();
        for (let i = 0; i < 40; i += 1) {
          input.state.entities[`character:stress_${i}`] = {
            id: `character:stress_${i}`,
            name: `Very Long Ensemble Member Name Number ${i}`,
            kind: "character",
            tier: "main_ensemble",
            locationId: "maple_house",
            slotId,
            roomId: "l_bedroom",
          };
        }
        const text = formatPromptContext({
          ...input,
          speakerEntityId: "character:eldrin",
          scope,
          maxChars,
        })!;
        expect(text.length).toBeLessThanOrEqual(maxChars);
      }
    }
  });
});
