// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { QuickChecks } from '@/systems/d20/ui/QuickChecks';
import type { SheetCheck } from '@/types/characters/sheet';

const current = vi.hoisted(() => ({ skills: [] as SheetCheck[] }));

vi.mock('@/components/character-profile/ProfileContext', () => ({
    useProfile: () => ({ sheet: { skills: current.skills } }),
}));

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useCountUp: (v: number) => v,
}));

const skill = (key: string, bonus: number): SheetCheck => ({
    key,
    label: key,
    ability: 'wisdom',
    proficient: false,
    bonus,
});

afterEach(cleanup);

describe('d20 QuickChecks', () => {
    it('lists the five quick skills with sheet bonuses and rolls on click', () => {
        current.skills = [
            skill('perception', 5),
            skill('insight', 2),
            skill('stealth', 3),
            skill('athletics', -1),
            skill('investigation', 4),
            skill('arcana', 9),
        ];

        const onRoll = vi.fn();

        render(<QuickChecks canRoll onRoll={onRoll} />);

        expect(screen.getAllByRole('listitem')).toHaveLength(5);
        expect(
            screen.getByRole('button', { name: /dndSkills\.perception/ })
                .textContent
        ).toMatch(/5/);

        fireEvent.click(
            screen.getByRole('button', { name: /dndSkills\.perception/ })
        );

        expect(onRoll).toHaveBeenCalledWith(
            expect.objectContaining({
                subject: { kind: 'check', skill: 'perception' },
            })
        );
    });

    it('renders nothing when the sheet has none of them', () => {
        current.skills = [skill('arcana', 1)];

        const { container } = render(
            <QuickChecks canRoll onRoll={vi.fn()} />
        );

        expect(container.firstChild).toBeNull();
    });
});
