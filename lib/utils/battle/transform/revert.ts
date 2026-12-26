import { CombatStatus } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { applyRawDamage } from '@/lib/utils/abilities/engine/effects/hp';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { isFallen } from '@/lib/utils/battle/grid/occupancy';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { TransformState } from '@/types/battle/participant-state';
import type { LogLine } from '@/types/text';

export const transformKey = (castId: string) => `transform:${castId}`;

export function restoreSaved(
    p: BattleParticipant,
    t: TransformState
): BattleParticipant {
    const { saved } = t;

    const { transform: _transform, ...battleData } = p.battleData;

    const { movement, creatureType, size } = saved;

    const { creatureType: _type, size: _size, ...abilities } = p.abilities;

    const stripped = removeEffects(
        { ...p, battleData },
        (e) => e.abilityKey === transformKey(t.castId)
    ).participant;

    return {
        ...stripped,
        abilities: {
            ...abilities,
            ...(creatureType && { creatureType }),
            ...(size && { size }),
            strength: saved.strength,
            dexterity: saved.dexterity,
            constitution: saved.constitution,
            modifiers: { ...p.abilities.modifiers, ...saved.modifiers },
        },
        combatStats: {
            ...p.combatStats,
            maxHp: saved.maxHp,
            ...(t.hpMode !== 'tempHp' && {
                currentHp: saved.currentHp,
                tempHp: saved.tempHp,
                status: saved.status,
            }),
            armorClass: saved.armorClass,
            speed: saved.speed,
            ...(saved.gridSize !== undefined
                ? { gridSize: saved.gridSize }
                : {}),
        },
        battleData: {
            ...stripped.battleData,
            attacks: saved.attacks,
            ...(movement ? { movement } : { movement: undefined }),
        },
    };
}

export function revertOnZero(
    before: BattleParticipant,
    after: BattleParticipant,
    amount: number
): {
    before: BattleParticipant;
    after: BattleParticipant;
    overflow: number;
} | null {
    const t = before.battleData.transform ?? after.battleData.transform;

    if (!t) return null;

    if (t.hpMode === 'tempHp') {
        if (after.combatStats.tempHp > 0) return null;

        return {
            before: restoreSaved(before, t),
            after: restoreSaved(after, t),
            overflow: 0,
        };
    }

    if (after.combatStats.currentHp > 0) return null;

    const overflow = Math.max(
        0,
        amount - before.combatStats.currentHp - before.combatStats.tempHp
    );

    const real = restoreSaved(after, t);

    return { before: real, after: applyRawDamage(real, overflow), overflow };
}

const expired = (
    p: BattleParticipant,
    round: number,
    ps: BattleParticipant[],
    rules: Ruleset
) => {
    const t = p.battleData.transform;

    if (!t) return false;

    return (
        (t.expiresRound !== undefined && round > t.expiresRound) ||
        !ruleSystemOf(rules).magic.sustain.anchorLive(ps, t.concentrationOf) ||
        (t.hpMode === 'tempHp' && p.combatStats.tempHp <= 0) ||
        !p.battleData.activeEffects.some(
            (e) => e.abilityKey === transformKey(t.castId)
        ) ||
        isFallen(p)
    );
};

export function revertExpiredTransforms(
    ps: BattleParticipant[],
    round: number,
    rules: Ruleset
): { participants: BattleParticipant[]; messages: LogLine[] } {
    if (!ps.some((p) => expired(p, round, ps, rules)))
        return { participants: ps, messages: [] };

    const messages: LogLine[] = [];

    const participants = ps.map((p) => {
        if (!expired(p, round, ps, rules)) return p;

        const t = p.battleData.transform as TransformState;

        const restored = restoreSaved(p, t);

        messages.push(
            textRef('battleLog.transform.reverted', { name: p.basicInfo.name })
        );

        return p.combatStats.status === CombatStatus.DEAD
            ? {
                  ...restored,
                  combatStats: {
                      ...restored.combatStats,
                      currentHp: 0,
                      status: CombatStatus.DEAD,
                  },
              }
            : restored;
    });

    return { participants, messages };
}
