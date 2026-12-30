// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SpellBookPages } from '@/components/spells/book/SpellBookPages';
import type { BookSpell } from '@/types/content/spells';

vi.mock('@/components/spells/preview/SpellBattlePreview', () => ({
    SpellBattlePreview: () => null,
}));

afterEach(cleanup);

const byLevel: Record<number, BookSpell[]> = {
    1: [{ id: 'a', name: 'Alarm', level: 1 }],
    3: [{ id: 'f', name: 'Fireball', level: 3 }],
};

const overlay = () =>
    document.querySelector('[data-book-overlay]') as HTMLElement;

function Book({ onLevel }: { onLevel: (level: number) => void }) {
    const [level, setLevel] = useState(3);

    const [picked, setPicked] = useState<string | null>(null);

    return (
        <SpellBookPages
            byLevel={byLevel}
            page={{
                level,
                slotOf: () => 1,
                onLevel: (next) => {
                    onLevel(next);
                    setLevel(next);
                },
            }}
            pick={{ pickedId: picked, onPick: (s) => setPicked(s.id) }}
            layout={{ wide: true, showDetail: !!picked }}
            detail={picked ? <p>detail of {picked}</p> : null}
            turnMs={350}
        />
    );
}

describe('SpellBookPages turning', () => {
    it('turns back to a lower level, once, at the given speed', () => {
        const onLevel = vi.fn();

        render(<Book onLevel={onLevel} />);
        fireEvent.click(screen.getByRole('button', { name: /spellLevels\.1\b/ }));

        expect(onLevel).toHaveBeenCalledTimes(1);
        expect(overlay().style.getPropertyValue('--turn-ms')).toBe('350ms');
        expect(overlay().style.getPropertyValue('--bend')).toBe('-15deg');
    });

    it('picking on the spread turns nothing', () => {
        render(<Book onLevel={vi.fn()} />);
        fireEvent.click(screen.getByText('Fireball'));

        expect(screen.getByText('detail of f')).toBeTruthy();
        expect(overlay().childElementCount).toBe(0);
    });
});

describe('SpellBookPages on one page', () => {
    it('has a single way back, at the foot of the spell page', () => {
        const run = vi.fn();

        render(
            <SpellBookPages
                byLevel={byLevel}
                page={{ level: 1, slotOf: () => 1, onLevel: vi.fn() }}
                pick={{ pickedId: 'a', onPick: vi.fn() }}
                layout={{
                    wide: false,
                    showDetail: true,
                    back: { label: 'Back', run },
                }}
                detail={<p>detail</p>}
            />
        );

        expect(screen.getAllByRole('button', { name: 'Back' })).toHaveLength(1);
    });

    it.each(['Evocation', 'spells.book.allSchools'])(
        'the school %s leads from a spell back to the list',
        (school) => {
            const run = vi.fn();

            render(
                <SpellBookPages
                    byLevel={{
                        1: [
                            { id: 'a', name: 'Alarm', level: 1, spellGroup: { name: 'Abjuration' } },
                            { id: 'b', name: 'Bolt', level: 1, spellGroup: { name: 'Evocation' } },
                        ] as unknown as BookSpell[],
                    }}
                    page={{ level: 1, slotOf: () => 1, onLevel: vi.fn() }}
                    pick={{ pickedId: 'a', onPick: vi.fn() }}
                    layout={{
                        wide: false,
                        showDetail: true,
                        back: { label: 'Back', run },
                    }}
                    detail={<p>detail</p>}
                />
            );
            fireEvent.click(
                screen.getByRole('button', { name: new RegExp(school) })
            );

            expect(run).toHaveBeenCalledTimes(1);
        }
    );
});
