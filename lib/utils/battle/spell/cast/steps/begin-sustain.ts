import { roundsValue } from '@/lib/utils/abilities/engine/core/formula/duration';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import type { Rounds } from '@/lib/utils/abilities/schema';
import { type CastTag, uniqueCastId } from '@/lib/utils/battle/cast-tags';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import {
    chosenSpellOnly,
    flatEffects,
} from '@/lib/utils/battle/spell/cast/effect-queries';
import type { ChosenSpell } from '@/lib/utils/battle/spell/cast/state';
import type { CastSpellParams } from '@/lib/utils/battle/types/spell-process';
import type { Rng } from '@/lib/utils/common/rng';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

const DEFAULT_CONCENTRATION_ROUNDS = 10;

export const effectRounds = (
    e: object,
    caster?: BattleParticipant,
    rng?: Rng
): number => {
    if ('duration' in e) {
        const own = e.duration as { rounds?: Rounds } | undefined;

        return own?.rounds === undefined
            ? 0
            : roundsValue(own.rounds, caster, rng);
    }

    return 'rounds' in e ? (e.rounds as number) : 0;
};

export interface BeginSustainInput {
    params: CastSpellParams;
    flow: ActionFlow;
    spell: ChosenSpell;
    source: CastSpellParams['spell'];
    casterId: string;
}

export function beginSustain({
    params,
    flow,
    spell,
    source,
    casterId,
}: BeginSustainInput): { castId: string; tag?: CastTag } {
    const { sustain } = ruleSystemOf(params.rules).magic;

    const def = spell.definition;

    const castId = uniqueCastId(
        flow.ps,
        params.map,
        casterId,
        spell.id,
        params.currentRound
    );

    const zoneRounds =
        def.targeting.kind === 'template'
            ? (def.targeting.zone?.rounds ?? 0)
            : 0;

    const caster = findParticipant(flow.ps, casterId);

    const rounds = Math.max(
        zoneRounds,
        ...def.effects.map((e) => effectRounds(e, caster))
    );

    const lasting =
        rounds > 0 ||
        [
            ...flatEffects(def.effects),
            ...chosenSpellOnly(source.definition.effects, params.optionIndex),
        ].some((e) => effectRounds(e, caster) > 0);

    if (!sustain.holds(params.rules, def, lasting)) return { castId };

    const begun = sustain.begin(flow.ps, {
        casterId,
        castId,
        spellName: spell.name,
        rounds: rounds || DEFAULT_CONCENTRATION_ROUNDS,
        round: params.currentRound,
        magic: def.casting?.magic,
        rules: params.rules,
    });

    flow.ps = begun.participants;
    flow.messages.push(...begun.messages);

    return { castId, tag: { casterId, castId } };
}
