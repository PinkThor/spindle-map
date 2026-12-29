import { describe, expect, test } from "bun:test";
import {
  classifyJsonEnding,
  parseJsonCandidate,
  requestValidatedJson,
  stripCodeFences,
  generatedWorldValidator,
} from "../src/backend/ai/generator.ts";
import type { Tier3Reply } from "../src/backend/ai/generator.ts";
import { responseContent } from "../src/backend/adapters/generator.ts";
import {
  createLoftVariant,
  createStarterWorld,
} from "../src/core/fixtures.ts";

function objectValidator(raw: unknown): { ok: boolean; value?: { ok: boolean }; errors: string[] } {
  if (!raw || typeof raw !== "object") return { ok: false, errors: ["must be an object"] };
  const record = raw as Record<string, unknown>;
  if (record.ok !== true) return { ok: false, errors: ["$.ok must be true"] };
  return { ok: true, value: { ok: true }, errors: [] };
}

describe("Tier 3 generator repair", () => {
  test("strips markdown fences and parses JSON", () => {
    expect(stripCodeFences('```json\n{"ok":true}\n```')).toBe('{"ok":true}');
    expect(stripCodeFences("  ```\n{\"ok\":true}\n```  ")).toBe('{"ok":true}');
    expect(parseJsonCandidate('```json\n{"ok":true}\n```').ok).toBe(true);
    expect(parseJsonCandidate("not json").ok).toBe(false);
  });

  test("classifies truncated JSON endings outside and inside fences", () => {
    expect(classifyJsonEnding('{"a":')).toBe("unclosed_brace");
    expect(classifyJsonEnding('{"a":"cut')).toBe("unclosed_string");
    expect(classifyJsonEnding("```json\n{\"a\":")).toBe("unclosed_fence");
    expect(classifyJsonEnding("```json\n{\"a\":\n```")).toBe("unclosed_brace");
    expect(classifyJsonEnding("")).toBe("empty");
    expect(classifyJsonEnding('{"a":1}')).toBe("closed");
  });

  test("does not echo truncated output and reports metadata-only diagnostics", async () => {
    const calls: Array<Array<{ role: string; content: unknown }>> = [];
    const broken = `{"ok":${"TRUNCATED_BODY_MARKER".repeat(80)}`;
    const replies: Array<string | Tier3Reply> = [
      {
        content: broken,
        finishReason: "length",
        usage: {
          completion_tokens: 6000,
          provider_raw: { completion_tokens_details: { reasoning_tokens: 6000 } },
        },
      },
      {
        content: "",
        finishReason: "length",
        usage: { completion_tokens: 6000 },
      },
    ];
    const result = await requestValidatedJson({
      call: async (messages) => {
        calls.push(messages as Array<{ role: string; content: unknown }>);
        return replies[calls.length - 1]!;
      },
      initialMessages: [{ role: "user", content: "make an object" }],
      validate: objectValidator,
    });
    expect(calls).toHaveLength(2);
    expect(result.attempts).toBe(2);
    expect(result.ok).toBe(false);
    expect(JSON.stringify(calls[1])).not.toContain("TRUNCATED_BODY_MARKER");
    expect(JSON.stringify(calls[1])).toContain("compact, minified JSON");
    expect(calls[1]!.some((message) => message.role === "assistant")).toBe(false);
    expect(result.diagnostic).toContain("attempt=2");
    expect(result.diagnostic).toContain("chars=0");
    expect(result.diagnostic).toContain("finish_reason=length");
    expect(result.diagnostic).toContain("output_tokens=6000");
    expect(result.diagnostic).toContain("ending=empty");
    expect(result.diagnostic).not.toContain("TRUNCATED_BODY_MARKER");
  });

  test("feeds exact validation errors back and repairs on the second attempt", async () => {
    const calls: Array<Array<{ role: string; content: unknown }>> = [];
    const outputs = ['{"ok":false}', '```json\n{"ok":true}\n```'];
    const result = await requestValidatedJson({
      call: async (messages) => {
        calls.push(messages as Array<{ role: string; content: unknown }>);
        return outputs[calls.length - 1]!;
      },
      initialMessages: [{ role: "user", content: "make an object" }],
      validate: objectValidator,
    });
    expect(result.ok).toBe(true);
    expect(result.attempts).toBe(2);
    expect(calls).toHaveLength(2);
    expect(JSON.stringify(calls[1])).toContain("$.ok must be true");
  });

  test("fails closed after exactly two repair passes", async () => {
    let calls = 0;
    const result = await requestValidatedJson({
      call: async () => {
        calls += 1;
        return '{"ok":false}';
      },
      initialMessages: [{ role: "user", content: "make an object" }],
      validate: objectValidator,
    });
    expect(calls).toBe(3);
    expect(result.attempts).toBe(3);
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual(["$.ok must be true"]);
  });

  test("validates generated world payloads against schema and layout invariants", () => {
    const world = createStarterWorld();
    const variant = createLoftVariant();
    const result = generatedWorldValidator({ world, variants: [variant] });
    expect(result.ok).toBe(true);
    const wrapped = generatedWorldValidator({ world, variants: [{ variant }] });
    expect(wrapped.ok).toBe(true);
    expect(wrapped.value?.variants).toEqual([]);
    const invalid = structuredClone(world);
    invalid.locations[0]!.districtId = "no_such_district";
    const bad = generatedWorldValidator({ world: invalid, variants: [variant] });
    expect(bad.ok).toBe(false);
    expect(bad.errors.join(" ")).toContain("unknown district");
  });

  test("ignores interior variants returned with a generated world", () => {
    const world = createStarterWorld();
    const variant = createLoftVariant();
    world.locations[1]!.slotId = "second_slot";
    const second = createLoftVariant();
    second.id = "second_starter";
    second.slotId = "second_slot";
    const result = generatedWorldValidator({ world, variants: [variant, second] });
    expect(result.ok).toBe(true);
    expect(result.value?.variants).toEqual([]);
  });

  test("strips every slot id from a generated world", () => {
    const world = createStarterWorld();
    const variant = createLoftVariant();
    const owner = world.locations[0]!;
    for (const location of world.locations) {
      location.slotId = `slot_${location.id}`;
    }
    owner.slotId = variant.slotId;
    const result = generatedWorldValidator({ world, variants: [variant] });
    expect(result.ok).toBe(true);
    if (!result.ok || !result.value) return;
    const slots = result.value.world.locations
      .filter((location) => location.slotId)
      .map((location) => location.id);
    expect(slots).toEqual([]);
    expect(result.value.variants).toEqual([]);
  });

  test("unrecognized live response diagnostics expose only type and top-level keys", () => {
    expect(() =>
      responseContent({
        prompt: "SECRET PROMPT TEXT",
        content_blocks: [{ text: "SECRET NARRATION" }],
      }),
    ).toThrow(/response type object; top-level keys: prompt, content_blocks/);
    try {
      responseContent({ prompt: "SECRET PROMPT TEXT" });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      expect(message).not.toContain("SECRET PROMPT TEXT");
    }
    expect(responseContent("plain text")).toBe("plain text");
    expect(responseContent({ content: "nested content" })).toBe("nested content");
    expect(responseContent({ message: { content: "message content" } })).toBe(
      "message content",
    );
  });
});

