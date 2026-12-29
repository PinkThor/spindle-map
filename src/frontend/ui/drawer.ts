export type DrawerButtonName =
  | "backToMap"
  | "addInterior"
  | "goHere"
  | "deleteVariant"
  | "addRoom"
  | "addAnchor"
  | "linkDoor"
  | "move"
  | "renameDelete"
  | "promote"
  | "undoSwap"
  | "syncNow"
  | "demo"
  | "zoomIn"
  | "zoomOut"
  | "resetView"
  | "settings"
  | "generateWorld"
  | "deleteWorld"
  | "generateLocation"
  | "generateVariant"
  | "rework"
  | "duplicateVariant"
  | "copyVariant"
  | "layout"
  | "removeLink"
  | "display"
  | "more";

export interface BreadcrumbPart {
  label: string;
  onClick?: () => void;
}

export interface DrawerShell {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  overlay: HTMLElement;
  popoverLayer: HTMLElement;
  sheetLayer: HTMLElement;
  toastLayer: HTMLElement;
  statusText: HTMLElement;
  status: HTMLElement;
  breadcrumb: HTMLElement;
  hud: HTMLElement;
  hudTitle: HTMLElement;
  hudMeta: HTMLElement;
  hudWarnings: HTMLElement;
  floorBar: HTMLElement;
  variantSelect: HTMLSelectElement;
  buttons: Record<DrawerButtonName, HTMLButtonElement>;
  footer: HTMLElement;
  settingsButton: HTMLButtonElement;
  settingsPanel: HTMLElement;
  settingsBody: HTMLElement;
  attachBar: HTMLElement;
  attachTitle: HTMLElement;
  attachNote: HTMLElement;
  attachActions: HTMLElement;
  unmappedLayer: HTMLElement;
  flagBar: HTMLElement;
  /** Host-pane action bar; the host hides the footer outside edit mode. */
  quickbar: HTMLElement;
  /** Host pane's single footer toolbar: Map group, More menu trigger/menu. */
  mapGroup: HTMLElement;
  moreButton: HTMLButtonElement;
  moreMenu: HTMLElement;
  /** Blocking progress card shown while a Tier 3 generation is in flight. */
  generating: {
    element: HTMLElement;
    title: HTMLElement;
    sub: HTMLElement;
    cancel: HTMLButtonElement;
  };
  setStatus(text: string, level?: "info" | "ok" | "warn" | "error"): void;
  setBreadcrumb(parts: BreadcrumbPart[]): void;
  setHud(title: string, meta: string, warnings?: string[]): void;
  showToast(
    text: string,
    level?: "info" | "ok" | "warn" | "error",
    action?: { label: string; onClick: () => void },
  ): void;
  setVariantOptions(options: { id: string; name: string }[], value: string | null): void;
  setDemo(active: boolean, label?: string): void;
  setSelected(text: string): void;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label: string, action: DrawerButtonName, title?: string): HTMLButtonElement {
  const node = element("button", "sm-button", label);
  node.type = "button";
  node.dataset.action = action;
  if (title) node.title = title;
  return node;
}

