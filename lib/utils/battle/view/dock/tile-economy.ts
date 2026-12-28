import { actionPriceText, shortReason } from './action-price';
import { canCastAnySpell, canCastBonusSpell } from './hero';

import { ParticipantSourceType } from '@/lib/constants/battle';
import { canAttackFromPool } from '@/lib/utils/battle/attack/attacks-left';
import { canSecondaryAttack } from '@/lib/utils/battle/attack/secondary-attack';
import { canPay } from '@/lib/utils/battle/economy/access';
import {
    ATTACK_COST,
    costOfAbility,
    costOfControl,
    costOfSpell,
    GEAR_COST,
} from '@/lib/utils/battle/economy/costs';
import { actionRulesOf } from '@/lib/utils/battle/economy/rules';
import type { ActionCost } from '@/lib/utils/battle/economy/types';
import {
    type AbilityUseTrigger,
    readyAbilities,
} from '@/lib/utils/battle/participant/ability-block';
import { movableZonesOf } from '@/lib/utils/battle/spell/zones/movable-zones';
import { usableAbilities } from '@/lib/utils/battle/view/dock/ability-options';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export type TurnSpell = Parameters<typeof canCastBonusSpell>[1][number];

export interface TileCost {
    blocked: boolean;
    price?: LogLine;
    reason?: LogLine;
}

export type TileCosts = Record<
    'attack' | 'magic' | 'ability' | 'bonus' | 'gear',
    TileCost
>;

export interface TileScene {
    rules: Ruleset;
    /** Every spell the participant knows */
    spells: TurnSpell[];
    round: number;
    map?: BattleMapConfig | null;
    bonusAction: boolean;
}

const movable = (
    p: BattleParticipant,
    by: AbilityUseTrigger,
    { map, rules }: TileScene
): boolean =>
    !!map &&
    movableZonesOf(map, p.basicInfo.id, by).length > 0 &&
    canPay(p, costOfControl(by), rules);

function abilityTile(
    p: BattleParticipant,
    trigger: AbilityUseTrigger,
    scene: TileScene
): TileCost {
    const { rules, round } = scene;

    const ready =
        readyAbilities(p, trigger, round, rules).length > 0 ||
        movable(p, trigger, scene);

    return {
        blocked: !ready,
        reason: ready
            ? undefined
            : shortReason(
                  p,
                  usableAbilities(p, trigger, round).map(costOfAbility),
                  rules
              ),
    };
}

/** A reaction spell is no part of the turn */
function magicTile(p: BattleParticipant, scene: TileScene): TileCost {
    const { rules, spells } = scene;

    const own = spells.filter((s) => s.cost !== 'reaction');

    const costs: ActionCost[] = own.length
        ? own.map(costOfSpell)
        : [{ kind: 'main', use: 'spell' }];

    const ready = own.length
        ? own.some(
              (s) =>
                  canPay(p, costOfSpell(s), rules) &&
                  canCastAnySpell(p, [s], rules)
          )
        : canPay(p, costs[0], rules);

    return {
        blocked: !ready,
        reason: ready ? undefined : shortReason(p, costs, rules),
    };
}

/** What the turn can still buy, tile by tile; undefined when the turn is the system's own */
export function tileCosts(
    p: BattleParticipant,
    scene: TileScene
): TileCosts | undefined {
    const { rules, spells, bonusAction } = scene;

    if (!actionRulesOf(rules)) return undefined;

    const attack = canPay(p, ATTACK_COST, rules) || canAttackFromPool(p);

    const bonus = abilityTile(p, 'bonusAction', scene);

    const gear =
        bonusAction &&
        p.basicInfo.sourceType === ParticipantSourceType.CHARACTER &&
        canPay(p, GEAR_COST, rules);

    return {
        attack: {
            blocked: !attack,
            price: actionPriceText(ATTACK_COST, rules),
            reason: attack
                ? undefined
                : shortReason(p, [ATTACK_COST], rules),
        },
        magic: magicTile(p, scene),
        ability: abilityTile(p, 'action', scene),
        bonus:
            bonus.blocked &&
            !(bonusAction && canSecondaryAttack(p, rules)) &&
            !(bonusAction && canCastBonusSpell(p, spells, rules))
                ? bonus
                : { blocked: false },
        gear: {
            blocked: !gear,
            price: actionPriceText(GEAR_COST, rules),
            reason: shortReason(p, [GEAR_COST], rules),
        },
    };
}
