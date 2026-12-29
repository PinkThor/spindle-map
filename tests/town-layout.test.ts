import { describe, expect, test } from "bun:test";
import {
  buildLocationMessages,
  buildWorldMessages,
  generatedWorldValidator,
  repairGeneratedWorld,
} from "../src/backend/ai/generator.ts";
import {
  createHololiveQuarterWorld,
  createLoftVariant,
  createStarterWorld,
} from "../src/core/fixtures.ts";
import { distancePointToPolyline, polygonBounds } from "../src/core/geometry.ts";
import type { WorldDef } from "../src/core/schema.ts";
import {
  buildTownLayout,
  bridgeForLocation,
  locationKindOf,
  locationRoleLabel,
  repairTownWorld,
  RIVER_WIDTH,
  STANDARD_LOT_AREA,
  townGraphReachableNodeIds,
  townLayoutArchetype,
  townLayoutAudit,
  type TownLayout,
} from "../src/core/townLayout.ts";
import { validateGeneratedWorld, validateLocation, validateWorld } from "../src/core/validation.ts";
import type { LlmMessageDTO } from "lumiverse-spindle-types";
import {
  MACRO_CACHE_H,
  MACRO_CACHE_W,
  estimateMacroLabelWidth,
  macroFitPadding,
  macroFitScale,
  macroLabelPlacement,
  macroScreenPoint,
} from "../src/frontend/canvas/macroRenderer.ts";

function connectedAssertions(world: WorldDef): TownLayout {
  const layout = buildTownLayout(world);
  expect(layout.graph.connected).toBe(true);
  expect(layout.graph.components).toHaveLength(1);
  const reachable = townGraphReachableNodeIds(layout.graph);
  for (const access of Object.values(layout.locationAccess)) {
    expect(access.nodeId).not.toBeNull();
    expect(reachable.has(access.nodeId!)).toBe(true);
  }
  for (const nodeId of Object.values(layout.districtNodeIds)) {
    expect(reachable.has(nodeId)).toBe(true);
  }
  const audit = townLayoutAudit(layout);
  expect(audit.connected).toBe(true);
  expect(audit.unreachableLocationIds).toEqual([]);
  expect(audit.unreachableDistrictIds).toEqual([]);
  expect(audit.floatingArterialIds).toEqual([]);
  return layout;
}

function nonAccessLeaves(layout: TownLayout): string[] {
  const roadEdges = layout.graph.edges.filter((edge) => !edge.access);
  const accessNodes = new Set(
    layout.graph.edges.filter((edge) => edge.access).flatMap((edge) => edge.nodeIds),
  );
  const degree = new Map<string, number>();
  for (const edge of roadEdges) {
    for (let index = 0; index < edge.nodeIds.length - 1; index += 1) {
      const a = edge.nodeIds[index]!;
      const b = edge.nodeIds[index + 1]!;
      degree.set(a, (degree.get(a) ?? 0) + 1);
      degree.set(b, (degree.get(b) ?? 0) + 1);
    }
  }
  return layout.graph.nodes
    .filter((node) => {
      if (accessNodes.has(node.id) || node.kind === "gate" || node.kind === "edge") return false;
      if (
        node.point.x < 0.03 ||
        node.point.y < 0.03 ||
        node.point.x > 0.97 ||
        node.point.y > 0.97
      ) {
        return false;
      }
      return (degree.get(node.id) ?? 0) === 1;
    })
    .map((node) => node.id);
}

function promptShape<T>(messages: LlmMessageDTO[]): T {
  const user = messages.find((message) => message.role === "user");
  const content = typeof user?.content === "string" ? user.content : "";
  const marker = "Shape:\n";
  const index = content.lastIndexOf(marker);
  if (index < 0) throw new Error("Shape marker missing.");
  const start = content.indexOf("{", index);
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let cursor = start; cursor < content.length; cursor += 1) {
    const char = content[cursor]!;
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return JSON.parse(content.slice(start, cursor + 1)) as T;
    }
  }
  throw new Error("Shape JSON incomplete.");
}

