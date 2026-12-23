import { BattleStatus } from '@/lib/constants/battle';
import type { BattleBrief } from '@/types/battle-actions';
import type {
    ScenarioContent,
    ScenarioMarkerRef,
    ScenarioRow,
    ScenarioSection,
} from '@/types/scenario';
import type { ShowState, Slide } from '@/types/show';

export type RowSlideState =
    | { kind: 'none' }
    | { kind: 'loading' }
    | { kind: 'missing' }
    | { kind: 'ready'; slide: Slide; current: boolean; active: boolean };

export type RowBattleState =
    | { kind: 'none' }
    | { kind: 'loading' }
    | { kind: 'missing' }
    | { kind: 'ready'; battle: BattleBrief; called: boolean };

export interface PlayLookup {
    decks: ReadonlyMap<string, Slide[] | null>;
    battles: ReadonlyMap<string, BattleBrief> | null;
    show: ShowState | null;
}

export type BattleAction = 'start' | 'call' | 'none';

export const boundDeckIds = (content: ScenarioContent): string[] => [
    ...new Set(
        content.sections.flatMap((s) =>
            s.rows.flatMap((r) => (r.slide ? [r.slide.deckId] : []))
        )
    ),
];

export const hasBattleBindings = (content: ScenarioContent) =>
    content.sections.some((s) => s.rows.some((r) => r.battleId));

export const hasPlayBindings = (content: ScenarioContent) =>
    content.sections.some(
        (s) =>
            s.marker ||
            s.trackId ||
            s.rows.some((r) => r.slide || r.battleId || r.marker)
    );

export const markerOnScreen = (
    ref: ScenarioMarkerRef,
    show: ShowState | null
): boolean =>
    show?.world?.mapId === ref.mapId &&
    show.world.focusMarkerId === ref.markerId &&
    !show.curtain;

export function rowSlideState(
    row: ScenarioRow,
    lookup: PlayLookup
): RowSlideState {
    if (!row.slide) return { kind: 'none' };

    const { deckId, slideId } = row.slide;

    if (!lookup.decks.has(deckId)) return { kind: 'loading' };

    const slide = lookup.decks.get(deckId)?.find((s) => s.id === slideId);

    if (!slide) return { kind: 'missing' };

    const current =
        lookup.show?.deckId === deckId && lookup.show.slide?.id === slideId;

    return {
        kind: 'ready',
        slide,
        current,
        active: current && !lookup.show?.curtain,
    };
}

export function battleStateOf(
    battleId: string | undefined,
    lookup: Pick<PlayLookup, 'battles' | 'show'>
): RowBattleState {
    if (!battleId) return { kind: 'none' };

    if (!lookup.battles) return { kind: 'loading' };

    const battle = lookup.battles.get(battleId);

    if (!battle) return { kind: 'missing' };

    return {
        kind: 'ready',
        battle,
        called: lookup.show?.battle?.id === battle.id,
    };
}

export const rowBattleState = (
    row: ScenarioRow,
    lookup: PlayLookup
): RowBattleState => battleStateOf(row.battleId, lookup);

export function battleAction(state: RowBattleState): BattleAction {
    if (state.kind !== 'ready') return 'none';

    if (state.battle.status === BattleStatus.PREPARED) return 'start';

    return state.battle.status === BattleStatus.ACTIVE ? 'call' : 'none';
}

export const battleActionKey = (
    action: Exclude<BattleAction, 'none'>,
    called: boolean
) =>
    action === 'start'
        ? 'startBattle'
        : called
          ? 'callAgain'
          : 'callToBattle';

const slideRows = (content: ScenarioContent) =>
    content.sections.flatMap((s) => s.rows.filter((r) => r.slide));

const slideState = (row: ScenarioRow, lookup: PlayLookup) => {
    const state = rowSlideState(row, lookup);

    return state.kind === 'ready' ? state : null;
};

export const currentSlideRow = (
    content: ScenarioContent,
    lookup: PlayLookup
): ScenarioRow | null =>
    slideRows(content).find((r) => slideState(r, lookup)?.current) ?? null;

export function nextSlideRow(
    content: ScenarioContent,
    lookup: PlayLookup
): ScenarioRow | null {
    const rows = slideRows(content);

    const from = rows.findLastIndex((r) => slideState(r, lookup)?.current);

    return (
        rows.slice(Math.max(from, 0)).find((r) => {
            const state = slideState(r, lookup);

            return state && !state.active;
        }) ?? null
    );
}

export function sectionTrackToPlay(
    section: ScenarioSection,
    row: ScenarioRow,
    lookup: PlayLookup
): string | undefined {
    const { trackId } = section;

    if (!trackId || lookup.show?.audio?.trackId === trackId) return undefined;

    const state = rowSlideState(row, lookup);

    return state.kind === 'ready' && state.slide.trackId ? undefined : trackId;
}
