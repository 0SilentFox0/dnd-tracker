import { nameOnly } from './redact-parts';

import { scaleIdsOf } from '@/lib/utils/rules/scales/conflicts';
import { scaleVeil } from '@/lib/utils/rules/scales/label';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type {
    LastCheck,
    PendingCheck,
    PendingEntry,
} from '@/types/battle/checks';
import type { ScaleState } from '@/types/battle/scales';

type Scales = Record<string, ScaleState>;

export const shownScaleIds = (rules: Ruleset, ownSide: boolean) =>
    new Set(
        rules.scales.list
            .filter(
                (s) =>
                    s.visibleTo === 'all' ||
                    (ownSide && s.visibleTo === 'allies')
            )
            .map((s) => s.id)
    );

const dmScaleIds = (rules: Ruleset) =>
    rules.scales.list.filter((s) => s.visibleTo === 'dm').map((s) => s.id);

/**
 * Without the thresholds of a number the viewer does not get (it would read as 0 and reach every "at most" one)
 * and without the mechanics that use a scale of the DM
 */
export function withoutHiddenScaleAbilities(
    abilities: ResolvedAbility[],
    rules: Ruleset,
    ownSide: boolean
): ResolvedAbility[] {
    const secret = dmScaleIds(rules);

    if (!secret.length && !abilities.some((a) => a.source?.type === 'scale'))
        return abilities;

    const shown = shownScaleIds(rules, ownSide);

    const kept = abilities.filter((a) => {
        if (a.source?.type === 'scale') return shown.has(a.source.id);

        if (a.source?.type !== 'mechanic' || !secret.length) return true;

        const used = scaleIdsOf(a);

        return !secret.some((id) => used.has(id));
    });

    return kept.length === abilities.length ? abilities : kept;
}

/** `ownSide`: a viewer who sees the exact stats; a scale the rules no longer know stays with the DM */
export function visibleScales(
    scales: Scales,
    rules: Ruleset,
    ownSide: boolean
): Scales {
    const shown = shownScaleIds(rules, ownSide);

    const entries = Object.entries(scales);

    const kept = entries.filter(([id]) => shown.has(id));

    return kept.length === entries.length ? scales : Object.fromEntries(kept);
}

/** Who reads a roll: the player of the roller, somebody of its side, anybody else; `bonus` and `atLeast` give the number away */
export function visibleLastCheck(
    check: LastCheck,
    rules: Ruleset,
    reader: { ownSide: boolean; controls: boolean }
): LastCheck | undefined {
    const visibility =
        check.veil ?? (check.scale ? scaleVeil(rules, check.scale) : 'allies');

    const numbers =
        visibility === 'all' || (visibility === 'allies' && reader.ownSide);

    if (!numbers && !reader.controls) return undefined;

    if (numbers) return check;

    const { bonus: _bonus, atLeast: _atLeast, ...rest } = check;

    return rest;
}

/** A check of no scale is titled by its mechanic, and the mechanic itself is not sent */
function veiledCheck(
    check: PendingCheck,
    abilities: ResolvedAbility[] | undefined
): PendingCheck {
    const { fallback: _fallback, ...rest } = check;

    const found =
        check.fallback ?? abilities?.find((a) => a.key === check.abilityKey);

    return {
        ...rest,
        bonus: 0,
        atLeast: 0,
        veiled: true,
        ...(!check.scale && found && { fallback: nameOnly(found) }),
    };
}

/** The prices of a payment by a scale the DM keeps are the DM's too */
export function withVeiledLayer<
    T extends { spellcasting?: Partial<BattleParticipant['spellcasting']> },
>(value: T, rules: Ruleset): T {
    const layer = value.spellcasting?.layer;

    if (layer?.pay !== 'scale') return value;

    const id = rules.magicLayers.scale?.id;

    if (id && shownScaleIds(rules, true).has(id)) return value;

    return {
        ...value,
        spellcasting: {
            ...value.spellcasting,
            layer: {
                ...layer,
                prices: layer.prices.map(() => 0),
                ...(layer.weight && {
                    weight: { ...layer.weight, perUnit: 0 },
                }),
                veiled: true,
            },
        },
    };
}

type WithBattleData = {
    battleData?: Partial<BattleParticipant['battleData']>;
    spellcasting?: Partial<BattleParticipant['spellcasting']>;
};

/** For a participant of the viewer's side: hides the DM's scales, what their checks were counted from and the settled checks */
export function withShownScales<T extends WithBattleData>(
    given: T,
    rules: Ruleset,
    controls: boolean
): T {
    const value = withVeiledLayer(given, rules);

    const {
        scales,
        pendingChecks,
        lastCheck,
        settledChecks,
        resolvedAbilities,
    } = value.battleData ?? {};

    const abilities =
        resolvedAbilities &&
        withoutHiddenScaleAbilities(resolvedAbilities, rules, true);

    const last =
        lastCheck &&
        visibleLastCheck(lastCheck, rules, { ownSide: true, controls });

    const shown = scales && visibleScales(scales, rules, true);

    const hides = (c: PendingEntry) =>
        c.kind !== 'strike' &&
        (c.veil ?? (c.scale && scaleVeil(rules, c.scale))) === 'dm';

    const secret = !!pendingChecks?.some(hides);

    // bookkeeping of the turn loop: a player never gets it, not even of the own side
    if (
        shown === scales &&
        abilities === resolvedAbilities &&
        !secret &&
        last === lastCheck &&
        !settledChecks
    )
        return value;

    const {
        lastCheck: _last,
        settledChecks: _settled,
        ...battleData
    } = value.battleData!;

    return {
        ...value,
        battleData: {
            ...battleData,
            ...(last && { lastCheck: last }),
            ...(shown && { scales: shown }),
            ...(abilities && { resolvedAbilities: abilities }),
            ...(secret && {
                pendingChecks: pendingChecks!.map((c) =>
                    c.kind !== 'strike' && hides(c)
                        ? veiledCheck(c, resolvedAbilities)
                        : c
                ),
            }),
        },
    };
}
