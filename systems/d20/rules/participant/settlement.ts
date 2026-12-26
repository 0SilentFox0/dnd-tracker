import {
    exhaustionLevel,
    PERMANENT_ROUNDS,
    textRef,
} from '@/lib/utils/battle/kit';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type {
    PersistPart,
    StoredPart,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';

export const REST_EXHAUSTION_KEY = 'rest:exhaustion';

const spentSlots = (p: BattleParticipant): Record<string, number> =>
    Object.fromEntries(
        Object.entries(p.spellcasting.spellSlots ?? {}).flatMap(([k, s]) =>
            s.max - s.current > 0 ? [[k, s.max - s.current]] : []
        )
    );

export const d20RestoreSlots: StoredPart = (p, { stored }) => {
    const spent = stored.resources?.slotsSpent;

    const slots = p.spellcasting.spellSlots;

    if (!spent || !slots) return p;

    const next = Object.fromEntries(
        Object.entries(slots).map(([k, s]) => [
            k,
            { ...s, current: Math.max(0, s.max - (spent[k] ?? 0)) },
        ])
    );

    return { ...p, spellcasting: { ...p.spellcasting, spellSlots: next } };
};

export const d20RestoreExhaustion: StoredPart = (p, { stored, rules }) => {
    const level = stored.resources?.exhaustion ?? 0;

    if (level <= 0) return p;

    const applied = ruleSystemOf(rules).conditionSet.apply(
        [p],
        p.basicInfo.id,
        {
            key: 'exhaustion',
            rounds: PERMANENT_ROUNDS,
            permanent: true,
            levels: level,
            source: undefined,
            sourceName: textRef('abilityText.derived.exhaustion'),
            timedKey: REST_EXHAUSTION_KEY,
            round: 0,
            rules,
        }
    );

    return applied.participants[0] ?? p;
};

export const d20PersistSettlement: PersistPart = (
    { participant },
    outcome
) => ({
    ...outcome,
    resources: {
        ...outcome.resources,
        slotsSpent: spentSlots(participant),
        exhaustion: exhaustionLevel(participant),
    },
});
