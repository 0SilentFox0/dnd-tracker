import { isRecord } from '@/lib/utils/common/is-record';
import {
    defineModuleExt,
    participantExt,
} from '@/lib/utils/rules/systems/module-ext';
import type { LegacyShape } from '@/lib/utils/rules/systems/types';
import { D20_STATE } from '@/systems/d20/rules/public';
import type { BattleParticipant } from '@/types/battle';

type BattleData = BattleParticipant['battleData'];

export interface LairState {
    active: boolean;
    usedRound?: number;
    lastKey?: string;
    baseResistances: number;
}

const parseLair = (raw: unknown): LairState | undefined =>
    isRecord(raw) &&
    typeof raw.active === 'boolean' &&
    typeof raw.baseResistances === 'number' &&
    Number.isFinite(raw.baseResistances)
        ? {
              active: raw.active,
              baseResistances: raw.baseResistances,
              ...(typeof raw.usedRound === 'number' && {
                  usedRound: raw.usedRound,
              }),
              ...(typeof raw.lastKey === 'string' && { lastKey: raw.lastKey }),
          }
        : undefined;

export const LAIR = participantExt(
    defineModuleExt(D20_STATE, 'lair', { parse: parseLair })
);

// legacy read stays while the snapshot keeps `battleData.lair` (save never rewrites an unchanged snapshot); drop only if active-battles-report shows legacyBattleData lair = 0 and legacyResistSpent = 0 on prod
const legacyLair = (battleData: BattleData): Record<string, unknown> | null => {
    const raw = (battleData as unknown as Record<string, unknown>).lair;

    return isRecord(raw) ? raw : null;
};

export const lairStateOf = (p: BattleParticipant): LairState | undefined =>
    LAIR.of(p) ?? parseLair(legacyLair(p.battleData));

export const resistSpentOf = (p: BattleParticipant): number => {
    const own = p.battleData.legendary?.resistSpent;

    if (own !== undefined) return own;

    const legacy = legacyLair(p.battleData)?.resistSpent;

    return typeof legacy === 'number' ? legacy : 0;
};

/** Battle data with the state in the d20 slot; the pre-ext `battleData.lair` snapshot form stays readable through the fallback above */
export const lairStateData = (
    p: BattleParticipant,
    lair: LairState
): Partial<BattleData> => LAIR.patch(p, lair);

const withoutLegacyLair = (battleData: BattleData): BattleData =>
    Object.fromEntries(
        Object.entries(battleData).filter(([k]) => k !== 'lair')
    ) as BattleData;

export const legacyResistSpentShape: LegacyShape = {
    id: 'resistSpent',
    present: ({ snapshot }) => {
        const data = isRecord(snapshot) ? snapshot.battleData : undefined;

        if (!isRecord(data)) return false;

        const { lair, legendary } = data;

        return (
            isRecord(lair) &&
            typeof lair.resistSpent === 'number' &&
            !(isRecord(legendary) && legendary.resistSpent !== undefined)
        );
    },
};

/** Moves the pre-ext `battleData.lair` into `ext.lair`; its spent resistances go to `legendary.resistSpent` */
export function upgradeLairState(battleData: BattleData): BattleData {
    const legacy = legacyLair(battleData);

    if (!legacy) return battleData;

    const owner = { battleData } as BattleParticipant;

    const state = LAIR.of(owner) ?? parseLair(legacy);

    const spent = resistSpentOf(owner);

    const stripped = withoutLegacyLair(battleData);

    const next = {
        ...stripped,
        ...(battleData.legendary && {
            legendary: { ...battleData.legendary, resistSpent: spent },
        }),
    };

    return state
        ? {
              ...next,
              ...lairStateData(
                  { battleData: next } as BattleParticipant,
                  state
              ),
          }
        : next;
}
