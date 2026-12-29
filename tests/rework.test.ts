import { describe, expect, test } from "bun:test";
import { createLoftVariant } from "../src/core/fixtures.ts";
import {
  buildReworkConstraints,
  buildReworkReport,
  constrainReworkVariant,
  normalizeReworkScope,
  parseReworkPolicy,
  reworkFloorMovePolicy,
  reworkScopeLabel,
  validateReworkReportPayload,
} from "../src/core/rework.ts";
import { validateVariant } from "../src/core/validation.ts";
import {
  buildReworkApplyMessages,
  buildReworkReportMessages,
  generatedReworkReportValidator,
  generatedReworkVariantValidator,
} from "../src/backend/ai/generator.ts";

function freshLoft() {
  return structuredClone(createLoftVariant());
}

function roomIds(variant: ReturnType<typeof freshLoft>): string[] {
  return variant.rooms.map((room) => room.id).sort();
}

describe("rework policy", () => {
  test("the default policy keeps the room set and locks every floor", () => {
    const variant = freshLoft();
    const constraints = buildReworkConstraints(variant, { kind: "building" }, "");
    expect(constraints.scope.kind).toBe("building");
    expect(constraints.allowedFloorMoveRoomIds).toEqual([]);
    expect(constraints.allowAnyFloorMove).toBe(false);
    expect(constraints.allowAddRooms).toBe(false);
    expect(constraints.allowNewFloors).toBe(false);
  });

  test("named rooms are the only movable rooms when the prompt asks for a floor move", () => {
    const variant = freshLoft();
    const scope = { kind: "building" as const };
    expect(
      parseReworkPolicy(variant, scope, "Move the Bedroom to the main floor."),
    ).toMatchObject({
      allowAnyFloorMove: false,
      allowedFloorMoveRoomIds: ["l_bedroom"],
    });
    expect(
      parseReworkPolicy(variant, scope, "Move the sofa to the second floor."),
    ).toMatchObject({ allowAnyFloorMove: false, allowedFloorMoveRoomIds: [] });
    expect(
      parseReworkPolicy(variant, scope, "Move rooms between floors where useful."),
    ).toMatchObject({ allowAnyFloorMove: true });
  });

  test("a floor scope only allows moving rooms on that floor", () => {
    const variant = freshLoft();
    const scope = { kind: "floor" as const, floor: 0 };
    const constraints = buildReworkConstraints(
      variant,
      scope,
      "Move the Bedroom to the main floor.",
    );
    expect(constraints.allowedFloorMoveRoomIds).toEqual([]);
    expect(constraints.inScopeRoomIds).toContain("l_living");
    expect(constraints.inScopeRoomIds).not.toContain("l_bedroom");
    expect(reworkScopeLabel(variant, scope)).toContain("Main floor");
    expect(normalizeReworkScope(variant, { kind: "floor", floor: 99 }).kind).toBe(
      "building",
    );
    expect(
      parseReworkPolicy(variant, scope, "Add a small storage room on this floor."),
    ).toMatchObject({ allowAddRooms: true });
  });
});

describe("preliminary report", () => {
  test("rejects a floor move that the prompt did not request and reports the lock", () => {
    const variant = freshLoft();
    const validation = validateReworkReportPayload(
      {
        summary: "Improve circulation and furniture.",
        changes: [
          {
            category: "connections",
            title: "Link living room to the loft hall",
            detail: "Open a proper circulation link.",
            roomIds: ["l_living", "l_loft_hall"],
          },
        ],
        floorMoves: [{ roomId: "l_bedroom", toFloor: 0, reason: "Better access" }],
      },
      variant,
    );
    expect(validation.ok).toBe(true);
    const report = buildReworkReport(validation.value!, {
      id: "rework_test",
      chatId: "chat_test",
      slotId: variant.slotId,
      variant,
      scope: { kind: "building" },
      prompt: "",
      createdAt: 1,
    });
    expect(report.keptRooms).toHaveLength(variant.rooms.length);
    expect(report.keptRooms.map((room) => room.id)).toEqual(
      variant.rooms.map((room) => room.id),
    );
    expect(report.floorMoves).toEqual([]);
    expect(report.warnings.join(" ")).toContain("Floor lock");
    expect(report.warnings.join(" ")).toContain("Ignored a floor move for Bedroom");
  });

  test("a report keeps an explicitly requested named floor move", () => {
    const variant = freshLoft();
    const report = buildReworkReport(
      {
        summary: "Move the bedroom down beside the bath.",
        changes: [
          {
            category: "rooms",
            title: "Bedroom on the main floor",
            detail: "Move the bedroom beside its bath.",
            roomIds: ["l_bedroom"],
          },
        ],
        floorMoves: [{ roomId: "l_bedroom", toFloor: 0, reason: "Beside the bath" }],
      },
      {
        id: "rework_test",
        chatId: "chat_test",
        slotId: variant.slotId,
        variant,
        scope: { kind: "building" },
        prompt: "Move the Bedroom to the main floor.",
        createdAt: 1,
      },
    );
    expect(report.floorMoves).toHaveLength(1);
    expect(report.floorMoves[0]).toMatchObject({
      roomName: "Bedroom",
      fromFloor: 1,
      toFloor: 0,
    });
  });
});

