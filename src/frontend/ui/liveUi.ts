import {
  filterQuickJumpItems,
  type FloorStack,
  type FollowMode,
  type GhostToken,
  type InspectAnchor,
  type InspectCard,
  type InspectExit,
  type MapMode,
  type QuickJumpItem,
  type SplitPartyInfo,
  type InTransitInfo,
} from "../canvas/liveMap.ts";

export interface TipContent {
  title: string;
  subtitle?: string;
  lines: string[];
}

export interface ArchiveEntry {
  variantId: string;
  /** Archive file name used by restore_variant (from Session 1 metadata). */
  archiveFile: string;
  name: string;
  slotId?: string;
  note?: string;
}

export interface ArchivePanelState {
  open: boolean;
  loading: boolean;
  supported: boolean;
  entries: ArchiveEntry[];
  message?: string;
}

export interface BuildHistoryView {
  undoLabel: string;
  redoLabel: string;
  canUndo: boolean;
  canRedo: boolean;
}

export interface FollowView {
  mode: FollowMode;
  canPov: boolean;
  pillLabel: string | null;
  split: SplitPartyInfo | null;
  transit: (InTransitInfo & { fromName?: string; toName?: string }) | null;
}

export interface LiveUiCallbacks {
  onMode(mode: MapMode): void;
  onFollowMode(mode: FollowMode): void;
  onRelock(): void;
  onSplitFlip(): void;
  onFloor(z: number): void;
  onGhostClick(entityId: string): void;
  onInspectExit(exit: InspectExit): void;
  onInspectAnchor(anchor: InspectAnchor): void;
  onInspectClose(): void;
  onQuickJump(item: QuickJumpItem): void;
  onUndo(): void;
  onRedo(): void;
  onArchiveOpen(): void;
  onArchiveClose(): void;
  onRestore(entry: ArchiveEntry): void;
}

const FOLLOW_LABELS: Record<FollowMode, string> = {
  featured_npc: "Featured NPC",
  pov: "POV",
  free: "Free",
};

function node<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function pressButton(
  label: string,
  action: string,
  title?: string,
): HTMLButtonElement {
  const button = node("button", "sm-live-btn", label);
  button.type = "button";
  button.dataset.action = action;
  if (title) button.title = title;
  return button;
}

export class LiveMapUi {
  readonly modePill: HTMLElement;
  readonly followBar: HTMLElement;
  readonly floorStack: HTMLElement;
  readonly ghostRail: HTMLElement;
  readonly inspectCard: HTMLElement;
  readonly tip: HTMLElement;
  readonly buildBar: HTMLElement;
  readonly archivePanel: HTMLElement;
  readonly paletteLayer: HTMLElement;
  readonly archiveButton: HTMLButtonElement;
  readonly legendButton: HTMLButtonElement;
  readonly legendPanel: HTMLElement;

  private readonly modeButtons: Record<MapMode, HTMLButtonElement>;
  private readonly followButtons: Record<FollowMode, HTMLButtonElement>;
  private readonly relockButton: HTMLButtonElement;
  private readonly splitPill: HTMLElement;
  private readonly splitYou: HTMLButtonElement;
  private readonly splitNpc: HTMLButtonElement;
  private readonly transitBadge: HTMLElement;
  private readonly floorStackTitle: HTMLElement;
  private readonly floorStackList: HTMLElement;
  private readonly ghostTitle: HTMLElement;
  private readonly ghostList: HTMLElement;
  private readonly inspectTitle: HTMLElement;
  private readonly inspectMeta: HTMLElement;
  private readonly inspectOccupants: HTMLElement;
  private readonly inspectExits: HTMLElement;
  private readonly inspectAnchors: HTMLElement;
  private readonly inspectWhy: HTMLElement;
  private readonly tipTitle: HTMLElement;
  private readonly tipSubtitle: HTMLElement;
  private readonly tipLines: HTMLElement;
  private readonly undoButton: HTMLButtonElement;
  private readonly redoButton: HTMLButtonElement;
  private readonly archiveTitle: HTMLElement;
  private readonly archiveBody: HTMLElement;
  private readonly paletteInput: HTMLInputElement;
  private readonly paletteList: HTMLElement;
  private readonly paletteEmpty: HTMLElement;
  private readonly paletteFooter: HTMLElement;

