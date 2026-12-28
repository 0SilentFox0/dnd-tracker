import { isFree } from './price';

import { API_ERRORS } from '@/lib/constants/api-errors';
import type {
    CastResourceChoice,
    CastResourceGate,
    CastShortage,
    RuleSystemMagicResource,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';
import type { TextRef } from '@/types/text';

export type KeyPrefix = 'pay' | 'hp';

interface Quote {
    need: number;
    have: number;
    payable: boolean;
}

/** What one kind of payment has to say; the rest of a resource is the same for all of them */
export interface ReserveSpec {
    layer: CastLayer;
    prefix: KeyPrefix;
    unit: CastShortage['unit'];
    quote(
        caster: BattleParticipant,
        choice: CastResourceChoice,
        level: number
    ): Quote;
    /** Takes what there is: it runs after the effects, which may have used the reserve up */
    take(
        caster: BattleParticipant,
        choice: CastResourceChoice,
        level: number
    ): BattleParticipant;
    label(
        level: number,
        quote: Quote,
        choice: CastResourceChoice
    ): TextRef;
    /** Whether a cast of `level` can be paid when the spell is not known */
    probe?(caster: BattleParticipant, level: number): boolean;
    /** Level the difference paid for, `'unknown'` when it cannot tell, null when nothing was paid */
    paid(
        before: BattleParticipant,
        after: BattleParticipant
    ): number | 'unknown' | null;
    remaining(caster: BattleParticipant): number;
    hasAvailable(caster: BattleParticipant): boolean;
}

function levelsFor(layer: CastLayer, spellLevel: number): number[] {
    const top = layer.raise ? Math.max(layer.top, spellLevel) : spellLevel;

    return Array.from(
        { length: top - spellLevel + 1 },
        (_, i) => spellLevel + i
    );
}

function pickLevel(
    { layer, prefix }: ReserveSpec,
    { level, slotKey }: CastResourceChoice
): { ok: true; level: number } | { ok: false; error: string } {
    if (!slotKey) return { ok: true, level };

    const [head, tail] = slotKey.split(':');

    const picked = Number(tail);

    // only a weight makes a level 0 cast cost anything
    if (head !== prefix || (!picked && !(layer.weight && tail === '0')))
        return { ok: false, error: API_ERRORS.SLOT_MISSING };

    if (picked < level) return { ok: false, error: API_ERRORS.SLOT_TOO_LOW };

    return levelsFor(layer, level).includes(picked)
        ? { ok: true, level: picked }
        : { ok: false, error: API_ERRORS.SLOT_MISSING };
}

export function reserveResource(spec: ReserveSpec): RuleSystemMagicResource {
    const { layer, prefix } = spec;

    const canCast = (
        caster: BattleParticipant,
        choice: CastResourceChoice
    ): CastResourceGate => {
        if (isFree(layer, choice)) return { ok: true };

        if (layer.weight && choice.weight === undefined)
            return { ok: false, error: API_ERRORS.SLOT_MISSING };

        const picked = pickLevel(spec, choice);

        if (!picked.ok) return picked;

        const { need, have, payable } = spec.quote(caster, choice, picked.level);

        if (!payable)
            return {
                ok: false,
                error: API_ERRORS.CAST_NOT_ENOUGH,
                shortage: { unit: spec.unit, need, have },
            };

        return choice.slotKey
            ? { ok: true, castLevel: picked.level }
            : { ok: true };
    };

    return {
        picksSlot: () => layer.raise,
        canCast,
        spend: (caster, choice) => {
            const picked = pickLevel(spec, choice);

            return !isFree(layer, choice) && picked.ok
                ? spec.take(caster, choice, picked.level)
                : caster;
        },
        slotKeyFor: (caster, level) => {
            // a level says nothing about a weight: the cast itself asks the price
            if (layer.weight) return `${prefix}:${level}`;

            const can =
                level > 0 &&
                (spec.probe?.(caster, level) ??
                    canCast(caster, { level }).ok);

            return can ? `${prefix}:${level}` : undefined;
        },
        options: (caster, choice) =>
            isFree(layer, choice) ||
            (layer.weight && choice.weight === undefined)
                ? []
                : levelsFor(layer, choice.level)
                      .flatMap((level) => {
                          const quote = spec.quote(caster, choice, level);

                          return quote.payable
                              ? [
                                    {
                                        key: `${prefix}:${level}`,
                                        castLevel: level,
                                        left: quote.have,
                                        cost: quote.need,
                                        label: spec.label(level, quote, choice),
                                    },
                                ]
                              : [];
                      })
                      .sort((a, b) => a.cost - b.cost),
        paidLevel: (before, after, choice) => {
            const paid = spec.paid(before, after);

            if (paid === null) return null;

            const picked = choice && pickLevel(spec, choice);

            const level = picked?.ok
                ? picked.level
                : paid === 'unknown'
                  ? 0
                  : paid;

            return level > 0
                ? { level, key: choice?.slotKey ?? `${prefix}:${level}` }
                : null;
        },
        remaining: spec.remaining,
        hasAvailable: spec.hasAvailable,
    };
}