describe("rework constraint enforcement", () => {
  test("restores removed, renamed and floor-moved rooms while keeping size/furniture edits", () => {
    const original = freshLoft();
    const candidate = structuredClone(original);
    const living = candidate.rooms.find((room) => room.id === "l_living")!;
    living.size = "small";
    const entry = candidate.rooms.find((room) => room.id === "l_entry")!;
    entry.name = "Foyer";
    const bedroom = candidate.rooms.find((room) => room.id === "l_bedroom")!;
    bedroom.floor = 0;
    candidate.rooms = candidate.rooms.filter((room) => room.id !== "l_bath");
    candidate.rooms.push({
      id: "new_pantry",
      name: "New pantry",
      role: "storage",
      size: "small",
      floor: 0,
      zone: "service",
      links: [{ to: "l_kitchen", relation: "east_of" }],
    });
    candidate.anchors = candidate.anchors.filter(
      (anchor) => anchor.roomId !== "l_kitchen",
    );
    candidate.anchors.push({
      id: "new_counter",
      roomId: "l_kitchen",
      label: "Prep counter",
      semanticTag: "counter",
      furnitureKind: "counter",
    });
    const constraints = buildReworkConstraints(
      original,
      { kind: "building" },
      "",
    );
    const next = constrainReworkVariant(original, candidate, constraints);
    expect(roomIds(next)).toEqual(roomIds(original));
    expect(next.rooms.find((room) => room.id === "l_living")!.size).toBe("small");
    expect(next.rooms.find((room) => room.id === "l_entry")!.name).toBe("Entry");
    expect(next.rooms.find((room) => room.id === "l_bedroom")!.floor).toBe(1);
    expect(next.rooms.some((room) => room.id === "new_pantry")).toBe(false);
    expect(next.anchors.some((anchor) => anchor.id === "new_counter")).toBe(true);
    // Restored rooms keep their original furniture as well.
    expect(next.anchors.some((anchor) => anchor.roomId === "l_bath")).toBe(true);
    expect(validateVariant(next).ok).toBe(true);
  });

  test("honours an explicitly requested named floor move in a building-wide rework", () => {
    const original = freshLoft();
    const candidate = structuredClone(original);
    candidate.rooms.find((room) => room.id === "l_bedroom")!.floor = 0;
    const constraints = buildReworkConstraints(
      original,
      { kind: "building" },
      "Move the Bedroom to the main floor.",
    );
    const next = constrainReworkVariant(original, candidate, constraints);
    expect(next.rooms.find((room) => room.id === "l_bedroom")!.floor).toBe(0);
    expect(roomIds(next)).toEqual(roomIds(original));
  });

  test("floor scope leaves other floors untouched", () => {
    const original = freshLoft();
    const candidate = structuredClone(original);
    candidate.rooms.find((room) => room.id === "l_living")!.size = "medium";
    const bedroom = candidate.rooms.find((room) => room.id === "l_bedroom")!;
    bedroom.size = "small";
    bedroom.name = "Changed room";
    candidate.anchors = candidate.anchors.filter(
      (anchor) => anchor.roomId !== "l_bedroom",
    );
    const constraints = buildReworkConstraints(
      original,
      { kind: "floor", floor: 0 },
      "",
    );
    const next = constrainReworkVariant(original, candidate, constraints);
    expect(next.rooms.find((room) => room.id === "l_living")!.size).toBe("medium");
    const keptBedroom = next.rooms.find((room) => room.id === "l_bedroom")!;
    expect(keptBedroom.size).toBe("large");
    expect(keptBedroom.name).toBe("Bedroom");
    expect(next.anchors.some((anchor) => anchor.roomId === "l_bedroom")).toBe(true);
  });

  test("additions are kept only when the prompt asks for a new room", () => {
    const original = freshLoft();
    const candidate = structuredClone(original);
    candidate.rooms.push({
      id: "new_pantry",
      name: "Pantry",
      role: "storage",
      size: "small",
      floor: 0,
      zone: "service",
      links: [{ to: "l_kitchen", relation: "east_of" }],
    });
    const withoutPermission = constrainReworkVariant(
      original,
      candidate,
      buildReworkConstraints(original, { kind: "building" }, ""),
    );
    expect(withoutPermission.rooms.some((room) => room.id === "new_pantry")).toBe(
      false,
    );
    const withPermission = constrainReworkVariant(
      original,
      candidate,
      buildReworkConstraints(
        original,
        { kind: "building" },
        "Add a small pantry beside the kitchen.",
      ),
    );
    expect(withPermission.rooms.some((room) => room.id === "new_pantry")).toBe(true);
  });
});

