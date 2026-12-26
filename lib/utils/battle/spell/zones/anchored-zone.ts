import { type FireSource, fireTrigger, type ZoneCtx } from './fire';

import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    isActive,
    isObject,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { footprint, footprintDistance } from '@/lib/utils/battle/grid/geometry';
import { footprintSizeOf } from '@/lib/utils/battle/grid/occupancy';
import { isOnMap } from '@/lib/utils/battle/grid/occupancy';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { GridKind } from '@/types/battle/grid';
import type { AnchoredZoneState, GridPoint } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

interface Anchor {
    bearerId: string;
    effect: ActiveEffect;
    state: AnchoredZoneState;
}

const anchorsOf = (ps: BattleParticipant[]): Anchor[] =>
    ps.flatMap((p) =>
        isActive(p)
            ? p.battleData.activeEffects.flatMap((effect) =>
                  effect.anchoredZone
                      ? [
                            {
                                bearerId: p.basicInfo.id,
                                effect,
                                state: effect.anchoredZone,
                            },
                        ]
                      : []
              )
            : []
    );

export const hasAnchors = (ps: BattleParticipant[]) =>
    ps.some((p) => p.battleData.activeEffects.some((e) => e.anchoredZone));

const sourceOf = ({ bearerId, effect, state }: Anchor): FireSource => ({
    casterId: state.casterId,
    spellId: state.spellId,
    spellName: state.spellName,
    dc: state.dc,
    side: state.side,
    concentrationOf: effect.concentrationOf,
    hitKey: `anchor:${effect.id}`,
    anchorId: effect.id,
    ...(state.excludeBearer && { excludeId: bearerId }),
    ...(state.attackBonus !== undefined && { attackBonus: state.attackBonus }),
    ...(state.dice && { dice: state.dice }),
});

function inRadius(
    a: BattleParticipant,
    aAt: GridPoint,
    b: BattleParticipant,
    bAt: GridPoint,
    feet: number,
    rules: Ruleset,
    grid: GridKind
): boolean {
    return (
        footprintDistance(
            footprint(aAt, footprintSizeOf(a, grid), grid),
            footprint(bAt, footprintSizeOf(b, grid), grid),
            grid
        ) *
            cellFeetOf(rules) <=
        feet
    );
}

interface AnchorResult {
    participants: BattleParticipant[];
    messages: LogLine[];
}

export function anchorMove({
    participants,
    moved,
    from,
    path,
    ctx,
}: {
    participants: BattleParticipant[];
    moved: BattleParticipant;
    from: GridPoint;
    path: GridPoint[];
    ctx: ZoneCtx;
}): AnchorResult {
    let ps = participants;

    const messages: LogLine[] = [];

    const movedId = moved.basicInfo.id;

    const grid = gridOf(ctx.map);

    for (const anchor of anchorsOf(participants)) {
        const bearer = findParticipant(ps, anchor.bearerId);

        if (!bearer || !anchor.state.onEnter) continue;

        const mover = bearer.basicInfo.id === movedId;

        const others = mover
            ? ps.filter(
                  (p) =>
                      p.basicInfo.id !== movedId &&
                      isActive(p) &&
                      isOnMap(p) &&
                      !isObject(p)
              )
            : [moved];

        for (const other of others) {
            const otherAt = other.battleData.position;

            const bearerAt = bearer.battleData.position;

            const reach = (step: GridPoint) => {
                if (mover)
                    return (
                        !!otherAt &&
                        inRadius(
                            moved,
                            step,
                            other,
                            otherAt,
                            anchor.state.radiusFeet,
                            ctx.rules,
                            grid
                        )
                    );

                return (
                    !!bearerAt &&
                    inRadius(
                        bearer,
                        bearerAt,
                        other,
                        step,
                        anchor.state.radiusFeet,
                        ctx.rules,
                        grid
                    )
                );
            };

            let inside = reach(from);

            for (const step of path) {
                const now = reach(step);

                if (now && !inside) {
                    const fired = fireTrigger(
                        ps,
                        sourceOf(anchor),
                        anchor.state.onEnter,
                        'onEnter',
                        other.basicInfo.id,
                        ctx
                    );

                    ps = fired.participants;
                    messages.push(...fired.messages);
                }

                inside = now;
            }
        }
    }

    return { participants: ps, messages };
}

export function anchorTurnStart(
    participants: BattleParticipant[],
    targetId: string,
    ctx: ZoneCtx
): AnchorResult {
    let ps = participants;

    const messages: LogLine[] = [];

    for (const anchor of anchorsOf(participants)) {
        const target = findParticipant(ps, targetId);

        const bearer = findParticipant(ps, anchor.bearerId);

        const at = target?.battleData.position;

        const bearerAt = bearer?.battleData.position;

        if (!target || !bearer || !at || !bearerAt || !isOnMap(target))
            continue;

        const inside = inRadius(
            bearer,
            bearerAt,
            target,
            at,
            anchor.state.radiusFeet,
            ctx.rules,
            gridOf(ctx.map)
        );

        if (!inside && anchor.state.endsWhenStartOutside) {
            const out = removeEffects(
                target,
                (e) => e.anchorOf === anchor.effect.id
            );

            if (out.removed.length > 0) {
                ps = replaceParticipant(ps, out.participant);
                messages.push(
                    textRef('battleLog.spellFx.anchoredEnds', {
                        target: target.basicInfo.name,
                        spell: anchor.state.spellName,
                    })
                );
            }

            continue;
        }

        if (inside) {
            const fired = fireTrigger(
                ps,
                sourceOf(anchor),
                anchor.state.onTurnStart,
                'onTurnStart',
                targetId,
                ctx
            );

            ps = fired.participants;
            messages.push(...fired.messages);
        }
    }

    return { participants: ps, messages };
}

export function anchorTurnEnd(
    participants: BattleParticipant[],
    targetId: string,
    ctx: ZoneCtx
): AnchorResult {
    let ps = participants;

    const messages: LogLine[] = [];

    for (const anchor of anchorsOf(participants)) {
        const target = findParticipant(ps, targetId);

        const bearer = findParticipant(ps, anchor.bearerId);

        const at = target?.battleData.position;

        const bearerAt = bearer?.battleData.position;

        if (
            !anchor.state.onTurnEnd ||
            !target ||
            !bearer ||
            !at ||
            !bearerAt ||
            !isOnMap(target) ||
            !inRadius(
                bearer,
                bearerAt,
                target,
                at,
                anchor.state.radiusFeet,
                ctx.rules,
                gridOf(ctx.map)
            )
        )
            continue;

        const fired = fireTrigger(
            ps,
            sourceOf(anchor),
            anchor.state.onTurnEnd,
            'onTurnEnd',
            targetId,
            ctx
        );

        ps = fired.participants;
        messages.push(...fired.messages);
    }

    return { participants: ps, messages };
}

export function sweepOrphanedAnchored(
    ps: BattleParticipant[]
): BattleParticipant[] {
    const live = new Set(anchorsOf(ps).map((a) => a.effect.id));

    const orphaned = (e: ActiveEffect) => !!e.anchorOf && !live.has(e.anchorOf);

    if (!ps.some((p) => p.battleData.activeEffects.some(orphaned))) return ps;

    return ps.map((p) =>
        p.battleData.activeEffects.some(orphaned)
            ? removeEffects(p, orphaned).participant
            : p
    );
}
