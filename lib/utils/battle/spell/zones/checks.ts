import type { ZoneHit, ZoneRun } from './fire-types';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { conditionKeysOf } from '@/lib/utils/abilities/engine/core/run/condition-keys';
import { applyRollUses } from '@/lib/utils/abilities/engine/core/run/usage';
import type { Degree } from '@/lib/utils/battle/common/degree';
import { diceBonusLine } from '@/lib/utils/battle/common/dice-bonus-line';
import {
    emitAndSettle,
    saveResolvedEvent,
} from '@/lib/utils/battle/common/emit-events';
import { getEffectiveArmorClass } from '@/lib/utils/battle/participant/helpers';
import { savesOf } from '@/lib/utils/battle/saves/access';
import { effectCover } from '@/lib/utils/battle/saves/cover';
import { absentSaveLine } from '@/lib/utils/battle/saves/none';
import { saveVerdict } from '@/lib/utils/battle/saves/verdict';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { ZoneTrigger } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

export interface ZoneSave {
    success: boolean;
    margin: number;
    damageFactor: number;
    degree?: Degree;
}

const targetNow = (run: ZoneRun, { target }: ZoneHit): BattleParticipant =>
    findParticipant(run.participants, target.basicInfo.id) ?? target;

export function rollZoneSave(
    run: ZoneRun,
    hit: ZoneHit,
    { ability }: NonNullable<ZoneTrigger['save']>
): ZoneSave {
    const { src, trigger, target, ctx } = hit;

    const saver = targetNow(run, hit);

    const saves = savesOf(ctx.rules);

    if (saves.absent) {
        run.messages.push(absentSaveLine(target, src.spellName));

        return { success: true, margin: 0, damageFactor: 0.5 };
    }

    const res = saves.roll({
        target: saver,
        ability,
        cover: src.origin && effectCover(ctx, src.origin, saver),
        dc: src.dc,
        participants: run.participants,
        rules: ctx.rules,
        rng: ctx.rng,
        vsSpell: true,
        source: {
            creatureType: findParticipant(run.participants, src.casterId)
                ?.abilities.creatureType,
            conditions: conditionKeysOf(trigger.effects),
        },
        round: ctx.round,
        map: ctx.map,
    });

    run.participants = applyRollUses(run.participants, res.uses, ctx.round);

    if (res.rollModLines) run.messages.push(...res.rollModLines);

    if (res.bonusDice?.length)
        run.messages.push(diceBonusLine(target.basicInfo.name, res.bonusDice));

    const verdict = saveVerdict({
        result: res,
        dc: src.dc,
        onSuccess: 'half',
        evasive: false,
        turned: false,
        target: saver,
        rules: ctx.rules,
    });

    const { success, degree, damageFactor } = verdict;

    run.messages.push(
        verdict.line ??
            textRef('battleLog.spellFx.zoneSave', {
                target: target.basicInfo.name,
                spell: src.spellName,
                ability: ability.toUpperCase(),
                total: res.total,
                dc: src.dc ?? '-',
                dcOf: src.casterId,
                success: String(success),
            })
    );

    const settled = emitAndSettle(
        run.participants,
        saveResolvedEvent({
            actorId: src.casterId,
            targetId: target.basicInfo.id,
            ability,
            success,
            degree,
        }),
        ctx
    );

    if (settled) {
        run.participants = settled.participants;
        run.messages.push(...settled.messages);
    }

    const margin = src.dc === undefined ? 0 : res.total - src.dc;

    if (degree === undefined) return { success, margin, damageFactor };

    return {
        success,
        margin: success ? Math.max(0, margin) : Math.min(-1, margin),
        damageFactor,
        degree,
    };
}

/** True when the system test of the zone spares the target; a system without such tests spares everyone. */
export function passesZoneTest(run: ZoneRun, hit: ZoneHit): boolean {
    const { src, trigger, target, owner, ctx } = hit;

    if (!trigger.systemTest) return false;

    const resist = ruleSystemOf(ctx.rules).magic.tested?.resistTest;

    if (!resist) {
        run.messages.push(
            textRef('battleLog.spellFx.zoneTestUnsupported', {
                target: target.basicInfo.name,
                spell: src.spellName,
            })
        );

        return true;
    }

    const tested = resist({
        target: targetNow(run, hit),
        caster: owner,
        participants: run.participants,
        test: trigger.systemTest.test,
        difficulty: trigger.systemTest.difficulty,
        castSl: 0,
        rules: ctx.rules,
        map: ctx.map,
        rng: ctx.rng,
    });

    run.messages.push(...tested.lines);

    return tested.passed;
}

export function zoneAttackMisses(run: ZoneRun, hit: ZoneHit): boolean {
    const { src, trigger, target, ctx } = hit;

    if (!trigger.attack) return false;

    const names = { target: target.basicInfo.name, spell: src.spellName };

    const zoneAttack = ruleSystemOf(ctx.rules).combat.zoneAttack;

    // system rule: a base without combat.zoneAttack auto-hits, and the log says so
    if (!zoneAttack) {
        run.messages.push(textRef('battleLog.spellFx.zoneAutoHit', names));

        return false;
    }

    const bonus = src.attackBonus ?? 0;

    const ac = getEffectiveArmorClass(targetNow(run, hit), run.participants);

    const attack = zoneAttack({ rng: ctx.rng, bonus, ac });

    run.messages.push(
        textRef('battleLog.spellFx.zoneAttack', {
            ...names,
            roll: attack.roll,
            bonus,
            total: attack.roll + bonus,
            ac,
            hit: String(attack.hit),
        })
    );

    return !attack.hit;
}
