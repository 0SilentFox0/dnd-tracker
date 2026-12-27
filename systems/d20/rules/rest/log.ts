import { CharacterLogKind } from '@/lib/constants/characters/log';
import { textRef } from '@/lib/utils/battle/kit';
import { MANA_PICK } from '@/systems/d20/rules/rest/picked-levels';
import type { LogLine } from '@/types/text';

export function describeD20RestLog(
    kind: string,
    d: Record<string, unknown>
): LogLine | null {
    const num = (k: string) =>
        typeof d[k] === 'number' ? (d[k] as number) : 0;

    if (kind === CharacterLogKind.HIT_DIE)
        return {
            message: 'rest.log.hitDie',
            params: {
                die: num('die'),
                roll: num('roll'),
                healed: num('healed'),
                hpBefore: num('hpBefore'),
                hpAfter: num('hpAfter'),
            },
        };

    if (kind === CharacterLogKind.ARCANE_RECOVERY) return arcaneLine(d);

    return null;
}

/** The picks tell what came back; a line stored without the extra fields still reads */
function arcaneLine(d: Record<string, unknown>): LogLine {
    const picks = Object.entries((d.picks ?? {}) as Record<string, number>);

    if (picks.some(([key]) => key === MANA_PICK))
        return {
            message: 'rest.log.arcaneRecoveryMana',
            params: {
                pool:
                    (d.pool as string | undefined) ||
                    textRef('abilityText.derived.defaultMana'),
                amount: (d.mana as number | undefined) ?? 0,
            },
        };

    if (picks.some(([key]) => key.includes(':')))
        return {
            message: 'rest.log.arcaneRecoveryCopies',
            params: {
                count: picks.reduce((sum, [, n]) => sum + n, 0),
                listed: d.copies ? 'yes' : 'no',
                copies: (d.copies as string | undefined) ?? '',
            },
        };

    return {
        message: 'rest.log.arcaneRecovery',
        params: { levels: (d.levels as number | undefined) ?? 0 },
    };
}
