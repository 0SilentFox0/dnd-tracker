import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import { uniqueCastId } from '@/lib/utils/battle/concentration';
import type { ChosenSpell } from '@/lib/utils/battle/spell/cast/state';
import type { CastSpellParams } from '@/lib/utils/battle/types/spell-process';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

const DEFAULT_CONCENTRATION_ROUNDS = 10;

export const effectRounds = (e: object): number =>
    'duration' in e
        ? ((e.duration as { rounds?: number } | undefined)?.rounds ?? 0)
        : 'rounds' in e
          ? (e.rounds as number)
          : 0;

export interface SustainTag {
    casterId: string;
    castId: string;
}

export interface BeginSustainInput {
    params: CastSpellParams;
    flow: ActionFlow;
    spell: ChosenSpell;
    casterId: string;
    cn?: number;
}

export function beginSustain({
    params,
    flow,
    spell,
    casterId,
    cn,
}: BeginSustainInput): { castId: string; tag?: SustainTag } {
    const { sustain } = ruleSystemOf(params.rules).magic;

    const def = spell.definition;

    const castId = uniqueCastId(
        flow.ps,
        params.map,
        casterId,
        spell.id,
        params.currentRound
    );

    if (!sustain.holds(params.rules, def)) return { castId };

    const zoneRounds =
        def.targeting.kind === 'template'
            ? (def.targeting.zone?.rounds ?? 0)
            : 0;

    const rounds = Math.max(zoneRounds, ...def.effects.map(effectRounds));

    const begun = sustain.begin(flow.ps, {
        casterId,
        castId,
        spellName: spell.name,
        rounds: rounds || DEFAULT_CONCENTRATION_ROUNDS,
        round: params.currentRound,
        cn,
    });

    flow.ps = begun.participants;
    flow.messages.push(...begun.messages);

    return { castId, tag: { casterId, castId } };
}
