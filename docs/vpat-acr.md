# Lightweight VPAT / ACR

Product: Circadian Duration Index (CDI) Calculator v5.0.0
Standard: WCAG 2.1 AA / Section 508
Date: 2026-12-26
This report is Mycelium's accessibility conformance note. It is not a certified third-party Section 508 audit.

## Scope

Pages WASM UI and the Windows Tauri UI share the same React surface. The CLI is not a visual surface.

## Conformance

| Criterion | Status | Notes |
| --- | --- | --- |
| 1.1.1 Non-text Content | Supports | Brand mark is decorative (`alt=""`). Charts expose hover text. |
| 1.3.1 Info and Relationships | Supports | Tables have captions. Tabs use `role="tablist"`. |
| 1.4.1 Use of Color | Supports | Consolidation, drift, and errors have text labels. |
| 1.4.3 Contrast (Minimum) | Supports | Design-system token pairs target 4.5:1. |
| 2.1.1 Keyboard | Supports | Skip link, buttons, tabs, and file inputs are keyboard reachable. |
| 2.4.1 Bypass Blocks | Supports | Skip to content. |
| 2.4.3 Focus Order | Supports | Header, sidebar, workspace, footer. |
| 2.4.7 Focus Visible | Supports | Orbital Cyan 2px solid offset focus ring. |
| 3.2.2 On Input | Supports | Theme and tabs do not submit remote forms. |
| 4.1.2 Name, Role, Value | Supports | Theme buttons have accessible names. Status uses `aria-live`. |
| 4.1.3 Status Messages | Supports | Toast and error banner announce status. |

## Exceptions

- Chart hover tooltips are pointer-first. Keyboard users still see the numeric CDI, period, and table values.
- Setting help panels close on Escape.
- There is no signed-in user or RBAC role. The environment strip marks the app as a research workbench.

## Keyboard notes

Skip-to-content is present and moves focus to `#main`. Escape closes setting help. Destructive baseline clear asks for confirmation. Narrow charts keep readable labels in a sideways scroller, with a visible hint.
