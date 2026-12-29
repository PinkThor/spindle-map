import type {
  ChatRuntimeState,
  EntityDef,
  Relation,
  RelativeDirection,
  RoomDef,
  RoomRole,
  RoomSize,
  VariantDef,
} from "../../core/schema.ts";
import type {
  InteriorReworkCategory,
  InteriorReworkReport,
  InteriorReworkScope,
  LocationPlaceType,
  LocationScaleHint,
  LoreAssignedBook,
  LoreSourcesPreview,
  LoreSourceStatus,
  ReparentTargetRequest,
  SnapshotWorldSummary,
} from "../../shared/protocol.ts";

export interface AddRoomInput {
  name: string;
  role: RoomRole;
  size: RoomSize;
  floor: number;
  linkTo?: string;
  relation?: RelativeDirection;
}

export interface AddAnchorInput {
  roomId: string;
  label: string;
  semanticTag: string;
}

export interface LinkDoorInput {
  aRoomId: string;
  bRoomId: string;
  locked: boolean;
}

export interface MoveEntityInput {
  target: ReparentTargetRequest;
  relation?: Relation;
}

export interface DuplicateVariantInput {
  label: string;
  switchToCopy: boolean;
}

export interface CopyVariantInput {
  targetWorldId: string;
  targetSlotId?: string;
  label: string;
}

export interface GenerationBriefInput {
  brief: string;
  includeLore: boolean;
  excludedLoreIds: string[];
  includedBookIds: string[];
  placeType?: LocationPlaceType;
  scaleHint?: LocationScaleHint;
  sizeTier?: "quick" | "standard" | "landmark" | "auto";
}

export interface GenerationBriefDraft {
  brief: string;
  sources: string[];
  fromChat: boolean;
}

export interface GenerationBriefQuery {
  brief: string;
  excludedLoreIds: string[];
  includedBookIds: string[];
}

export interface GenerationBriefSelectOption {
  value: string;
  label: string;
}

export interface GenerationBriefSelect {
  label: string;
  options: GenerationBriefSelectOption[];
  defaultValue?: string;
  /** Alternative brief starting points per selected value. */
  examplesByValue?: Record<string, Array<{ label: string; text: string }>>;
  /** Placeholder text per selected value. */
  placeholderByValue?: Record<string, string>;
}

export interface GenerationBriefOptions {
  title: string;
  label: string;
  placeholder: string;
  submitLabel: string;
  /** Draft a starting brief from the chat itself (no model call). */
  loadDraft?: (query?: {
    placeType?: string;
    scaleHint?: string;
    sizeTier?: string;
  }) => Promise<GenerationBriefDraft>;
  /** Where the draft came from, e.g. "this chat". */
  draftSourceLabel?: string;
  /** Friendly guidance shown below the brief field. */
  hint?: string;
  /** One-click starting points; clicking replaces the brief text. */
  examples?: Array<{ label: string; text: string }>;
  /** Optional place-type selector (Generate location). */
  placeTypeSelect?: GenerationBriefSelect;
  /** Optional scale-hint selector (Generate location / interior). */
  scaleSelect?: GenerationBriefSelect;
  /** Optional size-tier selector (Generate interior / variant). */
  sizeSelect?: GenerationBriefSelect;
  /** Optional live resolved-program summary, updated as the brief/hints change. */
  resolvedSummary?: (query: {
    brief: string;
    placeType?: string;
    scaleHint?: string;
    sizeTier?: string;
  }) => Promise<string>;
  loadStatus: () => Promise<LoreSourceStatus>;
  loadPreview: (query: GenerationBriefQuery) => Promise<LoreSourcesPreview>;
  setBookSelection: (bookId: string, selected: boolean) => Promise<LoreSourceStatus>;
  onSubmit: (input: GenerationBriefInput) => void;
}

export interface ReworkBriefInput {
  scope: InteriorReworkScope;
  prompt: string;
}

export interface ReworkBriefOptions {
  /** Scope selector rows; null means whole building. */
  floors: Array<{ z: number | null; label: string }>;
  defaultFloor?: number | null;
  initialScope?: InteriorReworkScope;
  initialPrompt?: string;
  placeholder: string;
  hint: string;
  onSubmit: (input: ReworkBriefInput) => void;
}

export interface ReworkReportOptions {
  report: InteriorReworkReport;
  onApply: (report: InteriorReworkReport) => void;
  onEdit: (report: InteriorReworkReport) => void;
}

const ROOM_ROLES: RoomRole[] = [
  "entry",
  "sleep",
  "kitchen",
  "bath",
  "living",
  "dining",
  "hall",
  "study",
  "storage",
  "other",
];
const ROOM_SIZES: RoomSize[] = ["small", "medium", "large"];
const RELATIONS: Relation[] = [
  "in",
  "on",
  "under",
  "behind",
  "beside",
  "leaning_on",
  "seated_at",
  "attached_to",
  "held_by",
];
const DIRECTIONS: RelativeDirection[] = [
  "north_of",
  "north_east_of",
  "east_of",
  "south_east_of",
  "south_of",
  "south_west_of",
  "west_of",
  "north_west_of",
  "above",
  "below",
];

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function field(labelText: string, control: HTMLElement, wide = false): HTMLElement {
  const wrapper = el("div", wide ? "sm-field sm-wide" : "sm-field");
  const label = el("label", "", labelText);
  const id = `sm-field-${Math.random().toString(36).slice(2, 9)}`;
  control.id = id;
  label.htmlFor = id;
  wrapper.append(label, control);
  return wrapper;
}

function option(value: string, label: string): HTMLOptionElement {
  const node = el("option", "", label);
  node.value = value;
  return node;
}

function floorLabel(room: RoomDef): string {
  const floor = room.floor ?? 0;
  return `${room.name} (${floor < 0 ? `B${Math.abs(floor)}` : `F${floor + 1}`})`;
}

function shortLoreScope(scope: string): string {
  if (scope === "character") return "char";
  return scope;
}

