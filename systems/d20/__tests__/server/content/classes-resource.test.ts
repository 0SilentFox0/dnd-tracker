import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
    gameClass: { create: vi.fn(), update: vi.fn(), deleteMany: vi.fn() },
    character: { count: vi.fn() },
}));

const nameTaken = vi.hoisted(() => vi.fn());

vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/cache/reference-data', () => ({
    getCachedClasses: vi.fn(async () => []),
}));
vi.mock('@/systems/d20/server/content/class-name', () => ({
    classNameTaken: nameTaken,
}));

import { API_ERRORS } from '@/lib/constants/api-errors';
import type { Actor } from '@/lib/utils/api/access/actor';
import { createClassSchema, updateClassSchema } from '@/systems/d20/rules/classes/schema';
import { classesResource } from '@/systems/d20/server/content/classes';

const actor: Actor = {
    campaignId: 'c1',
    userId: 'u',
    isDM: true,
    via: 'session',
    scopes: null,
};

describe('classesResource', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        nameTaken.mockResolvedValue(false);
        db.character.count.mockResolvedValue(0);
    });

    it('creates with schema defaults', async () => {
        await classesResource.create(
            actor,
            createClassSchema.parse({ name: 'Воїн' })
        );

        expect(db.gameClass.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                campaignId: 'c1',
                name: 'Воїн',
                hitDie: 8,
                caster: 'none',
                spellcastingAbility: null,
                subclassLevel: null,
            }),
        });
    });

    it('taken name → 409', async () => {
        nameTaken.mockResolvedValue(true);

        await expect(
            classesResource.create(
                actor,
                createClassSchema.parse({ name: 'Воїн' })
            )
        ).rejects.toMatchObject({ status: 409 });
        expect(db.gameClass.create).not.toHaveBeenCalled();
    });

    it('remove with characters using the class → 409 CLASS_IN_USE', async () => {
        db.character.count.mockResolvedValue(1);

        await expect(
            classesResource.remove(actor, { id: 'k1' } as never)
        ).rejects.toMatchObject({
            message: API_ERRORS.CLASS_IN_USE,
            status: 409,
        });
        expect(db.character.count).toHaveBeenCalledWith({
            where: {
                campaignId: 'c1',
                classes: { array_contains: [{ classId: 'k1' }] },
            },
        });
        expect(db.gameClass.deleteMany).not.toHaveBeenCalled();
    });

    it('remove without characters deletes', async () => {
        await classesResource.remove(actor, { id: 'k1' } as never);

        expect(db.gameClass.deleteMany).toHaveBeenCalledWith({
            where: { id: 'k1', campaignId: 'c1' },
        });
    });

    it('PATCH with only columns validates stored feature refs against the new columns', async () => {
        const features = [
            {
                level: 2,
                abilities: [
                    {
                        id: 'a',
                        name: 'A',
                        trigger: { event: 'bonusAction' },
                        effects: [{ kind: 'note', text: 'x' }],
                        limits: {
                            perRest: {
                                rest: 'short',
                                uses: { scale: 'focus' },
                            },
                        },
                    },
                ],
            },
        ];

        const existing = {
            id: 'k1',
            name: 'Monk',
            features,
            subclasses: [],
            columns: [
                { key: 'focus', label: 'Focus', values: Array(20).fill('2') },
            ],
        };

        await expect(
            classesResource.update(actor, existing as never, { columns: [] })
        ).rejects.toMatchObject({
            message: API_ERRORS.CLASS_COLUMN_UNKNOWN,
            status: 400,
        });
        expect(db.gameClass.update).not.toHaveBeenCalled();
    });
});

describe('classesResource half proficiency', () => {
    it('schema accepts proficiencies.half and create stores it', async () => {
        const data = createClassSchema.parse({
            name: 'Bard',
            proficiencies: { armor: [], weapons: [], tools: [], half: true },
        });

        expect(data.proficiencies.half).toBe(true);

        await classesResource.create(actor, data);

        expect(db.gameClass.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                proficiencies: expect.objectContaining({ half: true }),
            }),
        });
    });

    it('PATCH of proficiencies without the flag keeps the stored one', async () => {
        const existing = {
            id: 'k1',
            name: 'Bard',
            proficiencies: { armor: [], weapons: [], tools: [], half: true },
        } as never;

        await classesResource.update(
            actor,
            existing,
            updateClassSchema.parse({
                proficiencies: { armor: ['Light'], weapons: [], tools: [] },
            })
        );

        expect(db.gameClass.update).toHaveBeenCalledWith({
            where: { id: 'k1' },
            data: expect.objectContaining({
                proficiencies: expect.objectContaining({
                    armor: ['Light'],
                    half: true,
                }),
            }),
        });
    });

    it('an explicit false clears the flag', async () => {
        const existing = {
            id: 'k1',
            name: 'Bard',
            proficiencies: { armor: [], weapons: [], tools: [], half: true },
        } as never;

        await classesResource.update(
            actor,
            existing,
            updateClassSchema.parse({
                proficiencies: {
                    armor: [],
                    weapons: [],
                    tools: [],
                    half: false,
                },
            })
        );

        expect(db.gameClass.update).toHaveBeenCalledWith({
            where: { id: 'k1' },
            data: expect.objectContaining({
                proficiencies: expect.objectContaining({ half: false }),
            }),
        });
    });
});