describe("connected planar town graph", () => {
  test("new rich-schema Hololive Quarter is one connected component spanning districts and locations", () => {
    const world = createHololiveQuarterWorld();
    expect(validateWorld(world).ok).toBe(true);
    expect(world.locations).toHaveLength(20);
    const layout = connectedAssertions(world);
    expect(layout.bridges.length).toBeGreaterThan(0);
    expect(layout.rails.every((rail) => rail.ties.length > 5)).toBe(true);
    expect(layout.roads.some((route) => route.roadClass === "arterial")).toBe(true);
    expect(layout.roads.some((route) => route.roadClass === "pedestrian")).toBe(true);
    expect(layout.roads.some((route) => route.roadClass === "private_drive")).toBe(true);
  });

  test("legacy Harbor Row infers a single reachable graph and bridges", () => {
    const world = createStarterWorld();
    const layout = connectedAssertions(world);
    expect(layout.bridges.some((bridge) => bridge.kind === "road")).toBe(true);
    expect(layout.bridges.some((bridge) => bridge.kind === "rail")).toBe(true);
    expect(layout.roads.some((route) => route.access)).toBe(true);
  });

  test("interior leaf nodes are linked; no road dead-ends in mid-air", () => {
    for (const world of [createStarterWorld(), createHololiveQuarterWorld()]) {
      const layout = buildTownLayout(world);
      expect(nonAccessLeaves(layout)).toEqual([]);
      expect(townLayoutAudit(layout).floatingArterialIds).toEqual([]);
    }
  });

  test("legacy loading is read-only and preserves every id and coordinate", () => {
    const world = createStarterWorld();
    const before = JSON.stringify(world);
    const ids = world.locations.map((location) => location.id);
    const layout = buildTownLayout(world);
    expect(JSON.stringify(world)).toBe(before);
    expect(world.locations.map((location) => location.id)).toEqual(ids);
    expect(layout.anchors.map((anchor) => anchor.locationId)).toEqual(ids);
  });

  test("planned-grid towns render as full-span orthogonal streets, with private drives as the only exception", () => {
    for (const world of [createStarterWorld(), createHololiveQuarterWorld()]) {
      const layout = buildTownLayout(world);
      const gridRoutes = layout.roads.filter(
        (route) =>
          !route.access &&
          (route.roadClass === "arterial" ||
            route.roadClass === "collector" ||
            route.roadClass === "local"),
      );
      expect(gridRoutes.length).toBeGreaterThanOrEqual(5);
      for (const route of gridRoutes) {
        const bounds = route.points.reduce(
          (box, point) => ({
            minX: Math.min(box.minX, point.x),
            minY: Math.min(box.minY, point.y),
            maxX: Math.max(box.maxX, point.x),
            maxY: Math.max(box.maxY, point.y),
          }),
          { minX: 1, minY: 1, maxX: 0, maxY: 0 },
        );
        const horizontal = bounds.maxY - bounds.minY < 0.002;
        const vertical = bounds.maxX - bounds.minX < 0.002;
        expect(horizontal || vertical).toBe(true);
        if (horizontal) {
          expect(bounds.minX).toBeCloseTo(0, 3);
          expect(bounds.maxX).toBeCloseTo(1, 3);
        } else {
          expect(bounds.minY).toBeCloseTo(0, 3);
          expect(bounds.maxY).toBeCloseTo(1, 3);
        }
      }
      // A straight grid has no diagonal arterial.
      for (const edge of layout.graph.edges) {
        if (edge.access || edge.roadClass === "private_drive") continue;
        const dx = Math.abs(edge.points[0]!.x - edge.points[1]!.x);
        const dy = Math.abs(edge.points[0]!.y - edge.points[1]!.y);
        expect(dx < 1e-4 || dy < 1e-4).toBe(true);
      }
    }
  });

  test("legacy Harbor Row is promoted to a grid in render while keeping its saved roads untouched", () => {
    const world = createStarterWorld();
    const before = JSON.stringify(world);
    const layout = buildTownLayout(world);
    expect(townLayoutArchetype(world)).toBe("planned_grid");
    expect(JSON.stringify(world)).toBe(before);
    expect(layout.roads.some((route) => route.id === "harbor_avenue")).toBe(true);
    expect(layout.roads.some((route) => route.id.startsWith("grid_col"))).toBe(true);
    expect(layout.parcels.filter((parcel) => parcel.locationId)).toHaveLength(world.locations.length);
  });

  test("organic_hamlet remains an explicit opt-in for sparse settlements", () => {
    const world = createStarterWorld();
    world.layoutArchetype = "organic_hamlet";
    const layout = buildTownLayout(world);
    expect(townLayoutArchetype(world)).toBe("organic_hamlet");
    expect(layout.roads.some((route) => route.id === "harbor_avenue")).toBe(true);
    expect(layout.roads.some((route) => route.id.startsWith("grid_"))).toBe(false);
    expect(layout.graph.connected).toBe(true);
  });
});

