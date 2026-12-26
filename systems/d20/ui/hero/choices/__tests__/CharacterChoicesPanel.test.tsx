// @vitest-environment happy-dom
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { KeptDraftsProvider } from '@/lib/hooks/common';
import {
    featsById,
    refs,
    scores,
    spells,
} from '@/systems/d20/__tests__/rules/choices/fixtures';
import type { ChoicesState } from '@/systems/d20/types/choices';
import { CharacterChoicesPanel } from '@/systems/d20/ui/hero/choices/CharacterChoicesPanel';

const save = vi.fn().mockResolvedValue({ id: 'h1' });

const clear = vi.fn();

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/systems/d20/hooks/hero', async () => ({
    ...(await import('@/systems/d20/hooks/hero/choices-patch')),
    useChoiceRefs: () => ({
        ...refs,
        ready: true,
        feats: Object.values(featsById),
        spells,
    }),
    useCharacterChoices: () => ({
        save,
        isPending: false,
        error: null,
        issues: [],
        clear,
    }),
}));

describe('CharacterChoicesPanel', () => {
    afterEach(() => {
        cleanup();
        save.mockClear();
        clear.mockClear();
    });

    it('saves the pruned picks through the choices route', async () => {
        renderWithConfirm(
            <CharacterChoicesPanel
                campaignId="c1"
                characterId="h1"
                initial={{
                    raceChoices: { 'elven-lineage': [{ id: 'ghost' }] },
                    feats: [],
                    classes: [],
                }}
                hero={{
                    race: 'Elf',
                    level: 1,
                    scores,
                    skills: {},
                    classMode: false,
                }}
            />
        );

        expect(screen.getByText('choices.picker.notFound')).toBeTruthy();
        fireEvent.click(screen.getByRole('checkbox', { name: /Drow/ }));
        fireEvent.click(
            screen.getByRole('button', { name: 'choices.editor.save' })
        );

        await waitFor(() =>
            expect(save).toHaveBeenCalledWith({
                raceChoices: { 'elven-lineage': [{ id: 'drow' }] },
                _base: { raceChoices: expect.any(String) },
            })
        );
    });

    it('drops a stale save error as soon as the picks change', () => {
        renderWithConfirm(
            <CharacterChoicesPanel
                campaignId="c1"
                characterId="h1"
                initial={{ raceChoices: {}, feats: [], classes: [] }}
                hero={{
                    race: 'Elf',
                    level: 1,
                    scores,
                    skills: {},
                    classMode: false,
                }}
            />
        );

        fireEvent.click(screen.getByRole('checkbox', { name: /Drow/ }));

        expect(clear).toHaveBeenCalled();
    });

    it('picks that are not saved outlive a change of tab', () => {
        const editor = (shown: boolean) => (
            <ConfirmProvider>
                <KeptDraftsProvider>
                    {shown && (
                        <CharacterChoicesPanel
                            campaignId="c1"
                            characterId="h1"
                            initial={{
                                raceChoices: {},
                                feats: [],
                                classes: [],
                            }}
                            hero={{
                                race: 'Elf',
                                level: 1,
                                scores,
                                skills: {},
                                classMode: false,
                            }}
                        />
                    )}
                </KeptDraftsProvider>
            </ConfirmProvider>
        );

        const { rerender } = render(editor(true));

        fireEvent.click(screen.getByRole('checkbox', { name: /Drow/ }));
        rerender(editor(false));
        rerender(editor(true));

        expect(screen.getByRole('checkbox', { name: /Drow/ })).toBeChecked();
    });

    it('a level-up stored meanwhile keeps its picks', () => {
        const editor = (initial: ChoicesState) => (
            <ConfirmProvider>
                <CharacterChoicesPanel
                    campaignId="c1"
                    characterId="h1"
                    initial={initial}
                    hero={{
                        race: 'Elf',
                        level: 1,
                        scores,
                        skills: {},
                        classMode: false,
                    }}
                />
            </ConfirmProvider>
        );

        const stored: ChoicesState = {
            raceChoices: {},
            feats: [],
            classes: [],
        };

        const levelled: ChoicesState = {
            ...stored,
            classes: [
                {
                    classId: 'wizard',
                    level: 2,
                    choices: { school: [{ id: 'evocation' }] },
                },
            ],
        };

        const { rerender } = render(editor(stored));

        fireEvent.click(screen.getByRole('checkbox', { name: /Drow/ }));
        rerender(editor(levelled));
        fireEvent.click(
            screen.getByRole('button', { name: 'choices.editor.save' })
        );

        // the picks of the level-up are not sent, so the server keeps them
        expect(Object.keys(save.mock.calls[0]![0]).sort()).toEqual([
            '_base',
            'raceChoices',
        ]);
    });

    it('a pick changed while its save runs is not dropped by the answer', async () => {
        let answer = (_: unknown) => {};

        save.mockImplementationOnce(
            () => new Promise((resolve) => (answer = resolve))
        );

        const editor = (initial: ChoicesState) => (
            <ConfirmProvider>
                <CharacterChoicesPanel
                    campaignId="c1"
                    characterId="h1"
                    initial={initial}
                    hero={{
                        race: 'Elf',
                        level: 1,
                        scores,
                        skills: {},
                        classMode: false,
                    }}
                />
            </ConfirmProvider>
        );

        const empty = { raceChoices: {}, feats: [], classes: [] };

        const drow = () => screen.getByRole('checkbox', { name: /Drow/ });

        const { rerender } = render(editor(empty));

        fireEvent.click(drow());
        fireEvent.click(
            screen.getByRole('button', { name: 'choices.editor.save' })
        );
        fireEvent.click(drow());

        rerender(
            editor({
                ...empty,
                raceChoices: { 'elven-lineage': [{ id: 'drow' }] },
            })
        );
        await act(async () => answer({ id: 'h1' }));

        expect(drow()).not.toBeChecked();
    });
});
