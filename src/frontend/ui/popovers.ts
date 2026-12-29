export interface PopoverAction {
  label: string;
  onClick: () => void;
  danger?: boolean;
  /** Stable hook for tests and host automation. */
  id?: string;
}

export interface PopoverItem {
  name: string;
  meta?: string;
  actions?: PopoverAction[];
}

export interface PopoverRequest {
  x: number;
  y: number;
  title: string;
  items: PopoverItem[];
  actions?: PopoverAction[];
  note?: string;
  /** Expandable diagnostic sections such as the last decision runs. */
  details?: Array<{ title: string; lines: string[] }>;
}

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

export class PopoverManager {
  private openNode: HTMLElement | null = null;

  constructor(
    private readonly layer: HTMLElement,
    private readonly stage: HTMLElement,
  ) {
    document.addEventListener("pointerdown", this.handleOutsidePointer, true);
    document.addEventListener("keydown", this.handleKeydown, true);
  }

  destroy(): void {
    document.removeEventListener("pointerdown", this.handleOutsidePointer, true);
    document.removeEventListener("keydown", this.handleKeydown, true);
    this.close();
  }

  close(): void {
    if (this.openNode) {
      this.openNode.remove();
      this.openNode = null;
    }
  }

  private readonly handleOutsidePointer = (event: PointerEvent): void => {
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

  open(request: PopoverRequest): void {
    this.close();
    const popover = node("div", "sm-popover");
    popover.setAttribute("role", "dialog");
    popover.setAttribute("aria-label", request.title);
    const title = node("div", "sm-popover-title");
    title.append(node("span", "", request.title));
    const close = node("button", "sm-button sm-tiny", "Close");
    close.type = "button";
    close.addEventListener("click", () => this.close());
    title.appendChild(close);
    popover.appendChild(title);
    const body = node("div", "sm-popover-body");
    for (const item of request.items) {
      const row = node("div", "sm-popover-row");
      const main = node("div", "sm-popover-main");
      main.append(node("div", "sm-popover-name", item.name));
      if (item.meta) main.append(node("div", "sm-popover-meta", item.meta));
      row.appendChild(main);
      if (item.actions?.length) {
        const actions = node("div", "sm-popover-actions");
        for (const action of item.actions) {
          const actionButton = node(
            "button",
            action.danger ? "sm-button sm-tiny sm-danger" : "sm-button sm-tiny",
            action.label,
          );
          actionButton.type = "button";
          if (action.id) actionButton.dataset.action = action.id;
          actionButton.addEventListener("click", () => {
            this.close();
            action.onClick();
          });
          actions.appendChild(actionButton);
        }
        row.appendChild(actions);
      }
      body.appendChild(row);
    }
    popover.appendChild(body);
    if (request.actions?.length) {
      const actionBar = node("div", "sm-popover-actionbar");
      for (const action of request.actions) {
        const actionButton = node(
          "button",
          action.danger ? "sm-button sm-tiny sm-danger" : "sm-button sm-tiny",
          action.label,
        );
        actionButton.type = "button";
        if (action.id) actionButton.dataset.action = action.id;
        actionButton.addEventListener("click", () => {
          this.close();
          action.onClick();
        });
        actionBar.appendChild(actionButton);
      }
      popover.appendChild(actionBar);
    }
    for (const detail of request.details ?? []) {
      const details = node("details", "sm-popover-details");
      details.appendChild(node("summary", "", detail.title));
      const detailBody = node("div", "sm-popover-detail-body");
      for (const line of detail.lines) {
        detailBody.append(node("div", "sm-popover-detail-line", line));
      }
      details.appendChild(detailBody);
      popover.appendChild(details);
    }
    if (request.note) popover.append(node("div", "sm-popover-note", request.note));
    this.layer.appendChild(popover);

    const stageRect = this.stage.getBoundingClientRect();
    const width = popover.offsetWidth;
    const height = popover.offsetHeight;
    let left = request.x + 8;
    let top = request.y + 8;
    if (left + width > stageRect.width - 6) left = Math.max(6, request.x - width - 8);
    if (top + height > stageRect.height - 6) top = Math.max(6, request.y - height - 8);
    left = Math.max(4, Math.min(left, Math.max(4, stageRect.width - width - 4)));
    top = Math.max(4, Math.min(top, Math.max(4, stageRect.height - height - 4)));
    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
    this.openNode = popover;
    const firstAction = popover.querySelector<HTMLButtonElement>(
      ".sm-popover-actionbar button, .sm-popover-actions button, button",
    );
    firstAction?.focus({ preventScroll: true });
  }
}
