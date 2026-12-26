// @vitest-environment happy-dom

import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

const library = vi.hoisted(() => vi.fn());

vi.mock('@/lib/hooks/battle', async (orig) => ({
    ...(await orig<typeof import('@/lib/hooks/battle')>()),
    useBattleSpellLibrary: library,
}));

import '@/components/systems/registry';
import { HeroCluster } from '@/components/battle/participants/hero/HeroCluster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

const SHIELD = [{ id: 'shield', name: 'Shield', level: 1 }];

beforeEach(() => library.mockReturnValue(SHIELD));

afterEach(cleanup);

const setup = (opts: Parameters<typeof fakeScene>[0] = {}) => {
    const scene = fakeScene({ knownSpells: ['shield'], ...opts });

    render(
        <TooltipProvider>
            <HeroCluster hero={scene.me} />
        </TooltipProvider>,
        { wrapper: scene.wrapper }
    );

    return scene;
};

const slotButtons = () =>
    screen.queryAllByRole('button', { name: /^Рівень \d, \d з \d$/ });

describe('HeroCluster spell slots', () => {
    it('renders slot buttons in the ribbon column, lowest usable level pressed by default', () => {
        setup({
            slots: {
                '1': { current: 0, max: 4 },
                '2': { current: 2, max: 3 },
            },
        });

        const [first, second] = slotButtons();

        expect(first.getAttribute('aria-label')).toBe('Рівень 1, 0 з 4');
        expect(first.getAttribute('aria-pressed')).toBe('false');
        expect(second.getAttribute('aria-pressed')).toBe('true');

        fireEvent.click(first);

        expect(first.getAttribute('aria-pressed')).toBe('true');
        expect(second.getAttribute('aria-pressed')).toBe('false');
    });

    it('forgets the picked level when another hero takes the cluster', () => {
        const scene = fakeScene({
            knownSpells: ['shield'],
            slots: {
                '1': { current: 1, max: 4 },
                '2': { current: 2, max: 3 },
            },
        });

        const next = {
            ...scene.me,
            basicInfo: { ...scene.me.basicInfo, id: 'other' },
        };

        const cluster = (hero: typeof scene.me) => (
            <TooltipProvider>
                <HeroCluster hero={hero} />
            </TooltipProvider>
        );

        const { rerender } = render(cluster(scene.me), {
            wrapper: scene.wrapper,
        });

        fireEvent.click(slotButtons()[1]);
        rerender(cluster(next));

        expect(slotButtons()[0].getAttribute('aria-pressed')).toBe('true');
    });

    it('a named pool is its own dashed-off button with its own label', () => {
        setup({
            slots: {
                '1': { current: 1, max: 4 },
                pact: { level: 3, current: 1, max: 2 },
            },
        });

        const own = screen.getByRole('button', {
            name: 'Пактовий слот, рівень 3, 1 з 2',
        });

        expect(own.getAttribute('data-own')).toBe('true');
        expect(slotButtons()[0].getAttribute('data-own')).toBeNull();

        fireEvent.click(own);

        expect(own.getAttribute('aria-pressed')).toBe('true');
        expect(slotButtons()[0].getAttribute('aria-pressed')).toBe('false');
    });

    it.each([
        [5, '1'],
        [9, '2'],
    ])('lays out %i slot levels in %s column(s)', (levels, cols) => {
        setup({
            slots: Object.fromEntries(
                Array.from({ length: levels }, (_, i) => [
                    String(i + 1),
                    { current: 1, max: 2 },
                ])
            ),
        });

        expect(slotButtons()).toHaveLength(levels);
        expect(
            screen
                .getByRole('group', { name: /слот/i })
                .getAttribute('data-cols')
        ).toBe(cols);
    });

    it('renders no slot row for a hero without slots, avatar stays', () => {
        setup({ slots: {} });

        expect(slotButtons()).toHaveLength(0);
        expect(screen.queryByRole('group', { name: /слот/i })).toBeNull();
        expect(
            screen.queryByRole('button', { name: /Показати стани/ })
        ).toBeNull();
    });

    it('hides slots and the recommended HUD when no spells exist', () => {
        library.mockReturnValue([]);

        setup({ slots: { '1': { current: 2, max: 4 } } });

        expect(slotButtons()).toHaveLength(0);
        expect(
            screen.queryByRole('group', { name: /Рекомендовані/ })
        ).toBeNull();
    });

    it('recommends spells without slots for an at-will caster', () => {
        setup({ slots: {} });

        expect(
            screen.getByRole('group', { name: /Рекомендовані/ })
        ).not.toBeNull();
        expect(screen.getByRole('button', { name: 'Shield' })).not.toBeNull();
    });

    it('shows only the avatar block for a read-only viewer', () => {
        setup({ slots: { '1': { current: 2, max: 4 } }, playerView: true });

        expect(slotButtons()).toHaveLength(0);
    });
});

describe('HeroCluster phone', () => {
    const setupPhone = () => {
        const scene = fakeScene({
            slots: { '1': { current: 2, max: 4 } },
            knownSpells: ['shield'],
        });

        render(
            <TooltipProvider>
                <HeroCluster hero={scene.me} phone />
            </TooltipProvider>,
            { wrapper: scene.wrapper }
        );
    };

    it('phone has no slot badges and no recommended spells', () => {
        setupPhone();

        expect(slotButtons()).toHaveLength(0);
        expect(
            screen.queryByRole('button', { name: /Показати стани/ })
        ).toBeNull();
    });
});
