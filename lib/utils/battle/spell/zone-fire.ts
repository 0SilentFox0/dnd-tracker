import { textRef } from '@/lib/i18n/text-ref';
import { conditionKeysOf } from '@/lib/utils/abilities/engine/core/condition-keys';
import {
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { resolveDowned } from '@/lib/utils/abilities/engine/core/run-abilities';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { applyRollUses } from '@/lib/utils/abilities/engine/core/usage';
import { whenBranch } from '@/lib/utils/abilities/engine/core/when';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import type { NonRandomEffect } from '@/lib/utils/abilities/schema';
import { diceBonusLine } from '@/lib/utils/battle/common/dice-bonus-line';
import {
    emitAndSettle,
    saveResolvedEvent,
} from '@/lib/utils/battle/common/emit-events';
import type { ConcentrationTag } from '@/lib/utils/battle/concentration';
import { removeSpellZones } from '@/lib/utils/battle/grid/terrain';
import { getEffectiveArmorClass } from '@/lib/utils/battle/participant/helpers';
import { savesOf } from '@/lib/utils/battle/saves/access';
import { hasTag } from '@/lib/utils/battle/spell/zone-barrier';
import { tagCarried } from '@/lib/utils/battle/spell/zone-carry';
import { rollDice } from '@/lib/utils/common/dice';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { ZoneTrigger } from '@/lib/utils/spells/model/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

export type TriggerKind =
    | 'onEnter'
    | 'onTurnStart'
    | 'onExit'
    | 'onTurnEnd'
    | 'onRound'
    | 'onMove';

export interface ZoneCtx {
    map?: BattleMapConfig | null;
    round: number;
    rng: Rng;
    rules: Ruleset;
}

export interface FireSource {
    casterId: string;
    spellId: string;
    spellName: string;
    dc?: number;
    side: 'enemies' | 'allies' | 'all';
    concentrationOf?: ConcentrationTag;
    hitKey: string;
    excludeId?: string;
    attackBonus?: number;
    anchorId?: string;
    dice?: string;
    zoneId?: string;
}

export interface Fired {
    participants: BattleParticipant[];
    messages: LogLine[];
    failed: boolean;
    map?: BattleMapConfig;
}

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

    const once =
        kind === 'onEnter' ||
        kind === 'onExit' ||
        kind === 'onTurnStart' ||
        kind === 'onTurnEnd';

    // enter, turn start and turn end share one key: a creature triggers a zone once per turn
    const key = `${src.hitKey}:${kind === 'onExit' ? 'out' : 'in'}`;

    if (once && target.battleData.zoneHits?.[key] === ctx.round) return none;

    let next = once
        ? replaceParticipant(ps, {
              ...target,
              battleData: {
                  ...target.battleData,
                  zoneHits: {
                      ...Object.fromEntries(
                          Object.entries(
                              target.battleData.zoneHits ?? {}
                          ).filter(([, r]) => r >= ctx.round - 1)
                      ),
                      [key]: ctx.round,
                  },
              },
          })
        : ps;

    const messages: LogLine[] = [];

    let halved = false;

    let save: { success: boolean; margin: number } | undefined;

    if (trigger.save) {
        const res = savesOf(ctx.rules).roll({
            target: findParticipant(next, targetId) ?? target,
            ability: trigger.save.ability,
            dc: src.dc,
            participants: next,
            rules: ctx.rules,
            rng: ctx.rng,
            vsSpell: true,
            source: { conditions: conditionKeysOf(trigger.effects) },
            round: ctx.round,
            map: ctx.map,
        });

        next = applyRollUses(next, res.uses, ctx.round);

        if (res.rollModLines) messages.push(...res.rollModLines);

        save = {
            success: res.success,
            margin: src.dc === undefined ? 0 : res.total - src.dc,
        };

        if (res.bonusDice?.length)
            messages.push(diceBonusLine(target.basicInfo.name, res.bonusDice));

        messages.push(
            textRef('battleLog.spellFx.zoneSave', {
                target: target.basicInfo.name,
                spell: src.spellName,
                ability: trigger.save.ability.toUpperCase(),
                total: res.total,
                dc: src.dc ?? '-',
                success: String(res.success),
            })
        );

        const settled = emitAndSettle(
            next,
            saveResolvedEvent({
                actorId: src.casterId,
                targetId,
                ability: trigger.save.ability,
                success: res.success,
            }),
            ctx
        );

        if (settled) {
            next = settled.participants;
            messages.push(...settled.messages);
        }

        if (res.success && !trigger.saveHalf)
            return { participants: next, messages, failed: false };

        halved = res.success;
    }

    if (trigger.systemTest) {
        const resist = ruleSystemOf(ctx.rules).magic.tested?.resistTest;

        if (!resist) {
            messages.push(
                textRef('battleLog.spellFx.zoneTestUnsupported', {
                    target: target.basicInfo.name,
                    spell: src.spellName,
                })
            );

            return { participants: next, messages, failed: false };
        }

        const tested = resist({
            target: findParticipant(next, targetId) ?? target,
            caster: owner,
            participants: next,
            test: trigger.systemTest.test,
            difficulty: trigger.systemTest.difficulty,
            castSl: 0,
            rules: ctx.rules,
            map: ctx.map,
            rng: ctx.rng,
        });

        messages.push(...tested.lines);

        if (tested.passed) return { participants: next, messages, failed: false };
    }

    const zoneAttack = ruleSystemOf(ctx.rules).combat.zoneAttack;

    // system rule: a base without combat.zoneAttack auto-hits, and the log says so
    if (trigger.attack && !zoneAttack)
        messages.push(
            textRef('battleLog.spellFx.zoneAutoHit', {
                target: target.basicInfo.name,
                spell: src.spellName,
            })
        );

    if (trigger.attack && zoneAttack) {
        const bonus = src.attackBonus ?? 0;

        const ac = getEffectiveArmorClass(
            findParticipant(next, targetId) ?? target,
            next
        );

        const { roll, hit } = zoneAttack({ rng: ctx.rng, bonus, ac });

        messages.push(
            textRef('battleLog.spellFx.zoneAttack', {
                target: target.basicInfo.name,
                spell: src.spellName,
                roll,
                bonus,
                total: roll + bonus,
                ac,
                hit: String(hit),
            })
        );

        if (!hit) return { participants: next, messages, failed: false };
    }

    const rolled = src.dice ? rollDice(src.dice, ctx.rng) : undefined;

    const event = {
        type: 'spellCast' as const,
        phase: 'after' as const,
        actorId: src.casterId,
        targetIds: [targetId],
        ...(rolled !== undefined && {
            roll: halved ? Math.floor(rolled / 2) : rolled,
        }),
    };

    const known =
        findParticipant(next, targetId)?.battleData.activeEffects ?? [];

    const applyOne = (effect: NonRandomEffect, i: number) => {
        const r = applyEffect({
            participants: next,
            ability: zoneAbility(src),
            effectIndex: 200 + i,
            ownerId: src.casterId,
            effect,
            targetIds: [targetId],
            event,
            ctx: {
                round: ctx.round,
                rng: ctx.rng,
                map: ctx.map,
                rules: ctx.rules,
            },
        });

        next = r.participants;
        messages.push(...r.messages);

        for (const downed of r.downed ?? []) {
            const d = resolveDowned(next, downed, {
                round: ctx.round,
                rng: ctx.rng,
                rules: ctx.rules,
            });

            next = d.participants;
            messages.push(...d.messages);
        }

        for (const ev of r.events ?? []) {
            const settled = emitAndSettle(next, ev, ctx);

            if (!settled) continue;

            next = settled.participants;
            messages.push(...settled.messages);
        }
    };

    trigger.effects.forEach((effect, i) => {
        if (effect.kind !== 'when') return applyOne(effect, i);

        const current = findParticipant(next, src.casterId) ?? owner;

        // the creature in the zone stands as actor so `actorIsEnemy` splits foes from allies
        whenBranch(effect, {
            owner: current,
            targetId,
            participants: next,
            event: { ...event, actorId: targetId },
            ctx: { rules: ctx.rules, map: ctx.map, save },
        }).forEach((branch) => applyOne(branch, i));
    });

    if (src.anchorId) next = bindToAnchor(next, targetId, known, src);

    if (src.zoneId && ctx.map?.spellZones?.[src.zoneId]?.move?.carry)
        next = tagCarried(next, targetId, known, src.zoneId);

    const map = afterFire(ctx.map, src.zoneId);

    return {
        participants: next,
        messages,
        failed: true,
        ...(map && { map }),
    };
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
