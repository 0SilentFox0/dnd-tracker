import { TOUCH_FEET } from '@/lib/utils/battle/kit';
import { isRecord } from '@/lib/utils/common/records/is-record';

interface Reach {
    kind: string;
    /** Feet, or a formula of the caster's characteristics */
    range?: number | { formula: string };
}

export interface ReachedSpell {
    executionMode?: string | null;
    targeting?: Reach;
    spellEffects?: readonly { kind: string }[];
}

const COUNTED_TARGETS: ReadonlySet<string> = new Set([
    'ally',
    'enemy',
    'area',
    'template',
]);

function lastsRounds(e: unknown): boolean {
    if (!isRecord(e)) return false;

    if (e.kind === 'chooseOne')
        return Array.isArray(e.options) && e.options.some(lastsRounds);

    return (
        (isRecord(e.duration) && !!e.duration.rounds) ||
        (typeof e.rounds === 'number' && e.rounds > 0)
    );
}

/** What a cast extension can change in a spell; a touch range never multiplies */
export function reachOf(spell: ReachedSpell) {
    const targeting: Reach | undefined =
        spell.targeting ??
        (spell.executionMode === 'utility' ? undefined : { kind: 'enemy' });

    const range = targeting?.range;

    return {
        targets: !!targeting && COUNTED_TARGETS.has(targeting.kind),
        ranged: range !== undefined,
        stretches:
            typeof range === 'number' ? range > TOUCH_FEET : !!range,
        area: targeting?.kind === 'template',
        lasts: (spell.spellEffects ?? []).some(lastsRounds),
    };
}
