// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SkillRow } from '@/systems/d20/ui/sheet/StatsCards';
import type { SheetCheck } from '@/types/characters/sheet';

const row = (over: Partial<SheetCheck>) => {
    const { container } = render(
        <ul>
            <SkillRow
                skill={{
                    key: 'stealth',
                    label: 'x',
                    ability: 'dexterity',
                    proficient: false,
                    bonus: 1,
                    ...over,
                }}
                roll={{ canRoll: false, onRoll: vi.fn() }}
            />
        </ul>
    );

    return container;
};

describe('SkillRow proficiency marker', () => {
    afterEach(cleanup);

    it('level 0: no label, hollow marker', () => {
        const c = row({});

        expect(c.textContent).not.toContain('½');
        expect(screen.queryByText(/proficient/i)).toBeNull();
        expect(c.querySelector('i.bg-hud-accent')).toBeNull();
    });

    it('level 0.5: half marker with its own label', () => {
        const c = row({ half: true });

        expect(c.textContent).toContain('½');
        expect(
            screen.getByText(/characterProfile\.combat\.halfProficient/)
        ).toBeInTheDocument();
        expect(c.querySelector('i.bg-hud-accent')).toBeNull();
    });

    it('level 1: one filled diamond, proficient label', () => {
        const c = row({ proficient: true });

        expect(c.querySelectorAll('i.bg-hud-accent')).toHaveLength(1);
        expect(
            screen.getByText(/characterProfile\.combat\.proficient/)
        ).toBeInTheDocument();
    });

    it('level 2: two diamonds, expertise label', () => {
        const c = row({ proficient: true, expertise: true });

        expect(c.querySelectorAll('i.bg-hud-accent')).toHaveLength(2);
        expect(
            screen.getByText(/characterProfile\.combat\.expertise/)
        ).toBeInTheDocument();
    });
});
