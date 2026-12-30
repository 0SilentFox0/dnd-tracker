import {
    passesZoneTest,
    rollZoneSave,
    zoneAttackMisses,
    type ZoneSave,
} from './checks';
import type {
    Fired,
    FireSource,
    TriggerKind,
    ZoneCtx,
    ZoneHit,
    ZoneRun,
} from './fire-types';

import { resolveAmount } from '@/lib/utils/abilities/engine/core/formula/amount';
import {
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { resolveDowned } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { whenBranch } from '@/lib/utils/abilities/engine/core/when';
import { conditionReadsSave } from '@/lib/utils/abilities/registry/condition-needs';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import type { NonRandomEffect } from '@/lib/utils/abilities/schema';
import { emitAndSettle } from '@/lib/utils/battle/common/emit-events';
import { removeSpellZones } from '@/lib/utils/battle/grid/obstacles/terrain';
import {
    hasOwnDamage,
    isDamageEffect,
} from '@/lib/utils/battle/spell/cast/effect-queries';
import { hasTag } from '@/lib/utils/battle/spell/zones/barrier';
import { tagCarried } from '@/lib/utils/battle/spell/zones/carry';
import { rollDice } from '@/lib/utils/common/dice';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { ZoneTrigger } from '@/lib/utils/spells/model/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export type { Fired, FireSource, TriggerKind, ZoneCtx } from './fire-types';

export function fireZoneTrigger(
    ps: BattleParticipant[],
    zoneId: string,
    trigger: ZoneTrigger | undefined,
    kind: TriggerKind,
    targetId: string,
    ctx: ZoneCtx,
    hitKey: string = zoneId
): Fired {
    const zone = ctx.map?.spellZones?.[zoneId];

    if (!zone) return { participants: ps, messages: [], failed: false };

    const { casterId, spellId, spellName, dc, side, concentrationOf, dice } =
        zone;

    return fireTrigger(
        ps,
        {
            casterId,
            spellId,
            spellName,
            dc,
            side,
            concentrationOf,
            hitKey,
            zoneId,
            ...(dice && { dice }),
        },
        trigger,
        kind,
        targetId,
        ctx
    );
}

const zoneAbility = (src: FireSource): ResolvedAbility =>
    ({
        id: `zone-${src.hitKey}`,
        name: src.spellName,
        trigger: { event: 'spellCast', phase: 'after', role: 'caster' },
        effects: [],
        stackable: false,
        key: `spell:${src.spellId}`,
        source: { type: 'skill', id: src.spellId, name: src.spellName },
    }) as ResolvedAbility;

const sideAllows = (
    side: FireSource['side'],
    target: BattleParticipant,
    owner: BattleParticipant
) =>
    side === 'all' ||
    (side === 'enemies') === (target.basicInfo.side !== owner.basicInfo.side);

function whoAllows(
    who: ZoneTrigger['who'],
    target: BattleParticipant,
    rules: Ruleset
): boolean {
    if (!who) return true;

    if (who.tags && !who.tags.some((t) => hasTag(target, t, rules)))
        return false;

    return !who.exceptTags?.some((t) => hasTag(target, t, rules));
}

const ONCE_PER_TURN: ReadonlySet<TriggerKind> = new Set([
    'onEnter',
    'onExit',
    'onTurnStart',
    'onTurnEnd',
]);

export function fireTrigger(
    ps: BattleParticipant[],
    src: FireSource,
    trigger: ZoneTrigger | undefined,
    kind: TriggerKind,
    targetId: string,
    ctx: ZoneCtx
): Fired {
    const target = findParticipant(ps, targetId);

    const owner = findParticipant(ps, src.casterId);

    const none: Fired = { participants: ps, messages: [], failed: false };

    if (
        !trigger ||
        !target ||
        !owner ||
        !isActive(target) ||
        target.basicInfo.id === src.excludeId ||
        !ruleSystemOf(ctx.rules).magic.sustain.anchorLive(
            ps,
            src.concentrationOf
        ) ||
        !sideAllows(src.side, target, owner) ||
        !whoAllows(trigger.who, target, ctx.rules)
    )
        return none;

    // a slow that starts with the turn is not the zone's once-a-turn harm
    const once =
        ONCE_PER_TURN.has(kind) &&
        !(
            kind === 'onTurnStart' &&
            trigger.effects.every((e) => e.kind === 'modifyStat')
        );

    // enter, turn start and turn end share one key: a creature triggers a zone once per turn
    const key = `${src.hitKey}:${kind === 'onExit' ? 'out' : 'in'}`;

    if (once && target.battleData.zoneHits?.[key] === ctx.round) return none;

    const run: ZoneRun = {
        participants: once ? markZoneHit(ps, target, key, ctx.round) : ps,
        messages: [],
    };

    const hit: ZoneHit = { src, trigger, target, owner, ctx };

    const save = trigger.save && rollZoneSave(run, hit, trigger.save);

    if (
        (save?.success && !trigger.saveHalf) ||
        passesZoneTest(run, hit) ||
        zoneAttackMisses(run, hit)
    )
        return { ...run, failed: false };

    const known =
        findParticipant(run.participants, targetId)?.battleData.activeEffects ??
        [];

    applyZoneEffects(run, hit, save);

    if (src.anchorId)
        run.participants = bindToAnchor(run.participants, targetId, known, src);

    if (src.zoneId && ctx.map?.spellZones?.[src.zoneId]?.move?.carry)
        run.participants = tagCarried(
            run.participants,
            targetId,
            known,
            src.zoneId
        );

    const map = afterFire(ctx.map, src.zoneId);

    return { ...run, failed: true, ...(map && { map }) };
}

const markZoneHit = (
    ps: BattleParticipant[],
    target: BattleParticipant,
    key: string,
    round: number
): BattleParticipant[] =>
    replaceParticipant(ps, {
        ...target,
        battleData: {
            ...target.battleData,
            zoneHits: {
                ...Object.fromEntries(
                    Object.entries(target.battleData.zoneHits ?? {}).filter(
                        ([, r]) => r >= round - 1
                    )
                ),
                [key]: round,
            },
        },
    });

function applyZoneEffects(
    run: ZoneRun,
    { src, trigger, target, owner, ctx }: ZoneHit,
    save: ZoneSave | undefined
): void {
    const { round, rng, map, rules } = ctx;

    const targetId = target.basicInfo.id;

    const rolled = src.dice ? rollDice(src.dice, rng) : undefined;

    const factor = save?.damageFactor ?? 1;

    // a factor above one multiplies damage only, never healing or an applied effect
    const eventOf = (effectFactor: number) => ({
        type: 'spellCast' as const,
        phase: 'after' as const,
        actorId: src.casterId,
        targetIds: [targetId],
        ...(rolled !== undefined && {
            roll: Math.floor(rolled * effectFactor),
        }),
    });

    const event = eventOf(Math.min(1, factor));

    const scaled = (effect: NonRandomEffect): NonRandomEffect =>
        factor !== 1 && effect.kind === 'dealDamage' && hasOwnDamage(effect)
            ? {
                  ...effect,
                  amount: Math.floor(
                      resolveAmount(effect.amount, {
                          owner:
                              findParticipant(run.participants, src.casterId) ??
                              owner,
                          target,
                          rng,
                          participants: run.participants,
                          rules,
                      }) * factor
                  ),
              }
            : effect;

    const applyOne = (
        effect: NonRandomEffect,
        i: number,
        rollFactor = factor
    ) => {
        const r = applyEffect({
            participants: run.participants,
            ability: zoneAbility(src),
            effectIndex: 200 + i,
            ownerId: src.casterId,
            effect,
            targetIds: [targetId],
            event: isDamageEffect(effect) ? eventOf(rollFactor) : event,
            ctx: { round, rng, map, rules },
        });

        run.participants = r.participants;
        run.messages.push(...r.messages);

        for (const downed of r.downed ?? []) {
            const d = resolveDowned(run.participants, downed, {
                round,
                rng,
                rules,
            });

            run.participants = d.participants;
            run.messages.push(...d.messages);
        }

        for (const ev of r.events ?? []) {
            const settled = emitAndSettle(run.participants, ev, ctx);

            if (!settled) continue;

            run.participants = settled.participants;
            run.messages.push(...settled.messages);
        }
    };

    trigger.effects.forEach((effect, i) => {
        if (effect.kind !== 'when') return applyOne(scaled(effect), i);

        const current =
            findParticipant(run.participants, src.casterId) ?? owner;

        // a branch that asks for the save already names its own amount for each result
        const readsSave = conditionReadsSave(effect.if);

        const taken = readsSave
            ? (branch: NonRandomEffect) => branch
            : scaled;

        // the creature in the zone stands as actor so `actorIsEnemy` splits foes from allies
        whenBranch(effect, {
            owner: current,
            targetId,
            participants: run.participants,
            event: { ...event, actorId: targetId },
            ctx: { rules, map, save },
        }).forEach((branch) =>
            applyOne(
                taken(branch),
                i,
                readsSave ? Math.min(1, factor) : factor
            )
        );
    });
}

function afterFire(
    map: BattleMapConfig | null | undefined,
    zoneId: string | undefined
): BattleMapConfig | undefined {
    const zone = zoneId ? map?.spellZones?.[zoneId] : undefined;

    if (!map || !zoneId || !zone) return undefined;

    if (zone.consumeOnFire)
        return removeSpellZones(
            map,
            Object.entries(map.terrain ?? {})
                .filter(([, c]) => c.zoneId === zoneId)
                .map(([k]) => k)
        );

    if (!zone.hidden) return undefined;

    const { hidden: _h, ...shown } = zone;

    return { ...map, spellZones: { ...map.spellZones, [zoneId]: shown } };
}

function bindToAnchor(
    ps: BattleParticipant[],
    targetId: string,
    known: BattleParticipant['battleData']['activeEffects'],
    src: FireSource
): BattleParticipant[] {
    const t = findParticipant(ps, targetId);

    if (!t || !src.anchorId) return ps;

    const tag = {
        anchorOf: src.anchorId,
        ...(src.concentrationOf && { concentrationOf: src.concentrationOf }),
    };

    const fresh = t.battleData.activeEffects.map((e) =>
        known.includes(e) || e.anchoredZone ? e : { ...e, ...tag }
    );

    return replaceParticipant(ps, {
        ...t,
        battleData: { ...t.battleData, activeEffects: fresh },
    });
}