describe("interior floor program", () => {
  test("towers, offices and hotels are tall buildings", async () => {
    const { interiorProgramFor } = await import("../src/backend/ai/generator.ts");
    expect(interiorProgramFor({ kind: "hq_tower", scale: "monumental", category: "commercial" }).floors).toBe("4-6");
    expect(interiorProgramFor({ kind: "office", scale: "large", category: "commercial" }).floors).toBe("3-5");
    expect(interiorProgramFor({ kind: "hotel", scale: "large", category: "commercial" }).floors).toBe("4-6");
    // Small street-front kinds default to one floor; an explicit stair/upper
    // storey request opens the second floor.
    expect(interiorProgramFor({ kind: "shop", scale: "small", category: "commercial" }).floors).toBe("1");
    expect(
      interiorProgramFor(
        { kind: "shop", scale: "small", category: "commercial" },
        "A corner shop with stairs to an upstairs stockroom.",
      ).floors,
    ).toBe("1-2");
    const rooms = Number(
      interiorProgramFor({ kind: "hq_tower", scale: "monumental", category: "commercial" })
        .rooms.split("-")[1],
    );
    expect(rooms).toBeGreaterThanOrEqual(20);
  });

  test("the first-interior prompt asks for tower height", async () => {
    const { buildInteriorMessages } = await import("../src/backend/ai/generator.ts");
    const { createStarterWorld } = await import("../src/core/fixtures.ts");
    const world = createStarterWorld();
    const location = { ...world.locations[0]!, kind: "hq_tower" as const, scale: "monumental" as const };
    const messages = buildInteriorMessages("A corporate tower.", world, location, "slot_tower");
    const body = messages.map((message) => String(message.content)).join("\n");
    expect(body).toContain("4-6 floors");
    expect(body).toContain("16-26 rooms");
    expect(body).toContain("elevator or stair between every consecutive floor pair");
  });

  test("zone repair maps invented district zones instead of failing the world", async () => {
    const { generatedWorldValidator } = await import("../src/backend/ai/generator.ts");
    const { createLoftVariant, createStarterWorld } = await import("../src/core/fixtures.ts");
    const world = createStarterWorld();
    const variant = createLoftVariant();
    world.locations[0]!.slotId = variant.slotId;
    const districts = world.districts as unknown as Array<Record<string, unknown>>;
    districts[0]!.zone = "commercial_row";
    districts[1]!.zone = "dorm_terrace";
    const result = generatedWorldValidator({ world, variants: [variant] });
    expect(result.ok).toBe(true);
    if (!result.ok || !result.value) return;
    expect(result.value.world.districts[0]!.zone).toBe("market");
    expect(result.value.world.districts[1]!.zone).toBe("residential");
  });
});

