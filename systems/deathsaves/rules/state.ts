import { removeEffects } from '@/lib/utils/battle/kit';
import { isRecord } from '@/lib/utils/common/records/is-record';
import {
    defineModuleExt,
    participantExt,
} from '@/lib/utils/rules/systems/module-ext';
import { D20_STATE } from '@/systems/d20/rules/public';
import type { BattleParticipant } from '@/types/battle';

export interface DeathSaves {
    successes: number;
    failures: number;
    stable: boolean;
}

const finite = (v: unknown): v is number =>
    typeof v === 'number' && Number.isFinite(v);

const parseDeathSaves = (raw: unknown): DeathSaves | undefined =>
    isRecord(raw) && finite(raw.successes) && finite(raw.failures)
        ? {
              successes: raw.successes,
              failures: raw.failures,
              stable: raw.stable === true,
          }
        : undefined;

export const DEATH_SAVES = participantExt(
    defineModuleExt(D20_STATE, 'deathsaves', {
        parse: parseDeathSaves,
        legacy: {
            fields: ['deathSaves'],
            read: (data) => parseDeathSaves(data.deathSaves),
        },
    })
);

export const DEATH_SAVES_TIMED_KEY = 'death-saves:unconscious';

export const FRESH_DEATH_SAVES = { successes: 0, failures: 0, stable: false };

export const deathSavesOf = DEATH_SAVES.of;

/** Counters live in the d20 slot; the neutral `dying` flag lets core ask "who lies at 0 HP" without knowing them */
export const withDeathSaves = (
    p: BattleParticipant,
    saves: DeathSaves | undefined
): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        ...DEATH_SAVES.patch(p, saves),
        ...(saves
            ? { dying: true as const }
            : p.battleData.dying !== undefined && { dying: undefined }),
    },
});

export function clearDeathSaves(p: BattleParticipant): BattleParticipant {
    if (!deathSavesOf(p)) return p;

    const cleared = withDeathSaves(p, undefined);

    return removeEffects(cleared, (e) => e.abilityKey === DEATH_SAVES_TIMED_KEY)
        .participant;
}
