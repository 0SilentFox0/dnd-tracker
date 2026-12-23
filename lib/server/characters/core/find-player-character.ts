import { CharacterStatus, CharacterType } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';

export const findPlayerCharacterId = (campaignId: string, userId: string) =>
    prisma.character.findFirst({
        where: {
            campaignId,
            controlledBy: userId,
            type: CharacterType.PLAYER,
        },
        orderBy: { createdAt: 'desc' },
        select: { id: true },
    });

export const findPendingDraft = (campaignId: string, userId: string) =>
    prisma.character.findFirst({
        where: {
            campaignId,
            controlledBy: userId,
            type: CharacterType.PLAYER,
            status: CharacterStatus.PENDING,
        },
        select: {
            id: true,
            name: true,
            race: true,
            class: true,
            classes: true,
            archetype: true,
            alignment: true,
            background: true,
            avatar: true,
            strength: true,
            dexterity: true,
            constitution: true,
            intelligence: true,
            wisdom: true,
            charisma: true,
            characteristics: true,
            primaryAbility: true,
            goals: true,
            campaignId: true,
            backgroundId: true,
            backgroundChoices: true,
            backgroundFeatPicks: true,
            raceChoices: true,
            feats: true,
            skills: true,
        },
    });