function formatLoreChars(value: number): string {
  return value.toLocaleString("en-US");
}

export class SheetManager {
  private openNode: HTMLElement | null = null;
  private priorFocus: HTMLElement | null = null;
  private currentFooter: HTMLElement | null = null;
  private openCleanup: Array<() => void> = [];
  private loreRefresh: (() => void) | null = null;

  constructor(private readonly layer: HTMLElement) {
    document.addEventListener("pointerdown", this.handleOutside, true);
    document.addEventListener("keydown", this.handleKeydown, true);
  }

  destroy(): void {
    document.removeEventListener("pointerdown", this.handleOutside, true);
    document.removeEventListener("keydown", this.handleKeydown, true);
    this.close(false);
  }

  isOpen(): boolean {
    return this.openNode !== null;
  }

  close(restoreFocus = true): void {
    if (!this.openNode) return;
    this.openNode.remove();
    this.openNode = null;
    this.loreRefresh = null;
    for (const cleanup of this.openCleanup.splice(0)) {
      try {
        cleanup();
      } catch {
        // Best-effort listener cleanup.
      }
    }
    if (restoreFocus) this.priorFocus?.focus({ preventScroll: true });
    this.priorFocus = null;
  }

  /** Refresh the open lore picker, if the active sheet is a Generate sheet. */
  refreshLoreStatus(): void {
    this.loreRefresh?.();
  }

  private readonly handleOutside = (event: PointerEvent): void => {
    if (!this.openNode) return;
    if (this.openNode.contains(event.target as Node)) return;
    this.close();
  };

