import { textRef } from '@/lib/i18n/translate/text-ref';
import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import { markKey } from '@/lib/utils/abilities/engine/effects/marks';
import { reactionsOf } from '@/lib/utils/battle/actions/access';
import { type ActionFlow, getP } from '@/lib/utils/battle/common/action-flow';
import { cellsOf, footprintDistance, isOnMap } from '@/lib/utils/battle/grid';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { casterSpellDice } from '@/lib/utils/battle/spell/numbers/caster-dice';
import {
    isGrantLive,
    withInlineDefinition,
} from '@/lib/utils/battle/spell/source/inline-grant';
import { resolveTargeting } from '@/lib/utils/battle/spell/targeting/values';
import type {
    CastSpellParams,
    CastSpellResult,
} from '@/lib/utils/battle/types/spell-process';
import { rollDiceList } from '@/lib/utils/common/dice';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant, SpellGrant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const anchoredOn = (
    target: BattleParticipant,
    holderId: string,
    markId: string
) =>
    target.battleData.activeEffects.some(
        (e) =>
            e.abilityKey === markKey(markId) &&
            e.source?.participantId === holderId
    );

const inRange = (
    grant: SpellGrant,
    target: BattleParticipant,
    attacker: BattleParticipant,
    map: BattleMapConfig | null | undefined,
    rules: Ruleset
) => {
    const targeting = grant.inline?.targeting;

    const resolved = targeting && resolveTargeting(targeting, attacker);

    const range =
        resolved && 'range' in resolved ? resolved.range : undefined;

    if (
        range === undefined ||
        !map ||
        !isOnMap(target) ||
        !isOnMap(attacker)
    )
        return true;

    const grid = gridOf(map);

    return (
        footprintDistance(
            cellsOf(target, grid),
            cellsOf(attacker, grid),
            grid
        ) *
            cellFeetOf(rules) <=
        range
    );
};

export function runAutoReactions(
    flow: ActionFlow,
    {
        attackerId,
        targetId,
        targetHpBefore,
    }: { attackerId: string; targetId: string; targetHpBefore: number },
    cast: (params: CastSpellParams) => CastSpellResult
): void {
    for (const { basicInfo } of flow.ps) {
        const holderId = basicInfo.id;

        const holder = getP(flow, holderId);

        const grant = (holder.spellcasting.grants ?? []).find(
            (g) => g.inline?.auto && g.inline.anchorMarkId
        );

        const attacker = getP(flow, attackerId);

        const target = getP(flow, targetId);

        if (
            !grant?.inline?.anchorMarkId ||
            !isGrantLive(grant, flow.ctx.round, flow.ps, flow.ctx.rules) ||
            !isActive(attacker)
        )
            continue;

        if (targetHpBefore <= 0) continue;

        if (
            grant.inline.auto?.on === 'damageToMarked' &&
            target.combatStats.currentHp >= targetHpBefore
        )
            continue;

        if (
            holderId === attackerId ||
            attacker.basicInfo.side === holder.basicInfo.side
        )
            continue;

        if (
            reactionsOf(flow.ctx.rules).blocker(holder) ||
            !anchoredOn(target, holderId, grant.inline.anchorMarkId) ||
            !inRange(grant, target, attacker, flow.ctx.map, flow.ctx.rules)
        )
            continue;

        const spell = withInlineDefinition(
            {
                id: grant.spellId,
                name:
                    typeof grant.label === 'string'
                        ? grant.label
                        : grant.spellId,
                level: 0,
                groupId: null,
                definition: {
                    dice: 0,
                    cost: 'reaction',
                    targeting: { kind: 'self' },
                    resolution: { kind: 'auto' },
                    effects: [],
                    raceModifiers: [],
                },
            },
            grant
        );

        const dice = casterSpellDice(
            holder,
            {
                dice: grant.inline.dice,
                groupId: null,
                level: 0,
                dieSides: grant.inline.dieSides,
                fixedDice: true,
            },
            flow.ctx.rules
        );

        const diceRolls =
            dice.count > 0
                ? rollDiceList(`${dice.count}d${dice.sides}`, flow.ctx.rng)
                : [];

        const result = cast({
            caster: holder,
            spell,
            targetIds: [attackerId],
            allParticipants: flow.ps,
            currentRound: flow.ctx.round,
            battleId: 'auto-reaction',
            diceRolls,
            dice,
            grant,
            rng: flow.ctx.rng,
            crit: flow.ctx.crit,
            map: flow.ctx.map,
            rules: flow.ctx.rules,
        });

        if (!result.success) continue;

        flow.ps = result.allParticipantsUpdated;
        flow.messages.push(
            textRef('battleLog.spellFx.autoReaction', {
                holder: holder.basicInfo.name,
                spell: spell.name,
                attacker: attacker.basicInfo.name,
            }),
            ...result.messages
        );
    }
}
