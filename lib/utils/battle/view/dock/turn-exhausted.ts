import { canCastBonusSpell } from './hero';
import {
    type TileCosts,
    tileCosts,
    type TileScene,
    type TurnSpell,
} from './tile-economy';

import { actionsOf } from '@/lib/utils/battle/actions/access';
import { canAttackFromPool } from '@/lib/utils/battle/attack/attacks-left';
import { canSecondaryAttack } from '@/lib/utils/battle/attack/secondary-attack';
import { canPay } from '@/lib/utils/battle/economy/access';
import { GEAR_COST } from '@/lib/utils/battle/economy/costs';
import { reachableMovement } from '@/lib/utils/battle/economy/move';
import { priceOf } from '@/lib/utils/battle/economy/price';
import { actionRulesOf } from '@/lib/utils/battle/economy/rules';
import { MOVE_EPS } from '@/lib/utils/battle/grid/movement/path-square';
import { readyAbilities } from '@/lib/utils/battle/participant/ability-block';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

interface TurnOptions {
    canReturn?: boolean;
    coreActions?: boolean;
    bonusAction?: boolean;
    round?: number;
    movementLeft?: number | null;
    /** every known spell; only action budgets ask for them */
    spells?: TurnSpell[];
    map?: TileScene['map'];
}

const canWalk = (
    p: BattleParticipant,
    rules: Ruleset,
    movementLeft: number | null
): boolean =>
    !!p.battleData.position &&
    (movementLeft ?? reachableMovement(p, rules)) >= 1 - MOVE_EPS;

/** With budgets the turn is over when nothing more can be bought */
function nothingToBuy(
    p: BattleParticipant,
    rules: Ruleset,
    { tiles, spells }: { tiles: TileCosts; spells: TurnSpell[] },
    coreActions: boolean
): boolean {
    const section = actionRulesOf(rules);

    // free gear would hold the turn open for ever
    const gear =
        !tiles.gear.blocked &&
        !!section &&
        priceOf(GEAR_COST, section).amount > 0;

    // the tile stays on with nothing known, the turn does not wait for it
    const magic =
        !tiles.magic.blocked && spells.some((s) => s.cost !== 'reaction');

    const actions = actionsOf(rules);

    // a free act would hold the turn open for ever
    const open = (key: string): boolean => {
        const cost = actions.price(key, p, []);

        return (
            !!cost &&
            !!section &&
            priceOf(cost, section).amount > 0 &&
            canPay(p, cost, rules)
        );
    };

    const core =
        coreActions &&
        (actions.canStandUp(p, rules) ||
            Object.keys(actions.catalog).some(open));

    return (
        tiles.attack.blocked &&
        !magic &&
        tiles.ability.blocked &&
        tiles.bonus.blocked &&
        !gear &&
        !core
    );
}

export function turnExhausted(
    p: BattleParticipant,
    bonusSpells: TurnSpell[],
    rules: Ruleset,
    {
        canReturn = false,
        coreActions = false,
        bonusAction = true,
        round = 0,
        movementLeft = null,
        spells = bonusSpells,
        map,
    }: TurnOptions = {}
): boolean {
    const tiles = tileCosts(p, {
        rules,
        spells,
        round,
        map,
        bonusAction,
    });

    if (tiles)
        return (
            !canReturn &&
            !canWalk(p, rules, movementLeft) &&
            nothingToBuy(p, rules, { tiles, spells }, coreActions)
        );

    const bonusLeft =
        bonusAction && readyAbilities(p, 'bonusAction', round, rules).length > 0;

    return (
        !canPay(p, { kind: 'main' }, rules) &&
        !canAttackFromPool(p) &&
        !readyAbilities(p, 'action', round, rules).length &&
        !bonusLeft &&
        !(bonusAction && canSecondaryAttack(p, rules)) &&
        !(bonusAction && canCastBonusSpell(p, bonusSpells, rules)) &&
        !canReturn &&
        !canWalk(p, rules, movementLeft) &&
        !(coreActions && actionsOf(rules).canStandUp(p, rules))
    );
}
