import { CombatStatus } from '@/lib/constants/battle';
import { upsertTimedEffect } from '@/lib/utils/abilities/engine/effects/timed-effects';
import { type ConcentrationTag, findFlags, findParticipant, hasCondition, isCastCarried, removeEffects, replaceParticipant, type Ruleset, tagFreshEffects, textRef, withActiveEffects } from '@/lib/utils/battle/kit';
import type {
    RuleSystemSustain,
    SustainResult,
} from '@/lib/utils/rules/systems/types';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

export const concentrationOn = (p: BattleParticipant) =>
    p.battleData.activeEffects.find((e) => e.concentration);

export const hasConcentration = (p: BattleParticipant): boolean =>
    !!concentrationOn(p);

export function stripConcentration(
    ps: BattleParticipant[],
    casterId: string
): { participants: BattleParticipant[]; spellName: string } | null {
    const caster = findParticipant(ps, casterId);

    const marker = caster && concentrationOn(caster);

    if (!marker?.concentration) return null;

    const { castId, spellName } = marker.concentration;

    const ended = (e: ActiveEffect) =>
        e.concentration?.castId === castId ||
        (e.concentrationOf?.casterId === casterId &&
            e.concentrationOf.castId === castId);

    return {
        spellName,
        participants: ps.map((p) => {
            const next = removeEffects(p, ended).participant;

            return p.basicInfo.id === casterId && next.battleData.pendingCast
                ? {
                      ...next,
                      battleData: {
                          ...next.battleData,
                          pendingCast: undefined,
                      },
                  }
                : next;
        }),
    };
}

export function dropConcentration(
    ps: BattleParticipant[],
    casterId: string,
    reason: LogLine
): SustainResult {
    const stripped = stripConcentration(ps, casterId);

    if (!stripped) return { participants: ps, messages: [] };

    const name = findParticipant(ps, casterId)?.basicInfo.name ?? casterId;

    return {
        participants: stripped.participants,
        messages: [
            textRef('battleLog.concentration.lost', {
                name,
                spell: stripped.spellName,
                reason: reason
                    ? textRef('battleLog.concentration.reasonTail', { reason })
                    : '',
            }),
        ],
    };
}

export function beginConcentration(
    ps: BattleParticipant[],
    casterId: string,
    castId: string,
    spellName: string,
    rounds: number,
    round = 0
): SustainResult {
    const dropped = dropConcentration(
        ps,
        casterId,
        textRef('battleLog.concentration.reasons.newSpell')
    );

    const caster = findParticipant(dropped.participants, casterId);

    if (!caster) return dropped;

    const upserted = upsertTimedEffect(
        caster,
        {
            timedKey: 'concentration',
            name: spellName,
            type: 'buff',
            rounds,
            stackable: false,
            concentration: { castId, spellName },
        },
        round
    );

    const label = textRef('battleLog.concentration.effect', {
        spell: spellName,
    });

    const next = {
        ...upserted,
        battleData: {
            ...upserted.battleData,
            activeEffects: upserted.battleData.activeEffects.map((e) =>
                e.concentration?.castId === castId ? { ...e, label } : e
            ),
        },
    };

    return {
        participants: replaceParticipant(dropped.participants, next),
        messages: dropped.messages,
    };
}

export function tagConcentration(
    before: BattleParticipant[],
    after: BattleParticipant[],
    tag: ConcentrationTag,
    abilityKey: string
): BattleParticipant[] {
    const { participants, tagged } = tagFreshEffects(
        before,
        after,
        tag,
        abilityKey
    );

    if (!tagged) return participants;

    return participants.map((p) =>
        p.basicInfo.id === tag.casterId
            ? withActiveEffects(p, (list) =>
                  list.map((e) =>
                      e.concentration?.castId === tag.castId
                          ? {
                                ...e,
                                concentration: {
                                    ...e.concentration,
                                    tracksEffects: true as const,
                                },
                            }
                          : e
                  )
              )
            : p
    );
}

export function dropOrphanedConcentration(
    ps: BattleParticipant[],
    map?: BattleMapConfig | null,
    round = 0
): SustainResult {
    let next = ps;

    const messages: LogLine[] = [];

    for (const p of ps) {
        const marker = concentrationOn(p);

        if (!marker?.concentration?.tracksEffects) continue;

        const { castId } = marker.concentration;

        if (isCastCarried(next, map, castId, round)) continue;

        const dropped = dropConcentration(
            next,
            p.basicInfo.id,
            textRef('battleLog.concentration.reasons.effectsEnded')
        );

        next = dropped.participants;
        messages.push(...dropped.messages);
    }

    return { participants: next, messages };
}

export function concentrationBroken(p: BattleParticipant): boolean {
    return (
        p.combatStats.status === CombatStatus.DEAD ||
        p.combatStats.currentHp <= 0 ||
        hasCondition(p, 'incapacitated')
    );
}

export function isZoneConcentrationLive(
    ps: BattleParticipant[],
    tag: ConcentrationTag | undefined
): boolean {
    if (!tag) return true;

    const caster = findParticipant(ps, tag.casterId);

    return (
        !!caster &&
        caster.combatStats.status !== CombatStatus.DEAD &&
        caster.battleData.activeEffects.some(
            (e) => e.concentration?.castId === tag.castId
        )
    );
}

export function dropBarredConcentration(
    ps: BattleParticipant[],
    rules: Ruleset
): SustainResult {
    if (!rules.concentration.enabled || !rules.concentration.rageBreaks)
        return { participants: ps, messages: [] };

    let next = ps;

    const messages: LogLine[] = [];

    for (const p of ps) {
        if (
            !hasConcentration(p) ||
            findFlags(next, p.basicInfo.id, 'noSpellcasting').every(
                (f) => f.allowOwnUpToLevel !== undefined
            )
        )
            continue;

        const dropped = dropConcentration(
            next,
            p.basicInfo.id,
            textRef('battleLog.concentration.reasons.barred')
        );

        next = dropped.participants;
        messages.push(...dropped.messages);
    }

    return { participants: next, messages };
}

export const D20_SUSTAIN: RuleSystemSustain = {
    anchorLive: isZoneConcentrationLive,
    holds: (rules, spell) =>
        rules.concentration.enabled && spell.concentration === true,
    holding: hasConcentration,
    begin: (ps, { casterId, castId, spellName, rounds, round }) =>
        beginConcentration(ps, casterId, castId, spellName, rounds, round),
    drop: dropConcentration,
    tag: tagConcentration,
    dropOrphaned: dropOrphanedConcentration,
    dropBarred: dropBarredConcentration,
};