describe("geography, bridges and estates", () => {
  test("bridge landmarks snap to real road × river crossings and legacy JSON stays untouched", () => {
    const world = createStarterWorld();
    world.locations.push({
      id: "old_bridge",
      name: "Old Harbor Bridge",
      category: "transit",
      importance: "secondary",
      kind: "bridge",
      scale: "medium",
      districtId: "riverside",
      x: 0.12,
      y: 0.12,
    });
    const before = JSON.stringify(world);
    const layout = buildTownLayout(world);
    expect(JSON.stringify(world)).toBe(before);
    expect(layout.bridges.length).toBeGreaterThan(0);
    const anchor = layout.anchors.find((candidate) => candidate.locationId === "old_bridge")!;
    expect(anchor.snappedBridge).toBe(true);
    expect(anchor.bridgeId).toBeTruthy();
    const bridge = bridgeForLocation(layout, "old_bridge")!;
    expect(Math.hypot(anchor.point.x - bridge.point.x, anchor.point.y - bridge.point.y)).toBeLessThan(1e-9);
    const river = layout.rivers[0]!;
    expect(distancePointToPolyline(anchor.point, river.points)).toBeLessThan(0.002);
    expect(layout.bridges.some((candidate) => candidate.id === bridge.id)).toBe(true);
  });

  test("the Hololive bridge snaps away from its authored inland coordinate", () => {
    const world = createHololiveQuarterWorld();
    const authored = world.locations.find((location) => location.id === "peck_crossing")!;
    const authoredPoint = { x: authored.x, y: authored.y };
    const layout = buildTownLayout(world);
    const anchor = layout.anchors.find((candidate) => candidate.locationId === "peck_crossing")!;
    expect(anchor.snappedBridge).toBe(true);
    const bridge = bridgeForLocation(layout, "peck_crossing")!;
    expect(Math.hypot(anchor.point.x - authoredPoint.x, anchor.point.y - authoredPoint.y)).toBeGreaterThan(0.01);
    expect(locationKindOf(authored)).toBe("bridge");
    expect(distancePointToPolyline(anchor.point, layout.rivers[0]!.points)).toBeLessThan(0.002);
    expect(bridge.roadId).toBe("east_cross");
  });

  test("estate compounds are secluded, large, gated by a private drive and on elite hills", () => {
    const world = createHololiveQuarterWorld();
    const layout = buildTownLayout(world);
    const estates = layout.parcels.filter((parcel) => parcel.estate);
    expect(estates.length).toBeGreaterThanOrEqual(2);
    expect(townLayoutAudit(layout).estateViolations).toEqual([]);
    for (const parcel of estates) {
      const location = world.locations.find((candidate) => candidate.id === parcel.locationId)!;
      const district = layout.districts.find((candidate) => candidate.id === location.districtId)!;
      expect(location.kind).toBe("estate_compound");
      expect(location.privacy).toBe("private_gated");
      expect(district.wealth).toBe("elite");
      expect(district.elevation).toBe(2);
      expect(district.zone).not.toBe("market");
      expect(district.zone).not.toBe("entertainment");
      expect(parcel.secluded).toBe(true);
      expect(parcel.area).toBeGreaterThanOrEqual(STANDARD_LOT_AREA * 3);
      expect(parcel.parts.some((part) => part.role === "estate-wall")).toBe(true);
      expect(parcel.parts.some((part) => part.role === "gatehouse")).toBe(true);
      expect(parcel.parts.some((part) => part.role === "motor-court")).toBe(true);
      const access = layout.locationAccess[location.id]!;
      expect(access.privateDrive).toBe(true);
      expect(layout.graph.nodes.find((node) => node.id === access.nodeId)?.kind).toBe("gate");
      expect(
        layout.graph.edges.some(
          (edge) =>
            edge.roadClass === "private_drive" &&
            (edge.from === access.nodeId || edge.to === access.nodeId),
        ),
      ).toBe(true);
      expect(locationRoleLabel(location)).toBe("Private gated manor");
    }
  });

  test("all generated building footprints are non-overlapping", () => {
    for (const world of [createStarterWorld(), createHololiveQuarterWorld()]) {
      const layout = buildTownLayout(world);
      expect(townLayoutAudit(layout).overlappingParcelIds).toEqual([]);
      for (const location of world.locations) {
        if (locationKindOf(location) !== "bridge") {
          expect(layout.parcels.some((parcel) => parcel.locationId === location.id)).toBe(true);
        }
      }
      for (const parcel of layout.parcels) {
        expect(parcel.area).toBeGreaterThan(0);
      }
    }
  });

  test("parcel roles cover the required Warm Cutaway programs", () => {
    const layout = buildTownLayout(createHololiveQuarterWorld());
    const byLocation = new Map(
      layout.parcels.filter((parcel) => parcel.locationId).map((parcel) => [parcel.locationId!, parcel]),
    );
    expect(byLocation.get("hololive_hq")!.parts.some((part) => part.role === "plaza")).toBe(true);
    expect(byLocation.get("hololive_live_dome")!.parts.some((part) => part.role === "rib")).toBe(true);
    expect(byLocation.get("mocap_campus")!.parts.some((part) => part.role === "loading-bay")).toBe(true);
    expect(byLocation.get("hololive_station")!.parts.some((part) => part.role === "platform")).toBe(true);
    expect(byLocation.get("merch_arcade")!.parts.some((part) => part.role === "arcade")).toBe(true);
  });
});

