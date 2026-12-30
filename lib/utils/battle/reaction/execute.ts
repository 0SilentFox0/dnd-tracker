import type {
    ChosenReaction,
    ReactionApplied,
    ReactionOffer,
    ReactionOption,
    ReactionTriggerInfo,
} from './types';

import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    isActive,
    resolvedAbilitiesOf,
} from '@/lib/utils/abilities/engine/core/participants';
import { runAbilityList } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { reactionsOf } from '@/lib/utils/battle/actions/access';
import {
    type ActionFlow,
    put,
    settleDowned,
} from '@/lib/utils/battle/common/action-flow';
import type { CritPicker } from '@/lib/utils/battle/crit-choice/types';
import { spendOwnAction } from '@/lib/utils/battle/economy/access';
import { spendKeepingNew } from '@/lib/utils/battle/participant/own-action';
import { castSpell } from '@/lib/utils/battle/spell/cast';
import { casterSpellDice } from '@/lib/utils/battle/spell/numbers/caster-dice';
import { castResourceOf } from '@/lib/utils/battle/spell/pay/resource';
import { layerRollDue } from '@/lib/utils/battle/spell/pay/roll';
import { recordSpellUse } from '@/lib/utils/battle/spell/source/limits';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { rollDiceList } from '@/lib/utils/common/dice';
import type { StaticEffect } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

/** Inline reaction casts and abilities never open a nested reaction window */
export function withoutReaction(
    crit: CritPicker | undefined
): CritPicker | undefined {
    if (!crit) return undefined;

    return Object.assign((i: Parameters<CritPicker>[0]) => crit(i), {
        rider: crit.rider,
        negate: crit.negate,
    });
}

interface Args {
    info: ReactionTriggerInfo;
    spells: ReadonlyMap<string, CastableSpell>;
}

const markReacted = (flow: ActionFlow, reactor: BattleParticipant): void => {
    const p = findParticipant(flow.ps, reactor.basicInfo.id);

    if (p)
        put(
            flow,
            spendKeepingNew(
                p,
                (x) => spendOwnAction(x, { kind: 'reaction' }, flow.ctx.rules),
                reactor.battleData.activeEffects
            )
        );
};

function runAbilityOption(
    flow: ActionFlow,
    reactor: BattleParticipant,
    option: ReactionOption,
    info: ReactionTriggerInfo,
    modifiers: Record<string, StaticEffect[]>
): boolean {
    const ability = resolvedAbilitiesOf(reactor).find(
        (a) => a.key === option.abilityKey
    );

    if (!ability || ability.trigger?.event !== 'reaction') return false;

    const r = runAbilityList(
        flow.ps,
        reactor.basicInfo.id,
        [ability],
        {
            type: 'reaction',
            on: info.on,
            reactorId: reactor.basicInfo.id,
            actorId: info.attackerId,
            targetId: info.targetId,
            attackKind: info.attackKind,
            damage: info.damage,
        },
        {
            ...flow.ctx,
            depth: (flow.ctx.depth ?? 0) + 1,
            crit: withoutReaction(flow.ctx.crit),
        }
    );

    if (r.fired.length === 0) return false;

    flow.ps = r.participants;
    flow.messages.push(...r.messages);
    flow.summons.push(...r.summons);

    for (const [id, list] of Object.entries(r.actionModifiers))
        modifiers[id] = [...(modifiers[id] ?? []), ...list];

    markReacted(flow, reactor);

    flow.messages.push(
        textRef('battleLog.reaction.ability', {
            reactor: reactor.basicInfo.name,
            ability: ability.name,
        })
    );

    for (const d of r.downed ?? []) settleDowned(flow, d.victimId, d.actorId);

    return true;
}

function castTargetId(
    spell: CastableSpell,
    reactor: BattleParticipant,
    info: ReactionTriggerInfo
): string {
    const on = spell.definition.casting?.reactionOn;

    if (spell.definition.targeting.kind === 'self') return reactor.basicInfo.id;

    return info.on === 'hitAgainst' && on?.whose === 'ally'
        ? info.targetId
        : info.attackerId;
}

