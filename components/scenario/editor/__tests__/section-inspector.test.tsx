// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

const { scrollToRow } = vi.hoisted(() => ({ scrollToRow: vi.fn() }));

vi.mock('@/lib/utils/scenario/sections/section-scroll', () => ({ scrollToRow }));
vi.mock('@/lib/hooks/show', () => ({
    useDeck: () => ({
        data: {
            id: 'd',
            slides: [
                { id: 'a', title: 'Брама', imageUrl: null, text: '' },
                { id: 'b', title: 'Дзвони', imageUrl: null, text: '' },
            ],
        },
    }),
}));
vi.mock('@/lib/hooks/music', () => ({
    useTracks: () => ({ data: [{ id: 't1', title: 'Болото' }] }),
}));
vi.mock('@/lib/hooks/battles', () => ({
    useBattleBriefs: () => ({ data: [{ id: 'b1', name: 'Засідка' }] }),
}));
vi.mock('@/components/scenario/editor/dialogs/BattlePickerDialog', () => ({
    BattlePickerDialog: ({ onPick }: { onPick: (id: string) => void }) => (
        <button type="button" onClick={() => onPick('b1')}>
            pick-battle
        </button>
    ),
}));
vi.mock('@/lib/hooks/world', () => ({
    useWorldMap: () => ({ data: { markers: [{ id: 'm1', name: 'Табір' }] } }),
}));
vi.mock('@/components/scenario/editor/rows/RevealSettings', () => ({
    RevealSettings: () => <div data-testid="reveal" />,
}));
vi.mock('@/components/scenario/editor/inspector/PagePanel', () => ({
    PagePanel: () => null,
}));
vi.mock('@/components/scenario/editor/dialogs/SectionTrackDialog', () => ({
    SectionTrackDialog: ({ onPick }: { onPick: (id: string) => void }) => (
        <button type="button" onClick={() => onPick('t1')}>
            pick-track
        </button>
    ),
}));
vi.mock('@/components/scenario/editor/dialogs/SlidePickerDialog', () => ({
    SlidePickerDialog: ({
        onPick,
    }: {
        onPick: (v: { deckId: string; slideId: string }) => void;
    }) => (
        <button type="button" onClick={() => onPick({ deckId: 'd', slideId: 'b' })}>
            pick-slide
        </button>
    ),
}));
vi.mock('@/components/world/nav/MarkerPickerDialog', () => ({
    MarkerPickerDialog: ({
        onPick,
    }: {
        onPick: (m: { mapId: string; markerId: string }) => void;
    }) => (
        <button type="button" onClick={() => onPick({ mapId: 'w', markerId: 'm1' })}>
            pick-marker
        </button>
    ),
}));

import { EditorInspector } from '@/components/scenario/editor/inspector/EditorInspector';
import { render } from '@/components/ui/__tests__/uk-intl';
import type { PageForm } from '@/lib/hooks/scenario';
import type {
    ScenarioContent,
    ScenarioPage,
    ScenarioRow,
} from '@/types/campaign/scenario';

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

const row = (id: string, slideId?: string): ScenarioRow => ({
    id,
    story: { type: 'doc', content: [] },
    notes: { type: 'doc', content: [] },
    ...(slideId && { slide: { deckId: 'd', slideId } }),
});

const report = vi.fn<(content: ScenarioContent) => void>();

function Harness({
    kind = 'scene',
    rows = [row('r1', 'a'), row('r2'), row('r3')],
    rowId = null,
    empty = false,
}: {
    kind?: ScenarioPage['kind'];
    rows?: ScenarioRow[];
    rowId?: string | null;
    empty?: boolean;
}) {
    const [content, setContent] = useState<ScenarioContent>({
        legend: [],
        sections: empty ? [] : [{ id: 's1', title: 'Собор', played: false, rows }],
    });

    report(content);

    return (
        <EditorInspector
            campaignId="c"
            page={{ id: 'p', kind } as ScenarioPage}
            section={content.sections[0] ?? null}
            number="3.1"
            rowId={rowId}
            draft={{ content, setContent, flush: async () => true, hold: (_, task) => task() }}
            // the page block stays closed here
            pageForm={{} as PageForm}
        />
    );
}

