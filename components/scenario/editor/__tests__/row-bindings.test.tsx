// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RowBindings } from '@/components/scenario/editor/rows/RowBindings';
import { render } from '@/components/ui/__tests__/uk-intl';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

vi.mock('@/lib/hooks/show', () => ({
    useDeck: (_c: string, id: string | null) => ({
        data:
            id === 'd1'
                ? {
                      id: 'd1',
                      title: 'Ліс',
                      scenarioPageId: 'p1',
                      slides: [
                          {
                              id: 'slide-a',
                              imageUrl: 'https://x/a.webp',
                              title: 'Галявина',
                          },
                      ],
                      updatedAt: '',
                  }
                : undefined,
        isError: id === 'gone',
    }),
    useDecks: () => ({ data: [] }),
}));
vi.mock('@/lib/hooks/battles', () => ({
    useBattleBriefs: () => ({
        data: [{ id: 'b1', name: 'Засідка', status: 'prepared' }],
    }),
}));

const world = vi.hoisted(() => ({
    map: { data: undefined as unknown, isError: false, isLoading: false },
}));

vi.mock('@/lib/hooks/world', () => ({
    useWorldMap: () => world.map,
    useWorldMaps: () => ({ data: [], isLoading: false }),
}));
vi.mock('@/components/common/entity/images/OptimizedImage', () => ({
    OptimizedImage: (p: { alt: string }) => <img alt={p.alt} />,
}));

afterEach(cleanup);

const doc = { type: 'doc' as const, content: [] };

describe('RowBindings', () => {
    it("чипи прив'язок і відв'язування", () => {
        const onUnbind = { slide: vi.fn(), battle: vi.fn(), marker: vi.fn() };

        render(
            <RowBindings
                campaignId="c"
                row={{
                    id: 'r',
                    story: doc,
                    notes: doc,
                    slide: { deckId: 'd1', slideId: 'slide-a' },
                    battleId: 'b1',
                }}
                onUnbind={onUnbind}
            />
        );

        expect(screen.getByText('Галявина')).toBeTruthy();
        expect(screen.getByText('Засідка')).toBeTruthy();

        fireEvent.click(
            screen.getByRole('button', { name: "Відв'язати слайд" })
        );
        expect(onUnbind.slide).toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: "Відв'язати бій" }));
        expect(onUnbind.battle).toHaveBeenCalled();
    });

    it('слайд зник — «недоступно»', () => {
        render(
            <RowBindings
                campaignId="c"
                row={{
                    id: 'r',
                    story: doc,
                    notes: doc,
                    slide: { deckId: 'd1', slideId: 'slide-gone' },
                }}
                onUnbind={{ slide: vi.fn(), battle: vi.fn(), marker: vi.fn() }}
            />
        );

        expect(screen.getByText('Слайд недоступний')).toBeTruthy();
    });

    it('shows nothing without bindings: they are added in the inspector', () => {
        const { container } = render(
            <RowBindings
                campaignId="c"
                row={{ id: 'r', story: doc, notes: doc }}
                onUnbind={{ slide: vi.fn(), battle: vi.fn(), marker: vi.fn() }}
            />
        );

        expect(container.querySelector('.sb-bindings')).toBeNull();
    });

    it('names a slide of a deleted deck unavailable', () => {
        render(
            <RowBindings
                campaignId="c"
                row={{
                    id: 'r',
                    story: doc,
                    notes: doc,
                    slide: { deckId: 'gone', slideId: 'slide-a' },
                }}
                onUnbind={{ slide: vi.fn(), battle: vi.fn(), marker: vi.fn() }}
            />
        );

        expect(screen.getByText('Слайд недоступний')).toBeTruthy();
    });

    it("чип місця й відв'язка прибирає прив'язку", () => {
        world.map = {
            data: { map: {}, markers: [{ id: 'm1', name: 'Вежа' }] },
            isError: false,
            isLoading: false,
        };

        const onUnbind = { slide: vi.fn(), battle: vi.fn(), marker: vi.fn() };

        render(
            <RowBindings
                campaignId="c"
                row={{
                    id: 'r',
                    story: doc,
                    notes: doc,
                    marker: { mapId: 'w', markerId: 'm1' },
                }}
                onUnbind={onUnbind}
            />
        );

        expect(screen.getByText('Вежа')).toBeTruthy();
        fireEvent.click(
            screen.getByRole('button', { name: "Відв'язати місце" })
        );
        expect(onUnbind.marker).toHaveBeenCalled();
    });
});
