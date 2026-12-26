import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { fakeModule } from '@/lib/test/fake-modules';

fakeModule('@/lib/db', () => ({ prisma: { race: { findFirst: vi.fn() } } }));

import { ParticipantSide } from '@/lib/constants/battle';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import {
    participantSize,
    sizeIndex,
    sizeWithin,
} from '@/lib/utils/battle/participant/size';
import { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant/sources/from-unit';
import { revertOnZero } from '@/lib/utils/battle/transform/revert';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleParticipant } from '@/types/battle';
import type { TransformState } from '@/types/battle/participant-state';

const withGrid = (
    gridSize?: number,
    size?: BattleParticipant['abilities']['size']
) => {
    const p = createMockParticipant();

    return {
        ...p,
        abilities: { ...p.abilities, size },
        combatStats: { ...p.combatStats, gridSize },
    } as BattleParticipant;
};

describe('participantSize', () => {
    it('falls back to the grid footprint', () => {
        expect(participantSize(withGrid(1))).toBe('medium');
        expect(participantSize(withGrid(undefined))).toBe('medium');
        expect(participantSize(withGrid(2))).toBe('large');
        expect(participantSize(withGrid(3))).toBe('huge');
        expect(participantSize(withGrid(7))).toBe('gargantuan');
    });

    it('prefers the stamped size over the grid', () => {
        expect(participantSize(withGrid(1, 'tiny'))).toBe('tiny');
        expect(participantSize(withGrid(2, 'huge'), DEFAULT_RULES)).toBe(
            'huge'
        );
    });

    it('stamps the statblock size from a unit', async () => {
        const unit = {
            id: 'u',
            campaignId: 'c',
            name: 'Giant',
            raceId: null,
            level: 1,
            strength: 10,
            dexterity: 10,
            constitution: 10,
            intelligence: 10,
            wisdom: 10,
            charisma: 10,
            armorClass: 10,
            initiative: 0,
            speed: 30,
            gridSize: 1,
            maxHp: 10,
            proficiencyBonus: 2,
            attacks: [],
            knownSpells: [],
            avatar: null,
            createdAt: new Date(0),
            immunities: [],
            morale: 0,
            maxTargets: 1,
            minTargets: 1,
            abilities: [],
            levelScaling: null,
            sourceId: null,
            sourceHash: null,
            cr: 10,
            statblock: { size: 'huge' },
        } as never;

        const p = await createBattleParticipantFromUnit(
            unit,
            'b1',
            ParticipantSide.ENEMY,
            1,
            {},
            DEFAULT_RULES
        );

        expect(p.abilities.size).toBe('huge');
        expect(participantSize(p, DEFAULT_RULES)).toBe('huge');
    });

    it('reads the size through the WFRP rule system', () => {
        const rules = RulesetSchema.parse(WFRP_RULES);

        const p = createMockParticipant();

        const enormous = {
            ...p,
            abilities: {
                ...p.abilities,
                system: {
                    key: 'wfrp',
                    data: { characteristics: {}, stats: { size: 'enormous' } },
                },
            },
        } as unknown as BattleParticipant;

        expect(participantSize(enormous, rules)).toBe('huge');
    });
});

describe('sizeWithin', () => {
    it('checks the bounds', () => {
        expect(sizeWithin('large', { max: 'medium' })).toBe(false);
        expect(sizeWithin('large', { min: 'large' })).toBe(true);
        expect(sizeWithin('tiny', { min: 'small', max: 'large' })).toBe(false);
        expect(sizeIndex('huge')).toBeGreaterThan(sizeIndex('large'));
    });
});

describe('transform keeps and restores size', () => {
    it('reverts to the saved size after a tiny form', () => {
        const p = createMockParticipant();

        const saved = {
            maxHp: 30,
            currentHp: 30,
            tempHp: 0,
            armorClass: 12,
            speed: 30,
            status: p.combatStats.status,
            strength: 10,
            dexterity: 10,
            constitution: 10,
            modifiers: { strength: 0, dexterity: 0, constitution: 0 },
            attacks: [],
            size: 'large',
        } as unknown as TransformState['saved'];

        const shaped = {
            ...p,
            abilities: { ...p.abilities, size: 'tiny' },
            combatStats: { ...p.combatStats, currentHp: 0 },
            battleData: {
                ...p.battleData,
                transform: { unitId: 'f', castId: 'c', saved },
            },
        } as unknown as BattleParticipant;

        expect(participantSize(shaped)).toBe('tiny');

        const out = revertOnZero(shaped, shaped, 5);

        expect(out && participantSize(out.after)).toBe('large');
    });
});