  private readonly handleKeydown = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && this.openNode) {
      event.preventDefault();
      event.stopPropagation();
      this.close();
    }
  };

  private open(
    title: string,
    build: (body: HTMLElement) => void,
    actions: (footer: HTMLElement) => void,
  ): void {
    this.close(false);
    this.priorFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const sheet = el("section", "sm-sheet");
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-label", title);
    const heading = el("h3", "sm-sheet-title", title);
    const close = el("button", "sm-button sm-tiny sm-quiet", "Close");
    close.type = "button";
    close.style.float = "right";
    close.addEventListener("click", () => this.close());
    sheet.append(close, heading);
    const form = el("form");
    const body = el("div", "sm-form-grid");
    form.appendChild(body);
    const footer = el("div", "sm-form-actions");
    this.currentFooter = footer;
    actions(footer);
    form.appendChild(footer);
    form.addEventListener("submit", (event) => event.preventDefault());
    sheet.appendChild(form);
    try {
      build(body);
    } finally {
      this.currentFooter = null;
    }
    this.layer.appendChild(sheet);
    this.openNode = sheet;
    const first = sheet.querySelector<HTMLElement>(
      ".sm-form-grid textarea, .sm-form-grid input, .sm-form-grid select, .sm-form-actions button",
    );
    first?.focus({ preventScroll: true });
  }

  private actionButton(label: string, className = "sm-button sm-accent"): HTMLButtonElement {
    const node = el("button", className, label);
    node.type = "submit";
    if (this.currentFooter) this.currentFooter.appendChild(node);
    return node;
  }

  openAddRoom(
    rooms: RoomDef[],
    onSubmit: (input: AddRoomInput) => void,
  ): void {
    this.open("Add room", (body) => {
      const name = el("input", "sm-input");
      name.placeholder = "Room name";
      const role = el("select", "sm-select");
      for (const value of ROOM_ROLES) role.appendChild(option(value, value));
      const size = el("select", "sm-select");
      for (const value of ROOM_SIZES) size.appendChild(option(value, value));
      const floor = el("input", "sm-input");
      floor.type = "number";
      floor.value = "0";
      floor.step = "1";
      const link = el("select", "sm-select");
      link.appendChild(option("", "None"));
      for (const room of rooms) link.appendChild(option(room.id, floorLabel(room)));
      const relation = el("select", "sm-select");
      for (const value of DIRECTIONS) relation.appendChild(option(value, value.replace(/_/g, " ")));
      relation.disabled = true;
      link.addEventListener("change", () => {
        relation.disabled = link.value === "";
      });
      body.append(
        field("Name", name, true),
        field("Role", role),
        field("Size", size),
        field("Floor", floor),
        field("Link to", link),
        field("This room is", relation),
      );
      const submit = this.actionButton("Add room");
      submit.addEventListener("click", () => {
        const roomName = name.value.trim();
        if (!roomName) {
          name.focus();
          return;
        }
        const floorValue = Number.parseInt(floor.value, 10);
        const input: AddRoomInput = {
          name: roomName,
          role: role.value as RoomRole,
          size: size.value as RoomSize,
          floor: Number.isFinite(floorValue) ? floorValue : 0,
        };
        if (link.value && relation.value) {
          input.linkTo = link.value;
          input.relation = relation.value as RelativeDirection;
        }
        this.close(false);
        onSubmit(input);
      });
      submit.closest("form")?.querySelector(".sm-form-actions")?.appendChild(submit);
    }, () => undefined);
    // The helper appends the actual submit button above; this no-op footer
    // keeps the action row stable when the field layout is tight.
  }

  openBrief(
    title: string,
    label: string,
    placeholder: string,
    submitLabel: string,
    onSubmit: (brief: string) => void,
  ): void {
    this.open(title, (body) => {
      const brief = el("textarea", "sm-input sm-textarea");
      brief.rows = 4;
      brief.placeholder = placeholder;
      brief.maxLength = 6000;
      body.append(field(label, brief, true));
      const submit = this.actionButton(submitLabel);
      submit.addEventListener("click", () => {
        const value = brief.value.trim();
        if (!value) {
          brief.focus();
          return;
        }
        this.close(false);
        onSubmit(value);
      });
      submit.closest("form")?.querySelector(".sm-form-actions")?.appendChild(submit);
    }, () => undefined);
  }

  openGenerationBrief(options: GenerationBriefOptions): void {
    let excludedIds = new Set<string>();
    let entryBookIds = new Map<string, string>();
    let previewSequence = 0;
    let statusSequence = 0;
    let previewAvailable = false;
    let assignedBooks: LoreAssignedBook[] = [];
    let showEmptyState = false;

    this.open(options.title, (body) => {
      const brief = el("textarea", "sm-input sm-textarea");
      brief.rows = 4;
      brief.placeholder = options.placeholder;
      brief.maxLength = 6000;
      let draftTouched = false;
      const buildSelect = (
        config: GenerationBriefSelect | undefined,
        role: string,
      ): HTMLSelectElement | null => {
        if (!config || config.options.length === 0) return null;
        const select = el("select", "sm-select");
        select.dataset.role = role;
        for (const entry of config.options) {
          select.appendChild(option(entry.value, entry.label));
        }
        select.value = config.defaultValue ?? config.options[0]!.value;
        return select;
      };
      const placeTypeConfig = options.placeTypeSelect;
      const scaleConfig = options.scaleSelect;
      const sizeConfig = options.sizeSelect;
      const placeTypeSelect = buildSelect(placeTypeConfig, "brief-place-type");
      const scaleSelect = buildSelect(scaleConfig, "brief-scale");
      const sizeSelect = buildSelect(sizeConfig, "brief-size");
      const selectorQuery = (): {
        placeType?: string;
        scaleHint?: string;
        sizeTier?: string;
      } => ({
        ...(placeTypeSelect ? { placeType: placeTypeSelect.value } : {}),
        ...(scaleSelect ? { scaleHint: scaleSelect.value } : {}),
        ...(sizeSelect ? { sizeTier: sizeSelect.value } : {}),
      });
      const draftBlock = el("div", "sm-draft");
      draftBlock.dataset.role = "brief-draft";
      draftBlock.hidden = true;
      const draftHead = el("div", "sm-draft-head");
      const draftTitle = el("span", "sm-draft-title", "");
      draftTitle.dataset.role = "brief-draft-title";
      const draftButton = el("button", "sm-button sm-tiny", "Redraft");
      draftButton.type = "button";
      draftButton.dataset.action = "brief-redraft";
      draftButton.title = "Read the chat again and replace the text below";
      draftHead.append(draftTitle, draftButton);
      const draftSources = el("div", "sm-draft-sources");
      draftSources.dataset.role = "brief-draft-sources";
      draftBlock.append(draftHead, draftSources);
      body.append(draftBlock);
      brief.addEventListener("input", () => {
        draftTouched = true;
      });
      const applyDraft = (draft: GenerationBriefDraft): void => {
        draftBlock.hidden = false;
        draftTitle.textContent = draft.fromChat
          ? `Drafted from ${options.draftSourceLabel ?? "this chat"}`
          : "Starter draft";
        draftSources.replaceChildren();
        for (const source of draft.sources.slice(0, 4)) {
          draftSources.appendChild(el("span", "sm-draft-chip", source));
        }
        if (!draftTouched) {
          brief.value = draft.brief;
        }
        draftButton.disabled = false;
        draftButton.textContent = "Redraft";
      };
      if (options.loadDraft) {
        const loadDraft = options.loadDraft;
        draftButton.disabled = true;
        void loadDraft(selectorQuery())
          .then((draft) => {
            if (draft.brief.trim()) applyDraft(draft);
            else draftBlock.hidden = true;
          })
          .catch(() => {
            draftBlock.hidden = true;
          })
          .finally(() => {
            draftButton.disabled = false;
          });
        draftButton.addEventListener("click", () => {
          draftButton.disabled = true;
          draftButton.textContent = "Reading…";
          void loadDraft(selectorQuery())
            .then((draft) => {
              draftTouched = false;
              if (draft.brief.trim()) applyDraft(draft);
            })
            .catch(() => undefined)
            .finally(() => {
              draftButton.disabled = false;
              draftButton.textContent = "Redraft";
            });
        });
      } else {
        draftBlock.remove();
      }
      const briefField = field(options.label, brief, true);
      if (options.hint) {
        const hint = el("div", "sm-lore-note sm-brief-hint", options.hint);
        hint.id = `sm-brief-hint-${Math.random().toString(36).slice(2, 9)}`;
        brief.setAttribute("aria-describedby", hint.id);
        briefField.appendChild(hint);
      }
      body.append(briefField);
      if (placeTypeSelect && placeTypeConfig) {
        body.appendChild(field(placeTypeConfig.label, placeTypeSelect));
      }
      if (scaleSelect && scaleConfig) {
        body.appendChild(field(scaleConfig.label, scaleSelect));
      }
      if (sizeSelect && sizeConfig) {
        body.appendChild(field(sizeConfig.label, sizeSelect));
      }
      const resolvedNote = el("div", "sm-lore-note sm-brief-hint");
      resolvedNote.dataset.role = "resolved-program";
      resolvedNote.setAttribute("aria-live", "polite");
      if (options.resolvedSummary) {
        resolvedNote.textContent = "Resolving interior program…";
        body.appendChild(resolvedNote);
      }
      const examplesHost = el("div", "sm-brief-examples-host");
      body.appendChild(examplesHost);
      const renderExamples = (): void => {
        examplesHost.replaceChildren();
        const selectedType = placeTypeSelect?.value ?? "auto";
        const examplesList =
          placeTypeConfig?.examplesByValue?.[selectedType] ?? options.examples ?? [];
        if (examplesList.length === 0) return;
        const examples = el("div", "sm-field sm-wide sm-brief-examples");
        examples.append(el("label", "", "Need a starting point?"));
        const row = el("div", "sm-brief-example-row");
        for (const example of examplesList) {
          const buttonNode = el("button", "sm-button sm-tiny", example.label);
          buttonNode.type = "button";
          buttonNode.title = example.text;
          buttonNode.addEventListener("click", () => {
            brief.value = example.text;
            brief.focus();
          });
          row.appendChild(buttonNode);
        }
        examples.appendChild(row);
        examplesHost.appendChild(examples);
      };
      const syncPlaceholder = (): void => {
        if (!placeTypeSelect || !placeTypeConfig) return;
        brief.placeholder =
          placeTypeConfig.placeholderByValue?.[placeTypeSelect.value] ??
          options.placeholder;
      };
      let resolvedSequence = 0;
      let resolvedTimer: number | undefined;
      const refreshResolvedSummary = (): void => {
        if (!options.resolvedSummary) return;
        const sequence = ++resolvedSequence;
        if (resolvedTimer !== undefined) window.clearTimeout(resolvedTimer);
        resolvedTimer = window.setTimeout(() => {
          void options
            .resolvedSummary?.({
              brief: brief.value.trim(),
              ...selectorQuery(),
            })
            .then((summary) => {
              if (sequence !== resolvedSequence || !resolvedNote.isConnected) return;
              resolvedNote.textContent = summary;
            })
            .catch(() => {
              if (sequence !== resolvedSequence || !resolvedNote.isConnected) return;
              resolvedNote.textContent = "Resolved: unavailable for these hints.";
            });
        }, 180);
      };
      placeTypeSelect?.addEventListener("change", () => {
        renderExamples();
        syncPlaceholder();
        refreshResolvedSummary();
      });
      scaleSelect?.addEventListener("change", refreshResolvedSummary);
      sizeSelect?.addEventListener("change", refreshResolvedSummary);
      brief.addEventListener("input", refreshResolvedSummary);
      renderExamples();
      syncPlaceholder();
      refreshResolvedSummary();
      this.openCleanup.push(() => {
        resolvedSequence += 1;
        if (resolvedTimer !== undefined) window.clearTimeout(resolvedTimer);
      });

      const loreField = el("div", "sm-field sm-wide sm-lore-field");
      const includeLabel = el("label", "sm-check");
      const include = el("input");
      include.type = "checkbox";
      include.checked = true;
      include.disabled = true;
      include.dataset.role = "lore-include";
      includeLabel.append(
        include,
        el("span", "", "Include active lorebooks / LumiBooks"),
      );

      const note = el("div", "sm-lore-note", "Checking active lorebooks…");
      note.dataset.role = "lore-note";
      note.setAttribute("aria-live", "polite");

      const booksWrap = el("div", "sm-lore-books");
      booksWrap.dataset.role = "lore-books";
      const booksHead = el("div", "sm-lore-books-head");
      booksHead.append(el("span", "sm-lore-books-label", "Assigned lorebooks"));
      const refreshButton = el("button", "sm-button sm-tiny sm-lore-refresh", "↻");
      refreshButton.type = "button";
      refreshButton.title = "Refresh assigned lorebooks";
      refreshButton.setAttribute("aria-label", "Refresh assigned lorebooks");
      refreshButton.dataset.action = "lore-books-refresh";
      booksHead.append(refreshButton);
      const booksList = el("div", "sm-lore-books-list");
      booksWrap.append(booksHead, booksList);

      const previewButton = el("button", "sm-button sm-tiny", "Preview sources");
      previewButton.type = "button";
      previewButton.disabled = true;
      previewButton.dataset.action = "lore-preview";

      const preview = el("div", "sm-lore-preview");
      preview.dataset.role = "lore-preview";
      preview.hidden = true;

      loreField.append(includeLabel, note, booksWrap, previewButton, preview);
      body.append(loreField);

      const selectedBookIds = (): string[] =>
        assignedBooks.filter((book) => book.selected).map((book) => book.id);

      const clearPreview = (): void => {
        previewSequence += 1;
        preview.replaceChildren();
        preview.hidden = true;
        previewButton.textContent = "Preview sources";
        previewButton.disabled = !previewAvailable;
      };

      const renderBooks = (): void => {
        booksList.replaceChildren();
        if (assignedBooks.length === 0) {
          if (showEmptyState) {
            booksList.append(
              el(
                "div",
                "sm-lore-empty",
                "No lorebooks assigned to this chat yet — enable one in the Lore tab and refresh.",
              ),
            );
          }
          return;
        }
        for (const book of assignedBooks) {
          const row = el("div", "sm-lore-book-row");
          row.dataset.role = "lore-book-row";
          row.dataset.bookId = book.id;
          const toggleLabel = el("label", "sm-check sm-lore-book-check");
          const check = el("input");
          check.type = "checkbox";
          check.checked = book.selected;
          check.disabled = book.locked;
          check.dataset.role = "lore-book-toggle";
          check.setAttribute("aria-label", `Include ${book.name}`);
          const name = el("span", "sm-lore-book-name", book.name);
          name.title = book.name;
          name.dataset.role = "lore-book-name";
          toggleLabel.append(check, name);
          const scope = el(
            "span",
            "sm-pill sm-lore-badge",
            shortLoreScope(book.scope),
          );
          scope.dataset.role = "lore-book-scope";
          scope.dataset.scope = book.scope;
          const count = el(
            "span",
            "sm-lore-book-count",
            `${book.entryCount} ${book.entryCount === 1 ? "entry" : "entries"}`,
          );
          count.dataset.role = "lore-book-count";
          row.append(toggleLabel, scope, count);
          if (book.locked) {
            const locked = el("span", "sm-lore-locked", "always on");
            locked.dataset.role = "lore-book-locked";
            row.append(locked);
          }
          check.addEventListener("change", () => {
            void toggleBook(book, check);
          });
          booksList.append(row);
        }
      };

      const applyStatus = (status: LoreSourceStatus, initial: boolean): void => {
        previewAvailable = status.permissionGranted && status.hasSources;
        assignedBooks = Array.isArray(status.assignedBooks) ? status.assignedBooks : [];
        showEmptyState =
          status.permissionGranted && !status.hasSources && !status.reason;
        if (previewAvailable) {
          include.disabled = false;
          if (initial || include.dataset.unavailable === "true") include.checked = true;
          include.dataset.unavailable = "false";
          previewButton.disabled = false;
          note.textContent =
            "Uses the selected World Books; embedded character lore is always on.";
        } else {
          include.checked = false;
          include.disabled = true;
          include.dataset.unavailable = "true";
          previewButton.disabled = true;
          note.textContent = status.permissionGranted
            ? status.reason ??
              "No lorebooks are assigned to this chat."
            : `${status.reason ?? "World Books permission is not granted."} Enable World Books in Extensions to use active lore.`;
        }
        renderBooks();
      };

      const renderPreview = (result: LoreSourcesPreview): void => {
        preview.replaceChildren();
        preview.hidden = false;
        const summary = el(
          "div",
          "sm-lore-summary",
          `Selected ${result.selectedEntries} of ${result.candidates.length} entries · ${formatLoreChars(
            result.selectedChars,
          )} / ${formatLoreChars(result.budgetChars)} chars`,
        );
        summary.dataset.role = "lore-budget";
        preview.append(summary);
        if (result.candidates.length === 0) {
          preview.append(
            el("div", "sm-lore-empty", "No matching setting facts were found."),
          );
        }
        for (const candidate of result.candidates) {
          const row = el("div", "sm-lore-row");
          row.dataset.role = "lore-entry";
          row.dataset.loreId = candidate.id;
          const toggleLabel = el("label", "sm-check");
          const check = el("input");
          check.type = "checkbox";
          check.checked = candidate.included;
          check.disabled = candidate.droppedForBudget;
          check.dataset.role = "lore-entry-toggle";
          const label = el("span", "", candidate.label);
          label.dataset.role = "lore-entry-label";
          label.title = candidate.label;
          toggleLabel.append(check, label);
          check.addEventListener("change", () => {
            if (check.checked) excludedIds.delete(candidate.id);
            else excludedIds.add(candidate.id);
            void runPreview();
          });
          const meta = el("div", "sm-lore-meta");
          const book = el("span", "sm-lore-book", candidate.bookName);
          book.dataset.role = "lore-book";
          book.title = candidate.bookName;
          const scope = el(
            "span",
            "sm-pill sm-lore-badge",
            shortLoreScope(candidate.scope),
          );
          scope.dataset.role = "lore-scope";
          scope.dataset.scope = candidate.scope;
          const relevance = el(
            "span",
            "sm-pill sm-lore-badge",
            candidate.relevanceTag,
          );
          relevance.dataset.role = "lore-relevance";
          const chars = el(
            "span",
            "",
            candidate.included
              ? `${formatLoreChars(candidate.chars)} chars${candidate.truncated ? " · truncated" : ""}`
              : `${formatLoreChars(candidate.originalChars)} chars · not used`,
          );
          chars.dataset.role = "lore-entry-chars";
          meta.append(book, scope, relevance, chars);
          row.append(toggleLabel, meta);
          preview.append(row);
        }
        const footerNotes: string[] = [];
        if (result.droppedForBudget > 0) {
          footerNotes.push(`${result.droppedForBudget} over budget`);
        }
        if (result.truncatedEntries > 0) {
          footerNotes.push(`${result.truncatedEntries} truncated`);
        }
        if (footerNotes.length > 0) {
          const footer = el("div", "sm-lore-footer", footerNotes.join(" · "));
          footer.dataset.role = "lore-preview-notes";
          preview.append(footer);
        }
      };

      const runPreview = async (): Promise<void> => {
        if (!previewAvailable) return;
        const sequence = ++previewSequence;
        previewButton.disabled = true;
        previewButton.textContent = "Loading…";
        try {
          const result = await options.loadPreview({
            brief: brief.value.trim(),
            excludedLoreIds: [...excludedIds],
            includedBookIds: selectedBookIds(),
          });
          if (sequence !== previewSequence || !brief.isConnected) return;
          if (!result.permissionGranted || !result.available) {
            previewAvailable = false;
            include.checked = false;
            include.disabled = true;
            preview.hidden = true;
            note.textContent =
              result.reason ??
              (result.permissionGranted
                ? "Lore sources are unavailable."
                : "World Books permission is not granted.");
            return;
          }
          excludedIds = new Set(
            result.candidates
              .filter((candidate) => candidate.excluded)
              .map((candidate) => candidate.id),
          );
          entryBookIds = new Map(
            result.candidates.map((candidate) => [candidate.id, candidate.bookId]),
          );
          renderPreview(result);
        } catch (error) {
          if (sequence !== previewSequence || !brief.isConnected) return;
          note.textContent =
            error instanceof Error ? error.message : "Lore sources are unavailable.";
        } finally {
          if (sequence === previewSequence && brief.isConnected) {
            previewButton.textContent = "Preview sources";
            previewButton.disabled = !previewAvailable;
          }
        }
      };

      const refreshStatus = async (initial: boolean): Promise<void> => {
        if (!brief.isConnected) return;
        const sequence = ++statusSequence;
        const wasPreviewVisible = !preview.hidden;
        refreshButton.disabled = true;
        try {
          const status = await options.loadStatus();
          if (sequence !== statusSequence || !brief.isConnected) return;
          applyStatus(status, initial);
          clearPreview();
          if (!initial && wasPreviewVisible && previewAvailable) {
            void runPreview();
          }
        } catch {
          if (sequence !== statusSequence || !brief.isConnected) return;
          previewAvailable = false;
          include.checked = false;
          include.disabled = true;
          include.dataset.unavailable = "true";
          previewButton.disabled = true;
          booksList.replaceChildren();
          note.textContent = "Lore sources are unavailable.";
        } finally {
          if (sequence === statusSequence && brief.isConnected) {
            refreshButton.disabled = false;
          }
        }
      };

      const toggleBook = async (
        book: LoreAssignedBook,
        check: HTMLInputElement,
      ): Promise<void> => {
        const selected = check.checked;
        const wasPreviewVisible = !preview.hidden;
        check.disabled = true;
        try {
          const status = await options.setBookSelection(book.id, selected);
          if (!brief.isConnected) return;
          statusSequence += 1;
          for (const [entryId, bookId] of entryBookIds) {
            if (bookId === book.id) excludedIds.delete(entryId);
          }
          entryBookIds = new Map(
            [...entryBookIds].filter(([, bookId]) => bookId !== book.id),
          );
          applyStatus(status, false);
          clearPreview();
          if (wasPreviewVisible) await runPreview();
        } catch (error) {
          if (!brief.isConnected) return;
          check.checked = !selected;
          check.disabled = false;
          note.textContent =
            error instanceof Error ? error.message : "The lorebook selection could not be saved.";
        }
      };

      previewButton.addEventListener("click", () => {
        void runPreview();
      });
      refreshButton.addEventListener("click", () => {
        void refreshStatus(false);
      });

      this.loreRefresh = () => {
        void refreshStatus(false);
      };
      const onFocus = (): void => {
        void refreshStatus(false);
      };
      const onVisibility = (): void => {
        if (!document.hidden) void refreshStatus(false);
      };
      window.addEventListener("focus", onFocus);
      document.addEventListener("visibilitychange", onVisibility);
      this.openCleanup.push(() => {
        window.removeEventListener("focus", onFocus);
        document.removeEventListener("visibilitychange", onVisibility);
      });

      const submit = this.actionButton(options.submitLabel);
      submit.addEventListener("click", () => {
        const value = brief.value.trim();
        // An empty brief is valid: the backend synthesizes a deterministic
        // draft from this chat/map instead of rejecting the submit.
        this.close(false);
        options.onSubmit({
          brief: value,
          includeLore: include.checked,
          excludedLoreIds: [...excludedIds],
          includedBookIds: selectedBookIds(),
          ...(placeTypeSelect
            ? { placeType: placeTypeSelect.value as LocationPlaceType }
            : {}),
          ...(scaleSelect
            ? { scaleHint: scaleSelect.value as LocationScaleHint }
            : {}),
          ...(sizeSelect
            ? {
                sizeTier: sizeSelect.value as
                  | "quick"
                  | "standard"
                  | "landmark"
                  | "auto",
              }
            : {}),
        });
      });
      submit.closest("form")?.querySelector(".sm-form-actions")?.appendChild(submit);

      window.setTimeout(() => {
        if (!brief.isConnected) return;
        void refreshStatus(true);
        brief.focus({ preventScroll: true });
      }, 0);
    }, () => undefined);
  }

  openReworkBrief(options: ReworkBriefOptions): void {
    this.open("Rework interior", (body) => {
      const intro = el(
        "div",
        "sm-rework-intro sm-wide",
        "Keeps every existing room and its floor. For connections, room sizes, furniture, layout and access logic, choose a floor or the whole building, then add any extra instruction below.",
      );
      const scope = el("select", "sm-select");
      scope.dataset.role = "rework-scope";
      for (const entry of options.floors) {
        scope.appendChild(
          option(entry.z === null ? "building" : `floor:${entry.z}`, entry.label),
        );
      }
      scope.value =
        options.initialScope?.kind === "floor" &&
        typeof options.initialScope.floor === "number"
          ? `floor:${options.initialScope.floor}`
          : typeof options.defaultFloor === "number"
          ? `floor:${options.defaultFloor}`
          : "building";
      if (!scope.value) scope.value = "building";
      const prompt = el("textarea", "sm-input sm-textarea");
      prompt.dataset.role = "rework-prompt";
      prompt.rows = 3;
      prompt.maxLength = 2000;
      prompt.placeholder = options.placeholder;
      prompt.value = options.initialPrompt ?? "";
      const hint = el("div", "sm-lore-note sm-brief-hint", options.hint);
      body.append(
        intro,
        field("Scope", scope, true),
        field("Add or change something (optional)", prompt, true),
        hint,
      );
      const submit = this.actionButton("Preview report");
      submit.dataset.role = "rework-preview";
      submit.addEventListener("click", () => {
        const value = scope.value;
        const reworkScope: InteriorReworkScope =
          value.startsWith("floor:")
            ? { kind: "floor", floor: Number(value.slice("floor:".length)) }
            : { kind: "building" };
        this.close(false);
        options.onSubmit({ scope: reworkScope, prompt: prompt.value.trim() });
      });
      submit.closest("form")?.querySelector(".sm-form-actions")?.appendChild(submit);
    }, () => undefined);
  }

  openReworkReport(options: ReworkReportOptions): void {
    const { report } = options;
    const roomNames = new Map(report.keptRooms.map((room) => [room.id, room.name]));
    const floorPill = (z: number): string => (z < 0 ? `F${z}` : `F${z + 1}`);
    const categoryLabels: Record<InteriorReworkCategory, string> = {
      connections: "Connections",
      size: "Room sizes",
      furniture: "Furniture",
      layout: "Layout",
      logic: "Access & logic",
      rooms: "Rooms",
    };
    this.open("Preliminary rework report", (body) => {
      const summary = el("div", "sm-rework-summary sm-wide");
      summary.dataset.role = "rework-report-summary";
      const scope = el("div", "sm-rework-scope", report.scopeLabel);
      scope.dataset.role = "rework-report-scope";
      const summaryText = el("p", "sm-rework-summary-text", report.summary);
      summary.append(scope, summaryText);
      if (report.prompt) {
        summary.append(el("div", "sm-rework-prompt", `Instruction: ${report.prompt}`));
      }
      body.append(summary);

      const kept = el("section", "sm-rework-section sm-wide");
      kept.dataset.role = "rework-kept-rooms";
      kept.append(
        el(
          "h4",
          "sm-rework-heading",
          `Rooms kept · ${report.keptRooms.length}`,
        ),
      );
      const keptList = el("div", "sm-rework-room-list");
      for (const room of report.keptRooms) {
        const row = el("div", "sm-rework-room");
        row.dataset.roomId = room.id;
        const head = el("div", "sm-rework-room-head");
        head.append(
          el("span", "sm-rework-room-name", room.name),
          el("span", "sm-pill sm-rework-floor", floorPill(room.floor)),
          el("span", "sm-rework-room-meta", `${room.role} · ${room.size}`),
        );
        row.append(head);
        if (room.note) row.append(el("div", "sm-rework-room-note", room.note));
        keptList.append(row);
      }
      kept.append(keptList);
      body.append(kept);

      for (const category of Object.keys(categoryLabels) as InteriorReworkCategory[]) {
        const changes = report.changes.filter((change) => change.category === category);
        if (changes.length === 0) continue;
        const section = el("section", "sm-rework-section sm-wide");
        section.dataset.role = "rework-changes";
        section.dataset.category = category;
        section.append(el("h4", "sm-rework-heading", categoryLabels[category]));
        const list = el("div", "sm-rework-change-list");
        for (const change of changes) {
          const item = el("div", "sm-rework-change");
          item.append(el("div", "sm-rework-change-title", change.title));
          item.append(el("div", "sm-rework-change-detail", change.detail));
          if (change.roomIds && change.roomIds.length > 0) {
            const chips = el("div", "sm-rework-room-chips");
            for (const roomId of change.roomIds) {
              chips.append(
                el("span", "sm-pill sm-rework-room-chip", roomNames.get(roomId) ?? roomId),
              );
            }
            item.append(chips);
          }
          list.append(item);
        }
        section.append(list);
        body.append(section);
      }

      const moves = el("section", "sm-rework-section sm-wide");
      moves.dataset.role = "rework-floor-moves";
      if (report.floorMoves.length > 0) {
        moves.append(
          el("h4", "sm-rework-heading", `Requested floor moves · ${report.floorMoves.length}`),
        );
        for (const move of report.floorMoves) {
          const line = el(
            "div",
            "sm-rework-move",
            `${move.roomName}: ${floorPill(move.fromFloor)} → ${floorPill(move.toFloor)}${
              move.reason ? ` — ${move.reason}` : ""
            }`,
          );
          moves.append(line);
        }
      } else {
        moves.append(
          el(
            "div",
            "sm-rework-lock",
            "No rooms move between floors. Existing room names, roles and floors are locked.",
          ),
        );
      }
      body.append(moves);

      if (report.warnings.length > 0) {
        const warnings = el("section", "sm-rework-section sm-wide");
        warnings.dataset.role = "rework-warnings";
        for (const warning of report.warnings) {
          warnings.append(el("div", "sm-rework-warning", warning));
        }
        body.append(warnings);
      }

      const edit = el("button", "sm-button", "Edit instructions");
      edit.type = "button";
      edit.dataset.role = "rework-edit";
      edit.addEventListener("click", () => {
        this.close(false);
        options.onEdit(report);
      });
      this.currentFooter?.appendChild(edit);
      const apply = this.actionButton("Apply rework");
      apply.dataset.role = "rework-apply";
      apply.addEventListener("click", () => {
        this.close(false);
        options.onApply(report);
      });
      apply.closest("form")?.querySelector(".sm-form-actions")?.appendChild(apply);
    }, () => undefined);
  }

  openAddAnchor(
    rooms: RoomDef[],
    defaultRoomId: string | null,
    onSubmit: (input: AddAnchorInput) => void,
  ): void {
    this.open("Add anchor / prop", (body) => {
      const room = el("select", "sm-select");
      for (const candidate of rooms) room.appendChild(option(candidate.id, floorLabel(candidate)));
      if (defaultRoomId) room.value = defaultRoomId;
      const label = el("input", "sm-input");
      label.placeholder = "Bed, kitchen counter, …";
      const tag = el("input", "sm-input");
      tag.placeholder = "bed";
      body.append(field("Room", room), field("Label", label), field("Semantic tag", tag));
      const submit = this.actionButton("Add anchor");
      submit.addEventListener("click", () => {
        const roomId = room.value;
        const anchorLabel = label.value.trim();
        const semanticTag = tag.value.trim();
        if (!roomId || !anchorLabel || !semanticTag) return;
        this.close(false);
        onSubmit({ roomId, label: anchorLabel, semanticTag });
      });
      submit.closest("form")?.querySelector(".sm-form-actions")?.appendChild(submit);
    }, () => undefined);
  }

  openLinkDoor(
    rooms: RoomDef[],
    onSubmit: (input: LinkDoorInput) => void,
  ): void {
    this.open("Link door", (body) => {
      const a = el("select", "sm-select");
      const b = el("select", "sm-select");
      for (const room of rooms) {
        a.appendChild(option(room.id, floorLabel(room)));
        b.appendChild(option(room.id, floorLabel(room)));
      }
      if (rooms.length > 1) b.value = rooms[1]!.id;
      const locked = el("input");
      locked.type = "checkbox";
      const lockedLabel = el("label", "sm-check");
      lockedLabel.append(locked, el("span", "", "Locked barrier"));
      body.append(field("First room", a), field("Second room", b), field("Barrier", lockedLabel, true));
      const submit = this.actionButton("Link door");
      submit.addEventListener("click", () => {
        if (!a.value || !b.value || a.value === b.value) return;
        this.close(false);
        onSubmit({ aRoomId: a.value, bRoomId: b.value, locked: locked.checked });
      });
      submit.closest("form")?.querySelector(".sm-form-actions")?.appendChild(submit);
    }, () => undefined);
  }

  openRenameDelete(
    label: string,
    initialName: string,
    onSubmit: (name: string) => void,
    onDelete?: () => void,
  ): void {
    this.open(`Rename / delete ${label}`, (body) => {
      const name = el("input", "sm-input");
      name.value = initialName;
      body.append(field("Name", name, true));
      const form = body.closest("form");
      const submit = this.actionButton("Save");
      submit.addEventListener("click", () => {
        const next = name.value.trim();
        if (!next) {
          name.focus();
          return;
        }
        this.close(false);
        onSubmit(next);
      });
      form?.querySelector(".sm-form-actions")?.appendChild(submit);
      if (onDelete) {
        const remove = this.actionButton("Delete", "sm-button sm-danger");
        remove.addEventListener("click", () => {
          this.close(false);
          onDelete();
        });
        form?.querySelector(".sm-form-actions")?.appendChild(remove);
      }
    }, () => undefined);
  }

  openDuplicateVariant(
    defaultLabel: string,
    onSubmit: (input: DuplicateVariantInput) => void,
  ): void {
    this.open("Duplicate as variant", (body) => {
      const name = el("input", "sm-input");
      name.value = defaultLabel;
      name.maxLength = 100;
      const switchBox = el("input");
      switchBox.type = "checkbox";
      switchBox.dataset.setting = "switchToCopy";
      const switchLabel = el("label", "sm-check");
      switchLabel.append(switchBox, el("span", "", "Switch this chat to copy"));
      const hint = el(
        "span",
        "sm-hint",
        "The copy preserves rooms, roles, anchors, doors, and manual room offsets. Switching uses the normal remap and Undo path.",
      );
      body.append(field("Label", name, true), switchLabel, hint);
      const submit = this.actionButton("Duplicate variant");
      submit.addEventListener("click", () => {
        const label = name.value.trim();
        if (!label) {
          name.focus();
          return;
        }
        this.close(false);
        onSubmit({ label, switchToCopy: switchBox.checked });
      });
      submit.closest("form")?.querySelector(".sm-form-actions")?.appendChild(submit);
    }, () => undefined);
  }

  openCopyVariant(
    worlds: SnapshotWorldSummary[],
    currentWorldId: string | null,
    defaultLabel: string,
    onSubmit: (input: CopyVariantInput) => void,
  ): void {
    this.open("Copy variant to world", (body) => {
      const target = el("select", "sm-select");
      for (const world of worlds) {
        target.appendChild(option(world.id, world.name));
      }
      if (currentWorldId) target.value = currentWorldId;
      const slot = el("select", "sm-select");
      const rebuildSlots = () => {
        slot.replaceChildren();
        const world = worlds.find((candidate) => candidate.id === target.value);
        slot.appendChild(option("", "Create a new slot with a new location"));
        for (const candidate of world?.slots ?? []) {
          slot.appendChild(option(candidate.id, `${candidate.name} (${candidate.id})`));
        }
      };
      target.addEventListener("change", rebuildSlots);
      rebuildSlots();
      const name = el("input", "sm-input");
      name.value = defaultLabel;
      name.maxLength = 100;
      const hint = el(
        "span",
        "sm-hint",
        "Only the blueprint is copied. Embedding vectors, live chat state, and journals are never copied or mutated. Switch into the copy later with Switch Variant.",
      );
      body.append(
        field("Target world", target),
        field("Target slot", slot),
        field("Label", name, true),
        hint,
      );
      const submit = this.actionButton("Copy variant");
      submit.addEventListener("click", () => {
        const label = name.value.trim();
        if (!target.value || !label) {
          name.focus();
          return;
        }
        this.close(false);
        onSubmit({
          targetWorldId: target.value,
          ...(slot.value ? { targetSlotId: slot.value } : {}),
          label,
        });
      });
      submit.closest("form")?.querySelector(".sm-form-actions")?.appendChild(submit);
    }, () => undefined);
  }

  openMoveEntity(
    entity: EntityDef,
    variant: VariantDef,
    state: ChatRuntimeState,
    slotId: string,
    onSubmit: (input: MoveEntityInput) => void,
  ): void {
    this.open(`Move / re-parent ${entity.name}`, (body) => {
      const room = el("select", "sm-select");
      for (const candidate of variant.rooms) room.appendChild(option(candidate.id, floorLabel(candidate)));
      if (entity.roomId) room.value = entity.roomId;
      const parent = el("select", "sm-select");
      const relation = el("select", "sm-select");
      for (const value of RELATIONS) relation.appendChild(option(value, value.replace(/_/g, " ")));
      const rebuildParents = () => {
        parent.replaceChildren(option("__room_root__", "Room root (no parent)"));
        for (const anchor of variant.anchors.filter((anchor) => anchor.roomId === room.value)) {
          parent.appendChild(option(`anchor:${anchor.id}`, `${anchor.label} (anchor)`));
        }
        for (const candidate of Object.values(state.entities)) {
          if (
            candidate.id === entity.id ||
            candidate.tier !== "main_ensemble" ||
            candidate.slotId !== slotId ||
            candidate.roomId !== room.value
          ) {
            continue;
          }
          parent.appendChild(option(`entity:${candidate.id}`, `${candidate.name} (character/prop)`));
        }
        relation.disabled = parent.value === "__room_root__";
      };
      parent.addEventListener("change", () => {
        relation.disabled = parent.value === "__room_root__";
      });
      room.addEventListener("change", rebuildParents);
      rebuildParents();
      body.append(field("Room", room), field("Parent", parent), field("Relation", relation));
      const submit = this.actionButton("Move / re-parent");
      submit.addEventListener("click", () => {
        const roomId = room.value;
        if (!roomId) return;
        if (parent.value === "__room_root__") {
          this.close(false);
          onSubmit({
            target: { kind: "room_root", slotId, roomId },
          });
          return;
        }
        const value = parent.value;
        const separator = value.indexOf(":");
        const kind = value.slice(0, separator) as "anchor" | "entity";
        const id = value.slice(separator + 1);
        this.close(false);
        onSubmit({
          target: kind === "anchor" ? { kind: "anchor", id } : { kind: "entity", id },
          relation: relation.value as Relation,
        });
      });
      submit.closest("form")?.querySelector(".sm-form-actions")?.appendChild(submit);
    }, () => undefined);
  }
}