describe("Fit padding and label bounds", () => {
  test("right-edge long labels keep all four label bounds inside the fitted canvas", () => {
    const world = createStarterWorld();
    world.locations.push({
      id: "edge_estate",
      name: "Pierce Peck Estate at East Riverside",
      category: "residential",
      importance: "primary",
      kind: "estate_compound",
      scale: "estate",
      isLandmark: true,
      x: 0.99,
      y: 0.5,
    });
    const width = 1000;
    const height = 640;
    const fit = macroFitScale(width, height, world);
    const padding = macroFitPadding(world, width);
    // The fit margin is capped to a small share of the pane so the map fills
    // the drawer; labels flip inward instead of needing a full label width.
    expect(padding.left).toBeGreaterThan(0);
    expect(padding.left).toBeLessThanOrEqual(48);
    expect(padding.right).toBeGreaterThan(0);
    expect(padding.right).toBeLessThanOrEqual(48);
    expect(fit).toBeGreaterThan(0);
    expect(MACRO_CACHE_W * fit).toBeGreaterThan(width * 0.8);
    expect(MACRO_CACHE_W * fit).toBeLessThanOrEqual(width - padding.left - padding.right + 1e-6);
    expect(MACRO_CACHE_H * fit).toBeLessThanOrEqual(height - padding.top - padding.bottom + 1e-6);
    const marker = macroScreenPoint({ x: 0.99, y: 0.5 }, { x: 0.5, y: 0.5, zoom: 1 }, width, height, world);
    const textWidth = estimateMacroLabelWidth("Pierce Peck Estate at East Riverside", true);
    const placement = macroLabelPlacement(marker, 5, textWidth, width, height);
    expect(placement.left).toBeGreaterThanOrEqual(0);
    expect(placement.right).toBeLessThanOrEqual(width);
    expect(placement.top).toBeGreaterThanOrEqual(0);
    expect(placement.bottom).toBeLessThanOrEqual(height);
  });

  test("legacy Riverside Station is inside the fitted canvas with the measured padding", () => {
    const world = createStarterWorld();
    const width = 1000;
    const height = 640;
    const layout = buildTownLayout(world);
    const anchor = layout.anchors.find((candidate) => candidate.locationId === "station_east")!;
    const marker = macroScreenPoint(anchor.point, { x: 0.5, y: 0.5, zoom: 1 }, width, height, world);
    const placement = macroLabelPlacement(
      marker,
      5.2,
      estimateMacroLabelWidth("Riverside Station", true),
      width,
      height,
    );
    expect(placement.right).toBeLessThanOrEqual(width - 6);
    expect(placement.left).toBeGreaterThanOrEqual(0);
    expect(placement.top).toBeGreaterThanOrEqual(0);
    expect(placement.bottom).toBeLessThanOrEqual(height);
  });
});

