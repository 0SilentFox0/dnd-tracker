import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant, ScaleState } from '@/types/battle';

type Scales = Record<string, ScaleState>;

/** `ownSide`: a viewer who sees the exact stats; a scale the rules no longer know stays with the DM */
export function visibleScales(
    scales: Scales,
    rules: Ruleset,
    ownSide: boolean
): Scales {
    const shown = new Set(
        rules.scales.list
            .filter(
                (s) =>
                    s.visibleTo === 'all' ||
                    (ownSide && s.visibleTo === 'allies')
            )
            .map((s) => s.id)
    );

    const entries = Object.entries(scales);

    const kept = entries.filter(([id]) => shown.has(id));

    return kept.length === entries.length ? scales : Object.fromEntries(kept);
}

type WithBattleData = {
    battleData?: Partial<BattleParticipant['battleData']>;
};

/** For a participant of the viewer's side: hides the DM's scales and what their checks were counted from */
export function withShownScales<T extends WithBattleData>(
    value: T,
    rules: Ruleset
): T {
    const { scales, pendingChecks } = value.battleData ?? {};

    const shown = scales && visibleScales(scales, rules, true);

    const hidden = new Set(
        rules.scales.list.filter((s) => s.visibleTo === 'dm').map((s) => s.id)
    );

    const secret = !!pendingChecks?.some(
        (c) => c.kind !== 'strike' && !!c.scale && hidden.has(c.scale)
    );

    if (shown === scales && !secret) return value;

    return {
        ...value,
        battleData: {
            ...value.battleData,
            ...(shown && { scales: shown }),
            ...(secret && {
                pendingChecks: pendingChecks!.map((c) =>
                    c.kind !== 'strike' && c.scale && hidden.has(c.scale)
                        ? { ...c, bonus: 0 }
                        : c
                ),
            }),
        },
    };
}
