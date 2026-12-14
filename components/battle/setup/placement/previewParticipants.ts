import { CombatStatus, ParticipantSourceType } from '@/lib/constants/battle';
import type { StartSlot } from '@/lib/utils/battle/placement';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle-grid';
import type { SetupCharacter, SetupUnit } from '@/types/battle-setup';

export interface SlotFace {
    name: string;
    avatar: string | null;
}

export function slotFaces(
    slots: StartSlot[],
    roster: { units: SetupUnit[]; characters: SetupCharacter[] }
): Map<string, SlotFace> {
    const total = new Map<string, number>();

    for (const s of slots) {
        const k = `${s.type}:${s.id}`;

        total.set(k, (total.get(k) ?? 0) + 1);
    }

    return new Map(
        slots.map((s) => {
            const source =
                s.type === ParticipantSourceType.UNIT
                    ? roster.units.find((u) => u.id === s.id)
                    : roster.characters.find((c) => c.id === s.id);

            const base = source?.name ?? s.id;

            const many = (total.get(`${s.type}:${s.id}`) ?? 0) > 1;

            return [
                s.key,
                {
                    name: many ? `${base} ${s.index + 1}` : base,
                    avatar: source?.avatar ?? null,
                },
            ];
        })
    );
}

export function previewParticipantsOf({
    slots,
    positions,
    faces,
    sizeOf,
}: {
    slots: StartSlot[];
    positions: Record<string, GridPoint | null>;
    faces: Map<string, SlotFace>;
    sizeOf: (slot: StartSlot) => number;
}): BattleParticipant[] {
    return slots.flatMap((slot) => {
        const position = positions[slot.key];

        if (!position) return [];

        const face = faces.get(slot.key);

        // the map reads only these fields for a token; the rest is zeroed filler
        return [
            {
                basicInfo: {
                    id: slot.key,
                    battleId: '',
                    sourceId: slot.id,
                    sourceType: slot.type,
                    name: face?.name ?? slot.id,
                    avatar: face?.avatar ?? undefined,
                    side: slot.side,
                    controlledBy: '',
                },
                abilities: { level: 1 },
                combatStats: {
                    maxHp: 1,
                    currentHp: 1,
                    tempHp: 0,
                    armorClass: 0,
                    speed: 0,
                    gridSize: sizeOf(slot),
                    morale: 0,
                    status: CombatStatus.ACTIVE,
                    minTargets: 1,
                    maxTargets: 1,
                },
                spellcasting: { spellSlots: {}, knownSpells: [] },
                battleData: {
                    attacks: [],
                    activeEffects: [],
                    equippedArtifacts: [],
                    resolvedAbilities: [],
                    position,
                },
                actionFlags: {
                    hasUsedAction: false,
                    hasUsedBonusAction: false,
                    hasUsedReaction: false,
                    hasExtraTurn: false,
                },
            } as unknown as BattleParticipant,
        ];
    });
}
