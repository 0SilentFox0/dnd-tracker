import { MAX_DURATION_ROUNDS } from '@/lib/constants/duration';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { roundsValue } from '@/lib/utils/abilities/engine/core/formula/duration';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import type { Rounds } from '@/lib/utils/abilities/schema';
import { areaRadiusCells, feetToCells } from '@/lib/utils/battle/grid/areas/template';
import { footprintDistance, gridOf } from '@/lib/utils/battle/grid/geometry';
import { cellsOf } from '@/lib/utils/battle/grid/occupancy';
import type { ChosenSpell } from '@/lib/utils/battle/spell/cast/state';
import {
    extendedRangeFeet,
    TOUCH_FEET,
} from '@/lib/utils/battle/spell/numbers/attack-type';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { CastExtension } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

type ChosenEffect = ChosenSpell['definition']['effects'][number];

const scaled = (rounds: number, mul: number, add: number) =>
    Math.min(MAX_DURATION_ROUNDS, Math.round(rounds * mul) + add);

function withDuration(
    e: ChosenEffect,
    mul: number,
    add: number,
    caster: BattleParticipant
): ChosenEffect {
    if ('duration' in e) {
        const own = e.duration as { rounds?: Rounds } | undefined;

        if (own?.rounds)
            return {
                ...e,
                duration: {
                    ...own,
                    rounds: scaled(roundsValue(own.rounds, caster), mul, add),
                },
            } as typeof e;
    }

    return 'rounds' in e && typeof e.rounds === 'number' && e.rounds > 0
        ? ({ ...e, rounds: scaled(e.rounds, mul, add) } as typeof e)
        : e;
}

export interface ExtensionContext {
    caster: BattleParticipant;
    participants: BattleParticipant[];
    rules: Ruleset;
    aim?: GridPoint;
    map?: BattleMapConfig | null;
}

export interface AppliedExtension {
    spell: ChosenSpell;
    targetIds: string[];
    messages: LogLine[];
    /** Set only when targets were dropped */
    dropped?: boolean;
}

/** Cuts a cast back to what its roll paid for: the requested spread was validated against the declared extension */
export function applyCastExtension(
    spell: ChosenSpell,
    targetIds: string[],
    declared: CastExtension | undefined,
    actual: CastExtension | undefined,
    ctx: ExtensionContext
): AppliedExtension {
    if (!actual) return { spell, targetIds, messages: [] };

    const def = spell.definition;

    const mul = actual.durationMul ?? 1;

    const add = actual.durationAddRounds ?? 0;

    const next =
        mul > 1 || add > 0
            ? {
                  ...spell,
                  definition: {
                      ...def,
                      effects: def.effects.map((e) => withDuration(e, mul, add, ctx.caster)),
                  },
              }
            : spell;

    if (!declared) return { spell: next, targetIds, messages: [] };

    const t = def.targeting;

    const base = 'maxTargets' in t ? t.maxTargets : 1;

    const capped =
        t.kind === 'ally' ||
        t.kind === 'enemy' ||
        t.kind === 'area' ||
        t.kind === 'template'
            ? (declared.extraTargets ?? 0) > (actual.extraTargets ?? 0)
                ? base + (actual.extraTargets ?? 0)
                : Infinity
            : Infinity;

    const reach =
        'range' in t &&
        typeof t.range === 'number' &&
        (((declared.rangeMul ?? 1) > (actual.rangeMul ?? 1) &&
            t.range > TOUCH_FEET) ||
            (declared.rangeAddFt ?? 0) > (actual.rangeAddFt ?? 0))
            ? feetToCells(extendedRangeFeet(t.range, actual), ctx.rules)
            : undefined;

    const radius =
        t.kind === 'template' &&
        t.shape === 'circle' &&
        ctx.aim &&
        (declared.areaMul ?? 1) > (actual.areaMul ?? 1)
            ? t.exact
                ? feetToCells(t.size * (actual.areaMul ?? 1), ctx.rules)
                : areaRadiusCells(t.size * (actual.areaMul ?? 1))
            : undefined;

    const grid = gridOf(ctx.map);

    const inReach = (p: BattleParticipant) =>
        p.battleData.position === undefined ||
        ((reach === undefined ||
            footprintDistance(
                cellsOf(ctx.caster, grid),
                cellsOf(p, grid),
                grid
            ) <= reach) &&
            (radius === undefined ||
                !ctx.aim ||
                footprintDistance([ctx.aim], cellsOf(p, grid), grid) <=
                    radius));

    const kept: string[] = [];

    const messages: LogLine[] = [];

    for (const id of targetIds) {
        const p = findParticipant(ctx.participants, id);

        if (kept.length < capped && (!p || inReach(p))) kept.push(id);
        else
            messages.push(
                textRef('battleActions.spell.extensionDropped', {
                    name: p?.basicInfo.name ?? id,
                    spell: spell.name,
                })
            );
    }

    return {
        spell: next,
        targetIds: kept,
        messages,
        ...(messages.length > 0 && { dropped: true }),
    };
}
