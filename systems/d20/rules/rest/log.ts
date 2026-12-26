import { CharacterLogKind } from '@/lib/constants/characters/log';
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

    if (kind === CharacterLogKind.ARCANE_RECOVERY)
        return {
            message: 'rest.log.arcaneRecovery',
            params: { levels: num('levels') },
        };

    return null;
}