describe("furnishing prompt", () => {
  test("the first-interior prompt asks for anchors and windows", async () => {
    const { buildInteriorMessages } = await import("../src/backend/ai/generator.ts");
    const { createStarterWorld } = await import("../src/core/fixtures.ts");
    const world = createStarterWorld();
    const body = buildInteriorMessages(
      "A lounge.",
      world,
      { ...world.locations[0]!, kind: "cafe" as const },
      "slot_lounge",
    )
      .map((message) => String(message.content))
      .join("\n");
    expect(body).toContain("anchors in at least two thirds of the rooms");
    expect(body).toContain("Add windows on exterior rooms");
  });
});

describe("public place generation", () => {
  test("open public places stay one-level, open-air and forbid vertical links", async () => {
    const { interiorProgramFor, buildInteriorMessages } = await import(
      "../src/backend/ai/generator.ts"
    );
    const world = createStarterWorld();
    for (const kind of ["park", "plaza", "waterfront", "bridge"] as const) {
      const program = interiorProgramFor(
        { kind, scale: "monumental", category: kind === "park" || kind === "plaza" ? "park" : "transit" },
        "A massive multi-level waterfront with stairs and an upper deck.",
      );
      expect(program.floors).toBe("1");
      expect(program.openAir).toBe(true);
      expect(program.verticalLinks).toBe("none");
      expect(program.rooms).toMatch(/^\d+-\d+$/);
    }
    const park = interiorProgramFor(
      { kind: "park", scale: "medium", category: "park" },
      "An open park with a promenade and pond.",
    );
    expect(park.spaces).toContain("promenade");
    expect(park.spaces).toContain("lawn");
    const bridge = interiorProgramFor(
      { kind: "bridge", scale: "medium", category: "transit" },
      "A span bridge over a river.",
    );
    expect(bridge.spaces).toContain("bridge deck");
    expect(bridge.spaces).not.toContain("lawn or pond defaults");
    const landmarkOpen = interiorProgramFor(
      { kind: "landmark", scale: "monumental", category: "leisure" },
      "An open plaza monument.",
    );
    expect(landmarkOpen.floors).toBe("1");
    expect(landmarkOpen.openAir).toBe(true);
    const landmarkTower = interiorProgramFor(
      { kind: "landmark", scale: "monumental", category: "leisure" },
      "A climbable lighthouse tower with an observation deck.",
    );
    expect(landmarkTower.floors).toBe("3");
    expect(landmarkTower.openAir).toBe(false);
    const messages = buildInteriorMessages(
      "An open park with a promenade and pond.",
      world,
      { ...world.locations[3]!, kind: "park" as const },
      "slot_park",
    );
    const body = messages.map((message) => String(message.content)).join("\n");
    expect(body).toContain("ZERO vertical links");
    expect(body).toContain('zone:"outdoor"');
  });

  test("arenas, concert halls and transit hubs scale up when monumental", async () => {
    const { interiorProgramFor } = await import("../src/backend/ai/generator.ts");
    const arenaMedium = interiorProgramFor({
      kind: "arena",
      scale: "medium",
      category: "leisure",
    });
    expect(arenaMedium.floors).toBe("2-3");
    expect(arenaMedium.rooms).toBe("10-18");
    const arenaMonumental = interiorProgramFor(
      { kind: "arena", scale: "monumental", category: "leisure" },
      "A grand city stadium with stands, press boxes, and loading dock.",
    );
    expect(arenaMonumental.floors).toBe("3-4");
    expect(arenaMonumental.rooms).toBe("24-36");
    expect(arenaMonumental.spaces).toContain("loading dock");
    expect(arenaMonumental.circulation).toContain("public");
    expect(arenaMonumental.circulation).toContain("backstage");
    const concertMonumental = interiorProgramFor(
      { kind: "concert_hall", scale: "medium", category: "leisure" },
      "A massive concert hall with a ground-floor concourse and upper balconies",
    );
    expect(concertMonumental.floors).toBe("3-4");
    expect(concertMonumental.rooms).toBe("20-28");
    expect(concertMonumental.spaces).toContain("auditorium");
    expect(concertMonumental.spaces).toContain("fly tower");
    const concertMedium = interiorProgramFor({
      kind: "concert_hall",
      scale: "medium",
      category: "leisure",
    });
    expect(concertMedium.floors).toBe("2-3");
    const landmarkSize = interiorProgramFor(
      { kind: "arena", scale: "medium", category: "leisure" },
      "A neighborhood arena.",
      { sizeTier: "landmark" },
    );
    expect(landmarkSize.rooms).toBe("24-36");
    const quick = interiorProgramFor(
      { kind: "arena", scale: "monumental", category: "leisure" },
      "A massive arena.",
      { sizeTier: "quick" },
    );
    expect(quick.floors).toBe("3-4");
    expect(quick.rooms).toBe("24");
  });

  test("transit hubs and civic buildings get tailored sub-archetypes", async () => {
    const { interiorProgramFor } = await import("../src/backend/ai/generator.ts");
    const ferry = interiorProgramFor(
      { kind: "transit_hub", scale: "monumental", category: "transit" },
      "A harbor ferry terminal with three covered piers and a waiting lounge",
    );
    expect(ferry.floors).toBe("3-4");
    expect(ferry.rooms).toBe("24-36");
    expect(ferry.spaces).toContain("ferry terminal");
    expect(ferry.archetype).toBe("transit_ferry");
    const airport = interiorProgramFor(
      { kind: "transit_hub", scale: "monumental", category: "transit" },
      "An international airport terminal with boarding gates and ATC",
    );
    expect(airport.spaces).toContain("boarding gates");
    expect(airport.rooms).toBe("24-36");
    const bus = interiorProgramFor(
      { kind: "transit_hub", scale: "medium", category: "transit" },
      "A bus interchange with sawtooth bays and dispatch",
    );
    expect(bus.spaces).toContain("sawtooth bus bays");
    expect(bus.archetype).toBe("transit_bus");
    const rail = interiorProgramFor({
      kind: "station",
      scale: "medium",
      category: "transit",
    });
    expect(rail.floors).toBe("2");
    expect(rail.rooms).toBe("8-14");
    expect(rail.spaces).toContain("platforms");
    const museum = interiorProgramFor(
      { kind: "civic", scale: "large", category: "civic" },
      "A modern municipal museum with a sculpture atrium and archive",
    );
    expect(museum.rooms).toBe("10-18");
    expect(museum.spaces).toContain("sculpture atrium");
    expect(museum.archetype).toBe("museum");
    const library = interiorProgramFor(
      { kind: "civic", scale: "medium", category: "civic" },
      "A public library with a reading hall and stacks",
    );
    expect(library.spaces).toContain("reading hall");
    expect(library.archetype).toBe("library");
  });

  test("location prompts carry public guidance, context and selector hints", async () => {
    const { buildLocationMessages } = await import("../src/backend/ai/generator.ts");
    const world = createStarterWorld();
    const messages = buildLocationMessages("A massive concert hall.", world, "", {
      placeType: "arena",
      scaleHint: "monumental",
    });
    const body = messages.map((message) => String(message.content)).join("\n");
    expect(body).toContain("Public-place guidance");
    expect(body).toContain("Place type selector: arena");
    expect(body).toContain("Scale hint: monumental");
    expect(body).toContain("Existing districts");
    expect(body).toContain("Existing roads");
    expect(body).toContain("Major anchor counts by district");
    expect(body).toContain("Waterfront/edge context");
    expect(body).toContain("ZERO vertical links");
  });

  test("open-space variants are repaired to one floor with no stairs and outdoor zones", async () => {
    const { generatedLocationValidator } = await import("../src/backend/ai/generator.ts");
    const world = createStarterWorld();
    const variant = createLoftVariant();
    variant.id = "park_variant";
    variant.slotId = "slot_park";
    variant.rooms[0] = { ...variant.rooms[0]!, name: "Great Lawn", role: "living", size: "large" };
    const location = {
      ...world.locations[0]!,
      id: "park_x",
      name: "Open Park",
      kind: "park" as const,
      category: "park" as const,
      slotId: "slot_park",
    };
    const result = generatedLocationValidator(
      { location, variant },
      { brief: "An open park with a great lawn and promenade." },
    );
    expect(result.ok).toBe(true);
    if (!result.ok || !result.value) return;
    expect(result.value.variant.floors).toHaveLength(1);
    expect(result.value.variant.floors[0]!.z).toBe(0);
    expect(result.value.variant.stairs).toHaveLength(0);
    expect(result.value.variant.rooms.every((room) => room.floor === 0)).toBe(true);
    expect(result.value.variant.rooms.find((room) => room.name === "Great Lawn")?.zone).toBe(
      "outdoor",
    );
  });

  test("auto Add place proposes missing anchor roles only when a district has capacity", async () => {
    const { suggestLocationBrief } = await import("../src/backend/ai/generator.ts");
    const world = createStarterWorld();
    const base = world.locations.filter((location) => ["cafe", "corner_store"].includes(location.id));
    const sparse = { ...world, locations: base };
    const transit = suggestLocationBrief(sparse);
    expect(transit.kind).toBe("transit_hub");
    expect(transit.brief).toContain("headhouse");
    expect(transit.brief).not.toContain("two working rooms and a store room");

    const withTransit = {
      ...sparse,
      locations: [
        ...base,
        {
          ...base[0]!,
          id: "hub",
          name: "Hub",
          kind: "transit_hub" as const,
          category: "transit" as const,
          districtId: "old_town",
        },
      ],
    };
    expect(suggestLocationBrief(withTransit).kind).toBe("park");

    const filled = {
      ...sparse,
      locations: world.districts.flatMap((district) => [
        {
          ...base[0]!,
          id: `hub_${district.id}`,
          name: `Hub ${district.id}`,
          kind: "transit_hub" as const,
          category: "transit" as const,
          districtId: district.id,
        },
        {
          ...base[0]!,
          id: `park_${district.id}`,
          name: `Park ${district.id}`,
          kind: "park" as const,
          category: "park" as const,
          districtId: district.id,
        },
      ]),
    };
    const filler = suggestLocationBrief(filled);
    expect(["shop", "cafe", "nightlife", "studio", "civic"]).toContain(filler.kind);
    expect(filler.brief).not.toContain("two working rooms and a store room");

    const explicit = suggestLocationBrief(sparse, {
      placeType: "arena",
      scaleHint: "monumental",
    });
    expect(explicit.kind).toBe("arena");
    expect(explicit.scaleHint).toBe("monumental");
    expect(explicit.brief).toContain("monumental arena");
  });
});


