# Dice appearance (account settings → "Dice")

## Goal

Every user (player or DM) chooses how *their* 3D dice look: a colour per die type, a number colour, a material, an optional image on all faces, or one of 5 presets. Everyone in a campaign sees each roll in the style of the user who rolled it.

Success: a player picks "Obsidian" in settings; in a battle the DM and the other players see that player's attack dice in obsidian, the DM's monster rolls in the DM's style, and a fireball's saving throws in each saving player's style.

## Decisions (agreed in brainstorming)

- Visibility: the roller's style is shown to all viewers (option B).
- Image: one picture used as the background of every face, numbers drawn on top with an outline (option A).
- Colour: a separate face colour per die type (d4…d20) plus one ink colour (option B).
- Materials: plastic (current look), metal, glass, stone.
- Storage: a new `user_dice_styles` table plus a campaign styles endpoint (approach 1). No Supabase `user_metadata`, no battle-snapshot embedding.
- Geometry never changes; numbers must always stay legible.

## Data model

`types/dice-style.ts`, Zod schema in `lib/schemas/dice-style.ts`:

```ts
type DiceMaterial = 'plastic' | 'metal' | 'glass' | 'stone';

interface DiceStyle {
  preset: DicePresetId | null;              // null = custom
  faces: Record<'4' | '6' | '8' | '10' | '12' | '20', HexColor>;
  ink: HexColor;
  material: DiceMaterial;
  imageUrl: string | null;
  imageOpacity: number;                     // 0.2–1
}
```

- Picking a preset fills every field. Any manual edit sets `preset` to `null` ("Custom").
- Table `user_dice_styles`: `user_id text PRIMARY KEY`, `style jsonb NOT NULL`, `updated_at timestamptz`. Expand-only migration with `ENABLE ROW LEVEL SECURITY` and no client policies (server-only access through Prisma).
- No row means "Classic" (the current `FACE_COLOR` table becomes the Classic preset).
- Stored JSON is read with `safeParse`; an invalid value is treated as Classic.

### Presets (`lib/constants/dice-presets.ts`, labels via i18n keys)

| id | look | material | ink |
| --- | --- | --- | --- |
| `classic` | current per-type colours | plastic | white |
| `dragon-gold` | bronze/gold tones | metal | dark |
| `ice-crystal` | pale blues | glass | white |
| `obsidian` | black/violet | stone | gold |
| `bone` | ivory | stone | dark brown |

Exact hex values are chosen during implementation and checked by a contrast test (ink vs every face colour).

### Image

- Bucket `user-dice-images` (public, auto-created by `ensureBucket`), one instance of `imageBucketStorage` (`lib/supabase/user-dice-image-storage.ts`), the same flow as avatars: ticket → direct upload → commit; commit removes the user's other objects; DELETE removes the image.
- The client crops to a 256×256 square and re-encodes to webp before upload (reuse `cropSquareToBlob`, as `lib/hooks/auth/useAvatar.ts` does). Server limit 512 KB, types webp/jpeg, avatar-style rate limit.
- `PUT` style accepts `imageUrl` only if it points into this bucket under `<userId>/`.

## API

Thin routes (`parseBody`, `requireAuth`/`requireCampaignAccess`, `errorResponse`), client wrappers in `lib/api/dice-style.ts`:

- `GET /api/account/dice-style` → `{ style: DiceStyle | null }`.
- `PUT /api/account/dice-style` → validated style; `DELETE` → back to Classic (row removed, image removed).
- `POST /api/account/dice-style/image/ticket`, `PUT/DELETE /api/account/dice-style/image` — upload ticket, commit, remove.
- `GET /api/campaigns/[id]/dice-styles` → `{ dmUserId, styles: Record<userId, DiceStyle> }` for the DM and members of that campaign who have a row. Private, no-store headers.

## Rendering

### Pure layer (`lib/utils/battle/fx/dice`)

- `DieFx` gains optional `rollerId?: string` and `style?: DiceStyle`. `layoutDice` already spreads die fields into `DieSlot`, so they reach `backend.createDie(slot)` with no engine change.
- `diceThrowsOf` sets `rollerId` per die from its `DiceRollGroup.rollerId`; system percentile dice use `action.actorId`. One throw can therefore hold dice of several owners (saves, pooled initiative).
- New pure `styleDice(spec, resolve)`, where `resolve: (rollerId) => DiceStyle | undefined`, returns the spec with `style` set on each die.
- Pure helpers for the backend, testable without three.js: `styleKey(style)`, `faceColor(style, sides)`, `needsOutline(style)` (image present or low ink/face contrast), `materialParams(material)`.