function runSpellOption(
    flow: ActionFlow,
    reactor: BattleParticipant,
    option: ReactionOption,
    chosen: ChosenReaction,
    { info, spells }: Args
): boolean {
    const spell = option.spellId ? spells.get(option.spellId) : undefined;

    if (!spell) return false;

    let slotKey: string | undefined;

    let castLevel: number | undefined;

    if (option.slotLevels.length > 0) {
        const level =
            chosen.slotLevel !== undefined &&
            option.slotLevels.includes(chosen.slotLevel)
                ? chosen.slotLevel
                : option.slotLevels[0];

        slotKey = castResourceOf(flow.ctx.rules, reactor, spell)?.slotKeyFor(
            reactor,
            level
        );

        if (!slotKey) return false;

        castLevel = level;
    }

    const grant =
        option.grantKey !== undefined ||
        (option.slotLevels.length === 0 && spell.level > 0)
            ? (reactor.spellcasting.grants ?? []).find(
                  (g) =>
                      g.spellId === spell.id &&
                      !g.inline &&
                      (option.grantKey === undefined ||
                          g.key === option.grantKey)
              )
            : undefined;

    const def = spell.definition;

    const dice = casterSpellDice(
        reactor,
        {
            dice: def.dice,
            groupId: spell.groupId,
            level: spell.level,
            dieSides: def.dieSides,
            upcastDice: def.upcastDice,
            fixedDice: def.fixedDice,
        },
        flow.ctx.rules,
        castLevel
    );

    const diceRolls =
        dice.count > 0
            ? rollDiceList(`${dice.count}d${dice.sides}`, flow.ctx.rng)
            : [];

    const result = castSpell({
        caster: reactor,
        spell,
        targetIds: [castTargetId(spell, reactor, info)],
        allParticipants: flow.ps,
        currentRound: flow.ctx.round,
        battleId: 'reaction',
        diceRolls,
        dice,
        slotKey,
        castLevel,
        grant,
        // a reaction has no window to enter the campaign's roll in
        ...(layerRollDue(flow.ctx.rules, reactor, castLevel ?? spell.level, {
            grant,
        }) && { castTest: { serverRoll: true as const } }),
        rng: flow.ctx.rng,
        crit: withoutReaction(flow.ctx.crit),
        map: flow.ctx.map,
        rules: flow.ctx.rules,
    });

    if (!result.success) return false;

    flow.ps = result.allParticipantsUpdated.map((p) =>
        p.basicInfo.id === reactor.basicInfo.id
            ? recordSpellUse(
                  p,
                  spell.id,
                  def.casting?.limits,
                  flow.ctx.round,
                  spell.name
              )
            : p
    );
    flow.summons.push(...result.summons);
    flow.messages.push(
        textRef('battleLog.reaction.cast', {
            reactor: reactor.basicInfo.name,
            spell: spell.name,
        }),
        ...result.messages
    );

    return true;
}

/** Runs the chosen reactions in offer (initiative) order; a reactor that lost the right meanwhile is skipped silently */
export function executeReactions(
    flow: ActionFlow,
    args: Args & {
        offers: ReactionOffer[];
        chosen: ChosenReaction[];
    }
): ReactionApplied {
    const reacted: string[] = [];

    const modifiers: Record<string, StaticEffect[]> = {};

    const blocker = reactionsOf(flow.ctx.rules).blocker;

    for (const offer of args.offers) {
        const chosen = args.chosen.find((c) => c.reactorId === offer.reactorId);

        const reactor = findParticipant(flow.ps, offer.reactorId);

        if (
            !chosen ||
            !reactor ||
            !isActive(reactor) ||
            blocker(reactor, flow.ctx.rules)
        )
            continue;

        const option = offer.options.find((o) => o.id === chosen.optionId);

        if (!option) continue;

        const ok =
            option.kind === 'ability'
                ? runAbilityOption(flow, reactor, option, args.info, modifiers)
                : runSpellOption(flow, reactor, option, chosen, args);

        if (ok) reacted.push(offer.reactorId);
    }

    return { reacted, modifiers };
}
