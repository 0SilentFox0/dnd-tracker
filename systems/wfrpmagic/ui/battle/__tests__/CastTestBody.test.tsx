// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune';
import { CastTestBody } from '@/systems/wfrpmagic/ui/battle/CastTestBody';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

enableRealIntl();

const canon = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

type Props = Parameters<typeof CastTestBody>[0];

const model = (
    over: { fortune?: boolean; state?: object; kind?: string } = {}
) => {
    const actions = { setCastRoll: vi.fn(), setCastSystem: vi.fn() };

    const book = {
        state: { ...over.state },
        view: {
            cast: {
                cn: 6,
                target: 50,
                channelTarget: 40,
                channelled: 2,
                armourSl: 0,
            },
            caster: {
                abilities: {},
                battleData: {
                    system: {
                        key: 'wfrp',
                        data: { fortune: over.fortune ? 2 : 0 },
                    },
                },
            },
        },
        actions,
    } as unknown as Props['book'];

    if (over.kind) {
        Object.assign(book.view, {
            rules: canon,
            selected: { casting: { magic: { kind: over.kind } } },
        });
    }

    return { book, actions };
};

describe('CastTestBody', () => {
    afterEach(cleanup);

    it('shows CN, target, скерування and armour', () => {
        render(<CastTestBody book={model().book} />);
        expect(
            screen.getByText('СН 6 · ціль 50 · Скерування +2 · броня −0')
        ).toBeTruthy();
    });

    it('Auto sends the server roll', () => {
        const { book, actions } = model();

        render(<CastTestBody book={book} />);
        fireEvent.click(screen.getByRole('button', { name: 'Авто-кидок' }));
        expect(actions.setCastRoll).toHaveBeenCalledWith();
    });

    it('the 30 + 0 pair sends castRoll 30', () => {
        const { book, actions } = model();

        render(<CastTestBody book={book} />);
        fireEvent.click(screen.getByRole('button', { name: 'Ручний' }));
        fireEvent.click(screen.getByRole('button', { name: '30' }));
        fireEvent.click(screen.getByRole('button', { name: '0' }));
        fireEvent.click(screen.getByRole('button', { name: 'Кинути' }));
        expect(actions.setCastRoll).toHaveBeenCalledWith(30);
    });

    it('the Fortune toggle needs a Fortune point', () => {
        render(<CastTestBody book={model().book} />);
        expect(screen.queryByRole('group', { name: 'Удача' })).toBeNull();
        cleanup();

        const { book, actions } = model({ fortune: true });

        render(<CastTestBody book={book} />);
        fireEvent.click(screen.getByRole('button', { name: 'Перекинути' }));
        expect(actions.setCastSystem).toHaveBeenCalledWith(
            FORTUNE_INPUT.write({ kind: 'reroll' })
        );
    });

    it('confirms an accepted roll', () => {
        render(<CastTestBody book={model({ state: { castRoll: 42 } }).book} />);
        expect(screen.getByRole('status').textContent).toBe(
            'Кидок прийнято: 42'
        );
    });

    it('a prayer shows three overcast counters, unbounded, and stores the split', () => {
        const { book, actions } = model({ kind: 'blessing' });

        render(<CastTestBody book={book} />);
        expect(
            screen.getByRole('group', { name: /Оверкаст молитви/ })
        ).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Більше: Цілі' }));
        expect(actions.setCastSystem).toHaveBeenCalledWith(
            FORTUNE_INPUT.write({ kind: 'none', prayer: { targets: 1 } })
        );
        expect(screen.getAllByRole('button', { name: /^Більше:/ })).toHaveLength(3);
    });

    it('an arcane spell has no prayer counters', () => {
        render(<CastTestBody book={model({ kind: 'arcane' }).book} />);
        expect(screen.queryByRole('group', { name: /Оверкаст молитви/ })).toBeNull();
    });
});