describe("rework prompts and validators", () => {
  test("report and apply prompts state the scope and floor lock", () => {
    const variant = freshLoft();
    const constraints = buildReworkConstraints(variant, { kind: "building" }, "");
    const reportMessages = buildReworkReportMessages(
      variant,
      { kind: "building" },
      "",
      constraints,
    );
    const reportBody = reportMessages.map((message) => String(message.content)).join("\n");
    expect(reportBody).toContain("FLOOR LOCK");
    expect(reportBody).toContain("PRELIMINARY REPORT");
    expect(reportBody).toContain("ROOM SET LOCK");
    const payload = validateReworkReportPayload(
      {
        summary: "Refresh furniture.",
        changes: [
          {
            category: "furniture",
            title: "New kitchen counter",
            detail: "Add a prep counter beside the stove.",
            roomIds: ["l_kitchen"],
          },
        ],
      },
      variant,
    );
    expect(payload.ok).toBe(true);
    const report = buildReworkReport(payload.value!, {
      id: "rework_test",
      chatId: "chat_test",
      slotId: variant.slotId,
      variant,
      scope: { kind: "building" },
      prompt: "",
      createdAt: 1,
    });
    const applyBody = buildReworkApplyMessages(variant, report, constraints)
      .map((message) => String(message.content))
      .join("\n");
    expect(applyBody).toContain("FLOOR LOCK");
    expect(applyBody).toContain("Original variant JSON");
  });

  test("validator applies the deterministic floor lock to a structurally valid candidate", () => {
    const original = freshLoft();
    const candidate = structuredClone(original);
    candidate.rooms.find((room) => room.id === "l_bedroom")!.floor = 0;
    candidate.stairs = [];
    const constraints = buildReworkConstraints(original, { kind: "building" }, "");
    const validate = generatedReworkVariantValidator(original, constraints);
    const result = validate({ variant: candidate });
    expect(result.ok).toBe(true);
    expect(result.value?.variant.rooms.find((room) => room.id === "l_bedroom")!.floor).toBe(
      1,
    );
    expect(roomIds(result.value!.variant)).toEqual(roomIds(original));
  });

  test("the report validator rejects unknown rooms and categories", () => {
    const variant = freshLoft();
    const validate = generatedReworkReportValidator(variant);
    const bad = validate({
      summary: "",
      changes: [
        {
          category: "decoration",
          title: "",
          detail: "",
          roomIds: ["missing_room"],
        },
      ],
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.join(" ")).toContain("unknown room");
    expect(bad.errors.join(" ")).toContain("category");
    expect(reworkFloorMovePolicy(variant, { kind: "building" }, "move Bedroom upstairs").roomIds).toEqual([
      "l_bedroom",
    ]);
  });
});
