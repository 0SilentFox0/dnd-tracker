import { describe, expect, it } from 'vitest';

import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { skillLedgerView } from '@/systems/d20/rules/hero/skill-view';
import type { BackgroundData } from '@/systems/d20/types/backgrounds';
import type { GameClassData } from '@/systems/d20/types/classes';

const scores = {
    strength: 10,
    dexterity: 10,
    constitution: 10,
    intelligence: 10,
    wisdom: 14,
    charisma: 10,
};

const bg = {
    id: 'bg',
    skillProficiencies: ['perception'],
    choices: [],
} as unknown as BackgroundData;

const cls = (extra: Partial<GameClassData> = {}) =>
    ({
        id: 'c1',
        proficiencies: { armor: [], weapons: [], tools: [] },
        skillChoices: { count: 2, from: ['arcana', 'history'] },
        subclasses: [],
        features: [],
        ...extra,
    }) as unknown as GameClassData;

const view = (
    over: {
        classData?: GameClassData | null;
        manual?: unknown;
        backgroundId?: string | null;
        classLevel?: number;
        rules?: Ruleset;
    } = {}
) =>
    skillLedgerView({
        rules: over.rules ?? DEFAULT_RULES,
        level: 1,
        scores,
        state: {
            backgroundId:
                over.backgroundId === undefined ? 'bg' : over.backgroundId,
            raceChoices: {},
            feats: [],
            classes:
                over.classData === null
                    ? []
                    : [{ classId: 'c1', level: over.classLevel ?? 1 }],
        },
        refs: {
            race: null,
            classesById: { c1: over.classData ?? cls() },
            featsById: {},
            backgroundsById: { bg },
        },
        classMode: true,
        manual: over.manual ?? {},
    });

const rowOf = (v: ReturnType<typeof view>, skill: string) =>
    v.rows.find((r) => r.skill === skill)!;

describe('skillLedgerView', () => {
    it('shows background proficiency with the live modifier', () => {
        const r = rowOf(view(), 'perception');

        expect(r.level).toBe(1);
        expect(r.bonus).toBe(4);
        expect(r.sources).toEqual([{ kind: 'background' }]);
    });

    it('counts manual class-list flags as class picks', () => {
        const v = view({ manual: { arcana: true } });

        expect(rowOf(v, 'arcana').sources).toEqual([{ kind: 'class' }]);
        expect(v.budget).toContainEqual({
            source: 'class',
            picked: 1,
            allowed: 2,
        });
    });

    it('counts any manual flag when the class names no list', () => {
        const v = view({
            classData: cls({ skillChoices: { count: 3, from: [] } }),
            manual: { stealth: true, perception: true },
        });

        expect(rowOf(v, 'stealth').sources).toEqual([{ kind: 'class' }]);
        expect(v.budget).toContainEqual({
            source: 'class',
            picked: 1,
            allowed: 3,
        });
    });

    it('keeps a manual expertise level as a manual source', () => {
        expect(rowOf(view({ manual: { arcana: 2 } }), 'arcana').level).toBe(2);
    });

    it('applies the half proficiency flag from class level 2', () => {
        const classData = cls({
            proficiencies: { armor: [], weapons: [], tools: [], half: true },
        });

        expect(rowOf(view({ classData, classLevel: 1 }), 'stealth').level).toBe(
            0
        );
        expect(rowOf(view({ classData, classLevel: 2 }), 'stealth').level).toBe(
            0.5
        );
    });

    it('lists the skills of the system and none when it has no skill section', () => {
        expect(view().rows.map((r) => r.skill)).toEqual(
            ruleSystemOf(DEFAULT_RULES).sheet!.skills!.map((s) => s.id)
        );
        expect(
            view({ rules: { ...DEFAULT_RULES, system: { key: 'wfrp' } } }).rows
        ).toEqual([]);
    });

    it('survives no class and no background', () => {
        const v = view({ classData: null, backgroundId: null });

        expect(v.rows.every((r) => r.level === 0)).toBe(true);
        expect(v.budget).toEqual([]);
    });
});
