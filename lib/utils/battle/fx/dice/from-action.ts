import { MAX_INITIATIVE_DICE, MAX_SAVES_SHOWN } from './layout';
import type { DieFx } from './types';

import { ruleSystemByKey } from '@/lib/utils/rules/systems';
import { moduleVocab } from '@/lib/utils/rules/systems/vocab';
import type { BattleAction, DiceRollGroup } from '@/types/battle-actions';

export interface DiceThrowSpec {
    seed: number;
    groups: DieFx[][];
}

const toDie = (group: DiceRollGroup) => {
    const pick = group.dice.some((d) => d.chosen);

    return group.dice.map((d) => ({
        sides: d.sides,
        value: d.value,
        rollerId: group.rollerId,
        ...(d.chosen && { chosen: true }),
        ...(pick && !d.chosen && { dropped: true }),
    }));
};

type RollKind = DiceRollGroup['kind'];

const CORE_PHASES: RollKind[] = ['attack', 'save', 'damage', 'heal', 'initiative'];

const PHASES: RollKind[][] = CORE_PHASES.flatMap((kind) => [
    [kind],
    ...moduleVocab('rollKinds')
        .filter((r) => r.after === kind)
        .map((r) => [r.id as RollKind]),
]);

const PERCENTILE_SEED_BASE = 1_000_003;

export function diceThrowsOf(action: BattleAction): DiceThrowSpec[] {
    const rolls = action.actionDetails.diceRolls;

    if (action.isCancelled) return [];

    const { system } = action.actionDetails;

    const systemDice = system
        ? (ruleSystemByKey(system.key)?.combat.details?.diceFx(system) ?? [])
        : [];

    const percentileThrow: DiceThrowSpec[] = systemDice.length
        ? [
              {
                  seed: PERCENTILE_SEED_BASE + action.actionIndex,
                  groups: [
                      systemDice.map((d) => ({
                          ...d,
                          rollerId: action.actorId,
                      })),
                  ],
              },
          ]
        : [];

    if (!rolls?.length) return percentileThrow;

    return [
        ...percentileThrow,
        ...PHASES.flatMap((kinds, phase) => {
            const own = rolls.filter((g) => kinds.includes(g.kind));

            if (!own.length) return [];

            const pooled = (cap: number) => [own.flatMap(toDie).slice(0, cap)];

            const groups = kinds.includes('save')
                ? [own.slice(0, MAX_SAVES_SHOWN).flatMap(toDie)]
                : kinds.includes('initiative')
                  ? pooled(MAX_INITIATIVE_DICE)
                  : own.map(toDie);

            return [
                { seed: action.actionIndex * PHASES.length + phase, groups },
            ];
        }),
    ];
}
