// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useCharacterForm } from '@/lib/hooks/characters';
import type { GameClassData } from '@/systems/d20/types/classes';

describe('useCharacterForm', () => {
    it("без мертвих прив'язок: roleplay, мови, known spells", () => {
        const { result } = renderHook(() =>
            useCharacterForm({ onSubmit: vi.fn() })
        );

        for (const key of [
            'roleplay',
            'addLanguage',
            'removeLanguage',
            'addKnownSpell',
            'removeKnownSpell',
        ]) {
            expect(result.current).not.toHaveProperty(key);
        }

        expect(Object.keys(result.current.spellcasting)).toEqual([
            'data',
            'set',
        ]);
        expect(result.current.formData.roleplay).toEqual({
            languages: [],
            proficiencies: {},
            immunities: [],
        });
    });

    it('type з опцій задає тип нового персонажа', () => {
        const { result } = renderHook(() =>
            useCharacterForm({ type: 'npc_hero', onSubmit: vi.fn() })
        );

        expect(result.current.formData.basicInfo.type).toBe('npc_hero');
        expect(result.current.formData.spellcasting.spellSlots).toEqual({});
    });

    it('saves of the first class come from the hero build', () => {
        const options = {
            onSubmit: vi.fn(),
            classesById: { f: { id: 'f' } as GameClassData },
        };

        const { result } = renderHook(() => useCharacterForm(options));

        const built = renderHook(() =>
            useCharacterForm({
                ...options,
                heroForm: {
                    saves: ([entry]) =>
                        entry?.class?.id === 'f' ? ['strength'] : [],
                    slots: () => ({}),
                    scores: () => [],
                },
            })
        );

        for (const form of [result, built.result])
            act(() =>
                form.current.basicInfo.set('classes', [
                    { classId: 'f', level: 1 },
                ])
            );

        expect(result.current.skills.classSaves).toEqual([]);
        expect(built.result.current.skills.classSaves).toEqual(['strength']);
    });

    it('scores are proposed only by a base that proposes them', () => {
        const classesById = { f: { id: 'f' } as GameClassData };

        const suggestScores = vi.fn((_prev, next) => next);

        const heroForm = {
            saves: () => [],
            slots: () => ({}),
            scores: () => [],
        };

        for (const form of [heroForm, { ...heroForm, suggestScores }]) {
            const { result } = renderHook(() =>
                useCharacterForm({
                    onSubmit: vi.fn(),
                    recommendScores: classesById,
                    heroForm: form,
                })
            );

            act(() => result.current.basicInfo.set('archetype', 'warrior'));
        }

        expect(suggestScores).toHaveBeenCalledTimes(1);
        expect(suggestScores.mock.calls[0]).toContain(classesById);
    });

    it('set секції оновлює лише свій ключ', () => {
        const { result } = renderHook(() =>
            useCharacterForm({ onSubmit: vi.fn() })
        );

        act(() => result.current.abilityScores.set('strength', 17));
        act(() => result.current.basicInfo.set('name', 'Ліра'));

        expect(result.current.formData.abilityScores.strength).toBe(17);
        expect(result.current.formData.abilityScores.dexterity).toBe(10);
        expect(result.current.basicInfo.data.name).toBe('Ліра');
    });

    it('requireRace: false пропускає відсутню расу', async () => {
        const onSubmit = vi.fn();

        const { result } = renderHook(() =>
            useCharacterForm({ onSubmit, requireRace: false })
        );

        act(() => result.current.basicInfo.set('class', 'Воїн'));
        act(() => result.current.basicInfo.set('controlledBy', 'u1'));
        await act(() =>
            result.current.actions.handleSubmit({
                preventDefault: vi.fn(),
            } as unknown as React.FormEvent)
        );
        expect(result.current.status.error).toBeNull();
        expect(onSubmit).toHaveBeenCalled();
    });

    it("requireClass: false пропускає відсутній клас, за замовчуванням клас обов'язковий", async () => {
        const onSubmit = vi.fn();

        const { result } = renderHook(() =>
            useCharacterForm({
                onSubmit,
                requireRace: false,
                requireClass: false,
            })
        );

        act(() => result.current.basicInfo.set('controlledBy', 'u1'));
        await act(() =>
            result.current.actions.handleSubmit({
                preventDefault: vi.fn(),
            } as unknown as React.FormEvent)
        );
        expect(result.current.status.error).toBeNull();
        expect(onSubmit).toHaveBeenCalled();
    });

    it('submit без раси чи класу не викликає onSubmit і дає повідомлення', async () => {
        const onSubmit = vi.fn();

        const { result } = renderHook(() => useCharacterForm({ onSubmit }));

        const event = { preventDefault: vi.fn() } as unknown as React.FormEvent;

        await act(() => result.current.actions.handleSubmit(event));
        expect(result.current.status.error).toBe(
            'characters.form.validation.raceRequired'
        );

        act(() => result.current.basicInfo.set('race', 'Ельф'));
        await act(() => result.current.actions.handleSubmit(event));
        expect(result.current.status.error).toBe(
            'characters.form.validation.classRequired'
        );
        expect(onSubmit).not.toHaveBeenCalled();
    });

    it('a player without a controller is not sent, a failed request is told', async () => {
        const onSubmit = vi.fn(async () => {
            throw new Error('Сервер мовчить');
        });

        const { result } = renderHook(() =>
            useCharacterForm({ type: 'player', onSubmit })
        );

        const event = { preventDefault: vi.fn() } as unknown as React.FormEvent;

        act(() => result.current.basicInfo.set('race', 'Ельф'));
        act(() => result.current.basicInfo.set('class', 'Воїн'));
        act(() => result.current.basicInfo.set('controlledBy', ''));
        await act(() => result.current.actions.handleSubmit(event));
        expect(result.current.status.error).toBe(
            'characters.form.validation.controllerRequired'
        );
        expect(onSubmit).not.toHaveBeenCalled();

        act(() => result.current.basicInfo.set('controlledBy', 'u1'));
        await act(() => result.current.actions.handleSubmit(event));
        expect(result.current.status).toEqual({
            isLoading: false,
            error: 'Сервер мовчить',
        });
    });

    it('skill edits touch one skill and keep their identity between renders', () => {
        const { result } = renderHook(() =>
            useCharacterForm({ onSubmit: vi.fn() })
        );

        const { toggleSkill, toggleSavingThrow, setSkillLevel } =
            result.current.actions;

        act(() => toggleSavingThrow('wisdom'));
        act(() => setSkillLevel('arcana', 2));
        act(() => toggleSkill('stealth'));

        expect(result.current.formData.skills).toMatchObject({
            savingThrows: { wisdom: true },
            skills: { arcana: 2, stealth: 1 },
        });

        act(() => toggleSkill('arcana'));

        expect(result.current.formData.skills.skills.arcana).toBe(0);
        expect(result.current.actions.toggleSkill).toBe(toggleSkill);
    });

    it('the characteristics are seeded only when the character has none', () => {
        const seedCharacteristics = vi.fn(() => ({ ws: 30 }));

        const { result } = renderHook(() =>
            useCharacterForm({ seedCharacteristics, onSubmit: vi.fn() })
        );

        expect(result.current.characteristics.data).toEqual({ ws: 30 });

        const saved = renderHook(() =>
            useCharacterForm({
                initialData: {
                    ...result.current.formData,
                    characteristics: { ws: 41 },
                },
                seedCharacteristics,
                onSubmit: vi.fn(),
            })
        );

        expect(saved.result.current.characteristics.data).toEqual({ ws: 41 });
        expect(seedCharacteristics).toHaveBeenCalledTimes(1);
    });
});
