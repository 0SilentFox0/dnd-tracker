---
paths:
  - "components/**"
  - "app/**/*.tsx"
---

# Component API conventions

- Aim for ≤ ~7 props. Pass domain objects (`participant`, `character`, `form`) instead of exploding their fields into separate props.
- Group related callbacks into one object prop (`actions={{ onRename, onDelete }}`) rather than many `onX` props.
- Deep trees (battle scene, character view, skill tree) use a context provider instead of drilling `battle`/`handlers`/`mutations` bags through 3+ levels.
- Folders hold at most ~10 component files: group by responsibility into subfolders (`battle/map/{layers,tokens,edges,panels}`, `common/{fields,entity,dialogs,shell,states}`); a barrel `index.ts` stays at the folder root only where it already exists.
- Shared UI goes in `components/common` or `components/ui`; check there before writing a new card, dialog, avatar or empty state.
- Search on list pages: `useSearch(items, fieldsOf)` (`@/lib/hooks/common`, built on `matchesQuery` from `lib/utils/common/format/text-search`) + `SearchInput` / `SearchEmptyState` (`components/common`); don't write per-page filtering.
- Dialogs: `ResponsiveDialog` (`components/ui/responsive-dialog`) — modal on desktop, `vaul` bottom sheet on phones. Never Radix `Dialog`/`AlertDialog` or `vaul` directly (ESLint enforces outside `components/ui`). Buttons go in its `footer`; a footer submit button needs `form="<form id>"`.
- Confirmations and notices: `useConfirm()` / `useNotify()` from `@/lib/hooks/common`, never `window.confirm`/`alert` (ESLint enforces). Component tests render them inside `ConfirmProvider` (`components/ui/__tests__/render-with-confirm.tsx`).
- Forms: `HudFormPage` + `HudForm` (tabs via `HudTab`, section headings via `HudSection`) from `components/hud/form`; form dialogs use `ResponsiveDialog hud`. Inside `.hud-surface` the shadcn tokens are HUD-coloured and the HUD text variable is `--hud-muted`. Accordions only in lists, never in forms.
- Pages (lists, dashboards): `HudPage` + `HudPageHeader`, items as `HudCard` / `HudTile`, filters as `HudChipTabs`, panels `HudPanel` (`components/hud/page`); the page is a flat palette colour (no per-screen background images; the `data-screen-bg` marker is kept but styles nothing). Print pages (`dm/print/*`) stay light.
- Layers: `ui` → `hud` → `common` → domain → `systems/<id>/ui` → `app`; imports go down only (ESLint `ui-layers/zone`, ratchet `ratchets/ui-layers-exempt.json`, details in `docs/architecture/ui-layers.md`).
- `common` has no domain types or domain components; a widget shared by two domains lives in the folder of the data owner.
- System UI takes from core only `ui`/`hud`/`common`, `components/systems/types` and the kit (`SYSTEM_UI_KIT` in `scripts/shared/ui-layers.mjs`).
- `ActionBar` is `components/ui/action-bar`, `ImageUpload` is `components/common`; dice are `components/dice`.
- Page states: `components/common/states` (`QueryState`, `EmptyState`, `LoadingState`, `ErrorState`); form buttons: `ActionBar`.

## Design system (DS)

Details in `docs/architecture/ui-layers.md#дизайн-система-ds`.

- Surfaces: `ds-panel` / `ds-inset` / `ds-raised` (or `HudPanel`); soft shadow instead of a panel border. Inputs/buttons keep a 1px border.
- Active / selected / mastery / accent numbers: `text-hud-accent-fg`, `border-hud-accent`, `bg-hud-accent text-hud-accent-ink`. Crimson (`hud-crimson*`, `hud-hp*`) only for HP, damage, danger, destructive actions and errors; never hard-code crimson for an accent. The primary `Button` is gold.
- Radii: controls, tabs and chips `rounded-lg`, panels/overlays `rounded-xl`, badges/checkbox `rounded-sm`. No raw `rounded-[Npx]`, `rounded-md/2xl/3xl` or bare `rounded`.
- Type scale `text-xs..3xl` (12/14/16/18/22/28/40), nothing below 12px; no `text-[Npx]`. Labels: `.hud-label`.
- Buttons: sizes 32/40/48 (`sm`/`default`/`lg`), no `secondary` variant; link-buttons via `buttonVariants`. Chips: `HUD_CHIP_CLASS`.
- Badges: only `HudPill` (tones `role|meta|npc|accent|danger`). Disabled: `DISABLED_CLASS` / `ARIA_DISABLED_CLASS` (`components/ui/disabled.ts`).
- Text on `panel`/`page` may use `text-hud-faint`; borders/dividers use `hud-faint-deco`. Skeletons: `LoadingState` (`variant`, `count`), never ad-hoc `animate-pulse`.
- Page width via `HudPage width="page|list|narrow|wide"`; list + side panel via `HudSplit`. Off-scale hits are counted by the `ui-scale` ratchet (`pnpm ratchet:ui-scale`, only shrinks).
- Every clickable element needs a hover state: use kit components, or add `ds-interactive` on a custom one.
- Colours come from palette tokens (`tavern`, `parchment`), never hex; check both palettes (parchment accent is dark gold).
- Account pages (`/profile`, `/settings/*`, `/library/sounds`, `/help`) render inside `AccountShell`; new entry = a row in `PROFILE_MENU`.

## Kit pairs: what to use when

Not duplicates: the first of each pair is the primitive, the second adds label/state wiring on top.

| Need | Use | Not |
|---|---|---|
| Integer field, value live on every keystroke | `NumberInput` | raw `type=number` |
| Number with range, commit on blur/Enter (`onCommit`) | `BoundedNumberInput` | `NumberInput` + manual clamp |
| Slider | `Slider` (`components/ui/slider`) | raw `type=range` |
| Custom-composed dropdown (groups, triggers) | `Select*` primitives | — |
| Plain dropdown from options array | `SelectField` | hand-built `Select` tree |
| Bare toggle inside custom layout | `Switch` | — |
| Labelled toggle row (+ description) | `SwitchField` | `Switch` + `Label` by hand |
| Any modal (desktop modal, phone sheet) | `ResponsiveDialog` | `Dialog` / `vaul` directly |
| Yes/no confirmation | `useConfirm()` (renders `ConfirmDialog`) | `window.confirm`, `ConfirmDialog` by hand |
| HUD button / icon button (custom-styled clickable) | `HudButton`, `HudIconButton` (`size` sm/md, `tone`) (`components/hud`) | raw `<button>` |
| Map/HUD toggle chip, toolbar | `HudToggleChip`, `HudToolbar` (`components/hud`) | per-file gold-chip classes |

`dialog.tsx` is the Radix wrapper used only inside `components/ui` (`ResponsiveDialog`, `ConfirmDialog` build on it).