describe("Tier 3 rich town schema and repair", () => {
  test("world prompt carries the connected schema, semantic roles, estate rules and period guidance", () => {
    const messages = buildWorldMessages("A modern seaside entertainment town with a live arena, rail and hilltop estate.");
    const text = messages.map((message) => (typeof message.content === "string" ? message.content : "")).join("\n");
    for (const expected of [
      "roadNodes",
      "nodeIds",
      "private_drive",
      "estate_compound",
      "private_gated",
      "16-22",
      "bridge",
      "elevation",
      "wealth",
      "adjacency",
      "kind",
      "scale",
      "isLandmark",
      "layoutArchetype",
      "planned_grid",
      "organic_hamlet",
    ]) {
      expect(text).toContain(expected);
    }
    expect(text).toContain("pre-industrial");
    expect(text).toContain("no-rail");
    const shape = promptShape<{ world: unknown; variants: unknown[] }>(messages);
    const worldResult = validateWorld(shape.world);
    expect(worldResult.ok).toBe(true);
    expect(worldResult.value!.roadNodes?.length).toBeGreaterThan(0);
    expect(worldResult.value!.locations[0]!.kind).toBeTruthy();
    expect(worldResult.value!.districts[0]!.wealth).toBeTruthy();
    expect(worldResult.value!.layoutArchetype).toBe("planned_grid");
    expect(validateGeneratedWorld(shape.world, shape.variants).ok).toBe(true);
    const locationMessages = buildLocationMessages("A modern cafe.", createStarterWorld());
    const locationShape = promptShape<{ location: Record<string, unknown> }>(locationMessages);
    expect(locationShape.location.kind).toBe("cafe");
    expect(locationShape.location.scale).toBe("medium");
    expect(locationShape.location.roadId).toBeTruthy();
  });

  test("a kind-only location normalises to legacy category and importance", () => {
    const result = validateLocation({
      id: "new_estate",
      name: "New Estate",
      kind: "estate_compound",
      districtId: "hill",
      x: 0.5,
      y: 0.5,
    });
    expect(result.ok).toBe(true);
    expect(result.value?.category).toBe("residential");
    expect(result.value?.importance).toBe("secondary");
  });

  test("generated repair injects link roads and leaves a connected graph", () => {
    const world = structuredClone(createStarterWorld());
    world.origin = "generated";
    world.roads = [world.roads[0]!];
    world.roadNodes = undefined;
    const before = JSON.stringify(world);
    const result = generatedWorldValidator({ world, variants: [createLoftVariant()] });
    expect(result.ok).toBe(true);
    const repaired = result.value!.world;
    expect(JSON.stringify(world)).toBe(before);
    expect(repaired.roads.length).toBeGreaterThan(1);
    expect(repaired.roadNodes?.length ?? 0).toBeGreaterThan(0);
    const layout = buildTownLayout(repaired);
    expect(layout.graph.connected).toBe(true);
    expect(townLayoutAudit(layout).floatingArterialIds).toEqual([]);
    expect(validateWorld(repaired).ok).toBe(true);
  });

  test("generated repair snaps a bogus inland bridge onto a real crossing", () => {
    const world = createHololiveQuarterWorld();
    world.origin = "generated";
    const bridgeLocation = world.locations.find((location) => location.id === "peck_crossing")!;
    bridgeLocation.x = 0.08;
    bridgeLocation.y = 0.16;
    const before = structuredClone(world);
    const result = generatedWorldValidator({ world, variants: [createLoftVariant()] });
    expect(result.ok).toBe(true);
    const snapped = result.value!.world.locations.find((location) => location.id === "peck_crossing")!;
    expect(Math.hypot(snapped.x - bridgeLocation.x, snapped.y - bridgeLocation.y)).toBeGreaterThan(0.01);
    const layout = buildTownLayout(result.value!.world);
    expect(distancePointToPolyline(snapped, layout.rivers[0]!.points)).toBeLessThan(0.002);
    expect(JSON.stringify(world)).toBe(JSON.stringify(before));
  });

  test("render repair helper does not mutate legacy JSON", () => {
    const world = createStarterWorld();
    const before = JSON.stringify(world);
    const result = repairTownWorld(world);
    expect(JSON.stringify(world)).toBe(before);
    // Legacy mode is strictly render-only; link roads are injected only into
    // generated worlds through repairGeneratedWorld.
    expect(result.changed).toBeDefined();
    expect(repairGeneratedWorld(world).locations.map((location) => location.id)).toEqual(
      world.locations.map((location) => location.id),
    );
  });
});