const section = () =>
    (report.mock.calls.at(-1)?.[0] as ScenarioContent).sections[0];

const click = (name: string | RegExp) =>
    fireEvent.click(screen.getByRole('button', { name }));

describe('section inspector', () => {
    it('patches the icon and returns it to automatic', () => {
        render(<Harness />);

        click('Відпочинок');
        expect(section().icon).toBe('rest');
        expect(
            screen
                .getByRole('button', { name: 'Відпочинок' })
                .getAttribute('aria-pressed')
        ).toBe('true');

        click('Автоматично');
        expect(section().icon).toBeUndefined();
    });

    it('binds and unbinds the track and the marker', () => {
        render(<Harness />);

        click('Прив\'язати трек до розділу');
        click('pick-track');
        expect(section().trackId).toBe('t1');
        expect(
            screen.queryByRole('button', {
                name: 'Прив\'язати трек до розділу',
            })
        ).toBeNull();
        click('Музика розділу');
        expect(screen.getByRole('button', { name: 'pick-track' })).toBeTruthy();
        click('pick-track');
        click('Прибрати музику розділу');
        expect(section()).not.toHaveProperty('trackId');

        click('Прив\'язати місце');
        click('pick-marker');
        expect(section().marker).toEqual({ mapId: 'w', markerId: 'm1' });
        click('Відв\'язати місце');
        expect(section()).not.toHaveProperty('marker');
    });

    it('binds a battle to the focused row and unbinds it', () => {
        render(<Harness rowId="r2" />);
        click('Прив\'язати бій');
        click('pick-battle');
        expect(section().rows.map((r) => r.battleId)).toEqual([
            undefined,
            'b1',
            undefined,
        ]);
        expect(screen.getByText('Засідка')).toBeTruthy();

        click('Відв\'язати бій');
        expect(section().rows[1].battleId).toBeUndefined();
    });

    it('keeps the section place and puts the next one on a row', () => {
        render(<Harness rowId="r2" />);
        click('Прив\'язати місце');
        click('pick-marker');
        click('Прив\'язати місце');
        click('pick-marker');

        expect(section().marker).toBeTruthy();
        expect(section().rows[1].marker).toEqual({
            mapId: 'w',
            markerId: 'm1',
        });
    });

    it('a slide thumbnail scrolls to its row', () => {
        render(<Harness />);
        click('Брама');

        expect(scrollToRow).toHaveBeenCalledWith('r1');
    });

    it('adds a slide to the first row without one', () => {
        render(<Harness />);
        click('Прив\'язати слайд');
        click('pick-slide');

        expect(section().rows.map((r) => r.slide?.slideId)).toEqual([
            'a',
            'b',
            undefined,
        ]);
    });

    it('never replaces the slide of the focused row', () => {
        render(<Harness rowId="r1" />);
        click('Прив\'язати слайд');
        click('pick-slide');

        expect(section().rows.map((r) => r.slide?.slideId)).toEqual([
            'a',
            'b',
            undefined,
        ]);
    });

    it('prefers the focused row, and is disabled when every row is taken', () => {
        render(<Harness rowId="r3" />);
        click('Прив\'язати слайд');
        click('pick-slide');
        expect(section().rows[2].slide?.slideId).toBe('b');

        cleanup();
        render(<Harness rows={[row('r1', 'a')]} />);
        expect(
            screen.getByRole('button', { name: 'Прив\'язати слайд' })
        ).toHaveProperty('disabled', true);
    });

    it('shows reveal settings only for heroes', () => {
        render(<Harness />);
        expect(screen.queryByTestId('reveal')).toBeNull();

        cleanup();
        render(<Harness kind="hero" />);
        expect(screen.getByTestId('reveal')).toBeTruthy();
    });

    it('shows a hint without a section', () => {
        render(<Harness empty />);

        expect(screen.getByText('Немає розділу для налаштування')).toBeTruthy();
        expect(screen.queryByRole('button')).toBeNull();
    });
});
