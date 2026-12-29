/**
 * @vitest-environment happy-dom
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ compact: false, saveUiLayout: vi.fn() }));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/hooks/common/device/useIsMobile', async (original) => ({
    ...(await original<object>()),
    useIsCompact: () => m.compact,
}));
vi.mock('@/lib/api/battle-interface', () => ({
    getUiLayout: vi.fn(),
    saveUiLayout: m.saveUiLayout,
}));

import { WorldInterfaceEditor } from '../WorldInterfaceEditor';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { uiLayoutKeys } from '@/lib/hooks/battle-interface';
import { battleMapKeys } from '@/lib/hooks/battle-maps/keys';

const fetched = vi.fn();

function renderEditor() {
    const client = new QueryClient();

    client.setQueryData(uiLayoutKeys.view('c1'), { version: 2, layout: null });
    client.setQueryData(battleMapKeys.list('c1'), []);

    return render(
        <QueryClientProvider client={client}>
            <ConfirmProvider>
                <WorldInterfaceEditor campaignId="c1" />
            </ConfirmProvider>
        </QueryClientProvider>
    );
}

const click = (name: RegExp, role = 'button') =>
    fireEvent.click(screen.getByRole(role, { name }));

const pick = (id: string) =>
    fireEvent.click(
        within(screen.getByTestId(`row-${id}`)).getAllByRole('button')[0]
    );

beforeEach(() => {
    m.compact = false;
    m.saveUiLayout.mockImplementation(async (_, body) => ({
        version: body.baseVersion + 1,
        layout: body.layout && { v: 1, world: body.layout },
    }));
    vi.stubGlobal('fetch', fetched);
});

afterEach(() => {
    cleanup();
    fetched.mockClear();
    m.saveUiLayout.mockReset();
});

describe('WorldInterfaceEditor', () => {
    it('moves a block and saves the world screen only', async () => {
        renderEditor();

        pick('places');
        click(/zones\.l2/);
        click(/editor\.save/);

        await waitFor(() => expect(m.saveUiLayout).toHaveBeenCalled());

        const [, body] = m.saveUiLayout.mock.calls[0];

        expect(body).toMatchObject({ screen: 'world', baseVersion: 2 });
        expect(body.layout.blocks.places.z).toBe('l2');
        expect(body.layout).not.toHaveProperty('actions');
    });

    it('swaps two blocks', () => {
        renderEditor();

        // the default places are too tall to stand above the zoom buttons
        click(/presets\.moreMap/, 'radio');
        pick('places');
        click(/zones\.r1\..*swap/);

        const here = (zone: string) =>
            screen
                .getByRole('button', {
                    name: new RegExp(`zoneCurrent.*zones\\.${zone}"`),
                })
                .getAttribute('aria-pressed');

        expect(here('r1')).toBe('true');

        pick('work');

        expect(here('l1')).toBe('true');
    });

    it('stops a block at its neighbour', () => {
        renderEditor();

        pick('tools');

        const width = () =>
            screen.getByRole<HTMLInputElement>('textbox', {
                name: /editor\.width/,
            });

        fireEvent.change(width(), { target: { value: '5000' } });
        fireEvent.blur(width());

        expect(Number(width().value)).toBeLessThan(1848);
        expect(screen.getByTestId('stage-crumbs')).toBeTruthy();
    });

    it('does not let the required path be switched off', () => {
        renderEditor();

        expect(
            within(screen.getByTestId('row-crumbs'))
                .getAllByRole('button')[1]
                .getAttribute('aria-disabled')
        ).toBe('true');
    });

    it('shows the player neither the view nor the tools', () => {
        renderEditor();

        click(/editor\.playerEyes/, 'switch');

        for (const id of ['view', 'tools']) {
            expect(screen.queryByTestId(`stage-${id}`)).toBeNull();
            expect(screen.queryByTestId(`row-${id}`)).toBeNull();
        }

        expect(screen.getByTestId('stage-filters')).toBeTruthy();
    });

    it('previews the map blocks and asks the network for nothing', () => {
        renderEditor();

        const preview = (id: string) =>
            screen.getByTestId(`stage-${id}`).querySelector('[data-preview]');

        expect(preview('places')?.textContent).toContain(
            'worldInterface.preview.places.harbor'
        );

        const pictures = [...preview('places')!.querySelectorAll('img')];

        expect(pictures.length).toBeGreaterThan(0);

        // only the picture the app ships, none of the campaign's
        for (const img of pictures)
            expect(img.getAttribute('src')).toContain('citadel-960.webp');
        expect(preview('crumbs')?.textContent).toContain(
            'worldInterface.preview.region'
        );
        expect(
            preview('tools')?.querySelector('[data-slot="world-tools"]')
        ).not.toBeNull();
        expect(
            preview('view')?.querySelector('[data-slot="world-mode-switch"]')
        ).not.toBeNull();
        expect(fetched).not.toHaveBeenCalled();
    });

    it('draws the work panel as a panel, not as a blank frame', () => {
        renderEditor();

        const work = screen.getByTestId('stage-work');

        expect(work.querySelector('.world-ornate .world-panel-header')).toBeTruthy();
        expect(work.textContent).toContain('preview.placeAbout');
    });

    it('only explains itself on a phone', () => {
        m.compact = true;
        renderEditor();

        expect(screen.queryByTestId('hud-stage')).toBeNull();
        expect(screen.getByText(/editor\.desktopOnly/)).toBeTruthy();
    });
});
