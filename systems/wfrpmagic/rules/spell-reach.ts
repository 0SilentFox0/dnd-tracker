import { type CastTargeting, TOUCH_FEET } from '@/lib/utils/battle/kit';
import { isRecord } from '@/lib/utils/common/is-record';

export interface ReachedSpell {
    executionMode?: string | null;
    targeting?: CastTargeting;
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
    const targeting: CastTargeting | undefined =
        spell.targeting ??
        (spell.executionMode === 'utility' ? undefined : { kind: 'enemy' });

    const range =
        targeting && 'range' in targeting ? targeting.range : undefined;

    return {
        targets: !!targeting && COUNTED_TARGETS.has(targeting.kind),
        ranged: range !== undefined,
        stretches: range !== undefined && range > TOUCH_FEET,
        area: targeting?.kind === 'template',
        lasts: (spell.spellEffects ?? []).some(lastsRounds),
    };
}
