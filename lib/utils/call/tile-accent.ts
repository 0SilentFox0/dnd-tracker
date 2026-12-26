import { CharacterType } from '@/lib/constants/characters';
import { classGroupIndex } from '@/lib/constants/content/class-icons';
import { raceColorAt } from '@/lib/constants/content/race-colors';
import type { CharacterListItem } from '@/types/characters';
import type { CallTileAccent } from '@/types/media/call';

export const DM_ACCENT: CallTileAccent = {
    source: 'dm',
    color: 'var(--hud-ember)',
};

export const NO_ACCENT: CallTileAccent = {
    source: 'none',
    color: 'var(--color-hud-line)',
};

type AccentSource = Pick<
    CharacterListItem,
    'id' | 'type' | 'controlledBy' | 'class' | 'race'
>;

const hash = (s: string) =>
    [...s.toLowerCase()].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7);

/** Class first, race when the class is unknown, neutral without a character. */
export function characterAccent(
    c: Pick<AccentSource, 'class' | 'race'>
): CallTileAccent {
    const group = classGroupIndex(c.class ?? '');

    if (group >= 0) return { source: 'class', color: raceColorAt(group) };

    if (c.race?.trim())
        return { source: 'race', color: raceColorAt(Math.abs(hash(c.race))) };

    return NO_ACCENT;
}

/** userId -> accent of their hero (player characters win over NPC heroes, then the lowest id). */
export function buildUserAccents(
    characters: readonly AccentSource[]
): ReadonlyMap<string, CallTileAccent> {
    const best = new Map<string, AccentSource>();

    for (const c of characters) {
        if (!c.controlledBy) continue;

        const prev = best.get(c.controlledBy);

        const rank = (x: AccentSource) =>
            x.type === CharacterType.PLAYER ? 0 : 1;

        if (
            !prev ||
            rank(c) < rank(prev) ||
            (rank(c) === rank(prev) && c.id < prev.id)
        )
            best.set(c.controlledBy, c);
    }

    return new Map([...best].map(([id, c]) => [id, characterAccent(c)]));
}

export const tileAccent = (
    accents: ReadonlyMap<string, CallTileAccent>,
    tile: { id: string; isDM: boolean }
): CallTileAccent =>
    tile.isDM ? DM_ACCENT : (accents.get(tile.id) ?? NO_ACCENT);
