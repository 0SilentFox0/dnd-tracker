// The only place the net asks what a client would offer a fighter
import { actionTiles } from '@/components/battle/turn/action-tiles';
import {
    actionEconomyOf,
    actionsOf,
    coreActionsOn,
    reactionBlockerOf,
} from '@/lib/utils/battle/actions/access';
import { canAttackFromPool } from '@/lib/utils/battle/attack/attacks-left';
import { canPay } from '@/lib/utils/battle/economy/access';
import { costBlocked } from '@/lib/utils/battle/flows/spell/grants';
import { checkReturnToStart } from '@/lib/utils/battle/grid';
import { canStartAttack } from '@/lib/utils/battle/interaction/can-start-attack';
import { modeMovementLeft } from '@/lib/utils/battle/modes/engine';
import { readyAbilities } from '@/lib/utils/battle/participant/ability-block';
import { canCastBonusSpell, turnExhausted } from '@/lib/utils/battle/view';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export interface ViewScene {
    participants: BattleParticipant[];
    map: BattleMapConfig | null;
    rules: Ruleset;
    round: number;
}

const COSTS = ['action', 'bonusAction', 'reaction'] as const;

const BONUS_SPELL = { id: 'bonus', level: 0, cost: 'bonusAction' };

function tilesOf(p: BattleParticipant, scene: ViewScene, canReturn: boolean) {
    const { rules, round } = scene;

    const turn = {
        status: {
            actionUsed: !canPay(p, { kind: 'main' }, rules),
            attackLeft: canAttackFromPool(p),
            bonusAvailable: canPay(p, { kind: 'minor' }, rules),
            bonusSpellReady: canCastBonusSpell(p, [BONUS_SPELL], rules),
            skipped: false,
        },
        strikeAndReturn: { available: canReturn, run: () => {} },
        gateResult: null,
    };

    const noop = () => {};

    return actionTiles(
        {
            turn: turn as never,
            pending: false,
            available: {
                magic: true,
                bonus: readyAbilities(p, 'bonusAction', round, rules).length > 0,
                bonusTile: actionEconomyOf(rules).bonusAction,
                ability: readyAbilities(p, 'action', round, rules).length > 0,
                core: coreActionsOn(rules),
                gear: true,
            },
            actions: { attack: noop, magic: noop, bonus: noop },
        },
        ((key: string) => key) as never
    )
        .map((tile) => `${tile.id}${tile.used ? ':used' : ''}`)
        .join(' ');
}

function coreView(p: BattleParticipant, scene: ViewScene) {
    const { participants, map, rules } = scene;

    if (!coreActionsOn(rules)) return null;

    const actions = actionsOf(rules);

    return Object.keys(actions.catalog).map((key) => [
        key,
        actions.available(key as never, p, participants, map, rules),
    ]);
}

export function clientView(p: BattleParticipant, scene: ViewScene) {
    const { participants, map, rules, round } = scene;

    const canReturn =
        !!map &&
        !p.battleData.reserved &&
        checkReturnToStart(map, participants, p, rules).ok;

    return {
        exhausted: turnExhausted(p, [BONUS_SPELL], rules, {
            canReturn,
            coreActions: coreActionsOn(rules),
            bonusAction: actionEconomyOf(rules).bonusAction,
            round,
            movementLeft: modeMovementLeft(map, p),
        }),
        canStartAttack: canStartAttack(p, rules),
        costBlocked: COSTS.map((cost) =>
            costBlocked({
                caster: p,
                spell: { cost },
                definitionCost: cost,
                grants: [],
                grant: undefined,
                free: false,
                bypassCost: false,
                special: false,
                isDM: false,
                isMyTurn: true,
                reactionBlocked: !!reactionBlockerOf(rules, p),
                rules,
            })
        ),
        tiles: tilesOf(p, scene, canReturn),
        core: coreView(p, scene),
    };
}
