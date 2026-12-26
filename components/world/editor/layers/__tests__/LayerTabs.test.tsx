// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LayerAccessTab, LayerImageTab } from '../LayerTabs';

import { render } from '@/components/ui/__tests__/uk-intl';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import type { WorldLayer } from '@/types/campaign/world';

enableRealIntl();

afterEach(cleanup);

const layer = (over: Partial<WorldLayer> = {}): WorldLayer => ({
    id: 'l1',
    mapId: 'm1',
    name: 'Море',
    color: null,
    visibility: 'dm',
    heroIds: [],
    sortOrder: 0,
    imageUrl: null,
    rect: { x: 0, y: 0, w: 1, h: 1 },
    opacity: 1,
    icon: null,
    zoneOpacity: null,
    zoneLabels: 'auto',
    ...over,
});

const makeForm = (over: object = {}) =>
    ({
        heroIds: [],
        setVisibility: vi.fn(),
        toggleHero: vi.fn(),
        opacity: 0.8,
        opacityRange: { min: 0.1, max: 1 },
        changeOpacity: vi.fn(),
        uploading: false,
        uploadImage: vi.fn(),
        clearImage: vi.fn(),
        ...over,
    }) as unknown as Parameters<typeof LayerImageTab>[0]['form'];

const placing = (on = false) => ({ on, toggle: vi.fn() });

describe('LayerImageTab', () => {
    it('without an image offers only the upload', () => {
        render(<LayerImageTab layer={layer()} form={makeForm()} placing={placing()} />);

        expect(screen.getAllByRole('button')).toHaveLength(1);
        expect(screen.queryByRole('slider')).toBeNull();
    });

    it('with an image it can be placed, faded and removed', () => {
        const form = makeForm();

        const place = placing();

        render(<LayerImageTab layer={layer({ imageUrl: '/i.png' })} form={form} placing={place} />);

        fireEvent.click(screen.getByRole('button', { name: 'Позиція', pressed: false }));
        fireEvent.change(screen.getByRole('slider', { name: 'Прозорість' }), { target: { value: '0.5' } });
        fireEvent.click(screen.getByRole('button', { name: 'Прибрати картинку' }));

        expect(place.toggle).toHaveBeenCalledOnce();
        expect(form.changeOpacity).toHaveBeenCalledWith(0.5);
        expect(form.clearImage).toHaveBeenCalledOnce();
    });

    it('shows that the image is being placed', () => {
        render(<LayerImageTab layer={layer({ imageUrl: '/i.png' })} form={makeForm()} placing={placing(true)} />);

        expect(screen.getByRole('button', { name: 'Готово', pressed: true })).toBeVisible();
    });
});

describe('LayerAccessTab', () => {
    it('adds a hero to a layer for chosen heroes', () => {
        const form = makeForm();

        render(
            <LayerAccessTab
                layer={layer({ visibility: 'heroes' })}
                form={form}
                heroes={[{ id: 'h1', name: 'Арвен' }]}
            />
        );

        fireEvent.click(screen.getByRole('checkbox', { name: 'Арвен' }));

        expect(form.toggleHero).toHaveBeenCalledWith('h1', true);
    });
});
