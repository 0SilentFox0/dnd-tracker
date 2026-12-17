# Task 2 report
Status: DONE_WITH_CONCERNS
- useIdle + useImmersive (lib/hooks/common), PlayerStageChrome (components/show/stage/chrome) with stage-chrome.css, FullscreenButton `target` prop + tokens, page-client composes only, whatsNew `2026-12-16-show-redesign` (uk/en), `.show-stage` class added to ShowStage root (was missing).
- Immersive: no existing per-role mechanism (isRailHiddenRoute is pathname-only). useImmersive sets `data-immersive` on <html> for non-DM; CSS hides body>header, rail aside, portaled bottom nav and zeroes --app-header-h / --rail-bottom-active. DM (incl. player view) keeps header and rail.
- Tests: 13 files / 77 pass (useIdle, PlayerStageChrome, page-client incl. immersive, player-view-guarantee, onboarding). pnpm cycles: 0 SCC.
Concerns: header/rail visible for one frame before the effect sets the attribute (flash); bottom-nav selector matches by class substring `rail-bottom-h`; DiceRoller keeps its own bg-black/70 styling (shared component, untouched); test:related fans out too widely (hooks/common barrel), ran targeted dirs instead; no browser check.

## Fix wave
- I1 -> PlayerStageChrome.tsx: `isKeyboardFocus` (:focus-visible) gates `focused`; useIdle.ts adds `focusin` as activity. Tests: PlayerStageChrome "pointer focus does not pin" / "keyboard focus pins"; useIdle "focusin counts as activity".
- I2 -> FullscreenButton no longer given `target` (document fullscreen); optional prop kept. Test: PlayerStageChrome "does not pass a fullscreen target" (smoke).
- I3 (+M1) -> `data-immersive-stage` on page-client container (non-DM only, SSR); stage-chrome.css uses `html:has([data-immersive-stage])` with `[data-app-header]`, `[data-side-rail]` (CampaignRailFrame aside), `[data-bottom-bar]` (BottomBar nav); useImmersive removed. Tests: page-client marker test; motion-keyframes.test.ts "immersive chrome selectors".
- I4 -> `max-width:60ch; margin-inline:auto` on `.show-text-title/.show-text-body` (show-stage.css), wrapper `w-full`. Test: SlideFace "text measure ...".
- I5 -> layer div `bg-[var(--palette-art-shadow)]` in ShowStage.tsx. Test: motion-keyframes "letterbox background".
- I6 -> DiceRoller `onActiveChange(open || isRolling)`; chrome passes it into useIdle's enabled. Test: PlayerStageChrome "stays visible while the dice panel is active".
- M3 -> useIdle cleanup resets idle; test "not stale-idle after re-enabled". M8 -> SlideCaption motion-reduce. M10 -> `data-show-chrome` test hook. M11 -> blank line removed.
- Not done: M2/M4/M5/M6/M7/M9 (deferred or non-trivial).
- Run: pnpm test:run (touched dirs) -> 18 files / 86 passed; eslint 0 errors; pnpm cycles 0 SCC.
