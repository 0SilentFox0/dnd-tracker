import type { CounterOffer, InterruptSpell } from './types';

import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import { poolLeft } from '@/lib/utils/abilities/engine/core/run/usage';
import { reactionsOf } from '@/lib/utils/battle/actions/access';
import { cellsOf, footprintDistance, isOnMap } from '@/lib/utils/battle/grid';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { wallsAllowSight } from '@/lib/utils/battle/grid/reach/sight';
import {
    controlledByDm,
    type DmIds,
} from '@/lib/utils/battle/participant/control/control-ownership';
import {
    castChoice,
    isFree,
    type PricedSpell,
} from '@/lib/utils/battle/spell/pay/choice';
import { ownPayOf } from '@/lib/utils/battle/spell/pay/own-pay';
import {
    isFallbackHealth,
    layerOf,
    payOptions,
} from '@/lib/utils/battle/spell/pay/reader';
import { isGrantLive } from '@/lib/utils/battle/spell/source/inline-grant';
import { resolveChosenSlot } from '@/lib/utils/battle/spell/source/slot';
import type { Ruleset } from '@/lib/utils/rules';
import { slotRestoreOrder } from '@/lib/utils/spells/slot-keys';
import type { BattleParticipant, SpellGrant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export interface CounterReactorsArgs {
    caster: BattleParticipant;
    castSpell: {
        level: number;
        components?: { v: boolean; s: boolean; m: boolean };
    };
    participants: BattleParticipant[];
    interruptSpells: InterruptSpell[];
    rules: Ruleset;
    map: BattleMapConfig | null | undefined;
    round: number;
    dmUserIds?: DmIds;
}

const hasComponents = (c: CounterReactorsArgs['castSpell']['components']) =>
    !c || c.v || c.s || c.m;

export function slotLevelsFor(
    p: BattleParticipant,
    spell: PricedSpell,
    rules: Ruleset
): number[] {
    const slots = p.spellcasting?.spellSlots ?? {};

    const levels =
        layerOf(p) && !ownPayOf(rules, spell)
            ? payOptions(rules, p, spell).flatMap((o) =>
                  isFallbackHealth(p, o.key) ? [] : [o.castLevel]
              )
            : slotRestoreOrder(slots).flatMap((key) => {
                  const chosen = resolveChosenSlot(p, spell.level, key);

                  return chosen.ok ? [chosen.castLevel] : [];
              });

    return [...new Set(levels)].sort((a, b) => a - b);
}

export function usableGrant(
    p: BattleParticipant,
    spell: { id: string; level: number },
    ctx: {
        round: number;
        participants: BattleParticipant[];
        rules: Ruleset;
    }
): SpellGrant | undefined {
    return (p.spellcasting.grants ?? []).find(
        (g) =>
            g.spellId === spell.id &&
            !g.inline &&
            !g.legendaryOnly &&
            (g.castLevel === undefined || g.castLevel >= spell.level) &&
            (!g.pool || (poolLeft(p, g.pool) ?? -1) >= (g.cost ?? 1)) &&
            isGrantLive(g, ctx.round, ctx.participants, ctx.rules)
    );
}

function offerFor(
    p: BattleParticipant,
    spell: InterruptSpell,
    args: CounterReactorsArgs
): CounterOffer | null {
    const base = {
        reactorId: p.basicInfo.id,
        spellId: spell.id,
        dm: controlledByDm(p, args.dmUserIds ?? null),
    };

    const hasGrant = (p.spellcasting.grants ?? []).some(
        (g) => g.spellId === spell.id && !g.inline
    );

    if (hasGrant) {
        const grant = usableGrant(p, spell, args);

        return grant
            ? {
                  ...base,
                  ...(grant.key && { grantKey: grant.key }),
                  slotLevels: [],
              }
            : null;
    }

    if (!p.spellcasting.knownSpells.includes(spell.id)) return null;

    // a free cast costs a campaign payment nothing, so it needs no level of it
    const layer = ownPayOf(args.rules, spell) ? undefined : layerOf(p);

    if (layer && isFree(layer, castChoice(args.rules, spell)))
        return { ...base, slotLevels: [] };

    const slotLevels = slotLevelsFor(p, spell, args.rules);

    return slotLevels.length > 0 ? { ...base, slotLevels } : null;
}

export function counterReactors(args: CounterReactorsArgs): CounterOffer[] {
    const { caster, castSpell, participants, interruptSpells, rules, map } =
        args;

    // Monster actions are level-0 rows without component flags; real cantrips always carry them
    const pseudoCast = castSpell.level === 0 && !castSpell.components;

    if (
        pseudoCast ||
        !hasComponents(castSpell.components) ||
        interruptSpells.length === 0
    )
        return [];

    const blocker = reactionsOf(rules).blocker;

    const grid = gridOf(map);

    return participants.flatMap((p) => {
        if (
            p.basicInfo.side === caster.basicInfo.side ||
            !isActive(p) ||
            blocker(p, rules) !== null ||
            (map && !wallsAllowSight(map, p, caster, cellFeetOf(rules)))
        )
            return [];

        for (const spell of interruptSpells) {
            if (
                map &&
                isOnMap(p) &&
                isOnMap(caster) &&
                footprintDistance(
                    cellsOf(p, grid),
                    cellsOf(caster, grid),
                    grid
                ) *
                    cellFeetOf(rules) >
                    spell.range
            )
                continue;

            const offer = offerFor(p, spell, args);

            if (offer) return [offer];
        }

        return [];
    });
}