  private paletteItems: QuickJumpItem[] = [];
  private paletteResults: QuickJumpItem[] = [];
  private paletteIndex = 0;
  private paletteOpen = false;
  private paletteReturnFocus: HTMLElement | null = null;
  private archiveOpen = false;
  private readonly stage: HTMLElement;

  constructor(
    stage: HTMLElement,
    overlay: HTMLElement,
    footer: HTMLElement,
    private readonly callbacks: LiveUiCallbacks,
  ) {
    this.stage = stage;

    // Mode pill: Play | Build, top centre of the stage.
    this.modePill = node("div", "sm-mode-pill");
    this.modePill.setAttribute("role", "group");
    this.modePill.setAttribute("aria-label", "Map mode");
    this.modePill.dataset.role = "mode-pill";
    this.modeButtons = {
      play: pressButton("Play", "modePlay", "Explore the map: exits, anchors and live presence."),
      build: pressButton("Build", "modeBuild", "Edit rooms, pins, layouts and undo/redo."),
    };
    for (const [mode, button] of Object.entries(this.modeButtons) as Array<
      [MapMode, HTMLButtonElement]
    >) {
      button.dataset.mode = mode;
      button.addEventListener("click", () => this.callbacks.onMode(mode));
      this.modePill.appendChild(button);
    }
    overlay.appendChild(this.modePill);

    // Follow bar: camera mode + relock pill + split-party quick flip + transit.
    this.followBar = node("div", "sm-follow-bar");
    this.followBar.dataset.role = "follow-bar";
    const followRow = node("div", "sm-follow-row");
    const followLabel = node("span", "sm-follow-label", "Follow");
    followRow.appendChild(followLabel);
    this.followButtons = {
      featured_npc: pressButton(FOLLOW_LABELS.featured_npc, "followFeatured"),
      pov: pressButton(FOLLOW_LABELS.pov, "followPov"),
      free: pressButton(FOLLOW_LABELS.free, "followFree"),
    };
    for (const [mode, button] of Object.entries(this.followButtons) as Array<
      [FollowMode, HTMLButtonElement]
    >) {
      button.dataset.followMode = mode;
      button.setAttribute("aria-pressed", "false");
      button.addEventListener("click", () => this.callbacks.onFollowMode(mode));
      followRow.appendChild(button);
    }
    this.relockButton = pressButton("Follow", "relock");
    this.relockButton.classList.add("sm-follow-pill");
    this.relockButton.hidden = true;
    this.relockButton.addEventListener("click", () => this.callbacks.onRelock());
    followRow.appendChild(this.relockButton);
    this.followBar.appendChild(followRow);

    this.splitPill = node("div", "sm-split-pill");
    this.splitPill.dataset.role = "split-party";
    this.splitPill.hidden = true;
    this.splitYou = pressButton("You", "splitYou");
    this.splitNpc = pressButton("NPC", "splitNpc");
    this.splitYou.addEventListener("click", () => this.callbacks.onSplitFlip());
    this.splitNpc.addEventListener("click", () => this.callbacks.onSplitFlip());
    this.splitPill.append(this.splitYou, node("span", "sm-split-arrow", "↔"), this.splitNpc);
    this.followBar.appendChild(this.splitPill);

    this.transitBadge = node("div", "sm-transit-badge");
    this.transitBadge.hidden = true;
    this.transitBadge.dataset.role = "in-transit";
    this.followBar.appendChild(this.transitBadge);
    overlay.appendChild(this.followBar);

    // Vertical floor stack with one lit dot per character.
    this.floorStack = node("div", "sm-floor-stack");
    this.floorStack.dataset.role = "floor-stack";
    this.floorStack.hidden = true;
    this.floorStackTitle = node("div", "sm-floor-stack-title", "Floors");
    this.floorStackList = node("div", "sm-floor-stack-list");
    this.floorStack.append(this.floorStackTitle, this.floorStackList);
    overlay.appendChild(this.floorStack);

    // "Last seen" ghosts for characters outside the current view.
    this.ghostRail = node("div", "sm-ghost-rail");
    this.ghostRail.dataset.role = "ghost-rail";
    this.ghostRail.hidden = true;
    this.ghostTitle = node("div", "sm-ghost-title", "Last seen");
    this.ghostList = node("div", "sm-ghost-list");
    this.ghostRail.append(this.ghostTitle, this.ghostList);
    overlay.appendChild(this.ghostRail);

    // Inspect Room card.
    this.inspectCard = node("section", "sm-inspect-card");
    this.inspectCard.dataset.role = "inspect-room";
    this.inspectCard.hidden = true;
    this.inspectCard.setAttribute("aria-label", "Room details");
    const inspectHead = node("div", "sm-inspect-head");
    const inspectHeading = node("div", "sm-inspect-heading");
    this.inspectTitle = node("strong", "sm-inspect-title", "");
    this.inspectMeta = node("span", "sm-inspect-meta", "");
    inspectHeading.append(this.inspectTitle, this.inspectMeta);
    const inspectClose = pressButton("Close", "inspectClose", "Close room details");
    inspectClose.classList.add("sm-inspect-close");
    inspectClose.addEventListener("click", () => this.callbacks.onInspectClose());
    inspectHead.append(inspectHeading, inspectClose);
    this.inspectOccupants = node("div", "sm-inspect-occupants");
    const exitsLabel = node("div", "sm-inspect-label", "Exits");
    this.inspectExits = node("div", "sm-inspect-exits");
    const anchorsLabel = node("div", "sm-inspect-label", "Anchor actions");
    this.inspectAnchors = node("div", "sm-inspect-anchors");
    this.inspectWhy = node("div", "sm-inspect-why");
    this.inspectWhy.hidden = true;
    this.inspectCard.append(
      inspectHead,
      this.inspectOccupants,
      exitsLabel,
      this.inspectExits,
      anchorsLabel,
      this.inspectAnchors,
      this.inspectWhy,
    );
    overlay.appendChild(this.inspectCard);

    // Hover tooltip + Why line.
    this.tip = node("div", "sm-map-tip");
    this.tip.dataset.role = "map-tip";
    this.tip.hidden = true;
    this.tip.setAttribute("role", "tooltip");
    this.tipTitle = node("div", "sm-map-tip-title");
    this.tipSubtitle = node("div", "sm-map-tip-sub");
    this.tipLines = node("div", "sm-map-tip-lines");
    this.tip.append(this.tipTitle, this.tipSubtitle, this.tipLines);
    overlay.appendChild(this.tip);

    // Build-mode history bar lives at the top of the footer.
    this.buildBar = node("div", "sm-buildbar");
    this.buildBar.dataset.role = "build-bar";
    this.buildBar.setAttribute("aria-label", "History and legend");
    this.undoButton = pressButton("Undo", "undo");
    this.redoButton = pressButton("Redo", "redo");
    this.undoButton.title = "Undo the last map edit (Ctrl+Z)";
    this.redoButton.title = "Redo the last map edit (Ctrl+Shift+Z)";
    this.undoButton.addEventListener("click", () => this.callbacks.onUndo());
    this.redoButton.addEventListener("click", () => this.callbacks.onRedo());
    const snap = node("span", "sm-build-chip", "Grid snap · 1u");
    snap.title = "Room drags snap to whole grid units while dragging in Build mode.";
    this.legendButton = pressButton("Legend", "legend", "Show or hide pin states.");
    this.legendButton.setAttribute("aria-expanded", "false");
    this.legendButton.setAttribute("aria-controls", "sm-legend-panel");
    this.legendButton.addEventListener("click", () => this.toggleLegend());
    this.legendButton.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !this.legendPanel.hidden) {
        event.preventDefault();
        this.closeLegend();
      }
    });
    this.legendPanel = node("div", "sm-legend-panel");
    this.legendPanel.id = "sm-legend-panel";
    this.legendPanel.hidden = true;
    this.legendPanel.setAttribute("aria-label", "Pin states");
    const legend = node("span", "sm-pin-legend");
    legend.title = "Pin states use shape and icon, not colour alone.";
    legend.append(
      legendItem("explored", "✓", "Explored"),
      legendItem("ready", "▣", "Ready"),
      legendItem("shell", "○", "Shell"),
      legendItem("generating", "◌", "Generating"),
    );
    this.legendPanel.append(legend);
    this.archiveButton = pressButton("Restore layouts…", "archive");
    this.archiveButton.title = "Browse and restore soft-archived layouts.";
    this.archiveButton.hidden = true;
    this.archiveButton.addEventListener("click", () => this.callbacks.onArchiveOpen());
    this.buildBar.append(
      node("span", "sm-footer-label", "History"),
      this.undoButton,
      this.redoButton,
      snap,
      this.legendButton,
      this.archiveButton,
      this.legendPanel,
    );
    footer.insertBefore(this.buildBar, footer.firstChild);

    // Archive / restore drawer.
    this.archivePanel = node("section", "sm-archive-panel");
    this.archivePanel.dataset.role = "archive-panel";
    this.archivePanel.hidden = true;
    this.archivePanel.setAttribute("aria-label", "Archived layouts");
    const archiveHead = node("div", "sm-archive-head");
    this.archiveTitle = node("strong", "", "Archived layouts");
    const archiveClose = pressButton("Close", "archiveClose", "Close archived layouts");
    archiveClose.classList.add("sm-inspect-close");
    archiveClose.addEventListener("click", () => this.callbacks.onArchiveClose());
    archiveHead.append(this.archiveTitle, archiveClose);
    this.archiveBody = node("div", "sm-archive-body");
    this.archivePanel.append(archiveHead, this.archiveBody);
    overlay.appendChild(this.archivePanel);

    // Quick-jump palette (Ctrl/Cmd+K).
    this.paletteLayer = node("div", "sm-palette-layer");
    this.paletteLayer.dataset.role = "quick-jump";
    this.paletteLayer.hidden = true;
    const palette = node("div", "sm-palette");
    palette.setAttribute("role", "dialog");
    palette.setAttribute("aria-modal", "true");
    palette.setAttribute("aria-label", "Quick jump");
    const paletteHead = node("div", "sm-palette-head");
    this.paletteInput = node("input", "sm-palette-input");
    this.paletteInput.type = "search";
    this.paletteInput.placeholder = "Jump to a character, place, or room…";
    this.paletteInput.setAttribute("aria-label", "Search characters, places and rooms");
    this.paletteInput.setAttribute(
      "aria-controls",
      "sm-palette-results",
    );
    this.paletteInput.autocomplete = "off";
    this.paletteInput.spellcheck = false;
    this.paletteInput.addEventListener("input", () => {
      this.paletteIndex = 0;
      this.renderPaletteResults();
    });
    this.paletteInput.addEventListener("keydown", (event) => this.onPaletteKey(event));
    paletteHead.appendChild(this.paletteInput);
    this.paletteList = node("div", "sm-palette-list");
    this.paletteList.id = "sm-palette-results";
    this.paletteList.setAttribute("role", "listbox");
    this.paletteEmpty = node("div", "sm-palette-empty", "No matches. Try a name or a room.");
    this.paletteFooter = node(
      "div",
      "sm-palette-footer",
      "↑↓ move · Enter jump · Esc close · Ctrl/⌘ K toggle",
    );
    palette.append(paletteHead, this.paletteList, this.paletteEmpty, this.paletteFooter);
    this.paletteLayer.appendChild(palette);
    this.paletteLayer.addEventListener("pointerdown", (event) => {
      if (event.target === this.paletteLayer) this.closePalette();
    });
    this.paletteLayer.addEventListener("keydown", (event) => this.onPaletteLayerKey(event));
    overlay.appendChild(this.paletteLayer);

    this.renderFollow({
      mode: "featured_npc",
      canPov: true,
      pillLabel: null,
      split: null,
      transit: null,
    });
    this.setMode("play");
    this.setHistory({ undoLabel: "Undo", redoLabel: "Redo", canUndo: false, canRedo: false });
    this.setArchivePanel({ open: false, loading: false, supported: false, entries: [] });
  }

  // ---- mode -------------------------------------------------------------

  setMode(mode: MapMode): void {
    this.modePill.dataset.mode = mode;
    if (mode !== "build") this.closeLegend();
    for (const [candidate, button] of Object.entries(this.modeButtons) as Array<
      [MapMode, HTMLButtonElement]
    >) {
      button.dataset.active = candidate === mode ? "true" : "false";
      button.setAttribute("aria-pressed", candidate === mode ? "true" : "false");
    }
  }

  // ---- follow -----------------------------------------------------------

  renderFollow(view: FollowView): void {
    this.followBar.dataset.followMode = view.mode;
    for (const [mode, button] of Object.entries(this.followButtons) as Array<
      [FollowMode, HTMLButtonElement]
    >) {
      const active = mode === view.mode;
      button.dataset.active = active ? "true" : "false";
      button.setAttribute("aria-pressed", active ? "true" : "false");
      button.disabled = mode === "pov" && !view.canPov;
      button.title =
        mode === "pov" && !view.canPov
          ? "No persona is tracked for this chat (or persona tracking is off)."
          : mode === "featured_npc"
            ? "Follow the main character card in this chat."
            : mode === "pov"
              ? "Follow your persona."
              : "Stop auto-following; pan and zoom freely.";
    }
    this.relockButton.hidden = !view.pillLabel;
    if (view.pillLabel) {
      this.relockButton.textContent = view.pillLabel;
      this.relockButton.title = "Camera is paused after manual input. Click to follow again.";
    }
    this.splitPill.hidden = !view.split;
    if (view.split) {
      const active = view.mode === "pov";
      this.splitYou.textContent = `You: ${view.split.povLocationName}`;
      this.splitNpc.textContent = `${view.split.featuredName}: ${view.split.featuredLocationName}`;
      this.splitYou.dataset.active = active ? "true" : "false";
      this.splitNpc.dataset.active = active ? "false" : "true";
      this.splitYou.setAttribute(
        "aria-label",
        `Follow your persona at ${view.split.povLocationName}`,
      );
      this.splitNpc.setAttribute(
        "aria-label",
        `Follow ${view.split.featuredName} at ${view.split.featuredLocationName}`,
      );
      this.splitPill.title = "You and the featured character are apart. Tap a side to switch.";
    }
    const transit = view.transit;
    this.transitBadge.hidden = !transit;
    if (transit) {
      const from = transit.fromName ?? transit.fromLocationId;
      const to = transit.toName ?? transit.toLocationId ?? "somewhere";
      const modeLabel = transit.mode && transit.mode !== "other" ? `${transit.mode} · ` : "";
      this.transitBadge.textContent = `In transit · ${modeLabel}${from} → ${to}${
        transit.label ? ` (${transit.label})` : ""
      }`;
      this.transitBadge.title = "A character is between places. The map keeps their last known location.";
    }
  }

  // ---- floor stack ------------------------------------------------------

  setFloorStack(stack: FloorStack | null): void {
    this.floorStack.hidden = !stack || stack.floors.length === 0;
    if (!stack) {
      this.floorStackList.replaceChildren();
      return;
    }
    this.floorStackTitle.textContent = "Floors";
    this.floorStackList.replaceChildren();
    // Top floor first so the stack reads like a building cutaway.
    for (const floor of [...stack.floors].reverse()) {
      const row = node("button", "sm-floor-row");
      row.type = "button";
      row.dataset.floor = String(floor.z);
      row.dataset.active = floor.active ? "true" : "false";
      row.title = `${floor.name}${floor.dots.length > 0 ? ` · ${floor.dots.map((dot) => dot.name).join(", ")}` : ""}`;
      row.setAttribute("aria-label", `Show ${floor.name}`);
      row.addEventListener("click", () => this.callbacks.onFloor(floor.z));
      const label = node("span", "sm-floor-label", floor.label);
      const dots = node("span", "sm-floor-dots");
      for (const dot of floor.dots) {
        const marker = node("span", "sm-floor-dot");
        marker.style.setProperty("--sm-dot", dot.color);
        marker.title = dot.name;
        marker.dataset.entityId = dot.entityId;
        dots.appendChild(marker);
      }
      row.append(label, dots);
      this.floorStackList.appendChild(row);
    }
  }

  // ---- ghosts -----------------------------------------------------------

  setGhosts(ghosts: GhostToken[]): void {
    this.ghostRail.hidden = ghosts.length === 0;
    this.ghostList.replaceChildren();
    if (ghosts.length === 0) return;
    for (const ghost of ghosts) {
      const chip = node("button", "sm-ghost-token");
      chip.type = "button";
      chip.dataset.entityId = ghost.entityId;
      chip.title = `${ghost.name} was last seen in ${ghost.locationName}${
        ghost.roomName ? ` · ${ghost.roomName}` : ""
      }`;
      chip.setAttribute(
        "aria-label",
        `${ghost.name}, last seen ${ghost.ageLabel} in ${ghost.locationName}`,
      );
      const avatar = node("span", "sm-ghost-avatar", ghost.name.slice(0, 2).toUpperCase());
      avatar.style.setProperty("--sm-dot", dotColor(ghost.entityId));
      const copy = node("span", "sm-ghost-copy");
      const name = node("span", "sm-ghost-name", ghost.name);
      const age = node("span", "sm-ghost-age", ghost.ageLabel);
      copy.append(name, age);
      chip.append(avatar, copy);
      chip.addEventListener("click", () => this.callbacks.onGhostClick(ghost.entityId));
      this.ghostList.appendChild(chip);
    }
  }

  // ---- inspect ----------------------------------------------------------

  setInspect(card: InspectCard | null, why?: string | null): void {
    this.inspectCard.hidden = !card;
    if (!card) return;
    this.inspectTitle.textContent = card.roomName;
    this.inspectMeta.textContent = `${card.floorLabel} · ${card.role}`;
    this.inspectOccupants.replaceChildren();
    if (card.occupants.length > 0) {
      this.inspectOccupants.append(
        node("span", "sm-inspect-label", "Here"),
        node("span", "sm-inspect-here", card.occupants.join(" · ")),
      );
    }
    this.inspectExits.replaceChildren();
    if (card.exits.length === 0) {
      this.inspectExits.appendChild(node("span", "sm-inspect-none", "No mapped exits yet"));
    }
    for (const exit of card.exits) {
      const pill = node("button", "sm-exit-pill", exit.label);
      pill.type = "button";
      pill.dataset.exitKind = exit.kind;
      pill.title =
        exit.kind === "outside"
          ? "Step outside to the town map."
          : exit.targetFloor !== undefined
            ? `Go to this room on ${exit.targetFloor}`
            : "Go to this room";
      pill.addEventListener("click", () => this.callbacks.onInspectExit(exit));
      this.inspectExits.appendChild(pill);
    }
    this.inspectAnchors.replaceChildren();
    if (card.anchors.length === 0) {
      this.inspectAnchors.appendChild(node("span", "sm-inspect-none", "Nothing to interact with here"));
    }
    for (const anchor of card.anchors) {
      const pill = node("button", "sm-anchor-pill", anchor.label);
      pill.type = "button";
      pill.dataset.anchorId = anchor.id;
      pill.title = `Draft: ${anchor.actionLine}`;
      pill.addEventListener("click", () => this.callbacks.onInspectAnchor(anchor));
      this.inspectAnchors.appendChild(pill);
    }
    this.inspectWhy.hidden = !why;
    this.inspectWhy.textContent = why ?? "";
  }

  // ---- tooltip ----------------------------------------------------------

  setTip(tip: TipContent | null, x = 0, y = 0): void {
    this.tip.hidden = !tip;
    if (!tip) return;
    this.tipTitle.textContent = tip.title;
    this.tipSubtitle.textContent = tip.subtitle ?? "";
    this.tipSubtitle.hidden = !tip.subtitle;
    this.tipLines.replaceChildren();
    for (const line of tip.lines) this.tipLines.appendChild(node("div", "", line));
    const width = this.stage.clientWidth;
    const height = this.stage.clientHeight;
    const tipWidth = 240;
    const left = Math.max(8, Math.min(x + 14, Math.max(8, width - tipWidth - 8)));
    const top = Math.max(52, Math.min(y + 16, Math.max(52, height - 120)));
    this.tip.style.left = `${left}px`;
    this.tip.style.top = `${top}px`;
  }

  // ---- build history / archive -----------------------------------------

  setHistory(view: BuildHistoryView): void {
    this.undoButton.textContent = view.undoLabel;
    this.redoButton.textContent = view.redoLabel;
    this.undoButton.disabled = !view.canUndo;
    this.redoButton.disabled = !view.canRedo;
  }

  private toggleLegend(): void {
    const open = this.legendPanel.hidden;
    this.legendPanel.hidden = !open;
    this.legendButton.setAttribute("aria-expanded", open ? "true" : "false");
  }

  private closeLegend(): void {
    if (this.legendPanel.hidden) return;
    this.legendPanel.hidden = true;
    this.legendButton.setAttribute("aria-expanded", "false");
  }

  setArchiveAvailable(available: boolean): void {
    this.archiveButton.hidden = !available;
  }

  setArchivePanel(state: ArchivePanelState): void {
    this.archiveOpen = state.open;
    this.archivePanel.hidden = !state.open;
    if (!state.open) return;
    this.archiveBody.replaceChildren();
    if (state.loading) {
      this.archiveBody.appendChild(node("div", "sm-archive-note", "Looking for archived layouts…"));
      return;
    }
    if (!state.supported) {
      this.archiveBody.appendChild(
        node("div", "sm-archive-note", "This map build does not offer archived layouts yet."),
      );
      return;
    }
    if (state.message) {
      this.archiveBody.appendChild(node("div", "sm-archive-note", state.message));
    }
    if (state.entries.length === 0) {
      this.archiveBody.appendChild(node("div", "sm-archive-note", "No archived layouts for this place."));
      return;
    }
    for (const entry of state.entries) {
      const row = node("div", "sm-archive-item");
      const copy = node("div", "sm-archive-copy");
      copy.appendChild(node("strong", "", entry.name));
      if (entry.note) copy.appendChild(node("span", "sm-archive-note", entry.note));
      const restore = pressButton("Restore", "restore");
      restore.dataset.variantId = entry.variantId;
      restore.dataset.archiveFile = entry.archiveFile;
      restore.addEventListener("click", () => this.callbacks.onRestore(entry));
      row.append(copy, restore);
      this.archiveBody.appendChild(row);
    }
  }

  // ---- quick jump -------------------------------------------------------

  setPaletteItems(items: QuickJumpItem[]): void {
    this.paletteItems = items;
    if (this.paletteOpen) this.renderPaletteResults();
  }

  isPaletteOpen(): boolean {
    return this.paletteOpen;
  }

  openPalette(): void {
    if (this.paletteOpen) {
      this.paletteInput.select();
      return;
    }
    this.paletteOpen = true;
    this.paletteReturnFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.paletteIndex = 0;
    this.paletteInput.value = "";
    this.renderPaletteResults();
    this.paletteLayer.hidden = false;
    this.paletteInput.focus({ preventScroll: true });
  }

  closePalette(): void {
    if (!this.paletteOpen) return;
    this.paletteOpen = false;
    this.paletteLayer.hidden = true;
    const previous = this.paletteReturnFocus;
    this.paletteReturnFocus = null;
    if (previous && previous.isConnected) previous.focus({ preventScroll: true });
  }

  togglePalette(): void {
    if (this.paletteOpen) this.closePalette();
    else this.openPalette();
  }

  private renderPaletteResults(): void {
    const query = this.paletteInput.value;
    this.paletteResults = filterQuickJumpItems(this.paletteItems, query);
    if (this.paletteIndex >= this.paletteResults.length) {
      this.paletteIndex = Math.max(0, this.paletteResults.length - 1);
    }
    this.paletteList.replaceChildren();
    this.paletteEmpty.hidden = this.paletteResults.length > 0;
    this.paletteResults.forEach((item, index) => {
      const row = node("button", "sm-palette-row");
      row.type = "button";
      row.id = `sm-palette-option-${index}`;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", index === this.paletteIndex ? "true" : "false");
      row.dataset.index = String(index);
      row.dataset.active = index === this.paletteIndex ? "true" : "false";
      row.dataset.kind = item.kind;
      row.tabIndex = -1;
      const kind = node("span", "sm-palette-kind", item.kind.replace("_", " "));
      const copy = node("span", "sm-palette-copy");
      copy.appendChild(node("span", "sm-palette-label", item.label));
      copy.appendChild(node("span", "sm-palette-detail", item.detail));
      row.append(kind, copy);
      row.addEventListener("pointermove", () => {
        if (this.paletteIndex === index) return;
        this.paletteIndex = index;
        this.syncPaletteActive();
      });
      row.addEventListener("click", () => this.choosePalette(index));
      this.paletteList.appendChild(row);
    });
    this.syncPaletteActive();
  }

  private syncPaletteActive(): void {
    const active = this.paletteResults[this.paletteIndex];
    if (active) this.paletteInput.setAttribute("aria-activedescendant", `sm-palette-option-${this.paletteIndex}`);
    else this.paletteInput.removeAttribute("aria-activedescendant");
    for (const row of Array.from(this.paletteList.children)) {
      const index = Number((row as HTMLElement).dataset.index);
      const isActive = index === this.paletteIndex;
      row.setAttribute("aria-selected", isActive ? "true" : "false");
      (row as HTMLElement).dataset.active = isActive ? "true" : "false";
      if (isActive) row.scrollIntoView({ block: "nearest" });
    }
  }

  private choosePalette(index: number): void {
    const item = this.paletteResults[index];
    if (!item) return;
    this.closePalette();
    this.callbacks.onQuickJump(item);
  }

  private onPaletteKey(event: KeyboardEvent): void {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const count = this.paletteResults.length;
      if (count === 0) return;
      const delta = event.key === "ArrowDown" ? 1 : -1;
      this.paletteIndex = (this.paletteIndex + delta + count) % count;
      this.syncPaletteActive();
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      if (this.paletteResults.length === 0) return;
      this.paletteIndex = event.key === "Home" ? 0 : this.paletteResults.length - 1;
      this.syncPaletteActive();
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      this.choosePalette(this.paletteIndex);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this.closePalette();
      return;
    }
    if (event.key === "Tab") {
      // Keep focus inside the dialog: the search field is the only stop.
      event.preventDefault();
      this.paletteInput.focus({ preventScroll: true });
    }
  }

  private onPaletteLayerKey(event: KeyboardEvent): void {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    this.closePalette();
  }

  // ---- layout/position helpers -----------------------------------------

  /** Re-measure floating chrome after a resize or compact-mode flip. */
  relayout(): void {
    const height = this.stage.clientHeight;
    this.followBar.dataset.compact = height < 420 ? "true" : "false";
    this.ghostRail.dataset.compact = height < 420 ? "true" : "false";
  }

  destroy(): void {
    for (const element of [
      this.modePill,
      this.followBar,
      this.floorStack,
      this.ghostRail,
      this.inspectCard,
      this.tip,
      this.archivePanel,
      this.paletteLayer,
    ]) {
      element.remove();
    }
    this.buildBar.remove();
  }
}

function dotColor(entityId: string): string {
  // Matches the canvas character palette so rail tokens line up with pins.
  const palette = ["#9eb0bf", "#a9bca7", "#c5b591", "#c08a78", "#a5a0c0"];
  let hash = 0;
  for (let index = 0; index < entityId.length; index += 1) {
    hash = (hash * 31 + entityId.charCodeAt(index)) >>> 0;
  }
  return palette[hash % palette.length] ?? palette[0]!;
}

function legendItem(state: string, glyph: string, label: string): HTMLElement {
  const item = node("span", "sm-legend-item");
  item.dataset.state = state;
  const swatch = node("span", "sm-legend-swatch", glyph);
  swatch.setAttribute("aria-hidden", "true");
  item.append(swatch, node("span", "sm-legend-copy", label));
  return item;
}
