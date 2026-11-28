import { prisma } from '@/lib/db';
import { createBattleParticipantFromCharacter } from '@/lib/server/battles/participant/from-character';
import { loadUnitRace } from '@/lib/server/battles/participant/load-race';
import { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant';

export type CharacterRow = Parameters<
    typeof createBattleParticipantFromCharacter
>[0] & { campaignId: string };

export type UnitRow = Parameters<typeof createBattleParticipantFromUnit>[0] & {
    campaignId: string;
};

export interface SourceLoaders {
    loadCharacter(id: string): Promise<CharacterRow | null>;
    loadUnit(id: string, campaignId: string): Promise<UnitRow | null>;
    loadRace: typeof loadUnitRace;
    fromCharacter: typeof createBattleParticipantFromCharacter;
    fromUnit: typeof createBattleParticipantFromUnit;
}

export const defaultSourceLoaders: SourceLoaders = {
    loadCharacter: (id) =>
        prisma.character.findUnique({
            where: { id },
            include: { inventory: true },
        }) as Promise<CharacterRow | null>,
    loadUnit: (id, campaignId) =>
        prisma.unit.findFirst({
            where: { id, campaignId },
        }) as Promise<UnitRow | null>,
    loadRace: loadUnitRace,
    fromCharacter: createBattleParticipantFromCharacter,
    fromUnit: createBattleParticipantFromUnit,
};
