import { CombatStatus } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/text-ref';
import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

const expired = (
    p: BattleParticipant,
    round: number,
    ps: BattleParticipant[],
    rules: Ruleset
) => {
    const object = p.battleData.summonLife ?? p.battleData.object;

    const casterId = p.battleData.summonLife?.casterId;

    const caster = casterId
        ? ps.find((c) => c.basicInfo.id === casterId)
        : undefined;

    const casterGone =
        !!casterId &&
        (!caster || !isActive(caster) || caster.combatStats.currentHp <= 0);

    return (
        !!object &&
        isActive(p) &&
        (casterGone ||
            (object.expiresRound !== undefined &&
                round > object.expiresRound) ||
            !ruleSystemOf(rules).magic.sustain.anchorLive(
                ps,
                object.concentrationOf
            ))
    );
};

export function dismissExpiredSummons(
    ps: BattleParticipant[],
    round: number,
    rules: Ruleset
): { participants: BattleParticipant[]; messages: LogLine[] } {
    if (!ps.some((p) => expired(p, round, ps, rules)))
        return { participants: ps, messages: [] };

    const messages: LogLine[] = [];

    const participants = ps.map((p) => {
        if (!expired(p, round, ps, rules)) return p;

        const { position: _position, ...battleData } = p.battleData;

        messages.push(
            textRef('battleLog.summon.vanishes', { name: p.basicInfo.name })
        );

        return {
            ...p,
            combatStats: { ...p.combatStats, status: CombatStatus.DEAD },
            battleData: { ...battleData, dismissed: true },
        };
    });

    return { participants, messages };
}
