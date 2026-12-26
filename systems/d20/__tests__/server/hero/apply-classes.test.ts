import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { getCachedClasses } from '@/lib/cache/reference-data';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { validateClassEntries } from '@/systems/d20/rules/classes/application';
import { applyClasses } from '@/systems/d20/server/hero/apply-classes';
import type { GameClassData } from '@/systems/d20/types/classes';

vi.mock('@/lib/cache/reference-data', () => ({ getCachedClasses: vi.fn() }));

const cls = (over: Partial<GameClassData> = {}): GameClassData => ({
    id: 'c1',
    name: 'Воїн',
    icon: null,
    color: null,
    hitDie: 10,
    savingThrows: [],
    proficiencies: { armor: [], weapons: [], tools: [] },
    skillChoices: { count: 0, from: [] },
    caster: 'none',
    spellcastingAbility: null,
    features: [],
    subclassLevel: null,
    subclasses: [],
    ...over,
});

const row = (c: GameClassData) => ({
    ...c,
    campaignId: 'camp',
    proficiencies: c.proficiencies,
    skillChoices: c.skillChoices,
    subclasses: c.subclasses,
    features: [],
});

const ON = { ...DEFAULT_RULES, classes: { enabled: true } };

const base = {
    campaignId: 'camp',
    rules: ON,
    maxLevel: 20,
    spellcastingAbility: null,
};

describe('validateClassEntries', () => {
    const champ = { id: 's1', name: 'Чемпіон', features: [] };

    it('rejects unknown class', () => {
        expect(
            validateClassEntries([{ classId: 'x', level: 1 }], {}, 20)
        ).toEqual({ error: API_ERRORS.CLASS_NOT_FOUND });
    });

    it('rejects subclass before subclassLevel', () => {
        expect(
            validateClassEntries(
                [{ classId: 'c1', subclassId: 's1', level: 2 }],
                { c1: cls({ subclassLevel: 3, subclasses: [champ] }) },
                20
            )
        ).toEqual({
            error: API_ERRORS.SUBCLASS_TOO_EARLY,
            params: { level: 3 },
        });
    });

    it('rejects subclass of another class', () => {
        const byId = {
            c1: cls({ subclassLevel: 3, subclasses: [champ] }),
            c2: cls({ id: 'c2', subclassLevel: 3 }),
        };

        expect(
            validateClassEntries(
                [{ classId: 'c2', subclassId: 's1', level: 5 }],
                byId,
                20
            )
        ).toEqual({ error: API_ERRORS.SUBCLASS_NOT_FOUND });
    });

    it('accepts subclass at subclassLevel', () => {
        expect(
            validateClassEntries(
                [{ classId: 'c1', subclassId: 's1', level: 3 }],
                { c1: cls({ subclassLevel: 3, subclasses: [champ] }) },
                20
            )
        ).toBeNull();
    });

    it('rejects total level above campaign max', () => {
        expect(
            validateClassEntries(
                [{ classId: 'c1', level: 12 }],
                { c1: cls() },
                10
            )
        ).toEqual({
            error: API_ERRORS.MAX_LEVEL_EXCEEDED,
            params: { max: 10 },
        });
    });
});

describe('applyClasses', () => {
    beforeEach(() => {
        vi.mocked(getCachedClasses).mockResolvedValue([
            row(cls()),
            row(
                cls({
                    id: 'c2',
                    name: 'Чаклун',
                    caster: 'pact',
                    spellcastingAbility: 'charisma',
                })
            ),
        ] as never);
    });

    it('rejects classes when rules disabled', async () => {
        expect(
            await applyClasses({
                ...base,
                rules: DEFAULT_RULES,
                entries: [{ classId: 'c1', level: 1 }],
            })
        ).toMatchObject({ ok: false, status: 422 });
    });

    it('empty entries change nothing', async () => {
        expect(
            await applyClasses({ ...base, rules: DEFAULT_RULES, entries: [] })
        ).toEqual({ ok: true, data: null });
    });

    it('rejects unknown class', async () => {
        expect(
            await applyClasses({
                ...base,
                entries: [{ classId: 'zz', level: 1 }],
            })
        ).toMatchObject({ ok: false, error: API_ERRORS.CLASS_NOT_FOUND });
    });

    it('derives level, label and slots', async () => {
        const res = await applyClasses({
            ...base,
            entries: [
                { classId: 'c1', level: 3 },
                { classId: 'c2', level: 2 },
            ],
        });

        expect(res).toMatchObject({
            ok: true,
            data: {
                level: 5,
                class: 'Воїн 3 / Чаклун 2',
                subclass: null,
                spellSlots: { pact: { level: 1, max: 2, current: 2 } },
                spellcastingAbility: 'charisma',
            },
        });
    });

    it('inside a write the rows come through its client, not the cache', async () => {
        const findMany = vi.fn(async () => [row(cls())]);

        vi.mocked(getCachedClasses).mockClear();

        const res = await applyClasses({
            ...base,
            entries: [{ classId: 'c1', level: 3 }],
            db: { gameClass: { findMany } } as never,
        });

        expect(res).toMatchObject({ ok: true, data: { level: 3 } });
        expect(findMany).toHaveBeenCalledWith({
            where: { campaignId: 'camp', id: { in: ['c1'] } },
        });
        expect(getCachedClasses).not.toHaveBeenCalled();
    });

    it('keeps manual spellcasting ability', async () => {
        const res = await applyClasses({
            ...base,
            spellcastingAbility: 'wisdom',
            entries: [{ classId: 'c2', level: 1 }],
        });

        expect(res).toMatchObject({
            ok: true,
            data: { spellcastingAbility: undefined },
        });
    });
});

describe('applyClasses spellcastingAbility', () => {
    beforeEach(() => vi.mocked(getCachedClasses).mockReset());

    it('не персиститься, якщо ключова характеристика класу поза списком заклинальних', async () => {
        vi.mocked(getCachedClasses).mockResolvedValue([
            row(cls({ caster: 'half', spellcastingAbility: 'strength' })),
        ] as never);

        const res = await applyClasses({
            ...base,
            entries: [{ classId: 'c1', level: 3 }],
        });

        expect(res.ok && res.data?.spellcastingAbility).toBeUndefined();
    });

    it('мудрість зберігається', async () => {
        vi.mocked(getCachedClasses).mockResolvedValue([
            row(cls({ caster: 'full', spellcastingAbility: 'wisdom' })),
        ] as never);

        const res = await applyClasses({
            ...base,
            entries: [{ classId: 'c1', level: 3 }],
        });

        expect(res.ok && res.data?.spellcastingAbility).toBe('wisdom');
    });
});
