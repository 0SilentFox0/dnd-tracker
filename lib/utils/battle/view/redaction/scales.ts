import { scaleVeil } from '@/lib/utils/rules/scales/label';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { LastCheck, PendingEntry } from '@/types/battle/checks';
import type { ScaleState } from '@/types/battle/scales';

type Scales = Record<string, ScaleState>;

const shownScaleIds = (rules: Ruleset, ownSide: boolean) =>
    new Set(
        rules.scales.list
            .filter(
                (s) =>
                    s.visibleTo === 'all' ||
                    (ownSide && s.visibleTo === 'allies')
            )
            .map((s) => s.id)
    );

/** A viewer without the number would read it as 0 and take every "at most" threshold as reached */
export function withoutHiddenThresholds(
    abilities: ResolvedAbility[],
    rules: Ruleset,
    ownSide: boolean
): ResolvedAbility[] {
    if (!abilities.some((a) => a.source?.type === 'scale')) return abilities;

    const shown = shownScaleIds(rules, ownSide);

    const kept = abilities.filter(
        (a) => a.source.type !== 'scale' || shown.has(a.source.id)
    );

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
        check.veil ??
        (check.scale ? scaleVeil(rules, check.scale) : 'allies');

    const numbers =
        visibility === 'all' || (visibility === 'allies' && reader.ownSide);

    if (!numbers && !reader.controls) return undefined;

    if (numbers) return check;

    const { bonus: _bonus, atLeast: _atLeast, ...rest } = check;

    return rest;
}

type WithBattleData = {
    battleData?: Partial<BattleParticipant['battleData']>;
};

/** For a participant of the viewer's side: hides the DM's scales, what their checks were counted from and the settled checks */
export function withShownScales<T extends WithBattleData>(
    value: T,
    rules: Ruleset,
    controls: boolean
): T {
    const {
        scales,
        pendingChecks,
        lastCheck,
        settledChecks,
        resolvedAbilities,
    } = value.battleData ?? {};

    const abilities =
        resolvedAbilities &&
        withoutHiddenThresholds(resolvedAbilities, rules, true);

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
                        ? { ...c, bonus: 0, atLeast: 0, veiled: true as const }
                        : c
                ),
            }),
        },
    };
}
