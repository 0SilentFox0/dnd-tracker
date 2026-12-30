import {
    MODULE_COMBAT_STATS,
    type ModuleCombatStat,
} from '@/lib/utils/battle/combat-stats';
import { MAP_MODE_REGISTRY } from '@/lib/utils/battle/modes/registry';
import { asRecord } from '@/lib/utils/common/records/json';
import { stableStringify } from '@/lib/utils/common/records/stable-stringify';
import type { BattleParticipantPatch } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';

type PatchableFields = {
    [K in keyof BattleParticipant]?: ReadonlyArray<
        | keyof BattleParticipant[K]
        | (K extends 'combatStats' ? ModuleCombatStat : never)
    >;
};

const CORE_PATCHABLE_FIELDS = {
    basicInfo: ['side', 'controlledBy'],
    abilities: ['initiative'],
    combatStats: ['currentHp', 'tempHp', 'maxHp', ...MODULE_COMBAT_STATS, 'status'],
    spellcasting: ['spellSlots'],
    battleData: [
        'activeEffects',
        'abilityUsage',
        'pendingExtraActions',
        'actionBudget',
        'forcedAction',
        'restrictedActions',
        'position',
        'movementUsed',
        'turnStartPosition',
        'returnedThisTurn',
        'airborne',
        'hazardHitRound',
        'zoneHits',
        'pendingHits',
        'dying',
        'dormant',
        'escaped',
        'mazeWakeRound',
        'pendingChecks',
        'strikeBacks',
        'lastCheck',
        'scales',
        'turnResume',
        'turnPausedAt',
        'extraTurnRound',
        'mechanicsTurnRound',
        'regenRound',
        'ingredientStock',
        'ammo',
        'reload',
        'system',
        // of the snapshot, reset by the start of a turn: a whole participant for them would not fit a message
        'legendary',
        'extraMovement',
        'movementClosed',
        'readied',
        'attacksLeft',
        'boundAttacks',
    ],
    actionFlags: [
        'hasUsedAction',
        'hasUsedBonusAction',
        'hasUsedReaction',
        'hasExtraTurn',
    ],
} as const satisfies PatchableFields;

const modePatchableFields = Object.values(MAP_MODE_REGISTRY).flatMap(
    (m) => m.server.patchableFields ?? []
) as Array<keyof BattleParticipant['battleData']>;

export const PATCHABLE_PARTICIPANT_FIELDS: PatchableFields = {
    ...CORE_PATCHABLE_FIELDS,
    battleData: [...CORE_PATCHABLE_FIELDS.battleData, ...modePatchableFields],
};

/** Fields of `battleData` whose removal a patch can tell; any other one takes the whole participant */
const CLEARABLE: ReadonlySet<string> = new Set([
    'actionBudget',
    'forcedAction',
    'restrictedActions',
    'returnedThisTurn',
    'extraMovement',
    'movementClosed',
    'readied',
    'attacksLeft',
    'boundAttacks',
    'pendingChecks',
    'turnResume',
    'turnPausedAt',
]);

export const FULL_PARTICIPANT = 'full';

function withoutPatched(p: BattleParticipant): Record<string, unknown> {
    const out: Record<string, unknown> = { ...p };

    for (const [section, fields] of Object.entries(
        PATCHABLE_PARTICIPANT_FIELDS
    )) {
        const rest = { ...asRecord(out[section]) };

        for (const field of fields) delete rest[field as string];

        out[section] = rest;
    }

    return out;
}

/** Whether nothing but patched fields differs, whichever column of the store holds them */
export const isToldByPatch = (
    before: BattleParticipant,
    after: BattleParticipant
): boolean =>
    stableStringify(withoutPatched(before)) ===
    stableStringify(withoutPatched(after));

export function buildParticipantPatch(
    before: BattleParticipant,
    after: BattleParticipant
): BattleParticipantPatch | typeof FULL_PARTICIPANT | null {
    const patch: Record<string, Record<string, unknown>> = {};

    const cleared: string[] = [];

    for (const [section, fields] of Object.entries(
        PATCHABLE_PARTICIPANT_FIELDS
    )) {
        const prev = asRecord(before[section as keyof BattleParticipant]);

        const next = asRecord(after[section as keyof BattleParticipant]);

        for (const field of fields) {
            if (stableStringify(prev[field]) === stableStringify(next[field]))
                continue;

            if (next[field] === undefined) {
                if (section !== 'battleData' || !CLEARABLE.has(field as string))
                    return FULL_PARTICIPANT;

                cleared.push(field as string);
                continue;
            }

            patch[section] = { ...patch[section], [field]: next[field] };
        }
    }

    return Object.keys(patch).length === 0 && cleared.length === 0
        ? null
        : {
              id: after.basicInfo.id,
              ...patch,
              ...(cleared.length > 0 && { cleared }),
          };
}