describe("World prompt and road layout hardening", () => {
  test("world prompt grounds names in the scene and teaches a clean road layout", () => {
    const messages = buildWorldMessages("A modern neon quarter with a live arena, rail and hilltop estate.");
    const text = messages
      .map((message) => (typeof message.content === "string" ? message.content : ""))
      .join("\n");
    expect(text).not.toContain("Sora");
    expect(text).not.toContain("Meridian Agency");
    expect(text).toContain("schema-only");
    expect(text).toContain("never duplicate or overlap another road");
    expect(text).toContain("roadId must name the street it actually fronts");
    expect(text).toContain("Parks, plazas and building lots must stay on one side of a river");
    expect(text).toContain("transit line must run directly alongside its station stop");

    const shape = promptShape<{ world: WorldDef }>(messages);
    const example = shape.world;
    const river = example.rivers[0]!;
    const park = example.parks[0]!;
    const riverBounds = polygonBounds(river.points);
    const parkBounds = polygonBounds(park.polygon);
    const riverHalf = RIVER_WIDTH[river.width] / 2;
    const parkAbove = parkBounds.maxY <= riverBounds.minY - riverHalf + 1e-6;
    const parkBelow = parkBounds.minY >= riverBounds.maxY + riverHalf - 1e-6;
    expect(parkAbove || parkBelow).toBe(true);

    const drive = example.roads.find((road) => road.class === "private_drive")!;
    const nodes = new Map((example.roadNodes ?? []).map((node) => [node.id, node]));
    const points = drive.nodeIds!.map((id) => nodes.get(id)!);
    for (let index = 0; index < points.length - 1; index += 1) {
      const a = points[index]!;
      const b = points[index + 1]!;
      expect(Math.abs(a.x - b.x) < 1e-6 || Math.abs(a.y - b.y) < 1e-6).toBe(true);
    }
  });

  test("repair drops a pedestrian lane that duplicates a grid street", () => {
    const world = createHololiveQuarterWorld();
    world.origin = "generated";
    world.roads.push({
      id: "duplicate_walk",
      name: "Duplicate Walk",
      class: "pedestrian",
      nodeIds: ["plaza_west", "plaza_east"],
    });
    const result = repairTownWorld(world);
    expect(result.world.roads.some((road) => road.id === "duplicate_walk")).toBe(false);
    expect(result.world.roads.some((road) => road.id === "merch_walk")).toBe(true);
  });

  test("repair re-seats a location on the street it actually fronts", () => {
    const world = createHololiveQuarterWorld();
    world.origin = "generated";
    const cafe = world.locations.find((location) => location.id === "sakura_cafe")!;
    cafe.roadId = "west_cross";
    const result = repairTownWorld(world);
    const repaired = result.world.locations.find((location) => location.id === "sakura_cafe")!;
    expect(repaired.roadId).not.toBe("west_cross");
    const layout = buildTownLayout(result.world);
    const anchor = layout.anchors.find((candidate) => candidate.locationId === "sakura_cafe")!;
    expect(anchor.roadId).toBe(repaired.roadId);
    expect(Math.hypot(anchor.point.x - cafe.x, anchor.point.y - cafe.y)).toBeLessThan(0.2);
  });

  test("repair keeps parks off rivers and snaps transit lines to their stops", () => {
    const world = createHololiveQuarterWorld();
    world.origin = "generated";
    world.parks = [
      {
        id: "straddle_park",
        name: "Straddle Park",
        polygon: [
          { x: 0.25, y: 0.74 },
          { x: 0.45, y: 0.74 },
          { x: 0.45, y: 0.88 },
          { x: 0.25, y: 0.88 },
        ],
      },
    ];
    world.transitLines = [
      {
        id: "bayline",
        name: "Bay Line",
        points: [{ x: 0, y: 0.1 }, { x: 1, y: 0.1 }],
        stopIds: ["hololive_station"],
      },
    ];
    const result = repairTownWorld(world);
    const park = result.world.parks[0]!;
    const river = result.world.rivers[0]!;
    const parkBounds = polygonBounds(park.polygon);
    const riverBounds = polygonBounds(river.points);
    const riverHalf = RIVER_WIDTH[river.width] / 2;
    const parkAbove = parkBounds.maxY <= riverBounds.minY - riverHalf + 1e-6;
    const parkBelow = parkBounds.minY >= riverBounds.maxY + riverHalf - 1e-6;
    expect(parkAbove || parkBelow).toBe(true);
    const station = result.world.locations.find((location) => location.id === "hololive_station")!;
    const line = result.world.transitLines[0]!;
    expect(line.points.every((point) => Math.abs(point.y - station.y) < 1e-6)).toBe(true);
  });
});
