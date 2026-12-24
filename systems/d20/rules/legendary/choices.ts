import {
    legendaryAbilities,
    legendaryBlocker,
    legendaryCostOf,
} from './options';

import { textRef } from '@/lib/i18n/text-ref';
import { isAttackable } from '@/lib/utils/abilities/engine/core/participants';
import {
    cooldownLeft,
    withinCountLimits,
} from '@/lib/utils/abilities/engine/core/usage';
import {
    legendaryKindOf,
    sceneActionsOf,
} from '@/lib/utils/battle/actions/access';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { abilityMaxTargets } from '@/lib/utils/battle/validation/ability-targets';
import {
    bonusTargetCandidates,
    needsBonusTarget,
} from '@/lib/utils/battle/view';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleScene } from '@/types/api';
import type { BattleParticipant, LegendaryOption } from '@/types/battle';
import type { LogLine } from '@/types/text';

export interface LegendaryChoice {
    id: string;
    kind: 'attack' | LegendaryOption['kind'];
    label: string;
    cost: number;
    spellId?: string;
    attackIndex?: number;
    abilityKey?: string;
    needsTarget: boolean;
    maxTargets: number;
    candidates: BattleParticipant[];
    blocked: LogLine | null;
}

export interface LegendaryChoicesInput {
    participant: BattleParticipant;
    current: BattleParticipant | undefined;
    battle: Pick<
        BattleScene,
        'initiativeOrder' | 'map' | 'currentRound' | 'rules'
    >;
    spellName(id: string): string | undefined;
}

type Sides = Record<'allies' | 'enemies', BattleParticipant[]>;

const sidesOf = ({ participant, battle }: LegendaryChoicesInput): Sides => {
    const field = (battle.initiativeOrder ?? []).filter(
        (p) => !p.battleData.reserved
    );

    return {
        allies: field.filter((p) => !isHostile(battle.map, participant, p)),
        enemies: field.filter((p) => isHostile(battle.map, participant, p)),
    };
};

const attackChoices = (
    { participant, current }: LegendaryChoicesInput,
    { enemies }: Sides
): LegendaryChoice[] =>
    participant.battleData.attacks.flatMap((a, i): LegendaryChoice[] =>
        a.hand === 'off'
            ? []
            : [
                  {
                      id: `attack:${i}`,
                      kind: 'attack',
                      label: a.name,
                      cost: 1,
                      attackIndex: i,
                      needsTarget: true,
                      maxTargets: 1,
                      candidates: enemies.filter(isAttackable),
                      blocked: legendaryBlocker(participant, current, 1),
                  },
              ]
    );

const labelOf = (
    a: ResolvedAbility,
    spellName: LegendaryChoicesInput['spellName']
): string => {
    if (!a.perform) return a.name;

    const performed =
        a.perform.kind === 'attack'
            ? a.perform.attack
            : (spellName(a.perform.spellId) ?? a.perform.spellId);

    return `${a.name} → ${performed}`;
};

const hasAttack = (p: BattleParticipant, name: string) =>
    p.battleData.attacks.some(
        (a) => a.name.toLocaleLowerCase() === name.toLocaleLowerCase()
    );

function blockedBy(
    { participant, current, battle }: LegendaryChoicesInput,
    a: ResolvedAbility
): LogLine | null {
    const round = battle.currentRound;

    const refusal =
        legendaryKindOf(a) === 'ability'
            ? legendaryBlocker(participant, current, legendaryCostOf(a))
            : sceneActionsOf(battle.rules).blocker(participant, round, a.key);

    if (refusal) return refusal;

    if (!withinCountLimits(participant, a))
        return textRef('battleD20.legendary.reject.limitReached');

    const rounds = cooldownLeft(participant, a, round);

    if (rounds > 0)
        return textRef('battleD20.legendary.reject.cooldown', { rounds });

    return a.perform?.kind === 'attack' &&
        !hasAttack(participant, a.perform.attack)
        ? textRef('battleD20.legendary.reject.attackMissing')
        : null;
}

function targeting(
    { participant, battle }: LegendaryChoicesInput,
    { allies, enemies }: Sides,
    a: ResolvedAbility
): Pick<LegendaryChoice, 'needsTarget' | 'maxTargets' | 'candidates'> {
    if (a.perform?.kind === 'attack')
        return {
            needsTarget: true,
            maxTargets: 1,
            candidates: enemies.filter(isAttackable),
        };

    return {
        needsTarget: a.perform?.kind !== 'spell' && needsBonusTarget(a),
        maxTargets: abilityMaxTargets(a),
        candidates: bonusTargetCandidates(
            a,
            allies,
            enemies,
            participant,
            battle.map
        ),
    };
}

/** The attacks, the legendary abilities and the scene actions of a module (a lair), each with the reason it is closed */
export function legendaryChoices(
    input: LegendaryChoicesInput
): LegendaryChoice[] {
    const { participant, battle, spellName } = input;

    const sides = sidesOf(input);

    const abilities = [
        ...legendaryAbilities(participant),
        ...sceneActionsOf(battle.rules).abilities(participant),
    ];

    return [
        ...attackChoices(input, sides),
        ...abilities.map((a) => ({
            id: `ability:${a.key}`,
            kind: legendaryKindOf(a),
            label: labelOf(a, spellName),
            cost: legendaryCostOf(a),
            abilityKey: a.key,
            ...(a.perform?.kind === 'spell' && { spellId: a.perform.spellId }),
            ...targeting(input, sides, a),
            blocked: blockedBy(input, a),
        })),
    ];
}

export const legendaryOptionOf = (
    choice: LegendaryChoice,
    targets: string[]
): LegendaryOption =>
    choice.kind === 'attack'
        ? {
              kind: 'attack',
              attackIndex: choice.attackIndex ?? 0,
              targetId: targets[0] ?? '',
          }
        : {
              kind: choice.kind,
              abilityKey: choice.abilityKey ?? '',
              ...(targets.length > 0 && { targetIds: targets }),
          };
