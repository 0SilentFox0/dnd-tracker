import { loseMomentum } from '../combat/momentum';
import { participantStats } from '../combat/participant';
import { editionOf, type EditionProfile } from '../edition';
import { wfrpState, withWfrpState } from '../state';
import {
    conditionDescription,
    isWfrpConditionKey,
    WFRP_CONDITION_REGISTRY,
    wfrpConditionEffectKey,
    type WfrpConditionKey,
    wfrpConditionMarker,
} from './catalog';
import { guardCondition, resoluteKeepsMomentum } from './guard';
import { conditionLevel } from './levels';
import { labelKey, reduceWfrpCondition } from './reduce';

import { CombatStatus, EffectMarker } from '@/lib/constants/battle';
import {
    dynamicTextRef,
    findFlags,
    PERMANENT_ROUNDS,
    textRef,
    upsertLabeled,
} from '@/lib/utils/battle/kit';
import type {
    SystemConditionApply,
    SystemConditionResult,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export const UNTIMED_CONDITIONS: ReadonlySet<WfrpConditionKey> = new Set([
    'unconscious',
]);

type ConditionInput = SystemConditionApply & {
    key: WfrpConditionKey;
    edition?: Pick<EditionProfile, 'conditionModel'>;
    /** Unconscious as a mere state: the fighter stays in the fight (a sleep spell) */
    asleep?: true;
    breakOnDamage?: true;
};

const isCanon = ({ edition }: ConditionInput) =>
    edition?.conditionModel === 'sl';

function withConditionEffect(
    p: BattleParticipant,
    input: ConditionInput,
    levels: number
): BattleParticipant {
    const { key } = input;

    const def = WFRP_CONDITION_REGISTRY[key];

    const effectKey = wfrpConditionEffectKey(key);

    const halvesMove = key === 'stunned' && isCanon(input);

    const markers: readonly string[] = halvesMove ? [] : def.markers;

    const rounds = UNTIMED_CONDITIONS.has(key)
        ? undefined
        : (input.rounds ?? def.rounds);

    const upserted = upsertLabeled(
        p,
        {
            timedKey: effectKey,
            name: effectKey,
            label: dynamicTextRef(labelKey(key)),
            type: 'condition',
            rounds: rounds ?? PERMANENT_ROUNDS,
            permanent: !rounds,
            stackable: !!def.leveled,
            source: input.source,
            ...(halvesMove &&
                conditionLevel(p, key) === 0 && {
                    abilityEffects: [
                        { kind: 'modifyStat', stat: 'speed', percent: -50 },
                    ],
                }),
            effects: [
                { type: wfrpConditionMarker(key), value: levels },
                ...markers.map((m) => ({
                    type: m,
                    value: m === EffectMarker.SKIP_ACTION ? 100 : 1,
                })),
            ],
        },
        input.round
    );

    const description = conditionDescription(key, fullEdition(input));

    return {
        ...upserted,
        battleData: {
            ...upserted.battleData,
            activeEffects: upserted.battleData.activeEffects.map((e) =>
                e.abilityKey === effectKey
                    ? {
                          ...e,
                          description,
                          icon: `ui:${key}`,
                          ...(input.breakOnDamage && {
                              breakOnDamage: true as const,
                          }),
                          ...(input.concealed && {
                              concealed: true as const,
                          }),
                      }
                    : e
            ),
        },
    };
}

const isImmune = (p: BattleParticipant, key: WfrpConditionKey): boolean =>
    findFlags([p], p.basicInfo.id, 'conditionImmunity').some(
        (f) =>
            f.conditions === 'all' ||
            (f.conditions as readonly string[]).includes(key)
    );

const fullEdition = (
    input: Pick<SystemConditionApply, 'rules'> & {
        edition?: Pick<EditionProfile, 'conditionModel'>;
    }
): EditionProfile =>
    input.edition && 'slModel' in input.edition
        ? (input.edition as EditionProfile)
        : editionOf(input.rules);

/** Entangled remembers the strongest hold on the target */
function withHold(
    p: BattleParticipant,
    { key, strength }: ConditionInput
): BattleParticipant {
    if (key !== 'entangled') return p;

    if (conditionLevel(p, key) === 0)
        return withWfrpState(p, { entangledStrength: strength });

    if (strength === undefined) return p;

    return withWfrpState(p, {
        entangledStrength: Math.max(
            wfrpState(p).entangledStrength ?? 0,
            strength
        ),
    });
}

function withKnockout(
    p: BattleParticipant,
    input: ConditionInput
): BattleParticipant {
    if (input.key !== 'unconscious') return p;

    const out =
        input.asleep || p.combatStats.status === CombatStatus.DEAD
            ? p
            : {
                  ...p,
                  combatStats: {
                      ...p.combatStats,
                      status: CombatStatus.UNCONSCIOUS,
                  },
              };

    return isCanon(input)
        ? reduceWfrpCondition(out, 'stunned', 'all').participant
        : out;
}

/** Canon: more Stunned than Toughness Bonus knocks the target out */
function faintsFromStun(p: BattleParticipant, input: ConditionInput): boolean {
    if (!isCanon(input) || input.key !== 'stunned') return false;

    const stats = participantStats(p);

    return stats !== undefined && conditionLevel(p, 'stunned') > stats.tb;
}

export function applyWfrpConditionTo(
    p: BattleParticipant,
    input: ConditionInput
): { participant: BattleParticipant; messages: LogLine[] } {
    const { key } = input;

    if (
        key === 'unconscious' &&
        conditionLevel(p, key) > 0 &&
        p.combatStats.status !== CombatStatus.ACTIVE
    )
        return { participant: p, messages: [] };

    if (isImmune(p, key))
        return {
            participant: p,
            messages: [
                textRef('battleWfrp.log.immune', {
                    target: p.basicInfo.name,
                    condition: dynamicTextRef(labelKey(key)),
                }),
            ],
        };

    const guard = guardCondition(p, {
        key,
        levels: input.levels ?? 1,
        rng: input.rng,
        edition: fullEdition(input),
    });

    if (guard.avoided)
        return { participant: guard.participant, messages: guard.messages };

    p = guard.participant;

    const { leveled } = WFRP_CONDITION_REGISTRY[key];

    const room = leveled ? leveled.max - conditionLevel(p, key) : 1;

    const levels = leveled ? Math.min(Math.max(guard.levels, 1), room) : 1;

    const message = textRef('battleWfrp.log.applied', {
        target: p.basicInfo.name,
        condition: dynamicTextRef(labelKey(key)),
        level: levels,
        source: input.sourceName,
    });

    const held = withHold(p, input);

    const next = withKnockout(
        room > 0 ? withConditionEffect(held, input, levels) : held,
        input
    );

    if (faintsFromStun(next, input)) {
        const faint = applyWfrpConditionTo(next, {
            key: 'unconscious',
            round: input.round,
            sourceName: dynamicTextRef(labelKey(key)),
            edition: input.edition,
        });

        return {
            participant: faint.participant,
            messages: [message, ...faint.messages],
        };
    }

    const resolute = resoluteKeepsMomentum(
        next,
        fullEdition(input),
        input.rng
    );

    return {
        participant: resolute.kept ? next : loseMomentum(next),
        messages: [...guard.messages, message, ...resolute.messages],
    };
}

export function applyWfrpCondition(
    ps: BattleParticipant[],
    targetId: string,
    input: SystemConditionApply
): SystemConditionResult {
    const target = ps.find((p) => p.basicInfo.id === targetId);

    if (!target || !isWfrpConditionKey(input.key))
        return { participants: ps, messages: [] };

    const { participant, messages } = applyWfrpConditionTo(target, {
        ...input,
        key: input.key,
        edition: editionOf(input.rules),
    });

    return {
        participants: ps.map((p) => (p === target ? participant : p)),
        messages,
    };
}