describe("ResolvedProgram monumental non-downgrade and enforcement", () => {
  const monumentalConcertLocation = {
    id: "peck_concert_hall",
    name: "Peck Concert Hall",
    kind: "concert_hall" as const,
    scale: "large" as const,
    category: "leisure" as const,
    isLandmark: true,
    importance: "primary" as const,
    privacy: "public" as const,
  };

  function validMonumentalConcertVariant(slotId = "slot_peck"): any {
    const rooms: any[] = [];
    const add = (
      id: string,
      name: string,
      role: string,
      size: string,
      floor: number,
      zone: string,
      links: any[] = [],
      extra: any = {},
    ) => rooms.push({ id, name, role, size, floor, zone, links, ...extra });
    const L = (to: string, relation: string) => ({ to, relation });
    add("foyer", "Grand Foyer", "entry", "large", 0, "public");
    add("public_concourse", "Public Concourse", "hall", "large", 0, "circulation", [L("foyer", "north_of")]);
    add("auditorium", "Main Auditorium Stalls and Stage", "other", "large", 0, "public", [L("public_concourse", "east_of")], { sizeOverride: { w: 8, h: 6 } });
    add("dressing_a", "Dressing Room A", "other", "medium", 0, "service", [L("public_concourse", "east_of")]);
    add("green_room", "Green Room", "living", "medium", 0, "private", [L("dressing_a", "south_of")]);
    add("production_control", "Production Control", "study", "medium", 0, "private", [L("green_room", "east_of")]);
    add("loading_dock", "Loading Dock", "storage", "medium", 0, "service", [L("auditorium", "south_of")]);
    add("instrument_store", "Instrument Store", "storage", "small", 0, "service", [L("loading_dock", "east_of")]);
    add("public_stair_f0", "Public Stair Core", "hall", "small", 0, "circulation", [L("public_concourse", "south_of")]);
    add("service_stair_f0", "Service Stair", "hall", "small", 0, "circulation", [L("dressing_a", "east_of")]);
    add("public_stair_f1", "Public Stair Core F1", "hall", "small", 1, "circulation", [L("public_stair_f0", "above")]);
    add("service_stair_f1", "Service Stair F1", "hall", "small", 1, "circulation", [L("service_stair_f0", "above")]);
    add("upper_concourse", "Upper Concourse", "hall", "large", 1, "circulation", [L("public_stair_f1", "east_of")]);
    add("balcony", "Dress Circle Balcony", "other", "large", 1, "public", [L("upper_concourse", "east_of")]);
    add("void_f1", "Auditorium Void", "other", "large", 1, "void", [L("balcony", "south_of")], { sizeOverride: { w: 7, h: 5 } });
    add("dressing_b", "Dressing Room B", "other", "medium", 1, "service", [L("service_stair_f1", "east_of")]);
    add("green_room_f1", "Green Room F1", "living", "medium", 1, "private", [L("dressing_b", "south_of")]);
    add("props_store", "Props Store", "storage", "small", 1, "service", [L("green_room_f1", "east_of")]);
    add("public_stair_f2", "Public Stair Core F2", "hall", "small", 2, "circulation", [L("public_stair_f1", "above")]);
    add("service_stair_f2", "Service Stair F2", "hall", "small", 2, "circulation", [L("service_stair_f1", "above")]);
    add("upper_balcony", "Upper Balcony", "other", "large", 2, "public", [L("public_stair_f2", "east_of")]);
    add("void_f2", "Upper Auditorium Void", "other", "large", 2, "void", [L("upper_balcony", "south_of")], { sizeOverride: { w: 7, h: 5 } });
    add("observation", "Upper Mezzanine", "living", "medium", 2, "public", [L("upper_balcony", "east_of")]);
    add("keep_store", "Keeper Store", "storage", "small", 2, "service", [L("service_stair_f2", "east_of")]);
    return {
      schemaVersion: 1,
      id: "valid_monumental_concert",
      slotId,
      name: "Monumental Concert Hall",
      floors: [
        { z: 0, name: "Ground floor" },
        { z: 1, name: "First floor" },
        { z: 2, name: "Upper floor" },
      ],
      rooms,
      anchors: [],
      doors: [],
      stairs: [
        { id: "stair_pub_01", fromRoomId: "public_stair_f0", toRoomId: "public_stair_f1", kind: "stairs" },
        { id: "stair_pub_12", fromRoomId: "public_stair_f1", toRoomId: "public_stair_f2", kind: "stairs" },
        { id: "stair_svc_01", fromRoomId: "service_stair_f0", toRoomId: "service_stair_f1", kind: "stairs" },
        { id: "stair_svc_12", fromRoomId: "service_stair_f1", toRoomId: "service_stair_f2", kind: "stairs" },
      ],
    };
  }

  function peckBugVariant(slotId = "slot_peck"): any {
    return {
      schemaVersion: 1,
      id: "peck_bug",
      slotId,
      name: "Peck Concert Hall — Interior",
      floors: [{ z: 0, name: "Ground floor" }],
      rooms: [
        { id: "foyer", name: "Ticket Foyer & Bag Check", role: "entry", size: "medium", floor: 0, zone: "public" },
        { id: "concourse", name: "Public Concourse & Bars", role: "hall", size: "large", floor: 0, zone: "circulation", links: [{ to: "foyer", relation: "south_of" }] },
        { id: "hall", name: "Auditorium Stalls & Main Stage", role: "other", size: "large", floor: 0, zone: "public", links: [{ to: "concourse", relation: "east_of" }], sizeOverride: { w: 8, h: 6 } },
        { id: "backstage", name: "Backstage Wing — Dressing, Green Room & Control", role: "other", size: "medium", floor: 0, zone: "service", links: [{ to: "concourse", relation: "east_of" }] },
        { id: "loading", name: "Loading Dock & Instrument Store", role: "storage", size: "small", floor: 0, zone: "service", links: [{ to: "hall", relation: "south_of" }] },
      ],
      anchors: [],
      doors: [],
      stairs: [],
    };
  }

  test("Peck-style landmark concert hall stays monumental under quick and explicit medium can downgrade", async () => {
    const { resolveInteriorProgram } = await import("../src/backend/ai/generator.ts");
    const resolved = resolveInteriorProgram(monumentalConcertLocation, "", { sizeTier: "quick" });
    expect(resolved.program.minFloors).toBeGreaterThanOrEqual(3);
    expect(resolved.program.minRooms).toBeGreaterThanOrEqual(20);
    expect(resolved.program.verticalLinks).toBe("public+service");
    expect(resolved.program.minHeroRooms).toBeGreaterThanOrEqual(1);
    expect(resolved.program.minVoidRoomsUpper).toBeGreaterThanOrEqual(1);
    expect(resolved.sizeTierApplied).not.toBe("quick");
    expect(resolved.reason).toContain("landmark venue -> monumental");

    const downgraded = resolveInteriorProgram(monumentalConcertLocation, "", { scaleHint: "medium" });
    expect(downgraded.program.minFloors).toBe(2);
    expect(downgraded.program.maxFloors).toBe(3);
    expect(downgraded.program.minRooms).toBe(10);
    expect(downgraded.program.maxRooms).toBe(18);
    expect(downgraded.reason).toContain("explicit scaleHint=medium");
  });

  test("quick never collapses other protected multi-floor kinds", async () => {
    const { resolveInteriorProgram } = await import("../src/backend/ai/generator.ts");
    const protectedLocations: Array<Record<string, any>> = [
      { kind: "arena", scale: "monumental", category: "leisure" },
      { kind: "dome", scale: "large", category: "leisure" },
      { kind: "transit_hub", scale: "monumental", category: "transit" },
      { kind: "station", scale: "large", category: "transit" },
      { kind: "hq_tower", scale: "monumental", category: "commercial" },
      { kind: "hotel", scale: "large", category: "commercial" },
      { kind: "apartments", scale: "large", category: "residential" },
    ];
    for (const location of protectedLocations) {
      const resolved = resolveInteriorProgram(location, "", { sizeTier: "quick" });
      expect(resolved.program.minFloors).toBeGreaterThanOrEqual(location.kind === "arena" || location.kind === "dome" || location.kind === "transit_hub" ? 3 : 2);
      expect(resolved.program.minRooms).toBeGreaterThanOrEqual(10);
      expect(resolved.sizeTierApplied).not.toBe("quick");
      expect(resolved.program.displaySpec.floors).not.toBe("1");
    }
  });

  test("open spaces stay open-air; landmark is climbable only from raw brief keywords", async () => {
    const { resolveInteriorProgram } = await import("../src/backend/ai/generator.ts");
    for (const kind of ["park", "plaza", "waterfront", "bridge"] as const) {
      const resolved = resolveInteriorProgram(
        { kind, scale: "monumental", category: "park" },
        "",
        { sizeTier: "quick" },
      );
      expect(resolved.program.minFloors).toBe(1);
      expect(resolved.program.maxFloors).toBe(1);
      expect(resolved.program.openAir).toBe(true);
      expect(resolved.program.verticalLinks).toBe("none");
      expect(resolved.program.archetype).toBe(kind);
    }
    const landmarkPlaza = resolveInteriorProgram(
      { kind: "landmark", scale: "monumental", category: "leisure" },
      "An open plaza monument.",
      { sizeTier: "quick" },
    );
    expect(landmarkPlaza.program.openAir).toBe(true);
    expect(landmarkPlaza.program.archetype).toBe("landmark_open");
    const landmarkTower = resolveInteriorProgram(
      { kind: "landmark", scale: "monumental", category: "leisure" },
      "A climbable lighthouse tower with a viewing platform.",
      { sizeTier: "quick" },
    );
    expect(landmarkTower.program.minFloors).toBe(3);
    expect(landmarkTower.program.archetype).toBe("landmark_tower");
    expect(landmarkTower.program.verticalLinks).toBe("public+service");
  });

  test("validator rejects the 1-floor compound-folded Peck fixture and missing service core", async () => {
    const { generatedVariantValidator, resolveInteriorProgram } = await import(
      "../src/backend/ai/generator.ts"
    );
    const resolved = resolveInteriorProgram(monumentalConcertLocation, "", {});
    const peckResult = generatedVariantValidator(
      { variant: peckBugVariant() },
      { resolvedProgram: resolved },
    );
    expect(peckResult.ok).toBe(false);
    const peckErrors = peckResult.errors.join(" ");
    expect(peckErrors).toContain("floors");
    expect(peckErrors).toContain("rooms");
    expect(peckErrors.toLowerCase()).toContain("folded");
    expect(peckErrors).toContain("void");
    expect(peckErrors).toContain("public");
    expect(peckErrors).toContain("service");
    expect(peckErrors).toContain("core");

    const twoPublicCores = validMonumentalConcertVariant();
    for (const room of twoPublicCores.rooms) {
      if (room.id.startsWith("service_stair_")) {
        room.name = `Public Stair East ${room.floor}`;
        room.zone = "circulation";
        room.role = "hall";
      }
    }
    const coreResult = generatedVariantValidator(
      { variant: twoPublicCores },
      { resolvedProgram: resolved },
    );
    expect(coreResult.ok).toBe(false);
    const coreErrors = coreResult.errors.join(" ");
    expect(coreErrors).toContain("public and service vertical cores");
    expect(coreErrors).toContain("service=0");
  });

  test("validator accepts a valid 3-floor monumental concert hall with voids, heroes, roles and both cores", async () => {
    const { generatedVariantValidator, resolveInteriorProgram } = await import(
      "../src/backend/ai/generator.ts"
    );
    const resolved = resolveInteriorProgram(monumentalConcertLocation, "", {});
    const result = generatedVariantValidator(
      { variant: validMonumentalConcertVariant() },
      { resolvedProgram: resolved },
    );
    expect(result.ok).toBe(true);
    if (!result.ok || !result.value) return;
    expect(result.value.variant.floors.length).toBeGreaterThanOrEqual(3);
    expect(result.value.variant.rooms.length).toBeGreaterThanOrEqual(20);
    expect(result.value.variant.rooms.some((room) => room.zone === "void")).toBe(true);
    expect(result.value.variant.rooms.some((room) => room.sizeOverride && room.sizeOverride.w >= 7)).toBe(true);
  });
});
