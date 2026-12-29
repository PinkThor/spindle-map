// src/frontend/ui/styles.css
var styles_default = `.sm-root {
  /* Bridge the map chrome to the host theme tokens when they exist (the
     Lumiverse :7860 frontend exposes --lumiverse-*), keeping the warm
     palette as the standalone/fallback. The stage below stays on the dark
     instrument token set so the map canvas never inherits light-theme ink. */
  --sm-bg: var(--lumiverse-bg-deep, #141311);
  --sm-bg-2: var(--lumiverse-bg, #1b1917);
  --sm-panel: var(--lumiverse-bg-elevated, #1b1815);
  --sm-panel-2: var(--lumiverse-bg-hover, #23201c);
  --sm-line: var(--lumiverse-border, #3a3229);
  --sm-line-soft: var(--lumiverse-border-light, #2a2520);
  --sm-text: var(--lumiverse-text, #e5dccb);
  --sm-muted: var(--lumiverse-text-muted, #a89d8d);
  --sm-faint: var(--lumiverse-text-dim, #7a6f61);
  --sm-steel: var(--lumiverse-primary, #9eb0bf);
  --sm-sage: var(--lumiverse-success, #a9bca7);
  --sm-sand: var(--lumiverse-primary-hover, #c8a76a);
  --sm-terracotta: var(--lumiverse-danger, #c08a78);
  --sm-lavender: var(--lumiverse-primary-text, #a5a0c0);
  --sm-danger: var(--lumiverse-danger, #c77b73);
  --sm-ok: var(--lumiverse-success, #9fb3a1);
  --sm-warn: var(--lumiverse-warning, #c5b591);
}

.sm-root,
.sm-root * {
  box-sizing: border-box;
}

.sm-root {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 420px;
  overflow: hidden;
  color: var(--sm-text);
  background: var(--sm-bg);
  font: 12px/1.45 var(--lumiverse-font-family, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif);
  letter-spacing: 0.011em;
}

/* The host mounts a drawer tab inside a plain block wrapper with auto height,
   so .sm-root's height:100% collapses to its 420px min-height and leaves the
   rest of the drawer empty. Stretch only our own tab wrapper (never other
   extensions' tabs) so the map fills the drawer from top to bottom. */
[data-spindle-drawer-tab]:has(> .sm-root[data-surface="drawer"]) {
  height: 100%;
  min-height: 0;
}

.sm-root button,
.sm-root input,
.sm-root select,
.sm-root textarea {
  font: inherit;
  color: inherit;
}

.sm-root button {
  cursor: pointer;
}

.sm-root button:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

.sm-root :focus-visible {
  outline: 2px solid var(--sm-steel);
  outline-offset: 2px;
}

.sm-root [hidden] {
  display: none !important;
}

.sm-root[data-surface="float"] {
  border: 1px solid var(--sm-line);
}

.sm-root[data-surface="float"] .sm-topbar {
  flex-wrap: wrap;
  gap: 5px 8px;
}

.sm-float-root {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 0;
  background: #111316;
}

.sm-topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  min-height: 38px;
  padding: 6px 12px;
  border-bottom: 1px solid var(--sm-line);
  background: var(--sm-panel);
}

/* The host drawer header already carries the "Spatial Map" title, so the
   extension brand is redundant there. Keep it in the floating widget. */
.sm-root[data-surface="drawer"] .sm-brand {
  display: none;
}

/* A long status sentence must not eat the whole drawer topbar; the full text
   stays available in the title tooltip. */
.sm-root[data-surface="drawer"] .sm-status {
  max-width: 220px;
}

.sm-brand {
  display: flex;
  align-items: center;
  gap: 7px;
  flex: 0 0 auto;
  color: var(--sm-text);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.sm-brand-mark {
  width: 8px;
  height: 8px;
  border: 1px solid var(--sm-steel);
  transform: rotate(45deg);
}

.sm-breadcrumb {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  overflow: hidden;
  color: var(--sm-muted);
  white-space: nowrap;
}

.sm-breadcrumb button {
  padding: 2px 4px;
  border: 0;
  background: transparent;
  color: var(--sm-steel);
}

.sm-breadcrumb button:hover {
  color: var(--sm-text);
}

.sm-breadcrumb .sm-crumb-current {
  color: var(--sm-text);
  font-size: 12px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sm-spacer {
  flex: 1 1 auto;
}

.sm-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 1 auto;
  min-width: 0;
  max-width: 340px;
  min-height: 28px;
  padding: 0 9px;
  overflow: hidden;
  border: 1px solid var(--sm-line);
  border-radius: 8px;
  background: var(--sm-panel-2);
  color: var(--sm-muted);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
}

.sm-status > span:last-child {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-status:hover {
  border-color: var(--sm-steel);
  background: var(--sm-panel);
  color: var(--sm-text);
}

.sm-status-dot {
  width: 5px;
  height: 5px;
  flex: 0 0 auto;
  background: var(--sm-faint);
}

.sm-status[data-level="ok"] .sm-status-dot {
  background: var(--sm-ok);
}

.sm-status[data-level="warn"] .sm-status-dot {
  background: var(--sm-warn);
}

.sm-status[data-level="error"] .sm-status-dot {
  background: var(--sm-danger);
}

.sm-status[data-level="info"] .sm-status-dot {
  background: var(--sm-steel);
}

.sm-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 28px;
  padding: 4px 9px;
  border: 1px solid var(--sm-line);
  border-radius: 8px;
  background: var(--sm-panel-2);
  color: var(--sm-text);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.25;
  text-decoration: none;
  white-space: nowrap;
  transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
}

.sm-button:hover:not(:disabled) {
  border-color: var(--sm-steel);
  background: var(--sm-panel);
  color: var(--sm-text);
}

.sm-button[data-active="true"] {
  border-color: var(--sm-sand);
  color: var(--sm-sand);
}

.sm-button.sm-quiet {
  background: transparent;
  color: var(--sm-muted);
}

.sm-button.sm-tiny {
  min-height: 20px;
  padding: 2px 5px;
  font-size: 10px;
}

.sm-button.sm-danger:hover:not(:disabled) {
  border-color: var(--sm-danger);
  color: var(--sm-danger);
}

.sm-button.sm-accent {
  border-color: #4c5d6d;
  background: #1c242b;
  color: var(--sm-steel);
}

.sm-select {
  min-height: 28px;
  padding: 3px 7px;
  border: 1px solid var(--sm-line);
  border-radius: 8px;
  background: var(--sm-panel);
  color: var(--sm-text);
}

.sm-input {
  width: 100%;
  min-height: 28px;
  padding: 4px 7px;
  border: 1px solid var(--sm-line);
  border-radius: 8px;
  background: var(--sm-bg-2);
  color: var(--sm-text);
}

.sm-stage {
  /* The map viewport is a dark instrument canvas in every theme. Keep the
     overlays that sit on it (HUD, floor/flag bars, popovers, sheets, toasts)
     on the dark token set so they never inherit light-theme ink. */
  --sm-bg: #111316;
  --sm-bg-2: #15181c;
  --sm-panel: #16191d;
  --sm-panel-2: #1b1f24;
  --sm-line: rgba(255, 255, 255, 0.14);
  --sm-line-soft: rgba(255, 255, 255, 0.08);
  --sm-text: #e6e8ec;
  --sm-muted: #a6adb7;
  --sm-faint: #7f8893;
  --sm-steel: #b9a4ff;
  --sm-sand: #d7c9ff;
  --sm-danger: #ff8b8b;
  --sm-ok: #7fdca0;
  --sm-warn: #f0c674;
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
  overscroll-behavior: contain;
  background: var(--sm-bg);
}

/* Short or narrow surface: drop the second HUD line and keep the stage wide. */
.sm-root[data-compact="true"] .sm-hud {
  padding: 5px 7px;
}

.sm-root[data-compact="true"] .sm-hud-stack {
  max-width: 36%;
}

.sm-root[data-compact="true"] .sm-hud-meta {
  display: none;
}

/* The macro HUD carries only meta counts; when compact hides that line the
   shell marks the HUD empty so it does not leave a bare bordered box. */
.sm-root[data-compact="true"] .sm-hud[data-empty="true"] {
  display: none;
}

.sm-root[data-compact="true"] .sm-hud-title {
  overflow: hidden;
  max-width: 100%;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-root[data-compact="true"] .sm-floorbar {
  max-width: 57%;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  overflow: visible;
  padding: 3px;
  gap: 3px;
}

.sm-root[data-compact="true"] .sm-floorbar > * {
  flex: 0 0 auto;
}

.sm-root[data-compact="true"] .sm-pill {
  padding: 2px 5px;
}

.sm-root[data-compact="true"] .sm-flagbar {
  gap: 3px;
  padding: 3px;
}

.sm-canvas {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

.sm-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.sm-overlay > * {
  pointer-events: auto;
}

.sm-toprow {
  position: absolute;
  top: 10px;
  right: 10px;
  left: 10px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  pointer-events: none;
}

.sm-overlay > .sm-toprow {
  pointer-events: none;
}

.sm-toprow > * {
  pointer-events: auto;
}

.sm-hud-stack {
  display: flex;
  flex: 0 1 auto;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  min-width: 0;
  max-width: min(340px, 55%);
}

.sm-hud {
  max-width: 100%;
  padding: 7px 8px;
  border: 1px solid var(--sm-line);
  background: rgba(17, 19, 22, 0.88);
}

.sm-hud-title {
  color: var(--sm-text);
  font-size: 11px;
  font-weight: 600;
}

.sm-hud-meta {
  margin-top: 2px;
  color: var(--sm-muted);
  font-size: 10px;
  line-height: 1.4;
}

.sm-hud-warn {
  color: var(--sm-warn);
}

.sm-corner-bar {
  position: absolute;
  right: 10px;
  bottom: 10px;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border: 1px solid var(--sm-line);
  background: rgba(17, 19, 22, 0.9);
}

.sm-floorbar {
  display: flex;
  flex: 0 0 auto;
  max-width: 62%;
  min-width: 0;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
  padding: 4px;
  border: 1px solid var(--sm-line);
  background: rgba(17, 19, 22, 0.9);
}

.sm-flagbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  max-width: 100%;
  padding: 4px;
  border: 1px solid var(--sm-line);
  background: rgba(17, 19, 22, 0.9);
}

.sm-unmapped-layer {
  position: absolute;
  bottom: 52px;
  left: 10px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  max-width: min(440px, calc(100% - 20px));
}

.sm-unmapped-chip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  padding: 5px 7px;
  border: 1px dashed #5b513f;
  background: rgba(27, 31, 36, 0.96);
  color: var(--sm-text);
  font-size: 11px;
}

.sm-attach-bar {
  position: absolute;
  top: 54px;
  left: 50%;
  width: min(460px, calc(100% - 20px));
  padding: 10px;
  border: 1px solid #3a434d;
  background: rgba(22, 25, 29, 0.97);
  transform: translateX(-50%);
}

.sm-attach-title {
  font-weight: 600;
}

.sm-attach-note {
  margin-top: 3px;
  color: var(--sm-muted);
  font-size: 10px;
}

.sm-attach-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 8px;
}

.sm-settings-panel {
  max-height: 290px;
  overflow: auto;
  border-bottom: 1px solid var(--sm-line);
  background: var(--sm-bg-2);
}

.sm-settings-head {
  position: sticky;
  top: 0;
  z-index: 2;
  padding: 5px 9px;
  border-bottom: 1px solid var(--sm-line-soft);
  background: var(--sm-panel);
  color: var(--sm-muted);
  font-size: 11px;
}

.sm-settings-body {
  display: grid;
  grid-template-columns: repeat(3, minmax(160px, 1fr));
  gap: 7px 10px;
  padding: 8px 9px;
}

.sm-setting {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
}

.sm-setting > label,
.sm-setting > span:first-child {
  color: var(--sm-muted);
  font-size: 10px;
}

.sm-setting-check {
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  align-content: flex-start;
}

.sm-setting-check > span {
  color: var(--sm-text);
  font-size: 11px;
}

.sm-setting-check > .sm-hint {
  flex: 1 1 100%;
}

.sm-setting-select,
.sm-setting-select-host {
  width: 100%;
}

.sm-setting-select-host select,
.sm-host-select {
  width: 100%;
  min-height: 28px;
  padding: 3px 7px;
  border: 1px solid var(--sm-line);
  border-radius: 8px;
  background: var(--sm-panel);
  color: var(--sm-text);
  font: inherit;
}

.sm-hint {
  color: var(--sm-faint);
  font-size: 9px;
  line-height: 1.35;
}

.sm-setup-chip {
  grid-column: 1 / -1;
  justify-self: start;
}

.sm-settings-actions {
  display: flex;
  grid-column: 1 / -1;
  justify-content: flex-end;
  gap: 5px;
  padding-top: 2px;
}

.sm-textarea {
  min-height: 86px;
  resize: vertical;
}

.sm-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 24px;
  padding: 2px 7px;
  border: 1px solid var(--sm-line);
  background: var(--sm-panel);
  color: var(--sm-muted);
  font-size: 12px;
  white-space: nowrap;
}

.sm-pill:hover {
  border-color: var(--sm-steel);
  color: var(--sm-text);
}

.sm-pill[data-active="true"] {
  border-color: var(--sm-steel);
  color: var(--sm-text);
}

/* Stable active indicator: the dot slot is always reserved, so toggling a
   pill never changes its width. The filled dot is a second cue beside color. */
.sm-pill[data-active]::before {
  content: "";
  display: inline-block;
  flex: 0 0 8px;
  width: 8px;
  height: 8px;
  border: 1px solid var(--sm-muted);
  border-radius: 50%;
  background: transparent;
}

.sm-pill[data-active="true"]::before {
  border-color: currentColor;
  background: currentColor;
}

.sm-floor-group {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px;
}

.sm-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  min-height: 38px;
  padding: 5px 8px;
  border-top: 1px solid var(--sm-line);
  background: var(--sm-panel);
}

/* One labelled row per job: build, run the story, change the layout, create. */
.sm-footer {
  flex-direction: column;
  flex-wrap: nowrap;
  align-items: stretch;
  gap: 4px;
  max-height: 42vh;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  padding: 10px 12px;
}

.sm-footer .sm-footer-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  min-width: 0;
  width: 100%;
}

.sm-footer .sm-footer-group::before {
  flex: 0 0 42px;
  color: var(--sm-muted);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  content: attr(data-label);
}

.sm-footer-label {
  flex: 0 0 42px;
  color: var(--sm-muted);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.sm-footer .sm-divider {
  display: none;
}

.sm-footer .sm-variant-select {
  min-width: 110px;
  max-width: 200px;
}

.sm-footer .sm-button {
  min-height: 24px;
  padding: 2px 7px;
  font-size: 12px;
  line-height: 1.2;
}

.sm-footer .sm-select {
  min-height: 24px;
  padding: 1px 4px;
  font-size: 12px;
}

.sm-footer[data-context="macro"] .sm-footer-group[data-context="interior"],
.sm-footer[data-context="none"] .sm-footer-group[data-context="interior"] {
  display: none;
}

.sm-popover-layer {
  position: absolute;
  inset: 0;
  z-index: 20;
  pointer-events: none;
}

.sm-popover {
  position: absolute;
  width: min(380px, calc(100% - 16px));
  max-height: min(480px, calc(100% - 16px));
  overflow: auto;
  border: 1px solid #3a434d;
  background: var(--sm-panel);
  pointer-events: auto;
}

.sm-popover[data-align="bottom"] {
  transform: translateY(-100%);
}

.sm-popover-title {
  position: sticky;
  top: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 8px;
  border-bottom: 1px solid var(--sm-line);
  background: var(--sm-panel);
  color: var(--sm-text);
  font-size: 11px;
  font-weight: 600;
}

.sm-popover-body {
  padding: 4px;
}

.sm-popover-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 4px;
  border-bottom: 1px solid var(--sm-line-soft);
}

.sm-popover-row:last-child {
  border-bottom: 0;
}

.sm-popover-main {
  min-width: 0;
  flex: 1 1 auto;
}

.sm-popover-name {
  overflow: hidden;
  color: var(--sm-text);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-popover-meta {
  overflow: hidden;
  color: var(--sm-faint);
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-popover-actions {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 3px;
}

.sm-popover-actionbar {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 6px;
  border-top: 1px solid var(--sm-line);
}

.sm-popover-note {
  padding: 5px 8px;
  color: var(--sm-muted);
  font-size: 10px;
}

.sm-popover-details {
  margin: 0 6px 6px;
  border-top: 1px solid var(--sm-line);
  color: var(--sm-muted);
}

.sm-popover-details > summary {
  padding: 6px 2px;
  color: var(--sm-steel);
  cursor: pointer;
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.sm-popover-detail-body {
  max-height: 240px;
  overflow: auto;
  padding: 0 2px 6px;
}

.sm-popover-detail-line {
  padding: 2px 0;
  border-bottom: 1px solid var(--sm-line-soft);
  color: var(--sm-muted);
  font: 9px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.sm-popover-detail-line:last-child {
  border-bottom: 0;
}

.sm-sheet-layer {
  position: absolute;
  inset: 0;
  z-index: 18;
  pointer-events: none;
}

.sm-sheet {
  position: absolute;
  top: 10px;
  left: 50%;
  display: flex;
  flex-direction: column;
  width: min(360px, calc(100% - 20px));
  max-height: calc(100% - 20px);
  overflow: hidden;
  padding: 9px;
  border: 1px solid #3a434d;
  background: var(--sm-panel);
  pointer-events: auto;
  transform: translateX(-50%);
}

/* A short drawer must still reach the submit button: the field list scrolls
   between a fixed header and a fixed action row. */
.sm-sheet > form {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}

.sm-sheet .sm-form-grid {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}

.sm-sheet .sm-form-actions {
  flex: none;
}

.sm-sheet-title {
  margin: 0 0 7px;
  color: var(--sm-text);
  font-size: 12px;
  font-weight: 600;
}

.sm-form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 7px;
}

.sm-field {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 3px;
}

.sm-field.sm-wide {
  grid-column: 1 / -1;
}

.sm-form-grid > .sm-wide {
  grid-column: 1 / -1;
}

.sm-field label {
  color: var(--sm-muted);
  font-size: 10px;
}

.sm-brief-hint {
  margin-top: 1px;
  line-height: 1.4;
}

.sm-rework-intro {
  color: var(--sm-muted);
  font-size: 10px;
  line-height: 1.4;
}

.sm-rework-summary {
  padding: 7px 8px;
  border: 1px solid var(--sm-line-soft);
  background: color-mix(in srgb, var(--sm-panel-2) 72%, transparent);
}

.sm-rework-scope {
  color: var(--sm-sand);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.sm-rework-summary-text {
  margin: 4px 0 0;
  color: var(--sm-text);
  font-size: 10.5px;
  line-height: 1.45;
}

.sm-rework-prompt {
  margin-top: 5px;
  padding-top: 4px;
  border-top: 1px solid var(--sm-line-soft);
  color: var(--sm-muted);
  font-size: 9.5px;
  line-height: 1.4;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.sm-rework-section {
  display: grid;
  gap: 4px;
}

.sm-rework-heading {
  margin: 0;
  color: var(--sm-muted);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.sm-rework-room-list,
.sm-rework-change-list {
  display: grid;
  gap: 3px;
}

.sm-rework-room,
.sm-rework-change {
  padding: 4px 6px;
  border: 1px solid var(--sm-line-soft);
  background: rgba(17, 19, 22, 0.35);
}

.sm-rework-room-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}

.sm-rework-room-name,
.sm-rework-change-title {
  color: var(--sm-text);
  font-size: 10px;
  font-weight: 600;
}

.sm-rework-floor {
  padding: 1px 5px;
  font-size: 8px;
  line-height: 1.4;
}

.sm-rework-room-meta {
  color: var(--sm-muted);
  font-size: 9px;
  text-transform: capitalize;
}

.sm-rework-room-note,
.sm-rework-change-detail,
.sm-rework-move,
.sm-rework-lock,
.sm-rework-warning {
  color: var(--sm-muted);
  font-size: 9.5px;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.sm-rework-room-note {
  margin-top: 2px;
  color: var(--sm-text);
}

.sm-rework-change-detail {
  margin-top: 2px;
}

.sm-rework-room-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  margin-top: 3px;
}

.sm-rework-room-chip {
  padding: 1px 5px;
  font-size: 8px;
  line-height: 1.4;
}

.sm-rework-lock {
  padding: 5px 6px;
  border: 1px dashed var(--sm-line);
  color: var(--sm-text);
}

.sm-rework-warning {
  padding: 3px 6px;
  border-left: 2px solid var(--sm-sand);
  color: var(--sm-muted);
}

.sm-draft {
  display: flex;
  flex-direction: column;
  gap: 4px;
  grid-column: 1 / -1;
  padding: 6px 7px;
  border: 1px solid var(--sm-line-soft);
  background: color-mix(in srgb, var(--sm-panel-2) 70%, transparent);
}

.sm-draft-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.sm-draft-title {
  color: var(--sm-text);
  font-size: 10px;
  font-weight: 600;
}

.sm-draft-sources {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
}

.sm-draft-chip {
  max-width: 100%;
  overflow: hidden;
  padding: 1px 5px;
  border: 1px solid var(--sm-line);
  color: var(--sm-muted);
  font-size: 9px;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-brief-examples {
  gap: 4px;
}

.sm-brief-example-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.sm-lore-field {
  gap: 5px;
}

.sm-lore-note {
  color: var(--sm-muted);
  font-size: 10px;
  line-height: 1.35;
}

.sm-lore-field > .sm-button {
  align-self: flex-start;
}

.sm-lore-books {
  display: grid;
  gap: 3px;
  margin-top: 2px;
}

.sm-lore-books-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.sm-lore-books-label {
  color: var(--sm-faint);
  font-size: 9px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.sm-lore-refresh {
  min-height: 20px;
  padding: 0 6px;
  line-height: 1;
  font-size: 12px;
}

.sm-lore-books-list {
  display: grid;
  gap: 3px;
}

.sm-lore-book-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  padding: 4px 0;
  border-bottom: 1px solid var(--sm-line-soft);
  color: var(--sm-muted);
  font-size: 9px;
}

.sm-lore-book-row:last-child {
  border-bottom: 0;
}

.sm-lore-book-check {
  align-items: center;
  min-width: 0;
  color: var(--sm-text);
  font-size: 10px;
}

.sm-lore-book-name {
  max-width: min(230px, 42vw);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-lore-book-count {
  color: var(--sm-faint);
  font-size: 9px;
}

.sm-lore-locked {
  color: var(--sm-accent);
  font-size: 9px;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.sm-lore-preview {
  max-height: 230px;
  margin-top: 2px;
  overflow: auto;
  padding-top: 4px;
  border-top: 1px solid var(--sm-line-soft);
}

.sm-lore-summary {
  margin-bottom: 4px;
  color: var(--sm-text);
  font-size: 10px;
}

.sm-lore-row {
  padding: 5px 0;
  border-bottom: 1px solid var(--sm-line-soft);
}

.sm-lore-row:last-of-type {
  border-bottom: 0;
}

.sm-lore-row > .sm-check {
  align-items: flex-start;
  color: var(--sm-text);
  font-size: 10px;
  overflow-wrap: anywhere;
}

.sm-lore-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  margin: 3px 0 0 19px;
  color: var(--sm-faint);
  font-size: 9px;
}

.sm-lore-book {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-lore-badge {
  min-height: 17px;
  padding: 1px 5px;
  font-size: 9px;
}

.sm-lore-footer {
  margin-top: 4px;
  color: var(--sm-faint);
  font-size: 9px;
}

.sm-lore-empty {
  padding: 4px 0;
  color: var(--sm-muted);
  font-size: 10px;
}

.sm-form-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 5px;
  margin-top: 9px;
}

/* Primary actions inside the host pane, where the host hides the footer. */
.sm-quickbar {
  position: absolute;
  top: auto;
  right: 10px;
  bottom: 54px;
  z-index: 21;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
  max-width: 58%;
}

.sm-quickbar .sm-button {
  min-height: 26px;
  padding: 3px 9px;
  font-size: 11px;
  background: rgba(17, 19, 22, 0.94);
}

.sm-quickbar .sm-button.sm-accent {
  border-color: var(--sm-sand);
  color: var(--sm-text);
}

.sm-generating {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 22;
  display: flex;
  align-items: center;
  gap: 9px;
  max-width: min(320px, calc(100% - 24px));
  padding: 9px 12px;
  border: 1px solid var(--sm-sand);
  background: rgba(17, 19, 22, 0.95);
  pointer-events: none;
  transform: translate(-50%, -50%);
}

.sm-generating-spinner {
  flex: none;
  width: 15px;
  height: 15px;
  border: 2px solid var(--sm-line);
  border-top-color: var(--sm-sand);
  border-radius: 50%;
  animation: sm-generating-spin 900ms linear infinite;
}

@keyframes sm-generating-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .sm-generating-spinner {
    animation: none;
    border-color: var(--sm-sand);
  }
}

.sm-generating-title {
  color: var(--sm-text);
  font-size: 11px;
  font-weight: 600;
}

.sm-generating-sub {
  margin-top: 1px;
  color: var(--sm-muted);
  font-size: 9.5px;
}

.sm-root[data-generating="true"] .sm-footer .sm-button:disabled {
  opacity: 0.35;
}

.sm-toast {
  position: absolute;
  bottom: 12px;
  left: 50%;
  z-index: 30;
  max-width: min(520px, calc(100% - 24px));
  padding: 6px 10px;
  border: 1px solid var(--sm-line);
  background: var(--sm-panel-2);
  color: var(--sm-text);
  pointer-events: auto;
  transform: translateX(-50%);
}

.sm-toast[data-level="ok"] {
  border-color: #405046;
}

.sm-toast[data-level="warn"] {
  border-color: #5b513f;
}

.sm-toast[data-level="error"] {
  border-color: #5b3d3a;
}

.sm-inline {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.sm-small {
  color: var(--sm-muted);
  font-size: 10px;
}

.sm-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
}

.sm-check {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--sm-muted);
  font-size: 10px;
}

.sm-scroll {
  overflow: auto;
}

@media (max-width: 640px) {
  .sm-topbar {
    align-items: flex-start;
    flex-wrap: wrap;
    gap: 5px 8px;
  }

  .sm-status {
    max-width: 190px;
  }

  .sm-form-grid {
    grid-template-columns: 1fr;
  }

  .sm-settings-body {
    grid-template-columns: 1fr;
  }
}


/* Warm Cutaway interior HUD additions */
.sm-undo-strip {
  position: absolute;
  left: 50%;
  bottom: 58px;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: calc(100% - 24px);
  padding: 6px 12px;
  border: 1px solid rgba(200, 167, 106, 0.35);
  border-radius: 999px;
  background: rgba(27, 24, 21, 0.94);
  color: var(--sm-text);
  font-size: 11px;
  letter-spacing: 0.01em;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
  z-index: 30;
  pointer-events: auto;
}

.sm-link-button {
  border: 0;
  padding: 0;
  background: transparent;
  color: var(--sm-sand);
  font: inherit;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
}

.sm-link-button:hover {
  color: #e8cc95;
}

.sm-pill[data-active="true"] {
  border-color: rgba(200, 167, 106, 0.55);
  color: var(--sm-text);
  background: rgba(200, 167, 106, 0.14);
}

/* ---------------------------------------------------------------------------
   Live map chrome: Play/Build, follow bar, floor stack, ghosts, inspect,
   tooltip, build history, archive and quick-jump palette.
   Shapes, icons and labels carry state alongside colour (no red/green-only
   signalling), and every surface stays on the dark stage token set.
   --------------------------------------------------------------------------- */

.sm-root[data-mode] .sm-toprow {
  top: 46px;
}

/* Play mode: no editing chrome, no build toolbar. */
.sm-root[data-mode="play"] .sm-footer,
.sm-root[data-mode="play"] .sm-quickbar,
.sm-root[data-mode="play"] .sm-flagbar {
  display: none !important;
}

.sm-root[data-mode="build"] .sm-follow-bar,
.sm-root[data-mode="build"] .sm-ghost-rail,
.sm-root[data-mode="build"] .sm-inspect-card,
.sm-root[data-mode="build"] .sm-map-tip {
  display: none !important;
}

.sm-live-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 24px;
  padding: 2px 8px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: transparent;
  color: var(--sm-muted);
  font: inherit;
  font-size: 12px;
  line-height: 1.3;
  white-space: nowrap;
}

.sm-live-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.06);
  color: var(--sm-text);
}

.sm-live-btn[data-active="true"],
.sm-live-btn[aria-pressed="true"] {
  border-color: var(--sm-line);
  background: var(--sm-panel-2);
  color: var(--sm-text);
}

.sm-live-btn:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}

.sm-mode-pill {
  position: absolute;
  top: 8px;
  left: 50%;
  z-index: 12;
  display: flex;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--sm-line);
  border-radius: 999px;
  background: rgba(17, 19, 22, 0.92);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
  transform: translateX(-50%);
  backdrop-filter: blur(6px);
}

.sm-mode-pill .sm-live-btn {
  min-width: 52px;
  justify-content: center;
  padding: 3px 12px;
  color: var(--sm-muted);
  font-weight: 600;
  letter-spacing: 0.02em;
}

.sm-mode-pill .sm-live-btn[data-active="true"] {
  border-color: var(--sm-sand);
  background: rgba(200, 167, 106, 0.16);
  color: var(--sm-text);
}

.sm-follow-bar {
  position: absolute;
  left: 10px;
  bottom: 10px;
  z-index: 12;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
  max-width: calc(100% - 128px);
}

.sm-follow-row {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--sm-line);
  border-radius: 999px;
  background: rgba(17, 19, 22, 0.9);
}

.sm-follow-label {
  padding: 0 5px 0 7px;
  color: var(--sm-muted);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.sm-follow-row .sm-live-btn {
  min-height: 24px;
  padding: 2px 7px;
  font-size: 12px;
}

.sm-follow-row .sm-live-btn[data-active="true"] {
  border-color: var(--sm-line);
  color: var(--sm-text);
}

.sm-follow-pill {
  border: 1px solid var(--sm-sand) !important;
  background: rgba(200, 167, 106, 0.16) !important;
  color: var(--sm-text) !important;
}

.sm-split-pill {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px;
  max-width: 100%;
  padding: 3px;
  border: 1px solid var(--sm-line);
  border-radius: 999px;
  background: rgba(17, 19, 22, 0.9);
}

.sm-split-pill .sm-live-btn {
  max-width: 172px;
  min-height: 24px;
  overflow: hidden;
  padding: 2px 7px;
  font-size: 12px;
  text-overflow: ellipsis;
}

.sm-split-pill .sm-live-btn[data-active="true"] {
  border-color: var(--sm-steel);
  background: var(--sm-panel-2);
  color: var(--sm-text);
}

.sm-split-arrow {
  color: var(--sm-muted);
  font-size: 11px;
}

.sm-transit-badge {
  padding: 3px 8px;
  border: 1px dashed var(--sm-line);
  border-radius: 999px;
  background: rgba(17, 19, 22, 0.86);
  color: var(--sm-muted);
  font-size: 11px;
  line-height: 1.3;
}

.sm-floor-stack {
  position: absolute;
  top: 50%;
  right: 10px;
  z-index: 11;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 5px;
  border: 1px solid var(--sm-line);
  border-radius: 10px;
  background: rgba(17, 19, 22, 0.88);
  transform: translateY(-50%);
}

.sm-floor-stack-title {
  color: var(--sm-muted);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-align: center;
  text-transform: uppercase;
}

.sm-floor-stack-list {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.sm-floor-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 46px;
  min-height: 24px;
  padding: 1px 6px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--sm-muted);
  font: inherit;
  font-size: 12px;
}

.sm-floor-row:hover {
  background: rgba(255, 255, 255, 0.05);
  color: var(--sm-text);
}

.sm-floor-row[data-active="true"] {
  border-color: var(--sm-sand);
  background: rgba(200, 167, 106, 0.14);
  color: var(--sm-text);
}

.sm-floor-label {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

.sm-floor-dots {
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 8px;
}

.sm-floor-dot {
  width: 7px;
  height: 7px;
  border: 1px solid rgba(0, 0, 0, 0.55);
  border-radius: 50%;
  background: var(--sm-dot, var(--sm-steel));
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.1);
}

.sm-ghost-rail {
  position: absolute;
  top: 50%;
  left: 10px;
  z-index: 10;
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-width: 156px;
  transform: translateY(-50%);
}

.sm-ghost-title {
  color: var(--sm-muted);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.sm-ghost-list {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
}

.sm-ghost-token {
  display: flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  padding: 2px 7px 2px 3px;
  border: 1px dashed var(--sm-line);
  border-radius: 999px;
  background: rgba(17, 19, 22, 0.78);
  color: var(--sm-muted);
  filter: saturate(0.5);
  font: inherit;
  font-size: 12px;
  opacity: 0.82;
}

.sm-ghost-token:hover {
  border-color: var(--sm-steel);
  color: var(--sm-text);
  filter: none;
  opacity: 1;
}

.sm-ghost-avatar {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border: 1px solid var(--sm-dot, var(--sm-steel));
  border-radius: 50%;
  background: color-mix(in srgb, var(--sm-dot, #9eb0bf) 24%, #15171a);
  color: var(--sm-dot, var(--sm-steel));
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.sm-ghost-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: flex-start;
  line-height: 1.15;
}

.sm-ghost-name {
  max-width: 96px;
  overflow: hidden;
  color: inherit;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-ghost-age {
  color: var(--sm-muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.sm-inspect-card {
  position: absolute;
  bottom: 112px;
  left: 10px;
  z-index: 12;
  width: min(300px, calc(100% - 20px));
  max-height: min(46%, 280px);
  overflow: auto;
  padding: 8px 9px;
  border: 1px solid var(--sm-line);
  border-radius: 10px;
  background: rgba(17, 19, 22, 0.95);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
}

.sm-inspect-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.sm-inspect-heading {
  display: flex;
  min-width: 0;
  flex-direction: column;
}

.sm-inspect-title {
  color: var(--sm-text);
  font-size: 12px;
  font-weight: 650;
}

.sm-inspect-meta {
  color: var(--sm-muted);
  font-size: 11px;
  text-transform: capitalize;
}

.sm-inspect-close {
  flex: none;
  padding: 2px 8px;
  border: 1px solid var(--sm-line);
  border-radius: 999px;
  background: transparent;
  color: var(--sm-muted);
  font: inherit;
  font-size: 12px;
}

.sm-inspect-close:hover {
  border-color: var(--sm-steel);
  color: var(--sm-text);
}

.sm-inspect-occupants {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin-top: 4px;
}

.sm-inspect-label {
  margin-top: 6px;
  color: var(--sm-muted);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.sm-inspect-occupants .sm-inspect-label {
  margin-top: 0;
}

.sm-inspect-here {
  color: var(--sm-text);
  font-size: 12px;
}

.sm-inspect-exits,
.sm-inspect-anchors {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 3px;
}

.sm-exit-pill,
.sm-anchor-pill {
  padding: 3px 8px;
  border: 1px solid var(--sm-line);
  border-radius: 999px;
  background: var(--sm-panel);
  color: var(--sm-text);
  font: inherit;
  font-size: 12px;
  line-height: 1.3;
  text-align: left;
}

.sm-exit-pill:hover,
.sm-anchor-pill:hover {
  border-color: var(--sm-steel);
  background: var(--sm-panel-2);
}

.sm-anchor-pill {
  border-style: dashed;
}

.sm-inspect-why {
  margin-top: 6px;
  padding-top: 5px;
  border-top: 1px solid var(--sm-line-soft);
  color: var(--sm-muted);
  font-size: 11px;
  line-height: 1.4;
}

.sm-inspect-none {
  color: var(--sm-muted);
  font-size: 11px;
}

.sm-map-tip {
  position: absolute;
  z-index: 13;
  width: max-content;
  max-width: 240px;
  padding: 6px 8px;
  border: 1px solid var(--sm-line);
  border-radius: 8px;
  background: rgba(13, 15, 18, 0.96);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
  pointer-events: none;
}

.sm-map-tip-title {
  color: var(--sm-text);
  font-size: 12px;
  font-weight: 600;
}

.sm-map-tip-sub {
  margin-top: 1px;
  color: var(--sm-muted);
  font-size: 11px;
  text-transform: capitalize;
}

.sm-map-tip-lines {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 4px;
}

.sm-map-tip-lines > div {
  color: var(--sm-muted);
  font-size: 11px;
  line-height: 1.35;
}

.sm-buildbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  width: 100%;
  gap: 4px;
  padding-bottom: 4px;
  margin-bottom: 2px;
  border-bottom: 1px solid var(--sm-line-soft);
}

.sm-buildbar .sm-live-btn {
  border-color: var(--sm-line);
  border-radius: 6px;
  background: var(--sm-panel);
  font-size: 12px;
}

.sm-build-chip {
  padding: 2px 7px;
  border: 1px dashed var(--sm-line);
  border-radius: 999px;
  color: var(--sm-muted);
  font-size: 11px;
}

.sm-pin-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.sm-legend-panel {
  flex: 1 1 100%;
  width: 100%;
  padding: 6px;
  border: 1px solid var(--sm-line);
  border-radius: 10px;
  background: var(--sm-panel);
  color: var(--sm-text);
}

.sm-legend-panel[hidden] {
  display: none !important;
}

.sm-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px 2px 3px;
  border: 1px solid var(--sm-line);
  border-radius: 999px;
  background: var(--sm-panel-2);
  color: var(--sm-text);
  font-size: 11px;
}

.sm-legend-swatch {
  display: inline-grid;
  place-items: center;
  width: 16px;
  height: 16px;
  border: 1px solid rgba(0, 0, 0, 0.35);
  border-radius: 50%;
  color: #111316;
  font-size: 11px;
  line-height: 1;
}

.sm-legend-item[data-state="explored"] .sm-legend-swatch {
  background: #9fb3a1;
}

.sm-legend-item[data-state="ready"] .sm-legend-swatch {
  background: #c5b591;
}

.sm-legend-item[data-state="shell"] .sm-legend-swatch {
  background: #8fa3b8;
}

.sm-legend-item[data-state="generating"] .sm-legend-swatch {
  background: #a5a0c0;
}

.sm-more-menu {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 4px;
  width: 100%;
  padding: 6px;
  border: 1px solid var(--sm-line);
  border-radius: 10px;
  background: var(--sm-panel);
  color: var(--sm-text);
}

.sm-more-menu[hidden] {
  display: none !important;
}

.sm-more-menu .sm-button {
  justify-content: flex-start;
  width: 100%;
  min-height: 30px;
  text-align: left;
}

.sm-archive-panel {
  position: absolute;
  top: 88px;
  left: 10px;
  z-index: 12;
  width: min(290px, calc(100% - 20px));
  max-height: calc(100% - 160px);
  overflow: auto;
  padding: 8px 9px;
  border: 1px solid var(--sm-line);
  border-radius: 10px;
  background: rgba(17, 19, 22, 0.97);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
}

.sm-archive-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
  color: var(--sm-text);
  font-size: 11px;
}

.sm-archive-body {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.sm-archive-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 6px;
  border: 1px solid var(--sm-line-soft);
  border-radius: 8px;
  background: var(--sm-panel);
}

.sm-archive-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  color: var(--sm-text);
  font-size: 11px;
}

.sm-archive-note {
  color: var(--sm-muted);
  font-size: 11px;
  line-height: 1.35;
}

.sm-archive-item .sm-live-btn {
  border-color: var(--sm-line);
  border-radius: 6px;
  background: var(--sm-panel-2);
  color: var(--sm-text);
}

.sm-palette-layer {
  position: absolute;
  inset: 0;
  z-index: 40;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 54px 10px 10px;
  background: rgba(5, 6, 8, 0.55);
  backdrop-filter: blur(2px);
}

.sm-palette {
  display: flex;
  width: min(520px, 100%);
  max-height: min(72%, 430px);
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--sm-line);
  border-radius: 12px;
  background: var(--sm-panel);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.5);
}

.sm-palette-head {
  padding: 8px;
  border-bottom: 1px solid var(--sm-line);
}

.sm-palette-input {
  width: 100%;
  min-height: 32px;
  padding: 6px 10px;
  border: 1px solid var(--sm-line);
  border-radius: 8px;
  background: var(--sm-bg-2);
  color: var(--sm-text);
  font: inherit;
  font-size: 12px;
}

.sm-palette-input:focus {
  border-color: var(--sm-sand);
  outline: none;
}

.sm-palette-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow: auto;
  padding: 4px;
}

.sm-palette-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 8px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--sm-text);
  font: inherit;
  text-align: left;
}

.sm-palette-row[data-active="true"] {
  border-color: var(--sm-line);
  background: var(--sm-panel-2);
}

.sm-palette-kind {
  flex: 0 0 auto;
  min-width: 58px;
  color: var(--sm-muted);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.sm-palette-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
}

.sm-palette-label {
  overflow: hidden;
  color: var(--sm-text);
  font-size: 12.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-palette-detail {
  overflow: hidden;
  color: var(--sm-muted);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-palette-empty {
  padding: 14px;
  color: var(--sm-muted);
  font-size: 11px;
  text-align: center;
}

.sm-palette-footer {
  padding: 5px 9px;
  border-top: 1px solid var(--sm-line);
  color: var(--sm-muted);
  font-size: 11px;
}

.sm-transition-frame {
  background: var(--sm-bg);
}

/* Narrow side-pane (380–450px): keep every pill readable and let the
   follow bar wrap rather than collide with the corner controls. */
@media (max-width: 470px) {
  .sm-follow-bar {
    max-width: calc(100% - 20px);
    bottom: 54px;
  }

  .sm-follow-row {
    flex-wrap: wrap;
    border-radius: 12px;
  }

  .sm-split-pill {
    border-radius: 12px;
  }

  .sm-ghost-rail {
    max-width: 132px;
  }

  .sm-ghost-name {
    max-width: 76px;
  }

  .sm-inspect-card {
    bottom: 138px;
  }

  .sm-floor-stack {
    top: 54%;
  }
}

/* Short stage (for example 720×450 with the Build footer open): the vertical
   floor stack would collide with the top row, while the floor pills in the
   top row keep every floor reachable. */
.sm-root[data-short="true"] .sm-floor-stack {
  display: none !important;
}

.sm-root[data-narrow="true"] .sm-floor-stack {
  display: none !important;
}

.sm-root[data-compact="true"] .sm-ghost-rail {
  max-width: 120px;
}

.sm-root[data-compact="true"] .sm-ghost-name {
  max-width: 70px;
}

.sm-root[data-compact="true"] .sm-inspect-card {
  max-height: 58%;
}

/* Keep the room inspector clear of the top row and bottom controls on short
   or narrow stages; it scrolls inside instead of covering other chrome. */
.sm-root[data-short="true"] .sm-inspect-card {
  max-height: min(58%, calc(100% - 230px));
}

.sm-root[data-narrow="true"] .sm-inspect-card {
  max-height: min(58%, calc(100% - 340px));
}

/* Narrow pane (real stage width < 480px): the Build topbar carries compact
   buttons only; brand/breadcrumb/status collapse so nothing clips at 380px. */
.sm-root[data-narrow="true"] .sm-topbar {
  flex-wrap: wrap;
  gap: 4px 6px;
  padding: 5px 8px;
}

/* Keep the world name (breadcrumb) and status visible in a narrow drawer;
   only the redundant brand mark collapses. */
.sm-root[data-narrow="true"] .sm-topbar .sm-brand {
  display: none;
}

.sm-root[data-narrow="true"] .sm-topbar .sm-breadcrumb {
  flex: 1 1 auto;
  min-width: 0;
}

.sm-root[data-narrow="true"] .sm-topbar .sm-button {
  min-height: 24px;
  padding: 2px 7px;
  font-size: 12px;
}

.sm-root[data-narrow="true"] .sm-topbar .sm-status {
  max-width: 170px;
}

/* A narrow drawer cannot fit the three-column settings grid; stack it so the
   Embeddings column is not clipped off the right edge. */
.sm-root[data-narrow="true"] .sm-settings-body {
  grid-template-columns: 1fr;
}

/* A narrow drawer inside a wide viewport does not trigger the viewport media
   query below, so wrap the follow row by the stage's own narrow flag instead.
   The relock pill ("Follow <name>") then drops to its own line instead of
   clipping at the stage edge. */
.sm-root[data-narrow="true"] .sm-follow-row {
  flex-wrap: wrap;
  border-radius: 12px;
}

.sm-root[data-narrow="true"] .sm-follow-pill {
  max-width: 100%;
  overflow: hidden;
}
`;

// src/core/geometry.ts
function pointInPolygon(point, polygon) {
  if (polygon.length < 3)
    return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1;i < polygon.length; j = i, i += 1) {
    const a = polygon[i];
    const b = polygon[j];
    const intersects = a.y > point.y !== b.y > point.y && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y || 1e-12) + a.x;
    if (intersects)
      inside = !inside;
  }
  return inside;
}
function polygonBounds(points) {
  if (points.length === 0)
    return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  return { minX, minY, maxX, maxY };
}
function polygonArea(points) {
  let area = 0;
  for (let i = 0, j = points.length - 1;i < points.length; j = i, i += 1) {
    area += points[j].x * points[i].y - points[i].x * points[j].y;
  }
  return Math.abs(area / 2);
}
function polygonCentroid(points) {
  if (points.length === 0)
    return { x: 0, y: 0 };
  let x = 0;
  let y = 0;
  for (const point of points) {
    x += point.x;
    y += point.y;
  }
  return { x: x / points.length, y: y / points.length };
}
function segmentIntersection(a, b, c, d) {
  const denominator = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
  if (Math.abs(denominator) < 1e-12)
    return null;
  const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / denominator;
  const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / denominator;
  if (t < 0 || t > 1 || u < 0 || u > 1)
    return null;
  return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
}
function distancePointToSegment(point, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0)
    return Math.hypot(point.x - a.x, point.y - a.y);
  let t = ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
}
function distancePointToPolyline(point, points) {
  let minimum = Infinity;
  for (let i = 0;i < points.length - 1; i += 1) {
    minimum = Math.min(minimum, distancePointToSegment(point, points[i], points[i + 1]));
  }
  return minimum;
}
function hashString(input) {
  let hash = 2166136261;
  for (let i = 0;i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state += 1831565813;
    let value = state;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}
function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

// src/core/schema.ts
var LIBRARY_LIMITS = Object.freeze({
  macroLocations: 200,
  roomsPerVariant: 64,
  anchorsPerRoom: 60,
  floorsPerVariant: 12
});
var DEFAULT_ROOM_FLAGS = Object.freeze({
  locked: false,
  dark: false,
  broken: false
});
function roomKey(slotId, roomId) {
  return `${slotId}:${roomId}`;
}

// src/core/fixtures.ts
var STARTER_WORLD_ID = "starter_town";

// src/core/floorplanLayout.ts
var ZONE_ORDER = [
  "public",
  "transit",
  "circulation",
  "service",
  "private",
  "outdoor",
  "void"
];
var PRIVATE_KEYWORDS = [
  "bed",
  "bedchamber",
  "bedroom",
  "sleep",
  "nursery",
  "dressing",
  "study",
  "library",
  "office",
  "den",
  "solar",
  "boudoir"
];
var CIRCULATION_KEYWORDS = [
  "corridor",
  "hall",
  "lobby",
  "passage",
  "landing",
  "gallery",
  "foyer",
  "vestibule",
  "stairs",
  "stair",
  "stairwell",
  "back stair"
];
var SERVICE_KEYWORDS = [
  "kitchen",
  "scullery",
  "pantry",
  "larder",
  "butler",
  "servant",
  "housekeeper",
  "steward",
  "laundry",
  "linen",
  "boot",
  "service",
  "still room",
  "wash",
  "scullery",
  "cellar",
  "wine",
  "root",
  "coal",
  "store",
  "storage",
  "cloak",
  "wc",
  "privy",
  "toilet",
  "bath",
  "washroom"
];
var PUBLIC_KEYWORDS = [
  "entry",
  "entrance",
  "living",
  "drawing",
  "dining",
  "breakfast",
  "great hall",
  "reception",
  "morning",
  "parlor",
  "parlour",
  "sitting",
  "music",
  "ballroom"
];
var OUTDOOR_KEYWORDS = [
  "garden",
  "terrace",
  "patio",
  "courtyard",
  "yard",
  "balcony",
  "porch",
  "veranda",
  "grounds",
  "lawn",
  "promenade",
  "plaza",
  "square",
  "pond",
  "lake",
  "river",
  "waterfront",
  "boardwalk",
  "pier",
  "dock",
  "shore",
  "basin",
  "meadow",
  "grove",
  "pathway",
  "park",
  "deck",
  "abutment",
  "forecourt",
  "esplanade",
  "walkway",
  "quay",
  "wharf",
  "commons",
  "shoreline"
];
var TRANSIT_KEYWORDS = [
  "platform",
  "concourse",
  "terminal",
  "fare gate",
  "gate line",
  "departure",
  "arrival",
  "boarding gate",
  "track",
  "waiting hall",
  "ticket hall"
];
var VOID_KEYWORDS = [
  "void",
  "cutout",
  "cutaway",
  "open well",
  "atrium void"
];
function lower(value) {
  return value.toLowerCase();
}
function hasKeyword(text, keywords) {
  const t = lower(text);
  return keywords.some((keyword) => t.includes(keyword));
}
var POD_SERVICE_HEAD = /^(?:kiosk|kiosks|cafe|café|cafes|restroom|restrooms|wc|toilet|toilets|shed|sheds|tollhouse|tollbooth|booth|booths|stall|stalls|concession|concessions|locker|lockers)$/;
var POD_PUBLIC_HEAD = /^(?:pavilion|pavilions|bandstand|bandstands|stage|stages|gazebo|gazebos|arcade|arcades|conservatory|conservatories|greenhouse|greenhouses)$/;
function headWord(name) {
  const words = lower(name).replace(/[^a-z0-9\s'-]/g, " ").split(/\s+/).filter(Boolean);
  return words[words.length - 1] ?? "";
}
function openSpacePodZone(room) {
  const head = headWord(room.name);
  if (POD_SERVICE_HEAD.test(head))
    return "service";
  if (POD_PUBLIC_HEAD.test(head))
    return "public";
  return null;
}
function inferRoomZone(room) {
  if (room.zone)
    return room.zone;
  const name = lower(room.name);
  if (hasKeyword(name, VOID_KEYWORDS))
    return "void";
  if (hasKeyword(name, TRANSIT_KEYWORDS))
    return "transit";
  const podZone = openSpacePodZone(room);
  if (podZone)
    return podZone;
  if (hasKeyword(name, OUTDOOR_KEYWORDS))
    return "outdoor";
  if (hasKeyword(name, CIRCULATION_KEYWORDS) || room.role === "hall" || /\b(?:lobby|core)\b/.test(name)) {
    return "circulation";
  }
  if (hasKeyword(name, PRIVATE_KEYWORDS) || room.role === "sleep" || room.role === "study") {
    return "private";
  }
  if (hasKeyword(name, SERVICE_KEYWORDS) || room.role === "kitchen" || room.role === "bath" || room.role === "storage") {
    return "service";
  }
  if (hasKeyword(name, PUBLIC_KEYWORDS))
    return "public";
  switch (room.role) {
    case "entry":
    case "living":
    case "dining":
      return "public";
    default:
      return "public";
  }
}
function isPrivateRole(role) {
  return role === "sleep" || role === "study";
}
function isWetName(room) {
  const name = lower(room.name);
  return room.role === "bath" || room.role === "kitchen" || name.includes("bath") || name.includes("kitchen") || name.includes("scullery") || name.includes("laundry") || name.includes("wash") || name.includes("privy") || name.includes("wc") || name.includes("toilet") || name.includes("still room");
}
function isSpineRoom(room) {
  return inferRoomZone(room) === "circulation";
}
var STAIR_BANNED_ROLES = new Set(["kitchen", "bath", "sleep", "study"]);
var STAIR_BANNED_NAME = /\b(?:kitchen|kitchenette|scullery|bath|bathroom|bathhouse|wc|toilet|restroom|lavatory|powder|laundry|privy|bed|bedroom|bedchamber|sleep|sleeping|nursery|study|office|library|archive)\b/i;
function isStairBannedRoom(room) {
  return STAIR_BANNED_ROLES.has(room.role) || isWetName(room) || STAIR_BANNED_NAME.test(room.name);
}
function isStairCoreRoom(room) {
  if (room.role === "hall")
    return true;
  return inferRoomZone(room) === "circulation";
}
var PRIMARY_ENTRY_NAME = /\b(?:entry|entrance|lobby|foyer|vestibule|gatehouse)\b/i;
var EXTERIOR_ACCESS_NAME = /\b(?:loading bay|loading dock|service entry|back entry|back door|back stair hall|delivery|garage|boathouse|gardener'?s? store|pool house|tollhouse|toll pod)\b/i;
var HABITABLE_NAME = /\b(?:living|drawing|dining|breakfast|bed|bedroom|bedchamber|sleep|study|library|office|kitchen|parlour|parlor|sitting|nursery|music|ballroom|reception)\b/i;
function roomNeedsExteriorDoor(room) {
  if (inferRoomZone(room) === "outdoor")
    return false;
  if (room.role === "entry" || PRIMARY_ENTRY_NAME.test(room.name))
    return true;
  return EXTERIOR_ACCESS_NAME.test(room.name);
}
function isHabitableRoom(room) {
  const zone = inferRoomZone(room);
  if (zone === "outdoor" || zone === "void" || zone === "circulation")
    return false;
  if (room.role === "living" || room.role === "dining" || room.role === "sleep" || room.role === "study" || room.role === "kitchen") {
    return true;
  }
  return HABITABLE_NAME.test(room.name) && zone !== "service";
}
function isCirculationLike(room) {
  if (room.role === "hall")
    return true;
  if (inferRoomZone(room) === "circulation")
    return true;
  return /\b(?:corridor|passage|hall|landing|lobby|foyer|vestibule|stair|stairwell|core|entry|entrance)\b/i.test(room.name);
}
function placementPriority(room) {
  if (room.role === "entry" || PRIMARY_ENTRY_NAME.test(room.name))
    return 0;
  if (roomNeedsExteriorDoor(room))
    return 1;
  if (isHabitableRoom(room))
    return 2;
  const zone = inferRoomZone(room);
  if (zone === "outdoor")
    return 3;
  if (zone === "circulation")
    return 4;
  return 5;
}
function baseFootprint(size) {
  switch (size) {
    case "small":
      return { w: 2, h: 2 };
    case "large":
      return { w: 4, h: 4 };
    case "medium":
    default:
      return { w: 3, h: 3 };
  }
}
function roomFootprintFor(room) {
  if (room.sizeOverride) {
    return {
      w: Math.max(1.2, room.sizeOverride.w),
      h: Math.max(1.2, room.sizeOverride.h)
    };
  }
  const name = lower(room.name);
  const base = baseFootprint(room.size);
  const zone = inferRoomZone(room);
  if (zone === "circulation" || room.role === "hall" || name.includes("corridor")) {
    const length = room.size === "large" ? 8 : room.size === "medium" ? 6 : 4;
    return { w: length, h: 2 };
  }
  if (name.includes("kitchen") || name.includes("scullery")) {
    return room.size === "large" ? { w: 3, h: 3 } : { w: 2, h: 3 };
  }
  if (room.role === "bath" || name.includes("bath") || name.includes("wc") || name.includes("closet") || name.includes("cloak") || name.includes("privy") || name.includes("larder") || name.includes("pantry") || name.includes("cupboard")) {
    return room.size === "large" ? { w: 3, h: 2 } : { w: 2, h: 2 };
  }
  if (room.role === "living" || room.role === "dining" || name.includes("hall")) {
    switch (room.size) {
      case "large":
        return { w: 5, h: 3 };
      case "medium":
        return { w: 4, h: 3 };
      case "small":
      default:
        return { w: 3, h: 2 };
    }
  }
  if (room.role === "sleep" || room.role === "study") {
    switch (room.size) {
      case "large":
        return { w: 4, h: 4 };
      case "medium":
        return { w: 3, h: 3 };
      case "small":
      default:
        return { w: 2, h: 3 };
    }
  }
  return base;
}
function roomOrderEntry(room) {
  if (room.role === "entry" || lower(room.name).includes("entry") || lower(room.name).includes("entrance")) {
    return 0;
  }
  const zone = inferRoomZone(room);
  return 1 + ZONE_ORDER.indexOf(zone) * 10;
}
function overlaps(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}
function collides(rects, x, y, w, h) {
  const candidate = { x, y, w, h };
  return rects.some((rect) => overlaps(rect, candidate));
}
function nearestFree(rects, desiredX, desiredY, w, h) {
  const step = 0.5;
  const maxRadius = 80;
  for (let radius = 0;radius <= maxRadius; radius += 1) {
    const r = radius * step;
    const candidates = [];
    for (let dx = -r;dx <= r + 1e-9; dx += step) {
      for (let dy = -r;dy <= r + 1e-9; dy += step) {
        if (Math.abs(Math.abs(dx) - r) > 1e-9 && Math.abs(Math.abs(dy) - r) > 1e-9)
          continue;
        const x = desiredX + dx;
        const y = desiredY + dy;
        if (collides(rects, x, y, w, h))
          continue;
        candidates.push({ x, y, d: dx * dx + dy * dy });
      }
    }
    candidates.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
    if (candidates.length > 0)
      return { x: candidates[0].x, y: candidates[0].y };
  }
  const bottom = rects.reduce((max, rect) => Math.max(max, rect.y + rect.h), 0);
  return { x: desiredX, y: bottom };
}
function horizontalRelation(relation) {
  return relation !== "above" && relation !== "below";
}
function relationSatisfied(b, a, relation) {
  const eps = 0.01;
  const east = Math.abs(b.x - (a.x + a.w)) < eps;
  const west = Math.abs(a.x - (b.x + b.w)) < eps;
  const south = Math.abs(b.y - (a.y + a.h)) < eps;
  const north = Math.abs(a.y - (b.y + b.h)) < eps;
  const yOverlap = Math.min(b.y + b.h, a.y + a.h) > Math.max(b.y, a.y) + eps;
  const xOverlap = Math.min(b.x + b.w, a.x + a.w) > Math.max(b.x, a.x) + eps;
  switch (relation) {
    case "east_of":
      return east && yOverlap;
    case "west_of":
      return west && yOverlap;
    case "south_of":
      return south && xOverlap;
    case "north_of":
      return north && xOverlap;
    case "north_east_of":
      return b.x >= a.x + a.w && b.y + b.h <= a.y + eps;
    case "south_east_of":
      return b.x >= a.x + a.w && b.y >= a.y + a.h;
    case "south_west_of":
      return b.x + b.w <= a.x + eps && b.y >= a.y + a.h;
    case "north_west_of":
      return b.x + b.w <= a.x + eps && b.y + b.h <= a.y + eps;
    case "above":
    case "below":
      return true;
    default:
      return false;
  }
}
var FALLBACK_SIDES = ["east", "south", "west", "north"];
function oppositeRelation(relation) {
  switch (relation) {
    case "north_of":
      return "south_of";
    case "north_east_of":
      return "south_west_of";
    case "east_of":
      return "west_of";
    case "south_east_of":
      return "north_west_of";
    case "south_of":
      return "north_of";
    case "south_west_of":
      return "north_east_of";
    case "west_of":
      return "east_of";
    case "north_west_of":
      return "south_east_of";
    default:
      return relation;
  }
}
function sidesForRelation(relation) {
  switch (relation) {
    case "north_of":
      return ["north"];
    case "north_east_of":
      return ["north", "east"];
    case "east_of":
      return ["east"];
    case "south_east_of":
      return ["south", "east"];
    case "south_of":
      return ["south"];
    case "south_west_of":
      return ["south", "west"];
    case "west_of":
      return ["west"];
    case "north_west_of":
      return ["north", "west"];
    default:
      return [];
  }
}
function zoneRank(room) {
  switch (inferRoomZone(room)) {
    case "circulation":
      return 0;
    case "public":
      return 1;
    case "service":
      return 2;
    case "private":
      return 3;
    default:
      return 4;
  }
}
function buildSidePreferences(rooms, floorByRoom) {
  const preferences = new Map;
  const roomById = new Map(rooms.map((room) => [room.id, room]));
  const floorOf = (id) => floorByRoom.get(id) ?? 0;
  const setPreference = (currentId, neighborId, relation) => {
    const key = `${currentId}>${neighborId}`;
    const sides = sidesForRelation(relation);
    if (sides.length > 0 && !preferences.has(key))
      preferences.set(key, sides);
  };
  for (const room of rooms) {
    for (const link of room.links ?? []) {
      const target = roomById.get(link.to);
      if (!target || floorOf(target.id) !== floorOf(room.id))
        continue;
      if (!horizontalRelation(link.relation))
        continue;
      setPreference(target.id, room.id, link.relation);
      setPreference(room.id, target.id, oppositeRelation(link.relation));
    }
  }
  return preferences;
}
function buildFloorAdjacency(roomIds, doors) {
  const adjacency = new Map;
  const link = (a, b) => {
    if (!roomIds.has(a) || !roomIds.has(b) || a === b)
      return;
    if (!adjacency.has(a))
      adjacency.set(a, new Set);
    if (!adjacency.has(b))
      adjacency.set(b, new Set);
    adjacency.get(a).add(b);
    adjacency.get(b).add(a);
  };
  for (const door of doors)
    link(door.aRoomId, door.bRoomId);
  return adjacency;
}
function pickFloorSeed(rooms) {
  const sorted = [...rooms].sort((a, b) => {
    const order = roomOrderEntry(a) - roomOrderEntry(b);
    return order || a.id.localeCompare(b.id);
  });
  return sorted.find((room) => room.role === "entry" || PRIMARY_ENTRY_NAME.test(room.name)) ?? sorted.find((room) => room.role === "hall" || inferRoomZone(room) === "circulation") ?? sorted[0] ?? null;
}
function sideSpots(target, w, h, side, alignment = "center", preferHigh = false) {
  const horizontal = side === "north" || side === "south";
  const targetStart = horizontal ? target.x : target.y;
  const targetLength = horizontal ? target.w : target.h;
  const size = horizontal ? w : h;
  const minOverlap = Math.min(1, size, targetLength) * 0.5;
  const center = targetStart + (targetLength - size) / 2;
  const lo = targetStart - size + minOverlap;
  const hi = targetStart + targetLength - minOverlap;
  if (hi < lo)
    return [];
  const anchor = alignment === "start" ? targetStart : alignment === "end" ? targetStart + targetLength - size : center;
  const preferred = Math.max(lo, Math.min(hi, Math.round(anchor * 2) / 2));
  const grid = [];
  for (let value = Math.ceil(lo * 2) / 2;value <= hi + 1e-9; value += 0.5) {
    grid.push(Number(value.toFixed(4)));
  }
  const positions = [...new Set([preferred, ...grid])].sort((a, b) => Math.abs(a - preferred) - Math.abs(b - preferred) || (preferHigh ? b - a : a - b));
  return positions.map((offset) => side === "east" ? { x: target.x + target.w, y: offset } : side === "west" ? { x: target.x - w, y: offset } : side === "north" ? { x: offset, y: target.y - h } : { x: offset, y: target.y + target.h });
}
function placeAdjacentTo(rects, target, w, h, preferredSides, alignment = "center", preferHigh = false) {
  const sides = [
    ...preferredSides,
    ...FALLBACK_SIDES.filter((side) => !preferredSides.includes(side))
  ];
  for (const side of sides) {
    for (const spot of sideSpots(target, w, h, side, alignment, preferHigh)) {
      if (!collides(rects, spot.x, spot.y, w, h))
        return spot;
    }
  }
  return null;
}
function nearestClusterSpot(rects, target, w, h, alignment = "center", preferHigh = false) {
  const targetCx = target.x + target.w / 2;
  const targetCy = target.y + target.h / 2;
  const ordered = [...rects].sort((a, b) => {
    const da = (a.x + a.w / 2 - targetCx) ** 2 + (a.y + a.h / 2 - targetCy) ** 2;
    const db = (b.x + b.w / 2 - targetCx) ** 2 + (b.y + b.h / 2 - targetCy) ** 2;
    return da - db || a.y - b.y || a.x - b.x;
  });
  for (const rect of ordered) {
    const spot = placeAdjacentTo(rects, rect, w, h, [], alignment, preferHigh);
    if (spot)
      return spot;
  }
  return null;
}
function planVerticalCoreComponents(variant, floorByRoom) {
  const components = [];
  const roomToComponent = new Map;
  const roomById = new Map(variant.rooms.map((room) => [room.id, room]));
  const vertical = (variant.stairs ?? []).filter((stair) => stair.kind === "stairs" || stair.kind === "ladder" || stair.kind === "elevator");
  const links = [];
  for (const stair of vertical) {
    const a = roomById.get(stair.fromRoomId);
    const b = roomById.get(stair.toRoomId);
    if (!a || !b)
      continue;
    const floorA = floorByRoom.get(a.id) ?? 0;
    const floorB = floorByRoom.get(b.id) ?? 0;
    if (floorA === floorB)
      continue;
    links.push({ a, b, floorA, floorB });
  }
  if (links.length === 0)
    return { components, roomToComponent };
  const parent = new Map;
  const find = (id) => {
    let root = id;
    while (parent.get(root) && parent.get(root) !== root)
      root = parent.get(root);
    let current = id;
    while (current !== root) {
      const next = parent.get(current) ?? root;
      parent.set(current, root);
      current = next;
    }
    return root;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb)
      parent.set(ra, rb);
  };
  for (const link of links) {
    if (!parent.has(link.a.id))
      parent.set(link.a.id, link.a.id);
    if (!parent.has(link.b.id))
      parent.set(link.b.id, link.b.id);
    union(link.a.id, link.b.id);
  }
  const componentRooms = new Map;
  for (const id of parent.keys()) {
    const root = find(id);
    const group = componentRooms.get(root) ?? new Set;
    group.add(id);
    componentRooms.set(root, group);
  }
  const orderedRoots = [];
  for (const link of links) {
    const root = find(link.a.id);
    if (!orderedRoots.includes(root))
      orderedRoots.push(root);
  }
  for (const root of orderedRoots) {
    const roomIds = [...componentRooms.get(root) ?? []];
    const byFloor = new Map;
    for (const id of roomIds) {
      const room = roomById.get(id);
      if (!room)
        continue;
      const floor = floorByRoom.get(id) ?? 0;
      const list = byFloor.get(floor) ?? [];
      list.push(room);
      byFloor.set(floor, list);
    }
    if (byFloor.size < 2 || [...byFloor.values()].some((list) => list.length > 1))
      continue;
    let slotW = 0;
    let slotH = 0;
    for (const id of roomIds) {
      const room = roomById.get(id);
      if (!room)
        continue;
      const size = roomFootprintFor(room);
      slotW = Math.max(slotW, size.w);
      slotH = Math.max(slotH, size.h);
    }
    if (slotW <= 0 || slotH <= 0)
      continue;
    const floorsOfComponent = [...byFloor.keys()].sort((a, b) => a - b);
    const index = components.length;
    components.push({
      roomsByFloor: new Map([...byFloor.entries()].map(([floor, list]) => [floor, list[0]])),
      lowestFloor: floorsOfComponent[0],
      maxW: slotW,
      maxH: slotH,
      slot: null
    });
    for (const list of byFloor.values()) {
      for (const room of list)
        roomToComponent.set(room.id, index);
    }
  }
  return { components, roomToComponent };
}
function alignFloorsByVerticalLinks(variant, placed, reservedRoomIds) {
  const byId = new Map(placed.map((placement) => [placement.room.id, placement]));
  const floors = [...new Set(placed.map((placement) => placement.floor))].sort((a, b) => a - b);
  const vertical = (variant.stairs ?? []).filter((stair) => (stair.kind === "stairs" || stair.kind === "ladder" || stair.kind === "elevator") && !reservedRoomIds.has(stair.fromRoomId) && !reservedRoomIds.has(stair.toRoomId));
  if (vertical.length === 0 || floors.length < 2)
    return;
  for (let index = 0;index < floors.length - 1; index += 1) {
    const lowerFloor = floors[index];
    const upperFloor = floors[index + 1];
    const links = [];
    for (const stair of vertical) {
      const a = byId.get(stair.fromRoomId);
      const b = byId.get(stair.toRoomId);
      if (!a || !b)
        continue;
      let lower = null;
      let upper = null;
      if (a.floor === lowerFloor && b.floor === upperFloor) {
        lower = a;
        upper = b;
      } else if (b.floor === lowerFloor && a.floor === upperFloor) {
        lower = b;
        upper = a;
      }
      if (!lower || !upper)
        continue;
      links.push({
        dx: lower.x + lower.w / 2 - (upper.x + upper.w / 2),
        dy: lower.y + lower.h / 2 - (upper.y + upper.h / 2)
      });
    }
    if (links.length === 0)
      continue;
    const groups = new Map;
    for (const link of links) {
      const key = `${Math.round(link.dx * 100)}:${Math.round(link.dy * 100)}`;
      const existing = groups.get(key);
      if (existing)
        existing.count += 1;
      else
        groups.set(key, { count: 1, dx: link.dx, dy: link.dy });
    }
    let best = null;
    for (const group of groups.values()) {
      if (!best || group.count > best.count)
        best = group;
    }
    if (!best)
      continue;
    for (const placement of placed) {
      if (placement.floor !== upperFloor)
        continue;
      if (reservedRoomIds.has(placement.room.id))
        continue;
      placement.x += best.dx;
      placement.y += best.dy;
    }
  }
}
function solveFloorplan(variant, floorByRoom) {
  const warnings = [];
  const placed = [];
  const rectsByFloor = new Map;
  const roomById = new Map(variant.rooms.map((room) => [room.id, room]));
  const floors = [...new Set(variant.rooms.map((room) => floorByRoom.get(room.id) ?? 0))].sort((a, b) => a - b);
  const sidePreferences = buildSidePreferences(variant.rooms, floorByRoom);
  const corePlan = planVerticalCoreComponents(variant, floorByRoom);
  const reservedRoomIds = new Set(corePlan.roomToComponent.keys());
  for (const floor of floors) {
    const rooms = variant.rooms.filter((room) => (floorByRoom.get(room.id) ?? 0) === floor).sort((a, b) => {
      const order = roomOrderEntry(a) - roomOrderEntry(b);
      return order || a.id.localeCompare(b.id);
    });
    const floorIds = new Set(rooms.map((room) => room.id));
    const adjacency = buildFloorAdjacency(floorIds, variant.doors ?? []);
    const forPlacement = rooms;
    for (const room of forPlacement) {
      for (const link of room.links ?? []) {
        if (link.to !== room.id && floorIds.has(link.to) && horizontalRelation(link.relation)) {
          if (!adjacency.has(room.id))
            adjacency.set(room.id, new Set);
          if (!adjacency.has(link.to))
            adjacency.set(link.to, new Set);
          adjacency.get(room.id).add(link.to);
          adjacency.get(link.to).add(room.id);
        }
      }
    }
    const breakLinkCount = (placements) => {
      const byId = new Map(placements.map((placement) => [placement.room.id, placement]));
      let broken = 0;
      for (const room of forPlacement) {
        for (const link of room.links ?? []) {
          if (!horizontalRelation(link.relation))
            continue;
          const a = byId.get(room.id);
          const b = byId.get(link.to);
          if (!a || !b)
            continue;
          if (!sharedWall(a, b))
            broken += 1;
        }
      }
      return broken;
    };
    const buildAttempt = (compare, alignment, preferHigh) => {
      const rects = [];
      const placedOnFloor = new Map;
      const floorPlacements = [];
      const floorCores = [];
      for (const component of corePlan.components) {
        if (component.lowestFloor === floor || !component.slot)
          continue;
        const room = component.roomsByFloor.get(floor);
        if (!room)
          continue;
        const size = roomFootprintFor(room);
        floorCores.push({
          room,
          x: component.slot.cx - size.w / 2,
          y: component.slot.cy - size.h / 2,
          w: size.w,
          h: size.h
        });
      }
      for (const core of floorCores) {
        const placement = {
          room: core.room,
          x: core.x,
          y: core.y,
          w: core.w,
          h: core.h,
          floor
        };
        rects.push({ x: placement.x, y: placement.y, w: placement.w, h: placement.h });
        placedOnFloor.set(core.room.id, placement);
        floorPlacements.push(placement);
      }
      const seat = (room, base) => {
        const size = roomFootprintFor(room);
        const preferred = base ? sidePreferences.get(`${base.room.id}>${room.id}`) ?? [] : [];
        let spot = null;
        if (base) {
          const baseRect = { x: base.x, y: base.y, w: base.w, h: base.h };
          spot = placeAdjacentTo(rects, baseRect, size.w, size.h, preferred, alignment, preferHigh);
          if (!spot) {
            spot = nearestClusterSpot(rects, baseRect, size.w, size.h, alignment, preferHigh);
          }
        }
        if (!spot)
          spot = nearestFree(rects, base?.x ?? 0, base?.y ?? 0, size.w, size.h);
        const placement = { room, x: spot.x, y: spot.y, w: size.w, h: size.h, floor };
        rects.push({ x: placement.x, y: placement.y, w: placement.w, h: placement.h });
        placedOnFloor.set(room.id, placement);
        floorPlacements.push(placement);
      };
      const seed = pickFloorSeed(forPlacement);
      if (seed) {
        if (!placedOnFloor.has(seed.id))
          seat(seed, null);
        const queue = [
          seed.id,
          ...floorCores.map((core) => core.room.id).filter((id) => id !== seed.id)
        ];
        for (let head = 0;head < queue.length; head += 1) {
          const currentId = queue[head];
          const neighbors = [...adjacency.get(currentId) ?? []].filter((id) => !placedOnFloor.has(id)).map((id) => roomById.get(id)).filter((room) => !!room).filter((room) => (floorByRoom.get(room.id) ?? 0) === floor).sort((a, b) => placementPriority(a) - placementPriority(b) || compare(a, b));
          for (const neighbor of neighbors) {
            if (placedOnFloor.has(neighbor.id))
              continue;
            const linkedPlaced = (neighbor.links ?? []).map((link) => placedOnFloor.get(link.to)).filter((placement) => !!placement).sort((a, b) => placementPriority(a.room) - placementPriority(b.room) || a.room.id.localeCompare(b.room.id))[0];
            seat(neighbor, linkedPlaced ?? placedOnFloor.get(currentId) ?? null);
            queue.push(neighbor.id);
          }
        }
      }
      const remaining = forPlacement.filter((room) => !placedOnFloor.has(room.id)).sort((a, b) => placementPriority(a) - placementPriority(b) || a.id.localeCompare(b.id));
      for (const room of remaining) {
        const placedList = [...placedOnFloor.values()];
        const hub = placedList.slice().sort((a, b) => zoneRank(a.room) - zoneRank(b.room) || roomOrderEntry(a.room) - roomOrderEntry(b.room) || a.room.id.localeCompare(b.room.id))[0] ?? null;
        seat(room, hub);
      }
      const exteriorRoomIds = new Set(exteriorSegments(floorPlacements).map((segment) => segment.roomId));
      let exteriorPenalty = 0;
      for (const placement of floorPlacements) {
        if (exteriorRoomIds.has(placement.room.id))
          continue;
        if (roomNeedsExteriorDoor(placement.room))
          exteriorPenalty += 1;
        else if (isHabitableRoom(placement.room))
          exteriorPenalty += 0.25;
      }
      return {
        placements: floorPlacements,
        broken: breakLinkCount(floorPlacements),
        exteriorPenalty
      };
    };
    const areaDesc = (a, b) => {
      const areaA = roomFootprintFor(a).w * roomFootprintFor(a).h;
      const areaB = roomFootprintFor(b).w * roomFootprintFor(b).h;
      return areaB - areaA || a.id.localeCompare(b.id);
    };
    const areaAsc = (a, b) => {
      const areaA = roomFootprintFor(a).w * roomFootprintFor(a).h;
      const areaB = roomFootprintFor(b).w * roomFootprintFor(b).h;
      return areaA - areaB || a.id.localeCompare(b.id);
    };
    const zoneAsc = (a, b) => zoneRank(a) - zoneRank(b) || a.id.localeCompare(b.id);
    const zoneDesc = (a, b) => zoneRank(b) - zoneRank(a) || a.id.localeCompare(b.id);
    const openFloor = rooms.filter((room) => inferRoomZone(room) === "outdoor").length >= 2;
    const comparators = openFloor ? [areaDesc, zoneAsc, zoneDesc, areaAsc] : [zoneAsc, zoneDesc, areaDesc, areaAsc];
    let best = null;
    const attemptScore = (attempt) => attempt.broken * 2 + attempt.exteriorPenalty;
    outer:
      for (const alignment of ["center", "start", "end"]) {
        for (const preferHigh of [false, true]) {
          for (const compare of comparators) {
            const attempt = buildAttempt(compare, alignment, preferHigh);
            if (!best || attemptScore(attempt) < attemptScore(best))
              best = attempt;
            if (best.broken === 0 && best.exteriorPenalty === 0)
              break outer;
          }
        }
      }
    const floorPlacements = best?.placements ?? [];
    const baseRects = new Map(floorPlacements.map((placement) => [
      placement.room.id,
      { x: placement.x, y: placement.y, w: placement.w, h: placement.h }
    ]));
    const finalPositions = new Map;
    for (const placement of floorPlacements) {
      const offset = reservedRoomIds.has(placement.room.id) ? undefined : placement.room.manualLayoutOffset;
      let x = placement.x + (offset?.x ?? 0);
      let y = placement.y + (offset?.y ?? 0);
      const others = floorPlacements.filter((candidate) => candidate.room.id !== placement.room.id).map((candidate) => finalPositions.get(candidate.room.id) ?? baseRects.get(candidate.room.id));
      if (collides(others, x, y, placement.w, placement.h)) {
        if (offset) {
          warnings.push({
            code: "MANUAL_OVERLAP",
            roomId: placement.room.id,
            placedAt: { x, y, floor },
            message: `Manual offset for ${placement.room.name} overlaps another room; snapped to the nearest clear position.`
          });
        }
        const free = nearestFree(others, x, y, placement.w, placement.h);
        x = free.x;
        y = free.y;
      }
      placement.x = x;
      placement.y = y;
      finalPositions.set(placement.room.id, {
        x,
        y,
        w: placement.w,
        h: placement.h
      });
    }
    const finalRects = floorPlacements.map((placement) => ({
      x: placement.x,
      y: placement.y,
      w: placement.w,
      h: placement.h
    }));
    rectsByFloor.set(floor, finalRects);
    placed.push(...floorPlacements);
    for (const component of corePlan.components) {
      if (component.lowestFloor !== floor || component.slot)
        continue;
      const room = component.roomsByFloor.get(floor);
      const placement = room ? floorPlacements.find((candidate) => candidate.room.id === room.id) : undefined;
      if (!placement)
        continue;
      component.slot = {
        cx: placement.x + placement.w / 2,
        cy: placement.y + placement.h / 2,
        w: component.maxW,
        h: component.maxH
      };
    }
  }
  {
    const byFloor = new Map;
    for (const placement of placed) {
      const list = byFloor.get(placement.floor) ?? [];
      list.push(placement);
      byFloor.set(placement.floor, list);
    }
    for (const floorRooms of byFloor.values()) {
      if (floorRooms.length < 2)
        continue;
      const roomById = new Map(floorRooms.map((placement) => [placement.room.id, placement]));
      for (const placement of floorRooms) {
        if (!reservedRoomIds.has(placement.room.id))
          continue;
        const touches = floorRooms.some((other) => other.room.id !== placement.room.id && sharedWall(placement, other));
        if (touches)
          continue;
        let neighbor = null;
        let preferred = [];
        for (const link of placement.room.links ?? []) {
          if (!horizontalRelation(link.relation))
            continue;
          const target = roomById.get(link.to);
          if (!target)
            continue;
          neighbor = target;
          preferred = sidesForRelation(link.relation);
          break;
        }
        if (!neighbor)
          continue;
        const others = floorRooms.filter((other) => other.room.id !== placement.room.id).map((other) => ({ x: other.x, y: other.y, w: other.w, h: other.h }));
        const spot = placeAdjacentTo(others, neighbor, placement.w, placement.h, preferred, "center", false) ?? nearestFree(others, neighbor.x, neighbor.y, placement.w, placement.h);
        placement.x = spot.x;
        placement.y = spot.y;
      }
    }
  }
  alignFloorsByVerticalLinks(variant, placed, reservedRoomIds);
  const placedByRoom = new Map(placed.map((placement) => [placement.room.id, placement]));
  const requested = new Map;
  for (const room of variant.rooms) {
    for (const link of room.links ?? []) {
      if (!horizontalRelation(link.relation))
        continue;
      const key = `${room.floor ?? 0}:${link.to}:${link.relation}`;
      const firstRoomId = requested.get(key);
      if (firstRoomId && firstRoomId !== room.id) {
        const target = placedByRoom.get(room.id);
        const anchor = placedByRoom.get(link.to);
        const satisfied = !!target && !!anchor && relationSatisfied(target, anchor, link.relation);
        if (!satisfied) {
          warnings.push({
            code: "LAYOUT_CONFLICT",
            roomId: room.id,
            requestedRel: link.relation,
            ...target ? { placedAt: { x: target.x, y: target.y, floor: target.floor } } : {},
            message: `Room ${room.name} requested ${link.relation} ${roomById.get(link.to)?.name ?? link.to}, already claimed by ${firstRoomId}; placed at a non-overlapping slot.`
          });
        }
      } else if (!firstRoomId) {
        requested.set(key, room.id);
      }
    }
  }
  for (const room of variant.rooms) {
    if (!placedByRoom.has(room.id)) {
      const floor = floorByRoom.get(room.id) ?? 0;
      const size = roomFootprintFor(room);
      const rects = rectsByFloor.get(floor) ?? [];
      const spot = nearestFree(rects, 0, 0, size.w, size.h);
      const placedRoom = {
        room,
        x: spot.x,
        y: spot.y,
        w: size.w,
        h: size.h,
        floor
      };
      placed.push(placedRoom);
      rects.push(placedRoom);
      placedByRoom.set(room.id, placedRoom);
      warnings.push({
        code: "DISCONNECTED_ROOM",
        roomId: room.id,
        placedAt: { x: spot.x, y: spot.y, floor },
        message: `Room ${room.name} has no relative link; placed at a free cell.`
      });
    }
  }
  return { rooms: placed, floorByRoom, warnings };
}
function sharedWall(a, b) {
  if (a.floor !== b.floor)
    return null;
  const eps = 0.01;
  const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  if (Math.abs(a.x + a.w - b.x) < eps && overlapY > eps) {
    return { axis: "x", at: a.x + a.w, start: Math.max(a.y, b.y), end: Math.min(a.y + a.h, b.y + b.h), into: -1 };
  }
  if (Math.abs(b.x + b.w - a.x) < eps && overlapY > eps) {
    return { axis: "x", at: a.x, start: Math.max(a.y, b.y), end: Math.min(a.y + a.h, b.y + b.h), into: 1 };
  }
  if (Math.abs(a.y + a.h - b.y) < eps && overlapX > eps) {
    return { axis: "y", at: a.y + a.h, start: Math.max(a.x, b.x), end: Math.min(a.x + a.w, b.x + b.w), into: -1 };
  }
  if (Math.abs(b.y + b.h - a.y) < eps && overlapX > eps) {
    return { axis: "y", at: a.y, start: Math.max(a.x, b.x), end: Math.min(a.x + a.w, b.x + b.w), into: 1 };
  }
  return null;
}
function doorOpenings(variant, placed) {
  const byId = new Map(placed.map((placement) => [placement.room.id, placement]));
  const result = [];
  for (const door of variant.doors) {
    const a = byId.get(door.aRoomId);
    const b = byId.get(door.bRoomId);
    if (!a || !b)
      continue;
    if (a.floor !== b.floor)
      continue;
    let wall = sharedWall(a, b);
    let width = wall ? Math.min(1.1, Math.max(0.7, (wall.end - wall.start) * 0.35)) : 0.9;
    if (!wall) {
      const ax = a.x + a.w / 2;
      const ay = a.y + a.h / 2;
      const bx = b.x + b.w / 2;
      const by = b.y + b.h / 2;
      const dx = bx - ax;
      const dy = by - ay;
      if (Math.abs(dy) >= Math.abs(dx)) {
        const south = dy >= 0;
        const at = south ? a.y + a.h : a.y;
        const lo = Math.max(a.x, b.x);
        const hi = Math.min(a.x + a.w, b.x + b.w);
        const centerX = hi > lo ? (lo + hi) / 2 : Math.max(a.x + 0.4, Math.min(a.x + a.w - 0.4, bx));
        const start = Math.max(a.x, centerX - width / 2);
        const end = Math.min(a.x + a.w, centerX + width / 2);
        wall = { axis: "y", at, start, end, into: south ? -1 : 1 };
        width = Math.max(0.5, end - start);
      } else {
        const east = dx >= 0;
        const at = east ? a.x + a.w : a.x;
        const lo = Math.max(a.y, b.y);
        const hi = Math.min(a.y + a.h, b.y + b.h);
        const centerY = hi > lo ? (lo + hi) / 2 : Math.max(a.y + 0.4, Math.min(a.y + a.h - 0.4, by));
        const start = Math.max(a.y, centerY - width / 2);
        const end = Math.min(a.y + a.h, centerY + width / 2);
        wall = { axis: "x", at, start, end, into: east ? -1 : 1 };
        width = Math.max(0.5, end - start);
      }
    }
    const span = wall.end - wall.start;
    const center = wall.axis === "x" ? { x: wall.at, y: wall.start + span / 2 } : { x: wall.start + span / 2, y: wall.at };
    result.push({
      door,
      aId: door.aRoomId,
      bId: door.bRoomId,
      wall,
      center,
      width
    });
  }
  return result;
}
function exteriorSegments(placed) {
  const segments = [];
  for (const room of placed) {
    const others = placed.filter((other) => other.floor === room.floor && other.room.id !== room.room.id);
    let gaps = [[room.y, room.y + room.h]];
    for (const other of others) {
      if (Math.abs(other.x + other.w - room.x) < 0.01 && rangesOverlap(other.y, other.y + other.h, room.y, room.y + room.h)) {
        gaps = subtractGaps(gaps, other.y, other.y + other.h);
      }
    }
    for (const [start, end] of gaps) {
      if (end - start > 0.2) {
        segments.push({ axis: "x", at: room.x, start, end, outward: -1, floor: room.floor, roomId: room.room.id });
      }
    }
    gaps = [[room.y, room.y + room.h]];
    for (const other of others) {
      if (Math.abs(other.x - (room.x + room.w)) < 0.01 && rangesOverlap(other.y, other.y + other.h, room.y, room.y + room.h)) {
        gaps = subtractGaps(gaps, other.y, other.y + other.h);
      }
    }
    for (const [start, end] of gaps) {
      if (end - start > 0.2) {
        segments.push({ axis: "x", at: room.x + room.w, start, end, outward: 1, floor: room.floor, roomId: room.room.id });
      }
    }
    gaps = [[room.x, room.x + room.w]];
    for (const other of others) {
      if (Math.abs(other.y + other.h - room.y) < 0.01 && rangesOverlap(other.x, other.x + other.w, room.x, room.x + room.w)) {
        gaps = subtractGaps(gaps, other.x, other.x + other.w);
      }
    }
    for (const [start, end] of gaps) {
      if (end - start > 0.2) {
        segments.push({ axis: "y", at: room.y, start, end, outward: -1, floor: room.floor, roomId: room.room.id });
      }
    }
    gaps = [[room.x, room.x + room.w]];
    for (const other of others) {
      if (Math.abs(other.y - (room.y + room.h)) < 0.01 && rangesOverlap(other.x, other.x + other.w, room.x, room.x + room.w)) {
        gaps = subtractGaps(gaps, other.x, other.x + other.w);
      }
    }
    for (const [start, end] of gaps) {
      if (end - start > 0.2) {
        segments.push({ axis: "y", at: room.y + room.h, start, end, outward: 1, floor: room.floor, roomId: room.room.id });
      }
    }
  }
  return segments;
}
function rangesOverlap(a0, a1, b0, b1) {
  return Math.min(a1, b1) - Math.max(a0, b0) > 0.01;
}
function subtractGaps(gaps, cutStart, cutEnd) {
  const result = [];
  for (const [start, end] of gaps) {
    if (cutEnd <= start || cutStart >= end) {
      result.push([start, end]);
      continue;
    }
    if (cutStart > start)
      result.push([start, Math.min(cutStart, end)]);
    if (cutEnd < end)
      result.push([Math.max(cutEnd, start), end]);
  }
  return result;
}
function windowStyleFor(room) {
  const name = lower(room.name);
  if (room.role === "bath" || name.includes("bath") || name.includes("wc") || name.includes("privy") || name.includes("cloak")) {
    return { style: "small", width: 0.22, frosted: true };
  }
  if (room.role === "kitchen" || name.includes("scullery") || name.includes("larder")) {
    return { style: "small", width: 0.34, frosted: false };
  }
  if (room.role === "living" || room.role === "dining" || room.role === "study" || room.role === "sleep") {
    return { style: "wide", width: 0.58, frosted: false };
  }
  if (room.role === "entry" || room.role === "hall") {
    return { style: "tall", width: 0.36, frosted: false };
  }
  return { style: "wide", width: 0.44, frosted: false };
}
function resolveWindows(variant, placed) {
  const segments = exteriorSegments(placed);
  const byRoom = new Map;
  for (const segment of segments) {
    const list = byRoom.get(segment.roomId) ?? [];
    list.push(segment);
    byRoom.set(segment.roomId, list);
  }
  const wallKey = (axis, outward) => axis === "x" ? outward > 0 ? "e" : "w" : outward > 0 ? "s" : "n";
  const roomWallSpan = (room, axis) => axis === "x" ? { start: room.y, length: room.h } : { start: room.x, length: room.w };
  const segmentForWindow = (room, window2) => {
    const axis = window2.wall === "e" || window2.wall === "w" ? "x" : "y";
    const outward = window2.wall === "e" ? 1 : window2.wall === "w" ? -1 : window2.wall === "s" ? 1 : -1;
    const span = roomWallSpan(room, axis);
    const center = span.start + span.length * clamp2(window2.offset ?? 0.5, 0.05, 0.95);
    const candidates = (byRoom.get(room.room.id) ?? []).filter((candidate) => candidate.axis === axis && candidate.outward === outward);
    let best = null;
    let bestOverlap = 0;
    for (const candidate of candidates) {
      const overlap = Math.min(candidate.end, center + 0.25) - Math.max(candidate.start, center - 0.25);
      if (overlap > bestOverlap) {
        bestOverlap = overlap;
        best = candidate;
      }
    }
    return bestOverlap > 0 ? best : null;
  };
  const result = [];
  const explicitRooms = new Set;
  for (const window2 of variant.windows ?? []) {
    const room = placed.find((candidate) => candidate.room.id === window2.roomId);
    if (!room)
      continue;
    if (!segmentForWindow(room, window2))
      continue;
    result.push(window2);
    explicitRooms.add(room.room.id);
  }
  for (const placement of placed) {
    const room = placement.room;
    if (explicitRooms.has(room.id))
      continue;
    if (inferRoomZone(room) === "outdoor")
      continue;
    const candidates = byRoom.get(room.id) ?? [];
    if (candidates.length === 0)
      continue;
    const style = windowStyleFor(room);
    const chosen = [...candidates].sort((a, b) => {
      const lenA = a.end - a.start;
      const lenB = b.end - b.start;
      return lenB - lenA || a.axis.localeCompare(b.axis) || a.at - b.at;
    })[0];
    const wall = wallKey(chosen.axis, chosen.outward);
    const span = roomWallSpan(placement, chosen.axis);
    const segmentLength = chosen.end - chosen.start;
    const center = (chosen.start + chosen.end) / 2;
    const offset = clamp2((center - span.start) / span.length, 0.05, 0.95);
    const widthFraction = Math.min(style.width, Math.max(0.08, segmentLength / span.length * 0.82));
    result.push({
      id: `auto_win_${room.id}_${wall}`,
      roomId: room.id,
      wall,
      offset,
      width: widthFraction,
      style: style.style,
      frosted: style.frosted,
      curtain: inferRoomZone(room) === "private"
    });
    const extra = candidates.find((candidate) => candidate !== chosen && wallKey(candidate.axis, candidate.outward) !== wall && candidate.end - candidate.start > 2.2);
    if (extra && (room.role === "living" || room.role === "dining" || room.role === "study")) {
      const extraWall = wallKey(extra.axis, extra.outward);
      const extraSpan = roomWallSpan(placement, extra.axis);
      const extraCenter = (extra.start + extra.end) / 2;
      result.push({
        id: `auto_win_${room.id}_${extraWall}`,
        roomId: room.id,
        wall: extraWall,
        offset: clamp2((extraCenter - extraSpan.start) / extraSpan.length, 0.05, 0.95),
        width: Math.min(0.44, Math.max(0.08, (extra.end - extra.start) / extraSpan.length * 0.82)),
        style: "wide"
      });
    }
  }
  return result;
}
function rectOverlapArea(a, b) {
  const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return ox > 0 && oy > 0 ? ox * oy : 0;
}
function rectsTouch(a, b, gap = 0.04) {
  return a.x < b.x + b.w + gap && a.x + a.w > b.x - gap && a.y < b.y + b.h + gap && a.y + a.h > b.y - gap;
}
function corridorClearOf(rect, room) {
  if (inferRoomZone(room.room) !== "circulation")
    return true;
  const clear = 0.75;
  if (room.w >= room.h * 1.4) {
    return rect.y + rect.h <= room.y + room.h - clear + 0.000001 || rect.y >= room.y + clear - 0.000001;
  }
  if (room.h >= room.w * 1.4) {
    return rect.x + rect.w <= room.x + room.w - clear + 0.000001 || rect.x >= room.x + clear - 0.000001;
  }
  return true;
}
function corridorSidePenalty(rect, room) {
  if (inferRoomZone(room.room) !== "circulation")
    return 0;
  const eps = 0.16;
  if (room.w >= room.h * 1.4) {
    const onEndWall = rect.x <= room.x + eps || rect.x + rect.w >= room.x + room.w - eps;
    return onEndWall ? 4 : 0;
  }
  if (room.h >= room.w * 1.4) {
    const onEndWall = rect.y <= room.y + eps || rect.y + rect.h >= room.y + room.h - eps;
    return onEndWall ? 4 : 0;
  }
  return 0;
}
function doorClearanceRect(door, room) {
  const depth = 0.95;
  const span = Math.max(0.95, door.width + 0.25);
  const { x: cx, y: cy } = door.center;
  const distances = [
    { side: "w", d: Math.abs(cx - room.x) },
    { side: "e", d: Math.abs(room.x + room.w - cx) },
    { side: "n", d: Math.abs(cy - room.y) },
    { side: "s", d: Math.abs(room.y + room.h - cy) }
  ].sort((a, b) => a.d - b.d);
  const nearest = distances[0];
  if (nearest.d > 0.8) {
    return {
      x: Math.max(room.x, cx - span / 2),
      y: Math.max(room.y, cy - span / 2),
      w: Math.min(room.w, span),
      h: Math.min(room.h, span)
    };
  }
  if (nearest.side === "w") {
    return {
      x: room.x,
      y: Math.max(room.y, cy - span / 2),
      w: Math.min(depth, room.w),
      h: Math.min(room.h, span)
    };
  }
  if (nearest.side === "e") {
    return {
      x: Math.max(room.x, room.x + room.w - depth),
      y: Math.max(room.y, cy - span / 2),
      w: Math.min(depth, room.w),
      h: Math.min(room.h, span)
    };
  }
  if (nearest.side === "n") {
    return {
      x: Math.max(room.x, cx - span / 2),
      y: room.y,
      w: Math.min(room.w, span),
      h: Math.min(depth, room.h)
    };
  }
  return {
    x: Math.max(room.x, cx - span / 2),
    y: Math.max(room.y, room.y + room.h - depth),
    w: Math.min(room.w, span),
    h: Math.min(depth, room.h)
  };
}
function stairWedges(variant, placed) {
  const byId = new Map(placed.map((placement) => [placement.room.id, placement]));
  const wedges = [];
  const doors = doorOpenings(variant, placed);
  const doorClearancesByRoom = new Map;
  for (const door of doors) {
    for (const roomId of [door.aId, door.bId]) {
      const room = byId.get(roomId);
      if (!room)
        continue;
      const list = doorClearancesByRoom.get(roomId) ?? [];
      list.push(doorClearanceRect(door, room));
      doorClearancesByRoom.set(roomId, list);
    }
  }
  const occupiedByFloor = new Map;
  for (const stair of variant.stairs) {
    if (stair.kind !== "stairs" && stair.kind !== "ladder")
      continue;
    const from = byId.get(stair.fromRoomId);
    const to = byId.get(stair.toRoomId);
    if (!from || !to)
      continue;
    if (isStairBannedRoom(from.room) || isStairBannedRoom(to.room))
      continue;
    if (!isStairCoreRoom(from.room) && !isStairCoreRoom(to.room))
      continue;
    const floorArea = placed.filter((placement) => placement.floor === from.floor).reduce((sum, placement) => sum + placement.w * placement.h, 0);
    const scale = clamp2(Math.sqrt(Math.max(1, floorArea)) / 8, 0.8, 1.4);
    const inset = 0.08;
    const clearWalk = 0.75;
    let w = Math.min(2.2, Math.max(1.2, Math.min(from.w, to.w) * 0.42)) * scale;
    let d = Math.min(2.4, Math.max(1.2, Math.min(from.h, to.h) * 0.5)) * scale;
    if (stair.kind === "ladder") {
      w = clamp2(Math.min(from.w, to.w) * 0.3, 0.8, 1.15);
      d = clamp2(Math.min(from.h, to.h) * 0.48, 0.9, 1.35);
    }
    w = clamp2(w, 0.5, Math.max(0.5, from.w - inset * 2));
    d = clamp2(d, 0.5, Math.max(0.5, from.h - inset * 2));
    const fromIsSpine = inferRoomZone(from.room) === "circulation";
    const horizontalCorridor = fromIsSpine && from.w >= from.h * 1.4;
    const verticalCorridor = fromIsSpine && from.h > from.w * 1.4;
    if (horizontalCorridor) {
      d = Math.min(d, Math.max(0.4, from.h - clearWalk - inset * 2));
    } else if (verticalCorridor) {
      w = Math.min(w, Math.max(0.4, from.w - clearWalk - inset * 2));
    }
    const inter = {
      x: Math.max(from.x, to.x),
      y: Math.max(from.y, to.y),
      w: Math.min(from.x + from.w, to.x + to.w) - Math.max(from.x, to.x),
      h: Math.min(from.y + from.h, to.y + to.h) - Math.max(from.y, to.y)
    };
    const useIntersection = inter.w >= 0.8 && inter.h >= 0.8;
    const container = useIntersection ? inter : { x: from.x, y: from.y, w: from.w, h: from.h };
    const hardObstacles = [
      ...doorClearancesByRoom.get(from.room.id) ?? [],
      ...occupiedByFloor.get(from.floor) ?? []
    ];
    const softObstacles = [
      ...doorClearancesByRoom.get(to.room.id) ?? [],
      ...to.floor !== from.floor ? occupiedByFloor.get(to.floor) ?? [] : []
    ];
    const centerW = Math.max(0.6, Math.min(from.w * 0.5, 1.8));
    const centerH = Math.max(0.6, Math.min(from.h * 0.5, 1.8));
    const centerZone = {
      x: from.x + (from.w - centerW) / 2,
      y: from.y + (from.h - centerH) / 2,
      w: centerW,
      h: centerH
    };
    const candidateRect = (x, y, cw, cd) => {
      const rect = { x, y, w: cw, h: cd };
      if (rect.x < container.x - 0.000001 || rect.y < container.y - 0.000001)
        return null;
      if (rect.x + cw > container.x + container.w + 0.000001)
        return null;
      if (rect.y + cd > container.y + container.h + 0.000001)
        return null;
      return rect;
    };
    const scoreRect = (rect, attemptScale, penaltyObstacles) => {
      const wallGap = Math.min(rect.x - from.x, from.x + from.w - (rect.x + rect.w), rect.y - from.y, from.y + from.h - (rect.y + rect.h));
      const wallGapPenalty = Math.max(0, wallGap - 0.12) * 60;
      const centerPenalty = rectOverlapArea(rect, centerZone) / Math.max(0.01, rect.w * rect.h) * 25;
      const arrivalOverlap = rectOverlapArea(rect, {
        x: to.x,
        y: to.y,
        w: to.w,
        h: to.h
      });
      const arrivalPenalty = (1 - arrivalOverlap / Math.max(0.01, rect.w * rect.h)) * 80;
      let doorPenalty = 0;
      for (const obstacle of penaltyObstacles) {
        const overlap = rectOverlapArea(rect, obstacle);
        if (overlap > 0)
          doorPenalty += 120 + overlap * 40;
      }
      return {
        wallGapPenalty,
        centerPenalty,
        arrivalPenalty,
        corridorSidePenalty: corridorSidePenalty(rect, from),
        sizePenalty: (1 - attemptScale) * 5,
        doorPenalty
      };
    };
    const totalPenalty = (p) => p.wallGapPenalty + p.centerPenalty + p.arrivalPenalty + p.corridorSidePenalty + p.sizePenalty + p.doorPenalty;
    let chosenValid = null;
    let chosenValidPenalty = Number.POSITIVE_INFINITY;
    let chosenFallback = null;
    let chosenFallbackPenalty = Number.POSITIVE_INFINITY;
    const scales = [1, 0.85, 0.72, 0.6];
    for (const attemptScale of scales) {
      const cw = clamp2(w * attemptScale, 0.5, Math.max(0.5, from.w - inset * 2));
      const cd = clamp2(d * attemptScale, 0.5, Math.max(0.5, from.h - inset * 2));
      const xMin = container.x + inset;
      const xMax = container.x + container.w - cw - inset;
      const yMin = container.y + inset;
      const yMax = container.y + container.h - cd - inset;
      if (xMax < xMin - 0.000001 || yMax < yMin - 0.000001)
        continue;
      const fractions = [0.5, 0.2, 0.8, 0.35, 0.65, 0, 1];
      const positions = new Map;
      const addPosition = (x, y) => {
        const rect = candidateRect(x, y, cw, cd);
        if (!rect)
          return;
        positions.set(`${rect.x.toFixed(3)}:${rect.y.toFixed(3)}`, rect);
      };
      const xs = fractions.map((f) => clamp2(xMin + (xMax - xMin) * f, xMin, xMax));
      const ys = fractions.map((f) => clamp2(yMin + (yMax - yMin) * f, yMin, yMax));
      for (const x of xs) {
        addPosition(x, from.y + inset);
        addPosition(x, from.y + from.h - cd - inset);
      }
      for (const y of ys) {
        addPosition(from.x + inset, y);
        addPosition(from.x + from.w - cw - inset, y);
      }
      for (const x of xs) {
        for (const y of ys)
          addPosition(x, y);
      }
      let bestForScale = null;
      let bestForScalePenalty = Number.POSITIVE_INFINITY;
      let fallbackForScale = null;
      let fallbackPenalty = Number.POSITIVE_INFINITY;
      for (const rect of positions.values()) {
        const hardBlocked = hardObstacles.some((obstacle) => rectsTouch(rect, obstacle));
        const clearLane = corridorClearOf(rect, from);
        const score = totalPenalty(scoreRect(rect, attemptScale, softObstacles));
        if (score < fallbackPenalty) {
          fallbackPenalty = score;
          fallbackForScale = rect;
        }
        if (hardBlocked || !clearLane)
          continue;
        if (score < bestForScalePenalty) {
          bestForScalePenalty = score;
          bestForScale = rect;
        }
      }
      if (bestForScale) {
        if (!chosenValid || bestForScalePenalty < chosenValidPenalty) {
          chosenValid = bestForScale;
          chosenValidPenalty = bestForScalePenalty;
        }
        break;
      }
      if (fallbackForScale && fallbackPenalty < chosenFallbackPenalty) {
        chosenFallback = fallbackForScale;
        chosenFallbackPenalty = fallbackPenalty;
      }
    }
    let chosen = chosenValid ?? chosenFallback;
    if (!chosen) {
      const cw = clamp2(w, 0.5, Math.max(0.5, from.w - inset * 2));
      const cd = clamp2(d, 0.5, Math.max(0.5, from.h - inset * 2));
      chosen = {
        x: clamp2(from.x + inset, from.x + inset, Math.max(from.x + inset, from.x + from.w - cw - inset)),
        y: clamp2(from.y + inset, from.y + inset, Math.max(from.y + inset, from.y + from.h - cd - inset)),
        w: cw,
        h: cd
      };
    }
    const x = chosen.x;
    const y = chosen.y;
    const finalW = chosen.w;
    const finalD = chosen.h;
    const underStairText = variant.anchors.filter((anchor) => anchor.roomId === from.room.id && (anchor.placement === "under_stair" || /under.?stair/i.test(anchor.label))).map((anchor) => `${anchor.label} ${anchor.semanticTag ?? ""}`).join(" ").toLowerCase();
    const use = /coat|cloak/.test(underStairText) ? "coat closet" : /boot/.test(underStairText) ? "boot cubby" : "shelving";
    const rect = { x, y, w: finalW, h: finalD };
    const listFrom = occupiedByFloor.get(from.floor) ?? [];
    listFrom.push({ ...rect, w: rect.w, h: rect.h });
    occupiedByFloor.set(from.floor, listFrom);
    if (to.floor !== from.floor) {
      const listTo = occupiedByFloor.get(to.floor) ?? [];
      listTo.push({ ...rect });
      occupiedByFloor.set(to.floor, listTo);
    }
    wedges.push({
      stairId: stair.id,
      kind: stair.kind,
      roomId: stair.fromRoomId,
      floor: from.floor,
      x,
      y,
      w: finalW,
      d: finalD,
      hHigh: 1.25,
      hLow: 0.22,
      highAtStart: false,
      use
    });
  }
  return wedges;
}
function clamp2(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
function inferResidentialVariant(variant) {
  const text = variant.rooms.map((room) => `${room.name} ${room.role}`).join(" ").toLowerCase();
  const nonResidential = /\b(?:lobby|office|conference|boardroom|classroom|class|retail|shop|store|clinic|exam|ward|museum|gallery|reception|ticket|platform|concourse|cafe|diner|salon|warehouse|hotel|guest|suite|department)\b/i;
  const residential = /\b(?:house|home|apartment|flat|bedroom|bedchamber|nursery|study|living room|dining room|kitchen|bath|family|cottage|loft)\b/i;
  return residential.test(text) && !nonResidential.test(text);
}
function relativeDirectionFromPositions(from, to) {
  const eps = 0.01;
  const overlapX = from.x < to.x + to.w - eps && to.x < from.x + from.w - eps;
  const overlapY = from.y < to.y + to.h - eps && to.y < from.y + from.h - eps;
  if (overlapY) {
    if (Math.abs(from.x + from.w - to.x) < eps)
      return "west_of";
    if (Math.abs(to.x + to.w - from.x) < eps)
      return "east_of";
  }
  if (overlapX) {
    if (Math.abs(from.y + from.h - to.y) < eps)
      return "north_of";
    if (Math.abs(to.y + to.h - from.y) < eps)
      return "south_of";
  }
  const dx = from.x + from.w / 2 - (to.x + to.w / 2);
  const dy = from.y + from.h / 2 - (to.y + to.h / 2);
  if (Math.abs(dx) >= Math.abs(dy))
    return dx >= 0 ? "east_of" : "west_of";
  return dy >= 0 ? "south_of" : "north_of";
}
function repairCirculation(variant, context = {}) {
  const next = structuredClone(variant);
  const floorOf = (id) => next.rooms.find((room) => room.id === id)?.floor ?? 0;
  const residential = context.residential ?? inferResidentialVariant(next);
  const safeZones = new Set(["public", "transit", "circulation", "outdoor"]);
  const isSafeRoom = (room) => safeZones.has(inferRoomZone(room)) && room.role !== "kitchen" && room.role !== "bath" && !isWetName(room);
  const isPublicEntrance = (room) => room.role === "entry" || /\b(?:entry|entrance|lobby)\b/i.test(room.name);
  const canPassThrough = (room) => {
    if (room.role === "kitchen" || room.role === "bath" || isWetName(room))
      return false;
    if (isCirculationLike(room))
      return true;
    if (!isSafeRoom(room))
      return false;
    if (isSpineRoom(room))
      return true;
    if (!residential)
      return false;
    const zone = inferRoomZone(room);
    return zone === "public" || zone === "transit" || zone === "outdoor" || room.role === "entry" || room.role === "living" || room.role === "dining";
  };
  const entry = next.rooms.find((room) => room.role === "entry") ?? next.rooms.find((room) => room.name.toLowerCase().includes("entrance")) ?? next.rooms[0];
  if (!entry)
    return next;
  const isExteriorDoor = (door) => door.exterior === true || door.bRoomId === "__exterior__";
  const solvePlaced = () => {
    try {
      const floorMap = new Map(next.rooms.map((room) => [room.id, room.floor ?? 0]));
      return new Map(solveFloorplan(next, floorMap).rooms.map((placement) => [placement.room.id, placement]));
    } catch {
      return new Map;
    }
  };
  const buildAdjacency = (placed, allowLocked = false, skipDoorId, includeLinks = true) => {
    const adjacency = new Map;
    const link = (a, b) => {
      if (!adjacency.has(a))
        adjacency.set(a, new Set);
      if (!adjacency.has(b))
        adjacency.set(b, new Set);
      adjacency.get(a).add(b);
      adjacency.get(b).add(a);
    };
    for (const door of next.doors) {
      if (isExteriorDoor(door) || door.id === skipDoorId)
        continue;
      if (!allowLocked && (door.locked || door.state === "locked"))
        continue;
      const a = placed.get(door.aRoomId);
      const b = placed.get(door.bRoomId);
      if (!a || !b || a.floor !== b.floor || !sharedWall(a, b))
        continue;
      link(door.aRoomId, door.bRoomId);
    }
    if (includeLinks) {
      for (const room of next.rooms) {
        for (const roomLink of room.links ?? []) {
          if (!horizontalRelation(roomLink.relation))
            continue;
          if (floorOf(room.id) !== floorOf(roomLink.to))
            continue;
          const a = placed.get(room.id);
          const b = placed.get(roomLink.to);
          if (!a || !b || a.floor !== b.floor || !sharedWall(a, b))
            continue;
          link(room.id, roomLink.to);
        }
      }
    }
    for (const stair of next.stairs ?? []) {
      if (!allowLocked && stair.locked)
        continue;
      if (floorOf(stair.fromRoomId) === floorOf(stair.toRoomId))
        continue;
      link(stair.fromRoomId, stair.toRoomId);
    }
    return adjacency;
  };
  const reachableFromEntry = (adjacency) => {
    const seen = new Set([entry.id]);
    const queue = [entry.id];
    for (let head = 0;head < queue.length; head += 1) {
      for (const neighbor of adjacency.get(queue[head]) ?? []) {
        if (seen.has(neighbor))
          continue;
        seen.add(neighbor);
        queue.push(neighbor);
      }
    }
    return seen;
  };
  const servedFromEntry = (adjacency) => {
    const served = new Set([entry.id]);
    const queue = [entry.id];
    for (let head = 0;head < queue.length; head += 1) {
      const currentId = queue[head];
      const currentRoom = next.rooms.find((room) => room.id === currentId);
      if (currentId !== entry.id && (!currentRoom || !canPassThrough(currentRoom)))
        continue;
      for (const neighbor of adjacency.get(currentId) ?? []) {
        if (served.has(neighbor))
          continue;
        served.add(neighbor);
        queue.push(neighbor);
      }
    }
    return served;
  };
  const parentMap = (adjacency) => {
    const parent = new Map;
    const seen = new Set([entry.id]);
    const queue = [entry.id];
    for (let head = 0;head < queue.length; head += 1) {
      for (const neighbor of adjacency.get(queue[head]) ?? []) {
        if (seen.has(neighbor))
          continue;
        seen.add(neighbor);
        parent.set(neighbor, queue[head]);
        queue.push(neighbor);
      }
    }
    return parent;
  };
  const attempted = new Set;
  for (let pass = 0;pass < next.rooms.length + 2; pass += 1) {
    const placedByRoom = solvePlaced();
    const adjacency = buildAdjacency(placedByRoom);
    const reachable = reachableFromEntry(adjacency);
    const served = servedFromEntry(adjacency);
    const parent = parentMap(adjacency);
    const target = next.rooms.find((room) => {
      if (served.has(room.id) || attempted.has(room.id))
        return false;
      if (!reachable.has(room.id))
        return true;
      const zone = inferRoomZone(room);
      if (isPrivateRole(room.role) || zone === "circulation")
        return true;
      const parentId = parent.get(room.id);
      const parentRoom = parentId ? next.rooms.find((candidate) => candidate.id === parentId) : undefined;
      return !!parentRoom && !isCirculationLike(parentRoom) && (inferRoomZone(parentRoom) === "service" || parentRoom.role === "kitchen" || parentRoom.role === "bath" || isWetName(parentRoom));
    });
    if (!target)
      break;
    attempted.add(target.id);
    const targetIsPrivate = isPrivateRole(target.role) || target.role === "bath" || isWetName(target);
    const candidates = next.rooms.filter((candidate) => candidate.id !== target.id && (candidate.floor ?? 0) === (target.floor ?? 0) && (isSafeRoom(candidate) || isCirculationLike(candidate)) && served.has(candidate.id) && !(targetIsPrivate && isPublicEntrance(candidate)));
    const centerDistance = (roomId, targetId) => {
      const a = placedByRoom.get(roomId);
      const b = placedByRoom.get(targetId);
      if (!a || !b)
        return Number.POSITIVE_INFINITY;
      const dx = a.x + a.w / 2 - (b.x + b.w / 2);
      const dy = a.y + a.h / 2 - (b.y + b.h / 2);
      return dx * dx + dy * dy;
    };
    const targetPlaced = placedByRoom.get(target.id);
    const sharesWall = (candidate) => {
      const placedCandidate = placedByRoom.get(candidate.id);
      return !!targetPlaced && !!placedCandidate && targetPlaced.floor === placedCandidate.floor && !!sharedWall(targetPlaced, placedCandidate);
    };
    const byDistance = (a, b) => Number(sharesWall(b)) - Number(sharesWall(a)) || centerDistance(target.id, a.id) - centerDistance(target.id, b.id) || a.id.localeCompare(b.id);
    const isPublicSpine = (candidate) => {
      const zone = inferRoomZone(candidate);
      return zone === "public" || zone === "outdoor" || zone === "transit";
    };
    const bySpineThenDistance = (a, b) => Number(isSpineRoom(b)) - Number(isSpineRoom(a)) || Number(isPublicSpine(b)) - Number(isPublicSpine(a)) || centerDistance(target.id, a.id) - centerDistance(target.id, b.id) || a.id.localeCompare(b.id);
    const preferred = candidates.filter(sharesWall).sort(bySpineThenDistance)[0] ?? candidates.filter((candidate) => isSpineRoom(candidate)).sort(byDistance)[0] ?? candidates.filter(isPublicSpine).sort(byDistance)[0] ?? (residential ? candidates.filter((candidate) => candidate.role === "living" || candidate.role === "dining" || candidate.role === "entry").sort(byDistance)[0] : undefined);
    if (!preferred)
      continue;
    const placedTarget = placedByRoom.get(target.id);
    const placedPreferred = placedByRoom.get(preferred.id);
    const relation = placedTarget && placedPreferred ? relativeDirectionFromPositions(placedTarget, placedPreferred) : "east_of";
    if (!(target.links ?? []).some((roomLink) => roomLink.to === preferred.id)) {
      target.links = [...target.links ?? [], { to: preferred.id, relation }];
    }
    const isBlocker = (room) => room.id !== preferred.id && !isCirculationLike(room) && (inferRoomZone(room) === "service" || inferRoomZone(room) === "private" || room.role === "kitchen" || room.role === "bath" || isWetName(room));
    const blockerIds = new Set(next.rooms.filter((room) => room.id !== target.id && isBlocker(room) && (target.links ?? []).some((roomLink) => roomLink.to === room.id)).map((room) => room.id));
    if (blockerIds.size > 0) {
      target.links = (target.links ?? []).filter((roomLink) => !blockerIds.has(roomLink.to));
      for (const room of next.rooms) {
        if (!blockerIds.has(room.id) || !room.links)
          continue;
        room.links = room.links.filter((roomLink) => roomLink.to !== target.id);
        if (room.links.length === 0)
          delete room.links;
      }
    }
    if (!next.doors.some((door) => door.aRoomId === target.id && door.bRoomId === preferred.id || door.bRoomId === target.id && door.aRoomId === preferred.id)) {
      const id = `auto_door_${target.id}_${preferred.id}`;
      if (!next.doors.some((door) => door.id === id)) {
        next.doors.push({
          id,
          aRoomId: preferred.id,
          bRoomId: target.id,
          state: "closed"
        });
      }
    }
  }
  {
    const placedByRoom = solvePlaced();
    const all = reachableFromEntry(buildAdjacency(placedByRoom, true, undefined, false));
    for (const door of next.doors) {
      if (!door.locked && door.state !== "locked")
        continue;
      if (isExteriorDoor(door))
        continue;
      const without = reachableFromEntry(buildAdjacency(placedByRoom, true, door.id, false));
      if (without.size < all.size) {
        door.locked = false;
        if (door.state === "locked")
          door.state = "closed";
      }
    }
  }
  return next;
}
function connectKitchenToDining(variant) {
  const next = structuredClone(variant);
  const kitchens = next.rooms.filter((room) => room.role === "kitchen" || /kitchen|scullery/i.test(room.name));
  const dining = next.rooms.filter((room) => room.role === "dining" || /dining|breakfast/i.test(room.name));
  if (kitchens.length === 0 || dining.length === 0)
    return next;
  let kitchen;
  let target;
  for (const candidate of kitchens) {
    const match = dining.find((room) => room.id !== candidate.id && (room.floor ?? 0) === (candidate.floor ?? 0));
    if (match) {
      kitchen = candidate;
      target = match;
      break;
    }
  }
  if (!kitchen || !target)
    return next;
  const linked = next.doors.some((door) => door.aRoomId === kitchen.id && door.bRoomId === target.id || door.bRoomId === kitchen.id && door.aRoomId === target.id);
  if (!linked) {
    const id = `auto_door_${kitchen.id}_${target.id}`;
    if (!next.doors.some((door) => door.id === id)) {
      next.doors.push({
        id,
        aRoomId: kitchen.id,
        bRoomId: target.id,
        state: "open"
      });
    }
  }
  const roomLinked = (kitchen.links ?? []).some((link) => link.to === target.id);
  if (!roomLinked) {
    let relation = "east_of";
    try {
      const floorMap = new Map(next.rooms.map((room) => [room.id, room.floor ?? 0]));
      const placed = new Map(solveFloorplan(next, floorMap).rooms.map((placement) => [placement.room.id, placement]));
      const a = placed.get(kitchen.id);
      const b = placed.get(target.id);
      if (a && b)
        relation = relativeDirectionFromPositions(a, b);
    } catch {}
    kitchen.links = [...kitchen.links ?? [], { to: target.id, relation }];
  }
  return next;
}

// src/core/isoLayout.ts
var ISO_COS = Math.cos(Math.PI / 6);
var ISO_SIN = Math.sin(Math.PI / 6);
var FLOOR_HEIGHT = 2.2;
var WALL_HEIGHT = 0.78;
function isoProject(x, y, z = 0) {
  return {
    x: (x - y) * ISO_COS,
    y: (x + y) * ISO_SIN - z * FLOOR_HEIGHT
  };
}
function floorPillLabel(z) {
  return z < 0 ? `F${z}` : `F${z + 1}`;
}
function defaultEntryRoom(variant) {
  return variant.rooms.find((room) => room.role === "entry") ?? variant.rooms.find((room) => room.id === "entry") ?? variant.rooms[0] ?? null;
}
function buildEdges(variant) {
  const adjacency = new Map;
  const add = (from, edge) => {
    const list = adjacency.get(from) ?? [];
    list.push(edge);
    adjacency.set(from, list);
  };
  for (const room of variant.rooms) {
    for (const link of room.links ?? []) {
      if (!variant.rooms.some((candidate) => candidate.id === link.to))
        continue;
      add(link.to, { neighborId: room.id, relation: link.relation, neighborIsSource: true });
      add(room.id, { neighborId: link.to, relation: link.relation, neighborIsSource: false });
    }
  }
  for (const list of adjacency.values()) {
    list.sort((a, b) => a.neighborId.localeCompare(b.neighborId));
  }
  return adjacency;
}
function horizontalRelation2(relation) {
  return relation !== "above" && relation !== "below";
}
function assignFloors(variant, entry, _adjacency) {
  const floors = new Map;
  const explicit = new Map;
  for (const room of variant.rooms) {
    if (typeof room.floor === "number") {
      explicit.set(room.id, room.floor);
      floors.set(room.id, room.floor);
    }
  }
  if (!floors.has(entry.id))
    floors.set(entry.id, 0);
  let changed = true;
  let guard = 0;
  while (changed && guard < 100) {
    changed = false;
    guard += 1;
    for (const room of variant.rooms) {
      for (const link of room.links ?? []) {
        if (!variant.rooms.some((candidate) => candidate.id === link.to))
          continue;
        const sourceId = room.id;
        const targetId = link.to;
        const sourceFloor = floors.get(sourceId);
        const targetFloor = floors.get(targetId);
        const horizontal = horizontalRelation2(link.relation);
        const delta = link.relation === "above" ? 1 : link.relation === "below" ? -1 : 0;
        if (sourceFloor !== undefined && targetFloor === undefined && !explicit.has(targetId)) {
          floors.set(targetId, horizontal ? sourceFloor : sourceFloor - delta);
          changed = true;
        } else if (targetFloor !== undefined && sourceFloor === undefined && !explicit.has(sourceId)) {
          floors.set(sourceId, horizontal ? targetFloor : targetFloor + delta);
          changed = true;
        }
      }
    }
  }
  for (const room of variant.rooms) {
    if (!floors.has(room.id))
      floors.set(room.id, 0);
  }
  return floors;
}
function layoutVariant(variant) {
  const entry = defaultEntryRoom(variant);
  const adjacency = buildEdges(variant);
  const floorByRoom = entry ? assignFloors(variant, entry, adjacency) : new Map;
  for (const room of variant.rooms) {
    if (!floorByRoom.has(room.id))
      floorByRoom.set(room.id, 0);
  }
  const solved = solveFloorplan(variant, floorByRoom);
  const warningList = solved.warnings.map((warning) => ({
    code: warning.code,
    roomId: warning.roomId,
    ...warning.requestedRel ? { requestedRel: warning.requestedRel } : {},
    ...warning.placedAt ? { placedAt: warning.placedAt } : {},
    ...warning.requestedAt ? { requestedAt: warning.requestedAt } : {},
    message: warning.message
  }));
  const finalPlacements = solved.rooms;
  const roomPlacements = finalPlacements.sort((a, b) => a.room.id.localeCompare(b.room.id)).map((placement) => {
    const { x, y, w, h, floor } = placement;
    const floorPoints = [
      { x, y },
      { x: x + w, y },
      { x: x + w, y: y + h },
      { x, y: y + h }
    ];
    const floorCorners = floorPoints.map((point) => isoProject(point.x, point.y, floor));
    const topCorners = floorPoints.map((point) => isoProject(point.x, point.y, floor + WALL_HEIGHT));
    return {
      room: placement.room,
      x,
      y,
      w,
      h,
      floor,
      floorCorners,
      topCorners,
      center: isoProject(x + w / 2, y + h / 2, floor + WALL_HEIGHT * 0.25)
    };
  });
  const stairs = stairWedges(variant, solved.rooms);
  const anchors = [];
  for (const roomPlacement of roomPlacements) {
    const anchorsInRoom = variant.anchors.filter((anchor) => anchor.roomId === roomPlacement.room.id);
    const step = 0.55;
    const margin = 0.25;
    const columns = Math.max(1, Math.floor((roomPlacement.w - margin * 2) / step));
    const rows = Math.max(1, Math.floor((roomPlacement.h - margin * 2) / step));
    anchorsInRoom.forEach((anchor, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns) % rows;
      const layer = Math.floor(index / (columns * rows));
      const mode = anchor.placement ?? (anchor.label.toLowerCase().includes("under-stair") || anchor.label.toLowerCase().includes("under stair") ? "under_stair" : "floor");
      let x;
      let y;
      if (mode === "under_stair" && roomPlacement.w > 1.4 && roomPlacement.h > 1.4) {
        const wedge = stairs.find((candidate) => candidate.roomId === roomPlacement.room.id);
        if (wedge) {
          x = wedge.x + wedge.w * (0.25 + index % 2 * 0.5);
          y = wedge.y + wedge.d * (wedge.highAtStart ? 0.7 : 0.7);
        } else {
          x = roomPlacement.x + 0.3 + index % 2 * (roomPlacement.w - 0.6) / 2;
          y = roomPlacement.y + roomPlacement.h - 0.4;
        }
      } else {
        x = roomPlacement.x + margin + column * step + layer * 0.03;
        y = roomPlacement.y + margin + row * step + layer * 0.03;
      }
      x = Math.max(roomPlacement.x + 0.2, Math.min(roomPlacement.x + roomPlacement.w - 0.2, x));
      y = Math.max(roomPlacement.y + 0.2, Math.min(roomPlacement.y + roomPlacement.h - 0.2, y));
      anchors.push({
        anchor,
        roomId: roomPlacement.room.id,
        floor: roomPlacement.floor,
        x,
        y,
        point: isoProject(x, y, roomPlacement.floor)
      });
    });
  }
  anchors.sort((a, b) => a.anchor.id.localeCompare(b.anchor.id));
  const floors = [];
  const seenFloors = new Set;
  for (const floor of variant.floors) {
    if (seenFloors.has(floor.z))
      continue;
    seenFloors.add(floor.z);
    floors.push(floor);
  }
  for (const placement of finalPlacements) {
    if (seenFloors.has(placement.floor))
      continue;
    seenFloors.add(placement.floor);
    floors.push({
      z: placement.floor,
      name: placement.floor < 0 ? `Basement ${Math.abs(placement.floor)}` : `Floor ${placement.floor + 1}`
    });
  }
  floors.sort((a, b) => a.z - b.z);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const placement of roomPlacements) {
    for (const point of [...placement.floorCorners, ...placement.topCorners]) {
      minX = Math.min(minX, point.x);
      minY = Math.min(minY, point.y);
      maxX = Math.max(maxX, point.x);
      maxY = Math.max(maxY, point.y);
    }
  }
  if (!Number.isFinite(minX)) {
    minX = -1;
    minY = -1;
    maxX = 1;
    maxY = 1;
  }
  return {
    rooms: roomPlacements,
    anchors,
    floors,
    warnings: warningList,
    bounds: { minX, minY, maxX, maxY },
    doors: doorOpenings(variant, solved.rooms),
    windows: resolveWindows(variant, solved.rooms),
    wedges: stairs
  };
}

// src/shared/usageFormat.ts
var TOKEN_LOCALE = "en-US";
function finiteNumber(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}
function formatTokenCount(value) {
  const tokens = finiteNumber(value);
  if (tokens === undefined)
    return "?";
  return Math.round(tokens).toLocaleString(TOKEN_LOCALE);
}
function formatCost(cost) {
  if (cost === 0)
    return "0";
  if (Math.abs(cost) < 1e-8)
    return cost.toExponential(2).replace(/\.?0+e/, "e");
  return cost.toLocaleString(TOKEN_LOCALE, { maximumFractionDigits: 8 });
}
function usageHasCost(usage) {
  return finiteNumber(usage?.cost) !== undefined;
}
function formatUsage(usage) {
  const tokens = `${formatTokenCount(usage?.input_tokens)} in / ${formatTokenCount(usage?.output_tokens)} out`;
  const cost = finiteNumber(usage?.cost);
  return cost === undefined ? tokens : `${tokens} · cost ${formatCost(cost)}`;
}

// src/frontend/canvasCompat.ts
function clickCanvasMirrorTab(tabId) {
  try {
    if (typeof document === "undefined")
      return false;
    const buttons = [...document.querySelectorAll("button")].filter((button) => button.getAttribute("data-tab-id") === tabId);
    if (buttons.length === 0)
      return false;
    const mirror = buttons.find((button) => button.hasAttribute("data-mirror-key"));
    const target = mirror ?? buttons[0];
    target?.click();
    return Boolean(target);
  } catch {
    return false;
  }
}
function recoverCanvasDrawerTab(options) {
  try {
    options.activate();
  } catch {}
  window.setTimeout(() => {
    if (options.isDestroyed())
      return;
    if (options.isVisible()) {
      options.refresh(true);
      return;
    }
    if (!clickCanvasMirrorTab(options.tabId))
      return;
    window.setTimeout(() => {
      if (!options.isDestroyed())
        options.refresh(true);
    }, 260);
  }, 180);
}
function scheduleCanvasCloseRefresh(refresh, isDestroyed) {
  window.setTimeout(() => {
    if (!isDestroyed())
      refresh();
  }, 950);
}

// src/core/townLayout.ts
var ROAD_WIDTH = {
  arterial: 0.012,
  collector: 0.008,
  local: 0.0052,
  pedestrian: 0.0042,
  private_drive: 0.0038
};
var RIVER_WIDTH = {
  thin: 0.009,
  medium: 0.017,
  wide: 0.025
};
var STANDARD_LOT_AREA = 0.06 * 0.04;
var EPS = 1e-7;
var BOUNDARY_MARGIN = 0.028;
function roundPointKey(point) {
  return `${point.x.toFixed(5)},${point.y.toFixed(5)}`;
}
function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}
function dedupePoints(points) {
  const result = [];
  for (const point of points) {
    const last = result[result.length - 1];
    if (last && Math.hypot(last.x - point.x, last.y - point.y) < 0.000001)
      continue;
    result.push({ x: roundCoord(point.x), y: roundCoord(point.y) });
  }
  return result;
}
function roundCoord(value) {
  return Math.round(value * 1e6) / 1e6;
}
function pointAlong(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}
function tangentAt(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy) || 1;
  return { x: dx / length, y: dy / length };
}
function normalFor(tangent) {
  return { x: -tangent.y, y: tangent.x };
}
function nearestOnSegment(point, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  let t = lengthSquared > EPS ? ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared : 0;
  t = Math.max(0, Math.min(1, t));
  const nearest = { x: a.x + dx * t, y: a.y + dy * t };
  return {
    point: nearest,
    t,
    distance: Math.hypot(point.x - nearest.x, point.y - nearest.y),
    tangent: tangentAt(a, b)
  };
}
function nearestPointOnPolyline(point, points) {
  let best = {
    point: points[0] ?? { x: point.x, y: point.y },
    tangent: { x: 1, y: 0 },
    distance: Infinity,
    segmentIndex: 0,
    t: 0
  };
  for (let index = 0;index < points.length - 1; index += 1) {
    const candidate = nearestOnSegment(point, points[index], points[index + 1]);
    if (candidate.distance < best.distance) {
      best = {
        point: candidate.point,
        tangent: candidate.tangent,
        distance: candidate.distance,
        segmentIndex: index,
        t: candidate.t
      };
    }
  }
  return best;
}
function extendToMapEdge(points, threshold = 0.14) {
  const clean = dedupePoints(points);
  if (clean.length < 2)
    return clean;
  const first = clean[0];
  const second = clean[1];
  const last = clean[clean.length - 1];
  const beforeLast = clean[clean.length - 2];
  const startDirection = { x: first.x - second.x, y: first.y - second.y };
  const endDirection = { x: last.x - beforeLast.x, y: last.y - beforeLast.y };
  const start = Math.abs(startDirection.x) >= Math.abs(startDirection.y) ? first.x < threshold && startDirection.x < 0 ? { x: 0, y: first.y } : first.x > 1 - threshold && startDirection.x > 0 ? { x: 1, y: first.y } : null : first.y < threshold && startDirection.y < 0 ? { x: first.x, y: 0 } : first.y > 1 - threshold && startDirection.y > 0 ? { x: first.x, y: 1 } : null;
  const end = Math.abs(endDirection.x) >= Math.abs(endDirection.y) ? last.x < threshold && endDirection.x < 0 ? { x: 0, y: last.y } : last.x > 1 - threshold && endDirection.x > 0 ? { x: 1, y: last.y } : null : last.y < threshold && endDirection.y < 0 ? { x: last.x, y: 0 } : last.y > 1 - threshold && endDirection.y > 0 ? { x: last.x, y: 1 } : null;
  return dedupePoints([
    ...start ? [start] : [],
    ...clean,
    ...end ? [end] : []
  ]);
}
function smoothPolyline(points, samples = 7) {
  const clean = dedupePoints(points);
  if (clean.length < 3)
    return clean;
  const result = [];
  for (let index = 0;index < clean.length - 1; index += 1) {
    const p0 = clean[Math.max(0, index - 1)];
    const p1 = clean[index];
    const p2 = clean[index + 1];
    const p3 = clean[Math.min(clean.length - 1, index + 2)];
    for (let step = 0;step < samples; step += 1) {
      const t = step / samples;
      const t2 = t * t;
      const t3 = t2 * t;
      const x = 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y = 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      result.push({ x: clamp01(x), y: clamp01(y) });
    }
  }
  result.push({ ...clean[clean.length - 1] });
  return dedupePoints(result);
}
function samplePolyline(points, step, offset = 0) {
  const samples = [];
  let travelled = 0;
  let next = offset;
  for (let index = 0;index < points.length - 1; index += 1) {
    const a = points[index];
    const b = points[index + 1];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length < EPS)
      continue;
    while (next <= travelled + length) {
      const t = (next - travelled) / length;
      samples.push({
        point: pointAlong(a, b, t),
        tangent: tangentAt(a, b)
      });
      next += step;
    }
    travelled += length;
  }
  return samples;
}
function inferRoadClass(road) {
  if (road.class)
    return road.class;
  const name = road.name.toLowerCase();
  if (/private|estate drive|gated|manor drive/.test(name))
    return "private_drive";
  if (/promenade|arcade|walk|alley|path|boardwalk/.test(name))
    return "pedestrian";
  if (/lane|court|close|mews/.test(name))
    return "local";
  if (/avenue|blvd|boulevard|highway|parkway|pike/.test(name))
    return "arterial";
  if (/road|street|way|drive|bridge/.test(name))
    return "collector";
  return (road.points?.length ?? 0) > 3 ? "arterial" : "collector";
}
function inferKind(location) {
  if (location.kind)
    return location.kind;
  const name = location.name.toLowerCase();
  if (/station|terminal|depot/.test(name))
    return "station";
  if (/bridge|crossing|viaduct/.test(name))
    return "bridge";
  if (/estate|manor|villa|hall\b/.test(name) && location.category === "residential")
    return "estate_compound";
  if (/arena|dome|stadium|coliseum/.test(name))
    return "arena";
  if (/studio|soundstage|stage\b|campus/.test(name))
    return "studio";
  if (/tower|hq|headquarters|flagship/.test(name))
    return "hq_tower";
  if (/park|green|garden|common/.test(name))
    return "park";
  if (/promenade|waterfront|quay|wharf/.test(name))
    return "waterfront";
  if (/hotel|inn|hostel/.test(name))
    return "hotel";
  if (/apartment|flat|residences/.test(name))
    return "apartments";
  if (/dorm|residence hall/.test(name))
    return "dorm";
  if (/market|bazaar|arcade/.test(name))
    return "market";
  if (/bar|nightclub|club|izakaya|lounge|pub/.test(name))
    return "nightlife";
  if (/cafe|coffee|bakery|tea/.test(name))
    return "cafe";
  if (/shop|store|boutique|book|gallery/.test(name))
    return "shop";
  if (/museum|library|gallery|civic|city hall|court/.test(name))
    return "civic";
  if (/school|academy|college/.test(name))
    return "school";
  if (/works|factory|warehouse|yard|foundry|mill/.test(name))
    return "industrial";
  if (/plaza|square/.test(name))
    return "plaza";
  if (location.category === "park")
    return "park";
  if (location.category === "transit")
    return "transit_hub";
  if (location.category === "civic")
    return "civic";
  if (location.category === "industrial")
    return "industrial";
  if (location.category === "residential")
    return "house";
  if (location.category === "leisure")
    return "commercial";
  return "commercial";
}
function inferScale(kind, location) {
  if (location.scale)
    return location.scale;
  switch (kind) {
    case "estate_compound":
      return "estate";
    case "arena":
    case "dome":
    case "concert_hall":
    case "hq_tower":
      return "monumental";
    case "studio":
    case "station":
    case "transit_hub":
    case "hotel":
    case "apartments":
    case "dorm":
    case "market":
    case "park":
    case "waterfront":
      return "large";
    case "civic":
    case "school":
    case "industrial":
    case "plaza":
      return "large";
    default:
      return location.importance === "primary" ? "large" : "medium";
  }
}
function inferPrivacy(kind, location) {
  if (location.privacy)
    return location.privacy;
  if (kind === "estate_compound")
    return "private_gated";
  if (kind === "dorm" || kind === "house")
    return "semi_private";
  return "public";
}
function inferZone(name, locations) {
  const lower = name.toLowerCase();
  if (/hill|heights|crest|ridge|cliff|estate/.test(lower))
    return "hillside";
  if (/entertainment|night|stage|sound|studio|talent|dorm/.test(lower))
    return "entertainment";
  if (/market|arcade|bazaar/.test(lower))
    return "market";
  if (/harbor|river|bay|water|quay|wharf|dock/.test(lower))
    return "waterfront";
  if (/campus|university|school/.test(lower))
    return "campus";
  if (/civic|government|city/.test(lower))
    return "civic";
  if (/industrial|works|yard|depot|foundry/.test(lower))
    return "industrial";
  if (/service|workshop|utility/.test(lower))
    return "service";
  if (/plaza|downtown|center|central/.test(lower))
    return "entertainment";
  if (/old town|residential|row|village|gardens/.test(lower))
    return "residential";
  if (/midtown|high street|main street/.test(lower))
    return "downtown";
  if (/rural|country|farm/.test(lower))
    return "rural";
  if (locations.some((location) => /bar|izakaya|club|arena|dome/.test(location.name.toLowerCase()))) {
    return "entertainment";
  }
  return "mixed";
}
function inferWealth(zone, name, locations) {
  const lower = name.toLowerCase();
  if (zone === "hillside" || /elite|estate|manor|heights|hill|crest/.test(lower) || locations.some((location) => (location.kind ?? inferKind(location)) === "estate_compound")) {
    return "elite";
  }
  if (zone === "industrial")
    return "industrial";
  if (zone === "waterfront" || zone === "market")
    return "upscale";
  if (zone === "service" || zone === "rural")
    return "service";
  if (zone === "civic")
    return "public";
  if (zone === "entertainment" || zone === "downtown" || zone === "campus")
    return "upscale";
  return "mid";
}
var DISTRICT_WASH = {
  downtown: "#2b2520",
  entertainment: "#2b2520",
  residential: "#24221f",
  waterfront: "#1f2628",
  civic: "#24222a",
  industrial: "#222323",
  hillside: "#282c25",
  campus: "#222426",
  market: "#262320",
  service: "#232222",
  rural: "#20251f",
  mixed: "#222426"
};
function inferDistrictZone(def, locations) {
  const zone = def.zone ?? inferZone(def.name, locations);
  const wealth = def.wealth ?? inferWealth(zone, def.name, locations);
  const elevation = def.elevation ?? (zone === "hillside" || wealth === "elite" ? 2 : zone === "residential" || zone === "civic" ? 1 : 0);
  return { zone, wealth, elevation };
}
function scaledPolygon(polygon, center, scale) {
  return polygon.map((point) => ({
    x: center.x + (point.x - center.x) * scale,
    y: center.y + (point.y - center.y) * scale
  }));
}
function polygonSegmentIntersects(a, b, polygon) {
  for (let index = 0;index < polygon.length; index += 1) {
    const c = polygon[index];
    const d = polygon[(index + 1) % polygon.length];
    if (segmentIntersection(a, b, c, d))
      return true;
  }
  return false;
}
function polylineIntersectsPolygon(points, polygon) {
  for (let index = 0;index < points.length - 1; index += 1) {
    const a = points[index];
    const b = points[index + 1];
    if (pointInPolygon(a, polygon) || pointInPolygon(b, polygon))
      return true;
    if (polygonSegmentIntersects(a, b, polygon))
      return true;
  }
  return false;
}
function polygonsIntersect(a, b) {
  const boundsA = polygonBounds(a);
  const boundsB = polygonBounds(b);
  if (boundsA.maxX < boundsB.minX || boundsB.maxX < boundsA.minX || boundsA.maxY < boundsB.minY || boundsB.maxY < boundsA.minY) {
    return false;
  }
  if (a.some((point) => pointInPolygon(point, b)) || b.some((point) => pointInPolygon(point, a))) {
    return true;
  }
  for (let i = 0;i < a.length; i += 1) {
    const a1 = a[i];
    const a2 = a[(i + 1) % a.length];
    for (let j = 0;j < b.length; j += 1) {
      if (segmentIntersection(a1, a2, b[j], b[(j + 1) % b.length]))
        return true;
    }
  }
  return false;
}
function orientedRect(center, angle, width, depth) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const transform = (lx, ly) => ({
    x: center.x + lx * cos - ly * sin,
    y: center.y + lx * sin + ly * cos
  });
  return [
    transform(-width / 2, -depth / 2),
    transform(width / 2, -depth / 2),
    transform(width / 2, depth / 2),
    transform(-width / 2, depth / 2)
  ];
}
function polygonRadius(points) {
  const center = polygonCentroid(points);
  return points.reduce((max, point) => Math.max(max, Math.hypot(point.x - center.x, point.y - center.y)), 0);
}
function nearestEdge(point, edges, filter) {
  let best = null;
  for (const edge of edges) {
    if (edge.points.length < 2)
      continue;
    if (filter && !filter(edge))
      continue;
    const nearest = nearestPointOnPolyline(point, edge.points);
    if (!best || nearest.distance < best.distance) {
      best = { edge, nearest, distance: nearest.distance };
    }
  }
  return best;
}
function edgeIntersectsDistrict(edge, polygon) {
  return polylineIntersectsPolygon(edge.points, polygon);
}
function componentsOf(nodes, edges) {
  const adjacency = new Map;
  for (const node of nodes)
    adjacency.set(node.id, []);
  for (const edge of edges) {
    const chain = edge.nodeIds.length >= 2 ? edge.nodeIds : [edge.from, edge.to];
    for (let index = 0;index < chain.length - 1; index += 1) {
      const from = chain[index];
      const to = chain[index + 1];
      if (!adjacency.has(from) || !adjacency.has(to))
        continue;
      adjacency.get(from).push(to);
      adjacency.get(to).push(from);
    }
  }
  const seen = new Set;
  const components = [];
  for (const node of nodes) {
    if (seen.has(node.id))
      continue;
    const queue = [node.id];
    const component = [];
    seen.add(node.id);
    while (queue.length > 0) {
      const current = queue.shift();
      component.push(current);
      for (const next of adjacency.get(current)) {
        if (seen.has(next))
          continue;
        seen.add(next);
        queue.push(next);
      }
    }
    components.push(component);
  }
  return components;
}
function reachableFrom(start, edges, nodes) {
  const adjacency = new Map;
  for (const node of nodes)
    adjacency.set(node.id, []);
  for (const edge of edges) {
    const chain = edge.nodeIds.length >= 2 ? edge.nodeIds : [edge.from, edge.to];
    for (let index = 0;index < chain.length - 1; index += 1) {
      const from = chain[index];
      const to = chain[index + 1];
      adjacency.get(from)?.push(to);
      adjacency.get(to)?.push(from);
    }
  }
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length > 0) {
    const current = queue.shift();
    for (const next of adjacency.get(current) ?? []) {
      if (seen.has(next))
        continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return seen;
}
function inferMainNode(world, nodes, preferred) {
  if (nodes.length === 0)
    return "";
  const candidates = [];
  if (preferred)
    candidates.push(preferred);
  const transit = world.locations.find((location) => location.category === "transit" || location.importance === "primary");
  if (transit)
    candidates.push(transit);
  const primary = world.locations.find((location) => location.importance === "primary");
  if (primary)
    candidates.push(primary);
  candidates.push({ x: 0.5, y: 0.5 });
  let best = nodes[0];
  let bestDistance = Infinity;
  for (const candidate of candidates) {
    for (const node of nodes) {
      const distance = Math.hypot(node.point.x - candidate.x, node.point.y - candidate.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = node;
      }
    }
  }
  return best.id;
}
function buildTownGraph(world, options = {}) {
  const nodes = [];
  const nodeById = new Map;
  const nodeByKey = new Map;
  const authoredNodes = new Map;
  for (const node of world.roadNodes ?? [])
    authoredNodes.set(node.id, node);
  const addNode = (point, options = {}) => {
    const key = roundPointKey(point);
    const existingId = options.id && nodeById.has(options.id) ? options.id : nodeByKey.get(key);
    if (existingId) {
      const existing = nodeById.get(existingId);
      if (options.authored && !existing.authored) {
        existing.authored = true;
        existing.kind = options.kind ?? existing.kind;
        nodeByKey.set(key, existing.id);
      }
      return existing;
    }
    const id = options.id ?? `auto_node_${String(nodes.length + 1).padStart(3, "0")}`;
    const node = {
      id,
      point: { x: roundCoord(point.x), y: roundCoord(point.y) },
      kind: options.kind ?? "junction",
      authored: options.authored ?? false,
      generated: options.generated ?? !(options.authored ?? false)
    };
    nodes.push(node);
    nodeById.set(id, node);
    nodeByKey.set(key, id);
    return node;
  };
  for (const authored of world.roadNodes ?? []) {
    addNode({ x: authored.x, y: authored.y }, {
      id: authored.id,
      kind: authored.kind,
      authored: true
    });
  }
  const rawPaths = [];
  for (const road of world.roads) {
    if (road.nodeIds && road.nodeIds.length >= 2) {
      const points = road.nodeIds.map((nodeId) => authoredNodes.get(nodeId)).filter((node) => Boolean(node)).map((node) => ({ x: node.x, y: node.y }));
      if (points.length >= 2) {
        rawPaths.push({
          roadId: road.id,
          name: road.name,
          roadClass: inferRoadClass(road),
          points,
          nodeIds: road.nodeIds
        });
        continue;
      }
    }
    if (road.points && road.points.length >= 2) {
      rawPaths.push({
        roadId: road.id,
        name: road.name,
        roadClass: inferRoadClass(road),
        points: dedupePoints(road.points)
      });
    }
  }
  for (const path of rawPaths) {
    path.points.forEach((point, index) => {
      const authoredId = path.nodeIds?.[index];
      const authored = authoredId ? authoredNodes.get(authoredId) : undefined;
      addNode(point, {
        id: authored ? authored.id : undefined,
        kind: authored?.kind,
        authored: Boolean(authored)
      });
    });
  }
  const segments = [];
  rawPaths.forEach((path, pathIndex) => {
    for (let segmentIndex = 0;segmentIndex < path.points.length - 1; segmentIndex += 1) {
      segments.push({
        pathIndex,
        segmentIndex,
        a: path.points[segmentIndex],
        b: path.points[segmentIndex + 1],
        splits: [
          { t: 0, point: path.points[segmentIndex] },
          { t: 1, point: path.points[segmentIndex + 1] }
        ]
      });
    }
  });
  for (let i = 0;i < segments.length; i += 1) {
    const first = segments[i];
    for (let j = i + 1;j < segments.length; j += 1) {
      const second = segments[j];
      if (first.pathIndex === second.pathIndex)
        continue;
      const hit = segmentIntersection(first.a, first.b, second.a, second.b);
      if (!hit)
        continue;
      const firstT = nearestOnSegment(hit, first.a, first.b).t;
      const secondT = nearestOnSegment(hit, second.a, second.b).t;
      first.splits.push({ t: firstT, point: hit });
      second.splits.push({ t: secondT, point: hit });
    }
  }
  const edges = [];
  const edgeIds = new Set;
  const pathFirstNode = new Map;
  const pathLastNode = new Map;
  let edgeCounter = 0;
  for (const segment of segments) {
    const path = rawPaths[segment.pathIndex];
    const splits = [...segment.splits].sort((a, b) => a.t - b.t);
    const unique = [];
    for (const split of splits) {
      if (unique.length > 0 && Math.abs(split.t - unique[unique.length - 1].t) < 0.000001)
        continue;
      unique.push(split);
    }
    for (let index = 0;index < unique.length - 1; index += 1) {
      const start = unique[index];
      const end = unique[index + 1];
      if (Math.hypot(end.point.x - start.point.x, end.point.y - start.point.y) < 0.000001)
        continue;
      const startId = index === 0 ? path.nodeIds?.[segment.segmentIndex] : undefined;
      const endId = index === unique.length - 2 ? path.nodeIds?.[segment.segmentIndex + 1] : undefined;
      const from = addNode(start.point, {
        authored: Boolean(startId && authoredNodes.has(startId)),
        id: startId,
        kind: startId ? authoredNodes.get(startId)?.kind : undefined
      });
      const to = addNode(end.point, {
        authored: Boolean(endId && authoredNodes.has(endId)),
        id: endId,
        kind: endId ? authoredNodes.get(endId)?.kind : undefined
      });
      if (from.id === to.id)
        continue;
      let id = `${path.roadId}__${edgeCounter}`;
      while (edgeIds.has(id)) {
        edgeCounter += 1;
        id = `${path.roadId}__${edgeCounter}`;
      }
      edgeCounter += 1;
      edgeIds.add(id);
      edges.push({
        id,
        name: path.name,
        roadId: path.roadId,
        roadClass: path.roadClass,
        points: [from.point, to.point],
        nodeIds: [from.id, to.id],
        from: from.id,
        to: to.id,
        generated: false,
        access: false
      });
      if (index === 0)
        pathFirstNode.set(segment.pathIndex, from.id);
      if (index === unique.length - 2)
        pathLastNode.set(segment.pathIndex, to.id);
    }
  }
  const connectorEdgeIds = [];
  const injectedEdges = [];
  const addConnector = (fromNode, toNode, reason, name, roadClass, roadId) => {
    const midpoint = { x: (fromNode.point.x + toNode.point.x) / 2, y: (fromNode.point.y + toNode.point.y) / 2 };
    const bendA = { x: toNode.point.x, y: fromNode.point.y };
    const bendB = { x: fromNode.point.x, y: toNode.point.y };
    const bend = Math.hypot(bendA.x - midpoint.x, bendA.y - midpoint.y) < Math.hypot(bendB.x - midpoint.x, bendB.y - midpoint.y) ? bendA : bendB;
    const bendNode = addNode(bend, { generated: true, kind: "junction" });
    const bendIsEndpoint = bendNode.id === fromNode.id || bendNode.id === toNode.id;
    const routePoints = bendIsEndpoint ? [fromNode.point, toNode.point] : [fromNode.point, bendNode.point, toNode.point];
    const routeNodeIds = bendIsEndpoint ? [fromNode.id, toNode.id] : [fromNode.id, bendNode.id, toNode.id];
    const id = roadId ?? `${reason}_road_${injectedEdges.length + 1}`;
    const edgeId = `${reason}_edge_${injectedEdges.length + 1}`;
    const edge = {
      id: edgeId,
      name,
      roadId: id,
      roadClass,
      points: routePoints,
      nodeIds: routeNodeIds,
      from: fromNode.id,
      to: toNode.id,
      generated: true,
      generatedReason: reason,
      access: false
    };
    edges.push(edge);
    injectedEdges.push(edge);
    connectorEdgeIds.push(edge.id);
    return edge;
  };
  let components = componentsOf(nodes, edges);
  const mainSeed = inferMainNode(world, nodes);
  let guard = 0;
  while (components.length > 1 && guard < 64) {
    guard += 1;
    const mainComponent = components.find((component) => component.includes(mainSeed)) ?? components[0];
    const mainSet = new Set(mainComponent);
    let best = null;
    for (const component of components) {
      if (component === mainComponent)
        continue;
      const otherSet = new Set(component);
      for (const node of nodes) {
        if (!mainSet.has(node.id))
          continue;
        for (const otherId of otherSet) {
          const other = nodeById.get(otherId);
          const distance = Math.hypot(node.point.x - other.point.x, node.point.y - other.point.y);
          if (!best || distance < best.distance) {
            best = { a: node, b: other, distance, otherComponent: component };
          }
        }
      }
    }
    if (!best)
      break;
    addConnector(best.a, best.b, "component", "Town Connector", "collector");
    components = componentsOf(nodes, edges);
  }
  const districtNodeIds = {};
  let districtCounter = 0;
  for (const district of world.districts) {
    if (district.polygon.length < 3)
      continue;
    const centroid = polygonCentroid(district.polygon);
    const inside = nodes.find((node) => pointInPolygon(node.point, district.polygon));
    const onRoad = edges.find((edge) => edgeIntersectsDistrict(edge, district.polygon));
    const anchorNode = inside ?? nodes.find((node) => nodeById.has(node.id));
    if (inside) {
      districtNodeIds[district.id] = inside.id;
      continue;
    }
    if (onRoad) {
      const midpoint = pointAlong(onRoad.points[0], onRoad.points[onRoad.points.length - 1], 0.5);
      if (pointInPolygon(midpoint, district.polygon)) {
        districtNodeIds[district.id] = onRoad.from;
        continue;
      }
    }
    districtCounter += 1;
    const centerNode = addNode(centroid, {
      id: `district_${district.id}_${districtCounter}`,
      kind: "junction",
      generated: true
    });
    districtNodeIds[district.id] = centerNode.id;
    if (anchorNode) {
      addConnector(centerNode, anchorNode, "district", "District Lane", "local", `district_road_${districtCounter}`);
    }
  }
  if (nodes.length === 0) {
    const center = addNode({ x: 0.5, y: 0.5 }, { id: "auto_center", generated: true });
    districtNodeIds[world.districts[0]?.id ?? "district"] = center.id;
  }
  const degree = new Map;
  for (const edge of edges) {
    if (edge.access)
      continue;
    degree.set(edge.from, (degree.get(edge.from) ?? 0) + 1);
    degree.set(edge.to, (degree.get(edge.to) ?? 0) + 1);
  }
  const leaves = nodes.filter((node) => (degree.get(node.id) ?? 0) === 1).filter((node) => node.kind !== "gate" && node.kind !== "edge" && node.point.x > BOUNDARY_MARGIN && node.point.y > BOUNDARY_MARGIN && node.point.x < 1 - BOUNDARY_MARGIN && node.point.y < 1 - BOUNDARY_MARGIN).sort((a, b) => a.id.localeCompare(b.id));
  for (const leaf of leaves) {
    if ((degree.get(leaf.id) ?? 0) !== 1)
      continue;
    const neighborIds = new Set;
    for (const edge of edges) {
      if (edge.access)
        continue;
      if (edge.from === leaf.id)
        neighborIds.add(edge.to);
      if (edge.to === leaf.id)
        neighborIds.add(edge.from);
    }
    const target = nodes.filter((node) => node.id !== leaf.id && !neighborIds.has(node.id)).map((node) => ({
      node,
      distance: Math.hypot(node.point.x - leaf.point.x, node.point.y - leaf.point.y)
    })).sort((a, b) => a.distance - b.distance)[0];
    if (!target || target.distance < 0.025)
      continue;
    addConnector(leaf, target.node, "deadend", "Link Lane", "local");
    degree.set(leaf.id, (degree.get(leaf.id) ?? 0) + 1);
    degree.set(target.node.id, (degree.get(target.node.id) ?? 0) + 1);
  }
  const locationAccess = {};
  if (options.includeAccess !== false) {
    for (const location of world.locations) {
      const parcel = options.locationParcels?.[location.id];
      const anchor = options.locationAnchors?.[location.id] ?? { x: location.x, y: location.y };
      const kind = inferKind(location);
      const privacy = inferPrivacy(kind, location);
      const isEstate = kind === "estate_compound" || privacy === "private_gated";
      let gatePoint = anchor;
      if (parcel) {
        gatePoint = parcel.frontage;
      }
      const nearest = nearestEdge(gatePoint, edges, (edge) => !edge.access);
      let node = null;
      let edgeId = null;
      const existingNode = nearest ? nodes.find((candidate) => Math.hypot(candidate.point.x - gatePoint.x, candidate.point.y - gatePoint.y) < 0.004) : undefined;
      if (existingNode) {
        node = existingNode;
      } else if (nearest) {
        const nodeId = `site_${location.id}`;
        node = addNode(gatePoint, {
          id: nodeId,
          kind: isEstate ? "gate" : "junction",
          generated: true
        });
        const target = nodeById.get(nearest.edge.from);
        const targetPoint = nearest.nearest.point;
        const bend = { x: targetPoint.x, y: gatePoint.y };
        const points = Math.hypot(bend.x - targetPoint.x, bend.y - targetPoint.y) > 0.01 && Math.hypot(bend.x - gatePoint.x, bend.y - gatePoint.y) > 0.0001 ? [target.point, targetPoint, bend, gatePoint] : [target.point, targetPoint, gatePoint];
        const id = isEstate ? `private_drive_${location.id}` : `access_${location.id}`;
        const edge = {
          id: `access_edge_${location.id}`,
          name: isEstate ? "Private drive" : "Access lane",
          roadId: id,
          roadClass: isEstate ? "private_drive" : "local",
          points,
          nodeIds: [target.id, node.id],
          from: target.id,
          to: node.id,
          generated: true,
          generatedReason: "access",
          access: true,
          locationId: location.id
        };
        edges.push(edge);
        edgeId = edge.id;
      }
      locationAccess[location.id] = {
        locationId: location.id,
        nodeId: node?.id ?? null,
        edgeId,
        roadId: nearest?.edge.roadId ?? null,
        parcelId: parcel?.id ?? null,
        gatePoint,
        privacy,
        privateDrive: isEstate
      };
    }
  }
  const finalComponents = componentsOf(nodes, edges);
  const adjacency = {};
  for (const node of nodes)
    adjacency[node.id] = [];
  for (const edge of edges) {
    const chain = edge.nodeIds.length >= 2 ? edge.nodeIds : [edge.from, edge.to];
    for (let index = 0;index < chain.length - 1; index += 1) {
      const from = chain[index];
      const to = chain[index + 1];
      if (!adjacency[from] || !adjacency[to])
        continue;
      adjacency[from].push(to);
      adjacency[to].push(from);
    }
  }
  const mainNodeId = inferMainNode(world, nodes);
  const reachable = reachableFrom(mainNodeId, edges, nodes);
  const unreachableLocationIds = world.locations.filter((location) => {
    const access = locationAccess[location.id];
    return access?.nodeId ? !reachable.has(access.nodeId) : true;
  }).map((location) => location.id);
  const unreachableDistrictIds = world.districts.filter((district) => {
    const nodeId = districtNodeIds[district.id];
    return nodeId ? !reachable.has(nodeId) : true;
  }).map((district) => district.id);
  const graph = {
    nodes,
    edges,
    mainNodeId,
    components: finalComponents,
    connected: finalComponents.length === 1,
    adjacency,
    connectorEdgeIds,
    unreachableLocationIds,
    unreachableDistrictIds
  };
  return {
    graph,
    edges,
    nodes,
    injected: injectedEdges,
    districtNodeIds,
    locationAccess
  };
}
function buildDistricts(world) {
  const districts = [];
  const sorted = [...world.districts].sort((a, b) => polygonArea(b.polygon) - polygonArea(a.polygon));
  for (const district of sorted) {
    if (district.polygon.length < 3)
      continue;
    const locations = world.locations.filter((location) => location.districtId === district.id);
    const inferred = inferDistrictZone(district, locations);
    const centroid = polygonCentroid(district.polygon);
    const polygon = district.polygon;
    const bounds = polygonBounds(polygon);
    const contourRings = inferred.elevation > 0 ? [0.88, 0.7, 0.52, 0.34].map((scale) => scaledPolygon(polygon, centroid, scale)) : [];
    const adjacency = (district.adjacency ?? []).filter((id) => id !== district.id);
    districts.push({
      id: district.id,
      name: district.name,
      polygon,
      centroid,
      bounds,
      area: polygonArea(polygon),
      zone: inferred.zone,
      wealth: inferred.wealth,
      elevation: inferred.elevation,
      adjacency,
      wash: DISTRICT_WASH[inferred.zone],
      contourRings,
      labelPoint: centroid
    });
  }
  for (const district of districts) {
    if (district.adjacency.length > 0)
      continue;
    const nearest = districts.filter((other) => other.id !== district.id).sort((a, b) => Math.hypot(a.centroid.x - district.centroid.x, a.centroid.y - district.centroid.y) - Math.hypot(b.centroid.x - district.centroid.x, b.centroid.y - district.centroid.y)).slice(0, 3).map((other) => other.id);
    district.adjacency = nearest;
  }
  return districts;
}
function buildRivers(world) {
  return world.rivers.map((river) => {
    const rawPoints = extendToMapEdge(river.points);
    return {
      id: river.id,
      name: river.name,
      width: river.width,
      halfWidth: (RIVER_WIDTH[river.width] ?? RIVER_WIDTH.medium) / 2,
      rawPoints,
      points: smoothPolyline(rawPoints, 8),
      waterfront: "#253128"
    };
  });
}
function buildRails(world) {
  return world.transitLines.map((line) => {
    const points = smoothPolyline(extendToMapEdge(line.points), 8);
    const ties = samplePolyline(points, 0.022).map((sample) => ({
      point: sample.point,
      angle: Math.atan2(sample.tangent.y, sample.tangent.x)
    }));
    return { id: line.id, name: line.name, points, ties };
  });
}
function buildParks(world) {
  return world.parks.map((park, parkIndex) => {
    const bounds = polygonBounds(park.polygon);
    const centroid = polygonCentroid(park.polygon);
    const rng = mulberry32(hashString(`${world.id}:park:${park.id}:${parkIndex}`));
    const trees = [];
    const width = bounds.maxX - bounds.minX;
    const height = bounds.maxY - bounds.minY;
    for (let attempt = 0;attempt < 24 && trees.length < 7; attempt += 1) {
      const point = {
        x: bounds.minX + width * (0.16 + rng() * 0.68),
        y: bounds.minY + height * (0.18 + rng() * 0.64)
      };
      if (!pointInPolygon(point, park.polygon))
        continue;
      if (trees.some((tree) => Math.hypot(tree.point.x - point.x, tree.point.y - point.y) < 0.02))
        continue;
      trees.push({ point, radius: 0.006 + rng() * 0.004 });
    }
    const paths = [];
    const pathY = centroid.y + height * 0.08 * Math.sin(parkIndex + 0.4);
    const pathPoints = [
      { x: centroid.x - width * 0.34, y: pathY },
      { x: centroid.x - width * 0.12, y: pathY + height * 0.1 },
      { x: centroid.x + width * 0.12, y: pathY - height * 0.08 },
      { x: centroid.x + width * 0.34, y: pathY + height * 0.04 }
    ].map((point) => {
      if (pointInPolygon(point, park.polygon))
        return point;
      return {
        x: centroid.x + (point.x - centroid.x) * 0.55,
        y: centroid.y + (point.y - centroid.y) * 0.55
      };
    });
    paths.push(pathPoints);
    const pondCenter = {
      x: centroid.x + width * 0.18,
      y: centroid.y - height * 0.14
    };
    const pond = width > 0.07 && height > 0.06 && pointInPolygon(pondCenter, park.polygon) ? { center: pondCenter, rx: Math.min(width, height) * 0.14, ry: Math.min(width, height) * 0.09 } : undefined;
    const fountainCenter = {
      x: centroid.x - width * 0.14,
      y: centroid.y + height * 0.12
    };
    const fountain = !pond && width > 0.05 && height > 0.04 && pointInPolygon(fountainCenter, park.polygon) ? { center: fountainCenter, radius: Math.min(width, height) * 0.08 } : undefined;
    return {
      id: park.id,
      name: park.name,
      polygon: park.polygon,
      centroid,
      bounds,
      paths,
      pond,
      fountain,
      trees
    };
  });
}
function buildBridges(world, edges, rivers, rails, railLines) {
  const bridges = [];
  const keys = new Set;
  const addBridge = (kind, point, angle, roadClass, roadId, span) => {
    const key = `${kind}:${point.x.toFixed(4)}:${point.y.toFixed(4)}`;
    if (keys.has(key))
      return;
    keys.add(key);
    bridges.push({
      id: `bridge_${kind}_${bridges.length + 1}`,
      kind,
      point,
      angle,
      roadClass,
      roadId,
      span
    });
  };
  for (const edge of edges) {
    if (edge.access)
      continue;
    for (const river of rivers) {
      const span = river.halfWidth * 2 + 0.018;
      for (let a = 0;a < edge.points.length - 1; a += 1) {
        for (let b = 0;b < river.points.length - 1; b += 1) {
          const hit = segmentIntersection(edge.points[a], edge.points[a + 1], river.points[b], river.points[b + 1]);
          if (!hit)
            continue;
          addBridge("road", hit, Math.atan2(edge.points[a + 1].y - edge.points[a].y, edge.points[a + 1].x - edge.points[a].x), edge.roadClass, edge.roadId, span);
        }
      }
    }
  }
  railLines.forEach((line, index) => {
    const rail = rails[index];
    if (!rail)
      return;
    for (const river of rivers) {
      const span = river.halfWidth * 2 + 0.016;
      for (let a = 0;a < rail.points.length - 1; a += 1) {
        for (let b = 0;b < river.points.length - 1; b += 1) {
          const hit = segmentIntersection(rail.points[a], rail.points[a + 1], river.points[b], river.points[b + 1]);
          if (!hit)
            continue;
          addBridge("rail", hit, Math.atan2(rail.points[a + 1].y - rail.points[a].y, rail.points[a + 1].x - rail.points[a].x), "collector", line.id, span);
        }
      }
    }
  });
  return bridges;
}
function parcelDims(kind, scale) {
  switch (kind) {
    case "estate_compound":
      return scale === "monumental" ? { width: 0.15, depth: 0.1 } : { width: 0.13, depth: 0.086 };
    case "arena":
    case "dome":
    case "concert_hall": {
      const factor = scale === "large" ? 0.82 : scale === "medium" ? 0.68 : 1;
      return { width: 0.108 * factor, depth: 0.098 * factor };
    }
    case "hq_tower": {
      const factor = scale === "large" ? 0.84 : scale === "medium" ? 0.7 : 1;
      return { width: 0.09 * factor, depth: 0.07 * factor };
    }
    case "studio": {
      const factor = scale === "large" ? 0.9 : scale === "medium" ? 0.72 : 1;
      return { width: 0.112 * factor, depth: 0.068 * factor };
    }
    case "station":
    case "transit_hub": {
      const factor = scale === "large" ? 0.9 : scale === "medium" ? 0.74 : 1;
      return { width: 0.1 * factor, depth: 0.034 * factor };
    }
    case "commercial":
    case "market":
    case "nightlife": {
      const factor = scale === "large" ? 1.1 : scale === "small" ? 0.78 : scale === "medium" ? 0.94 : 1;
      return { width: 0.07 * factor, depth: 0.047 * factor };
    }
    case "hotel":
    case "apartments":
    case "dorm": {
      const factor = scale === "large" ? 1.05 : scale === "small" ? 0.78 : 0.9;
      return { width: 0.085 * factor, depth: 0.06 * factor };
    }
    case "waterfront": {
      const factor = scale === "large" ? 1.05 : scale === "small" ? 0.74 : 0.9;
      return { width: 0.1 * factor, depth: 0.055 * factor };
    }
    default: {
      const factor = scale === "monumental" ? 1.7 : scale === "large" ? 1.38 : scale === "medium" ? 1 : scale === "small" ? 0.74 : 1;
      return { width: 0.06 * factor, depth: 0.04 * factor };
    }
  }
}
function locationDistrict(location, districts) {
  if (location.districtId) {
    const contained = districts.find((district) => district.id === location.districtId);
    if (contained)
      return contained;
  }
  const inside = districts.find((district) => pointInPolygon(location, district.polygon));
  if (inside)
    return inside;
  return [...districts].sort((a, b) => Math.hypot(a.centroid.x - location.x, a.centroid.y - location.y) - Math.hypot(b.centroid.x - location.x, b.centroid.y - location.y))[0] ?? null;
}
function parcelMaker(center, angle, width, depth) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const toWorld = (lx, ly) => ({
    x: center.x + lx * cos - ly * sin,
    y: center.y + lx * sin + ly * cos
  });
  const parts = [];
  const make = {
    rect(role, lx, ly, partWidth, partDepth, strokeOnly = false) {
      const partCenter = toWorld(lx, ly);
      parts.push({
        role,
        shape: "polygon",
        points: orientedRect(partCenter, angle, partWidth, partDepth),
        closed: true,
        strokeOnly,
        strokeWidth: strokeOnly ? 1.4 : undefined
      });
    },
    ellipse(role, lx, ly, rx, ry, strokeOnly = false) {
      parts.push({
        role,
        shape: "ellipse",
        center: toWorld(lx, ly),
        rx,
        ry,
        strokeOnly,
        strokeWidth: strokeOnly ? 1.4 : undefined
      });
    },
    line(role, points, closed = false) {
      parts.push({
        role,
        shape: "line",
        points: points.map(([lx, ly]) => toWorld(lx, ly)),
        closed,
        strokeOnly: true,
        strokeWidth: 1.2
      });
    },
    polygonOctagon(points) {
      parts.push({
        role: "roof",
        shape: "polygon",
        points,
        closed: true,
        strokeOnly: false
      });
    }
  };
  Object.defineProperty(make, "parts", { value: parts, enumerable: false });
  return make;
}
function partsOf(maker) {
  return maker.parts;
}
function buildParcelParts(kind, width, depth, seed, estate) {
  const rng = mulberry32(seed);
  const maker = parcelMaker({ x: 0, y: 0 }, 0, width, depth);
  const halfW = width / 2;
  const halfD = depth / 2;
  const front = -halfD;
  const role = (name) => name;
  if (kind === "filler") {
    maker.rect(role("roof"), 0, 0.002, width * 0.92, depth * 0.86);
    maker.rect(role("roof-accent"), width * 0.2, 0.002, width * 0.24, depth * 0.3);
    return partsOf(maker);
  }
  switch (kind) {
    case "hq_tower": {
      maker.rect(role("plaza"), 0, -halfD * 0.38, width * 0.92, depth * 0.56);
      maker.rect(role("roof"), 0.01, halfD * 0.16, width * 0.52, depth * 0.62);
      maker.rect(role("roof-accent"), -width * 0.22, halfD * 0.18, width * 0.28, depth * 0.42);
      maker.rect(role("roof-accent"), width * 0.16, halfD * 0.28, width * 0.24, depth * 0.22);
      maker.rect(role("canopy"), 0, -halfD * 0.18, width * 0.34, depth * 0.08);
      maker.rect(role("garden"), -width * 0.34, -halfD * 0.42, width * 0.2, depth * 0.16);
      maker.line(role("dropoff"), [
        [-width * 0.42, -halfD * 0.54],
        [-width * 0.2, -halfD * 0.38],
        [width * 0.16, -halfD * 0.38],
        [width * 0.4, -halfD * 0.56]
      ]);
      break;
    }
    case "arena":
    case "dome":
    case "concert_hall": {
      const radius = Math.min(width, depth) * 0.42;
      const octagon = Array.from({ length: 8 }, (_, index) => {
        const angle = Math.PI / 8 + index * Math.PI / 4;
        return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius + depth * 0.04 };
      });
      maker.rect(role("apron"), 0, -halfD * 0.42, width * 0.94, depth * 0.4);
      maker.line(role("rib"), []);
      maker.polygonOctagon(octagon);
      for (let index = 0;index < 8; index += 1) {
        const angle = index * Math.PI / 4;
        maker.line(role("rib"), [
          [Math.cos(angle) * radius * 0.18, Math.sin(angle) * radius * 0.18 + depth * 0.04],
          [Math.cos(angle) * radius * 0.94, Math.sin(angle) * radius * 0.94 + depth * 0.04]
        ]);
      }
      maker.ellipse(role("dropoff-loop"), 0, -halfD * 0.62, width * 0.38, depth * 0.1, true);
      maker.ellipse(role("fountain"), -width * 0.3, -halfD * 0.48, width * 0.05, width * 0.05);
      break;
    }
    case "studio": {
      maker.rect(role("apron"), 0, -halfD * 0.42, width * 0.94, depth * 0.28);
      maker.rect(role("roof"), -width * 0.1, halfD * 0.12, width * 0.58, depth * 0.46);
      maker.rect(role("roof-accent"), width * 0.3, halfD * 0.06, width * 0.26, depth * 0.34);
      maker.rect(role("roof-accent"), -width * 0.32, halfD * 0.18, width * 0.18, depth * 0.28);
      for (let index = 0;index < 3; index += 1) {
        maker.rect(role("loading-bay"), -width * 0.3 + index * width * 0.16, -halfD * 0.32, width * 0.11, depth * 0.12);
      }
      maker.line(role("backlot-yard"), [
        [width * 0.16, halfD * 0.34],
        [width * 0.22, halfD * 0.36],
        [width * 0.25, -halfD * 0.16],
        [width * 0.18, -halfD * 0.2]
      ], true);
      maker.rect(role("gatehouse"), -halfW * 0.86, -halfD * 0.36, width * 0.1, depth * 0.14);
      break;
    }
    case "estate_compound": {
      maker.rect(role("estate-wall"), 0, 0, width * 0.98, depth * 0.97, true);
      maker.rect(role("gatehouse"), 0, front + depth * 0.07, width * 0.12, depth * 0.12);
      maker.line(role("drive"), [
        [0, front + depth * 0.1],
        [-width * 0.1, -halfD * 0.22],
        [width * 0.08, -halfD * 0.1],
        [0, -halfD * 0.04]
      ]);
      maker.ellipse(role("motor-court"), 0, -halfD * 0.02, width * 0.17, depth * 0.09);
      maker.rect(role("mansion"), 0, depth * 0.2, width * 0.38, depth * 0.26);
      maker.rect(role("wing"), -width * 0.27, depth * 0.17, width * 0.18, depth * 0.2);
      maker.rect(role("wing"), width * 0.27, depth * 0.17, width * 0.18, depth * 0.2);
      maker.rect(role("wing"), 0, depth * 0.32, width * 0.22, depth * 0.12);
      maker.rect(role("terrace"), 0, depth * 0.02, width * 0.2, depth * 0.08);
      maker.ellipse(role("garden"), -width * 0.34, -halfD * 0.05, width * 0.12, depth * 0.2);
      maker.ellipse(role("garden"), width * 0.34, -halfD * 0.02, width * 0.11, depth * 0.18);
      maker.rect(role("pool"), width * 0.26, -halfD * 0.32, width * 0.2, depth * 0.1);
      maker.rect(role("outbuilding"), -width * 0.36, depth * 0.32, width * 0.16, depth * 0.15);
      maker.rect(role("outbuilding"), width * 0.35, depth * 0.32, width * 0.13, depth * 0.12);
      maker.ellipse(role("helipad"), -width * 0.28, depth * 0.1, width * 0.07, width * 0.07, true);
      maker.line(role("hedge"), [
        [-halfW * 0.9, halfD * 0.66],
        [halfW * 0.9, halfD * 0.66]
      ]);
      if (estate)
        maker.rect(role("motif"), -width * 0.31, depth * 0.31, width * 0.08, depth * 0.08);
      break;
    }
    case "commercial":
    case "market":
    case "nightlife": {
      maker.rect(role("plaza"), 0, -halfD * 0.55, width * 0.94, depth * 0.3);
      maker.rect(role("arcade"), 0, -halfD * 0.16, width * 0.84, depth * 0.16);
      const lotCount = kind === "market" ? 4 : 3;
      for (let index = 0;index < lotCount; index += 1) {
        const sideLeft = index % 2 === 0;
        const row = Math.floor(index / 2);
        const lotWidth = width * (0.22 + index % 3 * 0.035);
        maker.rect(role("shop"), sideLeft ? -width * 0.28 + row * width * 0.04 : width * 0.29 - row * width * 0.03, halfD * 0.26 + row * depth * 0.12, lotWidth, depth * 0.26);
      }
      maker.ellipse(role("pocket-plaza"), -width * 0.36, -halfD * 0.5, width * 0.1, depth * 0.11);
      maker.ellipse(role("pocket-plaza"), width * 0.37, -halfD * 0.5, width * 0.08, depth * 0.1);
      if (kind === "nightlife") {
        maker.rect(role("lamp"), -width * 0.14, -halfD * 0.18, width * 0.035, depth * 0.035);
        maker.rect(role("lamp"), width * 0.12, -halfD * 0.18, width * 0.035, depth * 0.035);
      } else {
        maker.rect(role("awning"), -width * 0.2, -halfD * 0.22, width * 0.26, depth * 0.06);
      }
      break;
    }
    case "station":
    case "transit_hub": {
      maker.rect(role("platform"), 0, 0, width * 0.94, depth * 0.3);
      maker.rect(role("canopy"), 0, 0, width * 0.78, depth * 0.18);
      maker.rect(role("station-hall"), -width * 0.32, depth * 0.3, width * 0.24, depth * 0.26);
      maker.rect(role("plaza"), width * 0.26, depth * 0.26, width * 0.28, depth * 0.3);
      maker.line(role("track-edge"), [[-halfW * 0.95, -depth * 0.14], [halfW * 0.95, -depth * 0.14]]);
      maker.rect(role("kiosk"), width * 0.28, depth * 0.2, width * 0.08, depth * 0.1);
      break;
    }
    case "hotel":
    case "apartments":
    case "dorm": {
      maker.rect(role("plaza"), 0, -halfD * 0.5, width * 0.94, depth * 0.32);
      maker.rect(role("roof"), 0, depth * 0.18, width * 0.86, depth * 0.3);
      maker.rect(role("wing"), -width * 0.35, depth * 0.02, width * 0.16, depth * 0.34);
      maker.rect(role("wing"), width * 0.35, depth * 0.02, width * 0.16, depth * 0.34);
      maker.rect(role("courtyard"), 0, depth * 0.02, width * 0.42, depth * 0.18);
      maker.ellipse(role("fountain"), 0, depth * 0.02, width * 0.06, width * 0.06);
      maker.rect(role("canopy"), 0, -halfD * 0.24, width * 0.28, depth * 0.08);
      break;
    }
    case "park":
    case "waterfront": {
      maker.rect(role("lawn"), 0, 0, width * 0.98, depth * 0.96);
      maker.line(role("path"), [
        [-halfW * 0.9, halfD * 0.28],
        [-halfW * 0.34, -halfD * 0.06],
        [halfW * 0.16, halfD * 0.24],
        [halfW * 0.9, -halfD * 0.18]
      ]);
      maker.ellipse(role("pond"), width * 0.2, -halfD * 0.24, width * 0.17, depth * 0.18);
      maker.ellipse(role("fountain"), -width * 0.28, halfD * 0.2, width * 0.07, width * 0.07, true);
      for (let index = 0;index < 5; index += 1) {
        maker.ellipse(role("tree"), (rng() - 0.5) * width * 0.74, (rng() - 0.5) * depth * 0.58, width * 0.035 + rng() * width * 0.025, width * 0.035 + rng() * width * 0.025, true);
      }
      if (kind === "waterfront") {
        maker.line(role("promenade"), [[-halfW * 0.92, -halfD * 0.78], [halfW * 0.92, -halfD * 0.78]]);
        maker.line(role("rail"), [[-halfW * 0.92, -halfD * 0.95], [halfW * 0.92, -halfD * 0.95]]);
      }
      break;
    }
    case "civic":
    case "school":
    case "industrial": {
      maker.rect(role("plaza"), 0, -halfD * 0.42, width * 0.94, depth * 0.34);
      maker.rect(role("roof"), 0, depth * 0.16, width * 0.74, depth * 0.46);
      maker.rect(role("wing"), -width * 0.3, depth * 0.14, width * 0.2, depth * 0.34);
      maker.rect(role("wing"), width * 0.3, depth * 0.14, width * 0.2, depth * 0.34);
      if (kind === "industrial") {
        maker.rect(role("loading-bay"), width * 0.22, -halfD * 0.18, width * 0.22, depth * 0.12);
        maker.rect(role("yard"), -width * 0.24, halfD * 0.32, width * 0.36, depth * 0.18, true);
      } else {
        maker.ellipse(role("garden"), 0, -halfD * 0.38, width * 0.18, depth * 0.15);
        maker.line(role("path"), [[0, -halfD * 0.6], [0, -halfD * 0.16]]);
      }
      break;
    }
    case "plaza":
    case "landmark":
    case "other": {
      maker.rect(role("plaza"), 0, 0, width * 0.94, depth * 0.94);
      maker.ellipse(role("fountain"), 0, 0, width * 0.16, depth * 0.2);
      maker.line(role("path"), [[-halfW * 0.9, 0], [-halfW * 0.2, 0]]);
      maker.line(role("path"), [[halfW * 0.2, 0], [halfW * 0.9, 0]]);
      break;
    }
    default: {
      maker.rect(role("garden"), 0, halfD * 0.28, width * 0.9, depth * 0.28);
      maker.rect(role("roof"), 0, 0, width * 0.62, depth * 0.52);
      maker.rect(role("roof-accent"), -width * 0.22, -depth * 0.02, width * 0.22, depth * 0.32);
      maker.ellipse(role("tree"), width * 0.32, -depth * 0.2, width * 0.09, width * 0.09, true);
      break;
    }
  }
  return partsOf(maker);
}
function makeParcel(id, locationId, district, roadId, kind, scale, privacy, isLandmark, center, angle, dims, seed, options = {}) {
  const angleNormalized = Math.atan2(Math.sin(angle), Math.cos(angle));
  const points = options.points ?? orientedRect(center, angleNormalized, dims.width, dims.depth);
  const frontage = options.frontage ?? {
    x: center.x - Math.sin(angleNormalized) * (-dims.depth / 2 + 0.004),
    y: center.y + Math.cos(angleNormalized) * (-dims.depth / 2 + 0.004)
  };
  return {
    id,
    locationId,
    districtId: district?.id ?? null,
    roadId,
    kind,
    scale,
    privacy,
    isLandmark,
    filler: options.filler ?? false,
    special: options.special,
    estate: options.estate ?? false,
    secluded: options.secluded ?? false,
    points,
    center,
    angle: angleNormalized,
    width: dims.width,
    depth: dims.depth,
    area: polygonArea(points),
    frontage,
    parts: buildParcelParts(kind, dims.width, dims.depth, seed, options.estate ?? false)
  };
}
function candidateSites(location, kind, scale, edges, rails, rivers) {
  const dims = parcelDims(kind, scale);
  const attempts = [];
  const pushRoad = (edge, nearest, sideOverride) => {
    const tangent = nearest.tangent;
    const normal = normalFor(tangent);
    const roadHalf = ROAD_WIDTH[edge.roadClass] / 2;
    const toward = (location.x - nearest.point.x) * normal.x + (location.y - nearest.point.y) * normal.y;
    const preferred = Math.abs(toward) > 0.003 ? Math.sign(toward) : hashString(`${location.id}:${edge.roadId}`) % 2 === 0 ? 1 : -1;
    const sides = sideOverride === undefined ? [preferred, -preferred] : [sideOverride];
    for (const side of sides) {
      const gap = kind === "estate_compound" ? 0.014 : 0.0045;
      const baseOffset = dims.depth / 2 + roadHalf + gap;
      for (const along of [0, dims.width + 0.012, -(dims.width + 0.012), 2 * (dims.width + 0.012), -2 * (dims.width + 0.012), 3 * (dims.width + 0.012), -3 * (dims.width + 0.012)]) {
        const center = {
          x: nearest.point.x + tangent.x * along + normal.x * side * baseOffset,
          y: nearest.point.y + tangent.y * along + normal.y * side * baseOffset
        };
        const frontage = {
          x: nearest.point.x + tangent.x * along + normal.x * side * (roadHalf + gap),
          y: nearest.point.y + tangent.y * along + normal.y * side * (roadHalf + gap)
        };
        attempts.push({
          center,
          angle: Math.atan2(tangent.y, tangent.x),
          width: dims.width,
          depth: dims.depth,
          frontage,
          roadId: edge.roadId
        });
      }
    }
  };
  const sortedEdges = [...edges].filter((edge) => !edge.access).sort((a, b) => nearestPointOnPolyline(location, a.points).distance - nearestPointOnPolyline(location, b.points).distance);
  const authoredRoad = location.roadId ? sortedEdges.find((edge) => edge.roadId === location.roadId) : undefined;
  if (authoredRoad) {
    const nearest = nearestPointOnPolyline(location, authoredRoad.points);
    pushRoad(authoredRoad, nearest);
  }
  for (const edge of sortedEdges.slice(0, 6)) {
    if (edge === authoredRoad)
      continue;
    pushRoad(edge, nearestPointOnPolyline(location, edge.points));
  }
  if (kind === "station" || kind === "transit_hub") {
    for (const rail of rails) {
      const nearest = nearestPointOnPolyline(location, rail.points);
      const normal = normalFor(nearest.tangent);
      const toward = (location.x - nearest.point.x) * normal.x + (location.y - nearest.point.y) * normal.y;
      const side = Math.abs(toward) > 0.003 ? Math.sign(toward) : 1;
      for (const chosen of [side, -side]) {
        for (const along of [0, dims.width + 0.014, -(dims.width + 0.014)]) {
          const center = {
            x: nearest.point.x + nearest.tangent.x * along + normal.x * chosen * (dims.depth / 2 + 0.014),
            y: nearest.point.y + nearest.tangent.y * along + normal.y * chosen * (dims.depth / 2 + 0.014)
          };
          attempts.unshift({
            center,
            angle: Math.atan2(nearest.tangent.y, nearest.tangent.x),
            width: dims.width,
            depth: dims.depth,
            frontage: {
              x: nearest.point.x + nearest.tangent.x * along + normal.x * chosen * 0.009,
              y: nearest.point.y + nearest.tangent.y * along + normal.y * chosen * 0.009
            },
            roadId: authoredRoad?.roadId ?? null
          });
        }
      }
    }
  }
  if (kind === "waterfront") {
    for (const river of rivers) {
      const nearest = nearestPointOnPolyline(location, river.points);
      const normal = normalFor(nearest.tangent);
      const toward = (location.x - nearest.point.x) * normal.x + (location.y - nearest.point.y) * normal.y;
      const side = Math.abs(toward) > 0.003 ? Math.sign(toward) : 1;
      for (const chosen of [side, -side]) {
        const center = {
          x: nearest.point.x + normal.x * chosen * (dims.depth / 2 + river.halfWidth + 0.009),
          y: nearest.point.y + normal.y * chosen * (dims.depth / 2 + river.halfWidth + 0.009)
        };
        attempts.unshift({
          center,
          angle: Math.atan2(nearest.tangent.y, nearest.tangent.x),
          width: dims.width,
          depth: dims.depth,
          frontage: {
            x: nearest.point.x + normal.x * chosen * (river.halfWidth + 0.006),
            y: nearest.point.y + normal.y * chosen * (river.halfWidth + 0.006)
          },
          roadId: authoredRoad?.roadId ?? null
        });
      }
    }
  }
  return attempts;
}
function gridFacingFrontage(center, angle, width, depth, edges, skipRoadId) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const toWorld = (lx, ly) => ({
    x: center.x + lx * cos - ly * sin,
    y: center.y + lx * sin + ly * cos
  });
  const sides = [
    toWorld(0, -depth / 2),
    toWorld(0, depth / 2),
    toWorld(-width / 2, 0),
    toWorld(width / 2, 0)
  ];
  const filter = (edge) => !edge.access && edge.roadId !== skipRoadId && edge.roadClass !== "private_drive";
  let chosen = sides[0];
  let chosenRoad = null;
  let bestDistance = Infinity;
  for (const side of sides) {
    const match = nearestEdge(side, edges, filter);
    if (match && match.distance < bestDistance) {
      bestDistance = match.distance;
      chosen = side;
      chosenRoad = match.edge.roadId;
    }
  }
  return { frontage: chosen, roadId: chosenRoad };
}
function hitsRoad(points, edges, skipRoadId) {
  for (const edge of edges) {
    if (edge.access)
      continue;
    if (skipRoadId && edge.roadId === skipRoadId)
      continue;
    for (let index = 0;index < edge.points.length - 1; index += 1) {
      const a = edge.points[index];
      const b = edge.points[index + 1];
      if (pointInPolygon(a, points) || pointInPolygon(b, points))
        return true;
      for (let p = 0;p < points.length; p += 1) {
        if (segmentIntersection(a, b, points[p], points[(p + 1) % points.length]))
          return true;
      }
    }
  }
  return false;
}
function hitsPark(points, parks) {
  return parks.some((park) => polygonsIntersect(points, park.polygon));
}
function hitsRiver(points, rivers) {
  const center = polygonCentroid(points);
  const radius = polygonRadius(points);
  return rivers.some((river) => distancePointToPolyline(center, river.points) < river.halfWidth + radius + 0.006);
}
function hitsRail(points, rails) {
  const center = polygonCentroid(points);
  const radius = polygonRadius(points);
  return rails.some((rail) => distancePointToPolyline(center, rail.points) < radius + 0.015);
}
function parcelInsideMap(points) {
  return points.every((point) => point.x > BOUNDARY_MARGIN && point.y > BOUNDARY_MARGIN && point.x < 1 - BOUNDARY_MARGIN && point.y < 1 - BOUNDARY_MARGIN);
}
function placedOverlap(points, placed) {
  return placed.some((parcel) => polygonsIntersect(points, parcel.points));
}
function buildParcels(world, districts, edges, rails, rivers, parks, anchors, bridgeTargets, bridgeIds) {
  const parcels = [];
  const estateSecluded = {};
  const locations = [...world.locations].sort((a, b) => {
    const kindA = inferKind(a);
    const kindB = inferKind(b);
    const priority = (kind) => {
      if (kind === "estate_compound")
        return 0;
      if (kind === "arena" || kind === "dome" || kind === "concert_hall" || kind === "hq_tower")
        return 1;
      if (kind === "studio" || kind === "station" || kind === "transit_hub")
        return 2;
      if (kind === "park" || kind === "waterfront")
        return 3;
      if (kind === "bridge")
        return 9;
      return 4;
    };
    return priority(kindA) - priority(kindB) || a.name.localeCompare(b.name);
  });
  const allParksByLocation = new Map;
  for (const location of locations) {
    const kind = inferKind(location);
    if (kind !== "park")
      continue;
    const park = parks.find((candidate) => pointInPolygon(location, candidate.polygon)) ?? [...parks].sort((a, b) => Math.hypot(a.centroid.x - location.x, a.centroid.y - location.y) - Math.hypot(b.centroid.x - location.x, b.centroid.y - location.y))[0];
    if (park)
      allParksByLocation.set(location.id, park);
  }
  for (const location of locations) {
    const kind = inferKind(location);
    const scale = inferScale(kind, location);
    const privacy = inferPrivacy(kind, location);
    const isLandmark = location.isLandmark ?? location.importance === "primary";
    const district = locationDistrict(location, districts);
    const seed = hashString(`${world.id}:${location.id}`);
    if (kind === "bridge") {
      const target = bridgeTargets[location.id];
      if (target)
        anchors[location.id] = target;
      continue;
    }
    if (kind === "park") {
      const park = allParksByLocation.get(location.id);
      if (park) {
        const parcel = makeParcel(`parcel_${location.id}`, location.id, district, null, "park", scale, privacy, isLandmark, park.centroid, 0, { width: park.bounds.maxX - park.bounds.minX, depth: park.bounds.maxY - park.bounds.minY }, seed, { special: "park", points: park.polygon, frontage: park.centroid });
        parcel.parts = [];
        parcels.push(parcel);
        anchors[location.id] = park.centroid;
        continue;
      }
    }
    const dims = parcelDims(kind, scale);
    let placed = null;
    const attempts = candidateSites(location, kind, scale, edges, rails, rivers);
    const maxReach = kind === "estate_compound" ? 0.24 : 0.21;
    if (kind === "estate_compound") {
      const centerOptions = [location];
      for (const offset of [
        { x: -0.02, y: 0 },
        { x: 0.02, y: 0 },
        { x: 0, y: -0.02 },
        { x: 0, y: 0.02 },
        { x: -0.04, y: 0 },
        { x: 0.04, y: 0 }
      ]) {
        centerOptions.push({ x: location.x + offset.x, y: location.y + offset.y });
      }
      for (const angle of [0, Math.PI / 2]) {
        if (placed)
          break;
        for (const center of centerOptions) {
          if (district && !pointInPolygon(center, district.polygon))
            continue;
          const points = orientedRect(center, angle, dims.width, dims.depth);
          if (!parcelInsideMap(points))
            continue;
          if (hitsRoad(points, edges, location.roadId))
            continue;
          if (hitsPark(points, parks))
            continue;
          if (hitsRiver(points, rivers))
            continue;
          if (hitsRail(points, rails))
            continue;
          if (placedOverlap(points, parcels))
            continue;
          const frontage = gridFacingFrontage(center, angle, dims.width, dims.depth, edges, location.roadId);
          placed = makeParcel(`parcel_${location.id}`, location.id, district, frontage.roadId ?? location.roadId ?? null, kind, scale, privacy, isLandmark, center, angle, dims, seed, {
            estate: true,
            secluded: true,
            frontage: frontage.frontage
          });
          break;
        }
      }
    }
    if (!placed) {
      for (const attempt of attempts) {
        if (district && !pointInPolygon(attempt.center, district.polygon))
          continue;
        if (Math.hypot(attempt.center.x - location.x, attempt.center.y - location.y) > maxReach)
          continue;
        const points = orientedRect(attempt.center, attempt.angle, attempt.width, attempt.depth);
        if (!parcelInsideMap(points))
          continue;
        if (hitsRoad(points, edges))
          continue;
        if (hitsPark(points, parks))
          continue;
        if (hitsRiver(points, rivers))
          continue;
        if (kind !== "station" && kind !== "transit_hub" && hitsRail(points, rails))
          continue;
        if (placedOverlap(points, parcels))
          continue;
        placed = makeParcel(`parcel_${location.id}`, location.id, district, attempt.roadId, kind, scale, privacy, isLandmark, attempt.center, attempt.angle, { width: attempt.width, depth: attempt.depth }, seed, {
          estate: kind === "estate_compound",
          secluded: kind === "estate_compound",
          frontage: attempt.frontage
        });
        break;
      }
    }
    if (!placed) {
      const baseAngle = attempts[0]?.angle ?? Math.PI / 4 + seed % 3 * Math.PI / 6;
      const fallbackCenters = [location];
      for (let ring = 1;ring <= 10 && fallbackCenters.length < 48; ring += 1) {
        const radius = ring * 0.026;
        const steps = 8;
        for (let step = 0;step < steps; step += 1) {
          const angle = step / steps * Math.PI * 2;
          fallbackCenters.push({
            x: location.x + Math.cos(angle) * radius,
            y: location.y + Math.sin(angle) * radius
          });
        }
      }
      const shrinkLevels = kind === "estate_compound" ? [1] : [1, 0.86, 0.72, 0.6, 0.5];
      for (const shrink of shrinkLevels) {
        if (placed)
          break;
        const candidateDims = {
          width: dims.width * shrink,
          depth: dims.depth * shrink
        };
        for (const center of fallbackCenters) {
          if (district && !pointInPolygon(center, district.polygon))
            continue;
          const points = orientedRect(center, baseAngle, candidateDims.width, candidateDims.depth);
          if (!parcelInsideMap(points))
            continue;
          if (hitsRoad(points, edges))
            continue;
          if (kind !== "park" && hitsPark(points, parks))
            continue;
          if (hitsRiver(points, rivers))
            continue;
          if (kind !== "station" && kind !== "transit_hub" && hitsRail(points, rails))
            continue;
          if (placedOverlap(points, parcels))
            continue;
          placed = makeParcel(`parcel_${location.id}`, location.id, district, attempts[0]?.roadId ?? location.roadId ?? null, kind, scale, privacy, isLandmark, center, baseAngle, candidateDims, seed, {
            estate: kind === "estate_compound",
            secluded: kind === "estate_compound"
          });
          break;
        }
      }
    }
    if (placed) {
      parcels.push(placed);
      anchors[location.id] = placed.center;
      if (placed.estate) {
        estateSecluded[location.id] = true;
      }
    }
  }
  const fillerCandidates = [...edges].filter((edge) => !edge.access && !edge.generated && edge.roadClass !== "private_drive" && edge.roadClass !== "pedestrian").sort((a, b) => a.id.localeCompare(b.id));
  let fillerCount = 0;
  const maxFillers = 120;
  let rng = mulberry32(hashString(`${world.id}:filler`));
  for (const edge of fillerCandidates) {
    if (fillerCount >= maxFillers)
      break;
    const samples = samplePolyline(edge.points, 0.06, rng() * 0.03);
    for (const sample of samples) {
      if (fillerCount >= maxFillers)
        break;
      const normal = normalFor(sample.tangent);
      for (const side of [1, -1]) {
        if (fillerCount >= maxFillers)
          break;
        const width = 0.032 + rng() * 0.018;
        const depth = 0.022 + rng() * 0.014;
        const roadHalf = ROAD_WIDTH[edge.roadClass] / 2;
        const center = {
          x: sample.point.x + normal.x * side * (depth / 2 + roadHalf + 0.0045),
          y: sample.point.y + normal.y * side * (depth / 2 + roadHalf + 0.0045)
        };
        const points = orientedRect(center, Math.atan2(sample.tangent.y, sample.tangent.x), width, depth);
        if (!parcelInsideMap(points))
          continue;
        if (!world.districts.some((district) => pointInPolygon(center, district.polygon)))
          continue;
        if (hitsRoad(points, edges))
          continue;
        if (hitsPark(points, parks))
          continue;
        if (hitsRiver(points, rivers))
          continue;
        if (hitsRail(points, rails))
          continue;
        if (placedOverlap(points, parcels))
          continue;
        if (parcels.some((parcel) => parcel.estate && Math.hypot(parcel.center.x - center.x, parcel.center.y - center.y) < parcel.width * 0.72))
          continue;
        const district = locationDistrict(center, districts);
        const filler = makeParcel(`filler_${fillerCount + 1}`, null, district, edge.roadId, "filler", "small", "public", false, center, Math.atan2(sample.tangent.y, sample.tangent.x), { width, depth }, hashString(`${edge.id}:${fillerCount}`), { filler: true });
        parcels.push(filler);
        fillerCount += 1;
      }
    }
  }
  for (const parcel of parcels) {
    if (!parcel.estate || !parcel.locationId)
      continue;
    const center = parcel.center;
    const nearest = parcels.filter((other) => !other.filler && other.locationId !== parcel.locationId).map((other) => Math.hypot(other.center.x - center.x, other.center.y - center.y)).sort((a, b) => a - b)[0];
    estateSecluded[parcel.locationId] = nearest === undefined || nearest > parcel.width * 0.42;
    parcel.secluded = estateSecluded[parcel.locationId];
  }
  return { parcels, estateSecluded };
}
function buildRoutes(world, edges) {
  const routes = [];
  const seen = new Set;
  for (const edge of edges) {
    if (seen.has(edge.roadId))
      continue;
    const group = edges.filter((candidate) => candidate.roadId === edge.roadId);
    if (group.length === 0)
      continue;
    seen.add(edge.roadId);
    const points = [];
    for (const item of group) {
      for (const point of item.points) {
        const last = points[points.length - 1];
        if (last && Math.hypot(last.x - point.x, last.y - point.y) < 0.000001)
          continue;
        points.push(point);
      }
    }
    routes.push({
      id: edge.roadId,
      name: edge.name,
      roadClass: edge.roadClass,
      points,
      access: edge.access,
      generated: edge.generated,
      locationId: edge.locationId
    });
  }
  for (const route of routes) {
    if (!route.generated)
      continue;
    const authored = world.roads.find((road) => road.id === route.id);
    if (!authored)
      continue;
    route.name = authored.name;
    route.roadClass = authored.class ?? route.roadClass;
  }
  return routes;
}
function roadLineInfo(points) {
  const bounds = polygonBounds(points);
  const xSpread = bounds.maxX - bounds.minX;
  const ySpread = bounds.maxY - bounds.minY;
  const horizontal = xSpread >= ySpread * 2.5 && xSpread > 0.2;
  const vertical = ySpread >= xSpread * 2.5 && ySpread > 0.2;
  const fullSpan = horizontal && bounds.minX <= 0.03 && bounds.maxX >= 0.97 || vertical && bounds.minY <= 0.03 && bounds.maxY >= 0.97;
  return {
    points,
    horizontal,
    vertical,
    fullSpan,
    xSpread,
    ySpread,
    meanX: (bounds.minX + bounds.maxX) / 2,
    meanY: (bounds.minY + bounds.maxY) / 2
  };
}
function roadPathPoints(road, nodeById) {
  if (road.nodeIds && road.nodeIds.length >= 2) {
    const points = road.nodeIds.map((nodeId) => nodeById.get(nodeId)).filter((node) => Boolean(node)).map((node) => ({ x: node.x, y: node.y }));
    if (points.length >= 2)
      return dedupePoints(points);
  }
  if (road.points && road.points.length >= 2)
    return dedupePoints(road.points);
  return null;
}
function quantile(sorted, q) {
  if (sorted.length === 0)
    return 0.5;
  if (sorted.length === 1)
    return sorted[0];
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  const weight = position - lower;
  return sorted[lower] * (1 - weight) + sorted[upper] * weight;
}
function inferGridValues(world, axis) {
  const values = world.locations.map((location) => axis === "x" ? location.x : location.y);
  if (values.length === 0) {
    for (const district of world.districts) {
      const centroid = polygonCentroid(district.polygon);
      values.push(axis === "x" ? centroid.x : centroid.y);
    }
  }
  const sorted = values.sort((a, b) => a - b);
  const count = Math.max(3, Math.min(5, Math.round(Math.sqrt(sorted.length))));
  const lines = [];
  for (let index = 0;index < count; index += 1) {
    const value = quantile(sorted, (index + 0.5) / count);
    const clamped = Math.max(0.1, Math.min(0.9, value));
    if (!lines.some((line) => Math.abs(line - clamped) < 0.035))
      lines.push(clamped);
  }
  if (lines.length < 3) {
    for (const fallback of [0.25, 0.5, 0.75]) {
      if (!lines.some((line) => Math.abs(line - fallback) < 0.035))
        lines.push(fallback);
    }
  }
  return lines.sort((a, b) => a - b).slice(0, 5);
}
function plannedLineName(orientation, index, used) {
  const bases = orientation === "row" ? ["North Row", "Civic Row", "Central Row", "Market Row", "South Row", "Riverside Row"] : ["West Lane", "Old Town Lane", "Midtown Street", "Station Way", "Riverside Way", "East Lane"];
  let candidate = bases[Math.min(index, bases.length - 1)];
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${bases[Math.min(index, bases.length - 1)]} ${suffix}`;
    suffix += 1;
  }
  used.add(candidate);
  return candidate;
}
function compilePlannedGrid(world) {
  const nodeById = new Map((world.roadNodes ?? []).map((node) => [node.id, node]));
  const roadData = world.roads.map((road) => {
    const points = roadPathPoints(road, nodeById);
    if (!points)
      return null;
    return {
      road,
      points,
      info: roadLineInfo(points)
    };
  }).filter((entry) => Boolean(entry));
  const usableMetadata = roadData.filter((entry) => {
    const special = entry.road.class === "private_drive" || entry.road.class === "pedestrian";
    return !special || entry.info.fullSpan;
  });
  const detectedRows = usableMetadata.filter((entry) => entry.info.horizontal && entry.info.fullSpan).map((entry) => entry.info.meanY);
  const detectedCols = usableMetadata.filter((entry) => entry.info.vertical && entry.info.fullSpan).map((entry) => entry.info.meanX);
  const uniqueSorted = (values) => values.sort((a, b) => a - b).filter((value, index) => index === 0 || Math.abs(value - values[index - 1]) > 0.025);
  const rowValues = uniqueSorted(detectedRows).length >= 2 ? uniqueSorted(detectedRows) : inferGridValues(world, "y");
  const colValues = uniqueSorted(detectedCols).length >= 2 ? uniqueSorted(detectedCols) : inferGridValues(world, "x");
  const metadataCandidates = usableMetadata.map((entry) => ({
    entry,
    roadClass: entry.road.class ?? inferRoadClass(entry.road)
  })).filter(({ entry }) => entry.info.horizontal || entry.info.vertical);
  const usedCandidates = new Set;
  const usedNames = new Set;
  const makeLines = (values, orientation) => {
    const lines = values.map((value, index) => {
      let best = null;
      for (let candidateIndex = 0;candidateIndex < metadataCandidates.length; candidateIndex += 1) {
        if (usedCandidates.has(candidateIndex))
          continue;
        const { entry } = metadataCandidates[candidateIndex];
        const matchesOrientation = orientation === "row" ? entry.info.horizontal : entry.info.vertical;
        if (!matchesOrientation)
          continue;
        const candidateValue = orientation === "row" ? entry.info.meanY : entry.info.meanX;
        const distance = Math.abs(candidateValue - value);
        if (distance > 0.2)
          continue;
        if (!best || distance < best.distance)
          best = { index: candidateIndex, distance };
      }
      if (best) {
        usedCandidates.add(best.index);
        const candidate = metadataCandidates[best.index];
        const name = candidate.entry.road.name;
        usedNames.add(name);
        return {
          value,
          id: candidate.entry.road.id,
          name,
          roadClass: candidate.roadClass
        };
      }
      const name = plannedLineName(orientation, index, usedNames);
      return {
        value,
        id: `${orientation === "row" ? "grid_row" : "grid_col"}_${index + 1}`,
        name,
        roadClass: "local"
      };
    });
    return lines;
  };
  const rows = makeLines(rowValues, "row");
  const cols = makeLines(colValues, "col");
  const hasClass = (roadClass) => [...rows, ...cols].some((line) => line.roadClass === roadClass);
  if (!hasClass("arterial")) {
    const center = rows[Math.floor(rows.length / 2)];
    if (center)
      center.roadClass = "arterial";
  }
  if (!hasClass("collector")) {
    const center = cols[Math.floor(cols.length / 2)];
    if (center)
      center.roadClass = "collector";
  }
  if (!hasClass("local")) {
    const outer = rows[0] ?? cols[0];
    if (outer)
      outer.roadClass = "local";
  }
  const onGridLine = (points) => points.every((point) => rows.some((row) => Math.abs(row.value - point.y) < 0.02)) || points.every((point) => cols.some((col) => Math.abs(col.value - point.x) < 0.02));
  const preservedRoads = roadData.filter((entry) => {
    if (!entry.road.nodeIds || entry.road.nodeIds.length < 2)
      return false;
    if (entry.road.class === "private_drive")
      return !onGridLine(entry.points);
    if (entry.road.class === "pedestrian" && !entry.info.fullSpan) {
      return !onGridLine(entry.points);
    }
    return false;
  });
  const nodes = [];
  const nodeByKey = new Map;
  const nodeIdSet = new Set;
  const authoredByKey = new Map;
  for (const node of world.roadNodes ?? []) {
    authoredByKey.set(roundPointKey(node), node);
  }
  const addNode = (point, fallbackId, preferredKind) => {
    const key = roundPointKey(point);
    const existing = nodeByKey.get(key);
    if (existing)
      return existing;
    const authored = authoredByKey.get(key);
    let id = authored?.id ?? fallbackId;
    let suffix = 2;
    while (nodeIdSet.has(id) && !nodeByKey.has(key)) {
      id = `${fallbackId}_${suffix}`;
      suffix += 1;
    }
    const node = {
      id,
      x: roundCoord(point.x),
      y: roundCoord(point.y),
      kind: authored?.kind ?? preferredKind
    };
    nodes.push(node);
    nodeByKey.set(key, node);
    nodeIdSet.add(id);
    return node;
  };
  const boundaryKind = (point) => point.x <= 0.001 || point.x >= 0.999 || point.y <= 0.001 || point.y >= 0.999 ? "edge" : "junction";
  const intersectionIds = new Map;
  for (let rowIndex = 0;rowIndex < rows.length; rowIndex += 1) {
    for (let colIndex = 0;colIndex < cols.length; colIndex += 1) {
      const node = addNode({ x: cols[colIndex].value, y: rows[rowIndex].value }, `grid_j_${rowIndex + 1}_${colIndex + 1}`, "junction");
      intersectionIds.set(`${rowIndex}:${colIndex}`, node.id);
    }
  }
  const roads = [];
  const roadIds = new Set;
  for (let rowIndex = 0;rowIndex < rows.length; rowIndex += 1) {
    const line = rows[rowIndex];
    const west = addNode({ x: 0, y: line.value }, `grid_h_${rowIndex + 1}_w`, "edge");
    const east = addNode({ x: 1, y: line.value }, `grid_h_${rowIndex + 1}_e`, "edge");
    const nodeIds = [
      west.id,
      ...cols.map((_, colIndex) => intersectionIds.get(`${rowIndex}:${colIndex}`)),
      east.id
    ];
    roads.push({ id: line.id, name: line.name, class: line.roadClass, nodeIds });
    roadIds.add(line.id);
  }
  for (let colIndex = 0;colIndex < cols.length; colIndex += 1) {
    const line = cols[colIndex];
    const north = addNode({ x: line.value, y: 0 }, `grid_v_${colIndex + 1}_n`, "edge");
    const south = addNode({ x: line.value, y: 1 }, `grid_v_${colIndex + 1}_s`, "edge");
    const nodeIds = [
      north.id,
      ...rows.map((_, rowIndex) => intersectionIds.get(`${rowIndex}:${colIndex}`)),
      south.id
    ];
    roads.push({ id: line.id, name: line.name, class: line.roadClass, nodeIds });
    roadIds.add(line.id);
  }
  for (const entry of preservedRoads) {
    if (roadIds.has(entry.road.id))
      continue;
    for (const nodeId of entry.road.nodeIds ?? []) {
      const authored = nodeById.get(nodeId);
      if (!authored)
        continue;
      addNode({ x: authored.x, y: authored.y }, authored.id, authored.kind);
    }
    roads.push({
      ...entry.road,
      nodeIds: entry.road.nodeIds
    });
    roadIds.add(entry.road.id);
  }
  return {
    ...world,
    layoutArchetype: "planned_grid",
    roadNodes: nodes,
    roads
  };
}
function keepParksOffRivers(parks, rivers) {
  if (parks.length === 0 || rivers.length === 0)
    return parks;
  return parks.map((park) => {
    let polygon = park.polygon.map((point) => ({ ...point }));
    for (const river of rivers) {
      const bounds = polygonBounds(river.points);
      const horizontal = bounds.maxX - bounds.minX >= bounds.maxY - bounds.minY;
      const base = horizontal ? river.points.reduce((sum, point) => sum + point.y, 0) / Math.max(1, river.points.length) : river.points.reduce((sum, point) => sum + point.x, 0) / Math.max(1, river.points.length);
      const half = (RIVER_WIDTH[river.width] ?? RIVER_WIDTH.medium) / 2 + 0.012;
      const riverMin = base - half;
      const riverMax = base + half;
      const parkBounds = polygonBounds(polygon);
      const parkMin = horizontal ? parkBounds.minY : parkBounds.minX;
      const parkMax = horizontal ? parkBounds.maxY : parkBounds.maxX;
      if (parkMax <= riverMin || parkMin >= riverMax)
        continue;
      const height = parkMax - parkMin;
      const aboveRoom = riverMin - 0.02;
      const belowRoom = 0.98 - riverMax;
      const center = (parkMin + parkMax) / 2;
      const placeAbove = center <= base ? aboveRoom >= 0.03 : belowRoom < 0.03;
      const available = placeAbove ? aboveRoom : belowRoom;
      if (available < 0.03)
        continue;
      const newHeight = Math.min(height, available);
      const newMin = placeAbove ? riverMin - newHeight : riverMax;
      const scale = height > 0.000001 ? newHeight / height : 1;
      polygon = polygon.map((point) => {
        const value = horizontal ? point.y : point.x;
        const mapped = newMin + (value - parkMin) * scale;
        return horizontal ? { ...point, y: mapped } : { ...point, x: mapped };
      });
    }
    return { ...park, polygon };
  });
}
function normalizePlannedCorridors(world) {
  const rivers = world.rivers.map((river) => {
    const bounds = polygonBounds(river.points);
    const xSpread = bounds.maxX - bounds.minX;
    const ySpread = bounds.maxY - bounds.minY;
    const horizontal = xSpread >= ySpread;
    const base = horizontal ? river.points.reduce((sum, point) => sum + point.y, 0) / Math.max(1, river.points.length) : river.points.reduce((sum, point) => sum + point.x, 0) / Math.max(1, river.points.length);
    const amplitude = Math.min(0.016, Math.max(0.006, (horizontal ? ySpread : xSpread) * 0.35));
    const phase = hashString(river.id) % 360 * (Math.PI / 180);
    const points = [];
    for (let index = 0;index <= 8; index += 1) {
      const t = index / 8;
      const meander = Math.sin(t * Math.PI * 2 + phase) * amplitude;
      points.push(horizontal ? { x: t, y: clamp01(base + meander) } : { x: clamp01(base + meander), y: t });
    }
    return { ...river, points };
  });
  const gridRows = [];
  const gridCols = [];
  for (const road of world.roads) {
    const path = roadPathPoints(road, new Map((world.roadNodes ?? []).map((node) => [node.id, node])));
    if (!path)
      continue;
    const info = roadLineInfo(path);
    if (info.horizontal && info.fullSpan)
      gridRows.push(info.meanY);
    if (info.vertical && info.fullSpan)
      gridCols.push(info.meanX);
  }
  const avoidGrid = (value, lines) => {
    const sorted = [...new Set(lines)].sort((a, b) => a - b);
    const hit = sorted.find((line) => Math.abs(line - value) < 0.04);
    if (hit === undefined)
      return value;
    return clamp01(hit + (value >= hit ? 0.05 : -0.05));
  };
  const transitLines = world.transitLines.map((line) => {
    const bounds = polygonBounds(line.points);
    const horizontal = bounds.maxX - bounds.minX >= bounds.maxY - bounds.minY;
    const stops = (line.stopIds ?? []).map((id) => world.locations.find((location) => location.id === id)).filter((location) => Boolean(location));
    const base = stops.length > 0 ? stops.reduce((sum, location) => sum + (horizontal ? location.y : location.x), 0) / stops.length : horizontal ? line.points.reduce((sum, point) => sum + point.y, 0) / Math.max(1, line.points.length) : line.points.reduce((sum, point) => sum + point.x, 0) / Math.max(1, line.points.length);
    const baseCoordinate = avoidGrid(base, horizontal ? gridRows : gridCols);
    const points = horizontal ? [{ x: 0, y: baseCoordinate }, { x: 0.35, y: baseCoordinate }, { x: 0.7, y: baseCoordinate }, { x: 1, y: baseCoordinate }] : [{ x: baseCoordinate, y: 0 }, { x: baseCoordinate, y: 0.35 }, { x: baseCoordinate, y: 0.7 }, { x: baseCoordinate, y: 1 }];
    return { ...line, points };
  });
  const parks = keepParksOffRivers(world.parks, rivers);
  return { ...world, rivers, transitLines, parks };
}
function townLayoutArchetype(world) {
  return world.layoutArchetype ?? "planned_grid";
}
function buildTownLayout(world) {
  const archetype = townLayoutArchetype(world);
  const planned = archetype === "planned_grid" ? normalizePlannedCorridors(compilePlannedGrid(world)) : world;
  const districts = buildDistricts(planned);
  const rivers = buildRivers(planned);
  const rails = buildRails(planned);
  const parks = buildParks(planned);
  const base = buildTownGraph(planned, { includeAccess: false });
  let graph = base.graph;
  const edges = base.edges;
  const bridges = buildBridges(planned, edges, rivers, rails, planned.transitLines);
  const bridgeTargets = {};
  const bridgeIds = {};
  const bridgeLocationIds = [];
  const droppedBridgeLocationIds = [];
  const bridgeLocations = planned.locations.filter((location) => inferKind(location) === "bridge").sort((a, b) => a.id.localeCompare(b.id));
  for (const location of bridgeLocations) {
    const candidates = bridges.filter((bridge) => !bridge.locationId).sort((a, b) => Math.hypot(a.point.x - location.x, a.point.y - location.y) - Math.hypot(b.point.x - location.x, b.point.y - location.y));
    const chosen = candidates[0];
    if (chosen) {
      chosen.locationId = location.id;
      bridgeTargets[location.id] = chosen.point;
      bridgeIds[location.id] = chosen.id;
      bridgeLocationIds.push(location.id);
    } else {
      droppedBridgeLocationIds.push(location.id);
      const river = rivers.map((candidate) => ({ candidate, nearest: nearestPointOnPolyline(location, candidate.points) })).sort((a, b) => a.nearest.distance - b.nearest.distance)[0];
      if (river)
        bridgeTargets[location.id] = river.nearest.point;
    }
  }
  const anchors = {};
  for (const location of planned.locations)
    anchors[location.id] = { x: location.x, y: location.y };
  for (const location of planned.locations) {
    if (bridgeTargets[location.id])
      anchors[location.id] = bridgeTargets[location.id];
  }
  const { parcels } = buildParcels(planned, districts, edges, rails, rivers, parks, anchors, bridgeTargets, bridgeIds);
  const parcelByLocation = new Map;
  for (const parcel of parcels) {
    if (parcel.locationId)
      parcelByLocation.set(parcel.locationId, parcel);
  }
  for (const parcel of parcels) {
    if (parcel.locationId)
      anchors[parcel.locationId] = parcel.center;
  }
  const finalGraph = buildTownGraph(planned, {
    includeAccess: true,
    locationAnchors: anchors,
    locationParcels: Object.fromEntries(parcelByLocation)
  });
  graph = finalGraph.graph;
  const districtNodeIds = finalGraph.districtNodeIds;
  const locationAccess = finalGraph.locationAccess;
  const locationAnchors = [];
  for (const location of planned.locations) {
    const kind = inferKind(location);
    const scale = inferScale(kind, location);
    const privacy = inferPrivacy(kind, location);
    const district = locationDistrict(location, districts);
    const parcel = parcelByLocation.get(location.id);
    locationAnchors.push({
      locationId: location.id,
      point: anchors[location.id] ?? { x: location.x, y: location.y },
      parcelId: parcel?.id ?? null,
      roadId: location.roadId ?? locationAccess[location.id]?.roadId ?? undefined,
      districtId: district?.id ?? null,
      districtName: district?.name ?? "Open town",
      kind,
      scale,
      privacy,
      isLandmark: location.isLandmark ?? location.importance === "primary",
      bridgeId: bridgeIds[location.id],
      snappedBridge: bridgeLocationIds.includes(location.id)
    });
  }
  return {
    graph,
    roads: buildRoutes(planned, graph.edges),
    districts,
    rivers,
    rails,
    bridges,
    parks,
    parcels,
    anchors: locationAnchors,
    locationAccess,
    districtNodeIds,
    bridgeLocationIds,
    droppedBridgeLocationIds
  };
}
function locationKindOf(location) {
  return inferKind(location);
}
function locationRoleLabel(location) {
  const kind = inferKind(location);
  const privacy = inferPrivacy(kind, location);
  const role = {
    hq_tower: "Corporate flagship",
    office: "Office block",
    arena: "Live arena",
    dome: "Live dome",
    concert_hall: "Concert hall",
    studio: "Production campus",
    estate_compound: "Private gated manor",
    commercial: "Shop arcade",
    shop: "Shop",
    cafe: "Cafe",
    market: "Market arcade",
    nightlife: "Nightlife arcade",
    station: "Transit hub",
    transit_hub: "Transit hub",
    hotel: "Boutique hotel",
    apartments: "Apartment block",
    dorm: "Talent dorms",
    house: "Residence",
    park: "Park",
    waterfront: "Waterfront promenade",
    bridge: "River bridge",
    civic: "Civic building",
    school: "School",
    industrial: "Works",
    plaza: "Public plaza",
    landmark: "Landmark",
    other: "Destination"
  };
  if (privacy === "private_gated" && kind !== "estate_compound")
    return `${role[kind]} · private`;
  return role[kind];
}

// src/frontend/canvas/macroRenderer.ts
var MACRO_CACHE_W = 2048;
var MACRO_CACHE_H = 1280;
var MACRO_LOD_ZOOM = 1.55;
var LABEL_PAD = 2;
var MAP_BG = "#171411";
var MAP_GROUND = "#1d1b19";
var GOLD = "#c5b591";
var AMBER = "#d2a36b";
var STEEL = "#8fa3b8";
var SAGE = "#9fb3a1";
var SAND = "#c5b591";
var LAVENDER = "#a5a0c0";
var INK = "#111316";
function toCanvas(point, width = MACRO_CACHE_W, height = MACRO_CACHE_H) {
  return { x: point.x * width, y: point.y * height };
}
function markerShapeFor(category, kind) {
  if (category === "transit" && kind !== "bridge")
    return "diamond";
  if (category === "park")
    return "circle";
  if (category === "civic")
    return "square";
  if (category === "leisure")
    return "triangle";
  if (category === "industrial")
    return "hexagon";
  return "circle";
}
function traceMarkerShape(ctx, x, y, radius, shape) {
  ctx.beginPath();
  if (shape === "circle") {
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    return;
  }
  if (shape === "star") {
    const points = 10;
    for (let index = 0;index < points; index += 1) {
      const angle = -Math.PI / 2 + index * Math.PI * 2 / points;
      const r = index % 2 === 0 ? radius : radius * 0.46;
      const px = x + Math.cos(angle) * r;
      const py = y + Math.sin(angle) * r;
      if (index === 0)
        ctx.moveTo(px, py);
      else
        ctx.lineTo(px, py);
    }
    ctx.closePath();
    return;
  }
  const sides = shape === "diamond" ? 4 : shape === "triangle" ? 3 : shape === "square" ? 4 : 6;
  const offset = shape === "diamond" ? Math.PI / 2 : shape === "triangle" ? -Math.PI / 2 : shape === "square" ? Math.PI / 4 : -Math.PI / 2;
  for (let index = 0;index < sides; index += 1) {
    const angle = offset + index * Math.PI * 2 / sides;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (index === 0)
      ctx.moveTo(px, py);
    else
      ctx.lineTo(px, py);
  }
  ctx.closePath();
}
function macroFitPadding(_world, width = MACRO_CACHE_W) {
  const side = Math.max(10, Math.min(48, Math.round(width * 0.04)));
  const vertical = width < 480 ? 16 : 22;
  return { left: side, right: side, top: vertical, bottom: vertical };
}
function macroFitScale(width, height, world) {
  const pad = macroFitPadding(world, width);
  const usableWidth = Math.max(1, width - pad.left - pad.right);
  const usableHeight = Math.max(1, height - pad.top - pad.bottom);
  return Math.min(usableWidth / MACRO_CACHE_W, usableHeight / MACRO_CACHE_H) * 0.94;
}
function macroScreenPoint(point, camera, width, height, world) {
  const fit = macroFitScale(width, height, world);
  const scale = fit * camera.zoom;
  return {
    x: width / 2 + (point.x * MACRO_CACHE_W - camera.x * MACRO_CACHE_W) * scale,
    y: height / 2 + (point.y * MACRO_CACHE_H - camera.y * MACRO_CACHE_H) * scale
  };
}
function macroLabelPlacement(marker, radius, textWidth, width, height, edgePad = 6) {
  const gap = radius + 6;
  const baselineY = Math.max(edgePad + 6, Math.min(height - edgePad - 6, marker.y + 1));
  let x = marker.x + gap;
  let align = "left";
  if (x + textWidth > width - edgePad) {
    if (marker.x - gap - textWidth >= edgePad) {
      x = marker.x - gap;
      align = "right";
    } else if (marker.x > width / 2) {
      x = Math.max(edgePad + textWidth, marker.x - gap);
      align = "right";
    } else {
      x = Math.min(x, Math.max(edgePad, width - edgePad - textWidth));
      align = "left";
    }
  }
  const left = align === "left" ? x : x - textWidth;
  const right = align === "left" ? x + textWidth : x;
  return {
    x,
    y: baselineY,
    align,
    left: Math.max(edgePad, left),
    top: baselineY - 6,
    right: Math.min(width - edgePad, right),
    bottom: baselineY + 6
  };
}
function pathPolyline(ctx, points) {
  ctx.beginPath();
  points.forEach((point, index) => {
    const p = toCanvas(point);
    if (index === 0)
      ctx.moveTo(p.x, p.y);
    else
      ctx.lineTo(p.x, p.y);
  });
}
function pathPolygon(ctx, points) {
  pathPolyline(ctx, points);
  ctx.closePath();
}
function fillPolygon(ctx, points, color) {
  pathPolygon(ctx, points);
  ctx.fillStyle = color;
  ctx.fill();
}
function strokePolygon(ctx, points, color, width) {
  pathPolygon(ctx, points);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function roundRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
function smoothStrokePath(ctx, points) {
  if (points.length === 0)
    return;
  ctx.beginPath();
  const first = toCanvas(points[0]);
  ctx.moveTo(first.x, first.y);
  for (let index = 1;index < points.length - 1; index += 1) {
    const current = toCanvas(points[index]);
    const next = toCanvas(points[index + 1]);
    ctx.quadraticCurveTo(current.x, current.y, (current.x + next.x) / 2, (current.y + next.y) / 2);
  }
  const last = toCanvas(points[points.length - 1]);
  ctx.lineTo(last.x, last.y);
}
function transformPartPoint(part, parcel) {
  if (part.shape === "ellipse")
    return null;
  return (part.points ?? []).map((point) => {
    const cos = Math.cos(parcel.angle);
    const sin = Math.sin(parcel.angle);
    return {
      x: parcel.center.x + point.x * cos - point.y * sin,
      y: parcel.center.y + point.x * sin + point.y * cos
    };
  });
}
function transformedEllipseCenter(part, parcel) {
  const center = part.center ?? { x: 0, y: 0 };
  const cos = Math.cos(parcel.angle);
  const sin = Math.sin(parcel.angle);
  return {
    x: parcel.center.x + center.x * cos - center.y * sin,
    y: parcel.center.y + center.x * sin + center.y * cos
  };
}
function routeMidpoint(route) {
  const points = route.points;
  if (points.length === 0)
    return { x: 0.5, y: 0.5 };
  let total = 0;
  for (let index = 0;index < points.length - 1; index += 1) {
    total += Math.hypot(points[index + 1].x - points[index].x, points[index + 1].y - points[index].y);
  }
  let travelled = 0;
  for (let index = 0;index < points.length - 1; index += 1) {
    const a = points[index];
    const b = points[index + 1];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (travelled + length >= total / 2) {
      const t = length > 0 ? (total / 2 - travelled) / length : 0;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    travelled += length;
  }
  return points[points.length - 1];
}
function nearestPointOnScreenPolyline(point, points) {
  let best = Infinity;
  for (let index = 0;index < points.length - 1; index += 1) {
    const a = points[index];
    const b = points[index + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy;
    let t = lengthSquared > 0 ? ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared : 0;
    t = Math.max(0, Math.min(1, t));
    best = Math.min(best, Math.hypot(point.x - (a.x + dx * t), point.y - (a.y + dy * t)));
  }
  return best;
}
function macroRoadHitContains(hit, point) {
  if (hit.kind === "road" && hit.points && hit.points.length > 1) {
    return nearestPointOnScreenPolyline(point, hit.points) <= hit.radius;
  }
  return Math.hypot(point.x - hit.x, point.y - hit.y) <= hit.radius;
}
function roadClassLabel(roadClass) {
  switch (roadClass) {
    case "arterial":
      return "arterial avenue";
    case "collector":
      return "district connector";
    case "local":
      return "block street";
    case "pedestrian":
      return "pedestrian promenade";
    case "private_drive":
      return "private drive";
  }
}
var ROAD_FILL = {
  arterial: "#4a4238",
  collector: "#39332c",
  local: "#2c2925",
  pedestrian: "#7a5a3b",
  private_drive: "#38322d"
};
var ROAD_CASING = {
  arterial: "#8a7962",
  collector: "#675b4b",
  local: "#463f36",
  pedestrian: "#a77a4f",
  private_drive: "#3a342e"
};
var ROAD_RENDER_SCALE = {
  arterial: 1.55,
  collector: 1.24,
  local: 0.94,
  pedestrian: 0.98,
  private_drive: 0.86
};
var DISTRICT_ACCENT = {
  downtown: "#d59a5f",
  entertainment: "#d59a5f",
  residential: "#c9a57a",
  waterfront: "#4f8fa6",
  civic: "#9b8bd0",
  industrial: "#8c9899",
  hillside: "#7fa06c",
  campus: "#7c8fb5",
  market: "#d39b5a",
  service: "#8c9899",
  rural: "#7d9e6c",
  mixed: "#a89a82"
};
var ROOF_COLORS = {
  hq_tower: { roof: "#4b5661", accent: "#5a6773", pad: "#34373a" },
  arena: { roof: "#755644", accent: "#8e6c54", pad: "#383632" },
  dome: { roof: "#755644", accent: "#8e6c54", pad: "#383632" },
  concert_hall: { roof: "#6b5647", accent: "#836a55", pad: "#383632" },
  studio: { roof: "#4e5359", accent: "#5c6269", pad: "#333436" },
  estate_compound: { roof: "#58483c", accent: "#6b5a4b", pad: "#2c2c24" },
  commercial: { roof: "#584c40", accent: "#695a49", pad: "#36322d" },
  shop: { roof: "#564b40", accent: "#675849", pad: "#36322d" },
  cafe: { roof: "#5d4d3d", accent: "#6f5b45", pad: "#36322d" },
  market: { roof: "#5b4a3b", accent: "#705a45", pad: "#36322d" },
  nightlife: { roof: "#4f423c", accent: "#6a5442", pad: "#342f2a" },
  station: { roof: "#4a4f55", accent: "#5a5f65", pad: "#34363a" },
  transit_hub: { roof: "#4a4f55", accent: "#5a5f65", pad: "#34363a" },
  hotel: { roof: "#4d5056", accent: "#5d6167", pad: "#36373a" },
  apartments: { roof: "#4a4d52", accent: "#5a5e63", pad: "#36373a" },
  dorm: { roof: "#4a4f50", accent: "#5a6060", pad: "#36373a" },
  park: { roof: "#3f4b3c", accent: "#4d5c48", pad: "#2d332b" },
  waterfront: { roof: "#3f4b3c", accent: "#4d5c48", pad: "#2d332b" },
  civic: { roof: "#4b4d54", accent: "#5d6069", pad: "#35363a" },
  school: { roof: "#4e4d49", accent: "#605f58", pad: "#35363a" },
  industrial: { roof: "#474a4b", accent: "#595d5e", pad: "#313233" },
  plaza: { roof: "#49443c", accent: "#5c554a", pad: "#36332e" },
  landmark: { roof: "#4d4a45", accent: "#625c50", pad: "#36332e" },
  house: { roof: "#524c45", accent: "#655d52", pad: "#34322e" },
  office: { roof: "#4b5259", accent: "#5a626a", pad: "#34363a" },
  filler: { roof: "#2d2925", accent: "#39332d", pad: "#252220" }
};
function roofColorsFor(parcel) {
  return ROOF_COLORS[parcel.kind] ?? ROOF_COLORS.commercial;
}
function partTone(role) {
  switch (role) {
    case "roof":
    case "wing":
    case "mansion":
    case "shop":
    case "station-hall":
    case "outbuilding":
    case "gatehouse":
      return "roof";
    case "roof-accent":
    case "canopy":
      return "accent";
    case "plaza":
    case "forecourt":
    case "apron":
    case "pocket-plaza":
    case "motor-court":
    case "courtyard":
    case "terrace":
    case "platform":
      return "stone";
    case "lawn":
    case "garden":
      return "green";
    case "pond":
    case "pool":
    case "fountain":
      return "water";
    case "arcade":
      return "amber";
    case "lamp":
      return "lamp";
    case "estate-wall":
    case "helipad":
    case "motif":
      return "gold";
    case "tree":
      return "green";
    default:
      return "line";
  }
}
function tint(color, alpha) {
  const hex = color.replace("#", "");
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}
function fillForRole(role, parcel) {
  const colors = roofColorsFor(parcel);
  const tone = partTone(role);
  switch (tone) {
    case "roof":
      return role === "mansion" ? colors.roof : role === "outbuilding" || role === "gatehouse" ? colors.accent : colors.roof;
    case "accent":
      return colors.accent;
    case "stone":
      return role === "platform" ? "#3b3d40" : role === "courtyard" ? "#2e2d2a" : tint(parcel.estate ? "#b8a37d" : "#9a8d75", 0.26);
    case "green":
      return tint("#6f8868", 0.46);
    case "water":
      return "#21414c";
    case "amber":
      return tint("#c18b4e", 0.34);
    case "gold":
      return tint("#c5b591", 0.18);
    case "lamp":
      return tint(AMBER, 0.9);
    default:
      return "rgba(0,0,0,0)";
  }
}
function strokeForRole(role, parcel) {
  const colors = roofColorsFor(parcel);
  const tone = partTone(role);
  switch (tone) {
    case "stone":
      return { color: "rgba(197,181,145,0.2)", width: 0.9 };
    case "green":
      return { color: "rgba(159,179,161,0.42)", width: 1 };
    case "water":
      return { color: "rgba(143,163,184,0.42)", width: 1 };
    case "amber":
      return { color: "rgba(214,168,107,0.5)", width: 1 };
    case "gold":
      return { color: "rgba(197,181,145,0.72)", width: role === "estate-wall" ? 2.4 : 1.2 };
    case "accent":
      return { color: tint(colors.accent, 0.85), width: 1 };
    case "roof":
      return { color: tint(colors.roof, 0.95), width: 1 };
    default:
      return {
        color: role === "hedge" || role === "tree" ? "rgba(159,179,161,0.42)" : role === "drive" || role === "promenade" ? "rgba(202,192,170,0.5)" : "rgba(197,181,145,0.38)",
        width: role === "estate-wall" ? 2.4 : role === "rib" ? 1.2 : 1.1
      };
  }
}

class MacroRenderer {
  cache = null;
  cacheKey = "";
  layout = null;
  labelBoxes = [];
  invalidate() {
    this.cache = null;
    this.cacheKey = "";
    this.layout = null;
    this.labelBoxes = [];
  }
  labelBoxList() {
    return this.labelBoxes.map((box) => ({ ...box }));
  }
  ensureCache(world, detail) {
    const key = `${detail}:${hashString(JSON.stringify(world))}`;
    if (this.cache && this.cacheKey === key && this.layout)
      return this.cache;
    const layout = buildTownLayout(world);
    this.layout = layout;
    const canvas = document.createElement("canvas");
    canvas.width = MACRO_CACHE_W;
    canvas.height = MACRO_CACHE_H;
    const ctx = canvas.getContext("2d");
    if (!ctx)
      return canvas;
    this.paintStatic(ctx, world, layout, detail);
    this.cache = canvas;
    this.cacheKey = key;
    return canvas;
  }
  paintStatic(ctx, world, layout, detail) {
    ctx.clearRect(0, 0, MACRO_CACHE_W, MACRO_CACHE_H);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.fillStyle = MAP_GROUND;
    ctx.fillRect(0, 0, MACRO_CACHE_W, MACRO_CACHE_H);
    ctx.strokeStyle = "rgba(143,163,184,0.028)";
    ctx.lineWidth = 1;
    for (let y = 26;y < MACRO_CACHE_H; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(MACRO_CACHE_W, y);
      ctx.stroke();
    }
    for (const district of layout.districts) {
      ctx.globalAlpha = 0.96;
      fillPolygon(ctx, district.polygon, district.wash);
      const accent = DISTRICT_ACCENT[district.zone] ?? "#9a8f7f";
      fillPolygon(ctx, district.polygon, tint(accent, 0.17));
      ctx.globalAlpha = 1;
      for (let index = 0;index < district.contourRings.length; index += 1) {
        const ring = district.contourRings[index];
        fillPolygon(ctx, ring, index % 2 === 0 ? "rgba(159,179,161,0.045)" : "rgba(197,181,145,0.028)");
        strokePolygon(ctx, ring, "rgba(176,178,154,0.15)", 1.1);
      }
      if (district.elevation > 0) {
        const inner = district.contourRings[0] ?? district.polygon;
        strokePolygon(ctx, inner, "rgba(197,181,145,0.13)", 1.2);
      }
    }
    for (const district of layout.districts) {
      strokePolygon(ctx, district.polygon, "rgba(214,198,170,0.44)", 1.7);
    }
    this.paintGlowPools(ctx, world, layout);
    for (const river of layout.rivers) {
      const fullWidth = (RIVER_WIDTH[river.width] ?? RIVER_WIDTH.medium) * MACRO_CACHE_W;
      smoothStrokePath(ctx, river.points);
      ctx.strokeStyle = "rgba(72,94,72,0.42)";
      ctx.lineWidth = fullWidth + fullWidth * 0.9 + 4;
      ctx.stroke();
      smoothStrokePath(ctx, river.points);
      ctx.strokeStyle = "#314138";
      ctx.lineWidth = fullWidth + 10;
      ctx.stroke();
      smoothStrokePath(ctx, river.points);
      ctx.strokeStyle = "#16252d";
      ctx.lineWidth = fullWidth;
      ctx.stroke();
      smoothStrokePath(ctx, river.points);
      ctx.strokeStyle = "rgba(116,149,158,0.18)";
      ctx.lineWidth = fullWidth * 0.55;
      ctx.stroke();
      ctx.save();
      ctx.strokeStyle = "rgba(197,181,145,0.22)";
      ctx.lineWidth = 1.1;
      ctx.setLineDash([]);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        const offset = fullWidth / 2 * side;
        river.points.forEach((point, index) => {
          const before = river.points[Math.max(0, index - 1)];
          const after = river.points[Math.min(river.points.length - 1, index + 1)];
          const tangent = { x: after.x - before.x, y: after.y - before.y };
          const length = Math.hypot(tangent.x, tangent.y) || 1;
          const normal = { x: -tangent.y / length, y: tangent.x / length };
          const p = toCanvas({ x: point.x + normal.x * (offset / MACRO_CACHE_W), y: point.y + normal.y * (offset / MACRO_CACHE_H) });
          if (index === 0)
            ctx.moveTo(p.x, p.y);
          else
            ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
      }
      ctx.restore();
    }
    this.paintParks(ctx, layout);
    this.paintRails(ctx, layout);
    const locationById = new Map(world.locations.map((location) => [location.id, location]));
    const kindByLocation = new Map(world.locations.map((location) => [location.id, locationKindOf(location)]));
    const routesById = new Map(layout.roads.map((route) => [route.id, route]));
    const authoredPrivateDrive = layout.roads.some((route) => route.roadClass === "private_drive" && !route.access);
    const renderRoutes = layout.roads.filter((route) => {
      if (!route.access)
        return true;
      if (route.roadClass !== "private_drive")
        return false;
      if (authoredPrivateDrive)
        return false;
      return Boolean(route.locationId && kindByLocation.get(route.locationId) === "estate_compound");
    });
    for (const route of renderRoutes) {
      if (route.points.length < 2)
        continue;
      const width = ROAD_WIDTH[route.roadClass] * ROAD_RENDER_SCALE[route.roadClass] * MACRO_CACHE_W;
      pathPolyline(ctx, route.points);
      ctx.strokeStyle = ROAD_CASING[route.roadClass];
      ctx.lineWidth = width + (route.roadClass === "arterial" ? 7 : 5);
      ctx.stroke();
    }
    for (const route of renderRoutes) {
      if (route.points.length < 2)
        continue;
      const width = ROAD_WIDTH[route.roadClass] * ROAD_RENDER_SCALE[route.roadClass] * MACRO_CACHE_W;
      pathPolyline(ctx, route.points);
      ctx.strokeStyle = ROAD_FILL[route.roadClass];
      ctx.lineWidth = width;
      ctx.stroke();
    }
    for (const route of renderRoutes) {
      if (route.roadClass !== "arterial" || route.points.length < 2)
        continue;
      pathPolyline(ctx, route.points);
      ctx.strokeStyle = "rgba(232,218,190,0.52)";
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 14]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const route of renderRoutes) {
      if (route.roadClass !== "pedestrian" || route.points.length < 2)
        continue;
      const samples = this.sampleRouteCss(route, 0.035);
      for (const sample of samples) {
        const p = toCanvas(sample.point);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(230,181,108,0.55)";
        ctx.fill();
      }
    }
    this.paintJunctions(ctx, layout);
    this.paintBridges(ctx, layout);
    this.paintParcels(ctx, layout, locationById, detail, routesById);
  }
  sampleRouteCss(route, step) {
    const samples = [];
    let travelled = 0;
    let next = step * 0.5;
    for (let index = 0;index < route.points.length - 1; index += 1) {
      const a = route.points[index];
      const b = route.points[index + 1];
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      if (length < 1e-7)
        continue;
      while (next <= travelled + length) {
        const t = (next - travelled) / length;
        samples.push({
          point: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
          tangent: { x: (b.x - a.x) / length, y: (b.y - a.y) / length }
        });
        next += step;
      }
      travelled += length;
    }
    return samples;
  }
  paintGlowPools(ctx, world, layout) {
    const pools = [];
    for (const district of layout.districts) {
      if (district.zone === "entertainment" || district.zone === "market" || district.zone === "downtown") {
        pools.push(district.centroid);
      }
    }
    const seen = new Set;
    for (const pool of pools) {
      const key = `${pool.x.toFixed(2)}:${pool.y.toFixed(2)}`;
      if (seen.has(key))
        continue;
      seen.add(key);
      const p = toCanvas(pool);
      const radius = 0.14 * MACRO_CACHE_W;
      const gradient = ctx.createRadialGradient(p.x, p.y, 8, p.x, p.y, radius);
      gradient.addColorStop(0, "rgba(214,160,88,0.12)");
      gradient.addColorStop(0.45, "rgba(204,147,79,0.045)");
      gradient.addColorStop(1, "rgba(204,147,79,0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  paintParks(ctx, layout) {
    for (const park of layout.parks) {
      fillPolygon(ctx, park.polygon, "rgba(111,136,104,0.3)");
      strokePolygon(ctx, park.polygon, "rgba(159,179,161,0.32)", 1.3);
      for (const path of park.paths) {
        smoothStrokePath(ctx, path);
        ctx.strokeStyle = "rgba(202,188,156,0.34)";
        ctx.lineWidth = 2.1;
        ctx.stroke();
      }
      if (park.pond) {
        const center = toCanvas(park.pond.center);
        ctx.beginPath();
        ctx.ellipse(center.x, center.y, park.pond.rx * MACRO_CACHE_W, park.pond.ry * MACRO_CACHE_H, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(35,64,74,0.64)";
        ctx.fill();
        ctx.strokeStyle = "rgba(143,163,184,0.25)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if (park.fountain) {
        const center = toCanvas(park.fountain.center);
        const rx = park.fountain.radius * MACRO_CACHE_W;
        const ry = park.fountain.radius * MACRO_CACHE_H;
        ctx.beginPath();
        ctx.ellipse(center.x, center.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(197,181,145,0.48)";
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(center.x, center.y, rx * 0.46, ry * 0.46, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(35,64,74,0.52)";
        ctx.fill();
      }
      for (const tree of park.trees) {
        const center = toCanvas(tree.point);
        for (const factor of [1, 0.62]) {
          ctx.beginPath();
          ctx.ellipse(center.x, center.y, tree.radius * factor * MACRO_CACHE_W, tree.radius * factor * MACRO_CACHE_H, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(159,179,161,${factor === 1 ? 0.34 : 0.2})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }
  }
  paintRails(ctx, layout) {
    for (const rail of layout.rails) {
      if (rail.points.length < 2)
        continue;
      smoothStrokePath(ctx, rail.points);
      ctx.strokeStyle = "rgba(16,19,21,0.9)";
      ctx.lineWidth = 12;
      ctx.stroke();
      smoothStrokePath(ctx, rail.points);
      ctx.strokeStyle = "rgba(130,118,96,0.58)";
      ctx.lineWidth = 8;
      ctx.stroke();
      for (const tie of rail.ties) {
        const p = toCanvas(tie.point);
        const half = 0.0055 * MACRO_CACHE_W;
        const nx = -Math.sin(tie.angle);
        const ny = Math.cos(tie.angle);
        ctx.beginPath();
        ctx.moveTo(p.x - nx * half, p.y - ny * half * 0.62);
        ctx.lineTo(p.x + nx * half, p.y + ny * half * 0.62);
        ctx.strokeStyle = "rgba(224,206,168,0.55)";
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
      for (const side of [-1, 1]) {
        const offsetPoints = rail.points.map((point, index) => {
          const before = rail.points[Math.max(0, index - 1)];
          const after = rail.points[Math.min(rail.points.length - 1, index + 1)];
          const tangent = { x: after.x - before.x, y: after.y - before.y };
          const length = Math.hypot(tangent.x, tangent.y) || 1;
          return {
            x: point.x - tangent.y / length * side * 0.0019,
            y: point.y + tangent.x / length * side * 0.0019
          };
        });
        smoothStrokePath(ctx, offsetPoints);
        ctx.strokeStyle = "rgba(197,181,145,0.6)";
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    }
  }
  paintJunctions(ctx, layout) {
    for (const node of layout.graph.nodes) {
      const incident = layout.graph.edges.filter((edge) => edge.from === node.id || edge.to === node.id);
      const degree = incident.length;
      if (node.kind !== "roundabout" && node.kind !== "plaza" && degree < 3)
        continue;
      const maxWidth = incident.reduce((max, edge) => Math.max(max, ROAD_WIDTH[edge.roadClass] * MACRO_CACHE_W), 3);
      const point = toCanvas(node.point);
      if (node.kind === "roundabout") {
        const radius = Math.max(24, maxWidth * 1.05 + 8);
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius + 4, 0, Math.PI * 2);
        ctx.fillStyle = ROAD_CASING.arterial;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = ROAD_FILL.arterial;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius * 0.46, 0, Math.PI * 2);
        ctx.fillStyle = "#2d352f";
        ctx.fill();
        ctx.strokeStyle = "rgba(197,181,145,0.46)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (node.kind === "plaza") {
        const radius = Math.max(18, maxWidth * 0.85 + 6);
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(70,61,47,0.76)";
        ctx.fill();
        ctx.strokeStyle = "rgba(197,181,145,0.5)";
        ctx.lineWidth = 1.3;
        ctx.stroke();
      } else if (node.kind === "gate") {
        const radius = Math.max(4, maxWidth * 0.28);
        ctx.fillStyle = "rgba(197,181,145,0.68)";
        ctx.fillRect(point.x - radius - 3, point.y - 2, radius * 0.7, 6);
        ctx.fillRect(point.x + radius + 1, point.y - 2, radius * 0.7, 6);
      } else {
        const radius = maxWidth / 2 + 1.2;
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = "#2a2724";
        ctx.fill();
      }
    }
  }
  paintBridges(ctx, layout) {
    for (const bridge of layout.bridges) {
      const center = toCanvas(bridge.point);
      const angle = bridge.angle;
      const length = bridge.span * MACRO_CACHE_W;
      const width = Math.max(9, (bridge.kind === "rail" ? 0.008 : ROAD_WIDTH[bridge.roadClass] + 0.007) * MACRO_CACHE_W);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const transform = (lx, ly) => ({
        x: center.x + lx * cos - ly * sin,
        y: center.y + lx * sin + ly * cos
      });
      const halfLength = length / 2;
      const halfWidth = width / 2;
      const flared = [
        transform(-halfLength, -halfWidth),
        transform(-halfLength, -halfWidth + 2.5),
        transform(-halfLength + 7, -halfWidth - 3),
        transform(halfLength - 7, -halfWidth - 3),
        transform(halfLength, -halfWidth + 2.5),
        transform(halfLength, halfWidth - 2.5),
        transform(halfLength - 7, halfWidth + 3),
        transform(-halfLength + 7, halfWidth + 3),
        transform(-halfLength, halfWidth - 2.5)
      ];
      ctx.beginPath();
      flared.forEach((p, index) => {
        if (index === 0)
          ctx.moveTo(p.x, p.y);
        else
          ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.fillStyle = bridge.kind === "rail" ? "#3a342c" : "#4a5158";
      ctx.fill();
      ctx.strokeStyle = "rgba(197,181,145,0.55)";
      ctx.lineWidth = 1.3;
      ctx.stroke();
      for (const sign of [-1, 1]) {
        const inner = transform(sign * (halfLength - 6), 0);
        const normal = { x: -Math.sin(angle), y: Math.cos(angle) };
        ctx.beginPath();
        ctx.moveTo(inner.x - normal.x * (halfWidth + 2), inner.y - normal.y * (halfWidth + 2));
        ctx.lineTo(inner.x + normal.x * (halfWidth + 2), inner.y + normal.y * (halfWidth + 2));
        ctx.strokeStyle = "rgba(197,181,145,0.48)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }
  }
  paintParcels(ctx, layout, locationById, detail, routesById) {
    const fillers = layout.parcels.filter((parcel) => parcel.filler);
    const real = layout.parcels.filter((parcel) => !parcel.filler).sort((a, b) => {
      const priority = (parcel) => {
        if (parcel.estate)
          return 3;
        if (parcel.special === "park")
          return 0;
        return parcel.isLandmark ? 2 : 1;
      };
      return priority(a) - priority(b);
    });
    const drawParcel = (parcel, filler) => {
      if (parcel.special === "park" && parcel.parts.length === 0)
        return;
      const alpha = filler ? 0.7 : 1;
      ctx.globalAlpha = alpha;
      if (!filler) {
        fillPolygon(ctx, parcel.points, tint(roofColorsFor(parcel).pad, parcel.estate ? 0.66 : 0.5));
        strokePolygon(ctx, parcel.points, parcel.estate || parcel.isLandmark ? "rgba(197,181,145,0.38)" : "rgba(143,163,184,0.16)", parcel.estate ? 1.5 : 1);
      }
      for (const part of parcel.parts) {
        const tone = partTone(part.role);
        if (part.shape === "ellipse") {
          const center = transformedEllipseCenter(part, parcel);
          const p = toCanvas(center);
          const rx = (part.rx ?? 0.01) * MACRO_CACHE_W;
          const ry = (part.ry ?? 0.01) * MACRO_CACHE_H;
          if (rx <= 0 || ry <= 0)
            continue;
          const stroke = strokeForRole(part.role, parcel);
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, rx, ry, parcel.angle, 0, Math.PI * 2);
          if (!part.strokeOnly) {
            ctx.fillStyle = fillForRole(part.role, parcel);
            ctx.fill();
          }
          ctx.strokeStyle = stroke.color;
          ctx.lineWidth = stroke.width;
          ctx.stroke();
          if (part.role === "tree") {
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, rx * 0.62, ry * 0.62, parcel.angle, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(159,179,161,0.3)";
            ctx.lineWidth = 1;
            ctx.stroke();
          }
          if (part.role === "fountain" || part.role === "helipad") {
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, rx * 0.45, ry * 0.45, parcel.angle, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(197,181,145,0.35)";
            ctx.lineWidth = 0.9;
            ctx.stroke();
          }
          continue;
        }
        const points = transformPartPoint(part, parcel);
        if (!points || points.length === 0)
          continue;
        if (part.shape === "line") {
          if (points.length < 2)
            continue;
          pathPolyline(ctx, points);
          ctx.strokeStyle = strokeForRole(part.role, parcel).color;
          ctx.lineWidth = part.role === "rib" ? 0.95 : 1.25;
          ctx.stroke();
          continue;
        }
        const stroke = strokeForRole(part.role, parcel);
        if (!part.strokeOnly) {
          fillPolygon(ctx, points, fillForRole(part.role, parcel));
        } else if (tone === "stone" || tone === "gold") {
          fillPolygon(ctx, points, fillForRole(part.role, parcel));
        }
        strokePolygon(ctx, points, stroke.color, part.role === "estate-wall" ? 2.2 : stroke.width);
        if (part.role === "mansion" || part.role === "roof" || part.role === "wing") {
          const midA = points[0];
          const midB = points[1];
          ctx.beginPath();
          ctx.moveTo((midA.x + midB.x) / 2 * MACRO_CACHE_W, (midA.y + midB.y) / 2 * MACRO_CACHE_H);
          const lastA = points[2];
          const lastB = points[3];
          ctx.lineTo((lastA.x + lastB.x) / 2 * MACRO_CACHE_W, (lastA.y + lastB.y) / 2 * MACRO_CACHE_H);
          ctx.strokeStyle = "rgba(17,19,22,0.22)";
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }
      if (!filler && parcel.estate) {
        const frontA = parcel.points[0];
        const frontB = parcel.points[1];
        const center = parcel.center;
        const direction = { x: center.x - (frontA.x + frontB.x) / 2, y: center.y - (frontA.y + frontB.y) / 2 };
        const length = Math.hypot(direction.x, direction.y) || 1;
        const gate = {
          x: (frontA.x + frontB.x) / 2 + direction.x / length * 0.006,
          y: (frontA.y + frontB.y) / 2 + direction.y / length * 0.006
        };
        const p = toCanvas(gate);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(197,181,145,0.85)";
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    for (const parcel of fillers)
      drawParcel(parcel, true);
    for (const parcel of real)
      drawParcel(parcel, false);
    if (detail === "low") {
      ctx.globalAlpha = 1;
    }
  }
  drawDistrictLabels(ctx, layout, toScreen, width, height) {
    const font = "700 11px ui-sans-serif, system-ui, sans-serif";
    for (const district of layout.districts) {
      const point = toScreen(district.labelPoint);
      if (point.x < 10 || point.x > width - 10 || point.y < 10 || point.y > height - 10)
        continue;
      const text = district.name.toUpperCase();
      ctx.font = font;
      const textWidth = ctx.measureText(text).width;
      const boxWidth = textWidth + 12;
      const boxHeight = 18;
      let placed = null;
      for (const dy of [0, -16, 16, -32, 32]) {
        const left = Math.max(6, Math.min(width - boxWidth - 6, point.x - boxWidth / 2));
        const top = Math.max(6, Math.min(height - boxHeight - 6, point.y - boxHeight / 2 + dy));
        const rect = {
          left: left - LABEL_PAD,
          top: top - LABEL_PAD,
          right: left + boxWidth + LABEL_PAD,
          bottom: top + boxHeight + LABEL_PAD
        };
        const collides = this.labelBoxes.some((box) => {
          const overlapX = Math.min(rect.right, box.right) - Math.max(rect.left, box.left);
          const overlapY = Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top);
          return overlapX > 0 && overlapY > 0;
        });
        if (!collides) {
          placed = { left, top };
          break;
        }
      }
      if (!placed)
        continue;
      const accent = DISTRICT_ACCENT[district.zone] ?? "#9a8f7f";
      ctx.fillStyle = "rgba(17,19,22,0.78)";
      ctx.fillRect(placed.left, placed.top, boxWidth, boxHeight);
      ctx.strokeStyle = tint(accent, 0.55);
      ctx.lineWidth = 0.8;
      ctx.strokeRect(placed.left + 0.5, placed.top + 0.5, boxWidth - 1, boxHeight - 1);
      ctx.fillStyle = "#e8dcc3";
      ctx.font = font;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, placed.left + boxWidth / 2, placed.top + boxHeight / 2 + 0.5);
      this.labelBoxes.push({
        kind: "road",
        id: `district:${district.id}`,
        text,
        left: placed.left - LABEL_PAD,
        top: placed.top - LABEL_PAD,
        right: placed.left + boxWidth + LABEL_PAD,
        bottom: placed.top + boxHeight + LABEL_PAD
      });
    }
  }
  styleLabel(ctx, primary, active, width = 1400) {
    ctx.font = primary || active ? "700 12px ui-monospace, SFMono-Regular, monospace" : "600 11px ui-monospace, SFMono-Regular, monospace";
  }
  drawLabel(ctx, text, marker, radius, width, height, options) {
    this.styleLabel(ctx, options.primary, options.active, width);
    const textWidth = ctx.measureText(text).width;
    const edgePad = 6;
    const preferredRaw = macroLabelPlacement(marker, radius, textWidth, width, height);
    const gap = radius + 6;
    const aboveY = Math.max(edgePad + 6, marker.y - radius - 10);
    const belowY = Math.min(height - edgePad - 6, marker.y + radius + 14);
    const raw = [preferredRaw];
    const anchor = (x, y, align) => {
      const left = align === "right" ? x - textWidth : align === "center" ? x - textWidth / 2 : x;
      raw.push({ x, y, align, left, top: y - 6, right: left + textWidth, bottom: y + 6 });
    };
    anchor(marker.x - gap, preferredRaw.y, "right");
    anchor(marker.x + gap, preferredRaw.y, "left");
    anchor(marker.x - gap, aboveY, "right");
    anchor(marker.x + gap, aboveY, "left");
    anchor(marker.x - gap, belowY, "right");
    anchor(marker.x + gap, belowY, "left");
    anchor(marker.x, aboveY, "center");
    anchor(marker.x, belowY, "center");
    const candidates = raw.map((candidate) => ({
      ...candidate,
      left: candidate.left - LABEL_PAD,
      top: candidate.top - LABEL_PAD,
      right: candidate.right + LABEL_PAD,
      bottom: candidate.bottom + LABEL_PAD
    }));
    const clipped = (candidate) => Math.max(0, edgePad - candidate.left) + Math.max(0, candidate.right - (width - edgePad)) + Math.max(0, edgePad - candidate.top) + Math.max(0, candidate.bottom - (height - edgePad));
    const covered = (candidate) => {
      let total = 0;
      for (const box of this.labelBoxes) {
        const overlapX = Math.min(candidate.right, box.right) - Math.max(candidate.left, box.left);
        const overlapY = Math.min(candidate.bottom, box.bottom) - Math.max(candidate.top, box.top);
        if (overlapX > 0 && overlapY > 0)
          total += overlapX * overlapY;
      }
      return total;
    };
    let placement = null;
    for (const candidate of candidates) {
      if (clipped(candidate) === 0 && covered(candidate) === 0) {
        placement = candidate;
        break;
      }
    }
    if (!placement)
      return;
    ctx.textAlign = placement.align;
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(17,19,22,0.92)";
    ctx.strokeText(text, placement.x, placement.y);
    ctx.fillStyle = options.color;
    ctx.fillText(text, placement.x, placement.y);
    this.labelBoxes.push({
      kind: options.kind,
      id: options.id,
      text,
      left: placement.left,
      top: placement.top,
      right: placement.right,
      bottom: placement.bottom
    });
  }
  drawHoverCard(ctx, marker, title, meta, width, height, radius) {
    ctx.font = "600 12px ui-sans-serif, system-ui, sans-serif";
    const titleWidth = ctx.measureText(title).width;
    ctx.font = "11px ui-sans-serif, system-ui, sans-serif";
    const metaWidth = ctx.measureText(meta).width;
    const cardWidth = Math.ceil(Math.max(titleWidth, metaWidth) + 30);
    const cardHeight = 46;
    let x = marker.x + radius + 12;
    if (x + cardWidth > width - 8)
      x = marker.x - radius - 12 - cardWidth;
    x = Math.max(8, Math.min(width - cardWidth - 8, x));
    let y = marker.y - cardHeight - 10;
    if (y < 8)
      y = marker.y + radius + 12;
    y = Math.max(8, Math.min(height - cardHeight - 8, y));
    roundRectPath(ctx, x, y, cardWidth, cardHeight, 6);
    ctx.fillStyle = "rgba(22,20,18,0.96)";
    ctx.fill();
    ctx.strokeStyle = "rgba(197,181,145,0.8)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + 13, y + 15, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = AMBER;
    ctx.fill();
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = "600 12px ui-sans-serif, system-ui, sans-serif";
    ctx.fillStyle = "#e8dcc3";
    ctx.fillText(title, x + 22, y + 16);
    ctx.font = "11px ui-sans-serif, system-ui, sans-serif";
    ctx.fillStyle = "rgba(203,196,182,0.78)";
    ctx.fillText(meta, x + 12, y + 34);
  }
  drawParcelHighlight(ctx, parcel, strong, project) {
    const screenPoints = parcel.points.map((point) => project(point));
    ctx.beginPath();
    screenPoints.forEach((point, index) => {
      if (index === 0)
        ctx.moveTo(point.x, point.y);
      else
        ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    ctx.fillStyle = strong ? "rgba(210,176,116,0.14)" : "rgba(210,176,116,0.06)";
    ctx.fill();
    ctx.strokeStyle = strong ? "rgba(226,197,139,0.9)" : "rgba(197,181,145,0.42)";
    ctx.lineWidth = strong ? 1.8 : 1.1;
    ctx.stroke();
  }
  draw(canvas, options) {
    const {
      world,
      detail,
      camera,
      width,
      height,
      dpr,
      pinsByLocation,
      hoverLocationId,
      activeLocationId
    } = options;
    const hoverRoadId = options.hoverRoadId ?? null;
    const labelsMode = options.labelsMode ?? "auto";
    const interiorLocationIds = options.interiorLocationIds ?? new Set;
    const locationStates = options.locationStates ?? {};
    const animTime = options.animTime ?? 0;
    const cache = this.ensureCache(world, detail);
    const layout = this.layout;
    const ctx = canvas.getContext("2d");
    if (!ctx || !layout)
      return [];
    this.labelBoxes = [];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = MAP_BG;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "rgba(143,163,184,0.026)";
    ctx.lineWidth = 1;
    for (let x = 0.5;x < width; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0.5;y < height; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    const fit = macroFitScale(width, height, world);
    const scale = fit * camera.zoom;
    const toScreen = (point) => macroScreenPoint(point, camera, width, height, world);
    const anchorById = new Map(layout.anchors.map((anchor) => [anchor.locationId, anchor]));
    const parcelById = new Map(layout.parcels.map((parcel) => [parcel.id, parcel]));
    const locationById = new Map(world.locations.map((location) => [location.id, location]));
    const routeById = new Map(layout.roads.map((route) => [route.id, route]));
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-camera.x * MACRO_CACHE_W, -camera.y * MACRO_CACHE_H);
    ctx.drawImage(cache, 0, 0);
    ctx.restore();
    if (activeLocationId) {
      const active = anchorById.get(activeLocationId);
      const parcel = active?.parcelId ? parcelById.get(active.parcelId) : null;
      if (parcel)
        this.drawParcelHighlight(ctx, parcel, false, toScreen);
    }
    if (hoverLocationId) {
      const anchor = anchorById.get(hoverLocationId);
      const parcel = anchor?.parcelId ? parcelById.get(anchor.parcelId) : null;
      if (parcel)
        this.drawParcelHighlight(ctx, parcel, true, toScreen);
    }
    const hoverRoute = hoverRoadId ? routeById.get(hoverRoadId) : null;
    if (hoverRoute && hoverRoute.points.length >= 2) {
      const screenPoints = hoverRoute.points.map(toScreen);
      ctx.beginPath();
      screenPoints.forEach((point, index) => {
        if (index === 0)
          ctx.moveTo(point.x, point.y);
        else
          ctx.lineTo(point.x, point.y);
      });
      ctx.strokeStyle = "rgba(214,171,104,0.22)";
      ctx.lineWidth = 13;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.strokeStyle = "rgba(236,200,138,0.86)";
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    const breadcrumbs = options.breadcrumbs ?? [];
    breadcrumbs.forEach((crumb, index) => {
      if (crumb.fromLocationId === crumb.toLocationId)
        return;
      const from = locationById.get(crumb.fromLocationId);
      const to = locationById.get(crumb.toLocationId);
      if (!from || !to)
        return;
      const a = toScreen({ x: from.x, y: from.y });
      const b = toScreen({ x: to.x, y: to.y });
      const alpha = Math.min(0.6, 0.2 + index * 0.14);
      ctx.save();
      ctx.setLineDash([3, 6]);
      ctx.strokeStyle = `rgba(200,167,106,${alpha})`;
      ctx.lineWidth = 1.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(a.x, a.y, 2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(200,167,106,${alpha + 0.16})`;
      ctx.fill();
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const arrow = 6;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - Math.cos(angle - 0.5) * arrow, b.y - Math.sin(angle - 0.5) * arrow);
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - Math.cos(angle + 0.5) * arrow, b.y - Math.sin(angle + 0.5) * arrow);
      ctx.strokeStyle = `rgba(226,197,139,${alpha + 0.2})`;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();
    });
    const hits = [];
    const markerHits = new Map;
    const povLocationId = options.povLocationId ?? null;
    const labelRequests = [];
    for (const location of world.locations) {
      const anchor = anchorById.get(location.id);
      if (!anchor)
        continue;
      const screen = toScreen(anchor.point);
      const primary = anchor.isLandmark || location.importance === "primary";
      const landmarkPin = anchor.isLandmark || location.isLandmark === true;
      const radius = landmarkPin ? 6.5 : anchor.kind === "estate_compound" ? 5 : location.category === "transit" ? primary ? 5.2 : 4 : primary ? 4.3 : 3.2;
      const pins = pinsByLocation[location.id] ?? [];
      const visiblePins = pins.slice(0, 4);
      const active = location.id === activeLocationId;
      const hovered = location.id === hoverLocationId;
      const pinInfo = locationStates[location.id];
      const pinState = pinInfo?.state ?? (interiorLocationIds.has(location.id) ? "ready" : "shell");
      const stateColor = pinState === "explored" ? SAGE : pinState === "ready" ? SAND : pinState === "shell" ? STEEL : LAVENDER;
      const stateFill = pinState === "explored" ? "#23302a" : pinState === "ready" ? "#2a2618" : pinState === "shell" ? "#1b1d20" : "#241f2c";
      const markerShape = landmarkPin ? "star" : markerShapeFor(location.category, anchor.kind);
      if (landmarkPin) {
        ctx.beginPath();
        ctx.arc(screen.x, screen.y, radius + 3.6, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(197,181,145,0.11)";
        ctx.fill();
        ctx.strokeStyle = "rgba(197,181,145,0.42)";
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      traceMarkerShape(ctx, screen.x, screen.y, radius, markerShape);
      ctx.fillStyle = active ? "#2a2a25" : stateFill;
      ctx.fill();
      if (pinState === "shell")
        ctx.setLineDash([1.4, 2]);
      ctx.strokeStyle = primary || active ? GOLD : stateColor;
      ctx.lineWidth = primary || active ? landmarkPin ? 1.9 : 1.5 : 1.05;
      ctx.stroke();
      ctx.setLineDash([]);
      const glyph = Math.max(1.25, radius * 0.44);
      if (pinState === "explored") {
        ctx.beginPath();
        ctx.moveTo(screen.x - glyph * 0.85, screen.y + glyph * 0.05);
        ctx.lineTo(screen.x - glyph * 0.15, screen.y + glyph * 0.72);
        ctx.lineTo(screen.x + glyph * 0.9, screen.y - glyph * 0.62);
        ctx.strokeStyle = "#f1e8d7";
        ctx.lineWidth = 1.05;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();
      } else if (pinState === "ready") {
        ctx.strokeStyle = "#f1e8d7";
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(screen.x - glyph * 0.6, screen.y + glyph * 0.8);
        ctx.lineTo(screen.x - glyph * 0.6, screen.y - glyph * 0.8);
        ctx.lineTo(screen.x + glyph * 0.6, screen.y - glyph * 0.45);
        ctx.lineTo(screen.x + glyph * 0.6, screen.y + glyph * 1.05);
        ctx.stroke();
      } else if (pinState === "generating") {
        const progress = pinInfo?.progress ?? (animTime * 0.45 % 1 + 1) % 1;
        ctx.beginPath();
        ctx.arc(screen.x, screen.y, radius + 5, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(165,160,192,0.26)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(screen.x, screen.y, radius + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.04, Math.min(1, progress)));
        ctx.strokeStyle = LAVENDER;
        ctx.lineWidth = 1.7;
        ctx.lineCap = "round";
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(screen.x, screen.y, 1.5, 0, Math.PI * 2);
        ctx.fillStyle = "#f1e8d7";
        ctx.fill();
      }
      if (active) {
        ctx.beginPath();
        ctx.arc(screen.x, screen.y, radius + 3.2, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(226,197,139,0.7)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if (hovered) {
        ctx.beginPath();
        ctx.arc(screen.x, screen.y, radius + 4.5, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(226,197,139,0.85)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if (visiblePins.length >= 2) {
        const clusterX = (visiblePins.length - 1) * 3.6 + 8;
        ctx.beginPath();
        ctx.ellipse(screen.x, screen.y - 15, clusterX, 6.6, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(17,19,22,0.58)";
        ctx.fill();
        ctx.strokeStyle = "rgba(226,197,139,0.4)";
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      visiblePins.forEach((pin, index) => {
        const pinX = screen.x - (visiblePins.length - 1) * 3.6 + index * 7.2;
        const pinY = screen.y - 13 - index % 2 * 4;
        ctx.beginPath();
        ctx.arc(pinX, pinY, 3.1, 0, Math.PI * 2);
        ctx.fillStyle = pin.color;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1;
        ctx.stroke();
      });
      if (pins.length > 4) {
        ctx.font = "600 11px ui-monospace, monospace";
        ctx.fillStyle = STEEL;
        ctx.textAlign = "left";
        ctx.fillText(`+${pins.length - 4}`, screen.x + 11, screen.y - 27);
      }
      const focusRank = location.id === activeLocationId ? 0 : location.id === hoverLocationId ? 1 : location.id === povLocationId ? 2 : 3;
      const priority = focusRank < 3 ? 0 : primary ? 1 : 2;
      const showLabel = priority === 0 || labelsMode === "all" || labelsMode === "auto" && (primary || detail === "high");
      if (showLabel) {
        labelRequests.push({
          id: location.id,
          name: location.name,
          screen,
          radius,
          primary,
          active,
          priority,
          focusRank
        });
      }
      const markerHit = { id: location.id, kind: "location", x: screen.x, y: screen.y, radius: 16 };
      hits.push(markerHit);
      markerHits.set(location.id, markerHit);
      const parcel = anchor.parcelId ? parcelById.get(anchor.parcelId) : null;
      if (parcel) {
        hits.push({
          id: location.id,
          kind: "location",
          x: screen.x,
          y: screen.y,
          radius: 0,
          points: parcel.points.map(toScreen)
        });
      }
    }
    const drawLocationLabel = (request) => {
      this.drawLabel(ctx, request.name, request.screen, request.radius, width, height, {
        primary: request.primary,
        active: request.active,
        color: request.active ? "#f0e2c2" : request.primary ? "#dbc7a2" : "#98a2aa",
        kind: "location",
        id: request.id
      });
    };
    const orderedLabels = [...labelRequests].sort((a, b) => a.priority - b.priority || a.focusRank - b.focusRank);
    for (const request of orderedLabels) {
      if (request.priority === 0)
        drawLocationLabel(request);
    }
    for (const request of orderedLabels) {
      if (request.priority === 1)
        drawLocationLabel(request);
    }
    this.drawDistrictLabels(ctx, layout, toScreen, width, height);
    for (const request of orderedLabels) {
      if (request.priority === 2)
        drawLocationLabel(request);
    }
    for (const link of options.transit ?? []) {
      const from = locationById.get(link.fromLocationId);
      const to = link.toLocationId ? locationById.get(link.toLocationId) : undefined;
      if (!from || !to || from.id === to.id)
        continue;
      const a = toScreen({ x: from.x, y: from.y });
      const b = toScreen({ x: to.x, y: to.y });
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = "rgba(197,181,145,0.72)";
      ctx.lineWidth = 1.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const arrow = 7;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - Math.cos(angle - 0.5) * arrow, b.y - Math.sin(angle - 0.5) * arrow);
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - Math.cos(angle + 0.5) * arrow, b.y - Math.sin(angle + 0.5) * arrow);
      ctx.strokeStyle = "rgba(226,197,139,0.9)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const label = ["in transit", link.label].filter(Boolean).join(" · ");
      ctx.font = "600 11px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const width = ctx.measureText(label).width + 12;
      ctx.fillStyle = "rgba(17,19,22,0.92)";
      ctx.fillRect(midX - width / 2, midY - 8, width, 16);
      ctx.strokeStyle = "rgba(197,181,145,0.6)";
      ctx.lineWidth = 0.8;
      ctx.strokeRect(midX - width / 2, midY - 8, width, 16);
      ctx.fillStyle = "#e5dccb";
      ctx.fillText(label, midX, midY + 0.5);
      ctx.restore();
    }
    for (const route of layout.roads) {
      if (route.points.length < 2)
        continue;
      const isDrawn = !route.access || route.roadClass === "private_drive" && Boolean(route.locationId && locationById.get(route.locationId)?.kind === "estate_compound");
      if (!isDrawn)
        continue;
      const screenPoints = route.points.map(toScreen);
      const midpoint = toScreen(routeMidpoint(route));
      hits.push({
        id: route.id,
        kind: "road",
        x: midpoint.x,
        y: midpoint.y,
        radius: 8,
        points: screenPoints
      });
    }
    if (hoverRoute) {
      const midpoint = toScreen(routeMidpoint(hoverRoute));
      this.drawLabel(ctx, hoverRoute.name, midpoint, 2, width, height, {
        primary: false,
        active: true,
        color: "#f0e2c2",
        kind: "road",
        id: hoverRoute.id
      });
      this.drawHoverCard(ctx, midpoint, hoverRoute.name, `${roadClassLabel(hoverRoute.roadClass)} route`, width, height, 2);
    }
    if (hoverLocationId) {
      const location = locationById.get(hoverLocationId);
      const anchor = anchorById.get(hoverLocationId);
      if (location && anchor) {
        const screen = toScreen(anchor.point);
        const parcel = anchor.parcelId ? parcelById.get(anchor.parcelId) : null;
        if (!parcel) {
          const bridge = layout.bridges.find((candidate) => candidate.locationId === location.id);
          if (bridge) {
            const p = toScreen(bridge.point);
            ctx.beginPath();
            ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(226,197,139,0.85)";
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }
        const pinInfo = locationStates[location.id];
        const stateMeta = pinInfo ? ` · ${pinInfo.label ?? pinInfo.state}${pinInfo.state === "generating" && pinInfo.progress !== undefined ? ` ${Math.round(pinInfo.progress * 100)}%` : ""}` : "";
        this.drawHoverCard(ctx, screen, location.name, `${locationRoleLabel(location)} · ${anchor.districtName}${interiorLocationIds.has(location.id) ? "" : " · No interior yet"}${stateMeta}`, width, height, 5);
      }
    }
    return hits;
  }
}

// src/core/furnitureKit.ts
var p = (shape, x, y, z, w, d, h, color, rim = false) => ({ shape, x, y, z, w, d, h, color, rim });
function legs(xs, ys, height, color = "woodDark") {
  const parts = [];
  for (const x of xs)
    for (const y of ys)
      parts.push(p("box", x, y, 0, 0.07, 0.07, height, color));
  return parts;
}
function seatParts() {
  return [
    p("box", 0.04, 0.08, 0, 0.88, 0.07, 0.28, "woodDark"),
    p("box", 0.04, 0.85, 0, 0.88, 0.07, 0.28, "woodDark"),
    p("box", 0.02, 0.02, 0.28, 0.96, 0.94, 0.2, "cloth", true),
    p("box", 0.04, 0.02, 0.48, 0.92, 0.16, 0.42, "cloth", true),
    p("box", 0.02, 0.04, 0.48, 0.08, 0.86, 0.26, "clothWarm", true),
    p("box", 0.9, 0.04, 0.48, 0.08, 0.86, 0.26, "clothWarm", true),
    p("box", 0.12, 0.12, 0.56, 0.22, 0.16, 0.12, "linen", true),
    p("box", 0.66, 0.12, 0.56, 0.22, 0.16, 0.12, "linen", true)
  ];
}
function tableParts(tuckedChairs) {
  const parts = [
    p("box", 0.04, 0.12, 0.72, 0.92, 0.76, 0.1, "wood", true),
    p("box", 0.08, 0.16, 0.64, 0.84, 0.68, 0.08, "woodDark"),
    p("box", 0.06, 0.16, 0, 0.07, 0.68, 0.66, "woodDark"),
    p("box", 0.87, 0.16, 0, 0.07, 0.68, 0.66, "woodDark")
  ];
  if (tuckedChairs) {
    parts.push(p("box", 0.2, 0, 0.3, 0.6, 0.12, 0.52, "cloth", true));
    parts.push(p("box", 0.2, 0.88, 0.3, 0.6, 0.12, 0.52, "cloth", true));
  }
  parts.push(p("cylinder", 0.42, 0.34, 0.82, 0.18, 0.18, 0.12, "ceramic", true));
  parts.push(p("cylinder", 0.55, 0.52, 0.82, 0.12, 0.12, 0.1, "brass"));
  return { parts, footprint: tuckedChairs ? { w: 2.2, d: 1.5 } : { w: 1.8, d: 1.1 } };
}
function bedParts(canopy, single) {
  const parts = [
    p("box", 0.03, 0.02, 0.24, 0.94, 0.96, 0.16, "woodDark", true),
    p("box", 0.05, 0.05, 0.4, 0.9, 0.9, 0.18, "linen", true),
    p("box", 0.04, 0.02, 0.4, 0.92, 0.12, 0.72, "wood", true),
    p("box", 0.14, 0.12, 0.58, single ? 0.68 : 0.72, 0.24, 0.14, "linen", true),
    p("box", 0.06, 0.42, 0.56, 0.88, 0.5, 0.12, single ? "cloth" : "clothWarm", true),
    p("box", 0.06, 0.86, 0.56, 0.88, 0.08, 0.06, "linen")
  ];
  if (canopy) {
    parts.push(p("box", 0.01, 0.04, 0.4, 0.06, 0.92, 1.55, "clothWarm", true));
    parts.push(p("box", 0.93, 0.04, 0.4, 0.06, 0.92, 1.55, "clothWarm", true));
    parts.push(p("box", 0, 0, 2, 1, 1, 0.1, "woodDark", true));
  }
  return parts;
}
function storageParts(tall) {
  const bodyH = tall ? 1.7 : 0.8;
  const parts = [
    p("box", 0.03, 0.04, 0.08, 0.94, 0.9, bodyH, "wood", true),
    p("box", 0.05, 0.08, 0.14, 0.42, 0.82, bodyH * 0.7, "woodLight", true),
    p("box", 0.53, 0.08, 0.14, 0.42, 0.82, bodyH * 0.7, "woodLight", true),
    p("box", 0.04, 0, 0, 0.92, 0.96, 0.08, "woodDark", true),
    p("box", 0.4, 0.86, bodyH * 0.4, 0.2, 0.04, 0.12, "brass")
  ];
  if (tall) {
    parts.push(p("box", 0, 0, bodyH + 0.08, 1, 0.96, 0.1, "woodDark", true));
    parts.push(p("box", 0.1, 0.84, 0.3, 0.18, 0.04, 0.8, "linen"));
  } else {
    parts.push(p("box", 0.08, 0.9, 0.2, 0.84, 0.04, 0.08, "brass"));
  }
  return parts;
}
function bookshelfParts() {
  const parts = [
    p("box", 0.02, 0.06, 0.02, 0.96, 0.84, 1.7, "woodDark", true),
    p("box", 0.05, 0.1, 0.06, 0.9, 0.76, 1.6, "wood")
  ];
  for (let tier = 0;tier < 4; tier += 1) {
    const z = 0.2 + tier * 0.36;
    parts.push(p("box", 0.05, 0.1, z, 0.9, 0.72, 0.05, "woodLight"));
  }
  parts.push(p("box", 0.08, 0.12, 0.3, 0.84, 0.5, 0.22, "bookA", true));
  parts.push(p("box", 0.1, 0.12, 1.02, 0.78, 0.5, 0.24, "bookB", true));
  parts.push(p("box", 0.08, 0.12, 1.38, 0.62, 0.5, 0.22, "bookC", true));
  return parts;
}
function counterParts() {
  return [
    p("box", 0.02, 0.08, 0.02, 0.96, 0.84, 0.78, "wood", true),
    p("box", 0, 0.04, 0.8, 1, 0.92, 0.1, "woodDark", true),
    p("box", 0.06, 0.06, 0.1, 0.4, 0.04, 0.56, "woodLight", true),
    p("box", 0.54, 0.06, 0.1, 0.4, 0.04, 0.56, "woodLight", true),
    p("cylinder", 0.16, 0.24, 0.86, 0.22, 0.22, 0.2, "brass"),
    p("box", 0.6, 0.26, 0.82, 0.3, 0.4, 0.06, "ceramic", true),
    p("box", 0.24, 0.62, 0.56, 0.06, 0.06, 0.2, "brass"),
    p("box", 0.72, 0.62, 0.56, 0.06, 0.06, 0.2, "brass")
  ];
}
function stoveParts(period) {
  if (period) {
    return [
      p("box", 0.02, 0.08, 0, 0.96, 0.84, 0.62, "iron", true),
      p("box", 0, 0.04, 0.62, 1, 0.92, 0.1, "iron", true),
      p("box", 0.1, 0.12, 0.72, 0.2, 0.2, 0.04, "brass"),
      p("box", 0.42, 0.12, 0.72, 0.2, 0.2, 0.04, "brass"),
      p("box", 0.1, 0.5, 0.72, 0.2, 0.2, 0.04, "brass"),
      p("box", 0.42, 0.5, 0.72, 0.2, 0.2, 0.04, "brass"),
      p("box", 0.08, 0.42, 1.2, 0.84, 0.08, 1.4, "iron", true),
      p("box", 0, 0.4, 2.5, 1, 0.5, 0.12, "iron", true)
    ];
  }
  return [
    p("box", 0.05, 0.08, 0, 0.88, 0.08, 0.1, "metal"),
    p("box", 0.05, 0.84, 0, 0.88, 0.08, 0.1, "metal"),
    p("box", 0.02, 0.04, 0.1, 0.96, 0.88, 0.72, "metal", true),
    p("box", 0, 0.02, 0.78, 1, 0.94, 0.07, "iron"),
    p("cylinder", 0.2, 0.26, 0.84, 0.24, 0.24, 0.05, "iron"),
    p("cylinder", 0.62, 0.26, 0.84, 0.24, 0.24, 0.05, "iron"),
    p("box", 0.04, 0.12, 0.3, 0.9, 0.04, 0.38, "glass", true),
    p("box", 0.08, 0.92, 0.62, 0.86, 0.04, 0.1, "brass")
  ];
}
function tubParts(clawfoot) {
  const parts = [
    p("box", 0.02, 0.06, 0.3, 0.96, 0.88, 0.44, "ceramic", true),
    p("box", 0.08, 0.12, 0.46, 0.84, 0.76, 0.28, "glass", true),
    p("cylinder", 0.82, 0.12, 0.6, 0.1, 0.1, 0.32, "brass"),
    p("box", 0.84, 0.14, 0.88, 0.12, 0.08, 0.06, "brass")
  ];
  if (clawfoot) {
    parts.push(p("cylinder", 0.12, 0.16, 0, 0.1, 0.1, 0.32, "brass"));
    parts.push(p("cylinder", 0.82, 0.16, 0, 0.1, 0.1, 0.32, "brass"));
    parts.push(p("cylinder", 0.12, 0.76, 0, 0.1, 0.1, 0.32, "brass"));
    parts.push(p("cylinder", 0.82, 0.76, 0, 0.1, 0.1, 0.32, "brass"));
  }
  return parts;
}
function sinkParts() {
  return [
    p("box", 0.06, 0.08, 0, 0.88, 0.8, 0.76, "wood", true),
    p("box", 0.04, 0.04, 0.76, 0.92, 0.9, 0.1, "ceramic", true),
    p("box", 0.18, 0.16, 0.7, 0.64, 0.56, 0.14, "ceramic", true),
    p("cylinder", 0.5, 0.08, 0.86, 0.08, 0.08, 0.22, "brass"),
    p("box", 0.44, 0.14, 0.96, 0.22, 0.08, 0.06, "brass"),
    p("box", 0.4, 0.64, 0.88, 0.2, 0.06, 0.06, "brass")
  ];
}
function toiletParts() {
  return [
    p("cylinder", 0.42, 0.24, 0, 0.5, 0.64, 0.4, "ceramic", true),
    p("box", 0.3, 0.18, 0.4, 0.48, 0.56, 0.16, "ceramic", true),
    p("box", 0.26, 0, 0.3, 0.56, 0.18, 0.62, "ceramic", true),
    p("cylinder", 0.46, 0.66, 0.42, 0.36, 0.3, 0.14, "linen"),
    p("box", 0.44, 0.02, 0.92, 0.24, 0.06, 0.08, "brass")
  ];
}
function shelfParts(tiers, color = "wood") {
  const parts = [
    p("box", 0.02, 0.04, 0, 0.06, 0.06, 1.8, "woodDark"),
    p("box", 0.92, 0.04, 0, 0.06, 0.06, 1.8, "woodDark"),
    p("box", 0.02, 0.86, 0, 0.06, 0.06, 1.8, "woodDark"),
    p("box", 0.92, 0.86, 0, 0.06, 0.06, 1.8, "woodDark")
  ];
  for (let tier = 0;tier < tiers; tier += 1) {
    parts.push(p("box", 0.04, 0.06, 0.2 + tier * 0.38, 0.92, 0.84, 0.05, color));
  }
  return parts;
}
function pianoParts() {
  return [
    p("box", 0.02, 0.06, 0.3, 0.96, 0.88, 0.6, "woodDark", true),
    p("box", 0.04, 0.34, 0.9, 0.92, 0.56, 0.14, "wood", true),
    p("box", 0.04, 0.34, 0.84, 0.92, 0.22, 0.06, "paper"),
    p("box", 0.06, 0.56, 0.84, 0.88, 0.08, 0.1, "iron"),
    p("box", 0.06, 0.12, 0, 0.07, 0.72, 0.3, "woodDark"),
    p("box", 0.87, 0.12, 0, 0.07, 0.72, 0.3, "woodDark"),
    p("box", 0.1, 0.04, 0.1, 0.72, 0.04, 0.26, "wood"),
    p("box", 0.3, 0.1, 0.9, 0.4, 0.04, 0.34, "wood")
  ];
}
function lampParts() {
  return [
    p("cylinder", 0.4, 0.4, 0, 0.2, 0.2, 0.08, "brass"),
    p("box", 0.47, 0.47, 0.08, 0.06, 0.06, 1.3, "brass"),
    p("cylinder", 0.26, 0.26, 1.38, 0.48, 0.48, 0.36, "linen", true),
    p("cylinder", 0.38, 0.38, 1.72, 0.24, 0.24, 0.04, "brass")
  ];
}
function clockParts() {
  return [
    p("box", 0.18, 0.18, 0, 0.64, 0.64, 2.2, "woodDark", true),
    p("cylinder", 0.28, 0.16, 1.5, 0.44, 0.44, 0.08, "paper", true),
    p("box", 0.48, 0.34, 1.68, 0.04, 0.04, 0.26, "iron"),
    p("box", 0.44, 0.34, 1.68, 0.16, 0.04, 0.04, "iron"),
    p("box", 0.42, 0.34, 0.7, 0.16, 0.06, 0.5, "brass"),
    p("cylinder", 0.44, 0.34, 0.62, 0.12, 0.12, 0.12, "brass"),
    p("box", 0.12, 0.12, 2.2, 0.76, 0.76, 0.12, "wood", true)
  ];
}
function plantParts() {
  return [
    p("cylinder", 0.34, 0.34, 0, 0.32, 0.32, 0.36, "ceramic", true),
    p("box", 0.47, 0.47, 0.36, 0.06, 0.06, 0.62, "woodDark"),
    p("ellipse", 0.16, 0.22, 0.9, 0.5, 0.46, 0.34, "plant", true),
    p("ellipse", 0.38, 0.38, 1.05, 0.44, 0.42, 0.32, "plant", true),
    p("ellipse", 0.28, 0.12, 1.15, 0.36, 0.36, 0.28, "plant", true)
  ];
}
function fireplaceParts() {
  return [
    p("box", 0.02, 0.1, 0, 0.96, 0.78, 1.7, "stone", true),
    p("box", 0.14, 0.14, 0, 0.72, 0.62, 0.86, "stone", true),
    p("box", 0.2, 0.2, 0, 0.6, 0.56, 0.74, "shadow"),
    p("box", 0.24, 0.22, 0.64, 0.52, 0.52, 0.1, "woodDark"),
    p("box", 0.1, 0.06, 1.7, 0.8, 0.84, 0.12, "wood", true),
    p("box", 0, 0.02, 1.82, 1, 0.94, 0.1, "woodDark", true)
  ];
}
function rugParts() {
  return [
    p("box", 0, 0, 0, 1, 1, 0.03, "clothWarm"),
    p("box", 0.06, 0.06, 0.03, 0.88, 0.88, 0.02, "cloth"),
    p("box", 0.16, 0.16, 0.05, 0.68, 0.68, 0.02, "woodLight"),
    p("box", 0.2, 0.2, 0.07, 0.6, 0.6, 0.02, "clothWarm")
  ];
}
function curtainParts() {
  const parts = [
    p("box", 0, 0.4, 2.1, 1, 0.06, 0.06, "brass")
  ];
  for (let i = 0;i < 5; i += 1) {
    parts.push(p("box", 0.04 + i * 0.19, 0.44, 0.5, 0.16, 0.06, 1.6, i % 2 ? "cloth" : "clothWarm", true));
  }
  return parts;
}
function dividerParts(screen) {
  if (screen) {
    return [
      p("box", 0, 0.2, 0, 0.3, 0.08, 1.35, "wood", true),
      p("box", 0.3, 0.08, 0, 0.3, 0.08, 1.35, "woodLight", true),
      p("box", 0.6, 0.2, 0, 0.3, 0.08, 1.35, "wood", true),
      p("box", 0.02, 0.24, 0.1, 0.26, 0.02, 1.05, "linen"),
      p("box", 0.32, 0.12, 0.1, 0.26, 0.02, 1.05, "cloth"),
      p("box", 0.62, 0.24, 0.1, 0.26, 0.02, 1.05, "linen")
    ];
  }
  return [
    p("box", 0.02, 0.3, 0, 0.96, 0.36, 1.6, "stone", true),
    p("box", 0.02, 0.3, 1.6, 1, 0.42, 0.12, "wood", true)
  ];
}
var FALLBACK_ARCHETYPES = [
  "pedestal_object",
  "wall_fixture",
  "machinery_unit",
  "container_crate",
  "organic_form",
  "surface_clutter",
  "flat_zone"
];
function fallbackParts(archetype) {
  switch (archetype) {
    case "pedestal_object":
      return [
        p("box", 0.18, 0.18, 0, 0.64, 0.64, 0.2, "stone", true),
        p("box", 0.28, 0.28, 0.2, 0.44, 0.44, 0.42, "stone", true),
        p("cylinder", 0.3, 0.3, 0.62, 0.4, 0.4, 0.34, "ceramic", true),
        p("ellipse", 0.34, 0.34, 1, 0.32, 0.32, 0.36, "brass", true),
        p("cylinder", 0.42, 0.42, 1.32, 0.16, 0.16, 0.14, "brass")
      ];
    case "wall_fixture":
      return [
        p("box", 0.08, 0.34, 0.8, 0.84, 0.08, 0.94, "woodDark", true),
        p("box", 0.14, 0.36, 0.86, 0.72, 0.04, 0.82, "paper", true),
        p("box", 0.2, 0.38, 0.52, 0.6, 0.04, 0.3, "cloth"),
        p("cylinder", 0.44, 0.38, 1.3, 0.12, 0.06, 0.12, "brass")
      ];
    case "machinery_unit":
      return [
        p("box", 0.04, 0.08, 0.06, 0.92, 0.84, 1.1, "metal", true),
        p("box", 0.1, 0.1, 0.2, 0.36, 0.04, 0.24, "iron"),
        p("cylinder", 0.62, 0.14, 1.16, 0.24, 0.24, 0.1, "brass", true),
        p("box", 0.1, 0.12, 0.72, 0.8, 0.04, 0.18, "iron"),
        p("box", 0.84, 0.3, 0.3, 0.08, 0.08, 1.2, "metal"),
        p("box", 0.76, 0.3, 1.5, 0.24, 0.08, 0.08, "brass"),
        p("box", 0.14, 0.66, 0.14, 0.72, 0.24, 0.14, "woodDark")
      ];
    case "container_crate":
      return [
        p("box", 0.06, 0.08, 0, 0.88, 0.84, 0.9, "wood", true),
        p("box", 0.06, 0.08, 0.9, 0.9, 0.86, 0.08, "woodDark", true),
        p("box", 0.1, 0.06, 0.1, 0.08, 0.88, 0.7, "woodDark"),
        p("box", 0.82, 0.06, 0.1, 0.08, 0.88, 0.7, "woodDark"),
        p("box", 0.1, 0.4, 0.8, 0.8, 0.08, 0.12, "iron"),
        p("box", 0.42, 0.9, 0.42, 0.16, 0.04, 0.2, "brass")
      ];
    case "organic_form":
      return [
        p("cylinder", 0.24, 0.24, 0, 0.52, 0.52, 0.24, "stone", true),
        p("ellipse", 0.1, 0.12, 0.24, 0.52, 0.5, 0.56, "plant", true),
        p("ellipse", 0.38, 0.4, 0.4, 0.44, 0.42, 0.52, "plant", true),
        p("ellipse", 0.3, 0.14, 0.7, 0.36, 0.36, 0.42, "plant", true),
        p("ellipse", 0.52, 0.24, 0.58, 0.3, 0.3, 0.34, "plant", true)
      ];
    case "surface_clutter":
      return [
        p("box", 0.06, 0.2, 0, 0.26, 0.3, 0.04, "paper", true),
        p("box", 0.38, 0.1, 0, 0.2, 0.26, 0.12, "bookA", true),
        p("box", 0.42, 0.2, 0.12, 0.18, 0.24, 0.06, "bookB", true),
        p("cylinder", 0.68, 0.28, 0, 0.16, 0.16, 0.22, "ceramic", true),
        p("cylinder", 0.2, 0.62, 0, 0.14, 0.14, 0.28, "glass", true),
        p("box", 0.56, 0.62, 0, 0.2, 0.14, 0.1, "brass")
      ];
    case "flat_zone":
    default:
      return [
        p("box", 0, 0, 0, 1, 1, 0.04, "stone", true),
        p("box", 0.08, 0.08, 0.04, 0.84, 0.84, 0.02, "iron"),
        p("line", 0.2, 0.2, 0.06, 0.6, 0.02, 0.02, "brass"),
        p("line", 0.4, 0.1, 0.06, 0.04, 0.8, 0.02, "brass"),
        p("ellipse", 0.3, 0.3, 0.06, 0.4, 0.4, 0.03, "shadow")
      ];
  }
}
function normalizePartExtents(part) {
  const w = Math.min(1, Math.max(0.02, part.w));
  const d = Math.min(1, Math.max(0.02, part.d));
  return {
    ...part,
    w,
    d,
    x: Math.min(Math.max(0, part.x), Math.max(0, 1 - w)),
    y: Math.min(Math.max(0, part.y), Math.max(0, 1 - d)),
    z: Math.max(0, part.z),
    h: Math.max(0.01, part.h)
  };
}
function partVolume(part) {
  if (part.shape === "cylinder" || part.shape === "ellipse") {
    return Math.PI / 4 * part.w * part.d * part.h;
  }
  if (part.shape === "line")
    return Math.max(0.001, part.w * part.d * part.h);
  return part.w * part.d * part.h;
}
function finalizeParts(input) {
  let parts = input.map(normalizePartExtents);
  let merged = true;
  while (merged && parts.length > 8) {
    merged = false;
    let best = null;
    for (let i = 0;i < parts.length; i += 1) {
      for (let j = i + 1;j < parts.length; j += 1) {
        const a = parts[i];
        const b = parts[j];
        if (a.color !== b.color || a.shape !== b.shape)
          continue;
        if (a.shape !== "box" && a.shape !== "line" && a.shape !== "cylinder")
          continue;
        if (Math.abs(a.z - b.z) > 0.01 || Math.abs(a.h - b.h) > 0.01)
          continue;
        const x0 = Math.min(a.x, b.x);
        const y0 = Math.min(a.y, b.y);
        const x1 = Math.max(a.x + a.w, b.x + b.w);
        const y1 = Math.max(a.y + a.d, b.y + b.d);
        const w = x1 - x0;
        const d = y1 - y0;
        const fill = (a.w * a.d + b.w * b.d) / Math.max(0.0001, w * d);
        if (fill < 0.62)
          continue;
        const box = {
          ...a,
          x: x0,
          y: y0,
          w,
          d,
          z: a.z,
          h: a.h,
          rim: a.rim || b.rim
        };
        if (!best || fill > best.ratio)
          best = { a: i, b: j, ratio: fill, box };
      }
    }
    if (best) {
      parts = parts.filter((_, index) => index !== best.a && index !== best.b);
      parts.push(best.box);
      merged = true;
    }
  }
  while (parts.length > 8) {
    let smallest = 0;
    for (let i = 1;i < parts.length; i += 1) {
      if (partVolume(parts[i]) < partVolume(parts[smallest]))
        smallest = i;
    }
    parts.splice(smallest, 1);
  }
  if (parts.length < 3) {
    const base = parts[0] ?? { shape: "box", x: 0.05, y: 0.05, z: 0, w: 0.9, d: 0.9, h: 0.4, color: "wood" };
    const accents = [
      ["woodLight", "woodLight"],
      ["woodDark", "woodDark"]
    ];
    while (parts.length < 3) {
      const index = parts.length;
      const accent = accents[index - 1] ?? ["woodLight", "woodLight"];
      parts.push({
        shape: "box",
        x: base.x + 0.08,
        y: base.y + (index === 1 ? 0.08 : Math.max(0.02, base.d - 0.14)),
        z: base.z + base.h * (index === 1 ? 0.35 : 0.65),
        w: Math.max(0.08, base.w - 0.16),
        d: Math.max(0.04, Math.min(0.14, base.d * 0.35)),
        h: Math.max(0.04, base.h * 0.3),
        color: accent[1]
      });
    }
  }
  return parts;
}
function spec(kind, parts, footprint, height, options = {}) {
  return {
    kind,
    footprint,
    height,
    parts: finalizeParts(parts),
    container: false,
    surface: false,
    wallSnap: false,
    ...options
  };
}
var PRESETS = new Map;
function register(specification) {
  PRESETS.set(specification.kind, specification);
}
register(spec("sofa", seatParts(), { w: 2, d: 0.95 }, 0.95, { surface: true, wallSnap: true }));
register(spec("armchair", seatParts(), { w: 1, d: 0.95 }, 0.95, { surface: true, wallSnap: true }));
register(spec("wingback", seatParts(), { w: 1, d: 0.95 }, 1.35, { surface: true, wallSnap: true }));
register(spec("dining_chair", seatParts(), { w: 0.55, d: 0.55 }, 0.95, { surface: true }));
register(spec("bench", [
  ...legs([0.05, 0.9], [0.1, 0.82], 0.34),
  p("box", 0.02, 0.04, 0.34, 0.96, 0.9, 0.12, "wood", true),
  p("box", 0.08, 0.1, 0.46, 0.84, 0.76, 0.08, "cloth", true),
  p("box", 0.02, 0.4, 0.46, 0.96, 0.1, 0.1, "woodDark")
], { w: 1.6, d: 0.55 }, 0.55, { surface: true, wallSnap: true }));
register(spec("stool", [
  p("cylinder", 0.2, 0.2, 0.42, 0.6, 0.6, 0.1, "wood", true),
  ...legs([0.2, 0.72], [0.2, 0.72], 0.42)
], { w: 0.5, d: 0.5 }, 0.55, { surface: true }));
register(spec("chaise_daybed", [
  p("box", 0.03, 0.06, 0.26, 0.94, 0.88, 0.16, "woodDark", true),
  p("box", 0.05, 0.08, 0.42, 0.9, 0.84, 0.16, "cloth", true),
  p("box", 0.03, 0.06, 0.42, 0.94, 0.12, 0.62, "wood", true),
  p("box", 0.08, 0.16, 0.58, 0.5, 0.14, 0.14, "linen", true),
  ...legs([0.08, 0.88], [0.1, 0.84], 0.26)
], { w: 2, d: 0.9 }, 1, { surface: true, wallSnap: true }));
var diningTable = tableParts(true);
register(spec("dining_table", diningTable.parts, diningTable.footprint, 0.9, { surface: true }));
register(spec("round_table", [
  p("cylinder", 0.2, 0.2, 0.72, 0.6, 0.6, 0.08, "wood", true),
  p("cylinder", 0.44, 0.44, 0.06, 0.12, 0.12, 0.66, "woodDark"),
  p("cylinder", 0.3, 0.3, 0, 0.4, 0.4, 0.06, "woodDark"),
  p("cylinder", 0.44, 0.44, 0.8, 0.12, 0.12, 0.1, "ceramic", true)
], { w: 1.3, d: 1.3 }, 0.9, { surface: true }));
register(spec("coffee_table", [
  p("box", 0.04, 0.06, 0.34, 0.92, 0.88, 0.08, "wood", true),
  ...legs([0.08, 0.86], [0.12, 0.82], 0.36),
  p("box", 0.14, 0.2, 0.06, 0.72, 0.6, 0.05, "woodDark"),
  p("box", 0.3, 0.3, 0.42, 0.3, 0.24, 0.06, "bookA", true)
], { w: 1.1, d: 0.6 }, 0.45, { surface: true }));
register(spec("desk", [
  p("box", 0.02, 0.08, 0.72, 0.96, 0.84, 0.1, "wood", true),
  p("box", 0.06, 0.14, 0.1, 0.24, 0.7, 0.62, "woodDark", true),
  p("box", 0.7, 0.14, 0.1, 0.24, 0.7, 0.62, "woodDark", true),
  p("box", 0.34, 0.5, 0.1, 0.32, 0.34, 0.4, "shadow"),
  p("box", 0.1, 0.1, 0.5, 0.2, 0.04, 0.16, "brass"),
  p("box", 0.7, 0.1, 0.5, 0.2, 0.04, 0.16, "brass"),
  p("box", 0.34, 0.34, 0.84, 0.32, 0.24, 0.04, "paper", true),
  p("cylinder", 0.72, 0.26, 0.84, 0.12, 0.12, 0.16, "brass")
], { w: 1.6, d: 0.75 }, 0.95, { surface: true, container: true, wallSnap: true }));
register(spec("writing_bureau", [
  p("box", 0.03, 0.08, 0, 0.94, 0.84, 0.74, "woodDark", true),
  p("box", 0.18, 0.08, 0.74, 0.82, 0.76, 0.08, "wood", true),
  p("box", 0.18, 0.08, 0.82, 0.82, 0.16, 0.5, "wood", true),
  p("box", 0.22, 0.1, 0.88, 0.74, 0.08, 0.32, "woodDark"),
  p("box", 0.06, 0.12, 0.2, 0.42, 0.04, 0.1, "brass"),
  p("box", 0.52, 0.12, 0.2, 0.42, 0.04, 0.1, "brass"),
  p("box", 0.06, 0.12, 0.42, 0.42, 0.04, 0.1, "brass")
], { w: 1.4, d: 0.7 }, 1.35, { surface: true, container: true, wallSnap: true }));
register(spec("console_table", [
  p("box", 0.02, 0.16, 0.74, 0.96, 0.68, 0.08, "wood", true),
  ...legs([0.06, 0.9], [0.2, 0.78], 0.74),
  p("box", 0.1, 0.16, 0.28, 0.8, 0.04, 0.06, "woodDark"),
  p("cylinder", 0.42, 0.3, 0.82, 0.16, 0.16, 0.22, "ceramic", true)
], { w: 1.4, d: 0.45 }, 1.05, { surface: true, wallSnap: true }));
register(spec("vanity", [
  p("box", 0.04, 0.08, 0, 0.92, 0.78, 0.64, "wood", true),
  p("box", 0.02, 0.06, 0.64, 0.96, 0.86, 0.1, "woodDark", true),
  p("cylinder", 0.3, 0.26, 0.74, 0.4, 0.4, 0.14, "glass", true),
  p("box", 0.42, 0.02, 0.74, 0.16, 0.08, 1.15, "woodDark"),
  p("cylinder", 0.3, 0.02, 1.9, 0.4, 0.2, 0.06, "brass"),
  p("box", 0.1, 0.14, 0.2, 0.36, 0.04, 0.32, "woodLight"),
  p("box", 0.54, 0.14, 0.2, 0.36, 0.04, 0.32, "woodLight")
], { w: 1.2, d: 0.55 }, 2, { surface: true, container: true, wallSnap: true }));
register(spec("workbench", [
  p("box", 0.02, 0.06, 0.74, 0.96, 0.88, 0.12, "wood", true),
  ...legs([0.06, 0.88], [0.1, 0.84], 0.74),
  p("box", 0.1, 0.1, 0.28, 0.8, 0.7, 0.08, "woodDark"),
  p("box", 0.2, 0.3, 0.86, 0.24, 0.2, 0.12, "iron", true),
  p("box", 0.62, 0.3, 0.86, 0.24, 0.2, 0.1, "woodDark", true)
], { w: 1.8, d: 0.7 }, 1, { surface: true, wallSnap: true }));
register(spec("bed_single", bedParts(false, true), { w: 1.1, d: 2 }, 0.95, { surface: true, wallSnap: true }));
register(spec("bed_double", bedParts(false, false), { w: 1.6, d: 2 }, 1, { surface: true, wallSnap: true }));
register(spec("bed_canopy", bedParts(true, false), { w: 1.7, d: 2.1 }, 2.25, { surface: true, wallSnap: true }));
register(spec("crib", [
  p("box", 0.04, 0.06, 0.3, 0.92, 0.88, 0.14, "wood", true),
  p("box", 0.08, 0.12, 0.44, 0.84, 0.76, 0.12, "linen", true),
  p("box", 0.06, 0.08, 0, 0.06, 0.08, 0.3, "woodDark"),
  p("box", 0.88, 0.08, 0, 0.06, 0.08, 0.3, "woodDark"),
  p("box", 0.06, 0.84, 0, 0.06, 0.08, 0.3, "woodDark"),
  p("box", 0.88, 0.84, 0, 0.06, 0.08, 0.3, "woodDark"),
  p("box", 0.04, 0.04, 0.6, 0.92, 0.06, 0.5, "woodLight"),
  p("box", 0.04, 0.88, 0.6, 0.92, 0.06, 0.5, "woodLight"),
  p("box", 0.08, 0.2, 0.5, 0.16, 0.2, 0.1, "clothWarm")
], { w: 0.9, d: 1.4 }, 1.1, { surface: true, wallSnap: true }));
register(spec("rug", rugParts(), { w: 2.6, d: 1.8 }, 0.08, {}));
register(spec("runner", rugParts(), { w: 3, d: 0.8 }, 0.08, {}));
register(spec("curtain", curtainParts(), { w: 1.6, d: 0.14 }, 2.2, { wallSnap: true }));
register(spec("wardrobe", storageParts(true), { w: 1.5, d: 0.6 }, 1.95, { container: true, wallSnap: true }));
register(spec("dresser", storageParts(false), { w: 1.3, d: 0.5 }, 0.95, { container: true, wallSnap: true }));
register(spec("chest_of_drawers", storageParts(false), { w: 1.3, d: 0.5 }, 0.95, { container: true, wallSnap: true }));
register(spec("bookshelf", bookshelfParts(), { w: 1.4, d: 0.4 }, 1.8, { container: true, wallSnap: true }));
register(spec("trunk", fallbackParts("container_crate"), { w: 0.9, d: 0.55 }, 0.6, { container: true, wallSnap: true }));
register(spec("chest", fallbackParts("container_crate"), { w: 0.9, d: 0.55 }, 0.6, { container: true, wallSnap: true }));
register(spec("sideboard", storageParts(false), { w: 1.8, d: 0.5 }, 0.95, { surface: true, container: true, wallSnap: true }));
register(spec("credenza", storageParts(false), { w: 1.8, d: 0.5 }, 0.95, { surface: true, container: true, wallSnap: true }));
register(spec("coat_rack", [
  p("cylinder", 0.42, 0.42, 0, 0.16, 0.16, 0.08, "woodDark"),
  p("box", 0.46, 0.46, 0.08, 0.08, 0.08, 1.7, "wood"),
  p("box", 0.2, 0.46, 1.5, 0.6, 0.06, 0.06, "brass"),
  p("box", 0.44, 0.22, 1.3, 0.08, 0.16, 0.1, "brass"),
  p("box", 0.2, 0.5, 0.8, 0.18, 0.1, 0.9, "cloth"),
  p("box", 0.56, 0.5, 0.9, 0.18, 0.1, 0.72, "clothWarm")
], { w: 0.7, d: 0.5 }, 1.85, { wallSnap: true }));
register(spec("pantry_shelves", shelfParts(4), { w: 1.5, d: 0.45 }, 1.8, { container: true, wallSnap: true }));
register(spec("wine_rack", [
  p("box", 0.04, 0.08, 0, 0.92, 0.84, 1.6, "woodDark", true),
  p("box", 0.08, 0.12, 0.16, 0.84, 0.72, 0.06, "wood"),
  p("box", 0.08, 0.12, 0.52, 0.84, 0.72, 0.06, "wood"),
  p("box", 0.08, 0.12, 0.88, 0.84, 0.72, 0.06, "wood"),
  p("box", 0.08, 0.12, 1.24, 0.84, 0.72, 0.06, "wood"),
  p("cylinder", 0.14, 0.22, 0.58, 0.2, 0.2, 0.32, "glass"),
  p("cylinder", 0.14, 0.22, 0.94, 0.2, 0.2, 0.32, "glass"),
  p("cylinder", 0.14, 0.22, 1.3, 0.2, 0.2, 0.32, "glass")
], { w: 1.2, d: 0.45 }, 1.7, { container: true, wallSnap: true }));
register(spec("stove", stoveParts(false), { w: 1, d: 0.7 }, 1.05, { wallSnap: true }));
register(spec("hearth_range", stoveParts(true), { w: 1.4, d: 0.85 }, 2.65, { wallSnap: true }));
register(spec("icebox", storageParts(true), { w: 0.8, d: 0.7 }, 1.5, { container: true, wallSnap: true }));
register(spec("fridge", [
  p("box", 0.04, 0.06, 0.04, 0.92, 0.86, 1.9, "metal", true),
  p("box", 0.06, 0.09, 0.98, 0.88, 0.04, 0.04, "iron"),
  p("box", 0.86, 0.1, 1.2, 0.04, 0.06, 0.5, "brass"),
  p("box", 0.86, 0.1, 0.6, 0.04, 0.06, 0.42, "brass"),
  p("box", 0.06, 0.1, 1.94, 0.88, 0.78, 0.04, "metal"),
  p("box", 0.1, 0.1, 0.06, 0.8, 0.04, 0.5, "shadow")
], { w: 0.85, d: 0.7 }, 2, { container: true, wallSnap: true }));
register(spec("counter", counterParts(), { w: 1.6, d: 0.65 }, 0.95, { surface: true, wallSnap: true }));
register(spec("island", counterParts(), { w: 1.8, d: 0.9 }, 0.95, { surface: true }));
register(spec("fireplace", fireplaceParts(), { w: 1.8, d: 0.6 }, 1.95, { wallSnap: true }));
register(spec("bathtub", tubParts(false), { w: 1.7, d: 0.8 }, 0.95, { wallSnap: true }));
register(spec("clawfoot_tub", tubParts(true), { w: 1.7, d: 0.8 }, 0.95, { wallSnap: true }));
register(spec("shower", [
  p("box", 0.04, 0.04, 0, 0.92, 0.92, 0.14, "ceramic", true),
  p("box", 0.06, 0.06, 0.14, 0.88, 0.06, 1.9, "glass", true),
  p("box", 0.06, 0.88, 0.14, 0.88, 0.06, 1.9, "glass", true),
  p("box", 0.84, 0.06, 0.14, 0.06, 0.88, 1.9, "glass", true),
  p("cylinder", 0.6, 0.16, 1.7, 0.16, 0.16, 0.1, "brass"),
  p("box", 0.68, 0.2, 1.8, 0.08, 0.08, 0.26, "brass")
], { w: 1, d: 1 }, 2.05, { wallSnap: true }));
register(spec("sink", sinkParts(), { w: 1, d: 0.55 }, 1.05, { surface: true, wallSnap: true }));
register(spec("vanity_sink", sinkParts(), { w: 1.2, d: 0.55 }, 1.05, { surface: true, wallSnap: true }));
register(spec("toilet", toiletParts(), { w: 0.6, d: 0.75 }, 0.95, { wallSnap: true }));
register(spec("wc", toiletParts(), { w: 0.6, d: 0.75 }, 0.95, { wallSnap: true }));
register(spec("folding_screen", dividerParts(true), { w: 1.4, d: 0.5 }, 1.4, {}));
register(spec("partition", dividerParts(false), { w: 1.6, d: 0.4 }, 1.7, {}));
register(spec("pillar", [
  p("box", 0.16, 0.16, 0, 0.68, 0.68, 0.16, "stone", true),
  p("cylinder", 0.3, 0.3, 0.16, 0.4, 0.4, 1.8, "stone", true),
  p("cylinder", 0.26, 0.26, 1.26, 0.48, 0.48, 0.12, "stone", true),
  p("box", 0.1, 0.1, 1.96, 0.8, 0.8, 0.14, "stone", true),
  p("box", 0.2, 0.2, 2.1, 0.6, 0.6, 0.08, "stone", true)
], { w: 0.7, d: 0.7 }, 2.2, {}));
register(spec("column", PRESETS.get("pillar").parts, { w: 0.7, d: 0.7 }, 2.2, {}));
register(spec("grandfather_clock", clockParts(), { w: 0.65, d: 0.4 }, 2.3, { wallSnap: true }));
register(spec("floor_lamp", lampParts(), { w: 0.45, d: 0.45 }, 1.75, {}));
register(spec("candelabra", [
  p("cylinder", 0.38, 0.38, 0, 0.24, 0.24, 0.06, "brass"),
  p("box", 0.46, 0.46, 0.06, 0.08, 0.08, 0.9, "brass"),
  p("box", 0.2, 0.46, 0.68, 0.6, 0.06, 0.06, "brass"),
  ...[-0].flatMap(() => [
    p("cylinder", 0.16, 0.42, 0.74, 0.08, 0.14, 0.34, "linen"),
    p("cylinder", 0.46, 0.42, 0.84, 0.08, 0.14, 0.34, "linen"),
    p("cylinder", 0.76, 0.42, 0.74, 0.08, 0.14, 0.34, "linen")
  ])
], { w: 0.9, d: 0.3 }, 1.2, { surface: true, wallSnap: true }));
register(spec("piano", pianoParts(), { w: 1.8, d: 0.8 }, 1.45, { wallSnap: true }));
register(spec("standing_mirror", [
  p("box", 0.1, 0.2, 0, 0.8, 0.1, 0.12, "woodDark"),
  p("box", 0.16, 0.22, 0.12, 0.68, 0.08, 1.7, "wood", true),
  p("box", 0.22, 0.24, 0.2, 0.56, 0.04, 1.54, "glass", true),
  p("box", 0.1, 0.22, 0.1, 0.8, 0.08, 1.72, "woodDark")
], { w: 0.7, d: 0.4 }, 1.85, { wallSnap: true }));
register(spec("potted_plant", plantParts(), { w: 0.6, d: 0.6 }, 1.45, {}));
var ALIASES = [
  [/\b(sofa|couch|settee|divan)\b/, "sofa"],
  [/\b(wingback|wing chair|bergère|bergere)\b/, "wingback"],
  [/\b(armchair|arm chair|easy chair)\b/, "armchair"],
  [/\b(dining chair|chair)\b/, "dining_chair"],
  [/\b(bench|pew|settle)\b/, "bench"],
  [/\b(stool|ottoman|footstool)\b/, "stool"],
  [/\b(chaise|daybed|day bed|fainting couch)\b/, "chaise_daybed"],
  [/\b(round table|breakfast table|tea table)\b/, "round_table"],
  [/\b(coffee table|low table)\b/, "coffee_table"],
  [/\b(writing bureau|bureau|secretary|escritoire)\b/, "writing_bureau"],
  [/\b(dining table|table|banquet table)\b/, "dining_table"],
  [/\b(desk|writing desk|roll.?top)\b/, "desk"],
  [/\b(console|hall table|side table|pier table)\b/, "console_table"],
  [/\b(vanity|dressing table|dressing mirror)\b/, "vanity"],
  [/\b(workbench|work bench|bench saw|trestle)\b/, "workbench"],
  [/\b(reed bed|reeds?|reed clump|bulrush|rushes|flower bed|flowerbed|seed bed|plant bed|garden bed|river bed|lake bed|sea bed|ocean bed|bed of (?:reeds?|flowers?|roses?|ferns?|grass))\b/, "organic_form"],
  [/\b(pet bed|dog bed|cat bed|animal bed)\b/, "organic_form"],
  [/\b(canopy bed|four.?poster|four poster|canopied bed)\b/, "bed_canopy"],
  [/\b(single bed|twin bed|small bed|cot)\b/, "bed_single"],
  [/\b(double bed|king bed|queen bed|master bed|bed)\b/, "bed_double"],
  [/\b(crib|cradle|bassinet)\b/, "crib"],
  [/\b(runner)\b/, "runner"],
  [/\b(rug|carpet|mat)\b/, "rug"],
  [/\b(curtain|drape|drapery|valance)\b/, "curtain"],
  [/\b(wardrobe|armoire|closet|clothes press)\b/, "wardrobe"],
  [/\b(chest of drawers|dresser|commode)\b/, "chest_of_drawers"],
  [/\b(bookshelf|bookcase|book shelf|shelving)\b/, "bookshelf"],
  [/\b(trunk|chest|strongbox|footlocker)\b/, "trunk"],
  [/\b(sideboard|credenza|buffet|hutch)\b/, "sideboard"],
  [/\b(coat rack|hat stand|hall stand|umbrella stand)\b/, "coat_rack"],
  [/\b(pantry shelf|pantry shelves|larder shelves)\b/, "pantry_shelves"],
  [/\b(wine rack|bottle rack|cellar rack)\b/, "wine_rack"],
  [/\b(hearth range|cast.?iron range|range|aga|kitchen range)\b/, "hearth_range"],
  [/\b(stove|stovetop|cooktop|hob|oven)\b/, "stove"],
  [/\b(icebox|ice box)\b/, "icebox"],
  [/\b(fridge|refrigerator|freezer)\b/, "fridge"],
  [/\b(kitchen counter|counter|worktop|countertop|cupboard)\b/, "counter"],
  [/\b(island|kitchen island)\b/, "island"],
  [/\b(fireplace|hearth|chimney.?piece|mantel)\b/, "fireplace"],
  [/\b(clawfoot tub|clawfoot|slipper bath)\b/, "clawfoot_tub"],
  [/\b(bathtub|bath ?tub|tub)\b/, "bathtub"],
  [/\b(shower|shower stall)\b/, "shower"],
  [/\b(vanity sink|washbasin|basin)\b/, "vanity_sink"],
  [/\b(sink|wash ?stand)\b/, "sink"],
  [/\b(toilet|water closet|\bwc\b|privy|commode)\b/, "toilet"],
  [/\b(folding screen|screen|room divider|divider)\b/, "folding_screen"],
  [/\b(partition|low wall|half wall)\b/, "partition"],
  [/\b(pillar|column|post)\b/, "pillar"],
  [/\b(grandfather clock|longcase clock|grandmother clock|tall clock)\b/, "grandfather_clock"],
  [/\b(floor lamp|standing lamp|standard lamp|lamp)\b/, "floor_lamp"],
  [/\b(candelabra|candlestick|candelabrum|chandelier)\b/, "candelabra"],
  [/\b(piano|pianoforte|harpsichord|organ)\b/, "piano"],
  [/\b(standing mirror|cheval mirror|full.?length mirror|looking glass)\b/, "standing_mirror"],
  [/\b(potted plant|plant|fern|palm|flower urn|topiary)\b/, "potted_plant"]
];
function fallbackArchetypeFor(text) {
  if (/\b(painting|portrait|picture|frame|sconce|plaque|tapestry|rack|wall map|mirror|balustrade|railing|banister|fence|gate|arch|archway|gateway|sign|signpost|banner)\b/.test(text)) {
    return "wall_fixture";
  }
  if (/\b(machine|machinery|boiler|engine|apparatus|clockwork|generator|pump|still|loom|press)\b/.test(text)) {
    return "machinery_unit";
  }
  if (/\b(crate|barrel|sack|sacks|baggage|luggage|suitcase|box|bin|basket|hamper|strongbox|locker|lockers|toolbox|tool chest)\b/.test(text)) {
    return "container_crate";
  }
  if (/\b(tree|fountain|pond|water|reeds?|reed|flower|flowers|blossom|pet bed|rubble|rock|bush|shrub|hedge|ivy|moss|bone|corpse|grass|lawn|turf|planter|flowerbed)\b/.test(text)) {
    return "organic_form";
  }
  if (/\b(letter|letters|tea tray|tray|bottle|bottles|phone|cup|teacup|paper|clutter|book|journal|scroll|ink|pipe)\b/.test(text)) {
    return "surface_clutter";
  }
  if (/\b(hearth slab|grate|grating|trapdoor|trap door|mat|magic circle|ritual circle|sigil|slab|boardwalk|decking|deck|pier|jetty|dock|stage|platform|lawn patch|picnic|blanket|path|pathway|promenade)\b/.test(text)) {
    return "flat_zone";
  }
  if (/\b(statue|bust|shrine|trophy|urn|vase|obelisk|idol|reliquary|pedestal)\b/.test(text)) {
    return "pedestal_object";
  }
  return "pedestal_object";
}
var FALLBACK_FOOTPRINTS = {
  pedestal_object: { w: 0.7, d: 0.7 },
  wall_fixture: { w: 1, d: 0.25 },
  machinery_unit: { w: 1.1, d: 0.8 },
  container_crate: { w: 0.8, d: 0.7 },
  organic_form: { w: 1, d: 1 },
  surface_clutter: { w: 0.8, d: 0.5 },
  flat_zone: { w: 1.4, d: 1.2 }
};
function fallbackSpec(archetype) {
  return spec(archetype, fallbackParts(archetype), FALLBACK_FOOTPRINTS[archetype], archetype === "flat_zone" ? 0.12 : 1.2, {
    archetype,
    surface: archetype === "container_crate" || archetype === "flat_zone",
    container: archetype === "container_crate"
  });
}
function inferFurnitureSpec(anchor) {
  const explicit = anchor.furnitureKind?.trim().toLowerCase();
  if (explicit && PRESETS.has(explicit))
    return PRESETS.get(explicit);
  if (explicit && FALLBACK_ARCHETYPES.includes(explicit)) {
    return fallbackSpec(explicit);
  }
  const text = `${anchor.semanticTag} ${anchor.label}`.toLowerCase().replace(/[_-]+/g, " ");
  for (const [pattern, kind] of ALIASES) {
    if (!pattern.test(text))
      continue;
    const preset = PRESETS.get(kind);
    if (preset)
      return preset;
    if (FALLBACK_ARCHETYPES.includes(kind)) {
      return fallbackSpec(kind);
    }
  }
  return fallbackSpec(fallbackArchetypeFor(text));
}

// src/core/furnitureLayout.ts
var FURNITURE_FOOTPRINT_SCALE = 0.74;
function clamp3(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
function resolveFurnitureInstances(layout) {
  const roomPlacements = new Map(layout.rooms.map((room) => [room.room.id, room]));
  const instances = [];
  const occupiedByFloor = new Map;
  const reservedByFloor = new Map;
  for (const door of layout.doors) {
    const floor = layout.rooms.find((room) => room.room.id === door.aId)?.floor ?? 0;
    const listForFloor = reservedByFloor.get(floor) ?? [];
    if (!reservedByFloor.has(floor))
      reservedByFloor.set(floor, listForFloor);
    listForFloor.push({ x: door.center.x, y: door.center.y, w: Math.max(0.9, door.width), d: Math.max(0.9, door.width), kind: "door" });
    const corridorWidth = 0.75;
    const sampleStep = 0.25;
    for (const roomId of [door.aId, door.bId]) {
      const room = roomPlacements.get(roomId);
      if (!room)
        continue;
      const cx = room.x + room.w / 2;
      const cy = room.y + room.h / 2;
      const dx = door.center.x - cx;
      const dy = door.center.y - cy;
      const length = Math.hypot(dx, dy);
      if (length <= 0.000001)
        continue;
      const samples = Math.max(1, Math.ceil(length / sampleStep));
      for (let index = 0;index <= samples; index += 1) {
        const t = index / samples;
        listForFloor.push({
          x: cx + dx * t,
          y: cy + dy * t,
          w: corridorWidth,
          d: corridorWidth,
          kind: "door"
        });
      }
    }
  }
  for (const wedge of layout.wedges) {
    const list = reservedByFloor.get(wedge.floor) ?? [];
    reservedByFloor.set(wedge.floor, list);
    list.push({ x: wedge.x + wedge.w / 2, y: wedge.y + wedge.d / 2, w: wedge.w, d: wedge.d, kind: "wedge" });
  }
  for (const anchorPlacement of layout.anchors) {
    const room = roomPlacements.get(anchorPlacement.roomId);
    if (!room)
      continue;
    const anchor = anchorPlacement.anchor;
    const spec = inferFurnitureSpec(anchor);
    let w = spec.footprint.w * FURNITURE_FOOTPRINT_SCALE;
    let d = spec.footprint.d * FURNITURE_FOOTPRINT_SCALE;
    const maxW = Math.max(0.5, room.w - 0.16);
    const maxD = Math.max(0.5, room.h - 0.16);
    if (w > maxW) {
      const ratio = maxW / w;
      w = maxW;
      d *= ratio;
    }
    if (d > maxD) {
      const ratio = maxD / d;
      d = maxD;
      w *= ratio;
    }
    let cx = anchorPlacement.x;
    let cy = anchorPlacement.y;
    const underStair = anchor.placement === "under_stair" || /under.?stair/i.test(anchor.label);
    if (underStair) {
      const wedge = layout.wedges.find((candidate) => candidate.roomId === room.room.id);
      if (wedge) {
        const inset = 0.06;
        const maxWedgeW = Math.max(0.2, wedge.w - inset * 2);
        const maxWedgeD = Math.max(0.2, wedge.d - inset * 2);
        if (w > maxWedgeW) {
          const ratio = maxWedgeW / w;
          w = maxWedgeW;
          d *= ratio;
        }
        if (d > maxWedgeD) {
          const ratio = maxWedgeD / d;
          d = maxWedgeD;
          w *= ratio;
        }
        cx = wedge.x + wedge.w / 2;
        cy = wedge.y + wedge.d * 0.55;
        cx = clamp3(cx, wedge.x + w / 2 + inset, wedge.x + wedge.w - w / 2 - inset);
        cy = clamp3(cy, wedge.y + d / 2 + inset, wedge.y + wedge.d - d / 2 - inset);
      } else {
        cy = room.y + room.h - d / 2 - 0.12;
      }
    } else if (spec.wallSnap || anchor.placement === "wall") {
      const distances = [
        { side: "n", value: Math.abs(cy - room.y) },
        { side: "s", value: Math.abs(room.y + room.h - cy) },
        { side: "w", value: Math.abs(cx - room.x) },
        { side: "e", value: Math.abs(room.x + room.w - cx) }
      ].sort((a, b) => a.value - b.value || a.side.localeCompare(b.side));
      const side = distances[0].side;
      if (side === "n") {
        cy = room.y + d / 2 + 0.08;
        cx = clamp3(cx, room.x + w / 2 + 0.08, room.x + room.w - w / 2 - 0.08);
      } else if (side === "s") {
        cy = room.y + room.h - d / 2 - 0.08;
        cx = clamp3(cx, room.x + w / 2 + 0.08, room.x + room.w - w / 2 - 0.08);
      } else if (side === "w") {
        cx = room.x + w / 2 + 0.08;
        cy = clamp3(cy, room.y + d / 2 + 0.08, room.y + room.h - d / 2 - 0.08);
      } else {
        cx = room.x + room.w - w / 2 - 0.08;
        cy = clamp3(cy, room.y + d / 2 + 0.08, room.y + room.h - d / 2 - 0.08);
      }
    }
    if (["rug", "runner", "dining_table", "round_table", "coffee_table"].includes(spec.kind) && !underStair) {
      cx = room.x + room.w / 2;
      cy = room.y + room.h / 2;
    }
    cx = clamp3(cx, room.x + w / 2 + 0.04, room.x + room.w - w / 2 - 0.04);
    cy = clamp3(cy, room.y + d / 2 + 0.04, room.y + room.h - d / 2 - 0.04);
    const occupied = occupiedByFloor.get(anchorPlacement.floor) ?? [];
    if (!occupiedByFloor.has(anchorPlacement.floor))
      occupiedByFloor.set(anchorPlacement.floor, occupied);
    const reserved = reservedByFloor.get(anchorPlacement.floor) ?? [];
    const collides = (tx, ty, tw, td) => {
      const pad = 0.06;
      const blockedByReserve = reserved.some((rect) => {
        if (underStair && rect.kind === "wedge")
          return false;
        return tx - tw / 2 < rect.x + rect.w / 2 && rect.x - rect.w / 2 < tx + tw / 2 && ty - td / 2 < rect.y + rect.d / 2 && rect.y - rect.d / 2 < ty + td / 2;
      });
      if (blockedByReserve)
        return true;
      return occupied.some((rect) => rect.roomId === room.room.id && tx - tw / 2 < rect.x + rect.w / 2 + pad && rect.x - rect.w / 2 < tx + tw / 2 + pad && ty - td / 2 < rect.y + rect.d / 2 + pad && rect.y - rect.d / 2 < ty + td / 2 + pad);
    };
    if (collides(cx, cy, w, d)) {
      const wantsWall = (spec.wallSnap || anchor.placement === "wall") && !underStair;
      const stairWedge = underStair ? layout.wedges.find((candidate) => candidate.roomId === room.room.id) : undefined;
      let best = null;
      const step = 0.2;
      for (let scale = 1;scale >= 0.45 && !best; scale -= 0.1) {
        const sw = w * scale;
        const sd = d * scale;
        const minX = (stairWedge?.x ?? room.x) + sw / 2 + 0.04;
        const maxX = (stairWedge ? stairWedge.x + stairWedge.w : room.x + room.w) - sw / 2 - 0.04;
        const minY = (stairWedge?.y ?? room.y) + sd / 2 + 0.04;
        const maxY = (stairWedge ? stairWedge.y + stairWedge.d : room.y + room.h) - sd / 2 - 0.04;
        for (let tx = minX;tx <= maxX + 1e-9; tx += step) {
          for (let ty = minY;ty <= maxY + 1e-9; ty += step) {
            if (collides(tx, ty, sw, sd))
              continue;
            const wallGap = wantsWall ? Math.min(tx - sw / 2 - room.x, room.x + room.w - (tx + sw / 2), ty - sd / 2 - room.y, room.y + room.h - (ty + sd / 2)) : 0;
            const score = (tx - cx) ** 2 + (ty - cy) ** 2 + (1 - scale) * 6 + wallGap * wallGap * 8;
            if (!best || score < best.score)
              best = { x: tx, y: ty, w: sw, d: sd, score };
          }
        }
      }
      if (best) {
        cx = best.x;
        cy = best.y;
        w = best.w;
        d = best.d;
      } else {
        continue;
      }
    }
    occupied.push({ x: cx, y: cy, w, d, roomId: room.room.id });
    instances.push({
      anchorId: anchor.id,
      label: anchor.label,
      spec,
      x: cx,
      y: cy,
      w,
      d,
      floor: anchorPlacement.floor,
      room,
      underStair
    });
  }
  return instances;
}

// src/core/reducer.ts
var CASCADE_RELATIONS = new Set(["held_by", "attached_to", "on"]);
function findAnchor(variants, anchorId) {
  for (const [slotId, variant] of Object.entries(variants)) {
    const anchor = variant.anchors.find((candidate) => candidate.id === anchorId);
    if (anchor)
      return { slotId, variant, anchor };
  }
  return null;
}
function entityDepth(state, variants, entityId, memo = new Map, stack = new Set) {
  const cached = memo.get(entityId);
  if (cached !== undefined)
    return cached;
  const entity = state.entities[entityId];
  if (!entity)
    return 1;
  if (stack.has(entityId))
    return 1;
  stack.add(entityId);
  let depth = 1;
  if (entity.parentId) {
    const parentEntity = state.entities[entity.parentId];
    if (parentEntity) {
      depth = 1 + entityDepth(state, variants, parentEntity.id, memo, stack);
    } else if (entity.slotId) {
      const anchor = findAnchor({ [entity.slotId]: variants[entity.slotId] }, entity.parentId);
      if (anchor)
        depth = 2;
      else
        depth = 1;
    }
  }
  stack.delete(entityId);
  memo.set(entityId, depth);
  return depth;
}

// src/frontend/canvas/spriteArt.ts
var SPRITE_ART = { "stair_up_iso": [{ "kind": "poly", "closed": true, "fill": "#4b3828", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[11.9, 47.89], [11.9, 41.79], [35.1, 6.05], [41.72, 2.22], [41.72, 30.67]] }, { "kind": "poly", "closed": true, "fill": "#b8914f", "stroke": "#241a13", "fillOpacity": 0.63, "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.31, "points": [[11.9, 41.79], [13.56, 42.75], [36.75, 7], [35.1, 6.05]] }, { "kind": "poly", "closed": true, "fill": "#b8914f", "stroke": "#241a13", "fillOpacity": 0.63, "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.31, "points": [[35.1, 6.05], [36.75, 7], [43.38, 3.18], [41.72, 2.22]] }, { "kind": "poly", "closed": true, "fill": "#5c3f2b", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[36.75, 16.66], [56.63, 28.13], [56.63, 24.58], [36.75, 13.1]] }, { "kind": "poly", "closed": true, "fill": "#423023", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[63.26, 24.31], [56.63, 28.13], [56.63, 24.58], [63.26, 20.75]] }, { "kind": "poly", "closed": true, "fill": "#9c7b55", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[43.38, 9.27], [63.26, 20.75], [56.63, 24.58], [36.75, 13.1]] }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.31, "x1": 36.75, "y1": 13.1, "x2": 56.63, "y2": 24.58 }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.31, "x1": 63.26, "y1": 20.75, "x2": 56.63, "y2": 24.58 }, { "kind": "poly", "closed": true, "fill": "#5c3f2b", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[32.11, 21.27], [51.99, 32.74], [51.99, 27.25], [32.11, 15.78]] }, { "kind": "poly", "closed": true, "fill": "#423023", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[56.63, 30.06], [51.99, 32.74], [51.99, 27.25], [56.63, 24.58]] }, { "kind": "poly", "closed": true, "fill": "#9c7b55", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[36.75, 13.1], [56.63, 24.58], [51.99, 27.25], [32.11, 15.78]] }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.31, "x1": 32.11, "y1": 15.78, "x2": 51.99, "y2": 27.25 }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.31, "x1": 56.63, "y1": 24.58, "x2": 51.99, "y2": 27.25 }, { "kind": "line", "stroke": "#c8a76a", "strokeOpacity": 0.32, "stroke-linecap": "round", "strokeWidth": 0.38, "x1": 32.94, "y1": 16.26, "x2": 51.17, "y2": 26.78 }, { "kind": "poly", "closed": true, "fill": "#5c3f2b", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[27.48, 28.41], [47.36, 39.89], [47.36, 34.4], [27.48, 22.93]] }, { "kind": "poly", "closed": true, "fill": "#423023", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[51.99, 37.21], [47.36, 39.89], [47.36, 34.4], [51.99, 31.73]] }, { "kind": "poly", "closed": true, "fill": "#8d6943", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[32.11, 20.25], [51.99, 31.73], [47.36, 34.4], [27.48, 22.93]] }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.31, "x1": 27.48, "y1": 22.93, "x2": 47.36, "y2": 34.4 }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.31, "x1": 51.99, "y1": 31.73, "x2": 47.36, "y2": 34.4 }, { "kind": "line", "stroke": "#c8a76a", "strokeOpacity": 0.32, "stroke-linecap": "round", "strokeWidth": 0.38, "x1": 28.3, "y1": 23.4, "x2": 46.53, "y2": 33.93 }, { "kind": "poly", "closed": true, "fill": "#5c3f2b", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[22.84, 35.56], [42.72, 47.04], [42.72, 41.55], [22.84, 30.07]] }, { "kind": "poly", "closed": true, "fill": "#423023", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[47.36, 44.36], [42.72, 47.04], [42.72, 41.55], [47.36, 38.87]] }, { "kind": "poly", "closed": true, "fill": "#8b6640", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[27.48, 27.4], [47.36, 38.87], [42.72, 41.55], [22.84, 30.07]] }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.31, "x1": 22.84, "y1": 30.07, "x2": 42.72, "y2": 41.55 }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.31, "x1": 47.36, "y1": 38.87, "x2": 42.72, "y2": 41.55 }, { "kind": "line", "stroke": "#c8a76a", "strokeOpacity": 0.32, "stroke-linecap": "round", "strokeWidth": 0.38, "x1": 23.66, "y1": 30.55, "x2": 41.89, "y2": 41.07 }, { "kind": "poly", "closed": true, "fill": "#5c3f2b", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[18.2, 42.71], [38.08, 54.19], [38.08, 48.7], [18.2, 37.22]] }, { "kind": "poly", "closed": true, "fill": "#423023", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[42.72, 51.51], [38.08, 54.19], [38.08, 48.7], [42.72, 46.02]] }, { "kind": "poly", "closed": true, "fill": "#88633d", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[22.84, 34.54], [42.72, 46.02], [38.08, 48.7], [18.2, 37.22]] }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.31, "x1": 18.2, "y1": 37.22, "x2": 38.08, "y2": 48.7 }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.31, "x1": 42.72, "y1": 46.02, "x2": 38.08, "y2": 48.7 }, { "kind": "line", "stroke": "#c8a76a", "strokeOpacity": 0.32, "stroke-linecap": "round", "strokeWidth": 0.38, "x1": 19.03, "y1": 37.7, "x2": 37.25, "y2": 48.22 }, { "kind": "poly", "closed": true, "fill": "#5c3f2b", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[13.56, 48.84], [33.44, 60.32], [33.44, 55.85], [13.56, 44.37]] }, { "kind": "poly", "closed": true, "fill": "#423023", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[38.08, 57.64], [33.44, 60.32], [33.44, 55.85], [38.08, 53.17]] }, { "kind": "poly", "closed": true, "fill": "#86603a", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[18.2, 41.69], [38.08, 53.17], [33.44, 55.85], [13.56, 44.37]] }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.31, "x1": 13.56, "y1": 44.37, "x2": 33.44, "y2": 55.85 }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.31, "x1": 38.08, "y1": 53.17, "x2": 33.44, "y2": 55.85 }, { "kind": "line", "stroke": "#c8a76a", "strokeOpacity": 0.32, "stroke-linecap": "round", "strokeWidth": 0.38, "x1": 14.39, "y1": 44.85, "x2": 32.61, "y2": 55.37 }, { "kind": "poly", "closed": true, "fill": "#423023", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[33.44, 60.32], [63.26, 43.1], [63.26, 20.75], [56.63, 24.58], [51.99, 27.25], [51.99, 31.73], [47.36, 34.4], [47.36, 38.87], [42.72, 41.55], [42.72, 46.02], [38.08, 48.7], [38.08, 53.17], [33.44, 55.85]] }, { "kind": "poly", "closed": true, "fill": "#4a3d32", "stroke": "#33241a", "fillOpacity": 0.35, "strokeOpacity": 0.65, "stroke-linejoin": "round", "strokeWidth": 0.31, "points": [[37.3, 56.06], [60.5, 42.67], [60.5, 25.9]] }, { "kind": "poly", "closed": true, "fill": "#4a3d32", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.34, "points": [[13.56, 48.84], [33.44, 60.32], [28.47, 63.19], [8.59, 51.71]] }, { "kind": "poly", "closed": true, "fill": "#c8a76a", "stroke": "#241a13", "fillOpacity": 0.63, "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.22, "points": [[16.05, 54.32], [22.4, 55.12], [23.78, 58.78], [21.01, 55.92]] }], "stair_down_iso": [{ "kind": "poly", "closed": true, "fill": "#4a3d32", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.36, "points": [[45.51, 5.65], [66.39, 17.71], [61.46, 20.56], [40.58, 8.5]] }, { "kind": "poly", "closed": true, "fill": "#c8a76a", "stroke": "#241a13", "fillOpacity": 0.63, "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.23, "points": [[50.44, 10.07], [53.34, 13.08], [58.56, 14.75], [51.89, 13.92]] }, { "kind": "poly", "closed": true, "fill": "#4b3828", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.68, "points": [[7.65, 25.67], [9.25, 26.59], [9.25, 21.25], [7.65, 20.33]] }, { "kind": "poly", "closed": true, "fill": "#423023", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.68, "points": [[40.58, 8.5], [9.25, 26.59], [9.25, 21.25], [40.58, 3.16]] }, { "kind": "poly", "closed": true, "fill": "#b8914f", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.68, "points": [[38.98, 2.24], [40.58, 3.16], [9.25, 21.25], [7.65, 20.33]] }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.32, "x1": 7.65, "y1": 20.33, "x2": 9.25, "y2": 21.25 }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.32, "x1": 40.58, "y1": 3.16, "x2": 9.25, "y2": 21.25 }, { "kind": "poly", "closed": true, "fill": "#141311", "stroke-linejoin": "round", "clip": [[40.58, 8.5], [61.46, 20.56], [30.13, 38.64], [9.25, 26.59]], "points": [[40.58, 8.5], [61.46, 20.56], [30.13, 38.64], [9.25, 26.59]] }, { "kind": "poly", "closed": true, "fill": "#231a14", "stroke": "#241a13", "stroke-linejoin": "round", "clip": [[40.58, 8.5], [61.46, 20.56], [30.13, 38.64], [9.25, 26.59]], "strokeWidth": 0.32, "points": [[40.58, 8.5], [9.25, 26.59], [9.25, 51.14], [40.58, 33.05]] }, { "kind": "poly", "closed": true, "fill": "#423023", "stroke": "#241a13", "stroke-linejoin": "round", "clip": [[40.58, 8.5], [61.46, 20.56], [30.13, 38.64], [9.25, 26.59]], "strokeWidth": 0.32, "points": [[40.58, 8.5], [61.46, 20.56], [61.46, 25.47], [40.58, 13.41]] }, { "kind": "poly", "closed": true, "fill": "#7e5c3a", "stroke": "#241a13", "stroke-linejoin": "round", "clip": [[40.58, 8.5], [61.46, 20.56], [30.13, 38.64], [9.25, 26.59]], "strokeWidth": 0.32, "points": [[40.58, 13.41], [61.46, 25.47], [55.2, 29.09], [34.31, 17.02]] }, { "kind": "line", "stroke": "#c8a76a", "strokeOpacity": 0.32, "stroke-linecap": "round", "clip": [[40.58, 8.5], [61.46, 20.56], [30.13, 38.64], [9.25, 26.59]], "strokeWidth": 0.37, "x1": 41.45, "y1": 13.91, "x2": 60.59, "y2": 24.97 }, { "kind": "poly", "closed": true, "fill": "#392a1f", "stroke": "#241a13", "stroke-linejoin": "round", "clip": [[40.58, 8.5], [61.46, 20.56], [30.13, 38.64], [9.25, 26.59]], "strokeWidth": 0.32, "points": [[34.31, 17.02], [55.2, 29.09], [55.2, 33.99], [34.31, 21.94]] }, { "kind": "poly", "closed": true, "fill": "#684b31", "stroke": "#241a13", "stroke-linejoin": "round", "clip": [[40.58, 8.5], [61.46, 20.56], [30.13, 38.64], [9.25, 26.59]], "strokeWidth": 0.32, "points": [[34.31, 21.94], [55.2, 33.99], [48.93, 37.61], [28.04, 25.55]] }, { "kind": "line", "stroke": "#c8a76a", "strokeOpacity": 0.17, "stroke-linecap": "round", "clip": [[40.58, 8.5], [61.46, 20.56], [30.13, 38.64], [9.25, 26.59]], "strokeWidth": 0.37, "x1": 35.18, "y1": 22.44, "x2": 54.33, "y2": 33.49 }, { "kind": "poly", "closed": true, "fill": "#30241c", "stroke": "#241a13", "stroke-linejoin": "round", "clip": [[40.58, 8.5], [61.46, 20.56], [30.13, 38.64], [9.25, 26.59]], "strokeWidth": 0.32, "points": [[28.04, 25.55], [48.93, 37.61], [48.93, 42.52], [28.04, 30.46]] }, { "kind": "poly", "closed": true, "fill": "#533b27", "stroke": "#241a13", "stroke-linejoin": "round", "clip": [[40.58, 8.5], [61.46, 20.56], [30.13, 38.64], [9.25, 26.59]], "strokeWidth": 0.32, "points": [[28.04, 30.46], [48.93, 42.52], [42.67, 46.14], [21.78, 34.08]] }, { "kind": "poly", "closed": true, "fill": "#261f18", "stroke": "#241a13", "stroke-linejoin": "round", "clip": [[40.58, 8.5], [61.46, 20.56], [30.13, 38.64], [9.25, 26.59]], "strokeWidth": 0.32, "points": [[21.78, 34.08], [42.67, 46.14], [42.67, 51.05], [21.78, 38.99]] }, { "kind": "poly", "closed": true, "fill": "#3f2c1e", "stroke": "#241a13", "stroke-linejoin": "round", "clip": [[40.58, 8.5], [61.46, 20.56], [30.13, 38.64], [9.25, 26.59]], "strokeWidth": 0.32, "points": [[21.78, 38.99], [42.67, 51.05], [36.4, 54.67], [15.51, 42.61]] }, { "kind": "poly", "closed": true, "fill": "#1d1915", "stroke": "#241a13", "stroke-linejoin": "round", "clip": [[40.58, 8.5], [61.46, 20.56], [30.13, 38.64], [9.25, 26.59]], "strokeWidth": 0.32, "points": [[15.51, 42.61], [36.4, 54.67], [36.4, 59.58], [15.51, 47.52]] }, { "kind": "poly", "closed": true, "fill": "#2b1e15", "stroke": "#241a13", "stroke-linejoin": "round", "clip": [[40.58, 8.5], [61.46, 20.56], [30.13, 38.64], [9.25, 26.59]], "strokeWidth": 0.32, "points": [[15.51, 47.52], [36.4, 59.58], [30.13, 63.2], [9.25, 51.14]] }, { "kind": "poly", "closed": true, "fillGradient": { "x1": 0.7, "y1": 0.1, "x2": 0.25, "y2": 0.95, "stops": [{ "offset": 0, "color": "#141311", "opacity": 0 }, { "offset": 0.52, "color": "#141311", "opacity": 0.34 }, { "offset": 1, "color": "#141311", "opacity": 0.9 }] }, "stroke-linejoin": "round", "clip": [[40.58, 8.5], [61.46, 20.56], [30.13, 38.64], [9.25, 26.59]], "points": [[40.58, 8.5], [61.46, 20.56], [30.13, 38.64], [9.25, 26.59]] }, { "kind": "poly", "closed": true, "fill": "#7a5a3c", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.68, "points": [[38.84, 7.49], [40.58, 8.5], [9.25, 26.59], [5.77, 26.59]] }, { "kind": "poly", "closed": true, "fill": "#7a5a3c", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.68, "points": [[61.46, 20.56], [63.2, 21.56], [30.13, 40.66], [30.13, 38.64]] }, { "kind": "poly", "closed": true, "fill": "#4b3828", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.68, "points": [[5.77, 26.59], [9.25, 26.59], [30.13, 38.64], [30.13, 40.66]] }], "ladder_iso": [{ "kind": "poly", "closed": true, "fill": "#7a5a3c", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.94, "points": [[3.71, 50.4], [5.92, 51.68], [20.4, 4.47], [18.19, 3.19]] }, { "kind": "poly", "closed": true, "fill": "#4b3828", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.94, "points": [[5.92, 51.68], [7.93, 50.52], [22.41, 3.31], [20.4, 4.47]] }, { "kind": "poly", "closed": true, "fill": "#b8914f", "stroke": "#241a13", "fillOpacity": 0.63, "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.45, "points": [[20.2, 2.03], [22.41, 3.31], [20.4, 4.47], [18.19, 3.19]] }, { "kind": "poly", "closed": true, "fill": "#b8914f", "stroke": "#241a13", "fillOpacity": 0.58, "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.45, "points": [[3.71, 50.4], [5.92, 51.68], [6.53, 48.37], [4.31, 47.09]] }, { "kind": "poly", "closed": true, "fill": "#5c3f2b", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.94, "points": [[6.88, 47.52], [18.54, 54.25], [18.54, 52.22], [6.88, 45.48]] }, { "kind": "poly", "closed": true, "fill": "#4b3828", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.94, "points": [[20.96, 52.86], [18.54, 54.25], [18.54, 52.22], [20.96, 50.82]] }, { "kind": "poly", "closed": true, "fill": "#86603a", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.94, "points": [[9.29, 44.09], [20.96, 50.82], [18.54, 52.22], [6.88, 45.48]] }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.45, "x1": 6.88, "y1": 45.48, "x2": 18.54, "y2": 52.22 }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.45, "x1": 20.96, "y1": 50.82, "x2": 18.54, "y2": 52.22 }, { "kind": "poly", "closed": true, "fill": "#5c3f2b", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.94, "points": [[9.59, 38.69], [21.25, 45.43], [21.25, 43.39], [9.59, 36.66]] }, { "kind": "poly", "closed": true, "fill": "#4b3828", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.94, "points": [[23.66, 44.03], [21.25, 45.43], [21.25, 43.39], [23.66, 42]] }, { "kind": "poly", "closed": true, "fill": "#86603a", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.94, "points": [[12, 35.27], [23.66, 42], [21.25, 43.39], [9.59, 36.66]] }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.45, "x1": 9.59, "y1": 36.66, "x2": 21.25, "y2": 43.39 }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.45, "x1": 23.66, "y1": 42, "x2": 21.25, "y2": 43.39 }, { "kind": "poly", "closed": true, "fill": "#5c3f2b", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.94, "points": [[12.29, 29.87], [23.96, 36.6], [23.96, 34.57], [12.29, 27.83]] }, { "kind": "poly", "closed": true, "fill": "#4b3828", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.94, "points": [[26.37, 35.21], [23.96, 36.6], [23.96, 34.57], [26.37, 33.17]] }, { "kind": "poly", "closed": true, "fill": "#86603a", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.94, "points": [[14.71, 26.44], [26.37, 33.17], [23.96, 34.57], [12.29, 27.83]] }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.45, "x1": 12.29, "y1": 27.83, "x2": 23.96, "y2": 34.57 }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.45, "x1": 26.37, "y1": 33.17, "x2": 23.96, "y2": 34.57 }, { "kind": "poly", "closed": true, "fill": "#5c3f2b", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.94, "points": [[15, 21.05], [26.66, 27.78], [26.66, 25.74], [15, 19.01]] }, { "kind": "poly", "closed": true, "fill": "#4b3828", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.94, "points": [[29.07, 26.39], [26.66, 27.78], [26.66, 25.74], [29.07, 24.35]] }, { "kind": "poly", "closed": true, "fill": "#86603a", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.94, "points": [[17.41, 17.61], [29.07, 24.35], [26.66, 25.74], [15, 19.01]] }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.45, "x1": 15, "y1": 19.01, "x2": 26.66, "y2": 25.74 }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.45, "x1": 29.07, "y1": 24.35, "x2": 26.66, "y2": 25.74 }, { "kind": "poly", "closed": true, "fill": "#5c3f2b", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.94, "points": [[17.7, 12.22], [29.37, 18.95], [29.37, 16.92], [17.7, 10.18]] }, { "kind": "poly", "closed": true, "fill": "#4b3828", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.94, "points": [[31.78, 17.56], [29.37, 18.95], [29.37, 16.92], [31.78, 15.52]] }, { "kind": "poly", "closed": true, "fill": "#86603a", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.94, "points": [[20.12, 8.79], [31.78, 15.52], [29.37, 16.92], [17.7, 10.18]] }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.45, "x1": 17.7, "y1": 10.18, "x2": 29.37, "y2": 16.92 }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.45, "x1": 31.78, "y1": 15.52, "x2": 29.37, "y2": 16.92 }, { "kind": "poly", "closed": true, "fill": "#7a5a3c", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.94, "points": [[17.59, 58.42], [19.8, 59.69], [34.28, 12.48], [32.07, 11.2]] }, { "kind": "poly", "closed": true, "fill": "#4b3828", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.94, "points": [[19.8, 59.69], [21.81, 58.53], [36.29, 11.32], [34.28, 12.48]] }, { "kind": "poly", "closed": true, "fill": "#b8914f", "stroke": "#241a13", "fillOpacity": 0.63, "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.45, "points": [[34.08, 10.04], [36.29, 11.32], [34.28, 12.48], [32.07, 11.2]] }, { "kind": "poly", "closed": true, "fill": "#b8914f", "stroke": "#241a13", "fillOpacity": 0.58, "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.45, "points": [[17.59, 58.42], [19.8, 59.69], [20.4, 56.38], [18.19, 55.11]] }], "elevator_iso": [{ "kind": "poly", "closed": true, "fill": "#4a3d32", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.35, "points": [[5.45, 46.12], [29.01, 59.72], [25.29, 61.87], [1.73, 48.27]] }, { "kind": "poly", "closed": true, "fill": "#4a3d32", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.72, "points": [[4.83, 45.76], [29.63, 60.08], [29.63, 30.99], [4.83, 16.68]] }, { "kind": "poly", "closed": true, "fill": "#3e2f24", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.72, "points": [[48.22, 49.34], [29.63, 60.08], [29.63, 30.99], [48.22, 20.26]] }, { "kind": "poly", "closed": true, "fill": "#73573d", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.72, "points": [[23.43, 5.95], [48.22, 20.26], [29.63, 30.99], [4.83, 16.68]] }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.35, "x1": 4.83, "y1": 16.68, "x2": 29.63, "y2": 30.99 }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.35, "x1": 48.22, "y1": 20.26, "x2": 29.63, "y2": 30.99 }, { "kind": "poly", "closed": true, "fill": "#4b3828", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.72, "points": [[2.97, 16.68], [29.63, 32.07], [29.63, 30.36], [2.97, 14.97]] }, { "kind": "poly", "closed": true, "fill": "#423023", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.72, "points": [[50.08, 20.26], [29.63, 32.07], [29.63, 30.36], [50.08, 18.55]] }, { "kind": "poly", "closed": true, "fill": "#9c7b55", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.72, "points": [[23.43, 3.16], [50.08, 18.55], [29.63, 30.36], [2.97, 14.97]] }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.35, "x1": 2.97, "y1": 14.97, "x2": 29.63, "y2": 30.36 }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.35, "x1": 50.08, "y1": 18.55, "x2": 29.63, "y2": 30.36 }, { "kind": "poly", "closed": true, "fill": "#141311", "stroke": "#b8914f", "strokeOpacity": 0.63, "stroke-linejoin": "round", "strokeWidth": 0.4, "points": [[8.55, 47.91], [25.91, 57.93], [25.91, 35.24], [8.55, 25.23]] }, { "kind": "poly", "closed": true, "fill": "#243f44", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.35, "points": [[9.33, 48.07], [16.76, 52.37], [16.76, 30.68], [9.33, 26.38]] }, { "kind": "poly", "closed": true, "fill": "#243f44", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.35, "points": [[17.69, 52.9], [25.13, 57.2], [25.13, 35.51], [17.69, 31.22]] }, { "kind": "poly", "closed": true, "fill": "#305158", "fillOpacity": 0.42, "strokeOpacity": 0, "stroke-linejoin": "round", "points": [[10.41, 44.99], [15.37, 47.86], [15.37, 32.58], [10.41, 29.72]] }, { "kind": "poly", "closed": true, "fill": "#305158", "fillOpacity": 0.42, "strokeOpacity": 0, "stroke-linejoin": "round", "points": [[19.09, 50], [24.05, 52.86], [24.05, 37.59], [19.09, 34.73]] }, { "kind": "poly", "closed": true, "fill": "#141311", "stroke": "#b8914f", "strokeOpacity": 0.63, "stroke-linejoin": "round", "strokeWidth": 0.35, "points": [[12.89, 26.3], [21.57, 31.31], [21.57, 28.75], [12.89, 23.74]] }, { "kind": "line", "stroke": "#c8a76a", "strokeOpacity": 0.73, "stroke-linecap": "round", "strokeWidth": 0.49, "x1": 14.44, "y1": 25.92, "x2": 20.02, "y2": 29.14 }, { "kind": "poly", "closed": true, "fill": "#b8914f", "stroke": "#241a13", "fillOpacity": 0.68, "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.24, "points": [[27.15, 49.12], [28.39, 49.83], [28.39, 46.66], [27.15, 45.94]] }], "hatch_iso": [{ "kind": "poly", "closed": true, "fill": "#7a5a3c", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.71, "points": [[28, 10.42], [53.59, 25.19], [28, 39.97], [2.41, 25.19]] }, { "kind": "poly", "closed": true, "fill": "#141311", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.64, "points": [[28, 12.53], [49.93, 25.19], [28, 37.85], [6.07, 25.19]] }, { "kind": "poly", "closed": true, "fill": "#423023", "stroke": "#241a13", "stroke-linejoin": "round", "strokeWidth": 0.34, "points": [[28, 12.53], [49.93, 25.19], [49.93, 30.23], [28, 17.57]] }, { "kind": "line", "stroke": "#86603a", "strokeOpacity": 0.75, "stroke-linecap": "round", "strokeWidth": 0.78, "x1": 32.26, "y1": 19.48, "x2": 40.79, "y2": 24.41 }, { "kind": "line", "stroke": "#5c3f2b", "strokeOpacity": 0.55, "stroke-linecap": "round", "strokeWidth": 0.71, "x1": 29.83, "y1": 23.13, "x2": 38.36, "y2": 28.06 }, { "kind": "poly", "closed": true, "fill": "#4b3828", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.34, "points": [[6.07, 24.63], [17.69, 14.23], [17.69, 15.63], [6.07, 26.03]] }, { "kind": "poly", "closed": true, "fill": "#7a5a3c", "stroke": "#241a13", "strokeOpacity": 0.94, "stroke-linejoin": "round", "strokeWidth": 0.71, "points": [[28, 11.97], [6.07, 24.63], [17.69, 14.23], [39.62, 1.56]] }, { "kind": "line", "stroke": "#33241a", "strokeOpacity": 0.65, "stroke-linecap": "round", "strokeWidth": 0.34, "x1": 33.2, "y1": 7.12, "x2": 12.49, "y2": 19.08 }, { "kind": "line", "stroke": "#b8914f", "strokeOpacity": 0.68, "stroke-linecap": "round", "strokeWidth": 0.96, "x1": 24.95, "y1": 13.73, "x2": 21.3, "y2": 15.83 }, { "kind": "line", "stroke": "#b8914f", "strokeOpacity": 0.68, "stroke-linecap": "round", "strokeWidth": 0.96, "x1": 12.77, "y1": 20.76, "x2": 9.11, "y2": 22.87 }, { "kind": "ellipse", "stroke": "#c8a76a", "strokeOpacity": 0.63, "strokeWidth": 0.44, "cx": 26.1, "cy": 10.2, "rx": 1.76, "ry": 1.05 }], "stair_up_plan": [{ "kind": "rect", "fill": "#4b3828", "stroke": "#33241a", "strokeWidth": 0.59, "x": 8.78, "y": 37.94, "w": 30.44, "h": 8.08 }, { "kind": "rect", "fill": "#5c3f2b", "stroke": "#33241a", "strokeWidth": 0.59, "x": 8.78, "y": 29.86, "w": 30.44, "h": 8.08 }, { "kind": "rect", "fill": "#6b4d35", "stroke": "#33241a", "strokeWidth": 0.59, "x": 8.78, "y": 21.77, "w": 30.44, "h": 8.08 }, { "kind": "rect", "fill": "#7a5a3c", "stroke": "#33241a", "strokeWidth": 0.59, "x": 8.78, "y": 13.69, "w": 30.44, "h": 8.08 }, { "kind": "rect", "fill": "#9c7b55", "stroke": "#33241a", "strokeWidth": 0.59, "x": 8.78, "y": 5.6, "w": 30.44, "h": 8.08 }, { "kind": "rect", "fill": "#7a5a3c", "stroke": "#241a13", "strokeWidth": 1.07, "x": 4.5, "y": 3.7, "w": 4.28, "h": 42.33 }, { "kind": "rect", "fill": "#7a5a3c", "stroke": "#241a13", "strokeWidth": 1.07, "x": 39.22, "y": 3.7, "w": 4.28, "h": 42.33 }, { "kind": "rect", "fill": "#b8914f", "stroke": "#241a13", "strokeWidth": 0.71, "x": 4.26, "y": 1.8, "w": 4.76, "h": 3.33 }, { "kind": "rect", "fill": "#b8914f", "stroke": "#241a13", "strokeWidth": 0.71, "x": 38.98, "y": 1.8, "w": 4.76, "h": 3.33 }, { "kind": "line", "stroke": "#241a13", "stroke-linecap": "round", "strokeWidth": 2.38, "x1": 24, "y1": 41.74, "x2": 24, "y2": 9.88 }, { "kind": "line", "stroke": "#b8914f", "stroke-linecap": "round", "strokeWidth": 1.19, "x1": 24, "y1": 41.74, "x2": 24, "y2": 9.88 }, { "kind": "poly", "closed": true, "fill": "#c8a76a", "stroke": "#241a13", "stroke-linejoin": "round", "strokeWidth": 0.83, "points": [[24, 5.13], [19.72, 12.26], [28.28, 12.26]] }], "stair_down_plan": [{ "kind": "rect", "fill": "#141311", "stroke": "#241a13", "strokeWidth": 0.96, "x": 4.37, "y": 1.98, "w": 39.26, "h": 44.04 }, { "kind": "rect", "fill": "#86603a", "stroke": "#33241a", "strokeWidth": 0.6, "x": 8.2, "y": 1.98, "w": 31.6, "h": 8.62 }, { "kind": "rect", "fill": "#5c3f2b", "stroke": "#33241a", "strokeWidth": 0.6, "x": 8.2, "y": 10.6, "w": 31.6, "h": 8.62 }, { "kind": "rect", "fill": "#33241a", "stroke": "#241a13", "strokeWidth": 0.6, "x": 8.2, "y": 19.21, "w": 31.6, "h": 8.62 }, { "kind": "poly", "closed": true, "fill": "#141311", "points": [[7.24, 29.27], [16.34, 25.91], [22.56, 30.7], [30.22, 24.96], [40.76, 28.31], [40.76, 43.63], [7.24, 43.63]] }, { "kind": "poly", "closed": false, "stroke": "#9c7b55", "stroke-linejoin": "round", "strokeWidth": 0.96, "points": [[7.24, 29.27], [16.34, 25.91], [22.56, 30.7], [30.22, 24.96], [40.76, 28.31]] }, { "kind": "poly", "closed": true, "fill": "#9c7b55", "stroke": "#241a13", "stroke-linejoin": "round", "strokeWidth": 1.08, "points": [[3.89, 1.98], [8.2, 1.98], [8.2, 41.71], [3.89, 46.02]] }, { "kind": "poly", "closed": true, "fill": "#9c7b55", "stroke": "#241a13", "stroke-linejoin": "round", "strokeWidth": 1.08, "points": [[44.11, 1.98], [39.8, 1.98], [39.8, 41.71], [44.11, 46.02]] }, { "kind": "poly", "closed": true, "fill": "#7a5a3c", "stroke": "#241a13", "stroke-linejoin": "round", "strokeWidth": 1.08, "points": [[3.89, 46.02], [8.2, 41.71], [39.8, 41.71], [44.11, 46.02]] }, { "kind": "line", "stroke": "#241a13", "stroke-linecap": "round", "strokeWidth": 2.39, "x1": 24, "y1": 4.85, "x2": 24, "y2": 35.97 }, { "kind": "line", "stroke": "#b8914f", "stroke-linecap": "round", "strokeWidth": 1.2, "x1": 24, "y1": 4.85, "x2": 24, "y2": 35.97 }, { "kind": "poly", "closed": true, "fill": "#c8a76a", "stroke": "#241a13", "stroke-linejoin": "round", "strokeWidth": 0.84, "points": [[24, 40.28], [19.69, 33.1], [28.31, 33.1]] }], "ladder_plan": [{ "kind": "rect", "fill": "#141311", "stroke": "#4a3d32", "strokeWidth": 0.71, "x": 2.78, "y": 1.8, "w": 30.44, "h": 10.94 }, { "kind": "rect", "fill": "#7a5a3c", "stroke": "#241a13", "strokeWidth": 1.07, "x": 5.16, "y": 3.7, "w": 4.28, "h": 42.33 }, { "kind": "rect", "fill": "#7a5a3c", "stroke": "#241a13", "strokeWidth": 1.07, "x": 26.56, "y": 3.7, "w": 4.28, "h": 42.33 }, { "kind": "rect", "fill": "#9c7b55", "stroke": "#241a13", "strokeWidth": 0.71, "x": 8.49, "y": 11.78, "w": 19.02, "h": 2.85 }, { "kind": "rect", "fill": "#9c7b55", "stroke": "#241a13", "strokeWidth": 0.71, "x": 8.49, "y": 19.39, "w": 19.02, "h": 2.85 }, { "kind": "rect", "fill": "#9c7b55", "stroke": "#241a13", "strokeWidth": 0.71, "x": 8.49, "y": 27, "w": 19.02, "h": 2.85 }, { "kind": "rect", "fill": "#9c7b55", "stroke": "#241a13", "strokeWidth": 0.71, "x": 8.49, "y": 34.61, "w": 19.02, "h": 2.85 }, { "kind": "rect", "fill": "#9c7b55", "stroke": "#241a13", "strokeWidth": 0.71, "x": 8.49, "y": 41.27, "w": 19.02, "h": 2.85 }, { "kind": "rect", "fill": "#b8914f", "stroke": "#241a13", "strokeWidth": 0.71, "x": 4.21, "y": 1.8, "w": 6.18, "h": 3.33 }, { "kind": "rect", "fill": "#b8914f", "stroke": "#241a13", "strokeWidth": 0.71, "x": 25.61, "y": 1.8, "w": 6.18, "h": 3.33 }], "elevator_plan": [{ "kind": "rect", "fill": "#7a5a3c", "stroke": "#241a13", "strokeWidth": 1.29, "x": 2.25, "y": 2.09, "w": 43.5, "h": 43.5 }, { "kind": "rect", "fill": "#141311", "stroke": "#4a3d32", "strokeWidth": 0.78, "x": 5.87, "y": 5.71, "w": 36.25, "h": 36.25 }, { "kind": "line", "stroke": "#4a3d32", "strokeWidth": 0.91, "x1": 8.46, "y1": 8.3, "x2": 39.54, "y2": 36.27 }, { "kind": "line", "stroke": "#4a3d32", "strokeWidth": 0.91, "x1": 39.54, "y1": 8.3, "x2": 8.46, "y2": 36.27 }, { "kind": "rect", "fill": "#243f44", "stroke": "#241a13", "strokeWidth": 0.91, "x": 7.43, "y": 37.82, "w": 15.54, "h": 5.18 }, { "kind": "rect", "fill": "#243f44", "stroke": "#241a13", "strokeWidth": 0.91, "x": 25.04, "y": 37.82, "w": 15.54, "h": 5.18 }, { "kind": "rect", "fill": "#b8914f", "stroke": "#241a13", "strokeWidth": 0.91, "x": 5.87, "y": 43, "w": 36.25, "h": 3.11 }], "hatch_plan": [{ "kind": "rect", "fill": "#9c7b55", "stroke": "#241a13", "strokeWidth": 1.3, "x": 2.09, "y": 2.09, "w": 43.82, "h": 43.82 }, { "kind": "rect", "fill": "#141311", "x": 6.79, "y": 6.79, "w": 34.43, "h": 34.43 }, { "kind": "rect", "fill": "#6b4d35", "stroke": "#33241a", "strokeWidth": 0.78, "x": 8.35, "y": 8.35, "w": 31.3, "h": 31.3 }, { "kind": "line", "stroke": "#33241a", "strokeWidth": 0.78, "x1": 8.35, "y1": 18.78, "x2": 39.65, "y2": 18.78 }, { "kind": "line", "stroke": "#33241a", "strokeWidth": 0.78, "x1": 8.35, "y1": 29.22, "x2": 39.65, "y2": 29.22 }, { "kind": "rect", "fill": "#b8914f", "stroke": "#241a13", "strokeWidth": 0.78, "x": 13.05, "y": 4.18, "w": 5.74, "h": 5.22 }, { "kind": "rect", "fill": "#b8914f", "stroke": "#241a13", "strokeWidth": 0.78, "x": 29.22, "y": 4.18, "w": 5.74, "h": 5.22 }, { "kind": "rect", "fill": "#141311", "stroke": "#33241a", "strokeWidth": 0.65, "x": 18.78, "y": 32.35, "w": 10.43, "h": 4.69, "rx": 1.04 }, { "kind": "ellipse", "stroke": "#b8914f", "strokeWidth": 0.91, "cx": 24, "cy": 34.69, "rx": 3.13, "ry": 1.56 }] };

// src/frontend/canvas/sprites.ts
class SpritePen {
  context;
  constructor(context) {
    this.context = context;
  }
  rect(x, y, w, h, fill) {
    this.context.fillStyle = fill;
    this.context.fillRect(x, y, w, h);
  }
  roundRect(x, y, w, h, r, fill) {
    traceSpritePath(this.context, { kind: "rect", x, y, w, h, rx: r });
    this.context.fillStyle = fill;
    this.context.fill();
  }
  poly(points, fill) {
    traceSpritePath(this.context, { kind: "poly", points, closed: true });
    this.context.fillStyle = fill;
    this.context.fill();
  }
  line(points, color, lineWidth = 2) {
    traceSpritePath(this.context, { kind: "poly", points, closed: false });
    this.context.strokeStyle = color;
    this.context.lineWidth = lineWidth;
    this.context.stroke();
  }
  ellipse(cx, cy, rx, ry, fill) {
    traceSpritePath(this.context, { kind: "ellipse", cx, cy, rx, ry });
    this.context.fillStyle = fill;
    this.context.fill();
  }
}
function parseHex(color) {
  const value = color.trim();
  if (/^#[0-9a-f]{3}$/i.test(value)) {
    return [
      parseInt(value[1] + value[1], 16),
      parseInt(value[2] + value[2], 16),
      parseInt(value[3] + value[3], 16)
    ];
  }
  if (/^#[0-9a-f]{6}$/i.test(value)) {
    return [
      parseInt(value.slice(1, 3), 16),
      parseInt(value.slice(3, 5), 16),
      parseInt(value.slice(5, 7), 16)
    ];
  }
  return null;
}
function withAlpha(color, alpha) {
  if (alpha >= 0.999)
    return color;
  const rgb = parseHex(color);
  if (!rgb)
    return color;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${Math.max(0, Math.min(1, alpha))})`;
}
function traceSpritePath(ctx, command) {
  ctx.beginPath();
  if (command.kind === "poly") {
    const points = command.points;
    if (points.length === 0)
      return;
    ctx.moveTo(points[0][0], points[0][1]);
    for (let index = 1;index < points.length; index += 1) {
      ctx.lineTo(points[index][0], points[index][1]);
    }
    if (command.closed !== false)
      ctx.closePath();
    return;
  }
  if (command.kind === "rect") {
    const { x, y, w, h } = command;
    const radius = Math.min(command.rx ?? 0, w / 2, h / 2);
    if (radius <= 0) {
      ctx.rect(x, y, w, h);
      return;
    }
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    return;
  }
  if (command.kind === "ellipse") {
    ctx.ellipse(command.cx, command.cy, command.rx, command.ry, 0, 0, Math.PI * 2);
    return;
  }
  ctx.moveTo(command.x1, command.y1);
  ctx.lineTo(command.x2, command.y2);
}
function commandBounds(ctx, command) {
  if (command.kind !== "poly" || command.points.length === 0)
    return null;
  const xs = command.points.map((point) => point[0]);
  const ys = command.points.map((point) => point[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return {
    x: minX,
    y: minY,
    w: Math.max(0.001, Math.max(...xs) - minX),
    h: Math.max(0.001, Math.max(...ys) - minY)
  };
}
function paintArtCommand(ctx, command) {
  if (!command.fill && !command.stroke && !command.fillGradient)
    return;
  ctx.save();
  ctx.lineJoin = command["stroke-linejoin"] ?? "round";
  ctx.lineCap = command["stroke-linecap"] ?? "round";
  if (command.clip && command.clip.length > 2) {
    ctx.beginPath();
    ctx.moveTo(command.clip[0][0], command.clip[0][1]);
    for (let index = 1;index < command.clip.length; index += 1) {
      ctx.lineTo(command.clip[index][0], command.clip[index][1]);
    }
    ctx.closePath();
    ctx.clip();
  }
  traceSpritePath(ctx, command);
  const fill = command.fillGradient ? "gradient" : command.fill;
  if (fill && fill !== "none") {
    ctx.save();
    ctx.globalAlpha = command.fillOpacity ?? 1;
    if (command.fillGradient) {
      const bounds = commandBounds(ctx, command);
      const gradient = command.fillGradient;
      if (bounds) {
        const linear = ctx.createLinearGradient(bounds.x + gradient.x1 * bounds.w, bounds.y + gradient.y1 * bounds.h, bounds.x + gradient.x2 * bounds.w, bounds.y + gradient.y2 * bounds.h);
        for (const stop of gradient.stops) {
          linear.addColorStop(Math.max(0, Math.min(1, stop.offset)), withAlpha(stop.color, stop.opacity));
        }
        ctx.fillStyle = linear;
      } else {
        ctx.fillStyle = "#141311";
      }
    } else {
      ctx.fillStyle = command.fill;
    }
    ctx.fill();
    ctx.restore();
  }
  if (command.stroke && command.stroke !== "none") {
    ctx.save();
    ctx.globalAlpha = command.strokeOpacity ?? 1;
    ctx.strokeStyle = command.stroke;
    ctx.lineWidth = command.strokeWidth ?? 1;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
function paintSpriteCommands(pen, id) {
  const commands = SPRITE_ART[id] ?? [];
  for (const command of commands)
    paintArtCommand(pen.context, command);
}
var SPRITE_META = [
  { id: "stair_up_iso", width: 72, height: 72, pivot: { x: 0.5, y: 0.88 } },
  { id: "stair_down_iso", width: 72, height: 72, pivot: { x: 0.5, y: 0.88 } },
  { id: "ladder_iso", width: 40, height: 64, pivot: { x: 0.5, y: 0.94 } },
  { id: "elevator_iso", width: 52, height: 66, pivot: { x: 0.5, y: 0.94 } },
  { id: "hatch_iso", width: 56, height: 48, pivot: { x: 0.5, y: 0.84 } },
  { id: "stair_up_plan", width: 48, height: 48, pivot: { x: 0.5, y: 0.5 } },
  { id: "stair_down_plan", width: 48, height: 48, pivot: { x: 0.5, y: 0.5 } },
  { id: "ladder_plan", width: 36, height: 48, pivot: { x: 0.5, y: 0.5 } },
  { id: "elevator_plan", width: 48, height: 48, pivot: { x: 0.5, y: 0.5 } },
  { id: "hatch_plan", width: 48, height: 48, pivot: { x: 0.5, y: 0.5 } }
];
var SPRITE_DEFINITIONS = SPRITE_META.map((meta) => ({
  ...meta,
  paint: (pen) => paintSpriteCommands(pen, meta.id)
}));
var definitionById = new Map(SPRITE_DEFINITIONS.map((definition) => [definition.id, definition]));
var bitmapCache = new Map;
var BITMAP_RESOLUTION = 4;
function getSpriteDefinition(id) {
  return definitionById.get(id);
}
function bitmapFor(definition) {
  const cached = bitmapCache.get(definition.id);
  if (cached)
    return cached;
  const canvas = document.createElement("canvas");
  canvas.width = definition.width * BITMAP_RESOLUTION;
  canvas.height = definition.height * BITMAP_RESOLUTION;
  const context = canvas.getContext("2d");
  if (!context)
    return canvas;
  context.imageSmoothingEnabled = true;
  context.lineJoin = "round";
  context.lineCap = "round";
  context.scale(BITMAP_RESOLUTION, BITMAP_RESOLUTION);
  definition.paint(new SpritePen(context));
  bitmapCache.set(definition.id, canvas);
  return canvas;
}
function drawSprite(ctx, id, x, y, options = {}) {
  const definition = definitionById.get(id);
  if (!definition)
    return false;
  const bitmap = bitmapFor(definition);
  const scale = options.scale ?? 1;
  const width = options.width ?? definition.width * scale;
  const height = options.height ?? definition.height * scale;
  ctx.save();
  ctx.translate(x, y);
  if (options.rotation)
    ctx.rotate(options.rotation);
  ctx.scale(options.flipX ? -1 : 1, options.flipY ? -1 : 1);
  ctx.globalAlpha *= options.alpha ?? 1;
  ctx.imageSmoothingEnabled = options.smoothing ?? true;
  ctx.drawImage(bitmap, -definition.pivot.x * width, -definition.pivot.y * height, width, height);
  ctx.restore();
  return true;
}
function spriteIdForStair(kind, view, up) {
  const suffix = view === "plan" ? "plan" : "iso";
  if (kind === "ladder")
    return `ladder_${suffix}`;
  if (kind === "elevator")
    return `elevator_${suffix}`;
  if (kind === "trapdoor")
    return `hatch_${suffix}`;
  return `stair_${up ? "up" : "down"}_${suffix}`;
}

// src/frontend/canvas/warmRenderer.ts
var VIEW_ANGLE_ORDER = ["se", "sw"];
function nextViewAngle(angle) {
  const index = VIEW_ANGLE_ORDER.indexOf(angle);
  return VIEW_ANGLE_ORDER[(index + 1) % VIEW_ANGLE_ORDER.length];
}
function viewAngleLabel(angle) {
  switch (angle) {
    case "se":
      return "Front (SE)";
    case "sw":
      return "Left (SW)";
  }
}
function viewCameraSigns(angle) {
  switch (angle) {
    case "se":
      return { x: 1, y: 1 };
    case "sw":
      return { x: -1, y: 1 };
  }
}
var BG = "#141311";
var WARM_MUTED = "#968b7d";
var WARM_TEXT = "#e5dccb";
var SAND2 = "#c8a76a";
var AMBER2 = "#c98f4e";
var DANGER = "#c77b73";
var MOON = "#aebcc9";
var FLOOR_COLORS = {
  timber: "#5c3f2b",
  timberAlt: "#86603a",
  stone: "#4a4d51",
  tile: "#243f44",
  slate: "#3a4450",
  garden: "#334a2c",
  paver: "#5d564c",
  water: "#2f545b",
  void: "#1b1917"
};
var OUTDOOR_CURB = "#64654f";
var OUTDOOR_CURB_PLAN = "rgba(148,146,120,0.78)";
var VOID_FILL = "#181612";
var VOID_DEEP = "#0f0e0c";
var VOID_RIM = "rgba(184,145,79,0.45)";
var VOID_DASH = [4, 3];
var OUTDOOR_WATER_PATTERN = /\b(?:pond|lake|basin|shore|river|waterfront|water|sea)\b/;
var OUTDOOR_PAVER_PATTERN = /\b(?:promenade|plaza|square|pavers?|forecourt|courtyard|deck|boardwalk|abutment)\b/;
var TRANSIT_PLATFORM_PATTERN = /\b(?:platform|track|rail|rails|boarding|departure|departures|arrival|arrivals)\b/;
var COLOR_MAP = {
  wood: "#7a5a3c",
  woodDark: "#4b3828",
  woodLight: "#9c7b55",
  cloth: "#765446",
  clothWarm: "#8d6247",
  linen: "#b3a68d",
  metal: "#7c8288",
  iron: "#454a4f",
  brass: "#b8914f",
  stone: "#6f6c65",
  ceramic: "#b8b1a1",
  glass: "#7c9ea1",
  plant: "#6b8559",
  paper: "#c8bda2",
  bookA: "#8a4c3b",
  bookB: "#4c6757",
  bookC: "#6c5985",
  shadow: "#211e1a"
};
function paletteColor(id) {
  const palette = ["#9eb0bf", "#a9bca7", "#c5b591", "#c08a78", "#a5a0c0"];
  return palette[hashString(id) % palette.length];
}
function initials(name) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0)
    return "?";
  if (words.length === 1)
    return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}
function clamp4(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
function relationBadge(relation) {
  switch (relation) {
    case "attached_to":
      return "attach";
    case "leaning_on":
      return "lean";
    case "seated_at":
      return "seat";
    case "held_by":
      return "held";
    default:
      return relation ?? "room";
  }
}
function relationColor(relation) {
  if (!relation)
    return WARM_MUTED;
  if (relation === "held_by" || relation === "attached_to")
    return SAND2;
  if (relation === "on" || relation === "seated_at" || relation === "leaning_on")
    return "#a9bca7";
  if (relation === "under" || relation === "behind")
    return "#c08a78";
  return "#8ea0ad";
}
function roomFloorKind(room) {
  const name = room.name.toLowerCase();
  const zone = inferRoomZone(room);
  if (zone === "void")
    return "void";
  if (zone === "outdoor") {
    if (OUTDOOR_WATER_PATTERN.test(name))
      return "water";
    if (OUTDOOR_PAVER_PATTERN.test(name))
      return "paver";
    return "garden";
  }
  if (zone === "transit") {
    return TRANSIT_PLATFORM_PATTERN.test(name) ? "slate" : "stone";
  }
  if (room.role === "bath" || name.includes("bath") || name.includes("privy") || name.includes("wc")) {
    return "tile";
  }
  if (room.role === "kitchen" || name.includes("kitchen") || name.includes("scullery") || name.includes("pantry") || name.includes("larder") || name.includes("laundry") || name.includes("service") || name.includes("boot")) {
    return "stone";
  }
  if (room.role === "hall" || zone === "circulation" || name.includes("corridor"))
    return "timberAlt";
  if (room.role === "study" || room.role === "sleep" || zone === "private")
    return "timber";
  if (room.role === "living" || room.role === "dining")
    return "timber";
  return "timberAlt";
}
function flagsFor(state, variant, roomId) {
  return state.roomFlags[roomKey(variant.slotId, roomId)] ?? { locked: false, dark: false, broken: false };
}
var EXTRA_FLOOR_SEPARATION = 0.9;
var FULL_WALL_HEIGHT = 0.62;
var LOW_CURB_HEIGHT = 0.16;
var PARTITION_HEIGHT = 0.26;
var FURNITURE_HEIGHT_SCALE = 0.5;
var TOKEN_LIFT = 0.42;
function rotated(x, y, angle) {
  switch (angle) {
    case "se":
      return { x, y };
    case "sw":
      return { x: y, y: -x };
  }
}
function projectPoint(x, y, floor, height, angle, stacked) {
  const r = rotated(x, y, angle);
  const z = floor + (stacked ? floor * EXTRA_FLOOR_SEPARATION : 0) + height;
  return isoProject(r.x, r.y, z);
}
function screenPoint(point, options, fit) {
  const scale = fit * options.camera.zoom;
  return {
    x: options.width / 2 + (point.x - options.camera.x) * scale,
    y: options.height / 2 + (point.y - options.camera.y) * scale
  };
}
function projectedIsoBounds(layout, angle = "se", floorMode = "single") {
  const stacked = floorMode === "stacked" && layout.floors.length > 1;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const room of layout.rooms) {
    const points = [
      [room.x, room.y],
      [room.x + room.w, room.y],
      [room.x + room.w, room.y + room.h],
      [room.x, room.y + room.h]
    ];
    for (const [x, y] of points) {
      for (const height of [0, FULL_WALL_HEIGHT]) {
        const point = projectPoint(x, y, room.floor, height, angle, stacked);
        minX = Math.min(minX, point.x);
        minY = Math.min(minY, point.y);
        maxX = Math.max(maxX, point.x);
        maxY = Math.max(maxY, point.y);
      }
    }
  }
  if (!Number.isFinite(minX))
    return { minX: -1, minY: -1, maxX: 1, maxY: 1 };
  return { minX, minY, maxX, maxY };
}
function isoFitScale(layout, width, height, floorMode = "single", angle = "se") {
  const bounds = projectedIsoBounds(layout, angle, floorMode);
  const padding = 3.2;
  return Math.min(width / Math.max(1, bounds.maxX - bounds.minX + padding), height / Math.max(1, bounds.maxY - bounds.minY + padding)) * 0.92;
}
function fitIsoCamera(layout, _width, _height, angle = "se", floorMode = "single") {
  const bounds = projectedIsoBounds(layout, angle, floorMode);
  return {
    x: (bounds.minX + bounds.maxX) / 2,
    y: (bounds.minY + bounds.maxY) / 2,
    zoom: 1
  };
}
function planBounds(layout) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const room of layout.rooms) {
    minX = Math.min(minX, room.x);
    minY = Math.min(minY, room.y);
    maxX = Math.max(maxX, room.x + room.w);
    maxY = Math.max(maxY, room.y + room.h);
  }
  if (!Number.isFinite(minX))
    return { minX: -1, minY: -1, maxX: 1, maxY: 1 };
  return { minX, minY, maxX, maxY };
}
function planFitScale(layout, width, height) {
  const b = planBounds(layout);
  const padding = 1.15;
  return Math.min(width / Math.max(1, b.maxX - b.minX + padding), height / Math.max(1, b.maxY - b.minY + padding)) * 0.95;
}
function fitPlanCamera(layout, _width, _height) {
  const b = planBounds(layout);
  return { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2, zoom: 1 };
}
function planScreen(x, y, options, fit) {
  const scale = fit * options.camera.zoom;
  return {
    x: options.width / 2 + (x - options.camera.x) * scale,
    y: options.height / 2 + (y - options.camera.y) * scale
  };
}
function activeFloors(layout, activeZ, mode) {
  const available = layout.floors.map((floor) => floor.z).sort((a, b) => a - b);
  if (available.length === 0)
    return [activeZ];
  if (mode === "single")
    return [activeZ];
  if (available.length <= 4)
    return available;
  return available.filter((z) => z >= activeZ - 1 && z <= activeZ + 1);
}
function labelFont(px, weight = 500) {
  return `${weight} ${px}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
}
function drawText(ctx, text, x, y, color, font, align = "center", halo) {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  if (halo) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = halo;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
function drawRoomPill(ctx, text, x, y, active = true) {
  ctx.font = labelFont(11, 600);
  const width = ctx.measureText(text).width + 18;
  const height = 21;
  const rx = x - width / 2;
  const ry = y - height / 2;
  ctx.beginPath();
  const r = 10;
  ctx.moveTo(rx + r, ry);
  ctx.arcTo(rx + width, ry, rx + width, ry + height, r);
  ctx.arcTo(rx + width, ry + height, rx, ry + height, r);
  ctx.arcTo(rx, ry + height, rx, ry, r);
  ctx.arcTo(rx, ry, rx + width, ry, r);
  ctx.closePath();
  ctx.fillStyle = active ? "rgba(28,25,22,0.92)" : "rgba(28,25,22,0.64)";
  ctx.fill();
  ctx.strokeStyle = active ? "rgba(200,167,106,0.5)" : "rgba(150,139,125,0.22)";
  ctx.lineWidth = 1;
  ctx.stroke();
  drawText(ctx, text, x, y + 0.5, active ? WARM_TEXT : "#b3a99a", labelFont(11, 600));
}
function drawFlagGlyph(ctx, x, y, kind, size = 7) {
  ctx.save();
  ctx.lineWidth = 1.2;
  if (kind === "locked") {
    ctx.strokeStyle = "#d8b274";
    ctx.fillStyle = "rgba(216,178,116,0.18)";
    ctx.beginPath();
    ctx.roundRect(x - size * 0.72, y - size * 0.15, size * 1.44, size * 1.05, 1.6);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y - size * 0.2, size * 0.45, Math.PI, 0);
    ctx.stroke();
  } else if (kind === "dark") {
    ctx.strokeStyle = MOON;
    ctx.fillStyle = "rgba(174,188,201,0.14)";
    ctx.beginPath();
    ctx.arc(x, y, size * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + size * 0.28, y - size * 0.18, size * 0.55, 0.4, Math.PI * 1.7);
    ctx.stroke();
  } else {
    ctx.strokeStyle = "#c08a78";
    ctx.beginPath();
    ctx.moveTo(x - size * 0.7, y - size * 0.6);
    ctx.lineTo(x - size * 0.1, y + size * 0.2);
    ctx.lineTo(x - size * 0.4, y + size * 0.7);
    ctx.moveTo(x + size * 0.1, y - size * 0.7);
    ctx.lineTo(x + size * 0.5, y + size * 0.1);
    ctx.stroke();
  }
  ctx.restore();
}
var PLAN_LABEL_PAD_X = 6;
var PLAN_LABEL_PAD_Y = 3;
var PLAN_LABEL_FONT_NARROW = 11;
var PLAN_LABEL_FONT_WIDE = 13;
function createLabelRegistry() {
  return { boxes: [] };
}
function planRoomLabelFont(width) {
  return width < 700 ? PLAN_LABEL_FONT_NARROW : PLAN_LABEL_FONT_WIDE;
}
function labelRectsOverlap(a, b, pad = 0) {
  return a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;
}
function labelBoxOverlap(a, b) {
  const w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return w * h;
}
function labelBoxArea(box) {
  return Math.max(1, (box.right - box.left) * (box.bottom - box.top));
}
function planLabelFree(registry, box, pad = 3) {
  if (!registry)
    return true;
  return !registry.boxes.some((entry) => labelRectsOverlap(entry.box, box, pad));
}
function planLabelReserve(registry, box, kind) {
  if (!registry)
    return true;
  if (!planLabelFree(registry, box, 2))
    return false;
  registry.boxes.push({ box, kind });
  return true;
}
var ROOM_WORD_ABBREVIATIONS = {
  BEDROOM: "BR",
  BEDCHAMBER: "BEDCH",
  BATHROOM: "BATH",
  RESTROOM: "WC",
  TOILET: "WC",
  KITCHEN: "KITCH",
  KITCHENETTE: "KITCH",
  CORRIDOR: "CORR",
  ENTRANCE: "ENTR",
  RECEPTION: "RECEP",
  VESTIBULE: "VEST",
  CONFERENCE: "CONF",
  MEETING: "MEET",
  CONSULTATION: "CONSULT",
  EXAMINATION: "EXAM",
  TREATMENT: "TREAT",
  PREPARATION: "PREP",
  LABORATORY: "LAB",
  PHARMACY: "PHARM",
  STORAGE: "STOR",
  LAUNDRY: "LAUN",
  APARTMENT: "APT",
  COTTAGE: "COTT",
  WORKSHOP: "SHOP",
  WORKGROUP: "WORKGRP",
  BREAKFAST: "BRKFST",
  DEPARTMENT: "DEPT",
  MANAGEMENT: "MGMT",
  ADMINISTRATION: "ADMIN",
  MAINTENANCE: "MAINT",
  CIRCULATION: "CIRC",
  WASHROOM: "WASH",
  SHOWER: "SHR",
  DRESSING: "DRESS",
  WAITING: "WAIT",
  SEATING: "SEAT",
  SERVICE: "SERV",
  COUNTER: "CNTR",
  PARKING: "PARK",
  OUTDOOR: "OUT",
  COVERED: "COV",
  BALCONY: "BALC",
  TERRACE: "TERR",
  EMPLOYEE: "STAFF",
  UTILITY: "UTIL",
  UTILITIES: "UTIL",
  GUEST: "GST",
  GUESTS: "GST",
  SECURE: "SEC",
  SECURITY: "SEC",
  PATIENT: "PAT",
  TRIAGE: "TRIAGE",
  DISPENSARY: "DISP",
  CLINICAL: "CLIN",
  MARBLE: "MARB",
  SUITE: "STE",
  LUGGAGE: "LUG",
  PANTRY: "PAN",
  BUTLER: "BTLR",
  BOOTH: "BTH",
  BOOTHS: "BTH",
  FOCUS: "FOC",
  PHONE: "PHONE",
  RECORDS: "REC",
  POWDER: "PDR",
  JANITOR: "JAN",
  PLANT: "PLANT",
  BEDROOMS: "BR",
  RESTROOMS: "WC",
  CORRIDORS: "CORR",
  KITCHENS: "KITCH",
  OFFICES: "OFF",
  OFFICE: "OFFICE",
  SERVER: "SRV",
  DINING: "DIN",
  GARDEN: "GDN",
  LIBRARY: "LIB",
  CLASSROOMS: "CLASS",
  CLASSROOM: "CLASS",
  HALLWAY: "HALL",
  LOUNGE: "LNGE"
};
var ROOM_STOP_WORDS = new Set([
  "THE",
  "OF",
  "AND",
  "A",
  "AN",
  "ROOM",
  "AREA",
  "SPACE",
  "FLOOR",
  "GROUND",
  "LEVEL",
  "ZONE",
  "SECTION"
]);
function abbreviateRoomWord(word) {
  const direct = ROOM_WORD_ABBREVIATIONS[word];
  if (direct)
    return direct;
  if (word.length > 2 && word.endsWith("S")) {
    const singular = ROOM_WORD_ABBREVIATIONS[word.slice(0, -1)];
    if (singular)
      return singular;
  }
  return word;
}
function roomLabelWordSets(name) {
  const words = name.toUpperCase().replace(/[’]/g, "'").replace(/[^A-Z0-9'&.\- ]+/g, " ").split(/\s+/).filter(Boolean);
  if (words.length === 0)
    return [["ROOM"]];
  const stages = [];
  const push = (list) => {
    if (list.length === 0)
      return;
    const key = list.join(" ");
    if (!stages.some((stage) => stage.join(" ") === key))
      stages.push(list);
  };
  push(words);
  const abbreviated = words.map((word) => abbreviateRoomWord(word));
  push(abbreviated);
  const dropped = abbreviated.filter((word) => !ROOM_STOP_WORDS.has(word));
  push(dropped);
  push([dropped[0] ?? words[0]]);
  return stages;
}
function wrapRoomWords(words, maxWidth, measure, maxLines) {
  const lines = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (measure(candidate) <= maxWidth) {
      current = candidate;
      continue;
    }
    if (!current || measure(word) > maxWidth)
      return null;
    lines.push(current);
    if (lines.length >= maxLines)
      return null;
    current = word;
  }
  if (current)
    lines.push(current);
  return lines.length > 0 && lines.length <= maxLines ? lines : null;
}
function fitRoomLabel(ctx, name, maxWidth, fontPx, maxLines = 2) {
  const font = labelFont(fontPx, 650);
  ctx.save();
  ctx.font = font;
  const measure = (text) => ctx.measureText(text).width;
  let lines = null;
  for (const words of roomLabelWordSets(name)) {
    lines = wrapRoomWords(words, maxWidth, measure, maxLines);
    if (lines)
      break;
  }
  if (!lines) {
    return { lines: [], lineWidths: [], fontPx, width: 0, height: 0 };
  }
  const lineWidths = lines.map((line) => measure(line));
  ctx.restore();
  const lineHeight = fontPx * 1.18;
  return {
    lines,
    lineWidths,
    fontPx,
    width: Math.max(...lineWidths),
    height: lines.length * lineHeight
  };
}
function drawPlanRoomLabels(ctx, labels, narrow = false) {
  for (const label of labels) {
    const boxW = label.box.right - label.box.left;
    const boxH = label.box.bottom - label.box.top;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(label.box.left, label.box.top, boxW, boxH, 5.5);
    ctx.fillStyle = narrow ? "rgba(17,15,13,0.72)" : "rgba(17,15,13,0.86)";
    ctx.fill();
    ctx.strokeStyle = narrow ? "rgba(200,167,106,0.32)" : "rgba(200,167,106,0.42)";
    ctx.lineWidth = 1;
    ctx.stroke();
    const lineHeight = label.fontPx * 1.18;
    let y = label.cy - lineHeight * label.lines.length / 2 + lineHeight / 2;
    for (const line of label.lines) {
      drawText(ctx, line, label.cx, y, "#f5ecda", labelFont(label.fontPx, 650));
      y += lineHeight;
    }
    ctx.restore();
  }
}
function buildPlanRoomLabels(ctx, rooms, floorZ, map, width, height, fontPx, registry, blocked, compact = true) {
  const labels = [];
  const sorted = [...rooms].sort((a, b) => b.w * b.h - a.w * a.h || a.room.id.localeCompare(b.room.id));
  const narrow = width < 700;
  const minTextBudget = narrow ? 34 : 48;
  const padX = narrow ? 4 : PLAN_LABEL_PAD_X;
  const padY = narrow ? 2 : PLAN_LABEL_PAD_Y;
  for (const room of sorted) {
    const p0 = map(room.x, room.y, floorZ, 0);
    const p1 = map(room.x + room.w, room.y + room.h, floorZ, 0);
    const left = Math.min(p0.x, p1.x);
    const right = Math.max(p0.x, p1.x);
    const top = Math.min(p0.y, p1.y);
    const bottom = Math.max(p0.y, p1.y);
    const roomW = right - left;
    const roomH = bottom - top;
    if (roomW < 10 || roomH < 9)
      continue;
    const textBudget = clamp4(roomW - 10, minTextBudget, 230);
    let fitted = fitRoomLabel(ctx, room.room.name, textBudget, fontPx, 2);
    if (fitted.lines.length < 2 && roomH >= fontPx * 1.18 * 3 + 14) {
      const taller = fitRoomLabel(ctx, room.room.name, textBudget, fontPx, 3);
      if (taller.lines.length > fitted.lines.length)
        fitted = taller;
    }
    if (fitted.lines.length === 0)
      continue;
    const boxW = Math.ceil(fitted.width) + padX * 2;
    const boxH = Math.ceil(fitted.height) + padY * 2;
    if (narrow && compact && roomW * roomH < 3600) {
      const roomBox = { left, top, right, bottom };
      let filledArea = 0;
      for (const rect of blocked)
        filledArea += labelBoxOverlap(roomBox, rect);
      if (filledArea / Math.max(1, roomW * roomH) > 0.5)
        continue;
    }
    const xMin = left + 2;
    const xMax = right - 2;
    const yMin = top + 2;
    const yMax = bottom - 2;
    const candidates = [];
    if (xMax > xMin && yMax > yMin) {
      const fracs = [0.5, 0.25, 0.75, 0.1, 0.9];
      for (const fy of fracs) {
        for (const fx of fracs) {
          candidates.push({ x: xMin + (xMax - xMin) * fx, y: yMin + (yMax - yMin) * fy });
        }
      }
      candidates.push({ x: (left + right) / 2, y: top - boxH / 2 - 4 });
      candidates.push({ x: (left + right) / 2, y: bottom + boxH / 2 + 4 });
    } else {
      candidates.push({ x: (left + right) / 2, y: (top + bottom) / 2 });
    }
    let best = null;
    for (const candidate of candidates) {
      const cx = clamp4(candidate.x, boxW / 2 + 4, Math.max(boxW / 2 + 4, width - boxW / 2 - 4));
      const cy = clamp4(candidate.y, boxH / 2 + 4, Math.max(boxH / 2 + 4, height - boxH / 2 - 4));
      const box = {
        left: cx - boxW / 2,
        top: cy - boxH / 2,
        right: cx + boxW / 2,
        bottom: cy + boxH / 2
      };
      if (!planLabelFree(registry, box, 2))
        continue;
      let furnitureOverlap = 0;
      for (const rect of blocked)
        furnitureOverlap += labelBoxOverlap(box, rect);
      const freeRatio = 1 - Math.min(1, furnitureOverlap / labelBoxArea(box));
      const insideRatio = labelBoxOverlap(box, { left, top, right, bottom }) / labelBoxArea(box);
      const roomCx = (left + right) / 2;
      const roomCy = (top + bottom) / 2;
      const centreOffset = Math.hypot(cx - roomCx, cy - roomCy) / Math.max(1, Math.hypot(roomW, roomH));
      const score = freeRatio * 120 + insideRatio * 90 - centreOffset * 18;
      if (!best || score > best.score)
        best = { score, cx, cy, box };
    }
    if (!best)
      continue;
    registry.boxes.push({ box: best.box, kind: "room" });
    labels.push({
      roomId: room.room.id,
      lines: fitted.lines,
      lineWidths: fitted.lineWidths,
      fontPx: fitted.fontPx,
      cx: best.cx,
      cy: best.cy,
      box: best.box
    });
  }
  return labels;
}
function hash01(key, salt) {
  return hashString(`${key}:${salt}`) % 10007 / 10007;
}
function drawFloorMaterial(ctx, map, room, kind, scale) {
  if (kind === "void")
    return;
  const corners = [
    map(room.x, room.y, room.floor, 0),
    map(room.x + room.w, room.y, room.floor, 0),
    map(room.x + room.w, room.y + room.h, room.floor, 0),
    map(room.x, room.y + room.h, room.floor, 0)
  ];
  ctx.save();
  ctx.beginPath();
  corners.forEach((point, index) => {
    if (index === 0)
      ctx.moveTo(point.x, point.y);
    else
      ctx.lineTo(point.x, point.y);
  });
  ctx.closePath();
  ctx.clip();
  const line = (x0, y0, x1, y1) => {
    const a = map(x0, y0, room.floor, 0);
    const b = map(x1, y1, room.floor, 0);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  const key = room.room.id;
  if (kind === "timber" || kind === "timberAlt") {
    ctx.lineWidth = 1;
    ctx.strokeStyle = kind === "timber" ? "rgba(238,210,170,0.11)" : "rgba(245,222,184,0.10)";
    const step = 0.32;
    const alongX = room.w >= room.h;
    if (alongX) {
      for (let y = room.y + step * 0.5;y < room.y + room.h - 0.02; y += step) {
        line(room.x, y, room.x + room.w, y);
      }
    } else {
      for (let x = room.x + step * 0.5;x < room.x + room.w - 0.02; x += step) {
        line(x, room.y, x, room.y + room.h);
      }
    }
    ctx.strokeStyle = "rgba(24,16,10,0.22)";
    for (let i = 0;i < 3; i += 1) {
      const frac = 0.2 + 0.28 * i + hash01(key, 10 + i) * 0.12;
      if (alongX)
        line(room.x + room.w * frac, room.y, room.x + room.w * frac, room.y + room.h);
      else
        line(room.x, room.y + room.h * frac, room.x + room.w, room.y + room.h * frac);
    }
  } else if (kind === "tile") {
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(198,228,228,0.18)";
    const step = Math.max(0.42, 6 / Math.max(1, scale));
    for (let x = room.x + step;x < room.x + room.w - 0.02; x += step) {
      line(x, room.y, x, room.y + room.h);
    }
    for (let y = room.y + step;y < room.y + room.h - 0.02; y += step) {
      line(room.x, y, room.x + room.w, y);
    }
  } else if (kind === "slate") {
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(196,212,230,0.10)";
    const step = 0.34;
    const alongX = room.w >= room.h;
    if (alongX) {
      for (let y = room.y + step * 0.6;y < room.y + room.h - 0.02; y += step) {
        line(room.x, y, room.x + room.w, y);
      }
    } else {
      for (let x = room.x + step * 0.6;x < room.x + room.w - 0.02; x += step) {
        line(x, room.y, x, room.y + room.h);
      }
    }
    ctx.fillStyle = "rgba(210,224,240,0.14)";
    const count = clamp4(Math.round(room.w * room.h * 3), 4, 24);
    for (let i = 0;i < count; i += 1) {
      const x = room.x + 0.05 + hash01(key, 40 + i * 3) * Math.max(0.01, room.w - 0.1);
      const y = room.y + 0.05 + hash01(key, 41 + i * 3) * Math.max(0.01, room.h - 0.1);
      const point = map(x, y, room.floor, 0);
      ctx.beginPath();
      ctx.arc(point.x, point.y, 0.9 + hash01(key, 42 + i * 3) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    if (inferRoomZone(room.room) === "transit" && TRANSIT_PLATFORM_PATTERN.test(room.room.name.toLowerCase())) {
      ctx.strokeStyle = "rgba(200,167,106,0.26)";
      ctx.lineWidth = 1;
      const offset = 0.26;
      if (room.w >= room.h) {
        line(room.x, room.y + room.h * offset, room.x + room.w, room.y + room.h * offset);
      } else {
        line(room.x + room.w * offset, room.y, room.x + room.w * offset, room.y + room.h);
      }
    }
  } else if (kind === "stone") {
    ctx.fillStyle = "rgba(218,224,230,0.15)";
    const count = clamp4(Math.round(room.w * room.h * 5), 8, 64);
    for (let i = 0;i < count; i += 1) {
      const x = room.x + 0.04 + hash01(key, 70 + i * 3) * Math.max(0.01, room.w - 0.08);
      const y = room.y + 0.04 + hash01(key, 71 + i * 3) * Math.max(0.01, room.h - 0.08);
      const point = map(x, y, room.floor, 0);
      ctx.beginPath();
      ctx.arc(point.x, point.y, 0.8 + hash01(key, 72 + i * 3) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(18,18,18,0.22)";
    ctx.lineWidth = 1;
    for (let i = 0;i < 2; i += 1) {
      const frac = 0.3 + 0.35 * i + hash01(key, 90 + i) * 0.1;
      if (room.w >= room.h)
        line(room.x + room.w * frac, room.y, room.x + room.w * frac, room.y + room.h);
      else
        line(room.x, room.y + room.h * frac, room.x + room.w, room.y + room.h * frac);
    }
  } else if (kind === "garden") {
    ctx.strokeStyle = "rgba(178,206,140,0.22)";
    ctx.lineWidth = 1;
    const count = clamp4(Math.round(room.w * room.h * 4), 6, 48);
    for (let i = 0;i < count; i += 1) {
      const x = room.x + 0.1 + hash01(key, 110 + i * 3) * Math.max(0.01, room.w - 0.2);
      const y = room.y + 0.1 + hash01(key, 111 + i * 3) * Math.max(0.01, room.h - 0.2);
      const base = map(x, y, room.floor, 0);
      const left = map(x - 0.06, y - 0.05, room.floor, 0);
      const right = map(x + 0.06, y - 0.05, room.floor, 0);
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(left.x, left.y);
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(right.x, right.y);
      ctx.stroke();
    }
  } else if (kind === "water") {
    ctx.strokeStyle = "rgba(156,198,202,0.16)";
    ctx.lineWidth = 1;
    const rows = clamp4(Math.round(Math.min(room.w, room.h) * 3), 2, 8);
    const alongX = room.w >= room.h;
    for (let i = 0;i < rows; i += 1) {
      const frac = (i + 0.5) / rows + (hash01(key, 120 + i) - 0.5) * 0.06;
      for (let j = 0;j < 2; j += 1) {
        const startFrac = 0.12 + j * 0.4 + hash01(key, 130 + i * 3 + j) * 0.12;
        const span = 0.22 + hash01(key, 131 + i * 3 + j) * 0.14;
        const endFrac = Math.min(0.9, startFrac + span);
        if (alongX) {
          const y = room.y + room.h * clamp4(frac, 0.08, 0.92);
          const a = map(room.x + room.w * startFrac, y, room.floor, 0);
          const mid = map(room.x + room.w * ((startFrac + endFrac) / 2), y + 0.035, room.floor, 0);
          const b = map(room.x + room.w * endFrac, y, room.floor, 0);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.quadraticCurveTo(mid.x, mid.y, b.x, b.y);
          ctx.stroke();
        } else {
          const x = room.x + room.w * clamp4(frac, 0.08, 0.92);
          const a = map(x, room.y + room.h * startFrac, room.floor, 0);
          const mid = map(x + 0.035, room.y + room.h * ((startFrac + endFrac) / 2), room.floor, 0);
          const b = map(x, room.y + room.h * endFrac, room.floor, 0);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.quadraticCurveTo(mid.x, mid.y, b.x, b.y);
          ctx.stroke();
        }
      }
    }
  } else if (kind === "paver") {
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(224,216,196,0.12)";
    const step = 0.55;
    for (let y = room.y + step * 0.5;y < room.y + room.h - 0.02; y += step) {
      line(room.x, y, room.x + room.w, y);
    }
    for (let x = room.x + step * 0.5;x < room.x + room.w - 0.02; x += step) {
      line(x, room.y, x, room.y + room.h);
    }
    ctx.strokeStyle = "rgba(26,22,18,0.20)";
    for (let i = 0;i < 3; i += 1) {
      const y = room.y + room.h * (0.2 + i * 0.3 + hash01(key, 150 + i) * 0.08);
      const x = room.x + room.w * (0.25 + i * 0.22 + hash01(key, 160 + i) * 0.1);
      line(room.x + room.w * 0.1, y, Math.min(room.x + room.w * 0.9, x), y);
      line(x, room.y + room.h * 0.1, x, Math.min(room.y + room.h * 0.9, y));
    }
  }
  ctx.restore();
}
function findAnchorAncestor(entity, state, variant) {
  let current = entity;
  const seen = new Set;
  while (current?.parentId && !seen.has(current.id)) {
    seen.add(current.id);
    const anchor = variant.anchors.find((candidate) => candidate.id === current.parentId);
    if (anchor)
      return anchor.id;
    const parent = state.entities[current.parentId];
    if (!parent)
      return null;
    current = parent;
  }
  return null;
}
function buildGroups(variant, layout, state) {
  const anchorPlacements = new Map(layout.anchors.map((anchor) => [anchor.anchor.id, anchor]));
  const roomPlacements = new Map(layout.rooms.map((room) => [room.room.id, room]));
  const groups = new Map;
  const mainEntities = Object.values(state.entities).filter((entity) => entity.tier === "main_ensemble" && !entity.archived && entity.slotId === variant.slotId && Boolean(entity.roomId));
  for (const entity of mainEntities) {
    const anchorId = findAnchorAncestor(entity, state, variant);
    const roomId = entity.roomId;
    const key = anchorId ? `anchor:${anchorId}` : `room:${roomId}`;
    let group = groups.get(key);
    if (!group) {
      let wx = 0;
      let wy = 0;
      let floor = 0;
      if (anchorId) {
        const anchor = anchorPlacements.get(anchorId);
        if (!anchor)
          continue;
        wx = anchor.x;
        wy = anchor.y;
        floor = anchor.floor;
      } else {
        const room = roomPlacements.get(roomId);
        if (!room)
          continue;
        wx = room.x + room.w / 2;
        wy = room.y + room.h / 2;
        floor = room.floor;
      }
      group = { key, anchorId, roomId, floor, wx, wy, entities: [] };
      groups.set(key, group);
    }
    group.entities.push(entity);
  }
  for (const group of groups.values()) {
    const depths = new Map;
    for (const entity of group.entities) {
      depths.set(entity.id, entityDepth(state, { [variant.slotId]: variant }, entity.id));
    }
    group.entities.sort((a, b) => {
      const depthDifference = (depths.get(a.id) ?? 1) - (depths.get(b.id) ?? 1);
      if (depthDifference)
        return depthDifference;
      const orderDifference = (a.elevationOrder ?? 0) - (b.elevationOrder ?? 0);
      if (orderDifference)
        return orderDifference;
      return a.id.localeCompare(b.id);
    });
  }
  return [...groups.values()].sort((a, b) => a.key.localeCompare(b.key));
}
function hitAtPoint(hits, point, slack = 0) {
  const order = {
    entity: 0,
    stackChip: 1,
    supportChip: 1,
    anchor: 2,
    door: 3,
    stair: 3,
    room: 4
  };
  const sorted = [...hits].sort((a, b) => order[a.kind] - order[b.kind]);
  for (const hit of sorted) {
    if (hit.kind === "room") {
      if (pointInPolygon(point, hit.polygon))
        return hit;
      continue;
    }
    if (Math.hypot(point.x - hit.x, point.y - hit.y) <= hit.radius + slack)
      return hit;
  }
  return null;
}
function makeMapper(options, fit, stacked) {
  const angle = options.angle ?? "se";
  return (x, y, floor, height) => screenPoint(projectPoint(x, y, floor, height, angle, stacked), options, fit);
}
function depthOf(x, y, angle) {
  const r = rotated(x, y, angle);
  return r.x + r.y;
}
function compareIsoPainterOrder(a, b) {
  return a.layer - b.layer || a.groupDepth - b.groupDepth || a.z - b.z || a.depth - b.depth || a.order - b.order;
}
function fillPolygon2(ctx, points, fill, stroke, lineWidth = 1) {
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0)
      ctx.moveTo(point.x, point.y);
    else
      ctx.lineTo(point.x, point.y);
  });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}
function shadeColor(color, factor) {
  const match = /^#([0-9a-f]{6})$/i.exec(color);
  if (!match)
    return color;
  const value = parseInt(match[1], 16);
  const r = Math.round((value >> 16 & 255) * factor);
  const g = Math.round((value >> 8 & 255) * factor);
  const b = Math.round((value & 255) * factor);
  return `rgb(${r},${g},${b})`;
}
function drawIsoBox(ctx, map, angle, x0, y0, x1, y1, floor, z0, z1, color, rim = false, facesEnabled = {}) {
  const top = [
    map(x0, y0, floor, z1),
    map(x1, y0, floor, z1),
    map(x1, y1, floor, z1),
    map(x0, y1, floor, z1)
  ];
  const bottom = [
    map(x0, y0, floor, z0),
    map(x1, y0, floor, z0),
    map(x1, y1, floor, z0),
    map(x0, y1, floor, z0)
  ];
  const camera = viewCameraSigns(angle);
  const nearEast = camera.x > 0;
  const nearSouth = camera.y > 0;
  const side = shadeColor(color, 0.76);
  const faces = [];
  const drawXFace = facesEnabled.x !== false;
  const drawYFace = facesEnabled.y !== false;
  if (drawXFace) {
    if (nearEast)
      faces.push([top[1], bottom[1], bottom[2], top[2]]);
    else
      faces.push([top[0], bottom[0], bottom[3], top[3]]);
  }
  if (drawYFace) {
    if (nearSouth)
      faces.push([top[3], bottom[3], bottom[2], top[2]]);
    else
      faces.push([top[0], bottom[0], bottom[1], top[1]]);
  }
  for (const face of faces)
    fillPolygon2(ctx, face, side);
  fillPolygon2(ctx, top, color, rim ? "rgba(236,220,190,0.5)" : undefined, 0.8);
}
function drawCylinder(ctx, map, x, y, rx, ry, floor, z0, z1, color, rim = false) {
  const top = [];
  const bottom = [];
  const sides = 10;
  for (let i = 0;i < sides; i += 1) {
    const a = Math.PI * 2 * i / sides;
    const px = x + Math.cos(a) * rx;
    const py = y + Math.sin(a) * ry;
    top.push(map(px, py, floor, z1));
    bottom.push(map(px, py, floor, z0));
  }
  for (let i = 0;i < sides; i += 1) {
    const j = (i + 1) % sides;
    fillPolygon2(ctx, [top[i], bottom[i], bottom[j], top[j]], color);
  }
  fillPolygon2(ctx, top, color, rim ? "rgba(236,220,190,0.55)" : undefined, 0.8);
}
function drawRoomFloorIso(ctx, map, angle, room, dimmed, lit, hovered, stacked, scale) {
  const corners = [
    map(room.x, room.y, room.floor, 0),
    map(room.x + room.w, room.y, room.floor, 0),
    map(room.x + room.w, room.y + room.h, room.floor, 0),
    map(room.x, room.y + room.h, room.floor, 0)
  ];
  const kind = roomFloorKind(room.room);
  const base = FLOOR_COLORS[kind];
  ctx.save();
  if (dimmed)
    ctx.globalAlpha *= 0.34;
  if (stacked) {
    drawIsoBox(ctx, map, angle, room.x, room.y, room.x + room.w, room.y + room.h, room.floor, -0.16, 0, "rgba(26,22,19,0.88)", true);
  }
  const zone = inferRoomZone(room.room);
  if (zone === "void") {
    fillPolygon2(ctx, corners, VOID_FILL, hovered ? "rgba(218,190,136,0.85)" : "rgba(184,145,79,0.35)", hovered ? 1.6 : 1);
    const inset = 0.2;
    const inner = [
      map(room.x + inset, room.y + inset, room.floor, 0),
      map(room.x + room.w - inset, room.y + inset, room.floor, 0),
      map(room.x + room.w - inset, room.y + room.h - inset, room.floor, 0),
      map(room.x + inset, room.y + room.h - inset, room.floor, 0)
    ];
    fillPolygon2(ctx, inner, VOID_DEEP);
    ctx.save();
    ctx.strokeStyle = VOID_RIM;
    ctx.lineWidth = 1;
    ctx.setLineDash(VOID_DASH);
    ctx.beginPath();
    corners.forEach((point, index) => {
      if (index === 0)
        ctx.moveTo(point.x, point.y);
      else
        ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    return;
  }
  fillPolygon2(ctx, corners, base, hovered ? "rgba(218,190,136,0.85)" : "rgba(90,76,60,0.65)", hovered ? 1.6 : 1);
  ctx.restore();
  drawFloorMaterial(ctx, map, room, kind, scale);
  ctx.save();
  if (dimmed)
    ctx.globalAlpha *= 0.34;
  const inset = 0.28;
  const shade = [
    map(room.x + inset, room.y + inset, room.floor, 0),
    map(room.x + room.w - inset, room.y + inset, room.floor, 0),
    map(room.x + room.w - inset, room.y + room.h - inset, room.floor, 0),
    map(room.x + inset, room.y + room.h - inset, room.floor, 0)
  ];
  ctx.globalAlpha *= 0.22;
  fillPolygon2(ctx, shade, "rgba(0,0,0,0.6)");
  ctx.restore();
  if (lit) {
    ctx.save();
    ctx.globalAlpha *= 0.12;
    fillPolygon2(ctx, corners, "#e0a35e");
    ctx.restore();
  }
}
function wallHeightFor(outward, axis, angle) {
  const camera = viewCameraSigns(angle);
  const near = axis === "x" ? outward * camera.x > 0 : outward * camera.y > 0;
  return near ? LOW_CURB_HEIGHT : FULL_WALL_HEIGHT;
}
function splitSpanByOpenings(start, end, openings) {
  let spans = [[start, end]];
  for (const opening of openings) {
    const oStart = opening.center - opening.width / 2;
    const oEnd = opening.center + opening.width / 2;
    const next = [];
    for (const [a, b] of spans) {
      if (oEnd <= a || oStart >= b) {
        next.push([a, b]);
        continue;
      }
      if (oStart > a)
        next.push([a, oStart]);
      if (oEnd < b)
        next.push([oEnd, b]);
    }
    spans = next;
  }
  return spans.filter(([a, b]) => b - a > 0.05);
}
function doorAppearance(door) {
  const state = door.locked ? "locked" : door.state ?? "open";
  return {
    color: state === "locked" ? DANGER : state === "archway" ? "rgba(0,0,0,0)" : state === "open" ? "#b08a55" : "#8b6f4e",
    locked: state === "locked",
    archway: state === "archway",
    open: state === "open"
  };
}
function drawWindowIso(ctx, map, angle, window2, segment, wallHeight, dark, push, alpha = 1) {
  const span = segment.end - segment.start;
  const width = Math.max(0.3, span * clamp4(window2.width ?? 0.5, 0.15, 0.9));
  const center = segment.start + span * clamp4(window2.offset ?? 0.5, 0.05, 0.95);
  const thickness = 0.06;
  const groupDepth = depthOf(segment.axis === "x" ? segment.at : center, segment.axis === "x" ? center : segment.at, angle) - width / 2 - thickness;
  const half = width / 2;
  const a = center - half;
  const b = center + half;
  const z0 = Math.min(wallHeight - 0.08, 0.26);
  const z1 = Math.min(wallHeight + 0.12, wallHeight + 0.1);
  const glass = dark ? "#3d4a52" : window2.frosted ? "#93a59f" : "#8fc0c2";
  const frame = "#8b7458";
  let x0;
  let y0;
  let x1;
  let y1;
  if (segment.axis === "x") {
    x0 = segment.at - thickness;
    x1 = segment.at + thickness;
    y0 = a;
    y1 = b;
  } else {
    x0 = a;
    x1 = b;
    y0 = segment.at - thickness;
    y1 = segment.at + thickness;
  }
  const box = (ax, ay, bx, by, bz0, bz1, color, rim = false, layer = 0) => {
    const drawBox = (sx0, sy0, sx1, sy1) => {
      const run = () => {
        ctx.save();
        ctx.globalAlpha *= alpha;
        drawIsoBox(ctx, map, angle, sx0, sy0, sx1, sy1, segment.floor, bz0, bz1, color, rim);
        ctx.restore();
      };
      const depth = depthOf((sx0 + sx1) / 2, (sy0 + sy1) / 2, angle);
      if (push)
        push(depth, bz1, run, layer, groupDepth);
      else
        run();
    };
    if (!push) {
      drawBox(ax, ay, bx, by);
      return;
    }
    const dx = bx - ax;
    const dy = by - ay;
    if (dx >= dy) {
      const chunks = Math.max(1, Math.ceil(dx / 0.7));
      for (let i = 0;i < chunks; i += 1) {
        drawBox(ax + dx * i / chunks, ay, ax + dx * (i + 1) / chunks, by);
      }
    } else {
      const chunks = Math.max(1, Math.ceil(dy / 0.7));
      for (let i = 0;i < chunks; i += 1) {
        drawBox(ax, ay + dy * i / chunks, bx, ay + dy * (i + 1) / chunks);
      }
    }
  };
  box(x0, y0, x1, y1, 0, z0, wallHeight > 0.3 ? "#7f6448" : "#4a3b2e");
  box(x0, y0, x1, y1, z0 - 0.05, z1 + 0.03, "rgba(0,0,0,0.45)", false, -0.5);
  box(x0, y0, x1, y1, z0, z1, glass, true);
  if (segment.axis === "x") {
    box(x0, center - 0.03, x1, center + 0.03, z0, z1, frame);
    box(x0, a, x1, a + 0.05, z0, z1, frame);
    box(x0, b - 0.05, x1, b, z0, z1, frame);
  } else {
    box(center - 0.03, y0, center + 0.03, y1, z0, z1, frame);
    box(a, y0, a + 0.05, y1, z0, z1, frame);
    box(b - 0.05, y0, b, y1, z0, z1, frame);
  }
  if (window2.curtain && !dark) {
    box(x0 - 0.01, y0, x0 + 0.02, y0 + width * 0.18, z0, z1 + 0.05, "#8d6247");
    box(x0 - 0.01, y1 - width * 0.18, x0 + 0.02, y1, z0, z1 + 0.05, "#8d6247");
  }
}
function drawFurniturePartIso(ctx, map, instance, part, angle, alpha) {
  const heightCap = instance.underStair ? 0.62 : 1;
  const { spec, x, y, w, d, floor } = instance;
  const px = x - w / 2 + part.x * w;
  const py = y - d / 2 + part.y * d;
  const pw = Math.max(0.02, part.w * w);
  const pd = Math.max(0.02, part.d * d);
  const z0 = Math.min(part.z * FURNITURE_HEIGHT_SCALE, heightCap);
  const z1 = Math.min((part.z + part.h) * FURNITURE_HEIGHT_SCALE, heightCap);
  if (z1 <= z0)
    return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const color = COLOR_MAP[part.color] ?? "#777";
  if (part.shape === "cylinder" || part.shape === "ellipse") {
    drawCylinder(ctx, map, px + pw / 2, py + pd / 2, pw / 2, pd / 2, floor, z0, z1, color, part.rim);
  } else {
    drawIsoBox(ctx, map, angle, px, py, px + pw, py + pd, floor, z0, z1, color, part.rim);
  }
  ctx.restore();
}
function drawFurniturePlan(ctx, map, instance, alpha, hovered, selected) {
  const { spec, x, y, w, d } = instance;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const ordered = [...spec.parts].sort((a, b) => a.z - b.z);
  for (const part of ordered) {
    const px = map(x - w / 2 + part.x * w, y - d / 2 + part.y * d, instance.floor, 0);
    const qx = map(x - w / 2 + (part.x + part.w) * w, y - d / 2 + (part.y + part.d) * d, instance.floor, 0);
    const rx = qx.x - px.x;
    const ry = qx.y - px.y;
    const color = COLOR_MAP[part.color] ?? "#777";
    ctx.fillStyle = color;
    ctx.strokeStyle = part.rim ? "rgba(236,220,190,0.5)" : "rgba(15,13,11,0.4)";
    ctx.lineWidth = part.rim ? 0.8 : 0.6;
    if (part.shape === "cylinder" || part.shape === "ellipse") {
      ctx.beginPath();
      ctx.ellipse(px.x + rx / 2, px.y + ry / 2, Math.abs(rx) / 2, Math.abs(ry) / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(Math.min(px.x, qx.x), Math.min(px.y, qx.y), Math.abs(rx), Math.abs(ry));
      ctx.strokeRect(Math.min(px.x, qx.x), Math.min(px.y, qx.y), Math.abs(rx), Math.abs(ry));
    }
  }
  if (hovered || selected) {
    const c = map(x - w / 2, y - d / 2, instance.floor, 0);
    const e = map(x + w / 2, y + d / 2, instance.floor, 0);
    ctx.strokeStyle = selected ? SAND2 : "rgba(218,190,136,0.75)";
    ctx.lineWidth = selected ? 1.8 : 1.2;
    ctx.strokeRect(Math.min(c.x, e.x), Math.min(c.y, e.y), Math.abs(e.x - c.x), Math.abs(e.y - c.y));
  }
  ctx.restore();
}
function projectedBounds(map, x, y, w, d, floor) {
  const points = [
    map(x, y, floor, 0),
    map(x + w, y, floor, 0),
    map(x + w, y + d, floor, 0),
    map(x, y + d, floor, 0)
  ];
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return {
    x: minX,
    y: minY,
    w: Math.max(1, Math.max(...xs) - minX),
    h: Math.max(1, Math.max(...ys) - minY)
  };
}
function projectedUnit(map, x, y, floor) {
  const p = map(x, y, floor, 0);
  const px = map(x + 1, y, floor, 0);
  const py = map(x, y + 1, floor, 0);
  return Math.max(4, (Math.hypot(px.x - p.x, px.y - p.y) + Math.hypot(py.x - p.x, py.y - p.y)) / 2);
}
function stairSpriteFrame(stair, floor, from, to, wedge, map) {
  const arriving = floor !== from.floor;
  const goingUp = to.floor > from.floor;
  const up = arriving ? !goingUp : goingUp;
  const spriteId = spriteIdForStair(stair.kind, "iso", up);
  const definition = getSpriteDefinition(spriteId);
  const aspect = definition ? definition.height / definition.width : 1;
  const usesWedge = (stair.kind === "stairs" || stair.kind === "ladder") && wedge;
  let ax;
  let ay;
  let width;
  if (usesWedge && wedge) {
    ax = wedge.x + wedge.w / 2;
    ay = wedge.y + wedge.d / 2;
    const bounds = projectedBounds(map, wedge.x, wedge.y, wedge.w, wedge.d, floor);
    width = stair.kind === "ladder" ? Math.min(bounds.w * 0.9, bounds.h * 1) : Math.max(bounds.w * 1.25, bounds.h * 1.35);
  } else {
    ax = from.x + from.w / 2;
    ay = from.y + from.h / 2;
    const unit = projectedUnit(map, ax, ay, floor);
    width = unit * 1.55;
  }
  const height = width * aspect;
  const point = map(ax, ay, floor, 0);
  return { x: point.x, y: point.y, width, height, up, spriteId };
}
function drawStairsIso(ctx, map, angle, variant, layout, floor, alpha, selected, push) {
  const hits = [];
  const rooms = new Map(layout.rooms.map((room) => [room.room.id, room]));
  ctx.save();
  ctx.globalAlpha *= alpha;
  for (const stair of variant.stairs) {
    const from = rooms.get(stair.fromRoomId);
    const to = rooms.get(stair.toRoomId);
    if (!from || !to)
      continue;
    if (from.floor !== floor && to.floor !== floor)
      continue;
    const wedge = layout.wedges.find((candidate) => candidate.stairId === stair.id);
    const frame = stairSpriteFrame(stair, floor, from, to, wedge, map);
    const flipX = viewCameraSigns(angle).x < 0;
    const paint = () => {
      drawSprite(ctx, frame.spriteId, frame.x, frame.y, {
        width: frame.width,
        height: frame.height,
        flipX
      });
    };
    const anchorX = (stair.kind === "stairs" || stair.kind === "ladder") && wedge ? wedge.x + wedge.w / 2 : from.x + from.w / 2;
    const anchorY = (stair.kind === "stairs" || stair.kind === "ladder") && wedge ? wedge.y + wedge.d / 2 : from.y + from.h / 2;
    if (push) {
      push(depthOf(anchorX, anchorY, angle), 0.85, () => {
        ctx.save();
        ctx.globalAlpha *= alpha;
        paint();
        ctx.restore();
      });
    } else {
      paint();
    }
    hits.push({ x: frame.x, y: frame.y });
    if (selected) {
      const drawRing = () => {
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(frame.x, frame.y - frame.height * 0.35, Math.max(frame.width, frame.height) * 0.42, 0, Math.PI * 2);
        ctx.strokeStyle = SAND2;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      };
      if (push) {
        push(depthOf(anchorX, anchorY, angle) + 2, 9, drawRing);
      } else {
        drawRing();
      }
    }
  }
  ctx.restore();
  return hits;
}
function drawStairsPlan(ctx, map, variant, layout, floor, alpha, selected, labels = "auto", registry) {
  const hits = [];
  const rooms = new Map(layout.rooms.map((room) => [room.room.id, room]));
  const mapper = map;
  ctx.save();
  ctx.globalAlpha *= alpha;
  for (const stair of variant.stairs) {
    const from = rooms.get(stair.fromRoomId);
    const to = rooms.get(stair.toRoomId);
    if (!from || !to)
      continue;
    if (from.floor !== floor && to.floor !== floor)
      continue;
    const wedge = layout.wedges.find((candidate) => candidate.stairId === stair.id);
    const arriving = floor !== from.floor;
    const goingUp = to.floor > from.floor;
    const up = arriving ? !goingUp : goingUp;
    const spriteId = spriteIdForStair(stair.kind, "plan", up);
    const definition = getSpriteDefinition(spriteId);
    const aspect = definition ? definition.height / definition.width : 1;
    const usesWedge = (stair.kind === "stairs" || stair.kind === "ladder") && wedge;
    let ax = from.x + from.w / 2;
    let ay = from.y + from.h / 2;
    let width;
    let height;
    let rotation = 0;
    if (usesWedge && wedge) {
      ax = wedge.x + wedge.w / 2;
      ay = wedge.y + wedge.d / 2;
      const bounds = projectedBounds(mapper, wedge.x, wedge.y, wedge.w, wedge.d, floor);
      if (bounds.w > bounds.h * 1.25) {
        width = bounds.h * 0.94;
        height = bounds.w * 0.94;
        rotation = -Math.PI / 2;
      } else {
        width = bounds.w * 0.94;
        height = bounds.h * 0.94;
      }
    } else {
      const unit = projectedUnit(mapper, ax, ay, floor);
      width = unit * 1.25;
      height = width * aspect;
    }
    if (!definition)
      continue;
    const point = map(ax, ay, floor, 0);
    const paint = () => {
      drawSprite(ctx, spriteId, point.x, point.y, {
        width,
        height,
        rotation
      });
    };
    paint();
    hits.push({ x: point.x, y: point.y, up });
    if (selected) {
      ctx.save();
      ctx.strokeStyle = SAND2;
      ctx.lineWidth = 1.6;
      const halfW = Math.max(width, height) / 2 + 4;
      ctx.strokeRect(point.x - halfW, point.y - halfW, halfW * 2, halfW * 2);
      ctx.restore();
    }
    if (labels !== "off" && usesWedge && wedge) {
      const labelsUnder = variant.anchors.filter((anchor) => anchor.roomId === from.room.id && (anchor.placement === "under_stair" || /under.?stair/i.test(anchor.label))).map((anchor) => anchor.label.trim()).filter(Boolean).slice(0, 3);
      if (labelsUnder.length > 0) {
        const lx = point.x + width * 0.3;
        labelsUnder.forEach((text, index) => {
          const ly = point.y + height * 0.2 + index * 12;
          ctx.save();
          ctx.font = labelFont(9, 600);
          const tw = ctx.measureText(text).width;
          ctx.restore();
          const box = { left: lx - tw / 2 - 2, top: ly - 7, right: lx + tw / 2 + 2, bottom: ly + 7 };
          if (!planLabelReserve(registry, box, "stair"))
            return;
          drawText(ctx, text.slice(0, 18), lx, ly, "#eadfcc", labelFont(9, 600), "center", "rgba(13,11,9,0.9)");
        });
      }
    }
  }
  ctx.restore();
  return hits;
}
function doorOpeningFor(layout, door) {
  const found = layout.doors.find((candidate) => candidate.door.id === door.id);
  if (!found)
    return null;
  return { wall: found.wall, center: found.center, width: found.width };
}
function drawDoorIso(ctx, map, angle, door, opening, floor, selected, hovered, dimmed, push) {
  const appearance = doorAppearance(door);
  const { wall, center, width } = opening;
  const half = width / 2;
  const thickness = 0.09;
  const doorGroupDepth = depthOf(center.x, center.y, angle) - width / 2 - thickness;
  const wallH = appearance.locked ? 0.5 : 0.44;
  const alpha = dimmed ? 0.34 : 1;
  let x0;
  let x1;
  let y0;
  let y1;
  if (wall.axis === "x") {
    x0 = wall.at - thickness;
    x1 = wall.at + thickness;
    y0 = center.y - half;
    y1 = center.y + half;
  } else {
    x0 = center.x - half;
    x1 = center.x + half;
    y0 = wall.at - thickness;
    y1 = wall.at + thickness;
  }
  const box = (ax, ay, bx, by, z0, z1, color, rim = false) => {
    const run = () => {
      ctx.save();
      ctx.globalAlpha *= alpha;
      drawIsoBox(ctx, map, angle, ax, ay, bx, by, floor, z0, z1, color, rim);
      ctx.restore();
    };
    const depth = depthOf((ax + bx) / 2, (ay + by) / 2, angle);
    if (push)
      push(depth, z1, run, 0, doorGroupDepth);
    else
      run();
  };
  box(x0, y0, x1, y1, 0, 0.06, "rgba(15,13,11,0.85)");
  const jambColor = "#8b6a46";
  if (wall.axis === "x") {
    box(x0 - 0.02, y0 - 0.07, x1 + 0.02, y0, 0, wallH, jambColor, true);
    box(x0 - 0.02, y1, x1 + 0.02, y1 + 0.07, 0, wallH, jambColor, true);
  } else {
    box(x0 - 0.07, y0 - 0.02, x0, y1 + 0.02, 0, wallH, jambColor, true);
    box(x1, y0 - 0.02, x1 + 0.07, y1 + 0.02, 0, wallH, jambColor, true);
  }
  box(x0 - 0.02, y0 - 0.02, x1 + 0.02, y1 + 0.02, wallH, wallH + 0.08, "#6f563a", true);
  const hingeSign = door.hinge === "b" ? -1 : 1;
  if (!appearance.archway) {
    if (appearance.locked) {
      if (wall.axis === "x") {
        box(x0, y0 + half * 0.25, x1, y1 - half * 0.25, 0.04, wallH, "#b0564a", true);
        box(x0 - 0.03, center.y - 0.025, x1 + 0.03, center.y + 0.025, 0.04, wallH, "#d9b072");
      } else {
        box(x0 + half * 0.25, y0, x1 - half * 0.25, y1, 0.04, wallH, "#b0564a", true);
        box(center.x - 0.025, y0 - 0.03, center.x + 0.025, y1 + 0.03, 0.04, wallH, "#d9b072");
      }
    } else if (appearance.open) {
      const leafDepth = width;
      if (wall.axis === "x") {
        const hx = x0;
        const hy = center.y + hingeSign * half;
        box(Math.min(hx, hx + wall.into * leafDepth), hy - 0.03, Math.max(hx, hx + wall.into * leafDepth), hy + 0.03, 0.04, wallH, "#a98452", true);
      } else {
        const hx = center.x + hingeSign * half;
        const hy = y0;
        box(hx - 0.03, Math.min(hy, hy + wall.into * leafDepth), hx + 0.03, Math.max(hy, hy + wall.into * leafDepth), 0.04, wallH, "#a98452", true);
      }
    } else {
      if (wall.axis === "x") {
        box(x0, y0 + 0.03, x1, y1 - 0.03, 0.04, wallH, "#8b6f4e", true);
      } else {
        box(x0 + 0.03, y0, x1 - 0.03, y1, 0.04, wallH, "#8b6f4e", true);
      }
    }
  } else {
    box(x0, y0, x1, y1, wallH, wallH + 0.05, "#8b6a46", true);
  }
  if (!appearance.archway && !appearance.locked) {
    const hinge = wall.axis === "x" ? { x: wall.at, y: center.y + hingeSign * half } : { x: center.x + hingeSign * half, y: wall.at };
    const closedDir = wall.axis === "x" ? { x: 0, y: -hingeSign } : { x: -hingeSign, y: 0 };
    const openDir = wall.axis === "x" ? { x: wall.into, y: 0 } : { x: 0, y: wall.into };
    const a0 = Math.atan2(closedDir.y, closedDir.x);
    const a1 = Math.atan2(openDir.y, openDir.x);
    let delta = a1 - a0;
    while (delta > Math.PI)
      delta -= Math.PI * 2;
    while (delta < -Math.PI)
      delta += Math.PI * 2;
    const run = () => {
      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.strokeStyle = "rgba(226,196,140,0.5)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      const steps = 12;
      for (let i = 0;i <= steps; i += 1) {
        const a = a0 + delta * i / steps;
        const p = map(hinge.x + Math.cos(a) * width, hinge.y + Math.sin(a) * width, floor, 0.02);
        if (i === 0)
          ctx.moveTo(p.x, p.y);
        else
          ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      const hp = map(hinge.x, hinge.y, floor, 0.03);
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, 2.4, 0, Math.PI * 2);
      ctx.fillStyle = "#e6c48d";
      ctx.fill();
      ctx.restore();
    };
    if (push)
      push(doorGroupDepth, 0.03, run, -1, doorGroupDepth);
    else
      run();
  }
  const anchorPoint = map(center.x, center.y, floor, wallH * 0.5);
  const ui = () => {
    ctx.save();
    if (appearance.locked) {
      drawFlagGlyph(ctx, anchorPoint.x, anchorPoint.y - 10, "locked", 8);
    }
    if (selected || hovered) {
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(anchorPoint.x, anchorPoint.y, selected ? 8 : 6, 0, Math.PI * 2);
      ctx.strokeStyle = selected ? SAND2 : "rgba(218,190,136,0.7)";
      ctx.lineWidth = selected ? 1.5 : 1;
      ctx.stroke();
    }
    ctx.restore();
  };
  if (push)
    push(depthOf(center.x, center.y, angle) + width, 9, ui);
  else
    ui();
  return anchorPoint;
}
function drawDoorPlan(ctx, options, map, door, opening, floor, selected, hovered, dimmed) {
  const appearance = doorAppearance(door);
  const { wall, center, width } = opening;
  const half = width / 2;
  const scale = planFitScale(options.layout, options.width, options.height) * options.camera.zoom;
  ctx.save();
  if (dimmed)
    ctx.globalAlpha *= 0.34;
  if (wall.axis === "x") {
    const a = map(wall.at - 0.06, center.y - half, floor, 0);
    const b = map(wall.at + 0.06, center.y + half, floor, 0);
    ctx.fillStyle = "rgba(90,70,50,0.6)";
    ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  } else {
    const a = map(center.x - half, wall.at - 0.06, floor, 0);
    const b = map(center.x + half, wall.at + 0.06, floor, 0);
    ctx.fillStyle = "rgba(90,70,50,0.6)";
    ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  }
  const c = map(center.x, center.y, floor, 0);
  const leafLen = width * scale;
  const hingeSign = door.hinge === "b" ? -1 : 1;
  ctx.lineCap = "butt";
  if (appearance.archway) {
    ctx.strokeStyle = "#9a7b55";
    ctx.lineWidth = 2.4;
    if (wall.axis === "x") {
      ctx.beginPath();
      ctx.moveTo(c.x, c.y - half * scale);
      ctx.lineTo(c.x, c.y + half * scale);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(c.x - half * scale, c.y);
      ctx.lineTo(c.x + half * scale, c.y);
      ctx.stroke();
    }
  } else if (appearance.locked) {
    ctx.fillStyle = "#a34e44";
    ctx.strokeStyle = "#d9b072";
    ctx.lineWidth = 1.4;
    const barW = wall.axis === "x" ? 3 : half * 2 * scale;
    const barH = wall.axis === "x" ? half * 2 * scale : 3;
    ctx.fillRect(c.x - barW / 2, c.y - barH / 2, barW, barH);
    ctx.strokeRect(c.x - barW / 2, c.y - barH / 2, barW, barH);
  } else if (appearance.open) {
    const dir = wall.axis === "x" ? { x: wall.into, y: 0 } : { x: 0, y: wall.into };
    const hingeX = wall.axis === "x" ? c.x : c.x + hingeSign * half * scale;
    const hingeY = wall.axis === "x" ? c.y + hingeSign * half * scale : c.y;
    ctx.strokeStyle = "#b08a55";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(hingeX, hingeY);
    ctx.lineTo(hingeX + dir.x * leafLen, hingeY + dir.y * leafLen);
    ctx.stroke();
  } else {
    ctx.strokeStyle = "#8b6f4e";
    ctx.lineWidth = 2.6;
    if (wall.axis === "x") {
      ctx.beginPath();
      ctx.moveTo(c.x, c.y - half * scale);
      ctx.lineTo(c.x, c.y + half * scale);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(c.x - half * scale, c.y);
      ctx.lineTo(c.x + half * scale, c.y);
      ctx.stroke();
    }
  }
  if (!appearance.archway && !appearance.locked) {
    const dir = wall.axis === "x" ? { x: wall.into, y: 0 } : { x: 0, y: wall.into };
    const hingeX = wall.axis === "x" ? c.x : c.x + hingeSign * half * scale;
    const hingeY = wall.axis === "x" ? c.y + hingeSign * half * scale : c.y;
    const closedAngle = wall.axis === "x" ? hingeSign > 0 ? -Math.PI / 2 : Math.PI / 2 : hingeSign > 0 ? Math.PI : 0;
    const openAngle = wall.axis === "x" ? dir.x > 0 ? 0 : Math.PI : dir.y > 0 ? Math.PI / 2 : -Math.PI / 2;
    let delta = openAngle - closedAngle;
    while (delta > Math.PI)
      delta -= Math.PI * 2;
    while (delta < -Math.PI)
      delta += Math.PI * 2;
    ctx.save();
    ctx.strokeStyle = "rgba(226,196,140,0.5)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.arc(hingeX, hingeY, leafLen, closedAngle, closedAngle + delta, delta < 0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(hingeX, hingeY, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = "#e6c48d";
    ctx.fill();
    ctx.restore();
  }
  if (appearance.locked) {
    drawFlagGlyph(ctx, c.x, c.y - 8, "locked", 7);
  }
  if (selected || hovered) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, selected ? 8 : 6, 0, Math.PI * 2);
    ctx.strokeStyle = selected ? SAND2 : "rgba(218,190,136,0.7)";
    ctx.lineWidth = selected ? 1.5 : 1;
    ctx.stroke();
  }
  ctx.restore();
  return c;
}
function drawTokensIso(ctx, map, options, groups, floor, isActive, hits, dimmed, groupFilter) {
  const { variant, state } = options;
  for (const group of groups) {
    if (group.floor !== floor)
      continue;
    if (groupFilter && group !== groupFilter)
      continue;
    const base = map(group.wx, group.wy, group.floor, TOKEN_LIFT);
    const cast = group.entities.filter((entity) => entity.kind === "character" || entity.kind === "persona");
    if (options.showClusters && cast.length >= 2) {
      ctx.save();
      ctx.globalAlpha *= dimmed;
      ctx.beginPath();
      ctx.ellipse(base.x, base.y - 6, 20 + (cast.length - 2) * 8, 19, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(200,167,106,0.44)";
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    const visibleEntities = group.entities.slice(0, 3);
    const parentDepth = new Map;
    for (const entity of group.entities) {
      parentDepth.set(entity.id, entityDepth(state, { [variant.slotId]: variant }, entity.id));
    }
    const siblingMap = new Map;
    for (const entity of group.entities) {
      const siblingKey = `${entity.parentId ?? "none"}:${parentDepth.get(entity.id) ?? 1}`;
      const list = siblingMap.get(siblingKey) ?? [];
      list.push(entity);
      siblingMap.set(siblingKey, list);
    }
    const laneByEntity = new Map;
    for (const siblings of siblingMap.values()) {
      const sorted = [...siblings].sort((a, b) => {
        const orderDifference = (a.elevationOrder ?? 0) - (b.elevationOrder ?? 0);
        return orderDifference || a.id.localeCompare(b.id);
      });
      sorted.forEach((entity, index) => {
        laneByEntity.set(entity.id, index - (sorted.length - 1) / 2);
      });
    }
    for (const entity of visibleEntities) {
      const depth = parentDepth.get(entity.id) ?? 1;
      const level = Math.max(0, depth - 1);
      const relation = entity.relation;
      const lane = laneByEntity.get(entity.id) ?? 0;
      let x = base.x + lane * 22;
      let y = base.y - 8;
      if (relation === "on" || relation === "held_by" || relation === "attached_to") {
        y -= 12 * level;
      } else if (relation === "beside") {
        x += 8 * level;
        y -= 3 * level;
      } else if (relation === "behind") {
        x -= 8 * level;
        y += 3 * level;
      } else if (relation === "leaning_on") {
        x += 6 * level;
        y -= 9 * level;
      } else if (relation === "seated_at") {
        x += 8 * level;
        y += 4 * level;
      } else if (relation === "under") {
        y += 7 * level;
        x += 3 * level;
      } else if (relation === "in") {
        y += 5 * level;
        x += 2 * level;
      } else {
        y -= 10 * level;
      }
      ctx.save();
      ctx.globalAlpha *= dimmed;
      ctx.beginPath();
      ctx.ellipse(x, y + 12, 8, 4, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fill();
      ctx.restore();
      if (entity.parentId) {
        ctx.save();
        ctx.globalAlpha *= dimmed;
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = "rgba(150,139,125,0.28)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(base.x, base.y + 10);
        ctx.lineTo(x, y + 10);
        ctx.stroke();
        ctx.restore();
      }
      const color = paletteColor(entity.id);
      const isItem = entity.kind === "item";
      const hover = isActive && options.hover?.kind === "entity" && options.hover.id === entity.id;
      const selected = isActive && options.selection?.kind === "entity" && options.selection.id === entity.id;
      const radius = isItem ? 8 : 10;
      ctx.save();
      ctx.globalAlpha *= dimmed;
      ctx.beginPath();
      if (isItem) {
        ctx.moveTo(x, y - radius);
        ctx.lineTo(x + radius, y);
        ctx.lineTo(x, y + radius);
        ctx.lineTo(x - radius, y);
        ctx.closePath();
      } else {
        ctx.arc(x, y, radius, 0, Math.PI * 2);
      }
      ctx.fillStyle = "#211d19";
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = selected || hover ? 1.9 : 1.2;
      ctx.stroke();
      if (selected || hover) {
        ctx.beginPath();
        ctx.arc(x, y, radius + 4, 0, Math.PI * 2);
        ctx.strokeStyle = selected ? SAND2 : "rgba(218,190,136,0.6)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      drawText(ctx, initials(entity.name), x, y + 0.5, entity.muted ? "#7d8791" : "#f1e8d7", labelFont(8, 700));
      if (isActive || options.labels === "all") {
        if (lane < -0.01) {
          drawText(ctx, entity.name, x - radius - 6, y + 1, "#e2d8c6", labelFont(9, 500), "right", "rgba(20,19,17,0.85)");
        } else if (lane > 0.01) {
          drawText(ctx, entity.name, x + radius + 6, y + 1, "#e2d8c6", labelFont(9, 500), "left", "rgba(20,19,17,0.85)");
        } else {
          drawText(ctx, entity.name, x, y + radius + 11, "#e2d8c6", labelFont(9, 500), "center", "rgba(20,19,17,0.85)");
        }
        if (entity.relation) {
          const badge = relationBadge(entity.relation);
          ctx.font = labelFont(7, 600);
          const width = ctx.measureText(badge).width + 6;
          const badgeX = lane < -0.01 ? x - radius - width - 4 : x + radius + 4;
          const badgeY = y - radius - 10;
          ctx.fillStyle = "rgba(28,25,22,0.92)";
          ctx.fillRect(badgeX, badgeY, width, 10);
          ctx.strokeStyle = relationColor(entity.relation);
          ctx.lineWidth = 0.8;
          ctx.strokeRect(badgeX, badgeY, width, 10);
          ctx.fillStyle = relationColor(entity.relation);
          ctx.textBaseline = "middle";
          ctx.textAlign = "left";
          ctx.fillText(badge, badgeX + 3, badgeY + 5);
        }
      }
      ctx.restore();
      if (isActive)
        hits.push({ kind: "entity", id: entity.id, x, y, radius: 12 });
    }
    if (group.entities.length > 3) {
      const chip = { x: base.x + 30, y: base.y + 4 };
      ctx.save();
      ctx.globalAlpha *= dimmed;
      ctx.beginPath();
      ctx.rect(chip.x - 11, chip.y - 7, 22, 14);
      ctx.fillStyle = "rgba(28,25,22,0.96)";
      ctx.fill();
      ctx.strokeStyle = "rgba(150,139,125,0.66)";
      ctx.lineWidth = 1;
      ctx.stroke();
      drawText(ctx, `+${group.entities.length - 3}`, chip.x, chip.y + 0.5, "#e5dccb", labelFont(9, 600));
      ctx.restore();
      if (isActive) {
        hits.push({
          kind: "stackChip",
          id: group.key,
          x: chip.x,
          y: chip.y,
          radius: 14,
          entityIds: group.entities.map((entity) => entity.id)
        });
      }
    }
  }
}
function drawTokensPlan(ctx, map, options, groups, floor, isActive, hits, dimmed, registry) {
  const { state, variant } = options;
  for (const group of groups) {
    if (group.floor !== floor)
      continue;
    const center = map(group.wx, group.wy, group.floor, 0);
    const cast = group.entities.filter((entity) => entity.kind === "character" || entity.kind === "persona");
    if (options.showClusters && cast.length >= 2) {
      ctx.save();
      ctx.globalAlpha *= dimmed;
      ctx.beginPath();
      ctx.ellipse(center.x, center.y - 6, 20 + (cast.length - 2) * 8, 18, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(200,167,106,0.44)";
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    const visibleEntities = group.entities.slice(0, 3);
    const parentDepth = new Map;
    for (const entity of group.entities) {
      parentDepth.set(entity.id, entityDepth(state, { [variant.slotId]: variant }, entity.id));
    }
    const laneByEntity = new Map;
    const siblingMap = new Map;
    for (const entity of group.entities) {
      const siblingKey = `${entity.parentId ?? "none"}:${parentDepth.get(entity.id) ?? 1}`;
      const list = siblingMap.get(siblingKey) ?? [];
      list.push(entity);
      siblingMap.set(siblingKey, list);
    }
    for (const siblings of siblingMap.values()) {
      [...siblings].sort((a, b) => (a.elevationOrder ?? 0) - (b.elevationOrder ?? 0) || a.id.localeCompare(b.id)).forEach((entity, index) => laneByEntity.set(entity.id, index - (siblings.length - 1) / 2));
    }
    for (const entity of visibleEntities) {
      const depth = parentDepth.get(entity.id) ?? 1;
      const level = Math.max(0, depth - 1);
      const lane = laneByEntity.get(entity.id) ?? 0;
      const x = center.x + lane * 22;
      const y = center.y - 6 - level * 4;
      ctx.save();
      ctx.globalAlpha *= dimmed;
      ctx.beginPath();
      ctx.ellipse(x, y + 9, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fill();
      ctx.restore();
      const color = paletteColor(entity.id);
      const isItem = entity.kind === "item";
      const hover = isActive && options.hover?.kind === "entity" && options.hover.id === entity.id;
      const selected = isActive && options.selection?.kind === "entity" && options.selection.id === entity.id;
      const radius = isItem ? 8 : 10;
      ctx.save();
      ctx.globalAlpha *= dimmed;
      ctx.beginPath();
      if (isItem) {
        ctx.moveTo(x, y - radius);
        ctx.lineTo(x + radius, y);
        ctx.lineTo(x, y + radius);
        ctx.lineTo(x - radius, y);
        ctx.closePath();
      } else {
        ctx.arc(x, y, radius, 0, Math.PI * 2);
      }
      ctx.fillStyle = "#211d19";
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = selected || hover ? 1.9 : 1.2;
      ctx.stroke();
      if (selected || hover) {
        ctx.beginPath();
        ctx.arc(x, y, radius + 4, 0, Math.PI * 2);
        ctx.strokeStyle = selected ? SAND2 : "rgba(218,190,136,0.6)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      drawText(ctx, initials(entity.name), x, y + 0.5, entity.muted ? "#8a94a0" : "#f1e8d7", labelFont(8, 700));
      if (options.labels !== "off" && (entity.parentId || isActive)) {
        ctx.save();
        ctx.font = labelFont(9, 600);
        const nameWidth = ctx.measureText(entity.name).width;
        ctx.restore();
        const nameBox = {
          left: x - nameWidth / 2 - 2,
          top: y + radius + 10 - 7,
          right: x + nameWidth / 2 + 2,
          bottom: y + radius + 10 + 7
        };
        if (planLabelReserve(registry, nameBox, "token")) {
          drawText(ctx, entity.name, x, y + radius + 10, "#f2e9d8", labelFont(9, 600), "center", "rgba(13,11,9,0.92)");
        }
      }
      ctx.restore();
      if (isActive)
        hits.push({ kind: "entity", id: entity.id, x, y, radius: 12 });
    }
    if (group.entities.length > 3) {
      const chip = { x: center.x + 28, y: center.y + 4 };
      ctx.fillStyle = "rgba(28,25,22,0.96)";
      ctx.strokeStyle = "rgba(150,139,125,0.66)";
      ctx.fillRect(chip.x - 11, chip.y - 7, 22, 14);
      ctx.strokeRect(chip.x - 11, chip.y - 7, 22, 14);
      drawText(ctx, `+${group.entities.length - 3}`, chip.x, chip.y + 0.5, "#e5dccb", labelFont(9, 600));
      if (isActive) {
        hits.push({
          kind: "stackChip",
          id: group.key,
          x: chip.x,
          y: chip.y,
          radius: 14,
          entityIds: group.entities.map((entity) => entity.id)
        });
      }
    }
  }
}
function convexHull(points) {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length <= 2)
    return pts;
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower = [];
  for (const point of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) {
      lower.pop();
    }
    lower.push(point);
  }
  const upper = [];
  for (let i = pts.length - 1;i >= 0; i -= 1) {
    const point = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) {
      upper.pop();
    }
    upper.push(point);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}
function buildStreetCueLabels(ctx, cues, map, width, height, labels, registry) {
  const seenFloors = new Set;
  for (const cue of cues) {
    if (seenFloors.has(cue.floor))
      continue;
    seenFloors.add(cue.floor);
    if (labels === "off")
      continue;
    const fontPx = width < 700 ? 10 : 11;
    ctx.save();
    ctx.font = labelFont(fontPx, 650);
    const tw = ctx.measureText("STREET").width;
    ctx.restore();
    const halfW = tw / 2 + 5;
    const halfH = fontPx * 0.62 + 2;
    let placed = null;
    for (const distance of [0.12, -0.55]) {
      const raw = map(cue.center.x + cue.dir.x * distance, cue.center.y + cue.dir.y * distance, cue.floor, 0);
      const cx = clamp4(raw.x, halfW + 4, Math.max(halfW + 4, width - halfW - 4));
      const cy = clamp4(raw.y, halfH + 4, Math.max(halfH + 4, height - halfH - 4));
      if (distance > 0 && Math.hypot(cx - raw.x, cy - raw.y) > 36)
        continue;
      const box = {
        left: cx - halfW,
        top: cy - halfH,
        right: cx + halfW,
        bottom: cy + halfH
      };
      if (registry && !planLabelFree(registry, box, 2))
        continue;
      placed = { point: { x: cx, y: cy }, box };
      break;
    }
    if (!placed)
      continue;
    if (registry)
      registry.boxes.push({ box: placed.box, kind: "street" });
    cue.label = {
      text: "STREET",
      cx: placed.point.x,
      cy: placed.point.y,
      fontPx,
      box: placed.box
    };
  }
}
function drawStreetCue(ctx, map, cue) {
  const { center, dir, tangent } = cue;
  const world = (t, d) => ({
    x: center.x + tangent.x * t + dir.x * d,
    y: center.y + tangent.y * t + dir.y * d
  });
  const screen = (t, d) => map(world(t, d).x, world(t, d).y, cue.floor, 0);
  ctx.save();
  fillPolygon2(ctx, [screen(-0.56, -0.03), screen(0.56, -0.03), screen(0.56, 0.15), screen(-0.56, 0.15)], "rgba(228,194,134,0.82)", "rgba(20,17,14,0.55)", 1);
  ctx.strokeStyle = "rgba(228,194,134,0.34)";
  ctx.lineWidth = 1;
  for (const d of [0.24, 0.36, 0.48]) {
    const a = screen(-0.58, d);
    const b = screen(0.58, d);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  const tail = screen(0, 0.5);
  const tip = screen(0, 0.88);
  ctx.strokeStyle = "#e8c68f";
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(tail.x, tail.y);
  ctx.lineTo(tip.x, tip.y);
  const headA = screen(-0.09, 0.76);
  const headB = screen(0.09, 0.76);
  ctx.moveTo(headA.x, headA.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.lineTo(headB.x, headB.y);
  ctx.stroke();
  if (cue.label) {
    const { cx, cy, fontPx, box } = cue.label;
    ctx.beginPath();
    ctx.roundRect(box.left, box.top, box.right - box.left, box.bottom - box.top, 5);
    ctx.fillStyle = "rgba(17,15,13,0.88)";
    ctx.fill();
    ctx.strokeStyle = "rgba(228,194,134,0.5)";
    ctx.lineWidth = 1;
    ctx.stroke();
    drawText(ctx, cue.label.text, cx, cy, "#f5ecda", labelFont(fontPx, 650));
  }
  ctx.restore();
}
function drawIso(canvas, options) {
  const ctx = canvas.getContext("2d");
  if (!ctx)
    return [];
  const mode = options.mode ?? "iso";
  const angle = options.angle ?? "se";
  const labels = options.labels ?? "auto";
  const stacked = options.floorMode === "stacked";
  const { width, height, dpr, layout, variant, state, activeZ } = options;
  const fit = mode === "plan" ? planFitScale(layout, width, height) : isoFitScale(layout, width, height, options.floorMode, angle);
  const floors = mode === "plan" ? [activeZ] : activeFloors(layout, activeZ, options.floorMode);
  const visible = new Set(floors);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.strokeStyle = "rgba(200,167,106,0.035)";
  ctx.lineWidth = 1;
  for (let x = 0.5;x < width; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0.5;y < height; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();
  const hits = [];
  const roomPlacements = new Map(layout.rooms.map((room) => [room.room.id, room]));
  const roomZone = new Map(layout.rooms.map((room) => [room.room.id, inferRoomZone(room.room)]));
  const roomFlags = new Map(layout.rooms.map((room) => [room.room.id, flagsFor(state, variant, room.room.id)]));
  const occupiedRooms = new Set(Object.values(state.entities).filter((entity) => entity.slotId === variant.slotId && !entity.archived && entity.roomId).map((entity) => entity.roomId));
  const activeRoomIds = new Set(Object.values(state.entities).filter((entity) => entity.slotId === variant.slotId && !entity.archived && entity.roomId && entity.tier === "main_ensemble").map((entity) => entity.roomId));
  const hoverRoomId = options.hover?.kind === "room" ? options.hover.id : null;
  const inferredVariant = connectKitchenToDining(repairCirculation(variant));
  const inferredDoorIds = new Set(inferredVariant.doors.filter((door) => !variant.doors.some((original) => original.id === door.id)).map((door) => door.id));
  const inferredOpenings = doorOpenings(inferredVariant, layout.rooms);
  const hoverDoor = options.hover?.kind === "door" ? variant.doors.find((door) => door.id === options.hover?.id) ?? inferredVariant.doors.find((door) => door.id === options.hover?.id) : undefined;
  const hoverDoorRooms = hoverDoor ? new Set([hoverDoor.aRoomId, hoverDoor.bRoomId]) : null;
  const groups = buildGroups(variant, layout, state);
  const furniture = resolveFurnitureInstances(layout);
  const windows = layout.windows;
  const exterior = exteriorSegments(layout.rooms);
  const map = mode === "plan" ? (x, y, _floor, _height) => planScreen(x, y, options, fit) : makeMapper(options, fit, stacked);
  const windowByRoomWall = new Map;
  for (const window2 of windows) {
    const key = `${window2.roomId}:${window2.wall}`;
    const list = windowByRoomWall.get(key) ?? [];
    list.push(window2);
    windowByRoomWall.set(key, list);
  }
  const resolvedDoors = [];
  const allDoors = [
    ...variant.doors,
    ...inferredVariant.doors.filter((door) => inferredDoorIds.has(door.id))
  ];
  for (const door of allDoors) {
    if (door.bRoomId === "__exterior__") {
      const room = roomPlacements.get(door.aRoomId);
      const candidates = exterior.filter((candidate) => candidate.roomId === door.aRoomId);
      const southFacing = candidates.filter((candidate) => candidate.axis === "y" && candidate.outward > 0);
      const seg = [...southFacing.length > 0 ? southFacing : candidates].sort((a, b) => b.end - b.start - (a.end - a.start) || a.axis.localeCompare(b.axis) || a.at - b.at)[0];
      if (room && seg)
        resolvedDoors.push({ door, opening: null, floor: room.floor, exteriorRoomId: room.room.id, exteriorSegment: seg });
      continue;
    }
    const a = roomPlacements.get(door.aRoomId);
    const b = roomPlacements.get(door.bRoomId);
    if (!a || !b)
      continue;
    let opening = doorOpeningFor(layout, door);
    if (!opening && inferredDoorIds.has(door.id)) {
      const inferred = inferredOpenings.find((candidate) => candidate.door.id === door.id);
      if (inferred)
        opening = { wall: inferred.wall, center: inferred.center, width: inferred.width };
    }
    if (!opening)
      continue;
    resolvedDoors.push({ door, opening, floor: a.floor });
  }
  const entryRoom = layout.rooms.find((room) => room.room.role === "entry") ?? layout.rooms.find((room) => /entrance|entry/i.test(room.room.name));
  if (entryRoom && !resolvedDoors.some((candidate) => candidate.exteriorRoomId === entryRoom.room.id)) {
    const entryExterior = exterior.filter((candidate) => candidate.roomId === entryRoom.room.id);
    const southFacing = entryExterior.filter((candidate) => candidate.axis === "y" && candidate.outward > 0);
    const seg = [...southFacing.length > 0 ? southFacing : entryExterior].sort((a, b) => b.end - b.start - (a.end - a.start) || a.axis.localeCompare(b.axis) || a.at - b.at)[0];
    if (seg) {
      resolvedDoors.push({
        door: { id: `__front__${entryRoom.room.id}`, aRoomId: entryRoom.room.id, bRoomId: "__exterior__", state: "closed", exterior: true },
        opening: null,
        floor: entryRoom.floor,
        exteriorRoomId: entryRoom.room.id,
        exteriorSegment: seg
      });
    }
  }
  const planLabelRegistry = mode === "plan" && labels !== "off" ? createLabelRegistry() : undefined;
  if (planLabelRegistry) {
    planLabelRegistry.boxes.push({
      box: { left: 0, top: height - 66, right: 74, bottom: height },
      kind: "compass"
    });
  }
  const streetCues = [];
  for (const resolved of resolvedDoors) {
    const seg = resolved.exteriorSegment;
    if (!seg)
      continue;
    const mid = seg.start + (seg.end - seg.start) / 2;
    const center = seg.axis === "x" ? { x: seg.at, y: mid } : { x: mid, y: seg.at };
    const dir = seg.axis === "x" ? { x: seg.outward, y: 0 } : { x: 0, y: seg.outward };
    const tangent = seg.axis === "x" ? { x: 0, y: 1 } : { x: 1, y: 0 };
    streetCues.push({
      floor: resolved.floor,
      axis: seg.axis,
      at: seg.at,
      start: seg.start,
      end: seg.end,
      outward: seg.outward,
      center,
      dir,
      tangent
    });
  }
  buildStreetCueLabels(ctx, streetCues, map, width, height, labels, planLabelRegistry);
  for (const floorZ of floors) {
    const isActive = floorZ === activeZ;
    const dim = stacked && floors.length > 1 && !isActive;
    ctx.save();
    const floorRooms = layout.rooms.filter((room) => room.floor === floorZ);
    let planRoomLabels = [];
    if (mode === "plan" && labels !== "off" && planLabelRegistry) {
      const blocked = [];
      for (const instance of furniture) {
        if (instance.floor !== floorZ)
          continue;
        const a = map(instance.x - instance.w / 2, instance.y - instance.d / 2, instance.floor, 0);
        const b = map(instance.x + instance.w / 2, instance.y + instance.d / 2, instance.floor, 0);
        blocked.push({
          left: Math.min(a.x, b.x) - 2,
          top: Math.min(a.y, b.y) - 2,
          right: Math.max(a.x, b.x) + 2,
          bottom: Math.max(a.y, b.y) + 2
        });
      }
      for (const wedge of layout.wedges) {
        if (wedge.floor !== floorZ)
          continue;
        const a = map(wedge.x, wedge.y, floorZ, 0);
        const b = map(wedge.x + wedge.w, wedge.y + wedge.d, floorZ, 0);
        blocked.push({
          left: Math.min(a.x, b.x) - 2,
          top: Math.min(a.y, b.y) - 2,
          right: Math.max(a.x, b.x) + 2,
          bottom: Math.max(a.y, b.y) + 2
        });
      }
      planRoomLabels = buildPlanRoomLabels(ctx, floorRooms, floorZ, map, width, height, planRoomLabelFont(width), planLabelRegistry, blocked, options.labels !== "all");
    }
    for (const room of floorRooms) {
      const hovered = hoverRoomId === room.room.id;
      const flags = roomFlags.get(room.room.id) ?? { locked: false, dark: false, broken: false };
      const lit = activeRoomIds.has(room.room.id) || options.selection?.kind === "room" && options.selection.id === room.room.id;
      const roomZoneKind = roomZone.get(room.room.id) ?? inferRoomZone(room.room);
      if (mode === "plan") {
        const a = map(room.x, room.y, floorZ, 0);
        const b = map(room.x + room.w, room.y + room.h, floorZ, 0);
        const x = Math.min(a.x, b.x);
        const y = Math.min(a.y, b.y);
        const w = Math.abs(b.x - a.x);
        const h = Math.abs(b.y - a.y);
        ctx.save();
        if (roomZoneKind === "void") {
          ctx.fillStyle = VOID_FILL;
          ctx.fillRect(x, y, w, h);
          const inset = Math.min(4, Math.min(w, h) * 0.08);
          ctx.fillStyle = VOID_DEEP;
          ctx.fillRect(x + inset, y + inset, Math.max(0, w - inset * 2), Math.max(0, h - inset * 2));
          ctx.strokeStyle = hovered ? "rgba(218,190,136,0.9)" : VOID_RIM;
          ctx.lineWidth = hovered ? 1.8 : 1;
          ctx.setLineDash(VOID_DASH);
          ctx.strokeRect(x + 0.5, y + 0.5, Math.max(0, w - 1), Math.max(0, h - 1));
          ctx.setLineDash([]);
        } else {
          const base = FLOOR_COLORS[roomFloorKind(room.room)];
          ctx.fillStyle = base;
          ctx.fillRect(x, y, w, h);
          drawFloorMaterial(ctx, map, room, roomFloorKind(room.room), fit * options.camera.zoom);
          ctx.fillStyle = "rgba(0,0,0,0.18)";
          ctx.fillRect(x, y, w, 6);
          ctx.fillRect(x, y, 6, h);
          if (lit) {
            ctx.fillStyle = "rgba(224,163,94,0.10)";
            ctx.fillRect(x, y, w, h);
          }
          if (flags.dark) {
            ctx.fillStyle = "rgba(40,54,66,0.38)";
            ctx.fillRect(x, y, w, h);
          }
          ctx.strokeStyle = hovered ? "rgba(218,190,136,0.9)" : "rgba(90,76,60,0.8)";
          ctx.lineWidth = hovered ? 1.8 : 1;
          ctx.strokeRect(x, y, w, h);
        }
        ctx.restore();
      } else {
        drawRoomFloorIso(ctx, map, angle, room, false, lit, hoverRoomId === room.room.id, stacked && floors.length > 1, fit * options.camera.zoom);
        const flags2 = flags;
        if (flags2.dark && roomZoneKind !== "void") {
          const corners = [
            map(room.x, room.y, floorZ, 0),
            map(room.x + room.w, room.y, floorZ, 0),
            map(room.x + room.w, room.y + room.h, floorZ, 0),
            map(room.x, room.y + room.h, floorZ, 0)
          ];
          ctx.save();
          ctx.globalAlpha *= 0.32;
          fillPolygon2(ctx, corners, "rgba(40,54,66,0.7)");
          ctx.restore();
        }
      }
      if (isActive) {
        const corners = [
          map(room.x, room.y, floorZ, 0),
          map(room.x + room.w, room.y, floorZ, 0),
          map(room.x + room.w, room.y + room.h, floorZ, 0),
          map(room.x, room.y + room.h, floorZ, 0)
        ];
        hits.push({ kind: "room", id: room.room.id, polygon: corners, floor: floorZ });
      }
    }
    const queue = [];
    let queueOrder = 0;
    const push = (depth, z, draw, layer = 0, groupDepth = depth) => {
      queue.push({ depth, z, layer, groupDepth, order: queueOrder, draw });
      queueOrder += 1;
    };
    const openingsByEdge = new Map;
    for (const resolved of resolvedDoors) {
      if (resolved.floor !== floorZ)
        continue;
      if (resolved.opening) {
        const key = [resolved.door.aRoomId, resolved.door.bRoomId].sort().join(":");
        const list = openingsByEdge.get(key) ?? [];
        list.push({ center: resolved.opening.wall.axis === "x" ? resolved.opening.center.y : resolved.opening.center.x, width: resolved.opening.width });
        openingsByEdge.set(key, list);
      }
    }
    for (const room of floorRooms) {
      const flags = roomFlags.get(room.room.id) ?? { locked: false, dark: false, broken: false };
      const roomAlpha = 1;
      const roomZoneKind = roomZone.get(room.room.id) ?? inferRoomZone(room.room);
      const roomIsOutdoor = roomZoneKind === "outdoor";
      for (const segment of exterior.filter((candidate) => candidate.roomId === room.room.id && candidate.floor === floorZ)) {
        if (roomZoneKind === "void")
          continue;
        const height = mode === "plan" ? FULL_WALL_HEIGHT : roomIsOutdoor ? LOW_CURB_HEIGHT : wallHeightFor(segment.outward, segment.axis, angle);
        const wall = segment.axis === "x" ? segment.outward > 0 ? "e" : "w" : segment.outward > 0 ? "s" : "n";
        const fullStart = segment.axis === "x" ? room.y : room.x;
        const fullLength = segment.axis === "x" ? room.h : room.w;
        const windowsHere = windowByRoomWall.get(`${room.room.id}:${wall}`) ?? [];
        const windowDefs = roomIsOutdoor ? [] : windowsHere.flatMap((window2) => {
          const center = fullStart + fullLength * clamp4(window2.offset ?? 0.5, 0.05, 0.95);
          if (center < segment.start - 0.05 || center > segment.end + 0.05)
            return [];
          const width = Math.min(Math.max(0.2, fullLength * clamp4(window2.width ?? 0.5, 0.15, 0.9)), segment.end - segment.start);
          return [{ window: window2, center, width }];
        });
        const doorOpeningsHere = [];
        for (const resolved of resolvedDoors) {
          if (resolved.floor !== floorZ)
            continue;
          if (resolved.exteriorRoomId === room.room.id && resolved.exteriorSegment && resolved.exteriorSegment.axis === segment.axis && Math.abs(resolved.exteriorSegment.at - segment.at) < 0.02 && Math.abs(resolved.exteriorSegment.start - segment.start) < 0.02) {
            doorOpeningsHere.push({
              center: segment.start + (segment.end - segment.start) / 2,
              width: 0.95
            });
          }
        }
        for (const resolved of resolvedDoors) {
          if (resolved.floor !== floorZ || !resolved.opening)
            continue;
          const opening = resolved.opening;
          if (opening.wall.axis !== segment.axis)
            continue;
          if (Math.abs(opening.wall.at - segment.at) > 0.02)
            continue;
          const centerAlong = segment.axis === "x" ? opening.center.y : opening.center.x;
          if (centerAlong < segment.start - 0.01 || centerAlong > segment.end + 0.01)
            continue;
          if (!(resolved.door.aRoomId === room.room.id || resolved.door.bRoomId === room.room.id))
            continue;
          doorOpeningsHere.push({ center: centerAlong, width: opening.width });
        }
        const spans = splitSpanByOpenings(segment.start, segment.end, [
          ...windowDefs.map((item) => ({ center: item.center, width: item.width })),
          ...doorOpeningsHere
        ]);
        for (const [start, end] of spans) {
          const chunks = mode === "plan" ? 1 : Math.max(1, Math.ceil((end - start) / 0.5));
          for (let ci = 0;ci < chunks; ci += 1) {
            const s0 = start + (end - start) * ci / chunks;
            const s1 = start + (end - start) * (ci + 1) / chunks + (ci < chunks - 1 ? 0.015 : 0);
            const wx0 = segment.axis === "x" ? segment.at - 0.07 : s0;
            const wy0 = segment.axis === "x" ? s0 : segment.at - 0.07;
            const wx1 = segment.axis === "x" ? segment.at + 0.07 : s1;
            const wy1 = segment.axis === "x" ? s1 : segment.at + 0.07;
            const wallCenterDepth = depthOf(wx0 + (wx1 - wx0) / 2, wy0 + (wy1 - wy0) / 2, angle);
            const wallGroupDepth = wallCenterDepth - (wx1 - wx0 + (wy1 - wy0)) / 2;
            push(wallCenterDepth, height, () => {
              ctx.save();
              ctx.globalAlpha *= roomAlpha;
              if (mode === "plan") {
                ctx.strokeStyle = roomIsOutdoor ? OUTDOOR_CURB_PLAN : "#dcc69f";
                ctx.lineWidth = roomIsOutdoor ? 1.4 : 3;
                ctx.beginPath();
                if (segment.axis === "x") {
                  const a = map(segment.at, s0, floorZ, 0);
                  const b = map(segment.at, s1, floorZ, 0);
                  ctx.moveTo(a.x, a.y);
                  ctx.lineTo(b.x, b.y);
                } else {
                  const a = map(s0, segment.at, floorZ, 0);
                  const b = map(s1, segment.at, floorZ, 0);
                  ctx.moveTo(a.x, a.y);
                  ctx.lineTo(b.x, b.y);
                }
                ctx.stroke();
              } else {
                drawIsoBox(ctx, map, angle, wx0, wy0, wx1, wy1, floorZ, 0, height, roomIsOutdoor ? OUTDOOR_CURB : height > 0.3 ? "#7f6448" : "#4a3b2e", false, segment.axis === "x" ? {
                  y: ci === (viewCameraSigns(angle).y > 0 ? chunks - 1 : 0)
                } : {
                  x: ci === (viewCameraSigns(angle).x > 0 ? chunks - 1 : 0)
                });
              }
              ctx.restore();
            }, 0, wallGroupDepth);
          }
        }
        for (const item of windowDefs) {
          if (mode === "plan") {
            push(depthOf(segment.axis === "x" ? segment.at : item.center, segment.axis === "x" ? item.center : segment.at, angle), 0.3, () => {
              ctx.save();
              ctx.globalAlpha *= roomAlpha;
              const a = map(segment.axis === "x" ? segment.at : item.center - item.width / 2, segment.axis === "x" ? item.center - item.width / 2 : segment.at, floorZ, 0);
              const b = map(segment.axis === "x" ? segment.at : item.center + item.width / 2, segment.axis === "x" ? item.center + item.width / 2 : segment.at, floorZ, 0);
              ctx.strokeStyle = flags.dark ? "#3d4a52" : item.window.frosted ? "#a9b9b2" : "#b9d9d8";
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
              ctx.strokeStyle = "#3a3530";
              ctx.lineWidth = 0.8;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
              ctx.restore();
            });
          } else {
            drawWindowIso(ctx, map, angle, item.window, segment, height, flags.dark, push, roomAlpha);
          }
        }
      }
      const neighbors = layout.rooms.filter((candidate) => {
        if (candidate.floor !== floorZ || candidate.room.id === room.room.id)
          return false;
        return Boolean(sharedWall(room, candidate));
      });
      for (const neighbor of neighbors) {
        if (room.room.id.localeCompare(neighbor.room.id) > 0)
          continue;
        const wall = sharedWall(room, neighbor);
        if (!wall)
          continue;
        const neighborZone = roomZone.get(neighbor.room.id) ?? inferRoomZone(neighbor.room);
        if (roomZoneKind === "void" || neighborZone === "void")
          continue;
        const bothOutdoor = roomIsOutdoor && neighborZone === "outdoor";
        const key = [room.room.id, neighbor.room.id].sort().join(":");
        const doorSpans = openingsByEdge.get(key) ?? [];
        const spans = splitSpanByOpenings(wall.start, wall.end, doorSpans);
        const height = mode === "plan" ? 0.12 : bothOutdoor ? LOW_CURB_HEIGHT : PARTITION_HEIGHT;
        for (const [start, end] of spans) {
          const chunks = mode === "plan" ? 1 : Math.max(1, Math.ceil((end - start) / 0.5));
          for (let ci = 0;ci < chunks; ci += 1) {
            const s0 = start + (end - start) * ci / chunks;
            const s1 = start + (end - start) * (ci + 1) / chunks + (ci < chunks - 1 ? 0.015 : 0);
            const wx0 = wall.axis === "x" ? wall.at - 0.05 : s0;
            const wy0 = wall.axis === "x" ? s0 : wall.at - 0.05;
            const wx1 = wall.axis === "x" ? wall.at + 0.05 : s1;
            const wy1 = wall.axis === "x" ? s1 : wall.at + 0.05;
            const wallCenterDepth = depthOf(wx0 + (wx1 - wx0) / 2, wy0 + (wy1 - wy0) / 2, angle);
            const wallGroupDepth = wallCenterDepth - (wx1 - wx0 + (wy1 - wy0)) / 2;
            push(wallCenterDepth, height, () => {
              ctx.save();
              ctx.globalAlpha *= roomAlpha;
              if (mode === "plan") {
                const a = map(wall.axis === "x" ? wall.at : s0, wall.axis === "x" ? s0 : wall.at, floorZ, 0);
                const b = map(wall.axis === "x" ? wall.at : s1, wall.axis === "x" ? s1 : wall.at, floorZ, 0);
                ctx.strokeStyle = bothOutdoor ? OUTDOOR_CURB_PLAN : "rgba(206,188,158,0.52)";
                ctx.lineWidth = bothOutdoor ? 1.2 : 1;
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
              } else {
                drawIsoBox(ctx, map, angle, wx0, wy0, wx1, wy1, floorZ, 0, height, bothOutdoor ? OUTDOOR_CURB : "#4c3d2f", false, wall.axis === "x" ? {
                  y: ci === (viewCameraSigns(angle).y > 0 ? chunks - 1 : 0)
                } : {
                  x: ci === (viewCameraSigns(angle).x > 0 ? chunks - 1 : 0)
                });
              }
              ctx.restore();
            }, 0, wallGroupDepth);
          }
        }
      }
    }
    for (const resolved of resolvedDoors) {
      if (resolved.floor !== floorZ)
        continue;
      const door = resolved.door;
      const doorHover = options.hover?.kind === "door" && options.hover.id === door.id;
      const doorSelected = options.selection?.kind === "door" && options.selection.id === door.id;
      const doorDim = false;
      const aZone = roomZone.get(door.aRoomId);
      const bZone = roomZone.get(door.bRoomId);
      const betweenOutdoor = aZone === "outdoor" && bZone === "outdoor";
      const touchesVoid = aZone === "void" || bZone === "void";
      const exteriorZone = resolved.exteriorRoomId ? roomZone.get(resolved.exteriorRoomId) : undefined;
      const skipDoorGraphic = betweenOutdoor || touchesVoid || exteriorZone === "void" || exteriorZone === "outdoor";
      if (resolved.opening) {
        if (skipDoorGraphic) {
          if (isActive) {
            const point = map(resolved.opening.center.x, resolved.opening.center.y, floorZ, mode === "plan" ? 0 : 0.04);
            hits.push({ kind: "door", id: door.id, x: point.x, y: point.y, radius: 11 });
          }
        } else if (mode === "plan") {
          push(depthOf(resolved.opening.center.x, resolved.opening.center.y, angle) + resolved.opening.width / 2, 0.5, () => {
            const point = drawDoorPlan(ctx, options, map, door, resolved.opening, floorZ, doorSelected, doorHover, doorDim);
            if (isActive)
              hits.push({ kind: "door", id: door.id, x: point.x, y: point.y, radius: 11 });
          });
        } else {
          const point = drawDoorIso(ctx, map, angle, door, resolved.opening, floorZ, doorSelected, doorHover, doorDim, push);
          if (isActive)
            hits.push({ kind: "door", id: door.id, x: point.x, y: point.y, radius: 11 });
        }
      } else if (resolved.exteriorSegment) {
        const seg = resolved.exteriorSegment;
        const midpoint = seg.start + (seg.end - seg.start) / 2;
        const center = seg.axis === "x" ? { x: seg.at, y: midpoint } : { x: midpoint, y: seg.at };
        const width = 0.95;
        const exteriorOpening = {
          door,
          wall: { axis: seg.axis, at: seg.at, start: seg.start, end: seg.end, into: seg.outward },
          center,
          width
        };
        const exteriorDoor = { ...door, state: door.state ?? "closed" };
        if (skipDoorGraphic) {
          if (isActive) {
            const point = map(center.x, center.y, floorZ, mode === "plan" ? 0 : 0.04);
            hits.push({ kind: "door", id: door.id, x: point.x, y: point.y, radius: 12 });
          }
        } else if (mode === "plan") {
          push(depthOf(center.x, center.y, angle) + width / 2, 0.5, () => {
            const point = drawDoorPlan(ctx, options, map, exteriorDoor, exteriorOpening, floorZ, doorSelected, doorHover, doorDim);
            if (isActive)
              hits.push({ kind: "door", id: door.id, x: point.x, y: point.y, radius: 12 });
          });
        } else {
          const point = drawDoorIso(ctx, map, angle, exteriorDoor, exteriorOpening, floorZ, doorSelected, doorHover, doorDim, push);
          if (isActive) {
            hits.push({ kind: "door", id: door.id, x: point.x, y: point.y, radius: 12 });
            if (door.id.startsWith("__front__")) {
              push(depthOf(center.x, center.y, angle), 0.03, () => {
                ctx.save();
                ctx.strokeStyle = "rgba(200,167,106,0.7)";
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(point.x, point.y, 14, 0.2, Math.PI - 0.2);
                ctx.stroke();
                ctx.restore();
              }, -1);
            }
          }
        }
      }
    }
    if (mode === "plan") {
      const stairHits = drawStairsPlan(ctx, map, variant, layout, floorZ, 1, options.selection?.kind === "stair", labels, planLabelRegistry);
      if (isActive) {
        for (const stairHit of stairHits) {
          const stair = variant.stairs.find((candidate) => {
            const from = roomPlacements.get(candidate.fromRoomId);
            const to = roomPlacements.get(candidate.toRoomId);
            return Boolean(from && to && (from.floor === floorZ || to.floor === floorZ));
          });
          if (stair)
            hits.push({ kind: "stair", id: stair.id, x: stairHit.x, y: stairHit.y, radius: 15 });
          if (variant.stairs.length > 1)
            break;
        }
      }
      if (isActive && variant.stairs.length > 1) {
        for (const stair of variant.stairs) {
          const from = roomPlacements.get(stair.fromRoomId);
          const to = roomPlacements.get(stair.toRoomId);
          if (!from || !to)
            continue;
          if (from.floor !== floorZ && to.floor !== floorZ)
            continue;
          const wedge = layout.wedges.find((candidate) => candidate.stairId === stair.id);
          const point = wedge ? map(wedge.x + wedge.w / 2, wedge.y + wedge.d / 2, floorZ, 0) : map(from.x + from.w / 2, from.y + from.h / 2, floorZ, 0);
          hits.push({ kind: "stair", id: stair.id, x: point.x, y: point.y, radius: 15 });
        }
      }
    } else {
      for (const stair of variant.stairs) {
        const from = roomPlacements.get(stair.fromRoomId);
        const to = roomPlacements.get(stair.toRoomId);
        if (!from || !to)
          continue;
        if (from.floor !== floorZ && to.floor !== floorZ)
          continue;
        const wedge = layout.wedges.find((candidate) => candidate.stairId === stair.id);
        const stairHits = drawStairsIso(ctx, map, angle, { ...variant, stairs: [stair] }, { ...layout, wedges: wedge ? [wedge] : [] }, floorZ, 1, options.selection?.kind === "stair" && options.selection.id === stair.id, push);
        if (isActive && stairHits[0]) {
          hits.push({ kind: "stair", id: stair.id, x: stairHits[0].x, y: stairHits[0].y, radius: 15 });
        }
      }
    }
    for (const instance of furniture) {
      if (instance.floor !== floorZ)
        continue;
      const anchorId = instance.anchorId;
      const hovered = options.hover?.kind === "anchor" && options.hover.id === anchorId;
      const selected = options.selection?.kind === "anchor" && options.selection.id === anchorId;
      const roomDim = 1;
      if (mode === "plan") {
        push(depthOf(instance.x, instance.y, angle) + 0.02, 0.2, () => {
          drawFurniturePlan(ctx, map, instance, roomDim, hovered, selected);
        });
      } else {
        const heightCap = instance.underStair ? 0.62 : 1;
        const furnitureGroupDepth = depthOf(instance.x, instance.y, angle) + 0.001;
        for (const part of instance.spec.parts) {
          if (part.z * FURNITURE_HEIGHT_SCALE > heightCap)
            continue;
          const px0 = instance.x - instance.w / 2 + part.x * instance.w;
          const py0 = instance.y - instance.d / 2 + part.y * instance.d;
          const pw = Math.max(0.02, part.w * instance.w);
          const pd = Math.max(0.02, part.d * instance.d);
          const z1 = Math.min((part.z + part.h) * FURNITURE_HEIGHT_SCALE, heightCap);
          if (z1 <= Math.min(part.z * FURNITURE_HEIGHT_SCALE, heightCap))
            continue;
          const floorDecal = part.z * FURNITURE_HEIGHT_SCALE <= 0.06 && z1 <= 0.12 && part.shape !== "cylinder" && part.shape !== "ellipse" && part.shape !== "line";
          if (floorDecal) {
            push(depthOf(instance.x, instance.y, angle), z1, () => drawFurniturePartIso(ctx, map, instance, part, angle, roomDim), -1, furnitureGroupDepth);
            continue;
          }
          if (part.shape === "cylinder" || part.shape === "ellipse" || part.shape === "line") {
            push(depthOf(px0 + pw / 2, py0 + pd / 2, angle), z1, () => drawFurniturePartIso(ctx, map, instance, part, angle, roomDim), 0, furnitureGroupDepth);
          } else {
            const nx = Math.max(1, Math.ceil(pw / 0.6));
            const ny = Math.max(1, Math.ceil(pd / 0.6));
            for (let ix = 0;ix < nx; ix += 1) {
              for (let iy = 0;iy < ny; iy += 1) {
                const sx0 = px0 + pw * ix / nx;
                const sx1 = px0 + pw * (ix + 1) / nx;
                const sy0 = py0 + pd * iy / ny;
                const sy1 = py0 + pd * (iy + 1) / ny;
                const sub = {
                  ...part,
                  shape: "box",
                  x: 0,
                  y: 0,
                  w: 1,
                  d: 1,
                  rim: part.rim && nx * ny === 1
                };
                const slice = {
                  ...instance,
                  x: (sx0 + sx1) / 2,
                  y: (sy0 + sy1) / 2,
                  w: sx1 - sx0,
                  d: sy1 - sy0
                };
                const slicedPart = {
                  ...sub,
                  x: 0,
                  y: 0,
                  w: 1,
                  d: 1
                };
                push(depthOf((sx0 + sx1) / 2, (sy0 + sy1) / 2, angle), z1, () => drawFurniturePartIso(ctx, map, { ...slice, floor: instance.floor }, slicedPart, angle, roomDim), 0, furnitureGroupDepth);
              }
            }
          }
        }
      }
      if (hovered || selected) {
        const centerPoint = map(instance.x, instance.y, instance.floor, mode === "plan" ? 0 : 0.04);
        push(depthOf(instance.x, instance.y, angle) + (instance.w + instance.d) / 2 + 0.3, 9, () => {
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(centerPoint.x, centerPoint.y, 20, 11, 0, 0, Math.PI * 2);
          ctx.strokeStyle = selected ? SAND2 : "rgba(218,190,136,0.7)";
          ctx.lineWidth = selected ? 1.8 : 1.2;
          ctx.stroke();
          ctx.restore();
        });
      }
      if (isActive) {
        const p = mode === "plan" ? map(instance.x, instance.y, instance.floor, 0) : map(instance.x, instance.y, instance.floor, 0.2);
        hits.push({ kind: "anchor", id: anchorId, x: p.x, y: p.y, radius: 13 });
      }
    }
    if (mode === "iso" && labels !== "off") {
      for (const room of floorRooms) {
        const occupied = activeRoomIds.has(room.room.id);
        const hovered = hoverRoomId === room.room.id;
        const selected = options.selection?.kind === "room" && options.selection.id === room.room.id;
        if (labels === "auto" && !hovered && !selected) {
          if (occupied && isActive) {
            const point = map(room.x + 0.3, room.y + 0.35, floorZ, FULL_WALL_HEIGHT + 0.14);
            const draw = () => {
              ctx.save();
              ctx.globalAlpha *= 0.85;
              ctx.beginPath();
              ctx.arc(point.x, point.y, 3, 0, Math.PI * 2);
              ctx.fillStyle = AMBER2;
              ctx.fill();
              ctx.strokeStyle = "rgba(20,19,17,0.8)";
              ctx.lineWidth = 1;
              ctx.stroke();
              ctx.restore();
            };
            push(depthOf(room.x, room.y, angle) + 1000, 3, draw);
          }
          continue;
        }
        const point = map(room.x + room.w / 2, room.y + room.h / 2, floorZ, 0.3);
        const flags = roomFlags.get(room.room.id) ?? { locked: false, dark: false, broken: false };
        const text = `${room.room.name}${occupied ? " · " + occupiedEntityCount(state, variant, room.room.id) : ""}`;
        push(depthOf(room.x + room.w / 2, room.y + room.h / 2, angle) + 1000, 3, () => {
          ctx.save();
          drawRoomPill(ctx, text, point.x, point.y - 6, hovered || selected || labels === "all");
          if (flags.locked)
            drawFlagGlyph(ctx, point.x - ctx.measureText(text).width / 2 - 14, point.y - 6, "locked", 6);
          if (flags.dark)
            drawFlagGlyph(ctx, point.x + ctx.measureText(text).width / 2 + 14, point.y - 6, "dark", 6);
          ctx.restore();
        });
      }
    }
    {
      for (const room of floorRooms) {
        const flags = roomFlags.get(room.room.id) ?? { locked: false, dark: false, broken: false };
        if (!flags.locked && !flags.dark && !flags.broken)
          continue;
        const point = map(room.x + 0.28, room.y + 0.28, floorZ, mode === "plan" ? 0 : FULL_WALL_HEIGHT + 0.08);
        push(depthOf(room.x, room.y, angle) + 900, 3, () => {
          ctx.save();
          let x = point.x;
          if (flags.locked) {
            drawFlagGlyph(ctx, x, point.y, "locked", 6);
            x += 14;
          }
          if (flags.dark) {
            drawFlagGlyph(ctx, x, point.y, "dark", 6);
            x += 14;
          }
          if (flags.broken)
            drawFlagGlyph(ctx, x, point.y, "broken", 6);
          ctx.restore();
        });
      }
    }
    const tokenHitStart = hits.length;
    const tokenDim = 1;
    if (mode === "plan") {
      push(5000, 5, () => {
        drawTokensPlan(ctx, map, options, groups, floorZ, isActive, hits, tokenDim, planLabelRegistry);
      });
    } else {
      const furnitureByAnchor = new Map(furniture.map((item) => [item.anchorId, item]));
      for (const group of groups) {
        if (group.floor !== floorZ)
          continue;
        const support = group.anchorId ? furnitureByAnchor.get(group.anchorId) : undefined;
        const tokenGroup = support ? { ...group, wx: support.x, wy: support.y } : group;
        const tokenDepth = support ? depthOf(support.x, support.y, angle) + 0.12 : depthOf(group.wx, group.wy, angle) + 0.12;
        push(tokenDepth, 10, () => {
          drawTokensIso(ctx, map, options, [tokenGroup], floorZ, isActive, hits, tokenDim, tokenGroup);
        });
      }
    }
    if (mode === "plan" && hoverDoor && isActive) {
      const point = map((roomPlacements.get(hoverDoor.aRoomId)?.x ?? 0) + 1, (roomPlacements.get(hoverDoor.bRoomId)?.y ?? 0) + 1, floorZ, 0);
      push(9000, 4, () => {
        const a = variant.rooms.find((room) => room.id === hoverDoor.aRoomId)?.name ?? hoverDoor.aRoomId;
        const b = variant.rooms.find((room) => room.id === hoverDoor.bRoomId)?.name ?? hoverDoor.bRoomId;
        drawRoomPill(ctx, `${a} ↔ ${b} · ${doorStateLabel(hoverDoor)}`, point.x, point.y - 30, true);
      });
    }
    queue.sort(compareIsoPainterOrder);
    for (const item of queue)
      item.draw();
    for (const cue of streetCues) {
      if (cue.floor !== floorZ)
        continue;
      drawStreetCue(ctx, map, cue);
    }
    if (mode === "plan" && planRoomLabels.length > 0) {
      drawPlanRoomLabels(ctx, planRoomLabels, width < 700);
    }
    if (isActive && hoverDoor) {
      const doorHit = hits.find((hit) => hit.kind === "door" && hit.id === hoverDoor.id);
      if (doorHit) {
        const a = variant.rooms.find((room) => room.id === hoverDoor.aRoomId)?.name ?? hoverDoor.aRoomId;
        const b = hoverDoor.bRoomId === "__exterior__" ? "Outside" : variant.rooms.find((room) => room.id === hoverDoor.bRoomId)?.name ?? hoverDoor.bRoomId;
        drawRoomPill(ctx, `${a} ↔ ${b} · ${doorStateLabel(hoverDoor)}`, doorHit.x, doorHit.y - 24, true);
      }
    }
    if (isActive && options.hover?.kind === "anchor") {
      const hoveredAnchor = variant.anchors.find((anchor) => anchor.id === options.hover?.id);
      if (hoveredAnchor) {
        const contents = hoveredAnchor.contents ?? [];
        const spec = inferFurnitureSpec(hoveredAnchor);
        const countLabel = spec.container || hoveredAnchor.contents !== undefined ? ` · ${contents.length} ${contents.length === 1 ? "item" : "items"} — click to inspect` : "";
        const anchorHit = hits.find((hit) => hit.kind === "anchor" && hit.id === hoveredAnchor.id);
        if (anchorHit) {
          drawRoomPill(ctx, `${hoveredAnchor.label}${countLabel}`, anchorHit.x, anchorHit.y - 22, true);
        }
      }
    }
    for (const room of floorRooms) {
      const supporting = Object.values(state.entities).filter((entity) => entity.tier === "supporting_npc" && !entity.archived && entity.slotId === variant.slotId && entity.roomId === room.room.id);
      if (supporting.length === 0)
        continue;
      const base = mode === "plan" ? map(room.x + room.w / 2, room.y + room.h - 0.35, floorZ, 0) : map(room.x + room.w / 2, room.y + room.h - 0.35, floorZ, 0);
      const chipX = base.x + 14;
      const chipY = base.y + 10;
      ctx.save();
      ctx.beginPath();
      ctx.rect(chipX - 12, chipY - 7, 24, 14);
      ctx.fillStyle = "rgba(28,25,22,0.92)";
      ctx.fill();
      ctx.strokeStyle = "rgba(150,139,125,0.45)";
      ctx.lineWidth = 1;
      ctx.stroke();
      drawText(ctx, `+${supporting.length}`, chipX, chipY + 0.5, "#cfc5b4", labelFont(9, 600));
      ctx.restore();
      if (isActive) {
        hits.push({
          kind: "supportChip",
          id: `support:${room.room.id}`,
          x: chipX,
          y: chipY,
          radius: 14,
          roomId: room.room.id,
          entityIds: supporting.map((entity) => entity.id)
        });
      }
    }
    if (dim && floorRooms.length > 0) {
      ctx.save();
      ctx.beginPath();
      for (const room of floorRooms) {
        const hull = convexHull([
          map(room.x, room.y, floorZ, -0.02),
          map(room.x + room.w, room.y, floorZ, -0.02),
          map(room.x + room.w, room.y + room.h, floorZ, -0.02),
          map(room.x, room.y + room.h, floorZ, -0.02),
          map(room.x, room.y, floorZ, FULL_WALL_HEIGHT + 0.4),
          map(room.x + room.w, room.y, floorZ, FULL_WALL_HEIGHT + 0.4),
          map(room.x + room.w, room.y + room.h, floorZ, FULL_WALL_HEIGHT + 0.4),
          map(room.x, room.y + room.h, floorZ, FULL_WALL_HEIGHT + 0.4)
        ]);
        if (hull.length < 3)
          continue;
        ctx.moveTo(hull[0].x, hull[0].y);
        for (let index = 1;index < hull.length; index += 1) {
          ctx.lineTo(hull[index].x, hull[index].y);
        }
        ctx.closePath();
      }
      ctx.clip();
      ctx.fillStyle = "rgba(12,9,6,0.34)";
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
    ctx.restore();
  }
  if (options.showClusters) {
    const castByRoom = new Map;
    for (const entity of Object.values(state.entities)) {
      if (entity.tier !== "main_ensemble" || entity.archived || entity.slotId !== variant.slotId || entity.kind !== "character" && entity.kind !== "persona" || !entity.roomId) {
        continue;
      }
      castByRoom.set(entity.roomId, (castByRoom.get(entity.roomId) ?? 0) + 1);
    }
    for (const room of layout.rooms) {
      if (!floors.includes(room.floor))
        continue;
      const count = castByRoom.get(room.room.id) ?? 0;
      if (count < 2)
        continue;
      const coveredByAnchor = groups.some((group) => {
        if (group.roomId !== room.room.id)
          return false;
        return group.entities.filter((entity) => entity.tier === "main_ensemble" && (entity.kind === "character" || entity.kind === "persona")).length >= 2;
      });
      if (coveredByAnchor)
        continue;
      const center = map(room.x + room.w / 2, room.y + room.h / 2, room.floor, 0);
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(center.x, center.y - 4, 24 + (count - 2) * 7, 16, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(200,167,106,0.4)";
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }
  if (hoverRoomId) {
    const hoveredPlacement = layout.rooms.find((room) => room.room.id === hoverRoomId && room.floor === activeZ);
    if (hoveredPlacement) {
      const hullPoints = [];
      for (const [hx, hy] of [
        [hoveredPlacement.x, hoveredPlacement.y],
        [hoveredPlacement.x + hoveredPlacement.w, hoveredPlacement.y],
        [hoveredPlacement.x + hoveredPlacement.w, hoveredPlacement.y + hoveredPlacement.h],
        [hoveredPlacement.x, hoveredPlacement.y + hoveredPlacement.h]
      ]) {
        hullPoints.push(map(hx, hy, activeZ, -0.15));
        hullPoints.push(map(hx, hy, activeZ, 2));
      }
      const hole = convexHull(hullPoints);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
      ctx.moveTo(hole[0].x, hole[0].y);
      for (let i = 1;i < hole.length; i += 1)
        ctx.lineTo(hole[i].x, hole[i].y);
      ctx.closePath();
      ctx.clip("evenodd");
      ctx.fillStyle = "rgba(17,15,13,0.46)";
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }
  if (options.breadcrumbs?.length) {
    options.breadcrumbs.forEach((crumb, index) => {
      if (crumb.from.floor !== crumb.to.floor)
        return;
      const a = map(crumb.from.x, crumb.from.y, crumb.from.floor, 0);
      const b = map(crumb.to.x, crumb.to.y, crumb.to.floor, 0);
      const alpha = Math.min(0.6, 0.18 + index * 0.14);
      ctx.save();
      ctx.setLineDash([3, 6]);
      ctx.strokeStyle = `rgba(200,167,106,${alpha})`;
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(a.x, a.y, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(200,167,106,${alpha + 0.16})`;
      ctx.fill();
      ctx.restore();
    });
  }
  if (options.trail) {
    const { from, to } = options.trail;
    const a = map(from.x, from.y, activeZ, 0);
    const b = map(to.x, to.y, activeZ, 0);
    ctx.save();
    ctx.setLineDash([2, 5]);
    ctx.strokeStyle = "rgba(218,190,136,0.55)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
    ctx.strokeStyle = SAND2;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }
  if (options.drag) {
    const { fromX, fromY, toX, toY } = options.drag;
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "rgba(218,190,136,0.85)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(fromX, fromY);
    ctx.lineTo(toX, toY);
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(toX, toY, 4, 0, Math.PI * 2);
    ctx.strokeStyle = SAND2;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  drawCompass(ctx, width, height, angle, mode);
  return hits;
}
function occupiedEntityCount(state, variant, roomId) {
  return Object.values(state.entities).filter((entity) => entity.tier === "main_ensemble" && !entity.archived && entity.slotId === variant.slotId && entity.roomId === roomId).length;
}
function doorStateLabel(door) {
  if (door.locked)
    return "Locked";
  switch (door.state) {
    case "locked":
      return "Locked";
    case "closed":
      return "Closed";
    case "archway":
      return "Archway";
    case "open":
    default:
      return "Open";
  }
}
function drawCompass(ctx, width, height, angle, mode) {
  const origin = { x: 34, y: height - 34 };
  const worldDirections = [
    { label: "N", x: 0, y: -1 },
    { label: "E", x: 1, y: 0 },
    { label: "S", x: 0, y: 1 },
    { label: "W", x: -1, y: 0 }
  ];
  const arrows = mode === "plan" ? worldDirections.map((direction) => ({
    label: direction.label,
    dx: direction.x,
    dy: direction.y
  })) : worldDirections.map((direction) => {
    const r = rotated(direction.x, direction.y, angle);
    const projected = isoProject(r.x, r.y, 0);
    return {
      label: direction.label,
      dx: projected.x,
      dy: projected.y
    };
  });
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(200,167,106,0.42)";
  for (const arrow of arrows) {
    const end = { x: origin.x + arrow.dx * 20, y: origin.y + arrow.dy * 20 };
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(end.x, end.y, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(200,167,106,0.55)";
    ctx.fill();
    drawText(ctx, arrow.label, end.x + arrow.dx * 8, end.y + arrow.dy * 8, "rgba(200,167,106,0.65)", "9px ui-monospace, monospace");
  }
  ctx.restore();
}
// src/frontend/ui/drawer.ts
function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className)
    node.className = className;
  if (text !== undefined)
    node.textContent = text;
  return node;
}
function button(label, action, title) {
  const node = element("button", "sm-button", label);
  node.type = "button";
  node.dataset.action = action;
  if (title)
    node.title = title;
  return node;
}
function buildDrawerShell(root, styleText) {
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
  const attachNote = element("div", "sm-attach-note", "Choose a world, use the starter town, or generate one. Nothing routes until a world is attached.");
  const attachActions = element("div", "sm-attach-actions");
  attachBar.append(attachTitle, attachNote, attachActions);
  const quickbar = element("div", "sm-quickbar");
  quickbar.hidden = true;
  quickbar.dataset.role = "quickbar";
  const backToMap = button("Back to map", "backToMap", "Return to the town map.");
  const addInterior = button("Add interior", "addInterior", "Give this place its first interior.");
  const goHere = button("Go here", "goHere", "Prefill the chat composer with a natural arrival at this place (does not send).");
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
  const generatingCancel = element("button", "sm-button sm-tiny", "Cancel");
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
  const generateWorld = button("Generate world", "generateWorld", "Generate a new town with its streets, districts and landmarks.");
  const deleteWorld = button("Delete world", "deleteWorld", "Delete the current world, its interiors and caches.");
  deleteWorld.classList.add("sm-danger");
  const generateLocation = button("Generate location", "generateLocation", "Generate one new macro location and its interior.");
  const generateVariant = button("Generate variant", "generateVariant", "Generate an alternative interior for the active slot.");
  const rework = button("Rework", "rework", "Preview a rework report: improve connections, sizes, furniture, layout and logic while keeping rooms.");
  const duplicateVariant = button("Duplicate", "duplicateVariant", "Duplicate the active variant, optionally switching this chat to the copy.");
  const copyVariant = button("Copy…", "copyVariant", "Copy the active variant into another world.");
  variantGroup.append(generateWorld, deleteWorld, generateLocation, generateVariant, rework);
  const deleteVariant = button("Delete layout", "deleteVariant", "Archive and remove the active layout for this place.");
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
  const buttons = {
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
    more: moreButton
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
      cancel: generatingCancel
    },
    setStatus(text, level = "info") {
      statusText.textContent = text;
      status.dataset.level = level;
      status.title = text;
    },
    setBreadcrumb(parts) {
      breadcrumb.replaceChildren();
      parts.forEach((part, index) => {
        if (index > 0)
          breadcrumb.append(element("span", "sm-small", "/"));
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
      hud.dataset.empty = title ? "false" : "true";
    },
    showToast(text, level = "info", action) {
      const existing = toastLayer.querySelector(".sm-toast");
      if (existing)
        existing.remove();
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
      demoButton.title = active ? "The offline starter scene is active. Switch back to the chat's map." : "Showing the active chat's map. Switch to the offline starter scene.";
    },
    setSelected(text) {
      selected.textContent = text ? `Selected: ${text}` : "Selected: none";
      selected.dataset.empty = text ? "false" : "true";
    }
  };
}

// src/frontend/ui/controls.ts
var ROOM_ROLES = [
  "entry",
  "sleep",
  "kitchen",
  "bath",
  "living",
  "dining",
  "hall",
  "study",
  "storage",
  "other"
];
var ROOM_SIZES = ["small", "medium", "large"];
var RELATIONS = [
  "in",
  "on",
  "under",
  "behind",
  "beside",
  "leaning_on",
  "seated_at",
  "attached_to",
  "held_by"
];
var DIRECTIONS = [
  "north_of",
  "north_east_of",
  "east_of",
  "south_east_of",
  "south_of",
  "south_west_of",
  "west_of",
  "north_west_of",
  "above",
  "below"
];
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className)
    node.className = className;
  if (text !== undefined)
    node.textContent = text;
  return node;
}
function field(labelText, control, wide = false) {
  const wrapper = el("div", wide ? "sm-field sm-wide" : "sm-field");
  const label = el("label", "", labelText);
  const id = `sm-field-${Math.random().toString(36).slice(2, 9)}`;
  control.id = id;
  label.htmlFor = id;
  wrapper.append(label, control);
  return wrapper;
}
function option(value, label) {
  const node = el("option", "", label);
  node.value = value;
  return node;
}
function floorLabel(room) {
  const floor = room.floor ?? 0;
  return `${room.name} (${floor < 0 ? `B${Math.abs(floor)}` : `F${floor + 1}`})`;
}
function shortLoreScope(scope) {
  if (scope === "character")
    return "char";
  return scope;
}
function formatLoreChars(value) {
  return value.toLocaleString("en-US");
}

class SheetManager {
  layer;
  openNode = null;
  priorFocus = null;
  currentFooter = null;
  openCleanup = [];
  loreRefresh = null;
  constructor(layer) {
    this.layer = layer;
    document.addEventListener("pointerdown", this.handleOutside, true);
    document.addEventListener("keydown", this.handleKeydown, true);
  }
  destroy() {
    document.removeEventListener("pointerdown", this.handleOutside, true);
    document.removeEventListener("keydown", this.handleKeydown, true);
    this.close(false);
  }
  isOpen() {
    return this.openNode !== null;
  }
  close(restoreFocus = true) {
    if (!this.openNode)
      return;
    this.openNode.remove();
    this.openNode = null;
    this.loreRefresh = null;
    for (const cleanup of this.openCleanup.splice(0)) {
      try {
        cleanup();
      } catch {}
    }
    if (restoreFocus)
      this.priorFocus?.focus({ preventScroll: true });
    this.priorFocus = null;
  }
  refreshLoreStatus() {
    this.loreRefresh?.();
  }
  handleOutside = (event) => {
    if (!this.openNode)
      return;
    if (this.openNode.contains(event.target))
      return;
    this.close();
  };
  handleKeydown = (event) => {
    if (event.key === "Escape" && this.openNode) {
      event.preventDefault();
      event.stopPropagation();
      this.close();
    }
  };
  open(title, build, actions) {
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
    const first = sheet.querySelector(".sm-form-grid textarea, .sm-form-grid input, .sm-form-grid select, .sm-form-actions button");
    first?.focus({ preventScroll: true });
  }
  actionButton(label, className = "sm-button sm-accent") {
    const node = el("button", className, label);
    node.type = "submit";
    if (this.currentFooter)
      this.currentFooter.appendChild(node);
    return node;
  }
  openAddRoom(rooms, onSubmit) {
    this.open("Add room", (body) => {
      const name = el("input", "sm-input");
      name.placeholder = "Room name";
      const role = el("select", "sm-select");
      for (const value of ROOM_ROLES)
        role.appendChild(option(value, value));
      const size = el("select", "sm-select");
      for (const value of ROOM_SIZES)
        size.appendChild(option(value, value));
      const floor = el("input", "sm-input");
      floor.type = "number";
      floor.value = "0";
      floor.step = "1";
      const link = el("select", "sm-select");
      link.appendChild(option("", "None"));
      for (const room of rooms)
        link.appendChild(option(room.id, floorLabel(room)));
      const relation = el("select", "sm-select");
      for (const value of DIRECTIONS)
        relation.appendChild(option(value, value.replace(/_/g, " ")));
      relation.disabled = true;
      link.addEventListener("change", () => {
        relation.disabled = link.value === "";
      });
      body.append(field("Name", name, true), field("Role", role), field("Size", size), field("Floor", floor), field("Link to", link), field("This room is", relation));
      const submit = this.actionButton("Add room");
      submit.addEventListener("click", () => {
        const roomName = name.value.trim();
        if (!roomName) {
          name.focus();
          return;
        }
        const floorValue = Number.parseInt(floor.value, 10);
        const input = {
          name: roomName,
          role: role.value,
          size: size.value,
          floor: Number.isFinite(floorValue) ? floorValue : 0
        };
        if (link.value && relation.value) {
          input.linkTo = link.value;
          input.relation = relation.value;
        }
        this.close(false);
        onSubmit(input);
      });
      submit.closest("form")?.querySelector(".sm-form-actions")?.appendChild(submit);
    }, () => {
      return;
    });
  }
  openBrief(title, label, placeholder, submitLabel, onSubmit) {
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
    }, () => {
      return;
    });
  }
  openGenerationBrief(options) {
    let excludedIds = new Set;
    let entryBookIds = new Map;
    let previewSequence = 0;
    let statusSequence = 0;
    let previewAvailable = false;
    let assignedBooks = [];
    let showEmptyState = false;
    this.open(options.title, (body) => {
      const brief = el("textarea", "sm-input sm-textarea");
      brief.rows = 4;
      brief.placeholder = options.placeholder;
      brief.maxLength = 6000;
      let draftTouched = false;
      const buildSelect = (config, role) => {
        if (!config || config.options.length === 0)
          return null;
        const select = el("select", "sm-select");
        select.dataset.role = role;
        for (const entry of config.options) {
          select.appendChild(option(entry.value, entry.label));
        }
        select.value = config.defaultValue ?? config.options[0].value;
        return select;
      };
      const placeTypeConfig = options.placeTypeSelect;
      const scaleConfig = options.scaleSelect;
      const sizeConfig = options.sizeSelect;
      const placeTypeSelect = buildSelect(placeTypeConfig, "brief-place-type");
      const scaleSelect = buildSelect(scaleConfig, "brief-scale");
      const sizeSelect = buildSelect(sizeConfig, "brief-size");
      const selectorQuery = () => ({
        ...placeTypeSelect ? { placeType: placeTypeSelect.value } : {},
        ...scaleSelect ? { scaleHint: scaleSelect.value } : {},
        ...sizeSelect ? { sizeTier: sizeSelect.value } : {}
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
      const applyDraft = (draft) => {
        draftBlock.hidden = false;
        draftTitle.textContent = draft.fromChat ? `Drafted from ${options.draftSourceLabel ?? "this chat"}` : "Starter draft";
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
        loadDraft(selectorQuery()).then((draft) => {
          if (draft.brief.trim())
            applyDraft(draft);
          else
            draftBlock.hidden = true;
        }).catch(() => {
          draftBlock.hidden = true;
        }).finally(() => {
          draftButton.disabled = false;
        });
        draftButton.addEventListener("click", () => {
          draftButton.disabled = true;
          draftButton.textContent = "Reading…";
          loadDraft(selectorQuery()).then((draft) => {
            draftTouched = false;
            if (draft.brief.trim())
              applyDraft(draft);
          }).catch(() => {
            return;
          }).finally(() => {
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
      const renderExamples = () => {
        examplesHost.replaceChildren();
        const selectedType = placeTypeSelect?.value ?? "auto";
        const examplesList = placeTypeConfig?.examplesByValue?.[selectedType] ?? options.examples ?? [];
        if (examplesList.length === 0)
          return;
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
      const syncPlaceholder = () => {
        if (!placeTypeSelect || !placeTypeConfig)
          return;
        brief.placeholder = placeTypeConfig.placeholderByValue?.[placeTypeSelect.value] ?? options.placeholder;
      };
      let resolvedSequence = 0;
      let resolvedTimer;
      const refreshResolvedSummary = () => {
        if (!options.resolvedSummary)
          return;
        const sequence = ++resolvedSequence;
        if (resolvedTimer !== undefined)
          window.clearTimeout(resolvedTimer);
        resolvedTimer = window.setTimeout(() => {
          options.resolvedSummary?.({
            brief: brief.value.trim(),
            ...selectorQuery()
          }).then((summary) => {
            if (sequence !== resolvedSequence || !resolvedNote.isConnected)
              return;
            resolvedNote.textContent = summary;
          }).catch(() => {
            if (sequence !== resolvedSequence || !resolvedNote.isConnected)
              return;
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
        if (resolvedTimer !== undefined)
          window.clearTimeout(resolvedTimer);
      });
      const loreField = el("div", "sm-field sm-wide sm-lore-field");
      const includeLabel = el("label", "sm-check");
      const include = el("input");
      include.type = "checkbox";
      include.checked = true;
      include.disabled = true;
      include.dataset.role = "lore-include";
      includeLabel.append(include, el("span", "", "Include active lorebooks / LumiBooks"));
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
      const selectedBookIds = () => assignedBooks.filter((book) => book.selected).map((book) => book.id);
      const clearPreview = () => {
        previewSequence += 1;
        preview.replaceChildren();
        preview.hidden = true;
        previewButton.textContent = "Preview sources";
        previewButton.disabled = !previewAvailable;
      };
      const renderBooks = () => {
        booksList.replaceChildren();
        if (assignedBooks.length === 0) {
          if (showEmptyState) {
            booksList.append(el("div", "sm-lore-empty", "No lorebooks assigned to this chat yet — enable one in the Lore tab and refresh."));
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
          const scope = el("span", "sm-pill sm-lore-badge", shortLoreScope(book.scope));
          scope.dataset.role = "lore-book-scope";
          scope.dataset.scope = book.scope;
          const count = el("span", "sm-lore-book-count", `${book.entryCount} ${book.entryCount === 1 ? "entry" : "entries"}`);
          count.dataset.role = "lore-book-count";
          row.append(toggleLabel, scope, count);
          if (book.locked) {
            const locked = el("span", "sm-lore-locked", "always on");
            locked.dataset.role = "lore-book-locked";
            row.append(locked);
          }
          check.addEventListener("change", () => {
            toggleBook(book, check);
          });
          booksList.append(row);
        }
      };
      const applyStatus = (status, initial) => {
        previewAvailable = status.permissionGranted && status.hasSources;
        assignedBooks = Array.isArray(status.assignedBooks) ? status.assignedBooks : [];
        showEmptyState = status.permissionGranted && !status.hasSources && !status.reason;
        if (previewAvailable) {
          include.disabled = false;
          if (initial || include.dataset.unavailable === "true")
            include.checked = true;
          include.dataset.unavailable = "false";
          previewButton.disabled = false;
          note.textContent = "Uses the selected World Books; embedded character lore is always on.";
        } else {
          include.checked = false;
          include.disabled = true;
          include.dataset.unavailable = "true";
          previewButton.disabled = true;
          note.textContent = status.permissionGranted ? status.reason ?? "No lorebooks are assigned to this chat." : `${status.reason ?? "World Books permission is not granted."} Enable World Books in Extensions to use active lore.`;
        }
        renderBooks();
      };
      const renderPreview = (result) => {
        preview.replaceChildren();
        preview.hidden = false;
        const summary = el("div", "sm-lore-summary", `Selected ${result.selectedEntries} of ${result.candidates.length} entries · ${formatLoreChars(result.selectedChars)} / ${formatLoreChars(result.budgetChars)} chars`);
        summary.dataset.role = "lore-budget";
        preview.append(summary);
        if (result.candidates.length === 0) {
          preview.append(el("div", "sm-lore-empty", "No matching setting facts were found."));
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
            if (check.checked)
              excludedIds.delete(candidate.id);
            else
              excludedIds.add(candidate.id);
            runPreview();
          });
          const meta = el("div", "sm-lore-meta");
          const book = el("span", "sm-lore-book", candidate.bookName);
          book.dataset.role = "lore-book";
          book.title = candidate.bookName;
          const scope = el("span", "sm-pill sm-lore-badge", shortLoreScope(candidate.scope));
          scope.dataset.role = "lore-scope";
          scope.dataset.scope = candidate.scope;
          const relevance = el("span", "sm-pill sm-lore-badge", candidate.relevanceTag);
          relevance.dataset.role = "lore-relevance";
          const chars = el("span", "", candidate.included ? `${formatLoreChars(candidate.chars)} chars${candidate.truncated ? " · truncated" : ""}` : `${formatLoreChars(candidate.originalChars)} chars · not used`);
          chars.dataset.role = "lore-entry-chars";
          meta.append(book, scope, relevance, chars);
          row.append(toggleLabel, meta);
          preview.append(row);
        }
        const footerNotes = [];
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
      const runPreview = async () => {
        if (!previewAvailable)
          return;
        const sequence = ++previewSequence;
        previewButton.disabled = true;
        previewButton.textContent = "Loading…";
        try {
          const result = await options.loadPreview({
            brief: brief.value.trim(),
            excludedLoreIds: [...excludedIds],
            includedBookIds: selectedBookIds()
          });
          if (sequence !== previewSequence || !brief.isConnected)
            return;
          if (!result.permissionGranted || !result.available) {
            previewAvailable = false;
            include.checked = false;
            include.disabled = true;
            preview.hidden = true;
            note.textContent = result.reason ?? (result.permissionGranted ? "Lore sources are unavailable." : "World Books permission is not granted.");
            return;
          }
          excludedIds = new Set(result.candidates.filter((candidate) => candidate.excluded).map((candidate) => candidate.id));
          entryBookIds = new Map(result.candidates.map((candidate) => [candidate.id, candidate.bookId]));
          renderPreview(result);
        } catch (error) {
          if (sequence !== previewSequence || !brief.isConnected)
            return;
          note.textContent = error instanceof Error ? error.message : "Lore sources are unavailable.";
        } finally {
          if (sequence === previewSequence && brief.isConnected) {
            previewButton.textContent = "Preview sources";
            previewButton.disabled = !previewAvailable;
          }
        }
      };
      const refreshStatus = async (initial) => {
        if (!brief.isConnected)
          return;
        const sequence = ++statusSequence;
        const wasPreviewVisible = !preview.hidden;
        refreshButton.disabled = true;
        try {
          const status = await options.loadStatus();
          if (sequence !== statusSequence || !brief.isConnected)
            return;
          applyStatus(status, initial);
          clearPreview();
          if (!initial && wasPreviewVisible && previewAvailable) {
            runPreview();
          }
        } catch {
          if (sequence !== statusSequence || !brief.isConnected)
            return;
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
      const toggleBook = async (book, check) => {
        const selected = check.checked;
        const wasPreviewVisible = !preview.hidden;
        check.disabled = true;
        try {
          const status = await options.setBookSelection(book.id, selected);
          if (!brief.isConnected)
            return;
          statusSequence += 1;
          for (const [entryId, bookId] of entryBookIds) {
            if (bookId === book.id)
              excludedIds.delete(entryId);
          }
          entryBookIds = new Map([...entryBookIds].filter(([, bookId]) => bookId !== book.id));
          applyStatus(status, false);
          clearPreview();
          if (wasPreviewVisible)
            await runPreview();
        } catch (error) {
          if (!brief.isConnected)
            return;
          check.checked = !selected;
          check.disabled = false;
          note.textContent = error instanceof Error ? error.message : "The lorebook selection could not be saved.";
        }
      };
      previewButton.addEventListener("click", () => {
        runPreview();
      });
      refreshButton.addEventListener("click", () => {
        refreshStatus(false);
      });
      this.loreRefresh = () => {
        refreshStatus(false);
      };
      const onFocus = () => {
        refreshStatus(false);
      };
      const onVisibility = () => {
        if (!document.hidden)
          refreshStatus(false);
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
        this.close(false);
        options.onSubmit({
          brief: value,
          includeLore: include.checked,
          excludedLoreIds: [...excludedIds],
          includedBookIds: selectedBookIds(),
          ...placeTypeSelect ? { placeType: placeTypeSelect.value } : {},
          ...scaleSelect ? { scaleHint: scaleSelect.value } : {},
          ...sizeSelect ? {
            sizeTier: sizeSelect.value
          } : {}
        });
      });
      submit.closest("form")?.querySelector(".sm-form-actions")?.appendChild(submit);
      window.setTimeout(() => {
        if (!brief.isConnected)
          return;
        refreshStatus(true);
        brief.focus({ preventScroll: true });
      }, 0);
    }, () => {
      return;
    });
  }
  openReworkBrief(options) {
    this.open("Rework interior", (body) => {
      const intro = el("div", "sm-rework-intro sm-wide", "Keeps every existing room and its floor. For connections, room sizes, furniture, layout and access logic, choose a floor or the whole building, then add any extra instruction below.");
      const scope = el("select", "sm-select");
      scope.dataset.role = "rework-scope";
      for (const entry of options.floors) {
        scope.appendChild(option(entry.z === null ? "building" : `floor:${entry.z}`, entry.label));
      }
      scope.value = options.initialScope?.kind === "floor" && typeof options.initialScope.floor === "number" ? `floor:${options.initialScope.floor}` : typeof options.defaultFloor === "number" ? `floor:${options.defaultFloor}` : "building";
      if (!scope.value)
        scope.value = "building";
      const prompt = el("textarea", "sm-input sm-textarea");
      prompt.dataset.role = "rework-prompt";
      prompt.rows = 3;
      prompt.maxLength = 2000;
      prompt.placeholder = options.placeholder;
      prompt.value = options.initialPrompt ?? "";
      const hint = el("div", "sm-lore-note sm-brief-hint", options.hint);
      body.append(intro, field("Scope", scope, true), field("Add or change something (optional)", prompt, true), hint);
      const submit = this.actionButton("Preview report");
      submit.dataset.role = "rework-preview";
      submit.addEventListener("click", () => {
        const value = scope.value;
        const reworkScope = value.startsWith("floor:") ? { kind: "floor", floor: Number(value.slice("floor:".length)) } : { kind: "building" };
        this.close(false);
        options.onSubmit({ scope: reworkScope, prompt: prompt.value.trim() });
      });
      submit.closest("form")?.querySelector(".sm-form-actions")?.appendChild(submit);
    }, () => {
      return;
    });
  }
  openReworkReport(options) {
    const { report } = options;
    const roomNames = new Map(report.keptRooms.map((room) => [room.id, room.name]));
    const floorPill = (z) => z < 0 ? `F${z}` : `F${z + 1}`;
    const categoryLabels = {
      connections: "Connections",
      size: "Room sizes",
      furniture: "Furniture",
      layout: "Layout",
      logic: "Access & logic",
      rooms: "Rooms"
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
      kept.append(el("h4", "sm-rework-heading", `Rooms kept · ${report.keptRooms.length}`));
      const keptList = el("div", "sm-rework-room-list");
      for (const room of report.keptRooms) {
        const row = el("div", "sm-rework-room");
        row.dataset.roomId = room.id;
        const head = el("div", "sm-rework-room-head");
        head.append(el("span", "sm-rework-room-name", room.name), el("span", "sm-pill sm-rework-floor", floorPill(room.floor)), el("span", "sm-rework-room-meta", `${room.role} · ${room.size}`));
        row.append(head);
        if (room.note)
          row.append(el("div", "sm-rework-room-note", room.note));
        keptList.append(row);
      }
      kept.append(keptList);
      body.append(kept);
      for (const category of Object.keys(categoryLabels)) {
        const changes = report.changes.filter((change) => change.category === category);
        if (changes.length === 0)
          continue;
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
              chips.append(el("span", "sm-pill sm-rework-room-chip", roomNames.get(roomId) ?? roomId));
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
        moves.append(el("h4", "sm-rework-heading", `Requested floor moves · ${report.floorMoves.length}`));
        for (const move of report.floorMoves) {
          const line = el("div", "sm-rework-move", `${move.roomName}: ${floorPill(move.fromFloor)} → ${floorPill(move.toFloor)}${move.reason ? ` — ${move.reason}` : ""}`);
          moves.append(line);
        }
      } else {
        moves.append(el("div", "sm-rework-lock", "No rooms move between floors. Existing room names, roles and floors are locked."));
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
    }, () => {
      return;
    });
  }
  openAddAnchor(rooms, defaultRoomId, onSubmit) {
    this.open("Add anchor / prop", (body) => {
      const room = el("select", "sm-select");
      for (const candidate of rooms)
        room.appendChild(option(candidate.id, floorLabel(candidate)));
      if (defaultRoomId)
        room.value = defaultRoomId;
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
        if (!roomId || !anchorLabel || !semanticTag)
          return;
        this.close(false);
        onSubmit({ roomId, label: anchorLabel, semanticTag });
      });
      submit.closest("form")?.querySelector(".sm-form-actions")?.appendChild(submit);
    }, () => {
      return;
    });
  }
  openLinkDoor(rooms, onSubmit) {
    this.open("Link door", (body) => {
      const a = el("select", "sm-select");
      const b = el("select", "sm-select");
      for (const room of rooms) {
        a.appendChild(option(room.id, floorLabel(room)));
        b.appendChild(option(room.id, floorLabel(room)));
      }
      if (rooms.length > 1)
        b.value = rooms[1].id;
      const locked = el("input");
      locked.type = "checkbox";
      const lockedLabel = el("label", "sm-check");
      lockedLabel.append(locked, el("span", "", "Locked barrier"));
      body.append(field("First room", a), field("Second room", b), field("Barrier", lockedLabel, true));
      const submit = this.actionButton("Link door");
      submit.addEventListener("click", () => {
        if (!a.value || !b.value || a.value === b.value)
          return;
        this.close(false);
        onSubmit({ aRoomId: a.value, bRoomId: b.value, locked: locked.checked });
      });
      submit.closest("form")?.querySelector(".sm-form-actions")?.appendChild(submit);
    }, () => {
      return;
    });
  }
  openRenameDelete(label, initialName, onSubmit, onDelete) {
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
    }, () => {
      return;
    });
  }
  openDuplicateVariant(defaultLabel, onSubmit) {
    this.open("Duplicate as variant", (body) => {
      const name = el("input", "sm-input");
      name.value = defaultLabel;
      name.maxLength = 100;
      const switchBox = el("input");
      switchBox.type = "checkbox";
      switchBox.dataset.setting = "switchToCopy";
      const switchLabel = el("label", "sm-check");
      switchLabel.append(switchBox, el("span", "", "Switch this chat to copy"));
      const hint = el("span", "sm-hint", "The copy preserves rooms, roles, anchors, doors, and manual room offsets. Switching uses the normal remap and Undo path.");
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
    }, () => {
      return;
    });
  }
  openCopyVariant(worlds, currentWorldId, defaultLabel, onSubmit) {
    this.open("Copy variant to world", (body) => {
      const target = el("select", "sm-select");
      for (const world of worlds) {
        target.appendChild(option(world.id, world.name));
      }
      if (currentWorldId)
        target.value = currentWorldId;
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
      const hint = el("span", "sm-hint", "Only the blueprint is copied. Embedding vectors, live chat state, and journals are never copied or mutated. Switch into the copy later with Switch Variant.");
      body.append(field("Target world", target), field("Target slot", slot), field("Label", name, true), hint);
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
          ...slot.value ? { targetSlotId: slot.value } : {},
          label
        });
      });
      submit.closest("form")?.querySelector(".sm-form-actions")?.appendChild(submit);
    }, () => {
      return;
    });
  }
  openMoveEntity(entity, variant, state, slotId, onSubmit) {
    this.open(`Move / re-parent ${entity.name}`, (body) => {
      const room = el("select", "sm-select");
      for (const candidate of variant.rooms)
        room.appendChild(option(candidate.id, floorLabel(candidate)));
      if (entity.roomId)
        room.value = entity.roomId;
      const parent = el("select", "sm-select");
      const relation = el("select", "sm-select");
      for (const value of RELATIONS)
        relation.appendChild(option(value, value.replace(/_/g, " ")));
      const rebuildParents = () => {
        parent.replaceChildren(option("__room_root__", "Room root (no parent)"));
        for (const anchor of variant.anchors.filter((anchor) => anchor.roomId === room.value)) {
          parent.appendChild(option(`anchor:${anchor.id}`, `${anchor.label} (anchor)`));
        }
        for (const candidate of Object.values(state.entities)) {
          if (candidate.id === entity.id || candidate.tier !== "main_ensemble" || candidate.slotId !== slotId || candidate.roomId !== room.value) {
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
        if (!roomId)
          return;
        if (parent.value === "__room_root__") {
          this.close(false);
          onSubmit({
            target: { kind: "room_root", slotId, roomId }
          });
          return;
        }
        const value = parent.value;
        const separator = value.indexOf(":");
        const kind = value.slice(0, separator);
        const id = value.slice(separator + 1);
        this.close(false);
        onSubmit({
          target: kind === "anchor" ? { kind: "anchor", id } : { kind: "entity", id },
          relation: relation.value
        });
      });
      submit.closest("form")?.querySelector(".sm-form-actions")?.appendChild(submit);
    }, () => {
      return;
    });
  }
}

// src/frontend/ui/popovers.ts
function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className)
    element.className = className;
  if (text !== undefined)
    element.textContent = text;
  return element;
}

class PopoverManager {
  layer;
  stage;
  openNode = null;
  constructor(layer, stage) {
    this.layer = layer;
    this.stage = stage;
    document.addEventListener("pointerdown", this.handleOutsidePointer, true);
    document.addEventListener("keydown", this.handleKeydown, true);
  }
  destroy() {
    document.removeEventListener("pointerdown", this.handleOutsidePointer, true);
    document.removeEventListener("keydown", this.handleKeydown, true);
    this.close();
  }
  close() {
    if (this.openNode) {
      this.openNode.remove();
      this.openNode = null;
    }
  }
  handleOutsidePointer = (event) => {
    if (!this.openNode)
      return;
    if (this.openNode.contains(event.target))
      return;
    this.close();
  };
  handleKeydown = (event) => {
    if (event.key === "Escape" && this.openNode) {
      event.preventDefault();
      event.stopPropagation();
      this.close();
    }
  };
  open(request) {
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
      if (item.meta)
        main.append(node("div", "sm-popover-meta", item.meta));
      row.appendChild(main);
      if (item.actions?.length) {
        const actions = node("div", "sm-popover-actions");
        for (const action of item.actions) {
          const actionButton = node("button", action.danger ? "sm-button sm-tiny sm-danger" : "sm-button sm-tiny", action.label);
          actionButton.type = "button";
          if (action.id)
            actionButton.dataset.action = action.id;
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
        const actionButton = node("button", action.danger ? "sm-button sm-tiny sm-danger" : "sm-button sm-tiny", action.label);
        actionButton.type = "button";
        if (action.id)
          actionButton.dataset.action = action.id;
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
    if (request.note)
      popover.append(node("div", "sm-popover-note", request.note));
    this.layer.appendChild(popover);
    const stageRect = this.stage.getBoundingClientRect();
    const width = popover.offsetWidth;
    const height = popover.offsetHeight;
    let left = request.x + 8;
    let top = request.y + 8;
    if (left + width > stageRect.width - 6)
      left = Math.max(6, request.x - width - 8);
    if (top + height > stageRect.height - 6)
      top = Math.max(6, request.y - height - 8);
    left = Math.max(4, Math.min(left, Math.max(4, stageRect.width - width - 4)));
    top = Math.max(4, Math.min(top, Math.max(4, stageRect.height - height - 4)));
    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
    this.openNode = popover;
    const firstAction = popover.querySelector(".sm-popover-actionbar button, .sm-popover-actions button, button");
    firstAction?.focus({ preventScroll: true });
  }
}

// src/frontend/canvas/liveMap.ts
function asRecord(value) {
  return value && typeof value === "object" ? value : null;
}
function normalizeFollowMode(value) {
  return value === "featured_npc" || value === "pov" || value === "free" ? value : null;
}
function readFollowCameraDefault(snapshot) {
  const record = asRecord(snapshot);
  const settings = asRecord(record?.settings);
  return normalizeFollowMode(record?.followCameraDefault) ?? normalizeFollowMode(settings?.followCameraDefault);
}
function normalizeTrace(value) {
  const record = asRecord(value);
  if (!record)
    return null;
  const reason = record.reason;
  const allowed = new Set(["physical_move", "scene_cut", "in_transit", "manual", "alias_match"]);
  const trace = {};
  if (typeof record.matchedAlias === "string" && record.matchedAlias.trim()) {
    trace.matchedAlias = record.matchedAlias.trim();
  }
  if (typeof record.confidence === "number" && Number.isFinite(record.confidence)) {
    trace.confidence = record.confidence;
  }
  if (typeof record.turnIndex === "number" && Number.isFinite(record.turnIndex)) {
    trace.turnIndex = Math.round(record.turnIndex);
  }
  if (typeof reason === "string" && allowed.has(reason)) {
    trace.reason = reason;
  }
  if (typeof record.sourceText === "string" && record.sourceText.trim()) {
    trace.sourceText = record.sourceText.trim().slice(0, 180);
  }
  return Object.keys(trace).length > 0 ? trace : null;
}
function readLastMoveTrace(snapshot) {
  if (!snapshot)
    return null;
  const record = asRecord(snapshot);
  const state = asRecord(record?.state);
  return normalizeTrace(record?.lastMoveTrace) ?? normalizeTrace(state?.lastMoveTrace) ?? normalizeTrace(asRecord(record?.lastSync)?.lastMoveTrace) ?? null;
}
function readEntityTrace(entity) {
  if (!entity)
    return null;
  return normalizeTrace(asRecord(entity)?.lastMoveTrace);
}
function normalizeInTransit(value) {
  const record = asRecord(value);
  if (!record)
    return null;
  if (typeof record.fromLocationId !== "string" || !record.fromLocationId)
    return null;
  const transit = { fromLocationId: record.fromLocationId };
  if (typeof record.toLocationId === "string" && record.toLocationId) {
    transit.toLocationId = record.toLocationId;
  }
  const mode = record.mode;
  if (mode === "train" || mode === "car" || mode === "elevator" || mode === "walk" || mode === "other") {
    transit.mode = mode;
  }
  if (typeof record.label === "string" && record.label.trim()) {
    transit.label = record.label.trim();
  }
  return transit;
}
function readAllInTransit(snapshot) {
  if (!snapshot)
    return [];
  const found = [];
  for (const entity of Object.values(snapshot.state.entities)) {
    const transit = normalizeInTransit(asRecord(entity)?.inTransit);
    if (transit)
      found.push({ ...transit, entityId: entity.id });
  }
  const state = asRecord(asRecord(snapshot)?.state);
  const map = asRecord(state?.inTransit);
  if (map) {
    for (const [entityId, value] of Object.entries(map)) {
      const transit = normalizeInTransit(value);
      if (transit && !found.some((item) => item.fromLocationId === transit.fromLocationId && item.entityId === entityId)) {
        found.push({ ...transit, entityId });
      }
    }
  }
  const shared = normalizeInTransit(asRecord(snapshot)?.inTransit);
  if (shared && found.length === 0)
    found.push(shared);
  return found;
}
function eligibleEntities(snapshot) {
  return Object.values(snapshot.state.entities).filter((entity) => !entity.archived && entity.tier === "main_ensemble" && (entity.kind === "character" || entity.kind === "persona"));
}
function resolveFeaturedEntity(snapshot, prefs = {}) {
  const characters = Object.values(snapshot.state.entities).filter((entity) => !entity.archived && entity.kind === "character");
  const main = characters.filter((entity) => entity.tier === "main_ensemble");
  const pool = main.length > 0 ? main : characters;
  const characterId = snapshot.actualChat?.characterId ?? null;
  if (characterId) {
    const match = pool.find((entity) => entity.characterId === characterId) ?? characters.find((entity) => entity.characterId === characterId);
    if (match)
      return match;
  }
  if (prefs.pinnedFeaturedEntityId) {
    const pinned = characters.find((entity) => entity.id === prefs.pinnedFeaturedEntityId);
    if (pinned)
      return pinned;
  }
  return [...pool].sort((a, b) => a.id.localeCompare(b.id))[0] ?? null;
}
function resolvePovEntity(snapshot, prefs = {}) {
  if (snapshot.settings?.trackPersona === false) {
    return null;
  }
  const personas = Object.values(snapshot.state.entities).filter((entity) => !entity.archived && entity.kind === "persona");
  if (prefs.pinnedPovEntityId) {
    const pinned = personas.find((entity) => entity.id === prefs.pinnedPovEntityId);
    if (pinned)
      return pinned;
  }
  if (personas.length === 1)
    return personas[0] ?? null;
  return null;
}
function entityRoomId(variant, state, entity) {
  let roomId = entity.roomId;
  let anchorId;
  let anchorLabel;
  let cursor = entity.parentId;
  const seen = new Set;
  while (cursor && !seen.has(cursor)) {
    seen.add(cursor);
    const anchor = variant?.anchors.find((candidate) => candidate.id === cursor);
    if (anchor) {
      anchorId = anchor.id;
      anchorLabel = anchor.label;
      if (!roomId)
        roomId = anchor.roomId;
      break;
    }
    const parent = state.entities[cursor];
    if (!parent)
      break;
    if (!roomId)
      roomId = parent.roomId;
    cursor = parent.parentId;
  }
  return { roomId, anchorId, anchorLabel };
}
function resolveTarget(snapshot, entity) {
  if (!entity || entity.archived || !entity.locationId)
    return null;
  const location = snapshot.world?.locations.find((candidate) => candidate.id === entity.locationId);
  if (!location)
    return null;
  const slotId = entity.slotId ?? location.slotId;
  const variant = slotId ? snapshot.variants[slotId] : undefined;
  const containment = entityRoomId(variant, snapshot.state, entity);
  const room = containment.roomId ? variant?.rooms.find((candidate) => candidate.id === containment.roomId) : undefined;
  const floor = room?.floor ?? 0;
  const roomId = containment.roomId;
  const key = [
    location.id,
    slotId ?? "",
    roomId ?? "",
    containment.anchorId ?? "",
    String(floor)
  ].join("|");
  return {
    entityId: entity.id,
    name: entity.name,
    kind: entity.kind === "persona" ? "persona" : "character",
    locationId: location.id,
    locationName: location.name,
    ...slotId ? { slotId } : {},
    ...roomId ? { roomId } : {},
    ...room ? { roomName: room.name } : {},
    ...containment.anchorId ? { anchorId: containment.anchorId } : {},
    ...containment.anchorLabel ? { anchorLabel: containment.anchorLabel } : {},
    floor,
    key
  };
}
function resolveFollowTarget(snapshot, mode, prefs = {}) {
  if (mode === "free")
    return null;
  const entity = mode === "pov" ? resolvePovEntity(snapshot, prefs) : resolveFeaturedEntity(snapshot, prefs);
  return entity ? resolveTarget(snapshot, entity) : null;
}
function locationPinStates(snapshot, visited, now = Date.now()) {
  const result = {};
  const backfill = snapshot.backfill;
  const activeGeneration = snapshot.generation?.active ?? [];
  for (const location of snapshot.world?.locations ?? []) {
    const hasInterior = Boolean(location.slotId && snapshot.variants[location.slotId]);
    let generating = false;
    let progress;
    const active = activeGeneration.find((item) => item.targetId === location.id || location.slotId !== undefined && item.targetId === location.slotId && /interior|variant/.test(item.action));
    if (active) {
      generating = true;
      const elapsed = Math.max(0, now - active.startedAt);
      progress = clamp012(0.08 + elapsed / 24000 * 0.86);
    }
    if (!generating && backfill && backfill.status === "running") {
      const queued = backfill.items.filter((item) => item.status === "queued" || item.status === "running");
      const index = queued.findIndex((item) => item.locationId === location.id);
      if (index >= 0) {
        generating = true;
        const total = Math.max(1, backfill.items.length);
        progress = clamp012((backfill.completed + index * 0.6 + 0.1) / total);
      }
    }
    if (generating) {
      result[location.id] = { state: "generating", label: "Generating", progress };
    } else if (!hasInterior) {
      result[location.id] = { state: "shell", label: "Shell — no interior" };
    } else if (visited.has(location.id)) {
      result[location.id] = { state: "explored", label: "Explored" };
    } else {
      result[location.id] = { state: "ready", label: "Interior ready" };
    }
  }
  return result;
}
function clamp012(value) {
  return Math.max(0, Math.min(1, value));
}
function floorStackLabel(z, name) {
  const lowered = (name ?? "").toLowerCase();
  if (/roof|rooftop|attic|terrace/.test(lowered))
    return "R";
  if (z < 0)
    return `B${Math.abs(z)}`;
  return `${z + 1}F`;
}
function pinColorFor(entityId) {
  const palette = ["#9eb0bf", "#a9bca7", "#c5b591", "#c08a78", "#a5a0c0"];
  let hash = 0;
  for (let index = 0;index < entityId.length; index += 1) {
    hash = hash * 31 + entityId.charCodeAt(index) >>> 0;
  }
  return palette[hash % palette.length] ?? palette[0];
}
function buildFloorStack(snapshot, variant, activeZ) {
  const floors = [...variant.floors].sort((a, b) => a.z - b.z).map((floor) => ({
    z: floor.z,
    label: floorStackLabel(floor.z, floor.name),
    name: floor.name,
    active: floor.z === activeZ,
    dots: []
  }));
  const byZ = new Map(floors.map((floor) => [floor.z, floor]));
  for (const entity of eligibleEntities(snapshot)) {
    if (entity.slotId !== variant.slotId)
      continue;
    const containment = entityRoomId(variant, snapshot.state, entity);
    const room = containment.roomId ? variant.rooms.find((candidate) => candidate.id === containment.roomId) : undefined;
    if (!room)
      continue;
    const floor = byZ.get(room.floor ?? 0);
    if (!floor)
      continue;
    floor.dots.push({
      entityId: entity.id,
      name: entity.name,
      kind: entity.kind === "persona" ? "persona" : "character",
      color: pinColorFor(entity.id)
    });
  }
  return { floors, activeZ };
}
function ghostTokens(snapshot, visibleIds, lastSeenTurn, currentTurn) {
  const tokens = [];
  for (const entity of eligibleEntities(snapshot)) {
    if (visibleIds.has(entity.id))
      continue;
    if (!entity.locationId)
      continue;
    const location = snapshot.world?.locations.find((candidate) => candidate.id === entity.locationId);
    if (!location)
      continue;
    const slotId = entity.slotId ?? location.slotId;
    const variant = slotId ? snapshot.variants[slotId] : undefined;
    const containment = entityRoomId(variant, snapshot.state, entity);
    const room = containment.roomId ? variant?.rooms.find((candidate) => candidate.id === containment.roomId) : undefined;
    const seen = lastSeenTurn[entity.id];
    const age = seen === undefined ? currentTurn : Math.max(0, currentTurn - seen);
    tokens.push({
      entityId: entity.id,
      name: entity.name,
      kind: entity.kind === "persona" ? "persona" : "character",
      locationId: location.id,
      locationName: location.name,
      ...room ? { roomName: room.name } : {},
      turnAge: currentTurn,
      age,
      ageLabel: age <= 0 ? "now" : `${age}t ago`
    });
  }
  return tokens.sort((a, b) => a.name.localeCompare(b.name));
}
function turnTick(prev, next, current) {
  let turn = current;
  const trace = readLastMoveTrace(next);
  if (trace?.turnIndex !== undefined && trace.turnIndex > turn)
    turn = trace.turnIndex;
  const before = prev?.lastSync ?? null;
  const after = next.lastSync ?? null;
  if (after && (!before || before.at !== after.at || before.messageId !== after.messageId || before.swipeId !== after.swipeId || before.contentHash !== after.contentHash)) {
    turn += 1;
  }
  return turn;
}
function initialFollowState(mode = "featured_npc") {
  return {
    mode,
    paused: false,
    target: null,
    trail: [],
    turn: 0,
    initialized: false,
    chatKey: null
  };
}
function chatKeyOf(snapshot) {
  return `${snapshot.chatId}|${snapshot.viewMode}|${snapshot.worldId ?? ""}`;
}
function causeOf(previous, next) {
  if (previous.locationId !== next.locationId)
    return "location";
  if (previous.floor !== next.floor)
    return "floor";
  return "room";
}
function reduceFollow(state, event, prefs = {}) {
  switch (event.type) {
    case "manual": {
      if (state.mode === "free" || state.paused)
        return { state, effects: [] };
      return { state: { ...state, paused: true }, effects: [{ type: "follow_changed" }] };
    }
    case "relock": {
      if (state.mode === "free")
        return { state, effects: [] };
      const target = resolveFollowTarget(event.snapshot, state.mode, prefs);
      const next = {
        ...state,
        paused: false,
        target: target ?? state.target,
        initialized: Boolean(target) || state.initialized
      };
      return {
        state: next,
        effects: target ? [{ type: "camera", target, cause: "focus" }] : []
      };
    }
    case "set_mode": {
      const target = resolveFollowTarget(event.snapshot, event.mode, prefs);
      const next = {
        ...state,
        mode: event.mode,
        paused: false,
        target,
        initialized: Boolean(target),
        trail: [],
        chatKey: chatKeyOf(event.snapshot)
      };
      return {
        state: next,
        effects: target ? [{ type: "camera", target, cause: "focus" }] : [{ type: "follow_changed" }]
      };
    }
    case "scene_cut": {
      return {
        state: {
          ...state,
          paused: false,
          target: null,
          trail: [],
          initialized: false,
          turn: 0
        },
        effects: []
      };
    }
    case "snapshot": {
      const { prev, next, now } = event;
      const key = chatKeyOf(next);
      if (!prev || chatKeyOf(prev) !== key) {
        const target = resolveFollowTarget(next, state.mode, prefs);
        return {
          state: {
            ...state,
            paused: false,
            target,
            initialized: Boolean(target),
            trail: [],
            turn: 0,
            chatKey: key
          },
          effects: []
        };
      }
      const current = state.chatKey === key ? state : { ...state, chatKey: key };
      const turn = turnTick(prev, next, state.turn);
      const target = resolveFollowTarget(next, state.mode, prefs);
      if (!target) {
        return { state: { ...current, target: null, turn }, effects: [] };
      }
      const previous = state.target;
      if (!previous || !state.initialized || previous.entityId !== target.entityId) {
        return {
          state: { ...current, target, initialized: true, turn },
          effects: []
        };
      }
      if (previous.key === target.key) {
        return {
          state: { ...current, target, turn },
          effects: []
        };
      }
      const trail = {
        entityId: target.entityId,
        entityName: target.name,
        fromKey: previous.key,
        toKey: target.key,
        fromLocationId: previous.locationId,
        toLocationId: target.locationId,
        fromLocationName: previous.locationName,
        fromRoomName: previous.roomName,
        toLocationName: target.locationName,
        toRoomName: target.roomName,
        floor: target.floor,
        turn,
        at: now
      };
      const nextTrail = [...current.trail, trail].slice(-3);
      return {
        state: { ...current, target, trail: nextTrail, turn },
        effects: current.paused || current.mode === "free" ? [{ type: "follow_changed" }] : [{ type: "camera", target, cause: causeOf(previous, target) }]
      };
    }
    default:
      return { state, effects: [] };
  }
}
function followPillLabel(state) {
  if (state.mode === "free" || !state.paused || !state.target)
    return null;
  return `Follow ${state.target.name}`;
}
function splitParty(snapshot, mode, prefs = {}) {
  if (mode === "free")
    return null;
  const pov = resolvePovEntity(snapshot, prefs);
  const featured = resolveFeaturedEntity(snapshot, prefs);
  if (!pov || !featured || pov.id === featured.id)
    return null;
  const povTarget = resolveTarget(snapshot, pov);
  const featuredTarget = resolveTarget(snapshot, featured);
  if (!povTarget || !featuredTarget)
    return null;
  if (povTarget.locationId === featuredTarget.locationId)
    return null;
  return {
    povName: pov.name,
    povLocationName: povTarget.locationName,
    featuredName: featured.name,
    featuredLocationName: featuredTarget.locationName,
    switchTo: mode === "pov" ? "featured_npc" : "pov"
  };
}
function traceReasonLabel(reason) {
  switch (reason) {
    case "physical_move":
      return "physical move";
    case "scene_cut":
      return "scene cut";
    case "in_transit":
      return "in transit";
    case "manual":
      return "manual";
    case "alias_match":
      return "alias match";
    default:
      return "routed";
  }
}
function formatMoveTrace(trace) {
  if (!trace)
    return null;
  const parts = [];
  if (trace.matchedAlias)
    parts.push(`alias “${trace.matchedAlias}”`);
  if (trace.confidence !== undefined)
    parts.push(trace.confidence.toFixed(2));
  if (trace.turnIndex !== undefined)
    parts.push(`turn ${trace.turnIndex}`);
  if (parts.length === 0) {
    return trace.reason ? traceReasonLabel(trace.reason) : null;
  }
  return parts.join(" · ");
}
function locationNameFor(snapshot, locationId) {
  if (!snapshot || !locationId)
    return null;
  return snapshot.world?.locations.find((location) => location.id === locationId)?.name ?? null;
}
function locationOccupants(snapshot, locationId) {
  return eligibleEntities(snapshot).filter((entity) => entity.locationId === locationId).sort((a, b) => a.name.localeCompare(b.name));
}
function roomOccupants(snapshot, slotId, roomId) {
  return eligibleEntities(snapshot).filter((entity) => entity.slotId === slotId && entity.roomId === roomId).sort((a, b) => a.name.localeCompare(b.name));
}
function buildQuickJumpItems(snapshot) {
  if (!snapshot?.world)
    return [];
  const items = [];
  const pinStates = locationPinStates(snapshot, new Set);
  for (const entity of eligibleEntities(snapshot)) {
    const target = resolveTarget(snapshot, entity);
    if (!target)
      continue;
    items.push({
      key: `character:${entity.id}`,
      kind: "character",
      label: entity.name,
      detail: `${entity.kind === "persona" ? "You" : "Character"} · ${target.locationName}${target.roomName ? ` · ${target.roomName}` : ""}`,
      keywords: [entity.name, target.locationName, target.roomName ?? "", entity.kind],
      entityId: entity.id,
      locationId: target.locationId,
      ...target.slotId ? { slotId: target.slotId } : {},
      ...target.roomId ? { roomId: target.roomId } : {},
      floor: target.floor
    });
  }
  for (const location of snapshot.world.locations) {
    const state = pinStates[location.id]?.label ?? "Place";
    items.push({
      key: `location:${location.id}`,
      kind: "location",
      label: location.name,
      detail: `Place · ${state}`,
      keywords: [location.name, location.category, location.kind ?? ""],
      locationId: location.id
    });
    items.push({
      key: `go_here:${location.id}`,
      kind: "go_here",
      label: `Go here — ${location.name}`,
      detail: "Prefill the chat composer (never sends)",
      keywords: [location.name, "go here", "travel", "move"],
      locationId: location.id
    });
  }
  const seenRooms = new Set;
  for (const [slotId, variant] of Object.entries(snapshot.variants)) {
    const location = snapshot.world.locations.find((candidate) => candidate.slotId === slotId);
    if (!location)
      continue;
    for (const room of variant.rooms) {
      const key = `room:${slotId}:${room.id}`;
      if (seenRooms.has(key))
        continue;
      seenRooms.add(key);
      const floorName = variant.floors.find((floor) => floor.z === (room.floor ?? 0))?.name ?? "";
      items.push({
        key,
        kind: "room",
        label: room.name,
        detail: `${location.name} · ${variant.name} · ${floorStackLabel(room.floor ?? 0, floorName)}`,
        keywords: [room.name, location.name, variant.name, floorName, room.role, room.id],
        locationId: location.id,
        slotId,
        roomId: room.id,
        floor: room.floor ?? 0
      });
    }
  }
  return items;
}
var QUICK_JUMP_ORDER = {
  character: 0,
  location: 1,
  room: 2,
  go_here: 3
};
function scoreQuickJump(item, query) {
  if (!query)
    return 1;
  const label = item.label.toLowerCase();
  const haystack = `${item.label} ${item.detail} ${item.keywords.join(" ")}`.toLowerCase();
  if (label.startsWith(query))
    return 4;
  if (label.includes(query))
    return 3;
  if (haystack.includes(query))
    return 2;
  const tokens = query.split(/\s+/).filter(Boolean);
  return tokens.length > 1 && tokens.every((token) => haystack.includes(token)) ? 1 : 0;
}
function filterQuickJumpItems(items, query, limit = 40) {
  const normalized = query.trim().toLowerCase();
  return items.map((item) => ({ item, score: scoreQuickJump(item, normalized) })).filter((entry) => entry.score > 0).sort((a, b) => {
    if (normalized) {
      if (b.score !== a.score)
        return b.score - a.score;
    }
    const order = QUICK_JUMP_ORDER[a.item.kind] - QUICK_JUMP_ORDER[b.item.kind];
    return order || a.item.label.localeCompare(b.item.label);
  }).slice(0, limit).map((entry) => entry.item);
}
function anchorActionLine(label, semanticTag) {
  const text = `${semanticTag} ${label}`.toLowerCase();
  const name = label.trim() || "it";
  if (/bed|bunk|cot\b|mattress/.test(text)) {
    return `*I settle onto the ${name} and let my shoulders drop.*`;
  }
  if (/desk|table|counter|workbench/.test(text)) {
    return `*I pull up to the ${name} and look over what's on it.*`;
  }
  if (/fridge|cupboard|pantry|shelf/.test(text)) {
    return `*I open the ${name} and see what's inside.*`;
  }
  if (/wardrobe|closet|dresser|chest|cabinet/.test(text)) {
    return `*I open the ${name} and check what's inside.*`;
  }
  if (/window/.test(text)) {
    return `*I step to the ${name} and look outside for a moment.*`;
  }
  if (/mirror|sink|bath|shower|tub/.test(text)) {
    return `*I stop by the ${name} and take a moment to freshen up.*`;
  }
  if (/door|gate/.test(text)) {
    return `*I move to the ${name} and listen for a moment.*`;
  }
  if (/sofa|couch|chair|bench|stool/.test(text)) {
    return `*I sink into the ${name} and take a breath.*`;
  }
  if (/plant|garden|flower/.test(text)) {
    return `*I pause by the ${name} and look it over.*`;
  }
  return `*I move over to the ${name} and take a closer look.*`;
}
function doorStateLabel2(door) {
  if (door.locked)
    return "locked";
  return door.state ?? "closed";
}
function buildInspectCard(snapshot, variant, location, roomId) {
  if (!snapshot || !variant || !location)
    return null;
  const room = variant.rooms.find((candidate) => candidate.id === roomId);
  if (!room)
    return null;
  const floorZ = room.floor ?? 0;
  const floorName = variant.floors.find((floor) => floor.z === floorZ)?.name;
  const exits = [];
  const seenRoomsForDoor = new Set;
  const addDoorExit = (door) => {
    const outside = door.exterior || door.bRoomId === "__exterior__";
    if (outside) {
      if (door.aRoomId !== room.id)
        return;
      exits.push({
        id: `door:${door.id}`,
        kind: "outside",
        label: `→ ${location.name}`,
        outside: true
      });
      return;
    }
    const otherId = door.aRoomId === room.id ? door.bRoomId : door.aRoomId;
    if (otherId === room.id)
      return;
    const other = variant.rooms.find((candidate) => candidate.id === otherId);
    if (!other)
      return;
    const key = `${other.id}:${doorStateLabel2(door)}`;
    if (seenRoomsForDoor.has(key))
      return;
    seenRoomsForDoor.add(key);
    const state = doorStateLabel2(door);
    exits.push({
      id: `door:${door.id}`,
      kind: "door",
      label: `→ ${other.name}${state !== "closed" ? ` · ${state}` : ""}`,
      targetRoomId: other.id,
      targetFloor: other.floor ?? 0
    });
  };
  for (const door of variant.doors) {
    if (door.aRoomId === room.id || door.bRoomId === room.id)
      addDoorExit(door);
  }
  const declaredOutside = variant.doors.some((door) => door.aRoomId === room.id && (door.exterior || door.bRoomId === "__exterior__"));
  if (!declaredOutside && (room.role === "entry" || /entrance|entry|foyer|porch/i.test(room.name))) {
    exits.push({
      id: `outside:${room.id}`,
      kind: "outside",
      label: `→ ${location.name}`,
      outside: true
    });
  }
  for (const link of room.links ?? []) {
    if (variant.doors.some((door) => door.aRoomId === room.id && door.bRoomId === link.to || door.bRoomId === room.id && door.aRoomId === link.to)) {
      continue;
    }
    const other = variant.rooms.find((candidate) => candidate.id === link.to);
    if (!other)
      continue;
    exits.push({
      id: `link:${room.id}:${link.to}`,
      kind: "link",
      label: `→ ${other.name}`,
      targetRoomId: other.id,
      targetFloor: other.floor ?? 0
    });
  }
  for (const stair of variant.stairs) {
    if (stair.fromRoomId !== room.id && stair.toRoomId !== room.id)
      continue;
    const otherId = stair.fromRoomId === room.id ? stair.toRoomId : stair.fromRoomId;
    const other = variant.rooms.find((candidate) => candidate.id === otherId);
    const otherZ = other?.floor ?? (stair.fromRoomId === room.id ? floorZ + 1 : floorZ - 1);
    const otherName = variant.floors.find((floor) => floor.z === otherZ)?.name;
    const kind = stair.kind === "stairs" ? "Stairs" : stair.kind === "ladder" ? "Ladder" : stair.kind === "elevator" ? "Elevator" : "Trapdoor";
    exits.push({
      id: `stair:${stair.id}`,
      kind: "stair",
      label: `→ ${kind} to ${floorStackLabel(otherZ, otherName)}`,
      targetRoomId: otherId,
      targetFloor: otherZ
    });
  }
  const occupants = roomOccupants(snapshot, variant.slotId, room.id).map((entity) => entity.name);
  const anchors = variant.anchors.filter((anchor) => anchor.roomId === room.id).map((anchor) => ({
    id: anchor.id,
    label: anchor.label,
    semanticTag: anchor.semanticTag,
    actionLine: anchorActionLine(anchor.label, anchor.semanticTag)
  }));
  return {
    roomId: room.id,
    roomName: room.name,
    floorLabel: floorStackLabel(floorZ, floorName),
    role: room.role,
    occupants,
    exits,
    anchors
  };
}
function transportFree(request) {
  const { requestId: _requestId, chatId: _chatId, baseRevision: _baseRevision, ...rest } = request;
  return rest;
}
function variantOfRequest(snapshot, request) {
  const slotId = typeof request.slotId === "string" ? request.slotId : undefined;
  const variantId = typeof request.variantId === "string" ? request.variantId : undefined;
  if (slotId) {
    const variant = snapshot.variants[slotId];
    if (variant)
      return variant;
  }
  if (variantId) {
    return Object.values(snapshot.variants).find((variant) => variant.id === variantId);
  }
  for (const slotId of Object.keys(snapshot.state.activeVariants)) {
    const active = snapshot.variants[slotId];
    if (active)
      return active;
  }
  return Object.values(snapshot.variants)[0];
}
function targetNameOf(snapshot, variant, target) {
  if (target.kind === "entity")
    return snapshot.state.entities[target.id]?.name ?? null;
  if (target.kind === "room")
    return variant?.rooms.find((room) => room.id === target.id)?.name ?? null;
  if (target.kind === "anchor")
    return variant?.anchors.find((anchor) => anchor.id === target.id)?.label ?? null;
  return null;
}
function entityBeforeTarget(snapshot, entity) {
  const variant = entity.slotId ? snapshot.variants[entity.slotId] : undefined;
  if (entity.parentId && variant?.anchors.some((anchor) => anchor.id === entity.parentId)) {
    return {
      target: { kind: "anchor", id: entity.parentId },
      ...entity.relation ? { relation: entity.relation } : {}
    };
  }
  if (entity.parentId && snapshot.state.entities[entity.parentId]) {
    return {
      target: { kind: "entity", id: entity.parentId },
      ...entity.relation ? { relation: entity.relation } : {}
    };
  }
  if (entity.roomId) {
    const slotId = entity.slotId ?? variant?.slotId;
    if (!slotId)
      return null;
    return {
      target: { kind: "room_root", slotId, roomId: entity.roomId },
      ...entity.relation ? { relation: entity.relation } : {}
    };
  }
  return null;
}
function buildHistoryEntry(snapshot, request, now = Date.now()) {
  const type = request.type;
  const redo = transportFree(request);
  switch (type) {
    case "update_room_offset": {
      const variant = variantOfRequest(snapshot, request);
      const roomId = typeof request.roomId === "string" ? request.roomId : null;
      const room = variant?.rooms.find((candidate) => candidate.id === roomId);
      if (!variant || !room || !roomId)
        return null;
      const before = room.manualLayoutOffset ?? { x: 0, y: 0 };
      return {
        label: "Move room",
        undo: {
          ...transportFree(request),
          offset: { x: before.x, y: before.y }
        },
        redo,
        at: now
      };
    }
    case "toggle_room_flag": {
      const flag = request.flag;
      const value = request.value;
      if (typeof flag !== "string" || typeof value !== "boolean")
        return null;
      return {
        label: `Toggle ${flag}`,
        undo: { ...transportFree(request), value: !value },
        redo,
        at: now
      };
    }
    case "set_door_state": {
      const variant = variantOfRequest(snapshot, request);
      const doorId = typeof request.doorId === "string" ? request.doorId : null;
      const door = variant?.doors.find((candidate) => candidate.id === doorId);
      if (!door || !doorId)
        return null;
      return {
        label: "Door state",
        undo: {
          ...transportFree(request),
          state: door.locked ? "locked" : door.state ?? "closed"
        },
        redo,
        at: now
      };
    }
    case "rename": {
      const target = request.target;
      if (!target?.id || !target.kind)
        return null;
      const variant = variantOfRequest(snapshot, request);
      const before = targetNameOf(snapshot, variant, { kind: target.kind, id: target.id });
      if (before === null)
        return null;
      return {
        label: `Rename ${target.kind}`,
        undo: { ...transportFree(request), name: before },
        redo,
        at: now
      };
    }
    case "set_tier": {
      const entityId = typeof request.entityId === "string" ? request.entityId : null;
      const entity = entityId ? snapshot.state.entities[entityId] : undefined;
      if (!entity || !entityId)
        return null;
      return {
        label: `Tier ${entity.name}`,
        undo: { ...transportFree(request), tier: entity.tier },
        redo,
        at: now
      };
    }
    case "set_anchor_contents": {
      const variant = variantOfRequest(snapshot, request);
      const anchorId = typeof request.anchorId === "string" ? request.anchorId : null;
      const anchor = variant?.anchors.find((candidate) => candidate.id === anchorId);
      if (!anchor || !anchorId)
        return null;
      return {
        label: "Anchor contents",
        undo: {
          ...transportFree(request),
          contents: [...anchor.contents ?? []]
        },
        redo,
        at: now
      };
    }
    case "switch_variant": {
      const slotId = typeof request.slotId === "string" ? request.slotId : null;
      if (!slotId)
        return null;
      const before = snapshot.state.activeVariants[slotId];
      if (!before || before === request.variantId)
        return null;
      return {
        label: "Switch layout",
        undo: { ...transportFree(request), variantId: before },
        redo,
        at: now
      };
    }
    case "move_entity": {
      const entityId = typeof request.entityId === "string" ? request.entityId : null;
      const entity = entityId ? snapshot.state.entities[entityId] : undefined;
      if (!entity || !entityId)
        return null;
      const before = entityBeforeTarget(snapshot, entity);
      if (!before)
        return null;
      return {
        label: `Move ${entity.name}`,
        undo: {
          ...transportFree(request),
          target: before.target,
          ...before.relation ? { relation: before.relation } : {}
        },
        redo,
        at: now
      };
    }
    default:
      return null;
  }
}
function pushHistory(stack, entry, limit = 50) {
  return [...stack, entry].slice(-limit);
}
function historyLabel(stack, prefix) {
  const top = stack[stack.length - 1];
  return top ? `${prefix}: ${top.label}` : prefix;
}
function roomForEntity(variant, snapshot, entity) {
  const containment = entityRoomId(variant, snapshot.state, entity);
  return containment.roomId ? variant.rooms.find((candidate) => candidate.id === containment.roomId) : undefined;
}
var SAVED_VIEW_MIN_ZOOM = 0.55;
var SAVED_VIEW_MAX_ZOOM = 5;
function savedCamera(value, fallback) {
  const record = asRecord(value);
  if (!record)
    return fallback;
  const x = record.x;
  const y = record.y;
  const zoom = record.zoom;
  if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y) || typeof zoom !== "number" || !Number.isFinite(zoom)) {
    return fallback;
  }
  return {
    x,
    y,
    zoom: Math.min(SAVED_VIEW_MAX_ZOOM, Math.max(SAVED_VIEW_MIN_ZOOM, zoom))
  };
}
function parseSavedMapView(raw) {
  if (typeof raw !== "string" || !raw)
    return null;
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const record = asRecord(parsed);
  if (!record || record.version !== 1)
    return null;
  if (record.view !== "macro" && record.view !== "interior")
    return null;
  const activeLocationId = typeof record.activeLocationId === "string" && record.activeLocationId ? record.activeLocationId : null;
  const activeZ = typeof record.activeZ === "number" && Number.isFinite(record.activeZ) ? Math.round(record.activeZ) : 0;
  return {
    version: 1,
    view: record.view,
    activeLocationId,
    activeZ,
    macroCamera: savedCamera(record.macroCamera, { x: 0.5, y: 0.5, zoom: 1 }),
    interiorCamera: savedCamera(record.interiorCamera, { x: 0, y: 0, zoom: 1 }),
    interiorMode: record.interiorMode === "plan" ? "plan" : "iso",
    floorMode: record.floorMode === "single" ? "single" : "stacked",
    viewAngle: record.viewAngle === "sw" ? "sw" : "se",
    followPaused: record.followPaused === true
  };
}

// src/frontend/ui/liveUi.ts
var FOLLOW_LABELS = {
  featured_npc: "Featured NPC",
  pov: "POV",
  free: "Free"
};
function node2(tag, className, text) {
  const element = document.createElement(tag);
  if (className)
    element.className = className;
  if (text !== undefined)
    element.textContent = text;
  return element;
}
function pressButton(label, action, title) {
  const button = node2("button", "sm-live-btn", label);
  button.type = "button";
  button.dataset.action = action;
  if (title)
    button.title = title;
  return button;
}

class LiveMapUi {
  callbacks;
  modePill;
  followBar;
  floorStack;
  ghostRail;
  inspectCard;
  tip;
  buildBar;
  archivePanel;
  paletteLayer;
  archiveButton;
  legendButton;
  legendPanel;
  modeButtons;
  followButtons;
  relockButton;
  splitPill;
  splitYou;
  splitNpc;
  transitBadge;
  floorStackTitle;
  floorStackList;
  ghostTitle;
  ghostList;
  inspectTitle;
  inspectMeta;
  inspectOccupants;
  inspectExits;
  inspectAnchors;
  inspectWhy;
  tipTitle;
  tipSubtitle;
  tipLines;
  undoButton;
  redoButton;
  archiveTitle;
  archiveBody;
  paletteInput;
  paletteList;
  paletteEmpty;
  paletteFooter;
  paletteItems = [];
  paletteResults = [];
  paletteIndex = 0;
  paletteOpen = false;
  paletteReturnFocus = null;
  archiveOpen = false;
  stage;
  constructor(stage, overlay, footer, callbacks) {
    this.callbacks = callbacks;
    this.stage = stage;
    this.modePill = node2("div", "sm-mode-pill");
    this.modePill.setAttribute("role", "group");
    this.modePill.setAttribute("aria-label", "Map mode");
    this.modePill.dataset.role = "mode-pill";
    this.modeButtons = {
      play: pressButton("Play", "modePlay", "Explore the map: exits, anchors and live presence."),
      build: pressButton("Build", "modeBuild", "Edit rooms, pins, layouts and undo/redo.")
    };
    for (const [mode, button] of Object.entries(this.modeButtons)) {
      button.dataset.mode = mode;
      button.addEventListener("click", () => this.callbacks.onMode(mode));
      this.modePill.appendChild(button);
    }
    overlay.appendChild(this.modePill);
    this.followBar = node2("div", "sm-follow-bar");
    this.followBar.dataset.role = "follow-bar";
    const followRow = node2("div", "sm-follow-row");
    const followLabel = node2("span", "sm-follow-label", "Follow");
    followRow.appendChild(followLabel);
    this.followButtons = {
      featured_npc: pressButton(FOLLOW_LABELS.featured_npc, "followFeatured"),
      pov: pressButton(FOLLOW_LABELS.pov, "followPov"),
      free: pressButton(FOLLOW_LABELS.free, "followFree")
    };
    for (const [mode, button] of Object.entries(this.followButtons)) {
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
    this.splitPill = node2("div", "sm-split-pill");
    this.splitPill.dataset.role = "split-party";
    this.splitPill.hidden = true;
    this.splitYou = pressButton("You", "splitYou");
    this.splitNpc = pressButton("NPC", "splitNpc");
    this.splitYou.addEventListener("click", () => this.callbacks.onSplitFlip());
    this.splitNpc.addEventListener("click", () => this.callbacks.onSplitFlip());
    this.splitPill.append(this.splitYou, node2("span", "sm-split-arrow", "↔"), this.splitNpc);
    this.followBar.appendChild(this.splitPill);
    this.transitBadge = node2("div", "sm-transit-badge");
    this.transitBadge.hidden = true;
    this.transitBadge.dataset.role = "in-transit";
    this.followBar.appendChild(this.transitBadge);
    overlay.appendChild(this.followBar);
    this.floorStack = node2("div", "sm-floor-stack");
    this.floorStack.dataset.role = "floor-stack";
    this.floorStack.hidden = true;
    this.floorStackTitle = node2("div", "sm-floor-stack-title", "Floors");
    this.floorStackList = node2("div", "sm-floor-stack-list");
    this.floorStack.append(this.floorStackTitle, this.floorStackList);
    overlay.appendChild(this.floorStack);
    this.ghostRail = node2("div", "sm-ghost-rail");
    this.ghostRail.dataset.role = "ghost-rail";
    this.ghostRail.hidden = true;
    this.ghostTitle = node2("div", "sm-ghost-title", "Last seen");
    this.ghostList = node2("div", "sm-ghost-list");
    this.ghostRail.append(this.ghostTitle, this.ghostList);
    overlay.appendChild(this.ghostRail);
    this.inspectCard = node2("section", "sm-inspect-card");
    this.inspectCard.dataset.role = "inspect-room";
    this.inspectCard.hidden = true;
    this.inspectCard.setAttribute("aria-label", "Room details");
    const inspectHead = node2("div", "sm-inspect-head");
    const inspectHeading = node2("div", "sm-inspect-heading");
    this.inspectTitle = node2("strong", "sm-inspect-title", "");
    this.inspectMeta = node2("span", "sm-inspect-meta", "");
    inspectHeading.append(this.inspectTitle, this.inspectMeta);
    const inspectClose = pressButton("Close", "inspectClose", "Close room details");
    inspectClose.classList.add("sm-inspect-close");
    inspectClose.addEventListener("click", () => this.callbacks.onInspectClose());
    inspectHead.append(inspectHeading, inspectClose);
    this.inspectOccupants = node2("div", "sm-inspect-occupants");
    const exitsLabel = node2("div", "sm-inspect-label", "Exits");
    this.inspectExits = node2("div", "sm-inspect-exits");
    const anchorsLabel = node2("div", "sm-inspect-label", "Anchor actions");
    this.inspectAnchors = node2("div", "sm-inspect-anchors");
    this.inspectWhy = node2("div", "sm-inspect-why");
    this.inspectWhy.hidden = true;
    this.inspectCard.append(inspectHead, this.inspectOccupants, exitsLabel, this.inspectExits, anchorsLabel, this.inspectAnchors, this.inspectWhy);
    overlay.appendChild(this.inspectCard);
    this.tip = node2("div", "sm-map-tip");
    this.tip.dataset.role = "map-tip";
    this.tip.hidden = true;
    this.tip.setAttribute("role", "tooltip");
    this.tipTitle = node2("div", "sm-map-tip-title");
    this.tipSubtitle = node2("div", "sm-map-tip-sub");
    this.tipLines = node2("div", "sm-map-tip-lines");
    this.tip.append(this.tipTitle, this.tipSubtitle, this.tipLines);
    overlay.appendChild(this.tip);
    this.buildBar = node2("div", "sm-buildbar");
    this.buildBar.dataset.role = "build-bar";
    this.buildBar.setAttribute("aria-label", "History and legend");
    this.undoButton = pressButton("Undo", "undo");
    this.redoButton = pressButton("Redo", "redo");
    this.undoButton.title = "Undo the last map edit (Ctrl+Z)";
    this.redoButton.title = "Redo the last map edit (Ctrl+Shift+Z)";
    this.undoButton.addEventListener("click", () => this.callbacks.onUndo());
    this.redoButton.addEventListener("click", () => this.callbacks.onRedo());
    const snap = node2("span", "sm-build-chip", "Grid snap · 1u");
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
    this.legendPanel = node2("div", "sm-legend-panel");
    this.legendPanel.id = "sm-legend-panel";
    this.legendPanel.hidden = true;
    this.legendPanel.setAttribute("aria-label", "Pin states");
    const legend = node2("span", "sm-pin-legend");
    legend.title = "Pin states use shape and icon, not colour alone.";
    legend.append(legendItem("explored", "✓", "Explored"), legendItem("ready", "▣", "Ready"), legendItem("shell", "○", "Shell"), legendItem("generating", "◌", "Generating"));
    this.legendPanel.append(legend);
    this.archiveButton = pressButton("Restore layouts…", "archive");
    this.archiveButton.title = "Browse and restore soft-archived layouts.";
    this.archiveButton.hidden = true;
    this.archiveButton.addEventListener("click", () => this.callbacks.onArchiveOpen());
    this.buildBar.append(node2("span", "sm-footer-label", "History"), this.undoButton, this.redoButton, snap, this.legendButton, this.archiveButton, this.legendPanel);
    footer.insertBefore(this.buildBar, footer.firstChild);
    this.archivePanel = node2("section", "sm-archive-panel");
    this.archivePanel.dataset.role = "archive-panel";
    this.archivePanel.hidden = true;
    this.archivePanel.setAttribute("aria-label", "Archived layouts");
    const archiveHead = node2("div", "sm-archive-head");
    this.archiveTitle = node2("strong", "", "Archived layouts");
    const archiveClose = pressButton("Close", "archiveClose", "Close archived layouts");
    archiveClose.classList.add("sm-inspect-close");
    archiveClose.addEventListener("click", () => this.callbacks.onArchiveClose());
    archiveHead.append(this.archiveTitle, archiveClose);
    this.archiveBody = node2("div", "sm-archive-body");
    this.archivePanel.append(archiveHead, this.archiveBody);
    overlay.appendChild(this.archivePanel);
    this.paletteLayer = node2("div", "sm-palette-layer");
    this.paletteLayer.dataset.role = "quick-jump";
    this.paletteLayer.hidden = true;
    const palette = node2("div", "sm-palette");
    palette.setAttribute("role", "dialog");
    palette.setAttribute("aria-modal", "true");
    palette.setAttribute("aria-label", "Quick jump");
    const paletteHead = node2("div", "sm-palette-head");
    this.paletteInput = node2("input", "sm-palette-input");
    this.paletteInput.type = "search";
    this.paletteInput.placeholder = "Jump to a character, place, or room…";
    this.paletteInput.setAttribute("aria-label", "Search characters, places and rooms");
    this.paletteInput.setAttribute("aria-controls", "sm-palette-results");
    this.paletteInput.autocomplete = "off";
    this.paletteInput.spellcheck = false;
    this.paletteInput.addEventListener("input", () => {
      this.paletteIndex = 0;
      this.renderPaletteResults();
    });
    this.paletteInput.addEventListener("keydown", (event) => this.onPaletteKey(event));
    paletteHead.appendChild(this.paletteInput);
    this.paletteList = node2("div", "sm-palette-list");
    this.paletteList.id = "sm-palette-results";
    this.paletteList.setAttribute("role", "listbox");
    this.paletteEmpty = node2("div", "sm-palette-empty", "No matches. Try a name or a room.");
    this.paletteFooter = node2("div", "sm-palette-footer", "↑↓ move · Enter jump · Esc close · Ctrl/⌘ K toggle");
    palette.append(paletteHead, this.paletteList, this.paletteEmpty, this.paletteFooter);
    this.paletteLayer.appendChild(palette);
    this.paletteLayer.addEventListener("pointerdown", (event) => {
      if (event.target === this.paletteLayer)
        this.closePalette();
    });
    this.paletteLayer.addEventListener("keydown", (event) => this.onPaletteLayerKey(event));
    overlay.appendChild(this.paletteLayer);
    this.renderFollow({
      mode: "featured_npc",
      canPov: true,
      pillLabel: null,
      split: null,
      transit: null
    });
    this.setMode("play");
    this.setHistory({ undoLabel: "Undo", redoLabel: "Redo", canUndo: false, canRedo: false });
    this.setArchivePanel({ open: false, loading: false, supported: false, entries: [] });
  }
  setMode(mode) {
    this.modePill.dataset.mode = mode;
    if (mode !== "build")
      this.closeLegend();
    for (const [candidate, button] of Object.entries(this.modeButtons)) {
      button.dataset.active = candidate === mode ? "true" : "false";
      button.setAttribute("aria-pressed", candidate === mode ? "true" : "false");
    }
  }
  renderFollow(view) {
    this.followBar.dataset.followMode = view.mode;
    for (const [mode, button] of Object.entries(this.followButtons)) {
      const active = mode === view.mode;
      button.dataset.active = active ? "true" : "false";
      button.setAttribute("aria-pressed", active ? "true" : "false");
      button.disabled = mode === "pov" && !view.canPov;
      button.title = mode === "pov" && !view.canPov ? "No persona is tracked for this chat (or persona tracking is off)." : mode === "featured_npc" ? "Follow the main character card in this chat." : mode === "pov" ? "Follow your persona." : "Stop auto-following; pan and zoom freely.";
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
      this.splitYou.setAttribute("aria-label", `Follow your persona at ${view.split.povLocationName}`);
      this.splitNpc.setAttribute("aria-label", `Follow ${view.split.featuredName} at ${view.split.featuredLocationName}`);
      this.splitPill.title = "You and the featured character are apart. Tap a side to switch.";
    }
    const transit = view.transit;
    this.transitBadge.hidden = !transit;
    if (transit) {
      const from = transit.fromName ?? transit.fromLocationId;
      const to = transit.toName ?? transit.toLocationId ?? "somewhere";
      const modeLabel = transit.mode && transit.mode !== "other" ? `${transit.mode} · ` : "";
      this.transitBadge.textContent = `In transit · ${modeLabel}${from} → ${to}${transit.label ? ` (${transit.label})` : ""}`;
      this.transitBadge.title = "A character is between places. The map keeps their last known location.";
    }
  }
  setFloorStack(stack) {
    this.floorStack.hidden = !stack || stack.floors.length === 0;
    if (!stack) {
      this.floorStackList.replaceChildren();
      return;
    }
    this.floorStackTitle.textContent = "Floors";
    this.floorStackList.replaceChildren();
    for (const floor of [...stack.floors].reverse()) {
      const row = node2("button", "sm-floor-row");
      row.type = "button";
      row.dataset.floor = String(floor.z);
      row.dataset.active = floor.active ? "true" : "false";
      row.title = `${floor.name}${floor.dots.length > 0 ? ` · ${floor.dots.map((dot) => dot.name).join(", ")}` : ""}`;
      row.setAttribute("aria-label", `Show ${floor.name}`);
      row.addEventListener("click", () => this.callbacks.onFloor(floor.z));
      const label = node2("span", "sm-floor-label", floor.label);
      const dots = node2("span", "sm-floor-dots");
      for (const dot of floor.dots) {
        const marker = node2("span", "sm-floor-dot");
        marker.style.setProperty("--sm-dot", dot.color);
        marker.title = dot.name;
        marker.dataset.entityId = dot.entityId;
        dots.appendChild(marker);
      }
      row.append(label, dots);
      this.floorStackList.appendChild(row);
    }
  }
  setGhosts(ghosts) {
    this.ghostRail.hidden = ghosts.length === 0;
    this.ghostList.replaceChildren();
    if (ghosts.length === 0)
      return;
    for (const ghost of ghosts) {
      const chip = node2("button", "sm-ghost-token");
      chip.type = "button";
      chip.dataset.entityId = ghost.entityId;
      chip.title = `${ghost.name} was last seen in ${ghost.locationName}${ghost.roomName ? ` · ${ghost.roomName}` : ""}`;
      chip.setAttribute("aria-label", `${ghost.name}, last seen ${ghost.ageLabel} in ${ghost.locationName}`);
      const avatar = node2("span", "sm-ghost-avatar", ghost.name.slice(0, 2).toUpperCase());
      avatar.style.setProperty("--sm-dot", dotColor(ghost.entityId));
      const copy = node2("span", "sm-ghost-copy");
      const name = node2("span", "sm-ghost-name", ghost.name);
      const age = node2("span", "sm-ghost-age", ghost.ageLabel);
      copy.append(name, age);
      chip.append(avatar, copy);
      chip.addEventListener("click", () => this.callbacks.onGhostClick(ghost.entityId));
      this.ghostList.appendChild(chip);
    }
  }
  setInspect(card, why) {
    this.inspectCard.hidden = !card;
    if (!card)
      return;
    this.inspectTitle.textContent = card.roomName;
    this.inspectMeta.textContent = `${card.floorLabel} · ${card.role}`;
    this.inspectOccupants.replaceChildren();
    if (card.occupants.length > 0) {
      this.inspectOccupants.append(node2("span", "sm-inspect-label", "Here"), node2("span", "sm-inspect-here", card.occupants.join(" · ")));
    }
    this.inspectExits.replaceChildren();
    if (card.exits.length === 0) {
      this.inspectExits.appendChild(node2("span", "sm-inspect-none", "No mapped exits yet"));
    }
    for (const exit of card.exits) {
      const pill = node2("button", "sm-exit-pill", exit.label);
      pill.type = "button";
      pill.dataset.exitKind = exit.kind;
      pill.title = exit.kind === "outside" ? "Step outside to the town map." : exit.targetFloor !== undefined ? `Go to this room on ${exit.targetFloor}` : "Go to this room";
      pill.addEventListener("click", () => this.callbacks.onInspectExit(exit));
      this.inspectExits.appendChild(pill);
    }
    this.inspectAnchors.replaceChildren();
    if (card.anchors.length === 0) {
      this.inspectAnchors.appendChild(node2("span", "sm-inspect-none", "Nothing to interact with here"));
    }
    for (const anchor of card.anchors) {
      const pill = node2("button", "sm-anchor-pill", anchor.label);
      pill.type = "button";
      pill.dataset.anchorId = anchor.id;
      pill.title = `Draft: ${anchor.actionLine}`;
      pill.addEventListener("click", () => this.callbacks.onInspectAnchor(anchor));
      this.inspectAnchors.appendChild(pill);
    }
    this.inspectWhy.hidden = !why;
    this.inspectWhy.textContent = why ?? "";
  }
  setTip(tip, x = 0, y = 0) {
    this.tip.hidden = !tip;
    if (!tip)
      return;
    this.tipTitle.textContent = tip.title;
    this.tipSubtitle.textContent = tip.subtitle ?? "";
    this.tipSubtitle.hidden = !tip.subtitle;
    this.tipLines.replaceChildren();
    for (const line of tip.lines)
      this.tipLines.appendChild(node2("div", "", line));
    const width = this.stage.clientWidth;
    const height = this.stage.clientHeight;
    const tipWidth = 240;
    const left = Math.max(8, Math.min(x + 14, Math.max(8, width - tipWidth - 8)));
    const top = Math.max(52, Math.min(y + 16, Math.max(52, height - 120)));
    this.tip.style.left = `${left}px`;
    this.tip.style.top = `${top}px`;
  }
  setHistory(view) {
    this.undoButton.textContent = view.undoLabel;
    this.redoButton.textContent = view.redoLabel;
    this.undoButton.disabled = !view.canUndo;
    this.redoButton.disabled = !view.canRedo;
  }
  toggleLegend() {
    const open = this.legendPanel.hidden;
    this.legendPanel.hidden = !open;
    this.legendButton.setAttribute("aria-expanded", open ? "true" : "false");
  }
  closeLegend() {
    if (this.legendPanel.hidden)
      return;
    this.legendPanel.hidden = true;
    this.legendButton.setAttribute("aria-expanded", "false");
  }
  setArchiveAvailable(available) {
    this.archiveButton.hidden = !available;
  }
  setArchivePanel(state) {
    this.archiveOpen = state.open;
    this.archivePanel.hidden = !state.open;
    if (!state.open)
      return;
    this.archiveBody.replaceChildren();
    if (state.loading) {
      this.archiveBody.appendChild(node2("div", "sm-archive-note", "Looking for archived layouts…"));
      return;
    }
    if (!state.supported) {
      this.archiveBody.appendChild(node2("div", "sm-archive-note", "This map build does not offer archived layouts yet."));
      return;
    }
    if (state.message) {
      this.archiveBody.appendChild(node2("div", "sm-archive-note", state.message));
    }
    if (state.entries.length === 0) {
      this.archiveBody.appendChild(node2("div", "sm-archive-note", "No archived layouts for this place."));
      return;
    }
    for (const entry of state.entries) {
      const row = node2("div", "sm-archive-item");
      const copy = node2("div", "sm-archive-copy");
      copy.appendChild(node2("strong", "", entry.name));
      if (entry.note)
        copy.appendChild(node2("span", "sm-archive-note", entry.note));
      const restore = pressButton("Restore", "restore");
      restore.dataset.variantId = entry.variantId;
      restore.dataset.archiveFile = entry.archiveFile;
      restore.addEventListener("click", () => this.callbacks.onRestore(entry));
      row.append(copy, restore);
      this.archiveBody.appendChild(row);
    }
  }
  setPaletteItems(items) {
    this.paletteItems = items;
    if (this.paletteOpen)
      this.renderPaletteResults();
  }
  isPaletteOpen() {
    return this.paletteOpen;
  }
  openPalette() {
    if (this.paletteOpen) {
      this.paletteInput.select();
      return;
    }
    this.paletteOpen = true;
    this.paletteReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.paletteIndex = 0;
    this.paletteInput.value = "";
    this.renderPaletteResults();
    this.paletteLayer.hidden = false;
    this.paletteInput.focus({ preventScroll: true });
  }
  closePalette() {
    if (!this.paletteOpen)
      return;
    this.paletteOpen = false;
    this.paletteLayer.hidden = true;
    const previous = this.paletteReturnFocus;
    this.paletteReturnFocus = null;
    if (previous && previous.isConnected)
      previous.focus({ preventScroll: true });
  }
  togglePalette() {
    if (this.paletteOpen)
      this.closePalette();
    else
      this.openPalette();
  }
  renderPaletteResults() {
    const query = this.paletteInput.value;
    this.paletteResults = filterQuickJumpItems(this.paletteItems, query);
    if (this.paletteIndex >= this.paletteResults.length) {
      this.paletteIndex = Math.max(0, this.paletteResults.length - 1);
    }
    this.paletteList.replaceChildren();
    this.paletteEmpty.hidden = this.paletteResults.length > 0;
    this.paletteResults.forEach((item, index) => {
      const row = node2("button", "sm-palette-row");
      row.type = "button";
      row.id = `sm-palette-option-${index}`;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", index === this.paletteIndex ? "true" : "false");
      row.dataset.index = String(index);
      row.dataset.active = index === this.paletteIndex ? "true" : "false";
      row.dataset.kind = item.kind;
      row.tabIndex = -1;
      const kind = node2("span", "sm-palette-kind", item.kind.replace("_", " "));
      const copy = node2("span", "sm-palette-copy");
      copy.appendChild(node2("span", "sm-palette-label", item.label));
      copy.appendChild(node2("span", "sm-palette-detail", item.detail));
      row.append(kind, copy);
      row.addEventListener("pointermove", () => {
        if (this.paletteIndex === index)
          return;
        this.paletteIndex = index;
        this.syncPaletteActive();
      });
      row.addEventListener("click", () => this.choosePalette(index));
      this.paletteList.appendChild(row);
    });
    this.syncPaletteActive();
  }
  syncPaletteActive() {
    const active = this.paletteResults[this.paletteIndex];
    if (active)
      this.paletteInput.setAttribute("aria-activedescendant", `sm-palette-option-${this.paletteIndex}`);
    else
      this.paletteInput.removeAttribute("aria-activedescendant");
    for (const row of Array.from(this.paletteList.children)) {
      const index = Number(row.dataset.index);
      const isActive = index === this.paletteIndex;
      row.setAttribute("aria-selected", isActive ? "true" : "false");
      row.dataset.active = isActive ? "true" : "false";
      if (isActive)
        row.scrollIntoView({ block: "nearest" });
    }
  }
  choosePalette(index) {
    const item = this.paletteResults[index];
    if (!item)
      return;
    this.closePalette();
    this.callbacks.onQuickJump(item);
  }
  onPaletteKey(event) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const count = this.paletteResults.length;
      if (count === 0)
        return;
      const delta = event.key === "ArrowDown" ? 1 : -1;
      this.paletteIndex = (this.paletteIndex + delta + count) % count;
      this.syncPaletteActive();
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      if (this.paletteResults.length === 0)
        return;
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
      event.preventDefault();
      this.paletteInput.focus({ preventScroll: true });
    }
  }
  onPaletteLayerKey(event) {
    if (event.key !== "Escape")
      return;
    event.preventDefault();
    event.stopPropagation();
    this.closePalette();
  }
  relayout() {
    const height = this.stage.clientHeight;
    this.followBar.dataset.compact = height < 420 ? "true" : "false";
    this.ghostRail.dataset.compact = height < 420 ? "true" : "false";
  }
  destroy() {
    for (const element of [
      this.modePill,
      this.followBar,
      this.floorStack,
      this.ghostRail,
      this.inspectCard,
      this.tip,
      this.archivePanel,
      this.paletteLayer
    ]) {
      element.remove();
    }
    this.buildBar.remove();
  }
}
function dotColor(entityId) {
  const palette = ["#9eb0bf", "#a9bca7", "#c5b591", "#c08a78", "#a5a0c0"];
  let hash = 0;
  for (let index = 0;index < entityId.length; index += 1) {
    hash = hash * 31 + entityId.charCodeAt(index) >>> 0;
  }
  return palette[hash % palette.length] ?? palette[0];
}
function legendItem(state, glyph, label) {
  const item = node2("span", "sm-legend-item");
  item.dataset.state = state;
  const swatch = node2("span", "sm-legend-swatch", glyph);
  swatch.setAttribute("aria-hidden", "true");
  item.append(swatch, node2("span", "sm-legend-copy", label));
  return item;
}

// src/frontend/canvas/controller.ts
var RELATION_ORDER = [
  "in",
  "on",
  "under",
  "behind",
  "beside",
  "leaning_on",
  "seated_at",
  "attached_to",
  "held_by"
];
var MACRO_MIN_ZOOM = 0.8;
var MACRO_MAX_ZOOM = 5;
var ISO_MIN_ZOOM = 0.55;
var ISO_MAX_ZOOM = 5;
var VIEW_STORAGE_PREFIX = "spindle_map.view.v1:";
var VIEW_PERSIST_DELAY_MS = 220;
var RPC_TIMEOUT_MS = 16000;
var LORE_RPC_TIMEOUT_MS = 30000;
var AI_RPC_TIMEOUT_MS = 90000;
var GENERATION_RPC_GRACE_MS = 30000;
var AI_MUTATION_TYPES = new Set([
  "sync_now",
  "switch_variant",
  "generate_world",
  "generate_location",
  "generate_interior",
  "generate_variant",
  "apply_interior_rework",
  "duplicate_variant"
]);
var GENERATION_PROGRESS_LABELS = {
  generate_world: "Building the world…",
  generate_location: "Adding the location…",
  generate_interior: "Building the interior…",
  generate_variant: "Building a new layout…",
  preview_interior_rework: "Preparing the rework report…",
  apply_interior_rework: "Applying the interior rework…"
};
var IN_FLIGHT_LABELS = {
  ...GENERATION_PROGRESS_LABELS,
  sync_now: "Reading the last turn…",
  switch_variant: "Switching the layout…",
  duplicate_variant: "Duplicating the layout…",
  copy_variant: "Copying the layout…",
  apply_interior_rework: "Applying the interior rework…",
  delete_world: "Deleting the world…",
  attach_world: "Attaching the world…"
};
var PROGRESS_SHOW_DELAY_MS = 220;
var GENERATION_MUTATION_TYPES = new Set([
  "generate_world",
  "generate_location",
  "generate_interior",
  "generate_variant",
  "apply_interior_rework"
]);
var REFRESH_DEBOUNCE_MS = 140;
var SURFACE_PREFERENCE_KEY = "spindle_map.surface.v1";
var WORLD_BRIEF_EXAMPLES = [
  {
    label: "Harbor town",
    text: "A compact modern harbor town with a market street, a rail stop, a riverside park, and a quiet residential lane of small homes."
  },
  {
    label: "Castle town",
    text: "A walled medieval castle town with a royal keep, a market square, guild streets, a temple, and hillside manors."
  },
  {
    label: "Fan quarter",
    text: "A modern seaside entertainment quarter with a corporate HQ, live arena, soundstages, merch arcade, late-night food alley, talent dorms, and a river promenade."
  }
];
var LOCATION_BRIEF_EXAMPLES = [
  {
    label: "Noodle bar",
    text: "A cramped late-night noodle bar under a rail arch: counter seats, a tiny kitchen, a storeroom, and one private booth."
  },
  {
    label: "Hilltop manor",
    text: "A gated hilltop manor with a gatehouse, entrance hall, drawing room, kitchen, service wing, three bedrooms, and a garden terrace."
  },
  {
    label: "Fan arcade",
    text: "A bright merch arcade with a main shop floor, limited-edition counter, stockroom, cafe nook, and a back room for signing events."
  },
  {
    label: "Open park",
    text: "An open city park with an entry gate, a tree-lined promenade, a great lawn, a reflecting pond, a small pavilion, a kiosk, restrooms, and a ranger shed; one ground level with open outdoor zones and no stairs."
  },
  {
    label: "Rail hub",
    text: "A central rail transit hub with a headhouse, ticket hall, fare gates, platforms and tracks, waiting area, signal control, restrooms, and a service core."
  },
  {
    label: "Concert hall",
    text: "A massive concert hall with a grand foyer, auditorium stalls and stage, mezzanine, upper balconies, VIP salon, fly tower, dressing rooms, control room, and separate public and backstage stairs."
  },
  {
    label: "Arena",
    text: "A monumental city arena with a main bowl, ring concourses, lower and upper stands, VIP suites, press boxes, loading dock, and separate public and backstage stairs."
  },
  {
    label: "Harbor ferry terminal",
    text: "A harbor ferry terminal with a ticket hall, fare gates, three covered piers, a marine tower, waiting lounge, harbor cafe, restrooms, and a gear shed."
  }
];
var LOCATION_PLACE_TYPE_OPTIONS = [
  { value: "auto", label: "Auto (from brief)" },
  { value: "shop", label: "Shop / Cafe / Dining" },
  { value: "residential", label: "Residential" },
  { value: "civic", label: "Civic / School / Hall" },
  { value: "arena", label: "Arena / Concert Hall" },
  { value: "transit", label: "Transit Hub / Station" },
  { value: "park", label: "Open Park / Plaza" },
  { value: "waterfront", label: "Waterfront / Landmark" }
];
var LOCATION_SCALE_OPTIONS = [
  { value: "auto", label: "Auto" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
  { value: "monumental", label: "Monumental" }
];
var INTERIOR_PLACE_TYPE_OPTIONS = [
  { value: "auto", label: "Auto (from map + brief)" },
  ...LOCATION_PLACE_TYPE_OPTIONS.filter((option) => option.value !== "auto")
];
var INTERIOR_SIZE_OPTIONS = [
  { value: "auto", label: "Auto (standard unless small & quick)" },
  { value: "standard", label: "Standard" },
  { value: "landmark", label: "Landmark / monumental" },
  { value: "quick", label: "Quick (never collapses protected programs)" }
];
var QUICK_INTERIOR_KINDS = new Set([
  "shop",
  "cafe",
  "diner",
  "salon",
  "market",
  "nightlife",
  "commercial",
  "house"
]);
function isQuickInteriorEligible(location) {
  if (location.isLandmark)
    return false;
  if (location.scale === "large" || location.scale === "monumental")
    return false;
  const kind = String(location.kind ?? "");
  if (kind)
    return QUICK_INTERIOR_KINDS.has(kind);
  return location.category === "commercial" && !kind || location.category === "residential" && !kind;
}
var LOCATION_PLACEHOLDERS = {
  auto: "A narrow night market under a rail bridge, with a hidden back room…",
  shop: "A narrow night market under a rail bridge, with a hidden back room…",
  residential: "A compact hillside family home with a garden terrace and two bedrooms…",
  civic: "A modern municipal museum with a sculpture atrium, galleries and an archive…",
  arena: "A massive concert hall with a ground-floor concourse and upper balconies…",
  transit: "A harbor ferry terminal with three covered piers and a waiting lounge…",
  park: "An open park with an entry gate, promenade, great lawn, pond, pavilion and ranger shed…",
  waterfront: "A waterfront boardwalk with finger piers and a small harbor cafe…"
};
var LOCATION_EXAMPLES_BY_PLACE_TYPE = {
  auto: LOCATION_BRIEF_EXAMPLES,
  shop: LOCATION_BRIEF_EXAMPLES.filter((example) => ["Noodle bar", "Fan arcade"].includes(example.label)),
  residential: LOCATION_BRIEF_EXAMPLES.filter((example) => ["Hilltop manor"].includes(example.label)),
  civic: [
    {
      label: "City museum",
      text: "A modern municipal museum with a sculpture atrium, three galleries, an archive, a gift shop, restrooms, and a loading bay."
    },
    {
      label: "Public library",
      text: "A city library with a reading hall, book stacks, study rooms, a service desk, archive, restrooms, and a staff office."
    }
  ],
  arena: LOCATION_BRIEF_EXAMPLES.filter((example) => ["Concert hall", "Arena"].includes(example.label)),
  transit: LOCATION_BRIEF_EXAMPLES.filter((example) => ["Rail hub", "Harbor ferry terminal"].includes(example.label)),
  park: LOCATION_BRIEF_EXAMPLES.filter((example) => example.label === "Open park"),
  waterfront: [
    {
      label: "Boardwalk",
      text: "A harbor waterfront with a boardwalk promenade, two finger piers, a ticket kiosk, a harbor cafe, restrooms, and a gear shed; one open level and no stairs."
    },
    {
      label: "Span bridge",
      text: "A stone span bridge over a river with west and east abutments, a mid-span viewing bay, and a small tollhouse; one open level, no lawn or pond defaults."
    }
  ]
};
var VARIANT_BRIEF_EXAMPLES = [
  {
    label: "Upstairs flat",
    text: "A compact upstairs flat with a narrow stair, one open living/kitchen room, a bedroom and a bathroom; keep it under six rooms."
  },
  {
    label: "Manor layout",
    text: "A grand manor layout with a proper entry hall, separate drawing room, dining room, kitchen and service corridor, plus four private bedrooms on the upper floor."
  },
  {
    label: "Backstage level",
    text: "A backstage level with a green room, two dressing rooms, a control room, a props store, and a direct stage door."
  }
];
function interiorBriefExamples(location) {
  const kind = location.kind ?? (location.category === "residential" ? "house" : location.category === "commercial" ? "commercial" : location.category === "civic" ? "civic" : location.category === "industrial" ? "industrial" : location.category === "leisure" ? "lounge" : location.category === "transit" ? "station" : location.category === "park" ? "park" : "other");
  switch (kind) {
    case "hq_tower":
    case "office":
      return [
        {
          label: "Flagship lobby",
          text: "A flagship lobby with reception, a security desk, two working floors, a small merch counter, a staff kitchenette, and a service corridor."
        },
        {
          label: "Studio floor",
          text: "A creative studio floor with an open production room, two meeting rooms, a voice booth, an edit suite, a kitchenette, and a quiet terrace."
        }
      ];
    case "arena":
    case "dome":
    case "concert_hall":
      return [
        {
          label: "Show night",
          text: "An arena interior with a ticket foyer, main concourse, stage floor, two green rooms, a control room, and a loading tunnel."
        },
        {
          label: "Monumental venue",
          text: "A monumental venue with a main bowl or auditorium stalls hero space, ring concourses, upper stands or balcony, VIP suites, fly tower, production control, loading dock, and separate public and backstage stairs."
        },
        {
          label: "Backstage",
          text: "A backstage corridor with a stage door, two dressing rooms, a green room, props storage, a control booth, and a narrow passage to the floor."
        }
      ];
    case "studio":
      return [
        {
          label: "Soundstage",
          text: "A production building with a soundstage, control room, two dressing rooms, a loading bay, props storage, and a crew lounge."
        },
        {
          label: "Mocap floor",
          text: "A motion-capture studio with a padded capture volume, a control room, a calibration room, a warm-up room, storage, and a small reception nook."
        }
      ];
    case "estate_compound":
      return [
        {
          label: "Gated manor",
          text: "A walled manor with a gatehouse, entrance hall, drawing room, dining room, kitchen and service wing, plus three private bedrooms above."
        },
        {
          label: "Family wing",
          text: "A private family wing with a morning room, a study, two bedrooms, a dressing room, a bath and a narrow service stair."
        }
      ];
    case "station":
    case "transit_hub":
      return [
        {
          label: "Ticket hall",
          text: "A station interior with a ticket hall, waiting room, platform passage, staff office, small kiosk, and service rooms."
        },
        {
          label: "Rail hub",
          text: "A rail transit hub with a headhouse and ticket hall, fare gates, two platform halls with tracks, waiting and customer service, signal control, restrooms, crew room, and a service core."
        },
        {
          label: "Ferry terminal",
          text: "A ferry terminal with a ticket hall, fare gates, covered piers, a marine tower, waiting lounge, harbor cafe, restrooms, and a gear shed."
        }
      ];
    case "hotel":
    case "apartments":
    case "dorm":
      return [
        {
          label: "Guest floor",
          text: "A guest floor with a lift lobby, four compact bedrooms with baths, a shared kitchenette, a laundry nook, and an end-of-hall lounge."
        }
      ];
    case "cafe":
    case "shop":
    case "commercial":
    case "market":
    case "nightlife":
      return [
        {
          label: "Shop floor",
          text: "A cozy shop interior with a sales floor, counter, stockroom, small seating corner, and a back office."
        },
        {
          label: "Late-night counter",
          text: "A narrow late-night alley counter with four stools, a tiny kitchen, a storeroom, a washroom, and a staff nook."
        }
      ];
    case "lounge":
      return [
        {
          label: "Lounge",
          text: "A lounge interior with a main sitting room, a small bar, a private booth, a kitchenette, and a storage room."
        },
        {
          label: "Event night",
          text: "An event-night lounge with a small stage, a standing area, a bar, two quiet booths, a green room, and a service corridor."
        }
      ];
    case "civic":
    case "school":
      return [
        {
          label: "Museum",
          text: "A municipal museum with a sculpture atrium, two galleries, an archive, a gift shop, restrooms, staff office, and a loading bay."
        },
        {
          label: "Library",
          text: "A public library with a reading hall, book stacks, two study rooms, a service desk/archive, restrooms, and a staff office."
        },
        {
          label: "After-hours floor",
          text: "A quiet school floor with a classroom, a staff room, a supply closet, a music room, and a short corridor of lockers."
        }
      ];
    case "house":
      return [
        {
          label: "Family home",
          text: "A compact family home with a front hall, living room, kitchen, two bedrooms, a bathroom, and a small utility room."
        },
        {
          label: "Tiny apartment",
          text: "A tiny apartment with one shared living/kitchen room, a bedroom, a bathroom, and a deep storage closet."
        }
      ];
    case "park":
      return [
        {
          label: "Open grounds",
          text: "An open park with an entry gate and forecourt, a main promenade, a great lawn, a pond, a pavilion stage, a kiosk, restrooms, and a ranger shed; one ground level with outdoor zones and no stairs."
        },
        {
          label: "Visitor pavilion",
          text: "A small visitor pavilion pod with an information desk, an exhibition room, a cafe counter, restrooms, and a maintenance room."
        }
      ];
    case "plaza":
      return [
        {
          label: "Civic square",
          text: "An open civic plaza with a hardscape stone square, a central fountain, a perimeter arcade, a cafe terrace, market stalls, restrooms, and a utility alcove; one open level with no stairs."
        }
      ];
    case "waterfront":
      return [
        {
          label: "Harbor boardwalk",
          text: "A harbor waterfront with an open shoreline and basin, a boardwalk promenade, finger piers, a ticket kiosk, a harbor cafe, restrooms, and a gear shed; one open level with no stairs."
        }
      ];
    case "landmark":
      return [
        {
          label: "Open monument",
          text: "An open landmark plaza with a forecourt, a raised stone monument plinth, a reflecting basin, and an info kiosk; one open level with no stairs."
        },
        {
          label: "Climbable tower",
          text: "A climbable landmark tower with entry and tickets, a mid-tower gallery, an observation deck, a keeper store, and a public stair and elevator between floors."
        }
      ];
    case "bridge":
      return [
        {
          label: "Span bridge",
          text: "A linear span bridge over a river with a bridge deck, west and east abutments, a mid-span viewing bay, and an optional tollhouse pod; one open level with no stairs and no lawn or pond defaults."
        },
        {
          label: "Bridge house",
          text: "A small bridge control house with a watch room, a maintenance bay, a tool store, a break room, and a stair to the walkway."
        }
      ];
    case "industrial":
      return [
        {
          label: "Workshop",
          text: "A workshop building with a loading bay, a machine floor, a parts cage, a foreman's office, and a small break room."
        }
      ];
    default:
      return [
        {
          label: "First layout",
          text: "A believable first interior with an entrance, two or three working rooms, a small service room, and a place for personal details."
        }
      ];
  }
}
function hitKey(hit) {
  if (!hit)
    return "";
  return `${hit.kind}:${hit.id}`;
}
function selectionKey(selection) {
  return selection ? `${selection.kind}:${selection.id}` : "";
}
function archiveEntriesFromMessage(message, slotId) {
  const record = message && typeof message === "object" ? message : null;
  if (!record)
    return [];
  const rawLists = [];
  const pushArchivedValue = (value, depth = 0) => {
    if (depth > 4 || value === null || value === undefined)
      return;
    if (Array.isArray(value)) {
      for (const entry of value)
        pushArchivedValue(entry, depth + 1);
      return;
    }
    if (typeof value !== "object")
      return;
    const object = value;
    if (typeof object.variantId === "string" || typeof object.id === "string") {
      rawLists.push(object);
      return;
    }
    for (const nested of Object.values(object))
      pushArchivedValue(nested, depth + 1);
  };
  for (const source of [record, record.snapshot, record.data, record.result]) {
    if (!source || typeof source !== "object")
      continue;
    const container = source;
    for (const key of ["archivedVariants", "archived_variants", "archived", "archive"]) {
      if (key in container)
        pushArchivedValue(container[key]);
    }
    for (const key of ["variants", "items"]) {
      const value = container[key];
      if (Array.isArray(value))
        rawLists.push(...value);
    }
  }
  const entries = [];
  const seen = new Set;
  for (const raw of rawLists) {
    if (!raw || typeof raw !== "object")
      continue;
    const item = raw;
    const variantId = typeof item.variantId === "string" ? item.variantId : typeof item.id === "string" ? item.id : null;
    const archiveFile = typeof item.archiveFile === "string" ? item.archiveFile : typeof item.file === "string" ? item.file : null;
    if (!variantId || !archiveFile || seen.has(variantId))
      continue;
    const itemSlot = typeof item.slotId === "string" ? item.slotId : undefined;
    if (slotId && itemSlot && itemSlot !== slotId)
      continue;
    seen.add(variantId);
    const name = typeof item.name === "string" ? item.name : typeof item.label === "string" ? item.label : variantId;
    const noteParts = [];
    const archivedAt = typeof item.archivedAt === "number" ? item.archivedAt : typeof item.updatedAt === "number" ? item.updatedAt : undefined;
    if (typeof archivedAt === "number") {
      noteParts.push(new Date(archivedAt).toLocaleDateString());
    }
    if (typeof item.summary === "string" && item.summary.trim()) {
      noteParts.push(item.summary.trim().slice(0, 70));
    } else if (typeof item.description === "string" && item.description.trim()) {
      noteParts.push(item.description.trim().slice(0, 70));
    }
    entries.push({
      variantId,
      archiveFile,
      name,
      ...itemSlot ? { slotId: itemSlot } : {},
      ...noteParts.length > 0 ? { note: noteParts.join(" · ") } : {}
    });
  }
  return entries;
}

class SpindleMapController {
  ctx;
  tab;
  shell;
  macroRenderer = new MacroRenderer;
  popovers;
  sheets;
  snapshot = null;
  hostChatId = null;
  demoRequested = false;
  syncEpoch = 0;
  requestSeq = 0;
  pending = new Map;
  hostSubscribers = new Set;
  goHereListeners = new Set;
  hostApi = null;
  refreshTimer = null;
  pendingRefresh = null;
  pendingInteriorLocationId = null;
  visible = false;
  drawerOpen = false;
  drawerTabActive = false;
  drawerSuppressedForFloat = false;
  floatCloseGuardUntil = 0;
  activeSurface = null;
  surfacePreference = "drawer";
  floatWidget = null;
  floatWidgetDestroyed = false;
  documentHidden = document.hidden;
  dirty = true;
  raf = null;
  view = "macro";
  activeLocationId = null;
  activeSlotId = null;
  activeVariantId = null;
  activeZ = 0;
  floorMode = "stacked";
  interiorMode = "iso";
  viewAngle = "se";
  labelsMode = "auto";
  moveTrail = null;
  pendingMoveTrail = null;
  undoStrip = null;
  undoMove = null;
  generationTimer = null;
  generationShowTimer = 0;
  generationStartedAt = 0;
  activePointers = new Map;
  pinch = null;
  gestureConsumed = false;
  pointerType = "mouse";
  macroCamera = { x: 0.5, y: 0.5, zoom: 1 };
  interiorCamera = { x: 0, y: 0, zoom: 1 };
  interiorLayout = null;
  interiorVariantSignature = "";
  interiorVariantId = null;
  interiorSlotId = null;
  floorBarKey = "";
  macroHits = [];
  isoHits = [];
  hoverMacroId = null;
  hoverMacroRoadId = null;
  hoverIso = null;
  selection = null;
  reparentMode = false;
  drag = null;
  pan = null;
  roomDrag = null;
  layoutMode = false;
  layoutPreviewVariant = null;
  pointer = null;
  focusEntityId = null;
  mapMode = "play";
  follow = initialFollowState();
  followPrefs = {};
  visited = new Set;
  lastSeenTurn = {};
  pinStates = {};
  inspectedRoomId = null;
  historyUndo = [];
  historyRedo = [];
  archiveSupported = false;
  archiveProbed = false;
  archiveProbeInFlight = false;
  archiveOpen = false;
  archiveLoading = false;
  archiveEntries = [];
  archiveMessage;
  cameraTween = null;
  cameraTweenRaf = null;
  wheelMomentum = { vx: 0, vy: 0, raf: null, lastWheelAt: 0 };
  viewSwitchedAt = 0;
  liveUi;
  viewPersistTimer = null;
  lastPersistedView = "";
  settingsOpen = false;
  settingsDraft = null;
  settingsSignature = "";
  settingsDirty = false;
  mountHandles = [];
  frontendConnections = null;
  frontendConnectionsLoaded = false;
  flagBarKey = "";
  lastSyncSummary = "";
  moreMenuOpen = false;
  drawCount = 0;
  scheduledCount = 0;
  hiddenSkips = 0;
  surfaceEvents = [];
  destroyed = false;
  cleanup = [];
  debug;
  resizeObserver = null;
  constructor(ctx, tab, styleText) {
    this.ctx = ctx;
    this.tab = tab;
    try {
      const stored = window.localStorage.getItem(SURFACE_PREFERENCE_KEY);
      if (stored === "float" || stored === "drawer")
        this.surfacePreference = stored;
    } catch {}
    try {
      const storedMode = window.localStorage.getItem("spindle_map.viewmode.v1");
      if (storedMode === "plan" || storedMode === "iso")
        this.interiorMode = storedMode;
      const storedLabels = window.localStorage.getItem("spindle_map.labels.v1");
      if (storedLabels === "auto" || storedLabels === "all" || storedLabels === "off") {
        this.labelsMode = storedLabels;
      }
    } catch {}
    this.shell = buildDrawerShell(tab.root, styleText);
    this.popovers = new PopoverManager(this.shell.popoverLayer, this.shell.stage);
    this.sheets = new SheetManager(this.shell.sheetLayer);
    this.liveUi = new LiveMapUi(this.shell.stage, this.shell.overlay, this.shell.footer, {
      onMode: (mode) => this.setMapMode(mode),
      onFollowMode: (mode) => this.changeFollowMode(mode),
      onRelock: () => this.relockFollow(),
      onSplitFlip: () => this.flipSplitParty(),
      onFloor: (z) => this.setActiveFloor(z),
      onGhostClick: (entityId) => this.quickJumpToEntity(entityId),
      onInspectExit: (exit) => this.handleInspectExit(exit),
      onInspectAnchor: (anchor) => this.handleInspectAnchor(anchor),
      onInspectClose: () => this.closeInspect(),
      onQuickJump: (item) => this.handleQuickJump(item),
      onUndo: () => this.undoEdit(),
      onRedo: () => this.redoEdit(),
      onArchiveOpen: () => this.openArchive(),
      onArchiveClose: () => this.closeArchive(),
      onRestore: (entry) => void this.restoreArchiveEntry(entry)
    });
    this.shell.root.dataset.mode = this.mapMode;
    this.liveUi.setMode(this.mapMode);
    this.hostChatId = this.ctx.getActiveChat().chatId;
    this.debug = {
      getDrawCounts: () => ({
        drawn: this.drawCount,
        scheduled: this.scheduledCount,
        hiddenSkips: this.hiddenSkips,
        rafPending: this.raf !== null,
        visible: this.visible,
        dirty: this.dirty,
        view: this.view,
        chatId: this.snapshot?.chatId ?? null,
        revision: this.snapshot?.revision ?? null,
        surface: this.activeSurface,
        floatVisible: this.floatWidget?.isVisible() ?? false
      }),
      resetDrawCounts: () => {
        this.drawCount = 0;
        this.scheduledCount = 0;
        this.hiddenSkips = 0;
      },
      requestRender: () => this.requestRender(),
      getHits: () => this.view === "macro" ? this.macroHits.map((hit) => ({
        kind: hit.kind,
        id: hit.id,
        x: hit.x,
        y: hit.y,
        radius: hit.radius
      })) : this.isoHits.map((hit) => ({
        kind: hit.kind,
        id: hit.id,
        x: hit.kind === "room" ? hit.polygon.reduce((sum, point) => sum + point.x, 0) / Math.max(1, hit.polygon.length) : "x" in hit ? hit.x : undefined,
        y: hit.kind === "room" ? hit.polygon.reduce((sum, point) => sum + point.y, 0) / Math.max(1, hit.polygon.length) : "y" in hit ? hit.y : undefined,
        radius: "radius" in hit ? hit.radius : undefined,
        entityIds: "entityIds" in hit ? hit.entityIds : undefined
      })),
      getSurfaceEvents: () => [...this.surfaceEvents],
      getMacroLabels: () => this.macroRenderer.labelBoxList(),
      getMacroCamera: () => ({ ...this.macroCamera }),
      getInteriorCamera: () => ({ ...this.interiorCamera }),
      setMacroCamera: (camera) => {
        this.macroCamera = { ...this.macroCamera, ...camera };
        const rect = this.shell.stage.getBoundingClientRect();
        if (rect.width > 1 && rect.height > 1)
          this.clampMacroCamera(rect.width, rect.height);
        this.requestRender();
      },
      showMacro: () => this.backToMacro(),
      openLocation: (locationId) => this.enterLocation(locationId)
    };
    this.bindControls();
    this.bindCanvas();
    this.bindRpc();
    this.bindHostEvents();
    this.installDebugHook();
    this.resizeObserver = new ResizeObserver(() => {
      this.macroRenderer.invalidate();
      this.requestRender();
    });
    this.resizeObserver.observe(this.shell.stage);
  }
  start() {
    this.installHostBridge();
    this.ctx.ready();
    this.refreshDrawerVisibility();
    if (this.surfacePreference === "float" && this.displayFloatButton() && !(this.drawerOpen && this.drawerTabActive)) {
      this.showFloatSurface(false);
    }
    this.requestState();
  }
  dispose() {
    if (this.destroyed)
      return;
    this.flushViewPersist();
    this.destroyed = true;
    for (const entry of this.pending.values())
      window.clearTimeout(entry.timeoutId);
    this.pending.clear();
    if (this.refreshTimer !== null)
      window.clearTimeout(this.refreshTimer);
    if (this.raf !== null)
      cancelAnimationFrame(this.raf);
    this.raf = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    for (const unsubscribe of this.cleanup.splice(0)) {
      try {
        unsubscribe();
      } catch {}
    }
    this.popovers.destroy();
    this.sheets.destroy();
    this.stopCameraTween();
    this.stopWheelMomentum();
    this.liveUi.destroy();
    for (const handle of this.mountHandles) {
      try {
        handle.destroy();
      } catch {}
    }
    this.mountHandles = [];
    this.macroRenderer.invalidate();
    if (this.floatWidget) {
      try {
        this.floatWidget.destroy();
      } catch {}
      this.floatWidget = null;
    }
    this.floatWidgetDestroyed = true;
    this.uninstallDebugHook();
    this.uninstallHostBridge();
    this.tab.destroy();
  }
  installHostBridge() {
    const api = {
      version: 1,
      getStatus: () => this.hostStatus(),
      command: (command) => this.handleHostCommand(command),
      subscribe: (listener) => {
        this.hostSubscribers.add(listener);
        try {
          listener(this.hostStatus());
        } catch {}
        return () => this.hostSubscribers.delete(listener);
      },
      onGoHere: (listener) => {
        this.goHereListeners.add(listener);
        return () => this.goHereListeners.delete(listener);
      }
    };
    this.hostApi = api;
    this.tab.root.__spindleMap = api;
  }
  uninstallHostBridge() {
    const root = this.tab.root;
    if (this.hostApi && root.__spindleMap === this.hostApi)
      delete root.__spindleMap;
    this.hostApi = null;
    this.hostSubscribers.clear();
    this.goHereListeners.clear();
  }
  hostStatus() {
    const snapshot = this.snapshot;
    const backfill = snapshot?.backfill;
    const split = snapshot ? splitParty(snapshot, this.follow.mode, this.followPrefs) : null;
    const transit = this.primaryTransit();
    let backfillStatus = null;
    if (backfill) {
      const current = backfill.currentLocationId ? backfill.items.find((item) => item.locationId === backfill.currentLocationId) : undefined;
      backfillStatus = {
        status: backfill.status,
        total: backfill.items.length,
        completed: backfill.completed,
        failed: backfill.failed,
        ...current ? { current: current.locationName } : {}
      };
    }
    return {
      ready: Boolean(snapshot),
      bound: Boolean(snapshot?.bound),
      view: this.view,
      mode: this.mapMode,
      follow: {
        mode: this.follow.mode,
        paused: this.follow.paused,
        targetName: this.follow.target?.name ?? null,
        targetEntityId: this.follow.target?.entityId ?? null,
        canPov: Boolean(snapshot && resolvePovEntity(snapshot, this.followPrefs)),
        split: split ? {
          povName: split.povName,
          povLocationName: split.povLocationName,
          featuredName: split.featuredName,
          featuredLocationName: split.featuredLocationName,
          switchTo: split.switchTo
        } : null,
        transit: transit ? {
          ...locationNameFor(snapshot, transit.fromLocationId) ? { fromLocationName: locationNameFor(snapshot, transit.fromLocationId) } : {},
          ...transit.toLocationId && locationNameFor(snapshot, transit.toLocationId) ? { toLocationName: locationNameFor(snapshot, transit.toLocationId) } : {},
          ...transit.mode ? { mode: transit.mode } : {},
          ...transit.label ? { label: transit.label } : {}
        } : null
      },
      activeLocationId: this.activeLocationId,
      activeSlotId: this.activeSlotId,
      activeVariantId: this.activeVariantId,
      work: (snapshot?.generation?.active ?? []).map((item) => ({
        ...item,
        label: GENERATION_PROGRESS_LABELS[item.action] ?? "Working…"
      })),
      lastGeneration: snapshot?.generation?.last ?? null,
      backfill: backfillStatus,
      autoGeneration: snapshot?.autoGeneration ? {
        queued: snapshot.autoGeneration.queued,
        nextEligibleAt: snapshot.autoGeneration.nextEligibleAt
      } : null,
      agenda: {
        storyClock: snapshot?.storyClock ?? null,
        storyDataClock: snapshot?.storyDataClock ?? null,
        items: (snapshot?.agendaItems ?? []).map((item) => ({ ...item })),
        locations: (snapshot?.world?.locations ?? []).map((location) => ({
          id: location.id,
          name: location.name,
          ...location.aliases ? { aliases: [...location.aliases] } : {},
          ...location.slotId ? { slotId: location.slotId } : {}
        }))
      }
    };
  }
  notifyHostStatus() {
    if (this.hostSubscribers.size === 0)
      return;
    const status = this.hostStatus();
    for (const listener of this.hostSubscribers) {
      try {
        listener(status);
      } catch {}
    }
  }
  async handleHostCommand(command) {
    if (!this.snapshot)
      return { ok: false, message: "The map is still loading. Try again in a moment." };
    switch (command.type) {
      case "generate_world":
        return this.awaitMapMutation({ type: "generate_world", preset: command.preset, attach: true }, command.type);
      case "generate_location":
        return this.awaitMapMutation({
          type: "generate_location",
          ...command.brief ? {
            brief: command.brief,
            briefSource: command.briefSource ?? "user"
          } : {},
          ...command.placeType ? { placeType: command.placeType } : {},
          ...command.scaleHint ? { scaleHint: command.scaleHint } : {}
        }, command.type);
      case "generate_interior":
        return this.awaitMapMutation({
          type: "generate_interior",
          locationId: command.locationId,
          sizeTier: command.sizeTier ?? "standard",
          ...command.placeType ? { placeType: command.placeType } : {},
          ...command.scaleHint ? { scaleHint: command.scaleHint } : {}
        }, command.type);
      case "generate_variant": {
        const slotId = command.slotId ?? this.activeSlotId;
        if (!slotId)
          return { ok: false, message: "Open an interior first." };
        return this.awaitMapMutation({ type: "generate_variant", slotId }, command.type);
      }
      case "regenerate_interior":
        return this.awaitMapMutation({
          type: "regenerate_interior",
          locationId: command.locationId,
          ...command.sizeTier ? { sizeTier: command.sizeTier } : {},
          ...command.placeType ? { placeType: command.placeType } : {},
          ...command.scaleHint ? { scaleHint: command.scaleHint } : {}
        }, command.type);
      case "delete_variant":
        return this.awaitMapMutation({
          type: "delete_variant",
          slotId: command.slotId,
          variantId: command.variantId
        }, command.type);
      case "open_brief":
        this.openBriefFromHost(command.kind, command.locationId, command.slotId, command.preset);
        return { ok: true };
      case "cancel_generation":
        this.sendMutation({
          type: "cancel_generation",
          ...command.action ? { action: command.action } : {},
          ...command.targetId ? { targetId: command.targetId } : {}
        });
        return { ok: true, message: "Cancellation requested." };
      case "open_sync_status":
        this.openSyncStatus();
        return { ok: true };
      case "go_here":
        return this.goHere(command.locationId);
      case "focus_location": {
        const location = this.snapshot?.world?.locations.find((candidate) => candidate.id === command.locationId);
        if (!location) {
          return { ok: false, message: "That place is not on the current map." };
        }
        this.pauseFollowFromManual();
        this.stopCameraTween();
        if (this.view === "interior") {
          this.backToMacro({ pauseFollow: false, transition: false });
        }
        this.activeLocationId = location.id;
        this.hoverMacroId = location.id;
        this.panMacroTo(location.id);
        this.requestRender();
        this.notifyHostStatus();
        return {
          ok: true,
          locationId: location.id,
          message: `Focused ${location.name} on the map.`
        };
      }
      case "set_map_mode":
        this.setMapMode(command.mode);
        return { ok: true, message: `Map mode: ${command.mode}.` };
      case "set_follow_mode":
        this.changeFollowMode(command.mode);
        return { ok: true, message: `Following: ${command.mode}.` };
      case "open_quick_jump":
        this.liveUi.openPalette();
        return { ok: true };
      case "open_settings":
        if (!this.settingsOpen)
          this.toggleSettings();
        return { ok: true };
      case "populate_missing_interiors":
        return this.awaitMapMutation({
          type: "populate_missing_interiors",
          action: command.action ?? "start",
          ...command.maxPerBatch !== undefined ? { maxPerBatch: command.maxPerBatch } : {},
          ...command.itemId ? { itemId: command.itemId } : {}
        }, command.type);
      case "reset_cursor":
        return this.awaitMapMutation({ type: "reset_cursor", mode: command.mode }, command.type);
      case "sync_now":
        return this.awaitMapMutation({ type: "sync_now" }, command.type);
      default:
        return { ok: false, message: "Unknown map command." };
    }
  }
  openBriefFromHost(kind, locationId, slotId, preset) {
    if (kind === "world") {
      this.openGenerateWorld();
      return;
    }
    if (kind === "location") {
      this.openGenerateLocation();
      return;
    }
    if (kind === "interior") {
      const location = (this.snapshot?.world?.locations ?? []).find((candidate) => candidate.id === (locationId ?? this.activeLocationId)) ?? (this.snapshot?.world?.locations ?? []).find((candidate) => candidate.slotId !== undefined && candidate.slotId === (slotId ?? this.activeSlotId));
      if (location)
        this.openGenerateInterior(location.id);
      return;
    }
    if (slotId && this.snapshot) {
      const cached = this.snapshot.variants[slotId];
      if (cached && this.activeSlotId !== slotId)
        this.activeSlotId = slotId;
    }
    this.openGenerateVariant();
  }
  transitionLine(location) {
    const snapshot = this.snapshot;
    if (!snapshot?.world)
      return `I head to ${location.name} and take it in.`;
    const world = snapshot.world;
    const current = (this.activeLocationId ? world.locations.find((candidate) => candidate.id === this.activeLocationId) : undefined) ?? Object.values(snapshot.state.entities).map((entity) => world.locations.find((candidate) => candidate.id === entity.locationId)).find((candidate) => Boolean(candidate));
    const street = world.roads.find((road) => road.id === location.roadId)?.name;
    const transit = world.transitLines.find((line) => line.stopIds.includes(location.id))?.name;
    const travel = current && current.id !== location.id ? `I leave ${current.name}` : "I step outside";
    return `${travel} and make my way to ${location.name}${street ? ` on ${street}` : ""}${transit ? `, near the ${transit} stop` : ""}. I arrive at the entrance and take the place in.`;
  }
  goHere(locationId) {
    const snapshot = this.snapshot;
    const location = snapshot?.world?.locations.find((candidate) => candidate.id === locationId);
    if (!snapshot || !location) {
      return { ok: false, message: "That place is not on the current map." };
    }
    const line = this.transitionLine(location);
    let interiorQueued = false;
    if (!location.slotId) {
      this.sendMutation({
        type: "populate_missing_interiors",
        action: "queue",
        maxPerBatch: 1
      });
      interiorQueued = true;
    }
    const request = {
      locationId: location.id,
      name: location.name,
      line,
      interiorQueued
    };
    this.emitGoHereRequest(request);
    this.notify(interiorQueued ? `Composer prefilled for ${location.name}; its interior was queued (no call made yet).` : `Composer prefilled for ${location.name}.`, "info");
    return {
      ok: true,
      line,
      interiorQueued,
      locationId: location.id,
      message: `Composer prefilled for ${location.name}.`
    };
  }
  emitGoHereRequest(request) {
    for (const listener of this.goHereListeners) {
      try {
        listener(request);
      } catch {}
    }
  }
  async awaitMapMutation(request, commandType) {
    const snapshot = this.snapshot;
    if (!snapshot)
      return { ok: false, message: "The map is still loading." };
    const requestId = this.nextRequestId();
    const timeoutMs = GENERATION_MUTATION_TYPES.has(request.type) ? snapshot.settings.generationTimeoutSeconds * 1000 + GENERATION_RPC_GRACE_MS : AI_MUTATION_TYPES.has(request.type) ? AI_RPC_TIMEOUT_MS : RPC_TIMEOUT_MS;
    const generationLabel = IN_FLIGHT_LABELS[request.type];
    return new Promise((resolve) => {
      let settled = false;
      const finish = (result) => {
        if (settled)
          return;
        settled = true;
        resolve(result);
      };
      const timeoutId = window.setTimeout(() => {
        const entry = this.pending.get(requestId);
        if (!entry)
          return;
        this.pending.delete(requestId);
        if (entry.generating)
          this.endGeneration();
        finish({
          ok: false,
          message: "The map backend did not respond in time."
        });
      }, timeoutMs);
      this.pending.set(requestId, {
        kind: "mutation",
        epoch: this.syncEpoch,
        chatId: snapshot.chatId,
        timeoutId,
        ...generationLabel ? { generating: generationLabel } : {},
        resolve: (message) => {
          finish(this.hostResultFromMessage(message));
        },
        reject: (error) => {
          finish({ ok: false, message: error.message });
        }
      });
      if (generationLabel)
        this.beginGeneration(generationLabel, timeoutMs);
      try {
        this.ctx.sendToBackend({
          ...request,
          requestId,
          chatId: snapshot.chatId,
          baseRevision: snapshot.revision
        });
      } catch (error) {
        window.clearTimeout(timeoutId);
        this.pending.delete(requestId);
        finish({
          ok: false,
          message: error instanceof Error ? error.message : String(error)
        });
      }
    });
  }
  hostResultFromMessage(message) {
    if (message.type === "state_snapshot") {
      return {
        ok: true,
        ...message.notice ? { message: message.notice.message } : {},
        revision: message.snapshot.revision
      };
    }
    if (message.type === "mutation_error") {
      if (message.error === "GENERATION_CANCELLED") {
        return { ok: true, message: "Generation cancelled; the map was not changed." };
      }
      if (message.error === "REVISION_CONFLICT")
        this.requestState();
      return {
        ok: false,
        message: message.message || message.error,
        error: message.error,
        ...message.latestSnapshot ? { revision: message.latestSnapshot.revision } : {}
      };
    }
    return { ok: false, message: "Unexpected response from the map backend." };
  }
  installDebugHook() {
    window.__spindleMapDebug = this.debug;
  }
  uninstallDebugHook() {
    const scope = window;
    if (scope.__spindleMapDebug === this.debug)
      delete scope.__spindleMapDebug;
  }
  requestRender() {
    this.scheduleViewPersist();
    this.dirty = true;
    this.refreshDrawingVisibility();
    if (!this.visible) {
      this.hiddenSkips += 1;
      return;
    }
    if (this.raf !== null)
      return;
    this.scheduledCount += 1;
    this.raf = requestAnimationFrame(() => {
      this.raf = null;
      if (!this.visible) {
        this.dirty = true;
        return;
      }
      this.drawNow();
    });
  }
  displayFloatButton() {
    return !this.floatWidgetDestroyed && typeof this.ctx.ui.createFloatWidget === "function";
  }
  recordSurfaceEvent(event) {
    this.surfaceEvents.push(`${Math.round(performance.now())}ms ${event}`);
    if (this.surfaceEvents.length > 40)
      this.surfaceEvents.shift();
  }
  computeSurfaceVisible() {
    if (this.documentHidden)
      return false;
    if (this.activeSurface === "drawer") {
      return this.drawerOpen && this.drawerTabActive && this.drawerRootOnScreen();
    }
    if (this.activeSurface === "float") {
      try {
        return this.floatWidget !== null && this.floatWidget.isVisible();
      } catch {
        return false;
      }
    }
    return false;
  }
  drawerRootOnScreen() {
    if (!this.tab.root.isConnected)
      return false;
    let element = this.tab.root;
    for (let depth = 0;element && depth < 8; depth += 1, element = element.parentElement) {
      const rect = element.getBoundingClientRect();
      if (rect.width < 80 || rect.height < 40)
        continue;
      return rect.right > 0 && rect.bottom > 0 && rect.left < window.innerWidth && rect.top < window.innerHeight;
    }
    return false;
  }
  drawerOnScreen() {
    return this.drawerOpen && this.drawerTabActive && this.drawerRootOnScreen();
  }
  refreshDrawingVisibility() {
    const nextVisible = this.computeSurfaceVisible();
    if (nextVisible === this.visible)
      return;
    this.visible = nextVisible;
    this.shell.root.dataset.visible = nextVisible ? "true" : "false";
    if (!nextVisible) {
      if (this.raf !== null) {
        cancelAnimationFrame(this.raf);
        this.raf = null;
      }
      this.cancelPointerGesture();
      this.clearHover();
      this.popovers.close();
      this.dirty = true;
      return;
    }
    this.updateChrome();
  }
  updateSurfaceVisibility() {
    this.refreshDrawingVisibility();
    this.shell.root.dataset.surface = this.activeSurface ?? "none";
    const display = this.shell.buttons.display;
    const floating = this.activeSurface === "float";
    display.textContent = floating ? "Dock" : "Float";
    display.title = floating ? "Return the map to the drawer tab." : "Open the map in a persistent floating widget.";
    display.dataset.active = floating ? "true" : "false";
    let floatVisible = false;
    try {
      floatVisible = this.floatWidget?.isVisible() ?? false;
    } catch {
      floatVisible = false;
    }
    this.shell.root.dataset.floatVisible = String(floatVisible);
    if (this.visible)
      this.requestRender();
  }
  mountShell(surface) {
    const destination = surface === "float" ? this.floatWidget?.root : this.tab.root;
    if (!destination)
      return;
    if (this.shell.root.parentElement !== destination) {
      destination.appendChild(this.shell.root);
    }
    this.shell.root.dataset.surface = surface;
  }
  ensureFloatWidget() {
    if (this.floatWidget)
      return true;
    if (this.floatWidgetDestroyed)
      return false;
    const api = this.ctx.ui;
    if (typeof api.createFloatWidget !== "function") {
      this.notify("This host does not provide a floating widget API.", "warn", true);
      return false;
    }
    try {
      const width = 540;
      const height = 640;
      const widget = api.createFloatWidget({
        width,
        height,
        initialPosition: {
          x: Math.max(16, Math.round(window.innerWidth - width - 24)),
          y: 72
        },
        tooltip: "Spatial Map",
        chromeless: true
      });
      widget.root.classList.add("sm-float-root");
      this.floatWidget = widget;
      return true;
    } catch (error) {
      this.notify(`Floating widget unavailable: ${error instanceof Error ? error.message : String(error)}. The drawer tab remains available.`, "warn", true);
      return false;
    }
  }
  persistSurfacePreference() {
    try {
      window.localStorage.setItem(SURFACE_PREFERENCE_KEY, this.surfacePreference);
    } catch {}
  }
  showFloatSurface(persist = true) {
    const rootRect = this.tab.root.getBoundingClientRect();
    this.recordSurfaceEvent(`showFloatSurface open=${this.drawerOpen} tab=${this.drawerTabActive} connected=${this.tab.root.isConnected} root=${Math.round(rootRect.x)},${Math.round(rootRect.y)},${Math.round(rootRect.width)}x${Math.round(rootRect.height)} onScreen=${this.drawerRootOnScreen()}`);
    if (!this.ensureFloatWidget() || !this.floatWidget) {
      this.surfacePreference = "drawer";
      this.persistSurfacePreference();
      return false;
    }
    if (persist) {
      this.surfacePreference = "float";
      this.persistSurfacePreference();
    }
    const drawerWasOpen = this.drawerOpen;
    if (drawerWasOpen)
      this.drawerSuppressedForFloat = true;
    this.floatWidget.setVisible(true);
    this.activeSurface = "float";
    this.mountShell("float");
    this.updateSurfaceVisibility();
    if (drawerWasOpen)
      this.closeHostDrawer();
    return true;
  }
  closeHostDrawer() {
    this.floatCloseGuardUntil = performance.now() + 900;
    try {
      this.ctx.sendToBackend({ type: "close_host_drawer" });
    } catch {}
    scheduleCanvasCloseRefresh(() => this.refreshDrawerVisibility(), () => this.destroyed);
  }
  showDrawerSurface(persist = true) {
    this.recordSurfaceEvent("showDrawerSurface");
    if (persist) {
      this.surfacePreference = "drawer";
      this.persistSurfacePreference();
    }
    this.drawerSuppressedForFloat = false;
    if (this.floatWidget) {
      try {
        if (this.floatWidget.isVisible())
          this.floatWidget.setVisible(false);
      } catch {}
    }
    this.activeSurface = "drawer";
    this.mountShell("drawer");
    this.updateSurfaceVisibility();
  }
  toggleFloatButton() {
    if (this.activeSurface === "float") {
      this.showDrawerSurface(true);
      this.activateHostDrawerTab();
      return;
    }
    this.showFloatSurface(true);
  }
  togglePreferredSurface() {
    if (this.surfacePreference === "float") {
      const floatVisible = this.activeSurface === "float" && (this.floatWidget?.isVisible() ?? false);
      if (floatVisible) {
        try {
          this.floatWidget?.setVisible(false);
        } catch {}
        if (this.drawerOnScreen()) {
          this.drawerSuppressedForFloat = false;
          this.showDrawerSurface(false);
        } else {
          this.activeSurface = null;
          this.updateSurfaceVisibility();
        }
        return;
      }
      this.showFloatSurface(false);
      return;
    }
    if (!this.drawerOnScreen()) {
      this.activateHostDrawerTab();
    }
  }
  activateHostDrawerTab() {
    recoverCanvasDrawerTab({
      tabId: this.tab.tabId,
      activate: () => this.tab.activate(),
      isVisible: () => this.drawerRootOnScreen(),
      refresh: (forceShowDrawer) => this.refreshDrawerVisibility(forceShowDrawer),
      isDestroyed: () => this.destroyed
    });
  }
  refreshDrawerVisibility(forceShowDrawer = false) {
    const drawer = this.ctx.ui.events.getDrawerState();
    this.drawerOpen = drawer.open;
    this.drawerTabActive = drawer.tabId === this.tab.tabId;
    this.documentHidden = document.hidden;
    this.recordSurfaceEvent(`drawer open=${drawer.open} tab=${drawer.tabId === this.tab.tabId} force=${forceShowDrawer} active=${this.activeSurface} suppressed=${this.drawerSuppressedForFloat}`);
    const ignoreStaleOpen = this.activeSurface === "float" && !forceShowDrawer && (performance.now() < this.floatCloseGuardUntil || !this.drawerRootOnScreen());
    const drawerVisible = this.drawerOpen && this.drawerTabActive && !ignoreStaleOpen;
    if (!drawerVisible)
      this.flushViewPersist();
    if (!drawerVisible) {
      this.drawerSuppressedForFloat = false;
    } else if (forceShowDrawer || !this.drawerSuppressedForFloat) {
      if (this.activeSurface !== "drawer") {
        this.activeSurface = "drawer";
        if (this.floatWidget) {
          try {
            if (this.floatWidget.isVisible())
              this.floatWidget.setVisible(false);
          } catch {}
        }
        this.mountShell("drawer");
      }
    }
    if (!drawerVisible && this.activeSurface === "drawer") {
      if (this.surfacePreference === "float" && this.floatWidget && !this.floatWidgetDestroyed) {
        this.activeSurface = "float";
        try {
          this.floatWidget.setVisible(true);
        } catch {}
        this.mountShell("float");
      } else {
        this.activeSurface = null;
      }
    }
    this.updateSurfaceVisibility();
    if (this.activeSurface === "float") {
      try {
        if (!this.floatWidget?.isVisible()) {
          this.refreshDrawingVisibility();
        }
      } catch {}
    }
    if (this.visible) {
      this.requestRender();
    }
  }
  drawNow() {
    this.refreshDrawingVisibility();
    if (!this.visible)
      return;
    const snapshot = this.snapshot;
    const rect = this.shell.stage.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));
    if (width < 2 || height < 2) {
      this.dirty = true;
      return;
    }
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 3));
    const canvas = this.shell.canvas;
    this.shell.root.dataset.compact = width < 720 || height < 420 ? "true" : "false";
    this.shell.root.dataset.narrow = width < 480 ? "true" : "false";
    this.shell.root.dataset.short = height < 420 ? "true" : "false";
    const pixelWidth = Math.round(width * dpr);
    const pixelHeight = Math.round(height * dpr);
    if (canvas.width !== pixelWidth)
      canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight)
      canvas.height = pixelHeight;
    this.drawCount += 1;
    this.dirty = false;
    this.shell.root.dataset.draws = String(this.drawCount);
    if (!snapshot || !snapshot.world) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = "#111316";
        ctx.fillRect(0, 0, width, height);
      }
      this.macroHits = [];
      this.isoHits = [];
      return;
    }
    if (this.view === "macro") {
      const detail = this.macroCamera.zoom >= MACRO_LOD_ZOOM ? "high" : "low";
      this.macroHits = this.macroRenderer.draw(canvas, {
        world: snapshot.world,
        detail,
        camera: this.macroCamera,
        width,
        height,
        dpr,
        pinsByLocation: this.macroPins(snapshot),
        hoverLocationId: this.hoverMacroId,
        hoverRoadId: this.hoverMacroRoadId,
        activeLocationId: this.activeLocationId,
        povLocationId: Object.values(snapshot.state.entities).find((entity) => !entity.archived && entity.kind === "persona")?.locationId ?? null,
        labelsMode: this.labelsMode,
        interiorLocationIds: new Set(snapshot.world.locations.filter((location) => location.slotId && snapshot.variants[location.slotId]).map((location) => location.id)),
        locationStates: this.pinStates,
        breadcrumbs: this.macroBreadcrumbs(),
        transit: readAllInTransit(snapshot).map((transit) => ({
          fromLocationId: transit.fromLocationId,
          ...transit.toLocationId ? { toLocationId: transit.toLocationId } : {},
          ...transit.label ? { label: transit.label } : {},
          ...transit.mode ? { mode: transit.mode } : {}
        })),
        animTime: performance.now() / 1000
      });
      this.isoHits = [];
    } else {
      const layout = this.interiorLayout;
      const variant = this.layoutPreviewVariant ?? (this.activeSlotId ? snapshot.variants[this.activeSlotId] : undefined);
      if (!layout || !variant) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.fillStyle = "#111316";
          ctx.fillRect(0, 0, width, height);
        }
        this.isoHits = [];
        return;
      }
      const drag = this.drag && this.view === "interior" ? {
        fromX: this.drag.fromX,
        fromY: this.drag.fromY,
        toX: this.drag.toX,
        toY: this.drag.toY
      } : null;
      this.isoHits = drawIso(canvas, {
        variant,
        layout,
        state: snapshot.state,
        camera: this.interiorCamera,
        width,
        height,
        dpr,
        activeZ: this.activeZ,
        floorMode: this.floorMode,
        hover: this.hoverIso,
        selection: this.selection,
        drag,
        mode: this.interiorMode,
        angle: this.viewAngle,
        labels: this.labelsMode,
        trail: this.moveTrail && this.moveTrail.floor === this.activeZ ? this.moveTrail : null,
        showClusters: true,
        breadcrumbs: this.interiorBreadcrumbs()
      });
      this.macroHits = [];
    }
    if (Object.values(this.pinStates).some((pin) => pin.state === "generating")) {
      window.setTimeout(() => {
        if (!this.destroyed && this.visible)
          this.requestRender();
      }, 220);
    }
  }
  macroPins(snapshot) {
    const pins = {};
    for (const entity of Object.values(snapshot.state.entities)) {
      if (entity.archived || entity.tier !== "main_ensemble")
        continue;
      if (entity.kind !== "character" && entity.kind !== "persona")
        continue;
      if (!entity.locationId)
        continue;
      const list = pins[entity.locationId] ?? [];
      list.push({
        id: entity.id,
        name: entity.name,
        color: pinColorFor(entity.id)
      });
      pins[entity.locationId] = list;
    }
    for (const list of Object.values(pins))
      list.sort((a, b) => a.name.localeCompare(b.name));
    return pins;
  }
  bindRpc() {
    this.cleanup.push(this.ctx.onBackendMessage((payload) => {
      this.handleBackendMessage(payload);
    }));
  }
  nextRequestId() {
    this.requestSeq += 1;
    return `spindle_map_${Date.now().toString(36)}_${this.requestSeq}`;
  }
  sendLoreRequest(request) {
    const snapshot = this.snapshot;
    if (!snapshot)
      return Promise.reject(new Error("The map is still loading."));
    const requestId = this.nextRequestId();
    return new Promise((resolve, reject) => {
      const timeoutId = window.setTimeout(() => {
        const entry = this.pending.get(requestId);
        if (!entry)
          return;
        this.pending.delete(requestId);
        reject(new Error("The lore source request timed out."));
      }, LORE_RPC_TIMEOUT_MS);
      this.pending.set(requestId, {
        kind: "lore",
        epoch: this.syncEpoch,
        chatId: snapshot.chatId,
        timeoutId,
        resolve,
        reject
      });
      try {
        this.ctx.sendToBackend({
          ...request,
          requestId,
          chatId: snapshot.chatId
        });
      } catch (error) {
        window.clearTimeout(timeoutId);
        this.pending.delete(requestId);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }
  async fetchLoreStatus() {
    const response = await this.sendLoreRequest({ type: "lore_status" });
    if (response.type !== "lore_status") {
      throw new Error("Unexpected lore status response.");
    }
    return response.status;
  }
  async fetchDraftBrief(kind, locationId, slotId, placeType, scaleHint, sizeTier) {
    const response = await this.sendLoreRequest({
      type: "draft_brief",
      kind,
      ...locationId ? { locationId } : {},
      ...slotId ? { slotId } : {},
      ...placeType ? { placeType } : {},
      ...scaleHint ? { scaleHint } : {},
      ...sizeTier ? { sizeTier } : {}
    });
    if (response.type !== "draft_brief") {
      throw new Error("Unexpected brief draft response.");
    }
    return response.draft;
  }
  async fetchInteriorProgramPreview(locationId, query) {
    const response = await this.sendLoreRequest({
      type: "preview_interior_program",
      locationId,
      ...query.brief ? { brief: query.brief } : {},
      ...query.placeType ? { placeType: query.placeType } : {},
      ...query.scaleHint ? { scaleHint: query.scaleHint } : {},
      ...query.sizeTier ? { sizeTier: query.sizeTier } : {}
    });
    if (response.type !== "interior_program_preview") {
      throw new Error("Unexpected interior program preview response.");
    }
    return response.summary;
  }
  async fetchLorePreview(kind, brief, excludedLoreIds, includedLoreBookIds) {
    const response = await this.sendLoreRequest({
      type: "preview_lore_sources",
      kind,
      brief,
      excludedLoreIds,
      includedLoreBookIds
    });
    if (response.type !== "lore_sources_preview") {
      throw new Error("Unexpected lore preview response.");
    }
    return response.preview;
  }
  async setLoreBookSelection(bookId, selected) {
    const response = await this.sendLoreRequest({
      type: "set_lore_book_selection",
      bookId,
      selected
    });
    if (response.type !== "lore_status") {
      throw new Error("Unexpected lore selection response.");
    }
    return response.status;
  }
  sendReworkRequest(request) {
    const snapshot = this.snapshot;
    if (!snapshot)
      return Promise.reject(new Error("The map is still loading."));
    const requestId = this.nextRequestId();
    const timeoutMs = snapshot.settings.generationTimeoutSeconds * 1000 + GENERATION_RPC_GRACE_MS;
    const label = "Preparing the rework report…";
    return new Promise((resolve, reject) => {
      const timeoutId = window.setTimeout(() => {
        const entry = this.pending.get(requestId);
        if (!entry)
          return;
        this.pending.delete(requestId);
        if (entry.generating)
          this.endGeneration();
        reject(new Error("The rework report request timed out."));
      }, timeoutMs);
      this.pending.set(requestId, {
        kind: "rework",
        epoch: this.syncEpoch,
        chatId: snapshot.chatId,
        timeoutId,
        generating: label,
        resolve: (message) => {
          if (message.type === "interior_rework_report")
            resolve(message.report);
          else
            reject(new Error("Unexpected response while preparing the rework report."));
        },
        reject
      });
      this.beginGeneration(label, timeoutMs);
      try {
        this.ctx.sendToBackend({
          type: "preview_interior_rework",
          ...request,
          requestId,
          chatId: snapshot.chatId
        });
      } catch (error) {
        window.clearTimeout(timeoutId);
        this.pending.delete(requestId);
        this.endGeneration();
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }
  requestState() {
    const active = this.ctx.getActiveChat().chatId;
    this.hostChatId = active;
    this.syncEpoch += 1;
    const requestId = this.nextRequestId();
    const epoch = this.syncEpoch;
    const timeoutId = window.setTimeout(() => {
      const entry = this.pending.get(requestId);
      if (!entry)
        return;
      this.pending.delete(requestId);
      if (entry.kind === "get_state" && entry.epoch === this.syncEpoch && !this.snapshot) {
        this.notify("The map backend did not respond. Try reopening the tab.", "warn", true);
      }
    }, RPC_TIMEOUT_MS);
    this.pending.set(requestId, {
      kind: "get_state",
      epoch,
      chatId: active,
      timeoutId
    });
    try {
      this.ctx.sendToBackend({
        type: "get_state",
        requestId,
        hostChatId: active,
        demo: this.demoRequested
      });
    } catch (error) {
      window.clearTimeout(timeoutId);
      this.pending.delete(requestId);
      this.notify(error instanceof Error ? error.message : String(error), "error", true);
    }
    if (!this.snapshot)
      this.shell.setStatus("Loading map…", "info");
  }
  sendMutation(request, options = {}) {
    const snapshot = this.snapshot;
    if (!snapshot) {
      this.notify("The map is still loading.", "warn", true);
      return;
    }
    if (!options.skipHistory && this.mapMode === "build") {
      const entry = buildHistoryEntry(snapshot, request);
      if (entry) {
        this.historyUndo = pushHistory(this.historyUndo, entry);
        this.historyRedo = [];
        this.refreshHistoryUi();
      }
    }
    const requestId = this.nextRequestId();
    const timeoutMs = GENERATION_MUTATION_TYPES.has(request.type) ? snapshot.settings.generationTimeoutSeconds * 1000 + GENERATION_RPC_GRACE_MS : AI_MUTATION_TYPES.has(request.type) ? AI_RPC_TIMEOUT_MS : RPC_TIMEOUT_MS;
    const generationLabel = IN_FLIGHT_LABELS[request.type];
    const timeoutId = window.setTimeout(() => {
      const entry = this.pending.get(requestId);
      if (!entry)
        return;
      this.pending.delete(requestId);
      if (entry.generating)
        this.endGeneration();
      this.notify("The map backend did not respond in time.", "warn", true);
    }, timeoutMs);
    this.pending.set(requestId, {
      kind: "mutation",
      epoch: this.syncEpoch,
      chatId: snapshot.chatId,
      timeoutId,
      ...generationLabel ? { generating: generationLabel } : {}
    });
    if (generationLabel)
      this.beginGeneration(generationLabel, timeoutMs);
    try {
      this.ctx.sendToBackend({
        ...request,
        requestId,
        chatId: snapshot.chatId,
        baseRevision: snapshot.revision
      });
    } catch (error) {
      window.clearTimeout(timeoutId);
      this.pending.delete(requestId);
      this.notify(error instanceof Error ? error.message : String(error), "error", true);
    }
  }
  beginGeneration(label, timeoutMs) {
    this.generationStartedAt = performance.now();
    this.shell.root.dataset.generating = "true";
    this.shell.generating.element.hidden = true;
    window.clearTimeout(this.generationShowTimer);
    this.generationShowTimer = window.setTimeout(() => {
      if (this.shell.root.dataset.generating !== "true")
        return;
      this.shell.generating.element.hidden = false;
    }, PROGRESS_SHOW_DELAY_MS);
    this.shell.generating.title.textContent = label;
    const seconds = Math.round(timeoutMs / 1000);
    const tick = () => {
      const elapsed = Math.round((performance.now() - this.generationStartedAt) / 1000);
      this.shell.generating.sub.textContent = `${elapsed}s elapsed · can take up to ${seconds}s · you can keep working in the chat`;
    };
    tick();
    if (this.generationTimer !== null)
      window.clearInterval(this.generationTimer);
    this.generationTimer = window.setInterval(tick, 500);
    for (const name of [
      "generateWorld",
      "generateLocation",
      "generateVariant",
      "rework"
    ]) {
      this.setButtonEnabled(name, false);
    }
  }
  endGeneration() {
    window.clearTimeout(this.generationShowTimer);
    if (this.generationTimer !== null) {
      window.clearInterval(this.generationTimer);
      this.generationTimer = null;
    }
    if (this.shell.generating.element.hidden) {
      delete this.shell.root.dataset.generating;
      return;
    }
    this.shell.generating.element.hidden = true;
    this.shell.generating.title.textContent = "";
    this.shell.generating.sub.textContent = "";
    delete this.shell.root.dataset.generating;
    this.updateChrome();
  }
  handleBackendMessage(payload) {
    if (!payload || typeof payload !== "object")
      return;
    const message = payload;
    if (message.type === "state_updated") {
      this.handleStateUpdated(message.chatId, message.revision);
      return;
    }
    if (message.type === "status") {
      this.notify(message.message, message.level, false);
      return;
    }
    const requestId = message.requestId;
    const pending = requestId ? this.pending.get(requestId) : undefined;
    if (!requestId || !pending)
      return;
    window.clearTimeout(pending.timeoutId);
    this.pending.delete(requestId);
    if (pending.generating)
      this.endGeneration();
    if (pending.kind === "get_state" && pending.epoch !== this.syncEpoch)
      return;
    if (pending.kind === "rework") {
      if (message.type === "interior_rework_report") {
        if (this.snapshot && this.snapshot.chatId !== pending.chatId) {
          pending.reject?.(new Error("The chat changed while the report was loading."));
        } else {
          pending.resolve?.(message);
        }
      } else if (message.type === "mutation_error") {
        pending.reject?.(new Error(message.message || message.error));
      } else {
        pending.reject?.(new Error("Unexpected response while preparing the rework report."));
      }
      return;
    }
    if (pending.kind === "archive") {
      if (message.type === "mutation_error") {
        pending.reject?.(new Error(message.message || message.error));
      } else {
        pending.resolve?.(message);
      }
      return;
    }
    if (pending.kind === "lore") {
      if (message.type === "lore_status" || message.type === "lore_sources_preview" || message.type === "draft_brief" || message.type === "interior_program_preview") {
        if (this.snapshot && this.snapshot.chatId !== pending.chatId) {
          pending.reject?.(new Error("The chat changed while lore sources were loading."));
        } else {
          pending.resolve?.(message);
        }
      } else if (message.type === "mutation_error") {
        pending.reject?.(new Error(message.message || message.error));
      } else {
        pending.reject?.(new Error("Unexpected response while loading lore sources."));
      }
      return;
    }
    if (message.type === "state_snapshot") {
      if (pending.kind === "mutation" && this.snapshot && this.snapshot.chatId !== pending.chatId) {
        return;
      }
      this.applySnapshot(message.snapshot, message.notice);
      this.enterPendingInterior();
      pending.resolve?.(message);
      if (message.restore) {
        const { trashId, label } = message.restore;
        this.shell.showToast(`Deleted ${label}.`, "ok", {
          label: "Undo",
          onClick: () => {
            this.sendMutation({ type: "restore_world", trashId });
          }
        });
      }
      return;
    }
    if (message.type === "mutation_error") {
      if (pending.kind === "mutation" && pending.chatId !== null) {
        if (this.snapshot && this.snapshot.chatId !== pending.chatId)
          return;
      }
      if (message.latestSnapshot) {
        this.applySnapshot(message.latestSnapshot);
      }
      this.pendingInteriorLocationId = null;
      this.updateChrome();
      this.notify(message.message || message.error, message.error === "STALE_REVISION" || message.error === "STALE_SWAP" ? "warn" : "error", true);
      pending.resolve?.(message);
    }
  }
  handleStateUpdated(chatId, revision) {
    const snapshot = this.snapshot;
    if (!snapshot || snapshot.chatId !== chatId)
      return;
    if (revision <= snapshot.revision)
      return;
    this.pendingRefresh = { chatId, revision };
    if (this.refreshTimer !== null)
      return;
    this.refreshTimer = window.setTimeout(() => {
      this.refreshTimer = null;
      const target = this.pendingRefresh;
      this.pendingRefresh = null;
      if (!target)
        return;
      if (this.snapshot && this.snapshot.chatId === target.chatId && this.snapshot.revision < target.revision) {
        this.requestState();
      }
    }, REFRESH_DEBOUNCE_MS);
  }
  applySnapshot(snapshot, notice) {
    const previous = this.snapshot;
    if (previous && previous.chatId === snapshot.chatId && snapshot.revision < previous.revision) {
      return;
    }
    const chatChanged = !previous || previous.chatId !== snapshot.chatId || previous.viewMode !== snapshot.viewMode;
    if (chatChanged && previous) {
      this.flushViewPersist();
      this.lastPersistedView = "";
    }
    this.snapshot = snapshot;
    this.hostChatId = snapshot.hostChatId;
    if (!this.roomDrag)
      this.layoutPreviewVariant = null;
    let restoredView = null;
    if (chatChanged) {
      this.view = "macro";
      this.activeLocationId = null;
      this.activeSlotId = null;
      this.activeVariantId = null;
      this.activeZ = 0;
      this.floorMode = "stacked";
      this.macroCamera = { x: 0.5, y: 0.5, zoom: 1 };
      this.interiorLayout = null;
      this.interiorVariantSignature = "";
      this.interiorVariantId = null;
      this.interiorSlotId = null;
      this.floorBarKey = "";
      this.selection = null;
      this.hoverIso = null;
      this.hoverMacroId = null;
      this.hoverMacroRoadId = null;
      this.reparentMode = false;
      this.drag = null;
      this.pan = null;
      this.roomDrag = null;
      this.layoutMode = false;
      this.layoutPreviewVariant = null;
      this.focusEntityId = null;
      this.visited = this.loadVisited(snapshot.chatId);
      this.lastSeenTurn = {};
      this.pinStates = {};
      this.inspectedRoomId = null;
      this.historyUndo = [];
      this.historyRedo = [];
      this.archiveProbed = false;
      this.archiveProbeInFlight = false;
      this.archiveSupported = false;
      this.archiveOpen = false;
      this.archiveLoading = false;
      this.archiveEntries = [];
      this.archiveMessage = undefined;
      this.stopCameraTween();
      this.stopWheelMomentum();
      this.liveUi.closePalette();
      this.popovers.close();
      this.sheets.close(false);
      this.macroRenderer.invalidate();
      const saved = this.loadSavedView(snapshot.chatId);
      if (saved) {
        restoredView = saved;
        this.macroCamera = { ...saved.macroCamera };
        this.interiorCamera = { ...saved.interiorCamera };
        this.activeZ = saved.activeZ;
        this.floorMode = saved.floorMode;
        this.viewAngle = saved.viewAngle;
        this.interiorMode = saved.interiorMode;
        if (saved.view === "interior") {
          const location = snapshot.world?.locations.find((candidate) => candidate.id === saved.activeLocationId);
          if (location?.slotId && snapshot.variants[location.slotId] && snapshot.state.activeVariants[location.slotId]) {
            this.view = "interior";
            this.activeLocationId = location.id;
            this.activeSlotId = location.slotId;
          }
        } else if (saved.activeLocationId && snapshot.world?.locations.some((candidate) => candidate.id === saved.activeLocationId)) {
          this.activeLocationId = saved.activeLocationId;
        }
      }
    }
    const state = snapshot.state;
    const slots = Object.keys(state.activeVariants);
    if (!this.activeSlotId || !state.activeVariants[this.activeSlotId]) {
      this.activeSlotId = slots[0] ?? null;
    }
    this.activeVariantId = this.activeSlotId ? state.activeVariants[this.activeSlotId] ?? null : null;
    if (this.view === "interior") {
      const location = snapshot.world?.locations.find((candidate) => candidate.id === this.activeLocationId);
      if (!location || !location.slotId || !this.activeSlotId || location.slotId !== this.activeSlotId || !state.activeVariants[this.activeSlotId]) {
        this.view = "macro";
        this.selection = null;
        this.reparentMode = false;
      } else {
        const variant = snapshot.variants[this.activeSlotId];
        if (!variant) {
          this.view = "macro";
          this.selection = null;
          this.reparentMode = false;
        } else {
          this.syncInteriorVariant(snapshot, variant);
        }
      }
    }
    if (restoredView) {
      const rect = this.shell.stage.getBoundingClientRect();
      this.macroCamera.zoom = clamp(this.macroCamera.zoom, MACRO_MIN_ZOOM, MACRO_MAX_ZOOM);
      if (rect.width > 1 && rect.height > 1) {
        this.clampMacroCamera(rect.width, rect.height);
      }
      if (this.view === "interior" && this.interiorLayout) {
        if (this.interiorLayout.floors.some((floor) => floor.z === restoredView.activeZ)) {
          this.activeZ = restoredView.activeZ;
        }
        this.interiorCamera = { ...restoredView.interiorCamera };
        this.interiorCamera.zoom = clamp(this.interiorCamera.zoom, ISO_MIN_ZOOM, ISO_MAX_ZOOM);
        if (rect.width > 1 && rect.height > 1) {
          this.clampInteriorCamera();
        }
      }
    }
    this.focusAfterSnapshot(snapshot);
    this.finishPendingMoveTrail(snapshot);
    this.advanceFollow(previous, snapshot);
    if (restoredView) {
      this.follow = { ...this.follow, paused: restoredView.followPaused };
    }
    if (this.selection) {
      if (this.selection.kind === "entity") {
        if (!state.entities[this.selection.id])
          this.selection = null;
      } else if (this.activeSlotId) {
        const variant = snapshot.variants[this.activeSlotId];
        if (!variant || this.selection.kind === "room" && !variant.rooms.some((room) => room.id === this.selection?.id) || this.selection.kind === "anchor" && !variant.anchors.some((anchor) => anchor.id === this.selection?.id) || this.selection.kind === "door" && !variant.doors.some((door) => door.id === this.selection?.id) || this.selection.kind === "stair" && !variant.stairs.some((stair) => stair.id === this.selection?.id)) {
          this.selection = null;
        }
      } else {
        this.selection = null;
      }
    }
    this.updateChrome();
    this.requestRender();
    if (notice) {
      this.notify(notice.message, notice.level, notice.level !== "info");
    } else if (snapshot.journal.stale > 0) {
      this.shell.setStatus(`${snapshot.journal.stale} edited update${snapshot.journal.stale === 1 ? "" : "s"} not re-routed — open Sync status to accept or re-route`, "warn");
    } else if (chatChanged) {
      this.shell.setStatus(snapshot.viewMode === "demo" ? "Offline starter scene" : "Map ready", "ok");
    } else if (snapshot.lastSync) {
      this.shell.setStatus(this.syncSummary(snapshot.lastSync), snapshot.lastSync.outcome === "error" ? "warn" : "info");
    }
    this.notifyHostStatus();
  }
  syncInteriorVariant(snapshot, variant) {
    const signature = JSON.stringify(variant);
    const variantChanged = this.interiorVariantId !== variant.id || this.interiorSlotId !== variant.slotId;
    const contentChanged = signature !== this.interiorVariantSignature;
    if (!variantChanged && !contentChanged && this.interiorLayout)
      return;
    const layout = layoutVariant(variant);
    const width = this.shell.stage.getBoundingClientRect().width;
    const height = this.shell.stage.getBoundingClientRect().height;
    if (variantChanged) {
      this.fitInteriorCamera(layout, width, height);
      this.activeZ = this.chooseInitialFloor(layout, snapshot.state, variant.slotId);
      this.selection = null;
      this.reparentMode = false;
    } else {
      if (!layout.floors.some((floor) => floor.z === this.activeZ)) {
        this.activeZ = this.chooseInitialFloor(layout, snapshot.state, variant.slotId);
      }
    }
    this.interiorLayout = layout;
    this.interiorVariantSignature = signature;
    this.interiorVariantId = variant.id;
    this.interiorSlotId = variant.slotId;
  }
  chooseInitialFloor(layout, state, slotId) {
    const roomFloors = new Map(layout.rooms.map((room) => [room.room.id, room.floor]));
    const characters = Object.values(state.entities).filter((entity) => entity.slotId === slotId && !entity.archived && entity.tier === "main_ensemble" && (entity.kind === "character" || entity.kind === "persona") && entity.roomId);
    const pool = characters.length > 0 ? characters : Object.values(state.entities).filter((entity) => entity.slotId === slotId && !entity.archived && entity.tier === "main_ensemble");
    let best = null;
    for (const entity of pool) {
      const floor = entity.roomId ? roomFloors.get(entity.roomId) : undefined;
      if (floor === undefined)
        continue;
      best = best === null ? floor : Math.max(best, floor);
    }
    return best ?? layout.floors[0]?.z ?? 0;
  }
  focusAfterSnapshot(snapshot) {
    if (!this.focusEntityId)
      return;
    const entity = snapshot.state.entities[this.focusEntityId];
    this.focusEntityId = null;
    if (!entity || !entity.slotId)
      return;
    if (this.activeSlotId !== entity.slotId)
      return;
    if (this.view !== "interior")
      return;
    const variant = snapshot.variants[entity.slotId];
    const room = variant?.rooms.find((candidate) => candidate.id === entity.roomId);
    if (room)
      this.activeZ = room.floor ?? 0;
  }
  updateChrome() {
    const snapshot = this.snapshot;
    if (!snapshot) {
      this.shell.setBreadcrumb([{ label: this.shell.hudTitle.textContent ?? "Spatial Map" }]);
      this.shell.setHud("Spatial Map", "Waiting for the backend…");
      this.shell.setSelected("");
      this.shell.setVariantOptions([], null);
      this.shell.variantSelect.disabled = true;
      this.setButtonEnabled("addRoom", false);
      this.setButtonEnabled("addAnchor", false);
      this.setButtonEnabled("linkDoor", false);
      this.setButtonEnabled("move", false);
      this.setButtonEnabled("renameDelete", false);
      this.setButtonEnabled("promote", false);
      this.setButtonEnabled("undoSwap", false);
      this.setButtonEnabled("generateWorld", false);
      this.setButtonEnabled("deleteWorld", false);
      this.setButtonEnabled("generateLocation", false);
      this.setButtonEnabled("generateVariant", false);
      this.setButtonEnabled("rework", false);
      this.setButtonEnabled("duplicateVariant", false);
      this.setButtonEnabled("copyVariant", false);
      this.setButtonEnabled("layout", false);
      this.setButtonEnabled("removeLink", false);
      this.shell.attachBar.hidden = true;
      this.shell.unmappedLayer.replaceChildren();
      this.shell.flagBar.hidden = true;
      this.refreshLiveUi();
      return;
    }
    if (!snapshot.world || !snapshot.bound) {
      this.shell.setBreadcrumb([{ label: "No world attached" }]);
      this.shell.setHud("Unbound chat", "Attach or generate a world to begin spatial tracking.");
      this.shell.setSelected("");
      this.shell.setVariantOptions([], null);
      this.shell.variantSelect.disabled = true;
      this.shell.setDemo(snapshot.viewMode === "demo", undefined);
      this.shell.buttons.syncNow.textContent = "Sync now";
      for (const name of [
        "addRoom",
        "addAnchor",
        "linkDoor",
        "move",
        "renameDelete",
        "promote",
        "undoSwap",
        "generateLocation",
        "deleteWorld",
        "generateVariant",
        "rework",
        "duplicateVariant",
        "copyVariant",
        "layout",
        "removeLink"
      ]) {
        this.setButtonEnabled(name, false);
      }
      this.setButtonEnabled("generateWorld", true);
      this.updateFloorBar(undefined, false);
      this.shell.root.dataset.view = this.view;
      this.shell.footer.dataset.context = "none";
      this.updateOverlayPanels(snapshot);
      this.refreshLiveUi();
      return;
    }
    const world = snapshot.world;
    const variant = this.activeSlotId ? snapshot.variants[this.activeSlotId] : undefined;
    const interior = this.view === "interior" && Boolean(variant);
    const location = world.locations.find((candidate) => candidate.id === this.activeLocationId);
    const selectedEntity = this.selection?.kind === "entity" ? snapshot.state.entities[this.selection.id] : undefined;
    const selectedRoom = this.selection?.kind === "room" ? variant?.rooms.find((room) => room.id === this.selection?.id) : undefined;
    const selectedAnchor = this.selection?.kind === "anchor" ? variant?.anchors.find((anchor) => anchor.id === this.selection?.id) : undefined;
    const selectedDoor = this.selection?.kind === "door" ? variant?.doors.find((door) => door.id === this.selection?.id) : undefined;
    const selectedStair = this.selection?.kind === "stair" ? variant?.stairs.find((stair) => stair.id === this.selection?.id) : undefined;
    if (interior && location && variant) {
      this.shell.setBreadcrumb([
        { label: world.name, onClick: () => this.backToMacro() },
        { label: location.name, onClick: () => this.backToMacro() },
        { label: variant.name }
      ]);
      const layout = this.interiorLayout;
      const warnings = layout?.warnings.map((warning) => warning.message) ?? [];
      const activeRoomId = Object.values(snapshot.state.entities).find((entity) => entity.tier === "main_ensemble" && !entity.archived && entity.slotId === variant.slotId && entity.roomId)?.roomId;
      const activeRoomName = variant.rooms.find((room) => room.id === activeRoomId)?.name;
      const occupants = Object.values(snapshot.state.entities).filter((entity) => entity.tier === "main_ensemble" && !entity.archived && entity.slotId === variant.slotId && entity.roomId === activeRoomId).map((entity) => entity.name).join(", ");
      const meta = activeRoomName ? `${activeRoomName}${occupants ? ` · ${occupants}` : ""}` : `${variant.rooms.length} rooms`;
      this.shell.hudMeta.title = `${variant.rooms.length} rooms · ${variant.anchors.length} anchors · ${variant.floors.length} floors · ${snapshot.journal.entries} journal · rev ${snapshot.revision}`;
      this.shell.setHud(`${location.name} / ${variant.name}`, meta, warnings.slice(0, 2));
    } else {
      this.shell.setBreadcrumb([{ label: world.name }]);
      const warnings = snapshot.capWarnings.map((warning) => warning.message);
      this.shell.setHud("", `${world.locations.length} locations · ${world.districts.length} districts · ${townLayoutArchetype(world) === "planned_grid" ? "planned grid" : "organic hamlet"}${warnings.length > 0 ? ` · ${warnings.length} warning${warnings.length === 1 ? "" : "s"}` : ""}`, warnings.slice(0, 2));
    }
    const relationPhrase = (relation) => {
      switch (relation) {
        case "on":
          return "is on";
        case "under":
          return "is under";
        case "behind":
          return "is behind";
        case "beside":
          return "is beside";
        case "leaning_on":
          return "is leaning against";
        case "seated_at":
          return "is seated at";
        case "attached_to":
          return "is attached to";
        case "held_by":
          return "is held by";
        case "in":
        default:
          return "is in";
      }
    };
    const selectedParent = selectedEntity?.parentId ? variant?.anchors.find((anchor) => anchor.id === selectedEntity.parentId)?.label ?? snapshot.state.entities[selectedEntity.parentId]?.name : undefined;
    const selectedRoomName = variant?.rooms.find((room) => room.id === selectedEntity?.roomId)?.name;
    const selectedText = selectedEntity ? selectedParent ? `${selectedEntity.name} ${relationPhrase(selectedEntity.relation)} ${selectedParent}.` : selectedRoomName ? `${selectedEntity.name} is in ${selectedRoomName}.` : selectedEntity.name : selectedRoom ? `${selectedRoom.name} · ${selectedRoom.role}` : selectedAnchor ? `${selectedAnchor.label} · ${selectedAnchor.semanticTag}` : selectedDoor ? `Door · ${variant?.rooms.find((room) => room.id === selectedDoor.aRoomId)?.name ?? selectedDoor.aRoomId} ↔ ${variant?.rooms.find((room) => room.id === selectedDoor.bRoomId)?.name ?? selectedDoor.bRoomId}${selectedDoor.locked ? " · locked" : ""}` : selectedStair ? `${selectedStair.kind} · ${variant?.rooms.find((room) => room.id === selectedStair.fromRoomId)?.name ?? selectedStair.fromRoomId} ⇄ ${variant?.rooms.find((room) => room.id === selectedStair.toRoomId)?.name ?? selectedStair.toRoomId}${selectedStair.locked ? " · locked" : ""}` : "none";
    this.shell.setSelected(selectedText);
    this.shell.setDemo(snapshot.viewMode === "demo", snapshot.viewMode === "demo" ? snapshot.hostChatId ? "Back to chat" : "Demo" : "Demo scene");
    this.shell.buttons.syncNow.textContent = snapshot.journal.stale > 0 ? "Re-sync" : "Sync now";
    const choice = this.activeSlotId ? snapshot.variantChoices[this.activeSlotId] ?? (variant ? [{ id: variant.id, name: variant.name }] : []) : [];
    const activeVariant = this.activeSlotId ? snapshot.state.activeVariants[this.activeSlotId] ?? null : null;
    this.shell.setVariantOptions(choice, activeVariant);
    this.shell.variantSelect.disabled = !this.activeSlotId || choice.length < 2;
    this.setButtonEnabled("addRoom", interior);
    this.setButtonEnabled("addAnchor", interior);
    this.setButtonEnabled("linkDoor", interior);
    this.setButtonEnabled("move", interior);
    this.setButtonEnabled("renameDelete", Boolean(this.selection && (this.selection.kind === "entity" || this.selection.kind === "room" || this.selection.kind === "anchor")));
    this.setButtonEnabled("promote", Boolean(this.selection?.kind === "entity"));
    this.setButtonEnabled("undoSwap", snapshot.journal.canUndoSwap);
    this.setButtonEnabled("generateWorld", true);
    const canDeleteWorld = snapshot.viewMode !== "demo" && world.id !== STARTER_WORLD_ID;
    this.setButtonEnabled("deleteWorld", canDeleteWorld);
    this.shell.buttons.deleteWorld.title = world.id === STARTER_WORLD_ID ? "The Harbor Row starter world cannot be deleted." : "Delete the current world, its interiors and caches.";
    this.setButtonEnabled("generateLocation", true);
    this.setButtonEnabled("generateVariant", interior);
    this.setButtonEnabled("rework", interior);
    this.shell.buttons.rework.title = interior ? "Preview a rework report for this interior: keep rooms, improve connections, sizes, furniture and layout." : "Open an interior first, then plan its rework.";
    this.shell.buttons.generateVariant.title = interior ? "Generate an alternative layout for this place." : "Open a place first, then generate another layout.";
    this.shell.buttons.generateLocation.title = "Generate one new place for this map, with its first interior.";
    this.shell.buttons.generateWorld.title = "Generate a new town and attach it to this chat. The current world stays in the library.";
    this.setButtonEnabled("duplicateVariant", interior);
    this.setButtonEnabled("copyVariant", interior);
    this.setButtonEnabled("layout", interior);
    this.shell.buttons.layout.title = interior ? "Drag rooms to rearrange the floorplan." : "Open a place first to move its rooms.";
    this.setButtonEnabled("removeLink", Boolean(selectedDoor || selectedStair));
    this.shell.buttons.layout.dataset.active = this.layoutMode ? "true" : "false";
    this.shell.buttons.layout.textContent = this.layoutMode ? "Done Moving" : "Move Rooms";
    this.setButtonEnabled("display", true);
    this.shell.buttons.move.dataset.active = this.reparentMode ? "true" : "false";
    this.shell.buttons.promote.textContent = selectedEntity?.tier === "main_ensemble" ? "Demote" : selectedEntity?.tier === "supporting_npc" ? "Promote" : "Promote / Demote";
    this.shell.root.dataset.view = this.view;
    this.syncSurfaceChrome();
    this.shell.footer.dataset.context = interior ? "interior" : "macro";
    this.updateFloorBar(variant, interior);
    this.updateOverlayPanels(snapshot);
    this.refreshLiveUi();
  }
  advanceFollow(previous, snapshot) {
    const chatChanged = !previous || previous.chatId !== snapshot.chatId || previous.viewMode !== snapshot.viewMode;
    const worldChanged = Boolean(previous && previous.worldId !== snapshot.worldId);
    if (worldChanged && !chatChanged) {
      this.visited = new Set;
      this.lastSeenTurn = {};
      this.pinStates = {};
      this.inspectedRoomId = null;
      this.historyUndo = [];
      this.historyRedo = [];
      this.archiveProbed = false;
      this.archiveSupported = false;
      this.archiveEntries = [];
      this.archiveOpen = false;
      this.stopCameraTween();
      this.liveUi.closePalette();
    }
    const sceneCut = chatChanged || worldChanged || this.follow.chatKey === null;
    if (sceneCut) {
      const configured = readFollowCameraDefault(snapshot) ?? this.loadFollowPreference();
      this.follow = { ...this.follow, mode: configured ?? "featured_npc" };
    }
    const result = reduceFollow(this.follow, { type: "snapshot", prev: previous, next: snapshot, now: Date.now() }, this.followPrefs);
    this.follow = result.state;
    this.applyFollowEffects(result.effects);
    const visible = this.computeVisibleEntityIds();
    if (this.follow.mode !== "free" && this.follow.target && !this.follow.paused) {
      visible.add(this.follow.target.entityId);
    }
    for (const entityId of visible)
      this.lastSeenTurn[entityId] = this.follow.turn;
    if (sceneCut && this.mapMode === "build")
      this.probeArchive();
  }
  applyFollowEffects(effects) {
    for (const effect of effects) {
      if (effect.type !== "camera")
        continue;
      if (this.mapMode !== "play" || !this.visible)
        continue;
      this.followCameraTo(effect.target, effect.cause);
    }
  }
  followCameraTo(target, cause) {
    const snapshot = this.snapshot;
    if (!snapshot?.world)
      return;
    const hasInterior = Boolean(target.slotId && snapshot.variants[target.slotId]);
    if (this.view !== "interior") {
      if (cause === "focus" || cause === "location" || cause === "room" || cause === "floor") {
        this.panMacroTo(target.locationId);
      }
      return;
    }
    const sameLocation = this.activeLocationId === target.locationId;
    if (!sameLocation) {
      if (hasInterior && target.slotId) {
        this.enterLocation(target.locationId, {
          pauseFollow: false,
          transition: true,
          floor: target.floor
        });
        this.focusInteriorRoom(target.roomId, { inspect: false });
      } else {
        this.backToMacro({ pauseFollow: false, transition: true });
        this.panMacroTo(target.locationId);
      }
      return;
    }
    if (target.roomId) {
      this.focusInteriorRoom(target.roomId, { inspect: false, floor: target.floor });
    } else if (target.floor !== this.activeZ) {
      const floor = target.floor;
      this.runTransition("floor", () => this.setActiveFloor(floor, false));
    }
  }
  pauseFollowFromManual() {
    this.stopCameraTween();
    if (this.follow.mode === "free")
      return;
    const result = reduceFollow(this.follow, { type: "manual" }, this.followPrefs);
    if (result.state === this.follow)
      return;
    this.follow = result.state;
    this.refreshLiveUi();
    this.notifyHostStatus();
  }
  relockFollow() {
    const snapshot = this.snapshot;
    if (!snapshot || this.follow.mode === "free")
      return;
    this.stopCameraTween();
    const result = reduceFollow(this.follow, { type: "relock", snapshot, now: Date.now() }, this.followPrefs);
    this.follow = result.state;
    this.applyFollowEffects(result.effects);
    this.refreshLiveUi();
    this.notifyHostStatus();
  }
  changeFollowMode(mode) {
    const snapshot = this.snapshot;
    if (!snapshot)
      return;
    if (mode === "pov" && !resolvePovEntity(snapshot, this.followPrefs)) {
      this.notify("No persona is tracked for this chat (or persona tracking is off).", "warn", true);
      return;
    }
    if (mode === this.follow.mode && !this.follow.paused)
      return;
    this.stopCameraTween();
    const result = reduceFollow(this.follow, { type: "set_mode", mode, snapshot, now: Date.now() }, this.followPrefs);
    this.follow = result.state;
    this.persistFollowPreference(mode);
    this.applyFollowEffects(result.effects);
    this.refreshLiveUi();
    this.notifyHostStatus();
  }
  flipSplitParty() {
    const snapshot = this.snapshot;
    if (!snapshot)
      return;
    const info = splitParty(snapshot, this.follow.mode, this.followPrefs);
    if (!info)
      return;
    this.changeFollowMode(info.switchTo);
  }
  loadFollowPreference() {
    try {
      const raw = window.localStorage.getItem("spindle_map.follow.v1");
      if (!raw)
        return null;
      const direct = normalizeFollowMode(raw);
      if (direct)
        return direct;
      const parsed = JSON.parse(raw);
      if (typeof parsed === "string")
        return normalizeFollowMode(parsed);
      if (parsed && typeof parsed === "object") {
        return normalizeFollowMode(parsed.mode);
      }
    } catch {}
    return null;
  }
  persistFollowPreference(mode) {
    try {
      window.localStorage.setItem("spindle_map.follow.v1", mode);
    } catch {}
  }
  setMapMode(mode) {
    if (this.mapMode === mode)
      return;
    this.setMoreMenuOpen(false);
    this.mapMode = mode;
    this.shell.root.dataset.mode = mode;
    this.liveUi.setMode(mode);
    if (mode === "play") {
      this.reparentMode = false;
      this.layoutMode = false;
      this.shell.buttons.move.dataset.active = "false";
      this.shell.buttons.layout.dataset.active = "false";
      if (this.drag || this.pan || this.roomDrag || this.pinch) {
        this.cancelPointerGesture();
      } else if (this.layoutPreviewVariant) {
        this.restoreLayoutPreview();
      }
      this.popovers.close();
      this.sheets.close(false);
      this.stopWheelMomentum();
    } else {
      this.closeInspect();
      this.probeArchive();
    }
    this.updateChrome();
    this.requestRender();
    this.notifyHostStatus();
    this.notify(mode === "build" ? "Build mode" : "Play mode", "info");
  }
  primaryTransit() {
    const list = readAllInTransit(this.snapshot);
    return list[0] ?? null;
  }
  computeVisibleEntityIds() {
    const visible = new Set;
    const snapshot = this.snapshot;
    if (!snapshot?.world)
      return visible;
    const rect = this.shell.stage.getBoundingClientRect();
    if (this.view === "macro") {
      for (const entity of eligibleEntities(snapshot)) {
        const location = snapshot.world.locations.find((candidate) => candidate.id === entity.locationId);
        if (!location)
          continue;
        const point = macroScreenPoint({ x: location.x, y: location.y }, this.macroCamera, rect.width, rect.height, snapshot.world);
        if (point.x >= -18 && point.x <= rect.width + 18 && point.y >= -18 && point.y <= rect.height + 18) {
          visible.add(entity.id);
        }
      }
      return visible;
    }
    const variant = this.activeSlotId ? snapshot.variants[this.activeSlotId] : undefined;
    for (const entity of eligibleEntities(snapshot)) {
      if (entity.locationId !== this.activeLocationId)
        continue;
      if (variant) {
        if (entity.slotId && entity.slotId !== variant.slotId)
          continue;
        const room = roomForEntity(variant, snapshot, entity);
        if (room && (room.floor ?? 0) !== this.activeZ)
          continue;
      }
      visible.add(entity.id);
    }
    return visible;
  }
  macroBreadcrumbs() {
    return this.follow.trail.slice(-3).filter((entry) => entry.fromLocationId !== entry.toLocationId).map((entry) => ({
      fromLocationId: entry.fromLocationId,
      toLocationId: entry.toLocationId
    }));
  }
  interiorBreadcrumbs() {
    const snapshot = this.snapshot;
    const slotId = this.activeSlotId;
    const layout = this.interiorLayout;
    if (!snapshot || !slotId || !layout)
      return [];
    const breadcrumbs = [];
    for (const entry of this.follow.trail.slice(-3)) {
      const fromParts = entry.fromKey.split("|");
      const toParts = entry.toKey.split("|");
      if (fromParts.length < 5 || toParts.length < 5)
        continue;
      if (fromParts[0] !== toParts[0])
        continue;
      if (fromParts[1] !== slotId || toParts[1] !== slotId)
        continue;
      const fromPlacement = layout.rooms.find((candidate) => candidate.room.id === fromParts[2]);
      const toPlacement = layout.rooms.find((candidate) => candidate.room.id === toParts[2]);
      if (!fromPlacement || !toPlacement)
        continue;
      breadcrumbs.push({
        from: {
          x: fromPlacement.x + fromPlacement.w / 2,
          y: fromPlacement.y + fromPlacement.h / 2,
          floor: fromPlacement.floor
        },
        to: {
          x: toPlacement.x + toPlacement.w / 2,
          y: toPlacement.y + toPlacement.h / 2,
          floor: toPlacement.floor
        }
      });
    }
    return breadcrumbs;
  }
  loadVisited(chatId) {
    try {
      const raw = window.localStorage.getItem(`spindle_map.visited.v1:${chatId}`);
      if (!raw)
        return new Set;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed))
        return new Set;
      return new Set(parsed.filter((value) => typeof value === "string"));
    } catch {
      return new Set;
    }
  }
  savedViewKey(chatId) {
    return `${VIEW_STORAGE_PREFIX}${chatId}`;
  }
  loadSavedView(chatId) {
    try {
      return parseSavedMapView(window.localStorage.getItem(this.savedViewKey(chatId)));
    } catch {
      return null;
    }
  }
  currentSavedView() {
    return {
      version: 1,
      view: this.view,
      activeLocationId: this.activeLocationId,
      activeZ: this.activeZ,
      macroCamera: { ...this.macroCamera },
      interiorCamera: { ...this.interiorCamera },
      interiorMode: this.interiorMode,
      floorMode: this.floorMode,
      viewAngle: this.viewAngle,
      followPaused: this.follow.paused
    };
  }
  persistCurrentView() {
    const snapshot = this.snapshot;
    if (!snapshot?.chatId || snapshot.viewMode !== "chat" || !snapshot.world)
      return;
    const payload = JSON.stringify(this.currentSavedView());
    if (payload === this.lastPersistedView)
      return;
    try {
      window.localStorage.setItem(this.savedViewKey(snapshot.chatId), payload);
      this.lastPersistedView = payload;
    } catch {}
  }
  scheduleViewPersist() {
    const snapshot = this.snapshot;
    if (!snapshot?.chatId || snapshot.viewMode !== "chat" || !snapshot.world)
      return;
    if (this.viewPersistTimer !== null)
      window.clearTimeout(this.viewPersistTimer);
    this.viewPersistTimer = window.setTimeout(() => {
      this.viewPersistTimer = null;
      this.persistCurrentView();
    }, VIEW_PERSIST_DELAY_MS);
  }
  flushViewPersist() {
    if (this.viewPersistTimer !== null) {
      window.clearTimeout(this.viewPersistTimer);
      this.viewPersistTimer = null;
    }
    this.persistCurrentView();
  }
  persistVisited() {
    const chatId = this.snapshot?.chatId;
    if (!chatId)
      return;
    try {
      window.localStorage.setItem(`spindle_map.visited.v1:${chatId}`, JSON.stringify([...this.visited]));
    } catch {}
  }
  markVisited(locationId) {
    if (this.visited.has(locationId))
      return;
    this.visited.add(locationId);
    this.persistVisited();
    this.refreshLiveUi();
  }
  refreshLiveUi() {
    const snapshot = this.snapshot;
    const canPov = Boolean(snapshot && resolvePovEntity(snapshot, this.followPrefs));
    const split = snapshot ? splitParty(snapshot, this.follow.mode, this.followPrefs) : null;
    const transit = this.primaryTransit();
    this.liveUi.renderFollow({
      mode: this.follow.mode,
      canPov,
      pillLabel: followPillLabel(this.follow),
      split,
      transit: transit ? {
        ...transit,
        fromName: locationNameFor(snapshot, transit.fromLocationId) ?? undefined,
        toName: locationNameFor(snapshot, transit.toLocationId ?? undefined) ?? undefined
      } : null
    });
    this.pinStates = snapshot ? locationPinStates(snapshot, this.visited) : {};
    let stack = null;
    if (snapshot && this.view === "interior" && this.activeSlotId && this.activeLocationId) {
      const variant = snapshot.variants[this.activeSlotId];
      if (variant)
        stack = buildFloorStack(snapshot, variant, this.activeZ);
    }
    this.liveUi.setFloorStack(stack);
    const inspectOpen = Boolean(this.inspectedRoomId && snapshot && this.view === "interior");
    if (snapshot?.world && !inspectOpen) {
      const visible = this.computeVisibleEntityIds();
      if (this.follow.mode !== "free" && this.follow.target && !this.follow.paused) {
        visible.add(this.follow.target.entityId);
      }
      this.liveUi.setGhosts(ghostTokens(snapshot, visible, this.lastSeenTurn, this.follow.turn));
    } else {
      this.liveUi.setGhosts([]);
    }
    if (this.inspectedRoomId && snapshot && this.view === "interior" && this.activeSlotId && this.activeLocationId) {
      const variant = snapshot.variants[this.activeSlotId];
      const location = snapshot.world?.locations.find((candidate) => candidate.id === this.activeLocationId);
      const card = buildInspectCard(snapshot, variant, location, this.inspectedRoomId);
      if (card) {
        this.liveUi.setInspect(card, this.inspectWhyLine());
      } else {
        this.inspectedRoomId = null;
        this.liveUi.setInspect(null);
      }
    } else {
      this.liveUi.setInspect(null);
    }
    this.refreshHistoryUi();
    this.liveUi.setArchiveAvailable(this.archiveSupported);
    this.liveUi.setArchivePanel(this.archiveState());
    this.liveUi.setPaletteItems(buildQuickJumpItems(snapshot));
    this.liveUi.relayout();
  }
  inspectWhyLine() {
    const snapshot = this.snapshot;
    if (!snapshot)
      return null;
    const parts = [];
    const trail = this.follow.trail[this.follow.trail.length - 1];
    if (trail) {
      parts.push(`Last move: ${trail.entityName} → ${trail.toLocationName}${trail.toRoomName ? ` · ${trail.toRoomName}` : ""}`);
    }
    const trace = readLastMoveTrace(snapshot) ?? eligibleEntities(snapshot).map((entity) => readEntityTrace(entity)).find((candidate) => Boolean(candidate)) ?? null;
    const text = formatMoveTrace(trace);
    if (text)
      parts.push(`Why? ${text}`);
    return parts.length > 0 ? parts.join(" · ") : null;
  }
  openRoomInspect(roomId) {
    const variant = this.activeVariant()?.variant;
    if (!variant?.rooms.some((room) => room.id === roomId))
      return;
    this.popovers.close();
    this.liveUi.setTip(null);
    this.inspectedRoomId = roomId;
    this.refreshLiveUi();
  }
  closeInspect() {
    if (this.inspectedRoomId === null)
      return;
    this.inspectedRoomId = null;
    this.refreshLiveUi();
  }
  handleInspectExit(exit) {
    if (exit.outside || exit.kind === "outside") {
      this.pauseFollowFromManual();
      this.backToMacro({ pauseFollow: false, transition: true });
      this.closeInspect();
      return;
    }
    if (!exit.targetRoomId)
      return;
    this.pauseFollowFromManual();
    this.focusInteriorRoom(exit.targetRoomId, {
      inspect: true,
      ...exit.targetFloor !== undefined ? { floor: exit.targetFloor } : {}
    });
  }
  handleInspectAnchor(anchor) {
    const locationId = this.activeLocationId;
    if (!locationId)
      return;
    const request = {
      locationId,
      name: anchor.label,
      line: anchor.actionLine,
      interiorQueued: false,
      action: "interact",
      targetLabel: anchor.label
    };
    this.emitGoHereRequest(request);
    this.notify(`Drafted "${anchor.label}" in the composer.`, "info");
  }
  handleQuickJump(item) {
    switch (item.kind) {
      case "go_here":
        if (item.locationId)
          this.goHere(item.locationId);
        return;
      case "character":
        if (item.entityId)
          this.quickJumpToEntity(item.entityId);
        return;
      case "location": {
        if (!item.locationId)
          return;
        this.pauseFollowFromManual();
        this.stopCameraTween();
        if (this.view === "interior") {
          this.backToMacro({ pauseFollow: false, transition: true });
        }
        this.panMacroTo(item.locationId);
        return;
      }
      case "room": {
        if (!item.locationId || !item.roomId)
          return;
        this.pauseFollowFromManual();
        this.quickJumpToRoom(item.locationId, item.roomId, item.floor ?? 0);
        return;
      }
    }
  }
  quickJumpToEntity(entityId) {
    const snapshot = this.snapshot;
    const entity = snapshot?.state.entities[entityId];
    if (!snapshot || !entity)
      return;
    const target = resolveTarget(snapshot, entity);
    if (!target) {
      this.notify("That character is not on the map yet.", "warn", true);
      return;
    }
    this.pauseFollowFromManual();
    this.stopCameraTween();
    const hasInterior = Boolean(target.slotId && snapshot.variants[target.slotId]);
    if (hasInterior) {
      if (this.view !== "interior" || this.activeLocationId !== target.locationId) {
        this.enterLocation(target.locationId, {
          pauseFollow: false,
          transition: true,
          floor: target.floor
        });
      }
      this.focusInteriorRoom(target.roomId, { inspect: false, floor: target.floor });
    } else {
      if (this.view === "interior") {
        this.backToMacro({ pauseFollow: false, transition: true });
      }
      this.panMacroTo(target.locationId);
    }
  }
  quickJumpToRoom(locationId, roomId, floor) {
    const snapshot = this.snapshot;
    const location = snapshot?.world?.locations.find((candidate) => candidate.id === locationId);
    if (!snapshot || !location)
      return;
    const hasInterior = Boolean(location.slotId && snapshot.variants[location.slotId]);
    if (this.view !== "interior" || this.activeLocationId !== locationId) {
      if (hasInterior) {
        this.enterLocation(locationId, { pauseFollow: false, transition: true, floor });
        this.closeInspect();
      } else {
        if (this.view === "interior") {
          this.backToMacro({ pauseFollow: false, transition: true });
        }
        this.panMacroTo(locationId);
        return;
      }
    }
    this.focusInteriorRoom(roomId, {
      inspect: this.mapMode === "play",
      floor
    });
  }
  focusInteriorRoom(roomId, options = {}) {
    if (!roomId || this.view !== "interior" || !this.interiorLayout)
      return;
    const placement = this.interiorLayout.rooms.find((candidate) => candidate.room.id === roomId);
    if (!placement)
      return;
    const targetFloor = options.floor ?? placement.room.floor ?? 0;
    const apply = () => {
      if (targetFloor !== this.activeZ)
        this.setActiveFloor(targetFloor, false);
      if (options.inspect && this.mapMode === "play")
        this.inspectedRoomId = roomId;
      const zoom = clamp(Math.max(this.interiorCamera.zoom, 1.05), ISO_MIN_ZOOM, ISO_MAX_ZOOM);
      this.startCameraTween("interior", {
        x: placement.x + placement.w / 2,
        y: placement.y + placement.h / 2,
        zoom
      }, 300);
      this.updateChrome();
    };
    if (targetFloor !== this.activeZ)
      this.runTransition("floor", apply);
    else
      apply();
  }
  refreshHistoryUi() {
    this.liveUi.setHistory({
      undoLabel: historyLabel(this.historyUndo, "Undo"),
      redoLabel: historyLabel(this.historyRedo, "Redo"),
      canUndo: this.historyUndo.length > 0,
      canRedo: this.historyRedo.length > 0
    });
  }
  undoEdit() {
    if (this.mapMode !== "build")
      return;
    const entry = this.historyUndo[this.historyUndo.length - 1];
    if (!entry)
      return;
    this.historyUndo = this.historyUndo.slice(0, -1);
    this.historyRedo = pushHistory(this.historyRedo, entry);
    this.refreshHistoryUi();
    this.sendMutation(entry.undo, { skipHistory: true });
    this.notify(`Undid ${entry.label}.`, "info");
  }
  redoEdit() {
    if (this.mapMode !== "build")
      return;
    const entry = this.historyRedo[this.historyRedo.length - 1];
    if (!entry)
      return;
    this.historyRedo = this.historyRedo.slice(0, -1);
    this.historyUndo = pushHistory(this.historyUndo, entry);
    this.refreshHistoryUi();
    this.sendMutation(entry.redo, { skipHistory: true });
    this.notify(`Redid ${entry.label}.`, "info");
  }
  archiveState() {
    return {
      open: this.archiveOpen,
      loading: this.archiveLoading,
      supported: this.archiveSupported,
      entries: this.archiveEntries,
      ...this.archiveMessage ? { message: this.archiveMessage } : {}
    };
  }
  async probeArchive(force = false) {
    if (this.archiveProbed && !force || this.archiveProbeInFlight)
      return;
    const snapshot = this.snapshot;
    const slotId = this.activeSlotId;
    const worldId = snapshot?.worldId;
    if (!snapshot || !slotId || !worldId)
      return;
    this.archiveProbeInFlight = true;
    try {
      const response = await this.sendArchiveRequest({ type: "list_archived_variants", worldId, slotId }, 1500);
      this.archiveEntries = archiveEntriesFromMessage(response, slotId);
      this.archiveSupported = true;
      this.archiveProbed = true;
    } catch {
      this.archiveSupported = false;
      this.archiveProbed = true;
      this.archiveEntries = [];
    } finally {
      this.archiveProbeInFlight = false;
      this.liveUi.setArchiveAvailable(this.archiveSupported);
      if (this.archiveOpen) {
        this.archiveLoading = false;
        this.liveUi.setArchivePanel(this.archiveState());
      }
    }
  }
  sendArchiveRequest(request, timeoutMs = 2000) {
    const snapshot = this.snapshot;
    if (!snapshot)
      return Promise.reject(new Error("The map is still loading."));
    const requestId = this.nextRequestId();
    return new Promise((resolve, reject) => {
      const timeoutId = window.setTimeout(() => {
        const entry = this.pending.get(requestId);
        if (!entry)
          return;
        this.pending.delete(requestId);
        reject(new Error("The archive request timed out."));
      }, timeoutMs);
      this.pending.set(requestId, {
        kind: "archive",
        epoch: this.syncEpoch,
        chatId: snapshot.chatId,
        timeoutId,
        resolve,
        reject
      });
      try {
        this.ctx.sendToBackend({
          ...request,
          requestId,
          chatId: snapshot.chatId
        });
      } catch (error) {
        window.clearTimeout(timeoutId);
        this.pending.delete(requestId);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }
  openArchive() {
    if (!this.archiveSupported) {
      this.notify("This map build does not offer archived layouts yet.", "info");
      return;
    }
    this.archiveOpen = true;
    this.archiveLoading = true;
    this.archiveMessage = undefined;
    this.liveUi.setArchivePanel(this.archiveState());
    this.refreshArchive();
  }
  closeArchive() {
    if (!this.archiveOpen)
      return;
    this.archiveOpen = false;
    this.archiveLoading = false;
    this.liveUi.setArchivePanel(this.archiveState());
  }
  async refreshArchive() {
    const slotId = this.activeSlotId;
    const worldId = this.snapshot?.worldId;
    if (!slotId || !worldId) {
      this.archiveLoading = false;
      this.liveUi.setArchivePanel(this.archiveState());
      return;
    }
    try {
      const response = await this.sendArchiveRequest({ type: "list_archived_variants", worldId, slotId }, 2500);
      this.archiveEntries = archiveEntriesFromMessage(response, slotId);
      this.archiveSupported = true;
      this.archiveProbed = true;
    } catch {
      this.archiveSupported = false;
      this.archiveOpen = false;
      this.liveUi.setArchiveAvailable(false);
    }
    this.archiveLoading = false;
    this.liveUi.setArchivePanel(this.archiveState());
  }
  async restoreArchiveEntry(entry) {
    const slotId = entry.slotId ?? this.activeSlotId ?? undefined;
    const worldId = this.snapshot?.worldId;
    if (!slotId || !worldId)
      return;
    this.archiveMessage = `Restoring ${entry.name}…`;
    this.liveUi.setArchivePanel(this.archiveState());
    const result = await this.awaitMapMutation({ type: "restore_variant", worldId, slotId, archiveFile: entry.archiveFile }, "restore_variant");
    if (!result.ok) {
      this.archiveMessage = result.message ?? "That layout could not be restored.";
      this.liveUi.setArchivePanel(this.archiveState());
      this.notify(this.archiveMessage, "warn", true);
      return;
    }
    this.archiveMessage = undefined;
    this.notify(`Layout "${entry.name}" restored.`, "ok", true);
    await this.refreshArchive();
  }
  prefersReducedMotion() {
    return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  applyCameraTarget(view, target) {
    const rect = this.shell.stage.getBoundingClientRect();
    if (view === "macro") {
      this.macroCamera.x = target.x;
      this.macroCamera.y = target.y;
      this.macroCamera.zoom = target.zoom;
      this.clampMacroCamera(rect.width, rect.height);
    } else {
      this.interiorCamera.x = target.x;
      this.interiorCamera.y = target.y;
      this.interiorCamera.zoom = target.zoom;
      this.clampInteriorCamera();
    }
  }
  stopCameraTween() {
    if (this.cameraTweenRaf !== null)
      cancelAnimationFrame(this.cameraTweenRaf);
    this.cameraTweenRaf = null;
    this.cameraTween = null;
  }
  startCameraTween(view, to, duration) {
    if (view === "macro" !== (this.view === "macro"))
      return;
    const camera = view === "macro" ? this.macroCamera : this.interiorCamera;
    const from = { x: camera.x, y: camera.y, zoom: camera.zoom };
    if (this.prefersReducedMotion() || duration <= 0 || !this.visible || this.destroyed) {
      this.applyCameraTarget(view, to);
      this.requestRender();
      return;
    }
    this.stopCameraTween();
    this.cameraTween = {
      view,
      from,
      to,
      startedAt: performance.now(),
      duration
    };
    const step = () => {
      this.cameraTweenRaf = null;
      const tween = this.cameraTween;
      if (!tween)
        return;
      if (!this.visible || this.destroyed) {
        this.cameraTween = null;
        return;
      }
      const t = Math.min(1, (performance.now() - tween.startedAt) / tween.duration);
      const eased = 1 - Math.pow(1 - t, 3);
      this.applyCameraTarget(tween.view, {
        x: tween.from.x + (tween.to.x - tween.from.x) * eased,
        y: tween.from.y + (tween.to.y - tween.from.y) * eased,
        zoom: tween.from.zoom + (tween.to.zoom - tween.from.zoom) * eased
      });
      this.requestRender();
      if (t < 1)
        this.cameraTweenRaf = requestAnimationFrame(step);
      else
        this.cameraTween = null;
    };
    this.cameraTweenRaf = requestAnimationFrame(step);
  }
  panMacroTo(locationId) {
    const location = this.snapshot?.world?.locations.find((candidate) => candidate.id === locationId);
    if (!location || this.view !== "macro")
      return;
    const zoom = clamp(Math.max(this.macroCamera.zoom, 1.8), MACRO_MIN_ZOOM, MACRO_MAX_ZOOM);
    this.startCameraTween("macro", { x: location.x, y: location.y, zoom }, 340);
  }
  runTransition(kind, action) {
    let overlay = null;
    if (!this.prefersReducedMotion() && this.visible) {
      try {
        const source = this.shell.canvas;
        if (source.width > 1 && source.height > 1) {
          overlay = document.createElement("canvas");
          overlay.className = "sm-transition-frame";
          overlay.width = source.width;
          overlay.height = source.height;
          overlay.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;transition:opacity 220ms ease, transform 220ms ease;";
          const context = overlay.getContext("2d");
          context?.drawImage(source, 0, 0);
        }
      } catch {
        overlay = null;
      }
    }
    action();
    if (!overlay)
      return;
    const frame = overlay;
    this.shell.stage.insertBefore(frame, this.shell.overlay);
    requestAnimationFrame(() => {
      frame.style.opacity = "0";
      frame.style.transform = kind === "floor" ? "translateY(-12px)" : "scale(1.012)";
    });
    window.setTimeout(() => frame.remove(), 300);
  }
  panViewBy(dx, dy) {
    const rect = this.shell.stage.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2)
      return;
    if (this.view === "macro") {
      const fit = macroFitScale(rect.width, rect.height, this.snapshot?.world);
      const scale = Math.max(0.0001, fit * this.macroCamera.zoom);
      this.macroCamera.x += dx / (scale * MACRO_CACHE_W);
      this.macroCamera.y += dy / (scale * MACRO_CACHE_H);
      this.clampMacroCamera(rect.width, rect.height);
    } else if (this.interiorLayout) {
      const fit = this.interiorFitScale(this.interiorLayout, rect.width, rect.height);
      const scale = Math.max(0.0001, fit * this.interiorCamera.zoom);
      this.interiorCamera.x += dx / scale;
      this.interiorCamera.y += dy / scale;
      this.clampInteriorCamera();
    } else {
      return;
    }
    this.requestRender();
  }
  stopWheelMomentum() {
    if (this.wheelMomentum.raf !== null)
      cancelAnimationFrame(this.wheelMomentum.raf);
    this.wheelMomentum.raf = null;
    this.wheelMomentum.vx = 0;
    this.wheelMomentum.vy = 0;
  }
  scheduleWheelMomentum() {
    if (this.wheelMomentum.raf !== null)
      return;
    const step = () => {
      this.wheelMomentum.raf = null;
      const momentum = this.wheelMomentum;
      if (Math.abs(momentum.vx) < 0.05 && Math.abs(momentum.vy) < 0.05) {
        momentum.vx = 0;
        momentum.vy = 0;
        return;
      }
      if (!this.visible || this.destroyed || this.prefersReducedMotion()) {
        momentum.vx = 0;
        momentum.vy = 0;
        return;
      }
      if (performance.now() - momentum.lastWheelAt < 40) {
        momentum.raf = requestAnimationFrame(step);
        return;
      }
      this.panViewBy(momentum.vx, momentum.vy);
      momentum.vx *= 0.9;
      momentum.vy *= 0.9;
      momentum.raf = requestAnimationFrame(step);
    };
    this.wheelMomentum.raf = requestAnimationFrame(step);
  }
  syncSummary(report) {
    const skipped = report.skipped;
    const parts = [`${report.applied} applied`];
    if (skipped > 0)
      parts.push(`${skipped} skipped`);
    if (report.unmapped > 0)
      parts.push(`${report.unmapped} unmapped`);
    const containment = report.containmentSkipped?.length ? ` · containment skipped (${report.containmentSkipped.join("; ")})` : "";
    return `Sync ${report.outcome}: ${parts.join(", ")}${containment}`;
  }
  positionAt(element) {
    const stage = this.shell.stage.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    return {
      x: rect.left - stage.left,
      y: rect.bottom - stage.top
    };
  }
  syncSurfaceChrome() {
    const inPane = Boolean(this.shell.root.closest(".spatial-map-pane"));
    const quick = inPane && this.visible;
    const { buttons, quickbar, mapGroup, moreButton, moreMenu } = this.shell;
    quickbar.hidden = true;
    const interior = this.view === "interior";
    const hasInterior = Boolean(this.activeSlotId);
    const layoutReady = interior && hasInterior;
    const footer = this.shell.footer;
    const topbar = this.shell.root.querySelector(".sm-topbar");
    const variantGroup = footer.querySelector('[data-group="variant"]');
    const editGroup = footer.querySelector('[data-group="edit"]');
    mapGroup.hidden = !quick;
    moreButton.hidden = !quick;
    if (quick) {
      const occasional = [
        this.liveUi.archiveButton,
        buttons.syncNow,
        buttons.settings,
        buttons.generateWorld,
        buttons.generateLocation,
        buttons.addInterior,
        buttons.generateVariant,
        buttons.rework,
        buttons.duplicateVariant,
        buttons.copyVariant,
        buttons.deleteVariant,
        buttons.deleteWorld
      ];
      for (const node of occasional) {
        if (node.parentElement !== moreMenu)
          moreMenu.appendChild(node);
        node.setAttribute("role", "menuitem");
      }
      if (buttons.goHere.parentElement !== mapGroup) {
        mapGroup.insertBefore(buttons.goHere, moreButton);
      }
      if (buttons.backToMap.parentElement !== mapGroup) {
        mapGroup.insertBefore(buttons.backToMap, buttons.goHere);
      }
      buttons.backToMap.hidden = !interior;
      buttons.goHere.hidden = false;
      buttons.goHere.textContent = "Go here";
      buttons.addInterior.hidden = !interior || hasInterior;
      buttons.generateVariant.hidden = !layoutReady;
      buttons.rework.hidden = !layoutReady;
      buttons.deleteVariant.hidden = !layoutReady;
      buttons.duplicateVariant.hidden = !layoutReady;
      buttons.copyVariant.hidden = !layoutReady;
      buttons.generateWorld.hidden = interior;
      buttons.generateLocation.hidden = interior;
      buttons.deleteWorld.hidden = false;
      buttons.syncNow.hidden = false;
      buttons.settings.hidden = false;
      buttons.generateLocation.textContent = "Add place";
      buttons.generateVariant.textContent = "New layout";
      buttons.addInterior.textContent = "Customize interior…";
      buttons.syncNow.textContent = "Sync now";
      buttons.generateWorld.textContent = "Generate world";
    } else {
      this.setMoreMenuOpen(false);
      moreMenu.hidden = true;
      for (const node of [
        this.liveUi.archiveButton,
        buttons.syncNow,
        buttons.settings,
        buttons.generateWorld,
        buttons.generateLocation,
        buttons.addInterior,
        buttons.generateVariant,
        buttons.rework,
        buttons.duplicateVariant,
        buttons.copyVariant,
        buttons.deleteVariant,
        buttons.deleteWorld
      ]) {
        node.removeAttribute("role");
      }
      if (topbar) {
        if (buttons.syncNow.parentElement !== topbar) {
          topbar.insertBefore(buttons.syncNow, buttons.display);
        }
        if (buttons.settings.parentElement !== topbar) {
          topbar.appendChild(buttons.settings);
        }
      }
      if (variantGroup) {
        for (const node of [
          buttons.generateWorld,
          buttons.deleteWorld,
          buttons.generateLocation,
          buttons.generateVariant,
          buttons.rework
        ]) {
          if (node.parentElement !== variantGroup)
            variantGroup.appendChild(node);
        }
      }
      if (editGroup) {
        for (const node of [
          buttons.layout,
          buttons.removeLink,
          buttons.duplicateVariant,
          buttons.copyVariant,
          buttons.deleteVariant
        ]) {
          if (node.parentElement !== editGroup)
            editGroup.appendChild(node);
        }
      }
      this.liveUi.buildBar.insertBefore(this.liveUi.archiveButton, this.liveUi.legendPanel);
      buttons.backToMap.hidden = true;
      buttons.goHere.hidden = true;
      buttons.addInterior.hidden = true;
      buttons.addInterior.textContent = "Customize interior…";
      buttons.generateLocation.hidden = false;
      buttons.generateLocation.textContent = "Generate location";
      buttons.generateVariant.hidden = !hasInterior;
      buttons.generateVariant.textContent = "Generate variant";
      buttons.generateWorld.hidden = false;
      buttons.generateWorld.textContent = "Generate world";
      buttons.rework.hidden = false;
      buttons.duplicateVariant.hidden = false;
      buttons.copyVariant.hidden = false;
      buttons.deleteVariant.hidden = false;
      buttons.deleteWorld.hidden = false;
      buttons.syncNow.hidden = false;
      buttons.settings.hidden = false;
      buttons.syncNow.textContent = "Sync now";
    }
  }
  setMoreMenuOpen(open, returnFocus = false) {
    this.moreMenuOpen = open;
    const { moreButton, moreMenu } = this.shell;
    moreMenu.hidden = !open;
    moreButton.setAttribute("aria-expanded", open ? "true" : "false");
    if (!open) {
      if (returnFocus)
        moreButton.focus();
      return;
    }
    const items = Array.from(moreMenu.querySelectorAll('[role="menuitem"]')).filter((item) => !item.hidden && !item.disabled);
    (items[0] ?? moreButton).focus();
  }
  bindMoreMenu() {
    const { moreButton, moreMenu } = this.shell;
    moreButton.addEventListener("click", () => {
      this.setMoreMenuOpen(!this.moreMenuOpen);
    });
    moreButton.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" && !this.moreMenuOpen) {
        event.preventDefault();
        this.setMoreMenuOpen(true);
      }
    });
    moreMenu.addEventListener("click", (event) => {
      const item = event.target?.closest('[role="menuitem"]');
      if (!item)
        return;
      this.setMoreMenuOpen(false);
      moreButton.focus({ preventScroll: true });
    }, true);
    moreMenu.addEventListener("keydown", (event) => {
      const items = Array.from(moreMenu.querySelectorAll('[role="menuitem"]')).filter((item) => !item.hidden && !item.disabled);
      if (items.length === 0)
        return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        this.setMoreMenuOpen(false, true);
        return;
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "Home" && event.key !== "End") {
        return;
      }
      event.preventDefault();
      const index = items.indexOf(document.activeElement);
      let next = index;
      if (event.key === "Home")
        next = 0;
      else if (event.key === "End")
        next = items.length - 1;
      else if (event.key === "ArrowDown")
        next = (index + 1 + items.length) % items.length;
      else
        next = (index - 1 + items.length) % items.length;
      items[next]?.focus();
    });
    const onPointerDown = (event) => {
      if (!this.moreMenuOpen)
        return;
      const target = event.target;
      if (target && (moreButton.contains(target) || moreMenu.contains(target)))
        return;
      this.setMoreMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    this.cleanup.push(() => document.removeEventListener("pointerdown", onPointerDown, true));
  }
  updateOverlayPanels(snapshot) {
    const unbound = !snapshot.bound || !snapshot.world;
    this.shell.attachBar.hidden = !unbound;
    if (unbound) {
      this.renderAttachBar(snapshot);
    }
    this.renderUnmapped(snapshot);
    this.updateFlagBar(snapshot);
    if (this.settingsOpen && !this.settingsDirty) {
      this.renderSettings();
    }
  }
  renderAttachBar(snapshot) {
    const signature = snapshot.worlds.map((world) => `${world.id}:${world.name}`).join("|");
    if (this.shell.attachActions.dataset.signature === signature)
      return;
    this.shell.attachActions.dataset.signature = signature;
    this.shell.attachActions.replaceChildren();
    const starter = document.createElement("button");
    starter.type = "button";
    starter.className = "sm-button sm-accent";
    starter.dataset.action = "attachStarter";
    starter.textContent = "Use Harbor Row (Starter)";
    starter.addEventListener("click", () => {
      this.sendMutation({ type: "attach_world", source: "starter" });
    });
    const existing = document.createElement("button");
    existing.type = "button";
    existing.className = "sm-button";
    existing.dataset.action = "attachExisting";
    existing.textContent = "Attach Existing World";
    existing.addEventListener("click", () => this.openAttachExisting(existing));
    const generate = document.createElement("button");
    generate.type = "button";
    generate.className = "sm-button";
    generate.dataset.action = "generateAttach";
    generate.textContent = "Generate a world";
    generate.addEventListener("click", () => this.openGenerateWorld());
    this.shell.attachActions.append(starter, existing, generate);
  }
  openAttachExisting(anchor) {
    const snapshot = this.snapshot;
    if (!snapshot)
      return;
    const point = this.positionAt(anchor);
    const items = snapshot.worlds.map((world) => ({
      name: world.name,
      meta: world.subtitle ?? world.id,
      actions: [
        {
          label: "Attach",
          onClick: () => this.sendMutation({ type: "attach_world", source: "existing", worldId: world.id })
        }
      ]
    }));
    this.popovers.open({
      x: point.x,
      y: point.y,
      title: "Attach existing world",
      items,
      note: items.length === 0 ? "No worlds in the library yet. Generate one to get started." : undefined
    });
  }
  renderUnmapped(snapshot) {
    const signature = snapshot.unmapped.map((pending) => `${pending.id}:${pending.mention}`).join("|");
    if (this.shell.unmappedLayer.dataset.signature === signature)
      return;
    this.shell.unmappedLayer.dataset.signature = signature;
    this.shell.unmappedLayer.replaceChildren();
    for (const pending of snapshot.unmapped) {
      const chip = document.createElement("div");
      chip.className = "sm-unmapped-chip";
      chip.dataset.kind = pending.kind;
      const label = document.createElement("span");
      label.textContent = pending.kind === "room" ? "New room detected — Generate | Dismiss" : "New location detected — Generate | Dismiss";
      chip.title = pending.mention;
      const generate = document.createElement("button");
      generate.type = "button";
      generate.className = "sm-button sm-tiny sm-accent";
      generate.dataset.action = "generateUnmapped";
      generate.textContent = "Generate";
      generate.addEventListener("click", () => {
        if (pending.kind === "room") {
          const slotId = this.activeSlotId;
          if (!slotId) {
            this.notify("Open an interior before generating a room.", "warn", true);
            return;
          }
          this.sendMutation({
            type: "generate_variant",
            slotId,
            brief: pending.mention,
            pendingId: pending.id
          });
        } else {
          this.sendMutation({
            type: "generate_location",
            brief: pending.mention,
            pendingId: pending.id
          });
        }
      });
      const dismiss = document.createElement("button");
      dismiss.type = "button";
      dismiss.className = "sm-button sm-tiny";
      dismiss.dataset.action = "dismissUnmapped";
      dismiss.textContent = "Dismiss";
      dismiss.addEventListener("click", () => {
        this.sendMutation({ type: "dismiss_unmapped", id: pending.id });
      });
      chip.append(label, generate, dismiss);
      this.shell.unmappedLayer.appendChild(chip);
    }
  }
  activeRoom() {
    const snapshot = this.snapshot;
    const slotId = this.activeSlotId;
    const variant = slotId ? snapshot?.variants[slotId] : undefined;
    if (!snapshot || !slotId || !variant)
      return null;
    let roomId = null;
    if (this.selection?.kind === "room")
      roomId = this.selection.id;
    else if (this.selection?.kind === "anchor") {
      roomId = variant.anchors.find((anchor) => anchor.id === this.selection?.id)?.roomId ?? null;
    } else if (this.selection?.kind === "entity") {
      roomId = snapshot.state.entities[this.selection.id]?.roomId ?? null;
    }
    if (!roomId) {
      const entity = Object.values(snapshot.state.entities).find((candidate) => candidate.slotId === slotId && candidate.roomId && !candidate.archived && candidate.tier === "main_ensemble" && (candidate.kind === "character" || candidate.kind === "persona"));
      roomId = entity?.roomId ?? null;
    }
    const room = roomId ? variant.rooms.find((candidate) => candidate.id === roomId) : undefined;
    if (!room)
      return null;
    return { slotId, roomId: room.id, name: room.name };
  }
  updateFlagBar(snapshot) {
    const bar = this.shell.flagBar;
    const room = this.view === "interior" ? this.activeRoom() : null;
    if (!room || !snapshot.world) {
      bar.hidden = true;
      bar.replaceChildren();
      this.flagBarKey = "";
      return;
    }
    const key = `${room.slotId}:${room.roomId}`;
    const flags = snapshot.state.roomFlags[key] ?? { locked: false, dark: false, broken: false };
    const signature = `${key}|${flags.locked}|${flags.dark}|${flags.broken}`;
    if (signature === this.flagBarKey)
      return;
    this.flagBarKey = signature;
    bar.hidden = false;
    bar.replaceChildren();
    const label = document.createElement("span");
    label.className = "sm-small";
    label.textContent = room.name;
    bar.appendChild(label);
    for (const flag of ["locked", "dark", "broken"]) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "sm-pill";
      chip.dataset.flag = flag;
      chip.dataset.active = flags[flag] ? "true" : "false";
      chip.textContent = flag;
      chip.title = `Toggle ${flag} for ${room.name}.`;
      chip.addEventListener("click", () => {
        this.sendMutation({
          type: "toggle_room_flag",
          slotId: room.slotId,
          roomId: room.roomId,
          flag,
          value: !flags[flag]
        });
      });
      bar.appendChild(chip);
    }
  }
  openSyncStatus() {
    const snapshot = this.snapshot;
    const report = snapshot?.lastSync;
    const point = this.positionAt(this.shell.status);
    const items = [];
    if (report) {
      items.push({
        name: `Last sync: ${report.outcome}`,
        meta: report.model ? `model ${report.model}` : "no model recorded"
      }, {
        name: "Applied / skipped",
        meta: `${report.applied} applied · ${report.skipped} skipped (${report.skippedManual} manual) · ${report.unmapped} unmapped`
      }, {
        name: "Batches / latency",
        meta: `${report.batchCount} batch(es) · ${report.latencyMs} ms`
      });
      if (report.usage) {
        items.push({
          name: usageHasCost(report.usage) ? "Tokens / cost" : "Tokens",
          meta: formatUsage(report.usage)
        });
      }
      if (report.containmentSkipped?.length) {
        items.push({
          name: "Containment",
          meta: `skipped (${report.containmentSkipped.join("; ")})`
        });
      }
      if (report.error)
        items.push({ name: "Error", meta: report.error });
    } else {
      items.push({ name: "No sync recorded for this chat yet." });
    }
    const freshness = snapshot?.freshness;
    items.push({
      name: "History edited (manual re-route)",
      meta: `${freshness?.editedUpdates ?? 0} update${(freshness?.editedUpdates ?? 0) === 1 ? "" : "s"} out of date`
    }, {
      name: "New turns not routed yet",
      meta: `${freshness?.newUnroutedTurns ?? 0} turn${(freshness?.newUnroutedTurns ?? 0) === 1 ? "" : "s"} · routed automatically after a successful generation`
    });
    const auto = snapshot?.autoGeneration;
    if (auto && auto.queued > 0) {
      const readyIn = auto.nextEligibleAt && auto.nextEligibleAt > Date.now() ? `${Math.ceil((auto.nextEligibleAt - Date.now()) / 1000)}s cooldown` : "ready now";
      items.push({
        name: "Auto-generation queue",
        meta: `${auto.queued} unmapped mention${auto.queued === 1 ? "" : "s"} waiting · ${readyIn}`,
        actions: [
          {
            label: "Run now",
            id: "runAutoNow",
            onClick: () => this.sendMutation({ type: "run_auto_generation_now" })
          }
        ]
      });
    }
    const backfill = snapshot?.backfill;
    if (backfill && backfill.items.length > 0) {
      const current = backfill.currentLocationId ? backfill.items.find((item) => item.locationId === backfill.currentLocationId) : undefined;
      items.push({
        name: "Interior backfill queue",
        meta: `${backfill.status} · ${backfill.completed}/${backfill.items.length} done · ${backfill.failed} failed${current ? ` · now: ${current.locationName}` : ""}`,
        actions: [
          {
            label: backfill.status === "running" ? "Cancel" : "Resume",
            id: backfill.status === "running" ? "cancelBackfill" : "resumeBackfill",
            onClick: () => this.sendMutation({
              type: "populate_missing_interiors",
              action: backfill.status === "running" ? "cancel" : "resume"
            })
          }
        ]
      });
    }
    const health = snapshot?.health;
    if (health) {
      items.push({
        name: "Map health (zero LLM calls)",
        meta: `${health.counts.unmapped} missing interior${health.counts.unmapped === 1 ? "" : "s"} · ${health.counts.orphanLocations} orphan location${health.counts.orphanLocations === 1 ? "" : "s"} · ${health.counts.roomsWithoutExits} room${health.counts.roomsWithoutExits === 1 ? "" : "s"} without exits · ${health.counts.missingVerticalLinks} missing vertical link${health.counts.missingVerticalLinks === 1 ? "" : "s"} · ${health.counts.nearDuplicates} near-duplicate name${health.counts.nearDuplicates === 1 ? "" : "s"}`,
        ...health.counts.unmapped > 0 ? {
          actions: [
            {
              label: "Backfill missing interiors",
              id: "startBackfill",
              onClick: () => this.sendMutation({
                type: "populate_missing_interiors",
                action: "start",
                maxPerBatch: 3
              })
            }
          ]
        } : {}
      });
    }
    const thresholds = snapshot?.settings.thresholds;
    if (thresholds) {
      items.push({
        name: "Decision gates",
        meta: `move ≥ ${thresholds.noulThreshold.toFixed(2)} · choice probability ≥ ${thresholds.choiceProbThreshold.toFixed(2)} · confidence ≥ ${thresholds.choiceConfidenceThreshold.toFixed(2)} · unmapped ≥ ${thresholds.unmappedProbThreshold.toFixed(2)} · embedding alias ≥ ${thresholds.embeddingMatchThreshold.toFixed(2)}`
      });
    }
    for (const suggestion of snapshot?.containmentSuggestions ?? []) {
      const variant = snapshot?.variants[suggestion.slotId];
      const anchor = variant?.anchors.find((candidate) => candidate.id === suggestion.anchorIds[0]);
      const room = variant?.rooms.find((candidate) => candidate.id === suggestion.roomId);
      items.push({
        name: `Place ${suggestion.name}?`,
        meta: `${room?.name ?? "room"}${anchor ? ` · suggested anchor: ${anchor.label}` : ""}`,
        actions: [
          ...anchor ? [
            {
              label: `Yes, at ${anchor.label}`,
              id: "confirmContainmentAnchor",
              onClick: () => this.sendMutation({
                type: "confirm_containment",
                entityId: suggestion.entityId,
                mode: "anchor",
                anchorId: anchor.id
              })
            }
          ] : [],
          {
            label: "Room only",
            id: "confirmContainmentRoom",
            onClick: () => this.sendMutation({
              type: "confirm_containment",
              entityId: suggestion.entityId,
              mode: "room_only"
            })
          },
          {
            label: "Ignore",
            id: "confirmContainmentIgnore",
            onClick: () => this.sendMutation({
              type: "confirm_containment",
              entityId: suggestion.entityId,
              mode: "ignore"
            })
          }
        ]
      });
    }
    items.push({
      name: "Pipeline",
      meta: `Decision: ${snapshot?.ai.decisionConfigured ? "configured" : "Disabled / Manual"} · Embeddings: ${snapshot?.ai.embeddingConfigured ? "configured" : "Disabled"} · Generation: ${snapshot?.ai.generationResolution ?? "configured"}`
    });
    const diagnostics = snapshot?.diagnostics ?? [];
    const detailLines = [];
    if (diagnostics.length === 0) {
      detailLines.push("No decision runs recorded in this session yet.");
    } else {
      diagnostics.slice().reverse().forEach((run, runIndex) => {
        detailLines.push(`#${diagnostics.length - runIndex} · pass ${run.pass ?? 1} · ${run.dryRun ? "dry-run" : "live"} · ${run.model || "unknown model"} · ${run.batchCount} batch(es) · ${run.latencyMs} ms${run.usage ? ` · ${formatUsage(run.usage)}` : ""}${run.outcome ? ` · ${run.outcome}` : ""}`);
        if (run.containmentSkipped?.length) {
          detailLines.push(`  containment skipped (${run.containmentSkipped.join("; ")})`);
        }
        for (const batch of run.batches ?? []) {
          detailLines.push(`  batch ${batch.index + 1}: ${batch.questions} question${batch.questions === 1 ? "" : "s"} · ${batch.latencyMs} ms${batch.inputTokens !== undefined ? ` · ${batch.inputTokens} in` : ""}${batch.outputTokens !== undefined ? ` / ${batch.outputTokens} out` : ""}`);
        }
        for (const question of run.questions) {
          const top = question.top2.map((entry) => `${entry.id} ${entry.probability.toFixed(2)}`).join(", ");
          detailLines.push(`  ${question.id} [${question.kind}] ${String(question.chosenOrProb)}${question.confidence !== undefined ? ` · conf ${question.confidence.toFixed(2)}` : ""}${top ? ` · top2 ${top}` : ""} · ${question.outcome}: ${question.reason}`);
        }
      });
    }
    const actions = [
      { label: "Sync now", onClick: () => this.handleSyncNow(), id: "syncNowPopover" },
      { label: "Dry-run Sync", onClick: () => this.handleSyncNow(true), id: "dryRunSync" }
    ];
    if (snapshot && snapshot.journal.stale > 0) {
      actions.push({
        label: "Reset cursor to latest turn",
        id: "resetCursorLatest",
        onClick: () => this.sendMutation({ type: "reset_cursor", mode: "reset_to_latest" })
      }, {
        label: "Catch up all deltas",
        id: "catchUpEdits",
        onClick: () => this.sendMutation({ type: "reset_cursor", mode: "catch_up_edits" })
      });
    }
    const decisionProfile = this.availableDecisionProfile();
    if (snapshot && !snapshot.settings.decisionConnectionId && decisionProfile) {
      if (decisionProfile.unique) {
        actions.push({
          label: `Enable decision: ${decisionProfile.connection.name}`,
          id: "enableDecision",
          onClick: () => this.enableSettingsConnection("decisionConnectionId", decisionProfile.connection.id)
        });
      } else {
        actions.push({
          label: "Choose decision model",
          id: "chooseDecision",
          onClick: () => void this.openSettingsFor("decisionConnectionId")
        });
      }
    }
    const embeddingProfile = this.availableEmbeddingProfile();
    if (snapshot && !snapshot.settings.embeddingConnectionId && embeddingProfile) {
      actions.push({
        label: `Enable embeddings: ${embeddingProfile.name}`,
        id: "enableEmbedding",
        onClick: () => this.enableSettingsConnection("embeddingConnectionId", embeddingProfile.id)
      });
    }
    this.popovers.open({
      x: point.x,
      y: point.y,
      title: "Sync status",
      items,
      actions,
      details: [{ title: "Last decisions", lines: detailLines }]
    });
  }
  availableDecisionProfile() {
    const connections = this.snapshot?.connections.decisions ?? [];
    if (connections.length === 0)
      return null;
    return { connection: connections[0], unique: connections.length === 1 };
  }
  availableEmbeddingProfile() {
    const connections = this.snapshot?.connections.embeddings ?? [];
    return connections.find((connection) => connection.isDefault) ?? null;
  }
  enableSettingsConnection(key, id) {
    const settings = this.snapshot?.settings;
    if (!settings)
      return;
    const base = this.settingsDirty && this.settingsDraft ? this.settingsDraft : settings;
    if (this.settingsDraft) {
      this.settingsDraft[key] = id;
      this.settingsDirty = false;
    }
    this.sendMutation({
      type: "update_settings",
      settings: { ...base, [key]: id }
    });
  }
  async openSettingsFor(key) {
    if (!this.settingsOpen)
      await this.toggleSettings();
    window.setTimeout(() => {
      const target = this.shell.settingsBody.querySelector(`[data-setting="${key}"]`);
      target?.scrollIntoView({ block: "nearest" });
      target?.focus({ preventScroll: true });
    }, 0);
  }
  canMountHostSelect() {
    const ctx = this.ctx;
    return (ctx.host?.capabilities?.["connection-kinds-v1"] ?? 0) > 0 && typeof ctx.components?.mountSelect === "function";
  }
  async refreshFrontendConnections() {
    if (this.frontendConnectionsLoaded)
      return;
    this.frontendConnectionsLoaded = true;
    const ctx = this.ctx;
    if ((ctx.host?.capabilities?.["connection-kinds-v1"] ?? 0) <= 0)
      return;
    if (typeof ctx.connections?.list !== "function")
      return;
    try {
      const [llm, embedding] = await Promise.all([
        ctx.connections.list({ kind: "llm" }),
        ctx.connections.list({ kind: "embedding" })
      ]);
      this.frontendConnections = {
        generation: llm.map((connection) => ({
          id: connection.id,
          name: connection.name,
          model: connection.model,
          provider: connection.provider
        })),
        embeddings: embedding.map((connection) => ({
          id: connection.id,
          name: connection.name,
          model: connection.model,
          provider: connection.provider
        }))
      };
    } catch {
      this.frontendConnections = null;
    }
  }
  async refreshConnections() {
    this.frontendConnections = null;
    this.frontendConnectionsLoaded = false;
    this.notify("Refreshing connections…", "info", false);
    this.requestState();
    await this.refreshFrontendConnections();
    if (this.settingsOpen)
      this.renderSettings(true);
  }
  async toggleSettings() {
    this.settingsOpen = !this.settingsOpen;
    this.shell.settingsPanel.hidden = !this.settingsOpen;
    this.shell.settingsButton.dataset.active = this.settingsOpen ? "true" : "false";
    this.shell.settingsButton.setAttribute("aria-expanded", this.settingsOpen ? "true" : "false");
    if (!this.settingsOpen)
      return;
    this.settingsDirty = false;
    await this.refreshFrontendConnections();
    this.renderSettings(true);
  }
  updateSettingsDraft(key, value) {
    if (!this.settingsDraft)
      return;
    if (key.startsWith("thresholds.")) {
      const field = key.slice("thresholds.".length);
      this.settingsDraft.thresholds[field] = Number(value);
    } else {
      this.settingsDraft[key] = value;
    }
    this.settingsDirty = true;
  }
  saveSettingsDraft() {
    if (!this.snapshot || !this.settingsDraft)
      return;
    this.settingsDirty = false;
    this.sendMutation({
      type: "update_settings",
      settings: this.settingsDraft
    });
  }
  renderSettings(force = false) {
    const snapshot = this.snapshot;
    if (!snapshot || !this.settingsOpen)
      return;
    const connectionSignature = [
      ...(this.frontendConnections?.generation ?? snapshot.connections.generation).map((connection) => `${connection.id}:${connection.name}:${connection.model ?? ""}`),
      ...snapshot.connections.decisions.map((connection) => `${connection.id}:${connection.name}:${connection.model ?? ""}`),
      ...(this.frontendConnections?.embeddings ?? snapshot.connections.embeddings).map((connection) => `${connection.id}:${connection.name}:${connection.model ?? ""}`)
    ].join("|");
    const signature = `${JSON.stringify(snapshot.settings)}|${connectionSignature}|${snapshot.ai.generationResolution ?? ""}|${snapshot.ai.generationResolvedId ?? ""}`;
    if (!force && !this.settingsDirty && signature === this.settingsSignature)
      return;
    this.settingsSignature = signature;
    this.settingsDraft = this.settingsDirty && this.settingsDraft ? this.settingsDraft : JSON.parse(JSON.stringify(snapshot.settings));
    for (const handle of this.mountHandles) {
      try {
        handle.destroy();
      } catch {}
    }
    this.mountHandles = [];
    const body = this.shell.settingsBody;
    body.replaceChildren();
    const addRow = (labelText, control, hintText) => {
      const row = document.createElement("div");
      row.className = "sm-setting";
      const label = document.createElement("label");
      label.textContent = labelText;
      row.appendChild(label);
      row.appendChild(control);
      if (hintText) {
        const hint = document.createElement("span");
        hint.className = "sm-hint";
        hint.textContent = hintText;
        row.appendChild(hint);
      }
      return row;
    };
    const addConnectionRow = (key, labelText, options, placeholder, hintText, helperText) => {
      const row = document.createElement("div");
      row.className = "sm-setting";
      const label = document.createElement("label");
      label.textContent = labelText;
      row.appendChild(label);
      const savedValue = String(this.settingsDraft[key] ?? "");
      const current = key === "generationConnectionId" && !savedValue ? snapshot.ai.generationResolvedId ?? "" : savedValue;
      const selectOptions = [
        { value: "", label: placeholder },
        ...options.map((connection) => ({
          value: connection.id,
          label: `${connection.name}${connection.model ? ` — ${connection.model}` : ""}`
        }))
      ];
      if (current && !selectOptions.some((option) => option.value === current)) {
        selectOptions.push({ value: current, label: `Missing connection (${current})` });
      }
      if (this.canMountHostSelect()) {
        const host = document.createElement("div");
        host.className = "sm-setting-select-host";
        host.dataset.setting = key;
        try {
          const handle = this.ctx.components.mountSelect(host, {
            value: current,
            options: selectOptions,
            onChange: (value) => this.updateSettingsDraft(key, value),
            ariaLabel: labelText,
            emptyMessage: "No connections configured"
          });
          this.mountHandles.push(handle);
          row.appendChild(host);
          if (hintText) {
            const hint = document.createElement("span");
            hint.className = "sm-hint";
            hint.textContent = hintText;
            row.appendChild(hint);
          }
          if (helperText) {
            const helper = document.createElement("span");
            helper.className = "sm-hint";
            helper.textContent = helperText;
            row.appendChild(helper);
          }
          body.appendChild(row);
          return;
        } catch {}
      }
      const select = document.createElement("select");
      select.className = "sm-select sm-setting-select";
      select.dataset.setting = key;
      select.setAttribute("aria-label", labelText);
      for (const option of selectOptions) {
        const node = document.createElement("option");
        node.value = option.value;
        node.textContent = option.label;
        select.appendChild(node);
      }
      select.value = current;
      select.addEventListener("change", () => this.updateSettingsDraft(key, select.value));
      row.appendChild(select);
      if (hintText) {
        const hint = document.createElement("span");
        hint.className = "sm-hint";
        hint.textContent = hintText;
        row.appendChild(hint);
      }
      if (helperText) {
        const helper = document.createElement("span");
        helper.className = "sm-hint";
        helper.textContent = helperText;
        row.appendChild(helper);
      }
      body.appendChild(row);
    };
    const generationOptions = this.frontendConnections?.generation ?? snapshot.connections.generation;
    const embeddingOptions = this.frontendConnections?.embeddings ?? snapshot.connections.embeddings;
    addConnectionRow("generationConnectionId", "Generation", generationOptions, "Not configured", snapshot.ai.generationResolution ? `Needs attention: ${snapshot.ai.generationResolution}. The adapter never falls back to the active chat LLM.` : "Used for Tier 3 world, location, and variant generation.", "Prefer a fast / non-thinking connection for layout JSON.");
    addConnectionRow("decisionConnectionId", "Decision", snapshot.connections.decisions, "Disabled / Manual", "Recommended low-cost default: perplexity-ai/pplx-decider-v1.3. The adapter uses the selected connection's configured model; no model id is hard-coded.");
    addConnectionRow("embeddingConnectionId", "Embeddings", embeddingOptions, "Disabled", "Optional. When disabled or unavailable, lexical/trigram prefiltering stays active.");
    const addSetupChip = (text, actionId, onClick) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "sm-button sm-tiny sm-accent sm-setup-chip";
      chip.dataset.action = actionId;
      chip.textContent = text;
      chip.addEventListener("click", onClick);
      body.appendChild(chip);
    };
    const decisionChoices = snapshot.connections.decisions;
    if (!this.settingsDraft.decisionConnectionId && decisionChoices.length > 0) {
      if (decisionChoices.length === 1) {
        const connection = decisionChoices[0];
        addSetupChip(`Decision model available: ${connection.name} — Enable`, "enableDecisionChip", () => this.enableSettingsConnection("decisionConnectionId", connection.id));
      } else {
        addSetupChip("Decision models available — Choose", "chooseDecisionChip", () => void this.openSettingsFor("decisionConnectionId"));
      }
    }
    const embeddingPrimary = this.availableEmbeddingProfile();
    if (!this.settingsDraft.embeddingConnectionId && embeddingPrimary) {
      addSetupChip(`Embedding model available: ${embeddingPrimary.name} — Enable`, "enableEmbeddingChip", () => this.enableSettingsConnection("embeddingConnectionId", embeddingPrimary.id));
    }
    const promptScope = document.createElement("select");
    promptScope.className = "sm-select sm-setting-select";
    promptScope.dataset.setting = "promptScope";
    for (const [value, label] of [
      ["pov_strict", "POV strict (current room only)"],
      ["pov_with_neighbors", "POV + neighbors (default)"],
      ["scene_omniscient", "Scene omniscient"],
      ["pov_scoped", "POV scoped (legacy alias)"],
      ["omniscient_dm", "Omniscient DM (legacy alias)"]
    ]) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      promptScope.appendChild(option);
    }
    promptScope.value = this.settingsDraft.promptScope;
    promptScope.addEventListener("change", () => this.updateSettingsDraft("promptScope", promptScope.value));
    body.appendChild(addRow("Prompt scope", promptScope));
    const addToggle = (key, labelText, hintText, controlId) => {
      const row = document.createElement("label");
      row.className = "sm-setting sm-setting-check";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.id = controlId;
      input.dataset.setting = key;
      input.checked = Boolean(this.settingsDraft[key]);
      input.addEventListener("change", () => this.updateSettingsDraft(key, input.checked));
      const text = document.createElement("span");
      text.textContent = labelText;
      row.append(input, text);
      const hint = document.createElement("span");
      hint.className = "sm-hint";
      hint.textContent = hintText;
      row.appendChild(hint);
      body.appendChild(row);
    };
    addToggle("trackPersona", "Track persona", "Include the user persona in decision routing and POV.", "sm-setting-trackPersona");
    addToggle("autoRouteOnTurn", "Auto-route on turn", "Route after a successful generation when a Decision connection is configured.", "sm-setting-autoRouteOnTurn");
    addToggle("injectMovePaths", "Inject move paths", 'Off by default. Adds a past-tense "Just traversed:" room path to the Spatial Map prompt after same-floor moves.', "sm-setting-injectMovePaths");
    addToggle("autoRouteRoomFlags", "Decision room flags", "Off by default. When on, lock/dark/broken are asked only for the active room with a 0.85 minimum gate.", "sm-setting-autoRouteRoomFlags");
    addToggle("autoGenerateUnmapped", "Auto-generate unmapped", "Off by default: unmapped results become a pending chip. When on, at most one generation per chat every 3 minutes.", "sm-setting-autoGenerateUnmapped");
    const addNumber = (key, labelText, min, max, hintText) => {
      const input = document.createElement("input");
      input.type = "number";
      input.className = "sm-input";
      input.min = String(min);
      input.max = String(max);
      input.step = "1";
      input.dataset.setting = key;
      input.value = String(this.settingsDraft[key] ?? min);
      input.addEventListener("change", () => this.updateSettingsDraft(key, Number(input.value)));
      body.appendChild(addRow(labelText, input, hintText));
    };
    addNumber("maxQuestionsPerBatch", "Max questions / batch", 8, 256, "Default 64. Lower it for tighter endpoints; 256 is available for larger models.");
    addNumber("maxChoiceOptions", "Max choice options", 16, 250, "Default 34, below the hard 52-option ceiling. Use 24–26 for 26-option models.");
    addNumber("generationTimeoutSeconds", "Generation timeout (s)", 30, 180, "Default 60. Applies to each Tier 3 generation call; the UI waits an extra 30s for the response.");
    const thresholdFields = [
      ["noulThreshold", "No/Yes threshold"],
      ["choiceProbThreshold", "Choice probability"],
      ["choiceConfidenceThreshold", "Choice confidence"],
      ["unmappedProbThreshold", "Unmapped probability"],
      ["embeddingMatchThreshold", "Embedding match"]
    ];
    for (const [key, label] of thresholdFields) {
      const input = document.createElement("input");
      input.type = "number";
      input.className = "sm-input";
      input.min = "0";
      input.max = "1";
      input.step = "0.01";
      input.dataset.setting = `thresholds.${key}`;
      input.value = String(this.settingsDraft.thresholds[key]);
      input.addEventListener("change", () => this.updateSettingsDraft(`thresholds.${key}`, Number(input.value)));
      body.appendChild(addRow(label, input));
    }
    const actions = document.createElement("div");
    actions.className = "sm-settings-actions";
    const refresh = document.createElement("button");
    refresh.type = "button";
    refresh.className = "sm-button";
    refresh.dataset.action = "refreshConnections";
    refresh.textContent = "Refresh connections";
    refresh.addEventListener("click", () => void this.refreshConnections());
    const save = document.createElement("button");
    save.type = "button";
    save.className = "sm-button sm-accent";
    save.dataset.action = "saveSettings";
    save.textContent = "Save settings";
    save.addEventListener("click", () => this.saveSettingsDraft());
    const close = document.createElement("button");
    close.type = "button";
    close.className = "sm-button sm-quiet";
    close.textContent = "Close";
    close.addEventListener("click", () => void this.toggleSettings());
    actions.append(refresh, save, close);
    body.appendChild(actions);
  }
  openGenerateWorld() {
    const snapshot = this.snapshot;
    if (!snapshot)
      return;
    this.sheets.openGenerationBrief({
      title: "Generate world",
      label: "Describe your world",
      loadDraft: () => this.fetchDraftBrief("world"),
      draftSourceLabel: "this chat",
      placeholder: "A compact harbor town with a market street and a quiet residential lane…",
      submitLabel: "Generate world",
      hint: "Describe the setting, the mood, and two or three landmarks or streets. Plain language is fine. This creates a new town and attaches it to this chat; your current world stays in the library.",
      examples: WORLD_BRIEF_EXAMPLES,
      loadStatus: () => this.fetchLoreStatus(),
      loadPreview: (query) => this.fetchLorePreview("world", query.brief, query.excludedLoreIds, query.includedBookIds),
      setBookSelection: (bookId, selected) => this.setLoreBookSelection(bookId, selected),
      onSubmit: (input) => {
        this.sendMutation({
          type: "generate_world",
          brief: input.brief,
          attach: true,
          includeLore: input.includeLore,
          excludedLoreIds: input.excludedLoreIds,
          includedLoreBookIds: input.includedBookIds
        });
      }
    });
  }
  handleDeleteWorld() {
    const snapshot = this.snapshot;
    const world = snapshot?.world;
    if (!snapshot || !world || !snapshot.worldId)
      return;
    if (snapshot.viewMode === "demo") {
      this.notify("The offline demo scene cannot delete worlds.", "warn", true);
      return;
    }
    if (world.id === STARTER_WORLD_ID) {
      this.notify("The Harbor Row starter world cannot be deleted.", "warn", true);
      return;
    }
    const worldId = world.id;
    const worldName = world.name;
    this.ctx.ui.showConfirm({
      title: "Delete current world",
      message: `Delete ${worldName}? This removes all of its locations and interiors, clears its embedding cache, and detaches every chat using it. This cannot be undone.`,
      variant: "danger",
      confirmLabel: "Delete world"
    }).then((result) => {
      if (!result.confirmed)
        return;
      this.sendMutation({ type: "delete_world", worldId });
    });
  }
  openGenerateLocation() {
    const snapshot = this.snapshot;
    if (!snapshot || !snapshot.bound) {
      this.notify("Attach a world before generating a location.", "warn", true);
      return;
    }
    this.sheets.openGenerationBrief({
      title: "Generate location",
      label: "Describe the new place",
      loadDraft: (query) => this.fetchDraftBrief("location", undefined, undefined, query?.placeType, query?.scaleHint),
      draftSourceLabel: "this map and chat",
      placeholder: LOCATION_PLACEHOLDERS.auto,
      submitLabel: "Generate location",
      hint: "This adds one new place to the current map and creates its first interior. Name it, say what happens there, and mention any rooms it must have. Public venues and open parks use the place-type and scale hints; leave Auto to infer them from the brief.",
      examples: LOCATION_BRIEF_EXAMPLES,
      placeTypeSelect: {
        label: "Place type",
        options: LOCATION_PLACE_TYPE_OPTIONS,
        defaultValue: "auto",
        examplesByValue: LOCATION_EXAMPLES_BY_PLACE_TYPE,
        placeholderByValue: LOCATION_PLACEHOLDERS
      },
      scaleSelect: {
        label: "Scale hint",
        options: LOCATION_SCALE_OPTIONS,
        defaultValue: "auto"
      },
      loadStatus: () => this.fetchLoreStatus(),
      loadPreview: (query) => this.fetchLorePreview("location", query.brief, query.excludedLoreIds, query.includedBookIds),
      setBookSelection: (bookId, selected) => this.setLoreBookSelection(bookId, selected),
      onSubmit: (input) => {
        this.sendMutation({
          type: "generate_location",
          brief: input.brief,
          ...input.placeType ? { placeType: input.placeType } : {},
          ...input.scaleHint ? { scaleHint: input.scaleHint } : {},
          includeLore: input.includeLore,
          excludedLoreIds: input.excludedLoreIds,
          includedLoreBookIds: input.includedBookIds
        });
      }
    });
  }
  quickGenerateInterior(locationId) {
    const snapshot = this.snapshot;
    const location = snapshot?.world?.locations.find((candidate) => candidate.id === locationId);
    if (!snapshot || !location)
      return;
    if (!snapshot.bound) {
      this.notify("Attach a world before generating an interior.", "warn", true);
      return;
    }
    if (location.slotId && snapshot.variants[location.slotId]) {
      this.enterLocation(locationId);
      return;
    }
    if (!isQuickInteriorEligible(location)) {
      this.openGenerateInterior(locationId);
      return;
    }
    this.pendingInteriorLocationId = locationId;
    this.sendMutation({
      type: "generate_interior",
      locationId,
      sizeTier: "quick"
    });
  }
  handleDeleteVariant() {
    const active = this.activeVariant();
    if (!active || this.view !== "interior") {
      this.notify("Open an interior first.", "warn", true);
      return;
    }
    const location = this.snapshot?.world?.locations.find((candidate) => candidate.slotId === active.slotId);
    this.ctx.ui.showConfirm({
      title: "Delete layout",
      message: `Archive and remove "${active.variant.name}" from ${location?.name ?? "this place"}? The old layout is saved to the slot archive first; the rest of the map is untouched.`,
      variant: "danger",
      confirmLabel: "Delete layout"
    }).then((result) => {
      if (!result.confirmed)
        return;
      this.sendMutation({
        type: "delete_variant",
        slotId: active.slotId,
        variantId: active.variant.id
      });
    });
  }
  openGenerateInterior(locationId) {
    const snapshot = this.snapshot;
    const location = snapshot?.world?.locations.find((candidate) => candidate.id === locationId);
    if (!snapshot || !location)
      return;
    if (!snapshot.bound) {
      this.notify("Attach a world before generating an interior.", "warn", true);
      return;
    }
    this.sheets.openGenerationBrief({
      title: `Generate interior for ${location.name}`,
      label: `What is inside ${location.name}?`,
      loadDraft: (query) => this.fetchDraftBrief("interior", location.id, undefined, query?.placeType, query?.scaleHint, query?.sizeTier),
      draftSourceLabel: "this place and chat",
      placeholder: "A believable interior for this place: entrance, a few rooms, and the details that make it feel lived in…",
      submitLabel: "Generate interior",
      hint: `This creates the first interior for ${location.name} on the existing map. It does not add a new place. The resolved program is authoritative and always shown live below.`,
      examples: interiorBriefExamples(location),
      placeTypeSelect: {
        label: "Place type",
        options: INTERIOR_PLACE_TYPE_OPTIONS,
        defaultValue: "auto"
      },
      scaleSelect: {
        label: "Scale hint",
        options: LOCATION_SCALE_OPTIONS,
        defaultValue: "auto"
      },
      sizeSelect: {
        label: "Scale / size",
        options: INTERIOR_SIZE_OPTIONS,
        defaultValue: "auto"
      },
      resolvedSummary: (query) => this.fetchInteriorProgramPreview(location.id, query),
      loadStatus: () => this.fetchLoreStatus(),
      loadPreview: (query) => this.fetchLorePreview("variant", query.brief, query.excludedLoreIds, query.includedBookIds),
      setBookSelection: (bookId, selected) => this.setLoreBookSelection(bookId, selected),
      onSubmit: (input) => {
        this.pendingInteriorLocationId = location.id;
        this.sendMutation({
          type: "generate_interior",
          locationId: location.id,
          brief: input.brief,
          ...input.placeType && input.placeType !== "auto" ? { placeType: input.placeType } : {},
          ...input.scaleHint && input.scaleHint !== "auto" ? { scaleHint: input.scaleHint } : {},
          ...input.sizeTier && input.sizeTier !== "auto" ? { sizeTier: input.sizeTier } : {},
          includeLore: input.includeLore,
          excludedLoreIds: input.excludedLoreIds,
          includedLoreBookIds: input.includedBookIds
        });
      }
    });
  }
  openGenerateVariant() {
    const slotId = this.activeSlotId;
    if (!slotId) {
      this.notify("Open an interior first.", "warn", true);
      return;
    }
    const location = this.snapshot?.world?.locations.find((candidate) => candidate.slotId === slotId);
    this.sheets.openGenerationBrief({
      title: "Generate variant",
      label: "Describe the new layout",
      loadDraft: (query) => this.fetchDraftBrief("variant", location?.id, slotId, query?.placeType, query?.scaleHint, query?.sizeTier),
      draftSourceLabel: "this place and chat",
      placeholder: "A two-floor renovation with a narrow stair and a study above the kitchen…",
      submitLabel: "Generate variant",
      hint: "This builds another layout for the current location and swaps this chat to it. The resolved program is authoritative; an existing broken layout is never treated as a floor/room target.",
      examples: VARIANT_BRIEF_EXAMPLES,
      ...location ? {
        placeTypeSelect: {
          label: "Place type",
          options: INTERIOR_PLACE_TYPE_OPTIONS,
          defaultValue: "auto"
        },
        scaleSelect: {
          label: "Scale hint",
          options: LOCATION_SCALE_OPTIONS,
          defaultValue: "auto"
        },
        sizeSelect: {
          label: "Scale / size",
          options: INTERIOR_SIZE_OPTIONS,
          defaultValue: "auto"
        },
        resolvedSummary: (query) => this.fetchInteriorProgramPreview(location.id, query)
      } : {},
      loadStatus: () => this.fetchLoreStatus(),
      loadPreview: (query) => this.fetchLorePreview("variant", query.brief, query.excludedLoreIds, query.includedBookIds),
      setBookSelection: (bookId, selected) => this.setLoreBookSelection(bookId, selected),
      onSubmit: (input) => {
        this.sendMutation({
          type: "generate_variant",
          slotId,
          brief: input.brief,
          ...input.placeType && input.placeType !== "auto" ? { placeType: input.placeType } : {},
          ...input.scaleHint && input.scaleHint !== "auto" ? { scaleHint: input.scaleHint } : {},
          ...input.sizeTier && input.sizeTier !== "auto" ? { sizeTier: input.sizeTier } : {},
          includeLore: input.includeLore,
          excludedLoreIds: input.excludedLoreIds,
          includedLoreBookIds: input.includedBookIds
        });
      }
    });
  }
  openReworkInterior(initial) {
    const snapshot = this.snapshot;
    const slotId = initial?.slotId ?? this.activeSlotId;
    const variant = slotId ? snapshot?.variants[slotId] : undefined;
    if (!snapshot || !variant || !slotId || this.view !== "interior") {
      this.notify("Open an interior first.", "warn", true);
      return;
    }
    const floors = [
      {
        z: null,
        label: `Whole building · ${variant.floors.length} floor${variant.floors.length === 1 ? "" : "s"} · ${variant.rooms.length} room${variant.rooms.length === 1 ? "" : "s"}`
      },
      ...[...variant.floors].sort((a, b) => a.z - b.z).map((floor) => {
        const count = variant.rooms.filter((room) => (room.floor ?? 0) === floor.z).length;
        return {
          z: floor.z,
          label: `${floorPillLabel(floor.z)} · ${floor.name} · ${count} room${count === 1 ? "" : "s"}`
        };
      })
    ];
    this.sheets.openReworkBrief({
      floors,
      initialScope: initial?.scope,
      initialPrompt: initial?.prompt,
      placeholder: "Optional: e.g. connect the pantry to the kitchen, add more seating, give the study a desk and shelves, move the study to the top floor…",
      hint: "Existing rooms keep their names, roles and floors. The report proposes improvements to connections, room sizes, furniture, layout and access logic. A room moves to another floor only when your instruction explicitly asks for it.",
      onSubmit: (input) => {
        this.previewRework(slotId, input.scope, input.prompt);
      }
    });
  }
  async previewRework(slotId, scope, prompt) {
    try {
      const report = await this.sendReworkRequest({
        slotId,
        scope,
        prompt
      });
      this.openReworkReportSheet(report);
    } catch (error) {
      this.notify(error instanceof Error ? error.message : "The rework report could not be prepared.", "error", true);
    }
  }
  openReworkReportSheet(report) {
    this.sheets.openReworkReport({
      report,
      onApply: (approved) => {
        this.sendMutation({
          type: "apply_interior_rework",
          slotId: approved.slotId,
          reportId: approved.id
        });
      },
      onEdit: (previous) => {
        const scope = previous.scope.kind === "floor" && typeof previous.scope.floor === "number" ? { kind: "floor", floor: previous.scope.floor } : { kind: "building" };
        this.openReworkInterior({
          slotId: previous.slotId,
          scope,
          prompt: previous.prompt
        });
      }
    });
  }
  openDuplicateVariant() {
    const active = this.activeVariant();
    if (!active || this.view !== "interior") {
      this.notify("Open an interior first.", "warn", true);
      return;
    }
    this.sheets.openDuplicateVariant(`${active.variant.name} (Copy)`, (input) => {
      this.sendMutation({
        type: "duplicate_variant",
        slotId: active.slotId,
        sourceVariantId: active.variant.id,
        label: input.label,
        switchToCopy: input.switchToCopy
      });
    });
  }
  openCopyVariant() {
    const snapshot = this.snapshot;
    const active = this.activeVariant();
    if (!snapshot || !active || this.view !== "interior") {
      this.notify("Open an interior first.", "warn", true);
      return;
    }
    this.sheets.openCopyVariant(snapshot.worlds, snapshot.worldId, active.variant.name, (input) => {
      this.sendMutation({
        type: "copy_variant",
        slotId: active.slotId,
        sourceVariantId: active.variant.id,
        targetWorldId: input.targetWorldId,
        ...input.targetSlotId ? { targetSlotId: input.targetSlotId } : {},
        label: input.label
      });
    });
  }
  toggleLayoutMode() {
    if (this.view !== "interior") {
      this.notify("Open an interior first.", "warn", true);
      return;
    }
    if (this.mapMode !== "build") {
      this.notify("Switch to Build mode to move rooms.", "warn", true);
      return;
    }
    this.layoutMode = !this.layoutMode;
    if (this.layoutMode) {
      this.reparentMode = false;
      this.shell.buttons.move.dataset.active = "false";
      this.notify("Move Rooms: drag a room floor or header to nudge its grid offset. Release to save; doors and anchors follow.", "info", false);
    } else {
      this.cancelRoomDrag();
      this.notify("Move Rooms off.", "info", false);
    }
    this.updateChrome();
    this.requestRender();
  }
  removeSelectedLink() {
    const snapshot = this.snapshot;
    const active = this.activeVariant();
    const selection = this.selection;
    if (!snapshot || !active || !selection || selection.kind !== "door" && selection.kind !== "stair") {
      this.notify("Select a door or stair link first.", "info", false);
      return;
    }
    const linkKind = selection.kind;
    const linkId = selection.id;
    this.selection = null;
    this.updateChrome();
    this.sendMutation({
      type: "remove_link",
      slotId: active.slotId,
      variantId: active.variant.id,
      linkKind,
      linkId
    });
  }
  openLinkPopover(hit, point) {
    const variant = this.activeVariant()?.variant;
    if (!variant)
      return;
    const name = hit.kind === "door" ? (() => {
      const door = variant.doors.find((candidate) => candidate.id === hit.id);
      if (!door)
        return "Door";
      const a = variant.rooms.find((room) => room.id === door.aRoomId)?.name ?? door.aRoomId;
      const b = variant.rooms.find((room) => room.id === door.bRoomId)?.name ?? door.bRoomId;
      return `Door · ${a} ↔ ${b}`;
    })() : (() => {
      const stair = variant.stairs.find((candidate) => candidate.id === hit.id);
      if (!stair)
        return "Stair";
      const a = variant.rooms.find((room) => room.id === stair.fromRoomId)?.name ?? stair.fromRoomId;
      const b = variant.rooms.find((room) => room.id === stair.toRoomId)?.name ?? stair.toRoomId;
      return `${stair.kind} · ${a} ⇄ ${b}`;
    })();
    this.popovers.open({
      x: point.x,
      y: point.y,
      title: name,
      items: [],
      actions: [
        {
          label: "Remove link",
          danger: true,
          onClick: () => this.removeSelectedLink()
        }
      ],
      note: "Removing a link only edits this variant blueprint; historical journals are unchanged."
    });
  }
  updateFloorBar(variant, interior) {
    const layout = this.interiorLayout;
    const bar = this.shell.floorBar;
    if (!interior || !variant || !layout) {
      bar.hidden = true;
      bar.replaceChildren();
      this.floorBarKey = "";
      return;
    }
    bar.hidden = false;
    const stairsKey = variant.stairs.map((stair) => `${stair.id}:${stair.fromRoomId}>${stair.toRoomId}`).join(",");
    const key = [
      variant.id,
      layout.floors.map((floor) => floor.z).join(","),
      this.activeZ,
      this.floorMode,
      this.interiorMode,
      this.viewAngle,
      this.labelsMode,
      stairsKey
    ].join("|");
    if (key === this.floorBarKey)
      return;
    this.floorBarKey = key;
    bar.replaceChildren();
    const group = (label) => {
      const element = document.createElement("div");
      element.className = "sm-floor-group";
      element.setAttribute("role", "group");
      element.setAttribute("aria-label", label);
      return element;
    };
    const floorGroup = group("Floor");
    for (const floor of layout.floors) {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "sm-pill";
      pill.textContent = floorPillLabel(floor.z);
      pill.title = floor.name;
      pill.dataset.floor = String(floor.z);
      pill.dataset.active = floor.z === this.activeZ ? "true" : "false";
      pill.setAttribute("aria-pressed", floor.z === this.activeZ ? "true" : "false");
      pill.addEventListener("click", () => {
        this.setActiveFloor(floor.z);
      });
      floorGroup.appendChild(pill);
    }
    bar.appendChild(floorGroup);
    const viewGroup = group("View");
    for (const mode of ["plan", "iso"]) {
      const viewButton = document.createElement("button");
      viewButton.type = "button";
      viewButton.className = "sm-pill";
      viewButton.textContent = mode === "plan" ? "2D Plan" : "Iso";
      viewButton.dataset.active = this.interiorMode === mode ? "true" : "false";
      viewButton.setAttribute("aria-pressed", this.interiorMode === mode ? "true" : "false");
      viewButton.title = mode === "plan" ? "Show the architectural floorplan (V)." : "Show the cutaway isometric view (V).";
      viewButton.addEventListener("click", () => {
        this.setInteriorMode(mode);
      });
      viewGroup.appendChild(viewButton);
    }
    if (this.interiorMode === "iso") {
      const angleButton = document.createElement("button");
      angleButton.type = "button";
      angleButton.className = "sm-pill";
      angleButton.textContent = viewAngleLabel(this.viewAngle);
      angleButton.title = "Rotate the isometric view 90°: Front (SE) ↔ Left (SW) (R).";
      angleButton.addEventListener("click", () => this.flipViewAngle());
      viewGroup.appendChild(angleButton);
    }
    bar.appendChild(viewGroup);
    if (this.interiorMode === "iso") {
      const stackGroup = group("Floor display");
      const stackButton = document.createElement("button");
      stackButton.type = "button";
      stackButton.className = "sm-pill";
      stackButton.textContent = this.floorMode === "stacked" ? "Stacked" : "Single";
      stackButton.dataset.active = this.floorMode === "stacked" ? "true" : "false";
      stackButton.setAttribute("aria-pressed", this.floorMode === "stacked" ? "true" : "false");
      stackButton.title = this.floorMode === "stacked" ? "Show all floors (up to four) and dim the inactive ones." : "Show only the active floor.";
      stackButton.addEventListener("click", () => {
        this.floorMode = this.floorMode === "stacked" ? "single" : "stacked";
        this.floorBarKey = "";
        this.updateFloorBar(variant, true);
        this.requestRender();
      });
      stackGroup.appendChild(stackButton);
      bar.appendChild(stackGroup);
    }
    const labelsGroup = group("Room labels");
    const labelsButton = document.createElement("button");
    labelsButton.type = "button";
    labelsButton.className = "sm-pill";
    const labelsState = this.labelsMode === "auto" ? "Auto" : this.labelsMode === "all" ? "All" : "Off";
    labelsButton.textContent = `Labels: ${labelsState}`;
    labelsButton.setAttribute("aria-label", `Labels: ${labelsState} — click to cycle`);
    labelsButton.title = "Room labels: Auto → All → Off (L).";
    labelsButton.addEventListener("click", () => this.cycleLabelsMode());
    labelsGroup.appendChild(labelsButton);
    bar.appendChild(labelsGroup);
    const stairGroup = group("Stairs");
    for (const stair of variant.stairs) {
      const from = variant.rooms.find((room) => room.id === stair.fromRoomId);
      const to = variant.rooms.find((room) => room.id === stair.toRoomId);
      if (!from || !to)
        continue;
      const fromFloor = from.floor ?? 0;
      const toFloor = to.floor ?? 0;
      const destination = this.activeZ === fromFloor ? toFloor : fromFloor;
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "sm-pill";
      const kind = stair.kind === "stairs" ? "Stairs" : stair.kind === "ladder" ? "Ladder" : stair.kind === "elevator" ? "Elevator" : "Trapdoor";
      chip.textContent = `${kind} ${destination > this.activeZ ? "↑" : "↓"} ${floorPillLabel(destination)}`;
      chip.title = `${from.name} ⇄ ${to.name}`;
      chip.addEventListener("click", () => {
        this.setActiveFloor(destination);
      });
      stairGroup.appendChild(chip);
    }
    if (stairGroup.childElementCount > 0) {
      bar.appendChild(stairGroup);
    }
  }
  setButtonEnabled(name, enabled) {
    this.shell.buttons[name].disabled = !enabled;
  }
  setActiveFloor(z, pauseFollow = true) {
    if (z === this.activeZ)
      return;
    if (pauseFollow)
      this.pauseFollowFromManual();
    this.activeZ = z;
    this.selection = null;
    this.reparentMode = false;
    this.shell.buttons.move.dataset.active = "false";
    this.floorBarKey = "";
    this.updateChrome();
    this.requestRender();
  }
  notify(message, level = "info", toast = false) {
    this.shell.setStatus(message, level);
    if (toast) {
      this.shell.showToast(message, level);
    }
  }
  bindControls() {
    const click = (name, handler) => {
      this.shell.buttons[name].addEventListener("click", handler);
    };
    click("backToMap", () => this.backToMacro());
    click("addInterior", () => {
      const locationId = this.activeLocationId;
      if (locationId)
        this.openGenerateInterior(locationId);
    });
    click("goHere", () => {
      const locationId = this.activeLocationId;
      if (locationId)
        this.goHere(locationId);
      else
        this.notify("Open a place first, then choose Go here.", "warn", true);
    });
    click("deleteVariant", () => this.handleDeleteVariant());
    this.shell.generating.cancel.addEventListener("click", () => {
      this.sendMutation({ type: "cancel_generation" });
      this.notify("Cancelling the generation; the map will not change.", "info");
    });
    click("addRoom", () => this.openAddRoomForm());
    click("addAnchor", () => this.openAddAnchorForm());
    click("linkDoor", () => this.openLinkDoorForm());
    click("move", () => this.toggleReparentMode());
    click("renameDelete", () => this.openRenameDeleteForm());
    click("promote", () => this.handleTierToggle());
    click("undoSwap", () => this.handleUndoSwap());
    click("syncNow", () => this.handleSyncNow());
    click("demo", () => this.handleDemoToggle());
    click("zoomIn", () => this.zoomBy(1.2));
    click("zoomOut", () => this.zoomBy(1 / 1.2));
    click("resetView", () => this.fitCurrentView());
    click("settings", () => void this.toggleSettings());
    click("generateWorld", () => this.openGenerateWorld());
    click("deleteWorld", () => this.handleDeleteWorld());
    click("generateLocation", () => this.openGenerateLocation());
    click("generateVariant", () => this.openGenerateVariant());
    click("rework", () => this.openReworkInterior());
    click("duplicateVariant", () => this.openDuplicateVariant());
    click("copyVariant", () => this.openCopyVariant());
    click("layout", () => this.toggleLayoutMode());
    click("removeLink", () => this.removeSelectedLink());
    click("display", () => this.toggleFloatButton());
    this.shell.status.setAttribute("role", "button");
    this.shell.status.tabIndex = 0;
    this.shell.status.title = "Open the last sync readout.";
    this.shell.status.addEventListener("click", () => this.openSyncStatus());
    this.shell.status.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        this.openSyncStatus();
      }
    });
    this.shell.variantSelect.addEventListener("change", () => {
      const slotId = this.activeSlotId;
      const snapshot = this.snapshot;
      if (!slotId || !snapshot)
        return;
      const variantId = this.shell.variantSelect.value;
      if (!variantId || variantId === snapshot.state.activeVariants[slotId])
        return;
      this.sendMutation({ type: "switch_variant", slotId, variantId });
    });
    this.bindMoreMenu();
  }
  activeVariant() {
    const snapshot = this.snapshot;
    const slotId = this.activeSlotId;
    if (!snapshot || !slotId)
      return null;
    const variant = snapshot.variants[slotId];
    return variant ? { slotId, variant } : null;
  }
  selectedRoomId() {
    const snapshot = this.snapshot;
    const variant = this.activeVariant()?.variant;
    if (!snapshot || !variant || !this.selection)
      return null;
    if (this.selection.kind === "room")
      return this.selection.id;
    if (this.selection.kind === "anchor") {
      return variant.anchors.find((anchor) => anchor.id === this.selection?.id)?.roomId ?? null;
    }
    return snapshot.state.entities[this.selection.id]?.roomId ?? null;
  }
  openAddRoomForm() {
    const active = this.activeVariant();
    if (!active || this.view !== "interior") {
      this.notify("Open a location first.", "warn", true);
      return;
    }
    this.sheets.openAddRoom(active.variant.rooms, (input) => {
      this.sendMutation({
        type: "add_room",
        slotId: active.slotId,
        variantId: active.variant.id,
        input
      });
    });
  }
  openAddAnchorForm() {
    const active = this.activeVariant();
    if (!active || this.view !== "interior") {
      this.notify("Open a location first.", "warn", true);
      return;
    }
    const defaultRoom = this.selectedRoomId() ?? active.variant.rooms.find((room) => room.role === "entry")?.id ?? null;
    this.sheets.openAddAnchor(active.variant.rooms, defaultRoom, (input) => {
      this.sendMutation({
        type: "add_anchor",
        slotId: active.slotId,
        variantId: active.variant.id,
        input
      });
    });
  }
  openLinkDoorForm() {
    const active = this.activeVariant();
    if (!active || this.view !== "interior") {
      this.notify("Open a location first.", "warn", true);
      return;
    }
    this.sheets.openLinkDoor(active.variant.rooms, (input) => {
      this.sendMutation({
        type: "link_door",
        slotId: active.slotId,
        variantId: active.variant.id,
        input
      });
    });
  }
  toggleReparentMode() {
    if (this.view !== "interior") {
      this.notify("Open a location first.", "warn", true);
      return;
    }
    if (this.mapMode !== "build") {
      this.notify("Switch to Build mode to move characters.", "warn", true);
      return;
    }
    this.reparentMode = !this.reparentMode;
    this.shell.buttons.move.dataset.active = this.reparentMode ? "true" : "false";
    if (this.reparentMode) {
      this.notify("Move mode: drag a token onto a room, anchor, or character; click a token for the full move form.", "info", false);
    } else {
      this.drag = null;
      this.notify("Move mode off.", "info", false);
    }
  }
  openRenameDeleteForm() {
    const snapshot = this.snapshot;
    const selection = this.selection;
    if (!snapshot || !selection) {
      this.notify("Select a room, anchor, or token first.", "warn", true);
      return;
    }
    const active = this.activeVariant();
    if (!active) {
      this.notify("Open a location first.", "warn", true);
      return;
    }
    if (selection.kind === "entity") {
      const entity = snapshot.state.entities[selection.id];
      if (!entity)
        return;
      const target = { kind: "entity", id: entity.id };
      this.sheets.openRenameDelete(`entity ${entity.name}`, entity.name, (name) => {
        this.sendMutation({ type: "rename", target, name });
      }, () => {
        this.ctx.ui.showConfirm({
          title: "Delete entity",
          message: `Delete ${entity.name}? Any children will be promoted to the room root.`,
          variant: "danger",
          confirmLabel: "Delete"
        }).then((result) => {
          if (!result.confirmed)
            return;
          this.selection = null;
          this.sendMutation({ type: "delete", target });
        });
      });
      return;
    }
    if (selection.kind === "room") {
      const room = active.variant.rooms.find((candidate) => candidate.id === selection.id);
      if (!room)
        return;
      const target = { kind: "room", id: room.id };
      const linkedDoors = active.variant.doors.filter((door) => door.aRoomId === room.id || door.bRoomId === room.id).length;
      const linkedStairs = active.variant.stairs.filter((stair) => stair.fromRoomId === room.id || stair.toRoomId === room.id).length;
      const unlinkLinks = linkedDoors > 0 || linkedStairs > 0;
      const unlinkText = [
        linkedDoors > 0 ? `${linkedDoors} door(s)` : "",
        linkedStairs > 0 ? `${linkedStairs} stair link(s)` : ""
      ].filter(Boolean).join(" and ");
      this.sheets.openRenameDelete(`room ${room.name}`, room.name, (name) => {
        this.sendMutation({ type: "rename", target, name });
      }, () => {
        this.ctx.ui.showConfirm({
          title: "Delete room",
          message: unlinkLinks ? `Delete ${room.name} & unlink ${unlinkText}? Anchors and occupants must still be moved first.` : `Delete ${room.name}? Anchors, doors, stairs, and occupants must be removed first.`,
          variant: "danger",
          confirmLabel: unlinkLinks ? "Delete & unlink" : "Delete"
        }).then((result) => {
          if (!result.confirmed)
            return;
          this.sendMutation({
            type: "delete",
            target,
            ...unlinkLinks ? { unlinkLinks: true } : {}
          });
        });
      });
      return;
    }
    const anchor = active.variant.anchors.find((candidate) => candidate.id === selection.id);
    if (!anchor)
      return;
    const target = { kind: "anchor", id: anchor.id };
    this.sheets.openRenameDelete(`anchor ${anchor.label}`, anchor.label, (name) => {
      this.sendMutation({ type: "rename", target, name });
    }, () => {
      this.ctx.ui.showConfirm({
        title: "Delete anchor",
        message: `Delete ${anchor.label}? Move entities off it first.`,
        variant: "danger",
        confirmLabel: "Delete"
      }).then((result) => {
        if (!result.confirmed)
          return;
        this.sendMutation({ type: "delete", target });
      });
    });
  }
  handleTierToggle() {
    const snapshot = this.snapshot;
    const selection = this.selection;
    if (!snapshot || selection?.kind !== "entity") {
      this.notify("Select a token first.", "warn", true);
      return;
    }
    const entity = snapshot.state.entities[selection.id];
    if (!entity)
      return;
    const tier = entity.tier === "main_ensemble" ? "supporting_npc" : "main_ensemble";
    this.sendMutation({ type: "set_tier", entityId: entity.id, tier });
  }
  handleUndoSwap() {
    if (!this.snapshot?.journal.canUndoSwap) {
      this.notify("There is no active variant swap to undo.", "info", false);
      return;
    }
    this.sendMutation({ type: "undo_swap" });
  }
  handleSyncNow(dryRun = false) {
    this.sendMutation({ type: "sync_now", force: true, ...dryRun ? { dryRun: true } : {} });
  }
  handleDemoToggle() {
    const activeChat = this.ctx.getActiveChat().chatId;
    const current = this.snapshot?.viewMode;
    if (current === "demo") {
      if (!activeChat) {
        this.demoRequested = false;
        this.notify("No active chat is open. Open a chat to switch back.", "warn", true);
        return;
      }
      this.demoRequested = false;
    } else {
      this.demoRequested = true;
    }
    this.requestState();
  }
  backToMacro(options = {}) {
    if (this.view === "macro")
      return;
    if (options.pauseFollow !== false)
      this.pauseFollowFromManual();
    this.stopWheelMomentum();
    const apply = () => {
      this.view = "macro";
      this.selection = null;
      this.hoverIso = null;
      this.reparentMode = false;
      this.inspectedRoomId = null;
      this.drag = null;
      this.pan = null;
      this.viewSwitchedAt = performance.now();
      this.popovers.close();
      this.sheets.close(false);
      this.updateChrome();
      this.requestRender();
    };
    if (options.transition !== false)
      this.runTransition("view", apply);
    else
      apply();
  }
  enterLocation(locationId, options = {}) {
    const snapshot = this.snapshot;
    if (!snapshot?.world)
      return;
    const location = snapshot.world.locations.find((candidate) => candidate.id === locationId);
    if (!location)
      return;
    if (!location.slotId) {
      if (options.pauseFollow !== false)
        this.pauseFollowFromManual();
      this.quickGenerateInterior(location.id);
      return;
    }
    const slotId = location.slotId;
    const variant = snapshot.variants[slotId];
    if (!variant) {
      if (options.pauseFollow !== false)
        this.pauseFollowFromManual();
      this.quickGenerateInterior(location.id);
      return;
    }
    if (options.pauseFollow !== false)
      this.pauseFollowFromManual();
    const apply = () => {
      this.activeLocationId = location.id;
      this.activeSlotId = slotId;
      this.activeVariantId = variant.id;
      const layout = layoutVariant(variant);
      this.interiorLayout = layout;
      this.interiorVariantSignature = JSON.stringify(variant);
      this.interiorVariantId = variant.id;
      this.interiorSlotId = variant.slotId;
      this.fitInteriorCamera(layout, this.shell.stage.getBoundingClientRect().width, this.shell.stage.getBoundingClientRect().height);
      this.activeZ = options.floor ?? this.chooseInitialFloor(layout, snapshot.state, variant.slotId);
      this.floorMode = "stacked";
      this.view = "interior";
      this.selection = null;
      this.hoverIso = null;
      this.reparentMode = false;
      this.inspectedRoomId = null;
      this.viewSwitchedAt = performance.now();
      this.popovers.close();
      this.sheets.close(false);
      this.floorBarKey = "";
      this.markVisited(location.id);
      this.updateChrome();
      this.requestRender();
    };
    if (options.transition !== false)
      this.runTransition("view", apply);
    else
      apply();
  }
  enterPendingInterior() {
    const locationId = this.pendingInteriorLocationId;
    if (!locationId)
      return;
    const snapshot = this.snapshot;
    const location = snapshot?.world?.locations.find((candidate) => candidate.id === locationId);
    if (!snapshot || !location?.slotId || !snapshot.variants[location.slotId]) {
      this.pendingInteriorLocationId = null;
      return;
    }
    this.pendingInteriorLocationId = null;
    this.enterLocation(locationId, { pauseFollow: false, transition: true });
  }
  pointerPosition(event) {
    const rect = this.shell.stage.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  hitSlack() {
    return this.pointerType === "touch" ? 12 : 0;
  }
  hitMacroAt(point) {
    const slack = this.hitSlack();
    let bestParcel = null;
    let bestParcelArea = Infinity;
    let bestMarker = null;
    let bestMarkerDistance = Infinity;
    let bestRoad = null;
    let bestRoadDistance = Infinity;
    for (const hit of this.macroHits) {
      if (hit.kind === "location" && hit.points && hit.points.length >= 3) {
        if (!pointInPolygon(point, hit.points))
          continue;
        const area = polygonArea(hit.points);
        if (area < bestParcelArea) {
          bestParcelArea = area;
          bestParcel = hit;
        }
        continue;
      }
      const distance = Math.hypot(point.x - hit.x, point.y - hit.y);
      if (hit.kind === "location") {
        if (distance <= hit.radius + slack && distance < bestMarkerDistance) {
          bestMarker = hit;
          bestMarkerDistance = distance;
        }
      } else if (hit.kind === "road") {
        if (!macroRoadHitContains(hit, point))
          continue;
        if (distance < bestRoadDistance) {
          bestRoad = hit;
          bestRoadDistance = distance;
        }
      }
    }
    return bestParcel ?? bestMarker ?? bestRoad;
  }
  hitIsoAt(point) {
    return hitAtPoint(this.isoHits, point, this.hitSlack());
  }
  hitRoomAt(point) {
    return hitAtPoint(this.isoHits.filter((hit) => hit.kind === "room"), point);
  }
  clearHover() {
    const changed = this.hoverMacroId !== null || this.hoverMacroRoadId !== null || this.hoverIso !== null;
    this.hoverMacroId = null;
    this.hoverMacroRoadId = null;
    this.hoverIso = null;
    this.liveUi.setTip(null);
    if (changed)
      this.requestRender();
  }
  updateHover(point) {
    if (this.view === "macro") {
      const hit = this.hitMacroAt(point);
      const nextLocation = hit?.kind === "location" ? hit.id : null;
      const nextRoad = hit?.kind === "road" ? hit.id : null;
      if (nextLocation !== this.hoverMacroId || nextRoad !== this.hoverMacroRoadId) {
        this.hoverMacroId = nextLocation;
        this.hoverMacroRoadId = nextRoad;
        this.requestRender();
      }
      this.shell.canvas.style.cursor = hit ? "pointer" : "grab";
      this.liveUi.setTip(hit?.kind === "location" ? this.macroTip(hit.id) : null, point.x, point.y);
      return;
    }
    const hit = this.hitIsoAt(point);
    if (hitKey(hit) !== hitKey(this.hoverIso)) {
      this.hoverIso = hit;
      this.requestRender();
    }
    this.shell.canvas.style.cursor = this.layoutMode && hit?.kind === "room" ? "move" : this.reparentMode && hit?.kind === "entity" ? "grab" : hit ? "pointer" : "grab";
    const inspectOpen = this.mapMode === "play" && this.inspectedRoomId !== null;
    this.liveUi.setTip(inspectOpen ? null : this.interiorTip(hit), point.x, point.y);
  }
  macroTip(locationId) {
    const snapshot = this.snapshot;
    if (!snapshot?.world)
      return null;
    const location = snapshot.world.locations.find((candidate) => candidate.id === locationId);
    if (!location)
      return null;
    const state = this.pinStates[locationId];
    const lines = [];
    const occupants = locationOccupants(snapshot, locationId).map((entity) => entity.name);
    lines.push(occupants.length > 0 ? `Here: ${occupants.join(", ")}` : "No one here");
    const trail = this.follow.trail[this.follow.trail.length - 1];
    if (trail) {
      lines.push(`Last move: ${trail.entityName} → ${trail.toLocationName}`);
    }
    const formatted = formatMoveTrace(readLastMoveTrace(snapshot));
    if (formatted)
      lines.push(`Why? ${formatted}`);
    const transit = this.primaryTransit();
    if (transit && (transit.fromLocationId === locationId || transit.toLocationId === locationId)) {
      lines.push("In transit");
    }
    return {
      title: location.name,
      subtitle: `${location.category.replace(/_/g, " ")} · ${state?.label ?? "Place"}`,
      lines
    };
  }
  interiorTip(hit) {
    const snapshot = this.snapshot;
    const active = this.activeVariant();
    if (!snapshot || !active || !hit)
      return null;
    const variant = active.variant;
    const snapshotTrace = readLastMoveTrace(snapshot);
    const trail = this.follow.trail[this.follow.trail.length - 1];
    const lastMove = trail ? `Last move: ${trail.entityName} → ${trail.toLocationName}${trail.toRoomName ? ` · ${trail.toRoomName}` : ""}` : null;
    const why = (trace) => {
      const formatted = formatMoveTrace(trace);
      if (!formatted)
        return null;
      return `Why? ${formatted}${trace?.reason ? ` · ${traceReasonLabel(trace.reason)}` : ""}`;
    };
    if (hit.kind === "room") {
      const room = variant.rooms.find((candidate) => candidate.id === hit.id);
      if (!room)
        return null;
      const floorName = variant.floors.find((floor) => floor.z === (room.floor ?? 0))?.name;
      const occupants = roomOccupants(snapshot, variant.slotId, room.id).map((entity) => entity.name);
      const lines = [
        occupants.length > 0 ? `Here: ${occupants.join(", ")}` : "No one here"
      ];
      if (lastMove)
        lines.push(lastMove);
      const whyLine = why(snapshotTrace);
      if (whyLine)
        lines.push(whyLine);
      return {
        title: room.name,
        subtitle: `${floorStackLabel(room.floor ?? 0, floorName)} · ${room.role}`,
        lines
      };
    }
    if (hit.kind === "entity") {
      const entity = snapshot.state.entities[hit.id];
      if (!entity)
        return null;
      const room = roomForEntity(variant, snapshot, entity);
      const lines = [
        room ? `${room.name}${roomOccupants(snapshot, variant.slotId, room.id).length > 1 ? ` · ${roomOccupants(snapshot, variant.slotId, room.id).length} here` : ""}` : `${locationNameFor(snapshot, entity.locationId) ?? "On the map"}`
      ];
      if (lastMove)
        lines.push(lastMove);
      const whyLine = why(readEntityTrace(entity) ?? snapshotTrace);
      if (whyLine)
        lines.push(whyLine);
      return {
        title: entity.name,
        subtitle: `${entity.kind}${entity.muted ? " · quiet" : ""}`,
        lines
      };
    }
    if (hit.kind === "anchor") {
      const anchor = variant.anchors.find((candidate) => candidate.id === hit.id);
      if (!anchor)
        return null;
      const room = variant.rooms.find((candidate) => candidate.id === anchor.roomId);
      const occupants = room ? roomOccupants(snapshot, variant.slotId, room.id).map((entity) => entity.name) : [];
      const lines = occupants.length > 0 ? [`Here: ${occupants.join(", ")}`] : ["Quiet for now"];
      if (lastMove)
        lines.push(lastMove);
      const whyLine = why(snapshotTrace);
      if (whyLine)
        lines.push(whyLine);
      return {
        title: anchor.label,
        subtitle: `${room?.name ?? "Room"} · ${anchor.semanticTag}`,
        lines
      };
    }
    return null;
  }
  bindCanvas() {
    const canvas = this.shell.canvas;
    canvas.style.cursor = "grab";
    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("pointercancel", this.onPointerCancel);
    canvas.addEventListener("pointerleave", this.onPointerLeave);
    canvas.addEventListener("wheel", this.onWheel, { passive: false });
    canvas.addEventListener("contextmenu", this.onContextMenu);
    canvas.addEventListener("dblclick", this.onDoubleClick);
    this.cleanup.push(() => {
      canvas.removeEventListener("pointerdown", this.onPointerDown);
      canvas.removeEventListener("pointermove", this.onPointerMove);
      canvas.removeEventListener("pointerup", this.onPointerUp);
      canvas.removeEventListener("pointercancel", this.onPointerCancel);
      canvas.removeEventListener("pointerleave", this.onPointerLeave);
      canvas.removeEventListener("wheel", this.onWheel);
      canvas.removeEventListener("contextmenu", this.onContextMenu);
      canvas.removeEventListener("dblclick", this.onDoubleClick);
    });
  }
  onContextMenu = (event) => {
    if (this.pointerType === "touch" || this.activePointers.size > 0) {
      event.preventDefault();
      return;
    }
    if (this.view !== "macro")
      return;
    const point = this.pointerPosition(event);
    const hit = this.hitMacroAt(point);
    if (hit?.kind !== "location")
      return;
    const location = this.snapshot?.world?.locations.find((candidate) => candidate.id === hit.id);
    if (!location)
      return;
    event.preventDefault();
    const actions = [
      {
        label: "Open interior",
        id: "openPinInterior",
        onClick: () => this.enterLocation(location.id)
      },
      {
        label: "Go here",
        id: "goHerePin",
        onClick: () => this.goHere(location.id)
      }
    ];
    if (location.slotId && this.mapMode === "build") {
      actions.push({
        label: "Customize interior brief…",
        id: "customizePinInterior",
        onClick: () => this.openGenerateInterior(location.id)
      });
    }
    this.popovers.open({
      x: point.x,
      y: point.y,
      title: location.name,
      items: [
        {
          name: location.name,
          meta: location.slotId ? "Mapped interior · Go here prefills the chat composer" : "No interior yet · Go here queues one without a model call",
          actions
        }
      ],
      note: "Go here only fills the chat composer; it never sends a message."
    });
  };
  onDoubleClick = (event) => {
    if (!this.visible)
      return;
    if (performance.now() - this.viewSwitchedAt < 450)
      return;
    const point = this.pointerPosition(event);
    if (this.view === "interior") {
      const hit2 = this.hitIsoAt(point);
      const snapshot = this.snapshot;
      const active = this.activeVariant();
      if (!hit2 || !snapshot || !active)
        return;
      let roomId = null;
      if (hit2.kind === "room")
        roomId = hit2.id;
      else if (hit2.kind === "anchor") {
        roomId = active.variant.anchors.find((anchor) => anchor.id === hit2.id)?.roomId ?? null;
      } else if (hit2.kind === "entity") {
        const entity = snapshot.state.entities[hit2.id];
        roomId = entity ? roomForEntity(active.variant, snapshot, entity)?.id ?? null : null;
      }
      if (!roomId)
        return;
      event.preventDefault();
      this.pauseFollowFromManual();
      this.focusInteriorRoom(roomId, { inspect: this.mapMode === "play" });
      return;
    }
    const hit = this.hitMacroAt(point);
    if (hit?.kind !== "location")
      return;
    event.preventDefault();
    this.pauseFollowFromManual();
    this.panMacroTo(hit.id);
  };
  onWheel = (event) => {
    event.preventDefault();
    const point = this.pointerPosition(event);
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
    const dx = event.deltaX * scale;
    const dy = event.deltaY * scale;
    if (event.ctrlKey) {
      this.pauseFollowFromManual();
      this.stopWheelMomentum();
      this.zoomBy(Math.exp(-dy * 0.009), point);
      return;
    }
    const trackpadPan = Math.abs(dx) > 0.5 || Math.abs(dy) < 40 && Math.abs(dx) < 40;
    if (trackpadPan) {
      this.pauseFollowFromManual();
      let panX = dx;
      let panY = dy;
      if (event.shiftKey && Math.abs(dx) < 0.5) {
        panX = dy;
        panY = 0;
      }
      this.panViewBy(panX, panY);
      this.wheelMomentum.vx = panX * 0.55;
      this.wheelMomentum.vy = panY * 0.55;
      this.wheelMomentum.lastWheelAt = performance.now();
      this.scheduleWheelMomentum();
      return;
    }
    this.pauseFollowFromManual();
    this.stopWheelMomentum();
    this.zoomBy(Math.exp(-dy * 0.0015), point);
  };
  onPointerLeave = () => {
    this.pointer = null;
    if (!this.pan && !this.drag)
      this.clearHover();
  };
  onPointerDown = (event) => {
    if (event.button !== 0 && event.button !== 1)
      return;
    event.preventDefault();
    const point = this.pointerPosition(event);
    this.pointer = point;
    this.pointerType = event.pointerType || "mouse";
    this.liveUi.setTip(null);
    this.activePointers.set(event.pointerId, { x: point.x, y: point.y });
    if (this.activePointers.size >= 2) {
      this.beginPinch();
      return;
    }
    this.gestureConsumed = false;
    this.popovers.close();
    this.sheets.close(false);
    try {
      this.shell.canvas.setPointerCapture(event.pointerId);
    } catch {}
    if (this.view === "interior" && this.mapMode === "build" && this.layoutMode && event.button === 0) {
      const hit = this.hitIsoAt(point);
      const active = this.activeVariant();
      if (hit?.kind === "room" && active) {
        const placement = this.interiorLayout?.rooms.find((candidate) => candidate.room.id === hit.id);
        this.roomDrag = {
          pointerId: event.pointerId,
          roomId: hit.id,
          startX: point.x,
          startY: point.y,
          baseX: placement?.room.manualLayoutOffset?.x ?? 0,
          baseY: placement?.room.manualLayoutOffset?.y ?? 0,
          offsetX: placement?.room.manualLayoutOffset?.x ?? 0,
          offsetY: placement?.room.manualLayoutOffset?.y ?? 0,
          moved: false
        };
        this.setSelection({ kind: "room", id: hit.id });
        this.shell.canvas.style.cursor = "grabbing";
        return;
      }
    }
    if (this.view === "interior" && this.mapMode === "build" && this.reparentMode && event.button === 0) {
      const hit = this.hitIsoAt(point);
      if (hit?.kind === "entity") {
        const snapshot = this.snapshot;
        const entity = snapshot?.state.entities[hit.id];
        if (entity && entity.tier === "main_ensemble") {
          this.drag = {
            pointerId: event.pointerId,
            entityId: hit.id,
            startX: point.x,
            startY: point.y,
            fromX: hit.x,
            fromY: hit.y,
            toX: point.x,
            toY: point.y,
            moved: false
          };
          this.hoverIso = hit;
          this.shell.canvas.style.cursor = "grabbing";
          this.requestRender();
          return;
        }
      }
    }
    this.pan = {
      pointerId: event.pointerId,
      startX: point.x,
      startY: point.y,
      startedAt: performance.now(),
      moved: false,
      mode: this.view,
      cameraX: this.view === "macro" ? this.macroCamera.x : this.interiorCamera.x,
      cameraY: this.view === "macro" ? this.macroCamera.y : this.interiorCamera.y
    };
    this.shell.canvas.style.cursor = "grabbing";
  };
  onPointerMove = (event) => {
    const point = this.pointerPosition(event);
    this.pointer = point;
    this.pointerType = event.pointerType || this.pointerType;
    if (this.activePointers.has(event.pointerId)) {
      this.activePointers.set(event.pointerId, { x: point.x, y: point.y });
    }
    if (this.pinch && this.activePointers.size >= 2) {
      this.applyPinch();
      return;
    }
    if (this.roomDrag && event.pointerId === this.roomDrag.pointerId) {
      const drag = this.roomDrag;
      if (!drag.moved && Math.hypot(point.x - drag.startX, point.y - drag.startY) > 3) {
        drag.moved = true;
        this.pauseFollowFromManual();
        this.clearHover();
      }
      if (drag.moved && this.interiorLayout) {
        const rect = this.shell.stage.getBoundingClientRect();
        const fit = this.interiorFitScale(this.interiorLayout, rect.width, rect.height);
        const scale = Math.max(0.0001, fit * this.interiorCamera.zoom);
        const dx = (point.x - drag.startX) / scale;
        const dy = (point.y - drag.startY) / scale;
        const gridX = this.interiorMode === "plan" ? Math.round(dx) : Math.round((dx / ISO_COS + dy / ISO_SIN) / 2);
        const gridY = this.interiorMode === "plan" ? Math.round(dy) : Math.round((dy / ISO_SIN - dx / ISO_COS) / 2);
        drag.offsetX = clamp(drag.baseX + gridX, -64, 64);
        drag.offsetY = clamp(drag.baseY + gridY, -64, 64);
        this.applyLayoutPreview(drag.roomId, drag.offsetX, drag.offsetY);
      }
      this.requestRender();
      return;
    }
    if (this.drag && event.pointerId === this.drag.pointerId) {
      this.drag.toX = point.x;
      this.drag.toY = point.y;
      if (!this.drag.moved && Math.hypot(point.x - this.drag.startX, point.y - this.drag.startY) > 3) {
        this.drag.moved = true;
        this.pauseFollowFromManual();
        this.clearHover();
      }
      this.requestRender();
      return;
    }
    if (this.pan && event.pointerId === this.pan.pointerId) {
      const dx = point.x - this.pan.startX;
      const dy = point.y - this.pan.startY;
      if (!this.pan.moved && Math.hypot(dx, dy) > 3) {
        this.pan.moved = true;
        this.pauseFollowFromManual();
        this.clearHover();
        this.shell.canvas.style.cursor = "grabbing";
      }
      if (!this.pan.moved)
        return;
      const rect = this.shell.stage.getBoundingClientRect();
      if (this.pan.mode === "macro") {
        const fit = macroFitScale(rect.width, rect.height, this.snapshot?.world);
        this.macroCamera.x = this.pan.cameraX - dx / (fit * this.macroCamera.zoom * MACRO_CACHE_W);
        this.macroCamera.y = this.pan.cameraY - dy / (fit * this.macroCamera.zoom * MACRO_CACHE_H);
        this.clampMacroCamera(rect.width, rect.height);
      } else if (this.interiorLayout) {
        const fit = this.interiorFitScale(this.interiorLayout, rect.width, rect.height);
        this.interiorCamera.x = this.pan.cameraX - dx / (fit * this.interiorCamera.zoom);
        this.interiorCamera.y = this.pan.cameraY - dy / (fit * this.interiorCamera.zoom);
        this.clampInteriorCamera();
      }
      this.requestRender();
      return;
    }
    this.updateHover(point);
  };
  releaseCapture(pointerId) {
    try {
      if (this.shell.canvas.hasPointerCapture(pointerId)) {
        this.shell.canvas.releasePointerCapture(pointerId);
      }
    } catch {}
  }
  onPointerUp = (event) => {
    const point = this.pointerPosition(event);
    this.pointer = point;
    this.activePointers.delete(event.pointerId);
    if (this.pinch) {
      this.pinch = null;
      this.gestureConsumed = this.activePointers.size > 0;
      this.releaseCapture(event.pointerId);
      if (!this.gestureConsumed)
        this.updateHover(point);
      return;
    }
    if (this.gestureConsumed) {
      this.releaseCapture(event.pointerId);
      if (this.activePointers.size === 0)
        this.gestureConsumed = false;
      return;
    }
    if (this.roomDrag && event.pointerId === this.roomDrag.pointerId) {
      const drag = this.roomDrag;
      this.roomDrag = null;
      this.releaseCapture(event.pointerId);
      this.shell.canvas.style.cursor = "move";
      const changed = drag.offsetX !== drag.baseX || drag.offsetY !== drag.baseY;
      if (drag.moved && changed) {
        const active = this.activeVariant();
        if (active) {
          this.sendMutation({
            type: "update_room_offset",
            slotId: active.slotId,
            variantId: active.variant.id,
            roomId: drag.roomId,
            offset: { x: drag.offsetX, y: drag.offsetY }
          });
        }
      } else {
        this.restoreLayoutPreview();
      }
      this.updateHover(point);
      return;
    }
    if (this.drag && event.pointerId === this.drag.pointerId) {
      const drag = this.drag;
      this.drag = null;
      this.releaseCapture(event.pointerId);
      this.shell.canvas.style.cursor = "grab";
      if (drag.moved) {
        this.handleDrop(drag.entityId, point);
      } else if (this.reparentMode) {
        this.setSelection({ kind: "entity", id: drag.entityId });
        this.openMoveForm(drag.entityId);
      } else {
        this.setSelection({ kind: "entity", id: drag.entityId });
      }
      this.updateHover(point);
      return;
    }
    if (this.pan && event.pointerId === this.pan.pointerId) {
      const pan = this.pan;
      this.pan = null;
      this.releaseCapture(event.pointerId);
      this.shell.canvas.style.cursor = "grab";
      if (!pan.moved && performance.now() - pan.startedAt < 700) {
        if (event.pointerType === "touch") {
          if (this.view === "macro") {
            const macroHit = this.hitMacroAt(point);
            if (macroHit?.kind === "location") {
              if (this.hoverMacroId === macroHit.id) {
                this.handleClick(point);
              } else {
                this.hoverMacroId = macroHit.id;
                this.liveUi.setTip(this.macroTip(macroHit.id), point.x, point.y);
                this.requestRender();
              }
              this.updateHover(point);
              return;
            }
          }
          const hit = this.hitIsoAt(point);
          if (hit) {
            this.hoverIso = hit;
            if (hit.kind === "room")
              this.peekTouch(hit, point);
            this.requestRender();
          }
        }
        this.handleClick(point);
      }
      this.updateHover(point);
    }
  };
  onPointerCancel = (event) => {
    this.activePointers.delete(event.pointerId);
    if (this.activePointers.size < 2)
      this.pinch = null;
    if (this.activePointers.size === 0)
      this.gestureConsumed = false;
    this.cancelPointerGesture();
  };
  beginPinch() {
    this.cancelPointerGesture();
    this.pauseFollowFromManual();
    this.stopWheelMomentum();
    const [a, b] = [...this.activePointers.values()];
    if (!a || !b)
      return;
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    const distance = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    this.pinch = {
      startDistance: distance,
      startMidX: midX,
      startMidY: midY,
      zoom: this.view === "macro" ? this.macroCamera.zoom : this.interiorCamera.zoom,
      cameraX: this.view === "macro" ? this.macroCamera.x : this.interiorCamera.x,
      cameraY: this.view === "macro" ? this.macroCamera.y : this.interiorCamera.y,
      view: this.view
    };
    this.gestureConsumed = true;
    this.clearHover();
  }
  applyPinch() {
    const pinch = this.pinch;
    if (!pinch)
      return;
    const [a, b] = [...this.activePointers.values()];
    if (!a || !b)
      return;
    const rect = this.shell.stage.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2)
      return;
    const distance = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    const factor = distance / pinch.startDistance;
    if (pinch.view === "macro") {
      const fit = macroFitScale(rect.width, rect.height, this.snapshot?.world);
      const startZoom = pinch.zoom;
      const nextZoom = clamp(startZoom * factor, MACRO_MIN_ZOOM, MACRO_MAX_ZOOM);
      const anchorX = pinch.cameraX + (pinch.startMidX - rect.width / 2) / (fit * startZoom * MACRO_CACHE_W);
      const anchorY = pinch.cameraY + (pinch.startMidY - rect.height / 2) / (fit * startZoom * MACRO_CACHE_H);
      this.macroCamera.zoom = nextZoom;
      this.macroCamera.x = anchorX - (midX - rect.width / 2) / (fit * nextZoom * MACRO_CACHE_W);
      this.macroCamera.y = anchorY - (midY - rect.height / 2) / (fit * nextZoom * MACRO_CACHE_H);
      this.clampMacroCamera(rect.width, rect.height);
    } else if (this.interiorLayout) {
      const fit = this.interiorFitScale(this.interiorLayout, rect.width, rect.height);
      const startZoom = pinch.zoom;
      const nextZoom = clamp(startZoom * factor, ISO_MIN_ZOOM, ISO_MAX_ZOOM);
      const anchorX = pinch.cameraX + (pinch.startMidX - rect.width / 2) / (fit * startZoom);
      const anchorY = pinch.cameraY + (pinch.startMidY - rect.height / 2) / (fit * startZoom);
      this.interiorCamera.zoom = nextZoom;
      this.interiorCamera.x = anchorX - (midX - rect.width / 2) / (fit * nextZoom);
      this.interiorCamera.y = anchorY - (midY - rect.height / 2) / (fit * nextZoom);
      this.clampInteriorCamera();
    }
    this.requestRender();
  }
  cancelPointerGesture() {
    const hadRoomDrag = this.roomDrag !== null;
    if (this.drag) {
      this.releaseCapture(this.drag.pointerId);
      this.drag = null;
    }
    if (this.pan) {
      this.releaseCapture(this.pan.pointerId);
      this.pan = null;
    }
    if (this.roomDrag) {
      this.releaseCapture(this.roomDrag.pointerId);
      this.roomDrag = null;
    }
    if (this.shell.canvas)
      this.shell.canvas.style.cursor = "grab";
    if (hadRoomDrag)
      this.restoreLayoutPreview();
  }
  applyLayoutPreview(roomId, x, y) {
    const snapshot = this.snapshot;
    const slotId = this.activeSlotId;
    const variant = slotId ? snapshot?.variants[slotId] : undefined;
    if (!snapshot || !slotId || !variant)
      return;
    const preview = structuredClone(variant);
    const room = preview.rooms.find((candidate) => candidate.id === roomId);
    if (!room)
      return;
    if (x === 0 && y === 0)
      delete room.manualLayoutOffset;
    else
      room.manualLayoutOffset = { x, y };
    this.layoutPreviewVariant = preview;
    this.interiorLayout = layoutVariant(preview);
    this.interiorVariantSignature = JSON.stringify(preview);
    this.interiorVariantId = preview.id;
    this.interiorSlotId = preview.slotId;
  }
  restoreLayoutPreview() {
    this.layoutPreviewVariant = null;
    const snapshot = this.snapshot;
    const slotId = this.activeSlotId;
    const variant = slotId ? snapshot?.variants[slotId] : undefined;
    if (snapshot && slotId && variant) {
      this.syncInteriorVariant(snapshot, variant);
      this.floorBarKey = "";
      this.updateChrome();
    }
    this.requestRender();
  }
  cancelRoomDrag() {
    if (!this.roomDrag)
      return;
    this.releaseCapture(this.roomDrag.pointerId);
    this.roomDrag = null;
    this.restoreLayoutPreview();
  }
  peekTouch(hit, point) {
    if (this.view !== "interior" || hit.kind !== "room")
      return;
    const snapshot = this.snapshot;
    const variant = this.activeVariant()?.variant;
    if (!snapshot || !variant)
      return;
    const room = variant.rooms.find((candidate) => candidate.id === hit.id);
    if (!room)
      return;
    const occupants = Object.values(snapshot.state.entities).filter((entity) => !entity.archived && entity.slotId === variant.slotId && entity.roomId === room.id);
    this.popovers.open({
      x: point.x,
      y: point.y,
      title: `${room.name}${occupants.length ? ` · ${occupants.length}` : ""}`,
      items: occupants.slice(0, 8).map((entity) => ({
        name: entity.name,
        meta: `${entity.tier === "main_ensemble" ? "main" : "supporting"} · ${entity.relation?.replace(/_/g, " ") ?? "in room"}`
      })),
      note: occupants.length === 0 ? "No one is in this room. Tap the room to select it, or tap empty space to dismiss." : "Tap a marker to select it; tap empty space to dismiss."
    });
  }
  handleClick(point) {
    if (this.view === "macro") {
      const hit = this.hitMacroAt(point);
      if (hit?.kind === "location")
        this.enterLocation(hit.id);
      return;
    }
    const hit = this.hitIsoAt(point);
    if (!hit) {
      this.setSelection(null);
      this.closeInspect();
      return;
    }
    if (hit.kind === "entity") {
      this.setSelection({ kind: "entity", id: hit.id });
      return;
    }
    if (hit.kind === "anchor") {
      if (this.mapMode === "play") {
        const anchor = this.activeVariant()?.variant.anchors.find((candidate) => candidate.id === hit.id);
        if (anchor) {
          this.setSelection({ kind: "room", id: anchor.roomId });
          this.openRoomInspect(anchor.roomId);
        }
        return;
      }
      this.setSelection({ kind: "anchor", id: hit.id });
      this.openAnchorInspector(hit.id, point);
      return;
    }
    if (hit.kind === "room") {
      this.setSelection({ kind: "room", id: hit.id });
      if (this.mapMode === "play")
        this.openRoomInspect(hit.id);
      return;
    }
    if (hit.kind === "door") {
      const variant = this.activeVariant()?.variant;
      if (hit.id.startsWith("__front__")) {
        this.backToMacro();
        return;
      }
      const door = variant?.doors.find((candidate) => candidate.id === hit.id);
      if (this.mapMode === "play") {
        if (!door)
          return;
        if (door.exterior || door.bRoomId === "__exterior__")
          this.backToMacro();
        return;
      }
      if (this.layoutMode && door) {
        this.cycleDoorState(door.id, door);
        return;
      }
      if (!door) {
        this.setSelection({ kind: "door", id: hit.id });
        this.popovers.open({
          x: point.x,
          y: point.y,
          title: "Inferred route",
          items: [],
          note: "This circulation door is inferred for readability; it is not stored in the saved blueprint and cannot be removed here."
        });
        return;
      }
      if (door?.exterior) {
        this.backToMacro();
        return;
      }
      this.setSelection({ kind: "door", id: hit.id });
      this.openLinkPopover(hit, point);
      return;
    }
    if (hit.kind === "stair") {
      this.setSelection({ kind: "stair", id: hit.id });
      const variant = this.activeVariant()?.variant;
      const stair = variant?.stairs.find((candidate) => candidate.id === hit.id);
      const from = variant?.rooms.find((room) => room.id === stair?.fromRoomId);
      const to = variant?.rooms.find((room) => room.id === stair?.toRoomId);
      if (from && to) {
        const fromFloor = from.floor ?? 0;
        const toFloor = to.floor ?? 0;
        const destination = this.activeZ === fromFloor ? { roomId: to.id, floor: toFloor } : { roomId: from.id, floor: fromFloor };
        if (this.mapMode === "play") {
          this.pauseFollowFromManual();
          this.focusInteriorRoom(destination.roomId, {
            inspect: true,
            floor: destination.floor
          });
        } else {
          this.setActiveFloor(destination.floor);
        }
      }
      return;
    }
    if (hit.kind === "stackChip") {
      this.openStackPopover(hit, point);
      return;
    }
    this.openSupportPopover(hit, point);
  }
  setSelection(selection) {
    if (selectionKey(selection) === selectionKey(this.selection))
      return;
    this.selection = selection;
    this.updateChrome();
    this.requestRender();
  }
  parentDescription(snapshot, variant, entity) {
    if (!entity.parentId)
      return "room root";
    const relation = entity.relation?.replace(/_/g, " ") ?? "in";
    const anchor = variant.anchors.find((candidate) => candidate.id === entity.parentId);
    if (anchor)
      return `${relation} ${anchor.label}`;
    const parent = snapshot.state.entities[entity.parentId];
    return parent ? `${relation} ${parent.name}` : `${relation} (missing parent)`;
  }
  openStackPopover(hit, point) {
    const snapshot = this.snapshot;
    const variant = this.activeVariant()?.variant;
    if (!snapshot || !variant)
      return;
    const items = hit.entityIds.map((id) => snapshot.state.entities[id]).filter((entity) => Boolean(entity)).map((entity) => ({
      name: entity.name,
      meta: `${entity.kind} · ${this.parentDescription(snapshot, variant, entity)}`,
      actions: [
        {
          label: "Select",
          onClick: () => this.setSelection({ kind: "entity", id: entity.id })
        },
        {
          label: "Re-parent",
          onClick: () => this.openMoveForm(entity.id)
        }
      ]
    }));
    this.popovers.open({
      x: point.x,
      y: point.y,
      title: `Stacked entities (${items.length})`,
      items,
      note: "Every depth-4 entry is available here for selection or re-parenting."
    });
  }
  openSupportPopover(hit, point) {
    const snapshot = this.snapshot;
    const variant = this.activeVariant()?.variant;
    if (!snapshot || !variant)
      return;
    const items = hit.entityIds.map((id) => snapshot.state.entities[id]).filter((entity) => Boolean(entity)).map((entity) => ({
      name: entity.name,
      meta: "supporting NPC · coarse tracking",
      actions: [
        {
          label: "Select",
          onClick: () => this.setSelection({ kind: "entity", id: entity.id })
        },
        {
          label: "Promote",
          onClick: () => {
            this.sendMutation({
              type: "set_tier",
              entityId: entity.id,
              tier: "main_ensemble"
            });
          }
        }
      ]
    }));
    this.popovers.open({
      x: point.x,
      y: point.y,
      title: "Supporting NPCs",
      items,
      note: "Promoted NPCs gain full containment and can be re-parented. Archived NPCs are excluded."
    });
  }
  openRelationPicker(entityId, target, point) {
    const snapshot = this.snapshot;
    const variant = this.activeVariant()?.variant;
    if (!snapshot || !variant)
      return;
    const entity = snapshot.state.entities[entityId];
    if (!entity)
      return;
    const targetName = target.kind === "anchor" ? variant.anchors.find((anchor) => anchor.id === target.id)?.label ?? target.id : snapshot.state.entities[target.id]?.name ?? target.id;
    this.popovers.open({
      x: point.x,
      y: point.y,
      title: `Re-parent ${entity.name}`,
      items: [],
      note: `Choose how ${entity.name} relates to ${targetName}.`,
      actions: RELATION_ORDER.map((relation) => ({
        label: relation.replace(/_/g, " "),
        onClick: () => this.sendMove(entityId, target, relation)
      }))
    });
  }
  handleDrop(entityId, point) {
    const hit = this.hitIsoAt(point);
    if (!hit)
      return;
    if (hit.kind === "entity") {
      if (hit.id === entityId)
        return;
      this.openRelationPicker(entityId, { kind: "entity", id: hit.id }, point);
      return;
    }
    if (hit.kind === "anchor") {
      this.openRelationPicker(entityId, { kind: "anchor", id: hit.id }, point);
      return;
    }
    if (hit.kind === "room") {
      const slotId = this.activeSlotId;
      if (!slotId)
        return;
      this.sendMove(entityId, { kind: "room_root", slotId, roomId: hit.id });
    }
  }
  sendMove(entityId, target, relation) {
    this.reparentMode = false;
    this.shell.buttons.move.dataset.active = "false";
    this.focusEntityId = entityId;
    this.setSelection({ kind: "entity", id: entityId });
    this.captureMoveTrail(entityId, target, relation);
    this.sendMutation({
      type: "move_entity",
      entityId,
      target,
      ...relation ? { relation } : {}
    });
  }
  captureMoveTrail(entityId, target, relation) {
    const snapshot = this.snapshot;
    const active = this.activeVariant();
    const entity = snapshot?.state.entities[entityId];
    if (!snapshot || !active || !entity)
      return;
    const layout = this.interiorLayout;
    if (!layout)
      return;
    const before = this.entityWorldPosition(snapshot, active.variant, layout, entity);
    const m = /^anchor:(.+)$/.exec(target.kind === "anchor" ? `anchor:${target.id}` : target.kind === "entity" ? `entity:${target.id}` : "");
    let targetWorld = null;
    let targetLabel = "there";
    if (target.kind === "anchor") {
      const anchor = layout.anchors.find((candidate) => candidate.anchor.id === target.id);
      if (anchor) {
        targetWorld = { x: anchor.x, y: anchor.y, floor: anchor.floor };
        targetLabel = anchor.anchor.label;
      }
    } else if (target.kind === "entity") {
      const other = snapshot.state.entities[target.id];
      if (other) {
        targetWorld = this.entityWorldPosition(snapshot, active.variant, layout, other);
        targetLabel = other.name;
      }
    } else {
      const room = layout.rooms.find((candidate) => candidate.room.id === target.roomId);
      if (room) {
        targetWorld = { x: room.x + room.w / 2, y: room.y + room.h / 2, floor: room.floor };
        targetLabel = room.room.name;
      }
    }
    if (before && targetWorld) {
      this.pendingMoveTrail = {
        entityId,
        from: { x: before.x, y: before.y },
        floor: before.floor
      };
    }
    const previousTarget = entity.parentId ? active.variant.anchors.some((anchor) => anchor.id === entity.parentId) ? { kind: "anchor", id: entity.parentId } : snapshot.state.entities[entity.parentId] ? { kind: "entity", id: entity.parentId } : null : entity.roomId ? { kind: "room_root", slotId: entity.slotId ?? active.slotId, roomId: entity.roomId } : null;
    this.undoMove = previousTarget ? {
      entityId,
      target: previousTarget,
      ...entity.relation ? { relation: entity.relation } : {},
      label: `Moved ${entity.name} to ${targetLabel}`
    } : null;
  }
  entityWorldPosition(snapshot, variant, layout, entity) {
    let current = entity;
    const seen = new Set;
    while (current?.parentId && !seen.has(current.id)) {
      seen.add(current.id);
      const anchor = layout.anchors.find((candidate) => candidate.anchor.id === current.parentId);
      if (anchor)
        return { x: anchor.x, y: anchor.y, floor: anchor.floor };
      const parent = snapshot.state.entities[current.parentId];
      if (!parent)
        break;
      current = parent;
    }
    const roomId = entity.roomId;
    const room = layout.rooms.find((candidate) => candidate.room.id === roomId);
    if (!room)
      return null;
    return { x: room.x + room.w / 2, y: room.y + room.h / 2, floor: room.floor };
  }
  finishPendingMoveTrail(snapshot) {
    const pending = this.pendingMoveTrail;
    if (!pending)
      return;
    this.pendingMoveTrail = null;
    const active = this.activeVariant();
    const entity = snapshot.state.entities[pending.entityId];
    const layout = this.interiorLayout;
    if (!active || !entity || !layout)
      return;
    const after = this.entityWorldPosition(snapshot, active.variant, layout, entity);
    if (!after)
      return;
    this.moveTrail = {
      from: pending.from,
      to: { x: after.x, y: after.y },
      floor: pending.floor,
      label: this.undoMove?.label
    };
    if (this.undoMove)
      this.showUndoStrip(this.undoMove.label);
    this.requestRender();
  }
  showUndoStrip(label) {
    this.clearUndoStrip();
    const strip = document.createElement("div");
    strip.className = "sm-undo-strip";
    window.setTimeout(() => {
      if (this.undoStrip === strip)
        this.clearUndoStrip();
    }, 14000);
    strip.setAttribute("role", "status");
    const text = document.createElement("span");
    text.textContent = `${label} ·`;
    const undo = document.createElement("button");
    undo.type = "button";
    undo.className = "sm-link-button";
    undo.textContent = "Undo";
    undo.addEventListener("click", () => {
      const move = this.undoMove;
      this.undoMove = null;
      this.moveTrail = null;
      this.clearUndoStrip();
      if (!move)
        return;
      this.sendMutation({
        type: "move_entity",
        entityId: move.entityId,
        target: move.target,
        ...move.relation ? { relation: move.relation } : {}
      });
    });
    const dismiss = document.createElement("button");
    dismiss.type = "button";
    dismiss.className = "sm-link-button";
    dismiss.textContent = "Dismiss";
    dismiss.addEventListener("click", () => {
      this.moveTrail = null;
      this.clearUndoStrip();
      this.requestRender();
    });
    strip.append(text, undo, dismiss);
    this.shell.root.appendChild(strip);
    this.undoStrip = strip;
  }
  clearUndoStrip() {
    this.undoStrip?.remove();
    this.undoStrip = null;
  }
  cycleDoorState(doorId, door) {
    const snapshot = this.snapshot;
    const active = this.activeVariant();
    if (!snapshot || !active)
      return;
    const order = ["open", "closed", "locked"];
    const currentState = door.locked ? "locked" : door.state ?? "open";
    const current = order.includes(currentState) ? currentState : "open";
    const next = order[(order.indexOf(current) + 1) % order.length];
    this.setSelection({ kind: "door", id: doorId });
    this.sendMutation({
      type: "set_door_state",
      slotId: active.slotId,
      variantId: active.variant.id,
      doorId,
      state: next
    });
  }
  openAnchorInspector(anchorId, point) {
    const variant = this.activeVariant()?.variant;
    const snapshot = this.snapshot;
    if (!variant || !snapshot)
      return;
    const anchor = variant.anchors.find((candidate) => candidate.id === anchorId);
    if (!anchor)
      return;
    const spec = inferFurnitureSpec(anchor);
    const contents = anchor.contents ?? [];
    const container = spec.container || anchor.contents !== undefined;
    if (!container)
      return;
    const writeContents = (next) => {
      const active = this.activeVariant();
      if (!active)
        return;
      this.sendMutation({
        type: "set_anchor_contents",
        slotId: active.slotId,
        variantId: active.variant.id,
        anchorId,
        contents: next
      });
    };
    const items = contents.map((entry, index) => ({
      name: entry,
      meta: spec.kind.replace(/_/g, " "),
      actions: [
        {
          label: "Remove",
          danger: true,
          onClick: () => writeContents(contents.filter((_, i) => i !== index))
        }
      ]
    }));
    if (items.length === 0) {
      items.push({ name: "Empty", meta: "no items inside" });
    }
    this.popovers.open({
      x: point.x,
      y: point.y,
      title: `${anchor.label} · ${contents.length} ${contents.length === 1 ? "item" : "items"}`,
      items,
      actions: [
        {
          label: contents.length > 0 ? "Edit contents" : "Add contents",
          onClick: () => {
            const raw = window.prompt("Contents (comma separated)", contents.join(", "));
            if (raw === null)
              return;
            writeContents(raw.split(",").map((entry) => entry.trim()).filter(Boolean));
          }
        }
      ],
      note: "Contents persist on the variant and are ready for LumiBooks/RP tracking."
    });
  }
  openMoveForm(entityId) {
    const snapshot = this.snapshot;
    const active = this.activeVariant();
    if (!snapshot || !active)
      return;
    const entity = snapshot.state.entities[entityId];
    if (!entity)
      return;
    if (entity.tier !== "main_ensemble") {
      this.notify("Promote the supporting NPC before re-parenting it.", "warn", true);
      return;
    }
    if (entity.slotId !== active.slotId) {
      this.notify("That entity is not in the current location slot.", "warn", true);
      return;
    }
    this.setSelection({ kind: "entity", id: entityId });
    const slotId = active.slotId;
    this.sheets.openMoveEntity(entity, active.variant, snapshot.state, slotId, (input) => {
      this.sendMove(entityId, input.target, input.relation);
    });
  }
  zoomBy(factor, anchor) {
    if (!this.snapshot)
      return;
    this.pauseFollowFromManual();
    this.stopCameraTween();
    const rect = this.shell.stage.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2)
      return;
    if (this.view === "macro") {
      const fit = macroFitScale(rect.width, rect.height, this.snapshot?.world);
      const oldZoom = this.macroCamera.zoom;
      const newZoom = clamp(oldZoom * factor, MACRO_MIN_ZOOM, MACRO_MAX_ZOOM);
      if (newZoom === oldZoom)
        return;
      const centerX = anchor?.x ?? rect.width / 2;
      const centerY = anchor?.y ?? rect.height / 2;
      const px = this.macroCamera.x * MACRO_CACHE_W + (centerX - rect.width / 2) / (fit * oldZoom);
      const py = this.macroCamera.y * MACRO_CACHE_H + (centerY - rect.height / 2) / (fit * oldZoom);
      this.macroCamera.x = px / MACRO_CACHE_W - (centerX - rect.width / 2) / (fit * newZoom) / MACRO_CACHE_W;
      this.macroCamera.y = py / MACRO_CACHE_H - (centerY - rect.height / 2) / (fit * newZoom) / MACRO_CACHE_H;
      this.macroCamera.zoom = newZoom;
      this.clampMacroCamera(rect.width, rect.height);
      this.requestRender();
      return;
    }
    const layout = this.interiorLayout;
    if (!layout)
      return;
    const fit = this.interiorFitScale(layout, rect.width, rect.height);
    const oldZoom = this.interiorCamera.zoom;
    const newZoom = clamp(oldZoom * factor, ISO_MIN_ZOOM, ISO_MAX_ZOOM);
    if (newZoom === oldZoom)
      return;
    const centerX = anchor?.x ?? rect.width / 2;
    const centerY = anchor?.y ?? rect.height / 2;
    const wx = this.interiorCamera.x + (centerX - rect.width / 2) / (fit * oldZoom);
    const wy = this.interiorCamera.y + (centerY - rect.height / 2) / (fit * oldZoom);
    this.interiorCamera.x = wx - (centerX - rect.width / 2) / (fit * newZoom);
    this.interiorCamera.y = wy - (centerY - rect.height / 2) / (fit * newZoom);
    this.interiorCamera.zoom = newZoom;
    this.clampInteriorCamera();
    this.requestRender();
  }
  setInteriorMode(mode) {
    if (this.interiorMode === mode)
      return;
    this.interiorMode = mode;
    try {
      window.localStorage.setItem("spindle_map.viewmode.v1", mode);
    } catch {}
    const layout = this.interiorLayout;
    if (layout) {
      const rect = this.shell.stage.getBoundingClientRect();
      this.fitInteriorCamera(layout, rect.width, rect.height);
    }
    this.floorBarKey = "";
    const active = this.activeVariant();
    if (active)
      this.updateFloorBar(active.variant, true);
    this.requestRender();
  }
  flipViewAngle() {
    if (this.interiorMode !== "iso")
      return;
    this.viewAngle = nextViewAngle(this.viewAngle);
    const layout = this.interiorLayout;
    if (layout) {
      const rect = this.shell.stage.getBoundingClientRect();
      this.fitInteriorCamera(layout, rect.width, rect.height);
    }
    this.floorBarKey = "";
    const active = this.activeVariant();
    if (active)
      this.updateFloorBar(active.variant, true);
    this.requestRender();
  }
  cycleLabelsMode() {
    this.labelsMode = this.labelsMode === "auto" ? "all" : this.labelsMode === "all" ? "off" : "auto";
    try {
      window.localStorage.setItem("spindle_map.labels.v1", this.labelsMode);
    } catch {}
    this.floorBarKey = "";
    const active = this.activeVariant();
    if (active)
      this.updateFloorBar(active.variant, true);
    this.requestRender();
  }
  interiorFitScale(layout, width, height) {
    return this.interiorMode === "plan" ? planFitScale(layout, width, height) : isoFitScale(layout, width, height, this.floorMode, this.viewAngle);
  }
  fitInteriorCamera(layout, width, height) {
    if (this.interiorMode === "plan") {
      this.interiorCamera = fitPlanCamera(layout, width, height);
      return;
    }
    this.interiorCamera = fitIsoCamera(layout, width, height, this.viewAngle, this.floorMode);
  }
  fitCurrentView() {
    if (!this.snapshot)
      return;
    this.pauseFollowFromManual();
    this.stopCameraTween();
    if (this.view === "macro") {
      this.macroCamera = { x: 0.5, y: 0.5, zoom: 1 };
      this.requestRender();
      return;
    }
    if (this.interiorLayout) {
      const rect = this.shell.stage.getBoundingClientRect();
      this.fitInteriorCamera(this.interiorLayout, rect.width, rect.height);
      this.requestRender();
    }
  }
  clampMacroCamera(width, height) {
    const fit = macroFitScale(width, height, this.snapshot?.world);
    const halfW = width / 2 / (fit * this.macroCamera.zoom * MACRO_CACHE_W);
    const halfH = height / 2 / (fit * this.macroCamera.zoom * MACRO_CACHE_H);
    const minX = Math.min(0.5, halfW);
    const maxX = Math.max(0.5, 1 - halfW);
    const minY = Math.min(0.5, halfH);
    const maxY = Math.max(0.5, 1 - halfH);
    this.macroCamera.x = clamp(this.macroCamera.x, minX, maxX);
    this.macroCamera.y = clamp(this.macroCamera.y, minY, maxY);
  }
  clampInteriorCamera() {
    const layout = this.interiorLayout;
    if (!layout)
      return;
    this.interiorCamera.x = clamp(this.interiorCamera.x, layout.bounds.minX, layout.bounds.maxX);
    this.interiorCamera.y = clamp(this.interiorCamera.y, layout.bounds.minY, layout.bounds.maxY);
  }
  bindHostEvents() {
    this.cleanup.push(this.ctx.ui.events.onDrawerChange(() => this.refreshDrawerVisibility()));
    this.cleanup.push(this.tab.onActivate(() => this.refreshDrawerVisibility(true)));
    const onVisibility = () => {
      this.documentHidden = document.hidden;
      this.refreshDrawerVisibility();
      if (document.hidden)
        this.flushViewPersist();
    };
    document.addEventListener("visibilitychange", onVisibility);
    this.cleanup.push(() => document.removeEventListener("visibilitychange", onVisibility));
    const onPageHide = () => this.flushViewPersist();
    window.addEventListener("pagehide", onPageHide);
    this.cleanup.push(() => window.removeEventListener("pagehide", onPageHide));
    const refreshActiveChat = () => {
      const next = this.ctx.getActiveChat().chatId;
      if (next === this.hostChatId)
        return;
      this.hostChatId = next;
      if (this.demoRequested) {
        this.notify("Chat changed; still viewing the offline demo.", "info", false);
        return;
      }
      this.requestState();
    };
    const offChatSwitch = this.ctx.events.on("CHAT_SWITCHED", refreshActiveChat);
    this.cleanup.push(offChatSwitch);
    const offChatCreated = this.ctx.events.on("CHAT_CREATED", refreshActiveChat);
    this.cleanup.push(offChatCreated);
    const offChatDeleted = this.ctx.events.on("CHAT_DELETED", (payload) => {
      const data = payload;
      if (!data?.id || data.id !== this.hostChatId)
        return;
      this.hostChatId = null;
      if (this.demoRequested)
        return;
      this.requestState();
    });
    this.cleanup.push(offChatDeleted);
    const refreshLorePicker = () => {
      this.sheets.refreshLoreStatus();
    };
    const offChatChanged = this.ctx.events.on("CHAT_CHANGED", refreshLorePicker);
    this.cleanup.push(offChatChanged);
    const offSettings = this.ctx.events.on("SETTINGS_UPDATED", refreshLorePicker);
    this.cleanup.push(offSettings);
    for (const event of [
      "WORLD_BOOK_CHANGED",
      "WORLD_BOOK_DELETED",
      "WORLD_BOOK_ENTRY_CHANGED",
      "WORLD_BOOK_ENTRY_DELETED"
    ]) {
      const off = this.ctx.events.on(event, refreshLorePicker);
      this.cleanup.push(off);
    }
    window.addEventListener("keydown", this.onKeyDown);
    this.cleanup.push(() => window.removeEventListener("keydown", this.onKeyDown));
  }
  isEditableTarget(target) {
    if (!(target instanceof Element))
      return false;
    return Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
  }
  onKeyDown = (event) => {
    if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === "KeyM") {
      if (this.isEditableTarget(event.target))
        return;
      event.preventDefault();
      this.togglePreferredSurface();
      return;
    }
    const editable = this.isEditableTarget(event.target);
    if (this.visible && !event.altKey && (event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === "k") {
      const inPane = Boolean(this.shell.root.closest(".spatial-map-pane"));
      const inside = event.target instanceof Node && this.shell.root.contains(event.target);
      if (inPane && !inside)
        return;
      if (event.defaultPrevented)
        return;
      event.preventDefault();
      this.liveUi.togglePalette();
      return;
    }
    if (this.visible && this.liveUi.isPaletteOpen() && event.key === "Escape") {
      event.preventDefault();
      this.liveUi.closePalette();
      return;
    }
    if (this.visible && this.mapMode === "build" && !editable && (event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey)
        this.redoEdit();
      else
        this.undoEdit();
      return;
    }
    if (this.visible && !editable && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (event.key === "Escape") {
        if (this.drag || this.pan) {
          this.cancelPointerGesture();
          this.requestRender();
          return;
        }
        if (this.inspectedRoomId) {
          event.preventDefault();
          this.closeInspect();
          return;
        }
        if (this.view === "interior") {
          event.preventDefault();
          this.backToMacro();
        }
        return;
      }
      if (this.view === "interior") {
        if (event.code === "KeyV") {
          event.preventDefault();
          this.setInteriorMode(this.interiorMode === "iso" ? "plan" : "iso");
          return;
        }
        if (event.code === "KeyR") {
          event.preventDefault();
          this.flipViewAngle();
          return;
        }
        if (event.code === "KeyL") {
          event.preventDefault();
          this.cycleLabelsMode();
          return;
        }
        if (event.key === "[" || event.key === "]") {
          event.preventDefault();
          const floors = this.interiorLayout?.floors.map((floor) => floor.z).sort((a, b) => a - b) ?? [];
          const index = floors.indexOf(this.activeZ);
          if (index >= 0 && floors.length > 0) {
            const nextIndex = clamp(index + (event.key === "]" ? 1 : -1), 0, floors.length - 1);
            if (nextIndex !== index)
              this.setActiveFloor(floors[nextIndex]);
          }
          return;
        }
      }
    }
  };
}

// src/frontend/index.ts
var activeController = null;
var MAP_ICON = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1" stroke-linejoin="round"><path d="M3 5.2 7 4l3 1.8L14 4.5l3 1.7v8.7l-3 1.2-4-2-3 1.1L3 14.7V5.2Z"/><circle cx="7" cy="9.4" r=".9"/><circle cx="12.6" cy="11.2" r=".9"/><path d="M7.6 9.7 12 10.9"/></svg>`;
function setup(ctx) {
  ctx.deferReady();
  const tab = ctx.ui.registerDrawerTab({
    id: "spatial_map",
    title: "Spatial Map",
    shortName: "Map",
    headerTitle: "Spatial Map",
    description: "A zero-image, pure-vector dual-scale spatial map and containment tracker.",
    keywords: ["map", "spatial", "containment", "roleplay", "town", "isometric"],
    iconSvg: MAP_ICON
  });
  const controller = new SpindleMapController(ctx, tab, styles_default);
  activeController = controller;
  controller.start();
  return () => {
    if (activeController === controller)
      activeController = null;
    controller.dispose();
  };
}
function teardown() {
  activeController?.dispose();
  activeController = null;
}
export {
  setup,
  teardown
};