export function buildDrawerShell(root: HTMLElement, styleText: string): DrawerShell {
  const style = document.createElement("style");
  style.textContent = styleText;
  root.appendChild(style);

  const app = element("div", "sm-root");
  const topbar = element("div", "sm-topbar");
  const brand = element("div", "sm-brand");
  brand.append(element("span", "sm-brand-mark"), element("span", "", "Spatial Map"));
  const breadcrumb = element("nav", "sm-breadcrumb");
  breadcrumb.setAttribute("aria-label", "Map breadcrumb");
  const spacer = element("div", "sm-spacer");
  const status = element("div", "sm-status");
  status.dataset.level = "info";
  status.append(element("span", "sm-status-dot"));
  const statusText = element("span", "", "Loading map…");
  status.appendChild(statusText);
  const demoButton = button("Demo", "demo", "Switch between the chat's map state and the offline starter scene.");
  const syncButton = button("Sync now", "syncNow", "Route the latest message now; Re-sync replaces the current decision entry.");
  const settingsButton = button("Settings", "settings", "Connection pickers, routing, and thresholds.");
  settingsButton.setAttribute("aria-expanded", "false");
  const displayButton = button("Float", "display", "Move the map between the drawer tab and the floating widget.");
  topbar.append(brand, breadcrumb, spacer, status, demoButton, syncButton, displayButton, settingsButton);

  const stage = element("div", "sm-stage");
  const canvas = element("canvas", "sm-canvas");
  canvas.setAttribute("aria-label", "Spatial map canvas");
  const overlay = element("div", "sm-overlay");
  const hud = element("div", "sm-hud");
  const hudTitle = element("div", "sm-hud-title");
  const hudMeta = element("div", "sm-hud-meta");
  const hudWarnings = element("div", "sm-hud-meta sm-hud-warn");
  hud.append(hudTitle, hudMeta, hudWarnings);
  const floorBar = element("div", "sm-floorbar");
  const flagBar = element("div", "sm-flagbar");
  const topRow = element("div", "sm-toprow");
  const hudStack = element("div", "sm-hud-stack");
  hudStack.append(hud, flagBar);
  topRow.append(hudStack, floorBar);
  const cornerBar = element("div", "sm-corner-bar");
  const zoomOut = button("−", "zoomOut", "Zoom out");
  const zoomIn = button("+", "zoomIn", "Zoom in");
  zoomOut.setAttribute("aria-label", "Zoom out");
  zoomIn.setAttribute("aria-label", "Zoom in");
  const resetView = button("Fit", "resetView", "Fit the current view");
  cornerBar.append(zoomOut, zoomIn, resetView);
  const unmappedLayer = element("div", "sm-unmapped-layer");
  const attachBar = element("div", "sm-attach-bar");
  attachBar.hidden = true;
  const attachTitle = element("div", "sm-attach-title", "No world attached to this chat");
  const attachNote = element(
    "div",
    "sm-attach-note",
    "Choose a world, use the starter town, or generate one. Nothing routes until a world is attached.",
  );
  const attachActions = element("div", "sm-attach-actions");
  attachBar.append(attachTitle, attachNote, attachActions);
  const quickbar = element("div", "sm-quickbar");
  quickbar.hidden = true;
  quickbar.dataset.role = "quickbar";
  const backToMap = button("Back to map", "backToMap", "Return to the town map.");
  const addInterior = button("Add interior", "addInterior", "Give this place its first interior.");
  const goHere = button(
    "Go here",
    "goHere",
    "Prefill the chat composer with a natural arrival at this place (does not send).",
  );
  quickbar.append(backToMap, addInterior, goHere);
  const generating = element("div", "sm-generating");
  generating.hidden = true;
  generating.dataset.role = "generating";
  generating.setAttribute("role", "status");
  generating.setAttribute("aria-live", "polite");
  const generatingSpinner = element("span", "sm-generating-spinner");
  generatingSpinner.setAttribute("aria-hidden", "true");
  const generatingBody = element("div", "sm-generating-body");
  const generatingTitle = element("div", "sm-generating-title");
  generatingTitle.dataset.role = "generating-title";
  const generatingSub = element("div", "sm-generating-sub");
  generatingSub.dataset.role = "generating-sub";
  const generatingCancel = element("button", "sm-button sm-tiny", "Cancel") as HTMLButtonElement;
  generatingCancel.type = "button";
  generatingCancel.dataset.action = "cancelGeneration";
  generatingBody.append(generatingTitle, generatingSub);
  generating.append(generatingSpinner, generatingBody, generatingCancel);
  overlay.append(topRow, unmappedLayer, attachBar, quickbar, generating, cornerBar);
  const popoverLayer = element("div", "sm-popover-layer");
  const sheetLayer = element("div", "sm-sheet-layer");
  const toastLayer = element("div");
  stage.append(canvas, overlay, popoverLayer, sheetLayer, toastLayer);

  const footer = element("div", "sm-footer");
  const mapGroup = element("div", "sm-footer-group");
  mapGroup.dataset.label = "Map";
  mapGroup.dataset.group = "map";
  mapGroup.hidden = true;
  const moreButton = button("More", "more", "More map actions");
  moreButton.id = "sm-more-button";
  moreButton.setAttribute("aria-haspopup", "menu");
  moreButton.setAttribute("aria-expanded", "false");
  moreButton.setAttribute("aria-controls", "sm-more-menu");
  mapGroup.append(backToMap, goHere, moreButton);
  const buildGroup = element("div", "sm-footer-group");
  buildGroup.dataset.label = "Build";
  buildGroup.dataset.group = "build";
  buildGroup.dataset.context = "interior";
  const addRoom = button("+ Room", "addRoom", "Add a room to this building (place/building).");
  const addAnchor = button("+ Anchor", "addAnchor", "Add furniture or a prop to the selected room (furniture/prop).");
  const linkDoor = button("Link Door", "linkDoor", "Add a door between two rooms.");
  const move = button("Move / Re-parent", "move", "Drag a character onto a room, furniture, or another character — or click it to move.");
  const renameDelete = button("Rename / Delete", "renameDelete", "Rename or delete the selected room, anchor, or entity.");
  const promote = button("Promote / Demote", "promote", "Promote or demote the selected entity.");
  const undoSwap = button("Undo swap", "undoSwap", "Undo the last active variant swap.");
  buildGroup.append(addRoom, addAnchor, linkDoor, move, renameDelete, promote, undoSwap);
  footer.append(mapGroup, buildGroup, element("span", "sm-divider"));

  footer.append(element("span", "sm-divider"));

  const variantGroup = element("div", "sm-footer-group");
  variantGroup.dataset.label = "World";
  variantGroup.dataset.group = "variant";
  variantGroup.dataset.context = "any";
  const variantSelect = element("select", "sm-select sm-variant-select");
  variantSelect.setAttribute("aria-label", "Active variant");
  variantSelect.title = "Layout used by this place in this chat.";
  variantGroup.append(variantSelect);
  const selected = element("span", "sm-small sm-selected-readout", "Selected: none");
  selected.title = "What is selected on the map right now.";
  variantGroup.append(selected);
  const generateWorld = button(
    "Generate world",
    "generateWorld",
    "Generate a new town with its streets, districts and landmarks.",
  );
  const deleteWorld = button(
    "Delete world",
    "deleteWorld",
    "Delete the current world, its interiors and caches.",
  );
  deleteWorld.classList.add("sm-danger");
  const generateLocation = button(
    "Generate location",
    "generateLocation",
    "Generate one new macro location and its interior.",
  );
  const generateVariant = button(
    "Generate variant",
    "generateVariant",
    "Generate an alternative interior for the active slot.",
  );
  const rework = button(
    "Rework",
    "rework",
    "Preview a rework report: improve connections, sizes, furniture, layout and logic while keeping rooms.",
  );
  const duplicateVariant = button(
    "Duplicate",
    "duplicateVariant",
    "Duplicate the active variant, optionally switching this chat to the copy.",
  );
  const copyVariant = button(
    "Copy…",
    "copyVariant",
    "Copy the active variant into another world.",
  );
  variantGroup.append(generateWorld, deleteWorld, generateLocation, generateVariant, rework);
  const deleteVariant = button(
    "Delete layout",
    "deleteVariant",
    "Archive and remove the active layout for this place.",
  );
  deleteVariant.classList.add("sm-danger");
  footer.append(variantGroup);

  const settingsPanel = element("section", "sm-settings-panel");
  settingsPanel.hidden = true;
  settingsPanel.setAttribute("aria-label", "Spatial Map settings");
  const settingsHead = element("div", "sm-settings-head");
  settingsHead.append(element("strong", "", "Settings"));
  const settingsBody = element("div", "sm-settings-body");
  settingsPanel.append(settingsHead, settingsBody);

  app.append(topbar, settingsPanel, stage, footer);
  root.appendChild(app);

  const layout = button("Move Rooms", "layout", "Drag rooms to adjust the floorplan (layout/floorplan) in Edit mode.");
  const removeLink = button("Remove Link", "removeLink", "Remove the selected door or stair link.");
  const editGroup = element("div", "sm-footer-group");
  editGroup.dataset.label = "Layout";
  editGroup.dataset.group = "edit";
  editGroup.dataset.context = "interior";
  editGroup.append(layout, removeLink, duplicateVariant, copyVariant, deleteVariant);
  footer.insertBefore(editGroup, variantGroup);

  const moreMenu = element("div", "sm-more-menu");
  moreMenu.id = "sm-more-menu";
  moreMenu.hidden = true;
  moreMenu.setAttribute("role", "menu");
  moreMenu.setAttribute("aria-label", "More map actions");
  footer.insertBefore(moreMenu, buildGroup);

  const buttons: Record<DrawerButtonName, HTMLButtonElement> = {
    backToMap,
    addInterior,
    goHere,
    deleteVariant,
    addRoom,
    addAnchor,
    linkDoor,
    move,
    renameDelete,
    promote,
    undoSwap,
    syncNow: syncButton,
    demo: demoButton,
    zoomIn,
    zoomOut,
    resetView,
    settings: settingsButton,
    generateWorld,
    deleteWorld,
    generateLocation,
    generateVariant,
    rework,
    duplicateVariant,
    copyVariant,
    layout,
    removeLink,
    display: displayButton,
    more: moreButton,
  };

  return {
    root: app,
    canvas,
    stage,
    overlay,
    popoverLayer,
    sheetLayer,
    toastLayer,
    statusText,
    status,
    breadcrumb,
    hud,
    hudTitle,
    hudMeta,
    hudWarnings,
    floorBar,
    variantSelect,
    buttons,
    footer,
    settingsButton,
    settingsPanel,
    settingsBody,
    attachBar,
    attachTitle,
    attachNote,
    attachActions,
    unmappedLayer,
    flagBar,
    quickbar,
    mapGroup,
    moreButton,
    moreMenu,
    generating: {
      element: generating,
      title: generatingTitle,
      sub: generatingSub,
      cancel: generatingCancel,
    },
    setStatus(text, level = "info") {
      statusText.textContent = text;
      status.dataset.level = level;
      status.title = text;
    },
    setBreadcrumb(parts) {
      breadcrumb.replaceChildren();
      parts.forEach((part, index) => {
        if (index > 0) breadcrumb.append(element("span", "sm-small", "/"));
        if (part.onClick) {
          const crumb = element("button", "", part.label);
          crumb.type = "button";
          crumb.addEventListener("click", part.onClick);
          breadcrumb.appendChild(crumb);
        } else {
          breadcrumb.append(element("span", "sm-crumb-current", part.label));
        }
      });
    },
    setHud(title, meta, warnings = []) {
      hudTitle.textContent = title;
      hudMeta.textContent = meta;
      hudWarnings.textContent = warnings.join(" · ");
      // Macro HUDs carry their counts in the meta line. Compact CSS hides that
      // line, so the shell marks the HUD empty and CSS removes the bare box.
      hud.dataset.empty = title ? "false" : "true";
    },
    showToast(text, level = "info", action) {
      const existing = toastLayer.querySelector(".sm-toast");
      if (existing) existing.remove();
      const toast = element("div", "sm-toast");
      toast.dataset.level = level;
      toast.setAttribute("role", "status");
      toast.append(element("span", "", text));
      if (action) {
        const actionButton = element("button", "sm-button sm-tiny", action.label);
        actionButton.type = "button";
        actionButton.style.marginLeft = "8px";
        actionButton.addEventListener("click", () => {
          toast.remove();
          action.onClick();
        });
        toast.appendChild(actionButton);
      }
      toastLayer.appendChild(toast);
      // Action toasts (e.g. Undo after Delete) stay long enough to be usable.
      window.setTimeout(() => toast.remove(), action ? 15000 : 6500);
    },
    setVariantOptions(options, value) {
      variantSelect.replaceChildren();
      for (const option of options) {
        const node = element("option", "", option.name);
        node.value = option.id;
        variantSelect.appendChild(node);
      }
      if (value && !options.some((option) => option.id === value)) {
        const node = element("option", "", value);
        node.value = value;
        variantSelect.appendChild(node);
      }
      variantSelect.value = value ?? options[0]?.id ?? "";
    },
    setDemo(active, label) {
      demoButton.dataset.active = active ? "true" : "false";
      demoButton.textContent = label ?? (active ? "Demo scene" : "Chat view");
      demoButton.title = active
        ? "The offline starter scene is active. Switch back to the chat's map."
        : "Showing the active chat's map. Switch to the offline starter scene.";
    },
    setSelected(text) {
      selected.textContent = text ? `Selected: ${text}` : "Selected: none";
      selected.dataset.empty = text ? "false" : "true";
    },
  };
}
