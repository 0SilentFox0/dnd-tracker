import { isOutOfFight } from '../combat/critical';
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
import { conditionLocked, withConditionRule } from './condition-rules';
import { guardCondition, resoluteKeepsMomentum } from './guard';
import { conditionLevel } from './levels';

import { CombatStatus, EffectMarker } from '@/lib/constants/battle';
import {
    dynamicTextRef,
    findFlags,
    PERMANENT_ROUNDS,
    removeEffects,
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

const labelKey = (key: WfrpConditionKey) =>
    `battleWfrp.conditions.${key}.label`;

function withConditionEffect(
    current: BattleParticipant,
    p: BattleParticipant,
    input: SystemConditionApply & {
        key: WfrpConditionKey;
        edition?: Pick<EditionProfile, 'conditionModel'>;
        breakOnDamage?: true;
    },
    {
        effectKey,
        levels,
        rounds,
        halvesMove,
        markers,
        stackable,
    }: {
        effectKey: string;
        stackable: boolean;
        levels: number;
        rounds: number | undefined;
        halvesMove: boolean;
        markers: readonly string[];
    }
): BattleParticipant {
    const { key } = input;

    const upserted = upsertLabeled(
        current,
        {
            timedKey: effectKey,
            name: effectKey,
            label: dynamicTextRef(labelKey(key)),
            type: 'condition',
            rounds: rounds ?? PERMANENT_ROUNDS,
            permanent: !rounds,
            stackable,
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

export function applyWfrpConditionTo(
    p: BattleParticipant,
    input: SystemConditionApply & {
        key: WfrpConditionKey;
        edition?: Pick<EditionProfile, 'conditionModel'>;
        /** Unconscious as a mere state: the fighter stays in the fight (a sleep spell) */
        asleep?: true;
        breakOnDamage?: true;
    }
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

    const def = WFRP_CONDITION_REGISTRY[key];

    const effectKey = wfrpConditionEffectKey(key);

    const halvesMove =
        key === 'stunned' && input.edition?.conditionModel === 'sl';

    const markers = halvesMove ? [] : def.markers;

    const levels = def.leveled
        ? Math.min(
              Math.max(guard.levels, 1),
              def.leveled.max - conditionLevel(p, key)
          )
        : 1;

    const rounds = UNTIMED_CONDITIONS.has(key)
        ? undefined
        : (input.rounds ?? def.rounds);

    const message = textRef('battleWfrp.log.applied', {
        target: p.basicInfo.name,
        condition: dynamicTextRef(labelKey(key)),
        level: levels,
        source: input.sourceName,
    });

    let next = p;

    if (key === 'entangled' && conditionLevel(p, key) === 0)
        next = withWfrpState(next, { entangledStrength: input.strength });
    else if (key === 'entangled' && input.strength !== undefined)
        next = withWfrpState(next, {
            entangledStrength: Math.max(
                wfrpState(p).entangledStrength ?? 0,
                input.strength
            ),
        });

    if (!def.leveled || conditionLevel(p, key) < def.leveled.max)
        next = withConditionEffect(next, p, input, {
            effectKey,
            levels,
            rounds,
            halvesMove,
            markers,
            stackable: !!def.leveled,
        });

    if (
        key === 'unconscious' &&
        !input.asleep &&
        next.combatStats.status !== CombatStatus.DEAD
    )
        next = {
            ...next,
            combatStats: {
                ...next.combatStats,
                status: CombatStatus.UNCONSCIOUS,
            },
        };

    const canon = input.edition?.conditionModel === 'sl';

    if (canon && key === 'unconscious')
        next = reduceWfrpCondition(next, 'stunned', 'all').participant;

    const stats = participantStats(next);

    const knockedOut =
        canon &&
        key === 'stunned' &&
        stats !== undefined &&
        conditionLevel(next, 'stunned') > stats.tb;

    if (knockedOut) {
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

/** `by` levels are removed one by one (the book removes one more per SL past the first) */
export function reduceWfrpCondition(
    p: BattleParticipant,
    key: WfrpConditionKey,
    by: number | 'all'
): { participant: BattleParticipant; removed: boolean } {
    if (by === 'all') return reduceOnce(p, key, 'all');

    let result = { participant: p, removed: conditionLevel(p, key) === 0 };

    for (let i = 0; i < Math.max(1, by) && !result.removed; i++)
        result = reduceOnce(result.participant, key, 1);

    return result;
}

function reduceOnce(
    p: BattleParticipant,
    key: WfrpConditionKey,
    by: 1 | 'all'
): { participant: BattleParticipant; removed: boolean } {
    const def = WFRP_CONDITION_REGISTRY[key];

    const effectKey = wfrpConditionEffectKey(key);

    const marker = wfrpConditionMarker(key);

    const own = p.battleData.activeEffects.filter(
        (e) => e.abilityKey === effectKey
    );

    let next = p;

    if (own.length) {
        const newest = own[own.length - 1];

        const value = newest.effects.find((x) => x.type === marker)?.value ?? 1;

        if (by === 'all')
            next = removeEffects(
                p,
                (e) => e.abilityKey === effectKey
            ).participant;
        else if (!def.leveled || value <= 1)
            next = removeEffects(p, (e) => e.id === newest.id).participant;
        else {
            const effects = newest.effects.map((x) =>
                x.type === marker ? { ...x, value: value - 1 } : x
            );

            next = {
                ...p,
                battleData: {
                    ...p.battleData,
                    activeEffects: p.battleData.activeEffects.map((e) =>
                        e.id === newest.id ? { ...e, effects } : e
                    ),
                },
            };
        }
    }

    const removed = conditionLevel(next, key) === 0;

    if (removed) next = withConditionRule(next, key, undefined);

    if (removed && key === 'entangled' && wfrpState(next).entangledStrength)
        next = withWfrpState(next, { entangledStrength: undefined });

    if (
        removed &&
        key === 'unconscious' &&
        next.combatStats.status === CombatStatus.UNCONSCIOUS &&
        next.combatStats.currentHp > 0 &&
        !isOutOfFight(next)
    ) {
        next = {
            ...next,
            combatStats: { ...next.combatStats, status: CombatStatus.ACTIVE },
        };
    }

    return { participant: next, removed };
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

export function reduceWfrpConditionIn(
    ps: BattleParticipant[],
    targetId: string,
    key: string,
    by: 1 | 'all'
): SystemConditionResult & { removed: boolean } {
    const target = ps.find((p) => p.basicInfo.id === targetId);

    if (!target || !isWfrpConditionKey(key) || conditionLocked(target, key))
        return { participants: ps, messages: [], removed: false };

    const { participant, removed } = reduceWfrpCondition(target, key, by);

    const messages = removed
        ? [
              textRef('battleWfrp.log.removed', {
                  target: target.basicInfo.name,
                  condition: dynamicTextRef(labelKey(key)),
              }),
          ]
        : [];

    return {
        participants: ps.map((p) => (p === target ? participant : p)),
        messages,
        removed,
    };
}