### Backend (`components/dice/scene.ts`)

- `createDie(slot)` uses `slot.style ?? CLASSIC`.
- Atlas cache key: `sides + tens/units + styleKey`. Cell background = `faceColor`; with an image, `drawImage` on top at `imageOpacity`; numbers in `ink`, with `strokeText` when `needsOutline`.
- The material's `uBase` (non-result faces fade towards it after settling) takes the style's face colour, so after settling the image stays only on the result face.
- Materials from a parameter table: plastic `MeshStandardMaterial` roughness 0.38 / metalness 0.12; metal roughness 0.22 / metalness 0.85; glass `MeshPhysicalMaterial` transparent, opacity ≈ 0.78, clearcoat 1, roughness 0.05; stone roughness 0.9 / metalness 0 plus a light grain drawn into the atlas. The existing `onBeforeCompile` patch moves into a shared function applied to either material type.
- Images: backend method `preload(styles)` loads each `imageUrl` once (`Image` with `crossOrigin = 'anonymous'`, cached by URL). An atlas built before its image loads is redrawn on `onload` (`texture.needsUpdate = true`). Load or CORS failure → `console.warn`, die without image. A roll never waits for the network.
- `DiceStage` exposes `preload(styles)` on its handle; `dispose` frees every atlas and image.

## Settings tab

- Route `app/(app)/settings/dice/page.tsx` (server, prefetches own style via `PrefetchedQuery`) → `page-client.tsx`. Nav row `{ id: 'dice', icon: Dices, href: '/settings/dice' }` in `components/layout/profile-menu.ts`; visible to players and DMs.
- Layout (restrained, no backgrounds, gold only for meaning):
  - Live 3D preview: a bounded `DiceStage` throwing d4–d20 in the *draft* style, plus a "Roll again" button.
  - Presets: 5 cards with static thumbnails in `public/` rendered via `next/image`, plus "Custom" (active after manual edits).
  - Material: segmented control.
  - Colours: 6 per-type pickers, "Number colour", and "Same colour for all".
  - Image: upload / replace / remove, opacity slider, `next/image` thumbnail.
  - "Save" and "Reset to default".
- Hooks in `lib/hooks/account/dice-style/` (barrel `index.ts`, keys factory `diceStyleKeys`): `useDiceStyle`, `useSaveDiceStyle`, `useResetDiceStyle`, `useDiceStyleDraft` (preset ↔ custom logic), `useDiceImageUpload`, `useCampaignDiceStyles(campaignId)`. Components only render.
- i18n namespace `diceStyle` in `messages/{uk,en}`; `whatsNew` entry `diceStyle` in `lib/onboarding/whats-new.ts` plus keys in both locales.

## Wiring

- Battle: `useCampaignDiceStyles(campaignId)` loads lazily (React Query, `staleTime` ≈ 10 min, no Pusher) and calls `stage.preload` when data arrives. `BattleFxLayer` calls `styleDice(spec, resolve)` before `play`. `resolve`: `rollerId` → participant → `basicInfo.controlledBy` (`CONTROLLED_BY_DM` → `dmUserId`) → style; unknown participant or no style → Classic.
- `DiceRoller` (show page HUD) and `SheetRollDialog` roll the current user's dice → `useDiceStyle()`.
- Demo and signed-out contexts get Classic.
- Style changes reach other players on their next styles fetch (page reload or stale refetch); no live push.

## Errors

- Styles fetch fails → Classic, no toast.
- Image fails → die without image.
- Save/upload errors in settings → `api-errors` / i18n texts via the existing form error display.

## Testing

- Schema; all presets valid; ink/face contrast for every preset.
- `diceThrowsOf` sets `rollerId` (attack by actor, saves by targets, percentile by actor); `styleDice` with a DM unit, a player character, an unknown id.
- Pure backend helpers (`styleKey`, `faceColor`, `needsOutline`, `materialParams`).
- Routes: auth required, 400 for a foreign image URL, 403 for another campaign, campaign styles limited to members.
- `useDiceStyleDraft` (preset → edit → custom), settings `page-client` render.
- Existing `DiceStage`, `engine`, `faceLabel` tests pass unchanged.
- Live: `next start` locally with a DM and a player account; both see each other's styles in a battle and in the preview. "Done" only after a preview check — push for the preview only after the owner's "yes".

## Out of scope

Geometry changes, dice sounds, per-character styles, live style updates via Pusher, per-campaign overrides.
