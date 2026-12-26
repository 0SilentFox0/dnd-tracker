// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune/fortune';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { CastTestBody } from '@/systems/wfrpmagic/ui/battle/CastTestBody';

enableRealIntl();

const canon = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

type Props = Parameters<typeof CastTestBody>[0];

const model = (
    over: {
        fortune?: boolean;
        state?: object;
        kind?: string;
        spell?: object;
        magic?: object;
    } = {}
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
            selected: {
                ...over.spell,
                casting: { magic: { kind: over.kind, ...over.magic } },
            },
        });
    }

    return { book, actions };
};

const lasting = [
    { kind: 'grantAbility', duration: { rounds: { formula: 'wpb' } } },
];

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
        const { book, actions } = model({
            kind: 'blessing',
            spell: {
                targeting: { kind: 'ally', range: 20 },
                spellEffects: lasting,
            },
        });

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

    const directions = (over: Parameters<typeof model>[0]) => {
        render(<CastTestBody book={model({ kind: 'arcane', ...over }).book} />);

        return screen
            .queryAllByRole('button', { name: /^Більше:/ })
            .map((b) => b.getAttribute('aria-label')?.replace('Більше: ', ''));
    };

    it('a spell without a listed overcast column still has the overcast picker (p236)', () => {
        expect(
            directions({
                magic: { overcast: null },
                spell: {
                    targeting: { kind: 'enemy', range: 60 },
                    spellEffects: lasting,
                },
            })
        ).toEqual(['Цілі', 'Дальність', 'Тривалість']);
    });

    it('a range counted from the characteristics of the caster can be extended', () => {
        expect(
            directions({
                spell: { targeting: { kind: 'ally', range: { formula: 'wp' } } },
            })
        ).toEqual(['Цілі', 'Дальність']);
    });

    it('damage is offered to a magic missile only, whatever its overcast column says', () => {
        const targeting = { kind: 'enemy', range: 60 };

        const spellEffects = [{ kind: 'dealDamage' }];

        expect(
            directions({
                magic: { overcast: 'dice' },
                spell: { targeting, spellEffects },
            })
        ).toEqual(['Цілі', 'Дальність']);
        cleanup();
        expect(
            directions({
                magic: { overcast: null, missile: true },
                spell: { targeting, spellEffects },
            })
        ).toEqual(['Шкода', 'Цілі', 'Дальність']);
    });

    it('a self spell can only last longer, an instant self spell cannot be overcast', () => {
        const targeting = { kind: 'self' };

        expect(
            directions({ spell: { targeting, spellEffects: lasting } })
        ).toEqual(['Тривалість']);
        cleanup();
        expect(
            directions({
                spell: { targeting, spellEffects: [{ kind: 'heal' }] },
            })
        ).toEqual([]);
        expect(screen.queryByRole('group', { name: /Overcast/ })).toBeNull();
    });

    it('a prayer offers only the counters that change it', () => {
        const self = { targeting: { kind: 'self' }, spellEffects: lasting };

        expect(directions({ kind: 'miracle', spell: self })).toEqual([
            'Тривалість',
        ]);
        cleanup();

        const touch = { targeting: { kind: 'ally', range: 5 } };

        expect(directions({ kind: 'miracle', spell: touch })).toEqual(['Цілі']);
        cleanup();
        expect(directions({ kind: 'blessing', spell: touch })).toEqual([
            'Дальність',
            'Цілі',
        ]);
    });

    it('a petty spell has no overcast picker', () => {
        expect(
            directions({
                kind: 'petty',
                spell: {
                    targeting: { kind: 'enemy', range: 60 },
                    spellEffects: lasting,
                },
            })
        ).toEqual([]);
    });
});
