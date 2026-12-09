// @vitest-environment happy-dom
import { useState } from 'react';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { SkillsField } from '@/components/choices/editor/BackgroundFields';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import type { BackgroundFormData } from '@/types/backgrounds';

const EMPTY: BackgroundFormData = {
    name: '',
    icon: null,
    description: null,
    choices: [],
    skillProficiencies: [],
    toolProficiencies: [],
    originFeatId: null,
    equipmentText: null,
};

function Harness({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
    const [data, set] = useState(EMPTY);

    return (
        <ResponsiveDialog open onOpenChange={onOpenChange} title="Dialog" hud>
            <SkillsField
                data={data}
                patch={(next) => set((prev) => ({ ...prev, ...next }))}
            />
        </ResponsiveDialog>
    );
}

const press = (el: HTMLElement) => {
    fireEvent.pointerDown(el, { pointerType: 'mouse', button: 0 });
    fireEvent.mouseDown(el, { button: 0 });
    el.focus();
    fireEvent.pointerUp(el, { pointerType: 'mouse', button: 0 });
    fireEvent.mouseUp(el, { button: 0 });
    fireEvent.click(el, { button: 0 });
};

const tick = () => act(() => new Promise((r) => setTimeout(r, 20)));

describe('SkillsField popover inside a dialog', () => {
    afterEach(async () => {
        cleanup();

        await tick();
    });

    it('adds a skill on a full pointer press and keeps the popover open', async () => {
        render(<Harness onOpenChange={() => {}} />);

        press(
            screen.getByRole('button', { name: 'backgrounds.form.skillsAdd' })
        );

        await tick();

        press(await screen.findByRole('button', { name: /dndSkills.arcana/ }));

        await tick();

        expect(
            screen.getByRole('button', {
                name: /skillsRemove/,
            })
        ).toBeTruthy();
    });

    it('closes only the popover on the first Escape and the dialog on the second', async () => {
        const closed: boolean[] = [];

        render(<Harness onOpenChange={(open) => closed.push(open)} />);

        press(
            screen.getByRole('button', { name: 'backgrounds.form.skillsAdd' })
        );

        await tick();

        await screen.findByRole('button', { name: /dndSkills.arcana/ });

        fireEvent.keyDown(document.activeElement ?? document.body, {
            key: 'Escape',
        });

        await tick();

        expect(
            screen.queryByRole('button', { name: /dndSkills.arcana/ })
        ).toBeNull();
        expect(closed).toEqual([]);

        fireEvent.keyDown(document.activeElement ?? document.body, {
            key: 'Escape',
        });

        await tick();

        expect(closed).toEqual([false]);
    });
});
