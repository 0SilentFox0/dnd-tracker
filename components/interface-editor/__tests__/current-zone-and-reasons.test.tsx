// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { Lock } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ZoneMap } from '@/components/interface-editor/properties/ZoneMap';
import { EditorFooter } from '@/components/interface-editor/shell/EditorFooter';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

type Editor = LayoutEditorOf<'dm'>;

const zoneEditor = (placed: object) =>
    ({
        view: {
            box: { w: 1000, h: 600 },
            zones: { r1: 'free', r2: 'free' },
            swaps: {},
            resolved: { placed },
        },
        edit: { move: vi.fn() },
        draft: { blocks: { dm: { z: 'r1' } } },
        def: {
            icons: { dm: Lock },
            hud: { registry: { blocks: { dm: { zones: ['r1', 'r2'] } } } },
        },
    }) as unknown as Editor;

const current = (placed: object) => {
    const { container } = render(
        <ZoneMap editor={zoneEditor(placed)} id="dm" nameOf={() => 'Панель'} />
    );

    return {
        target: container.querySelector('[data-zone="r1"]')!,
        outline: container.querySelector('[data-outline="dm"]'),
    };
};

afterEach(cleanup);

describe('the current zone on the zone map', () => {
    it('is the gold outline of the block; its target draws nothing', () => {
        const { target, outline } = current({
            dm: { px: { x: 0, y: 0, w: 100, h: 100 } },
        });

        expect(outline?.className).toContain('bg-hud-accent');
        expect(target.className).toContain('border-transparent');
        expect(target.className).not.toContain('bg-hud-accent');
    });

    it('stays on the target of a folded block, which has no outline', () => {
        const { target, outline } = current({});

        expect(outline).toBeNull();
        expect(target.className).toContain('bg-hud-accent');
    });
});

describe('a footer tile that cannot be used', () => {
    it('shows a short reason and keeps the full one in its tooltip', () => {
        const editor = {
            view: {},
            selected: { id: 'dm' },
            draft: { blocks: { dm: {} } },
            edit: {},
            copyBlocked: () => ({ reason: 'noCopy', name: 'dm' }),
        } as unknown as Editor;

        render(
            <EditorFooter
                editor={editor}
                nameOf={() => 'Панель'}
                reset={{ disabled: false, run: vi.fn() }}
                eyes={{ checked: false, onCheckedChange: vi.fn() }}
            />
        );

        const tile = screen.getByRole('button', { name: 'Дублювати' });

        expect(tile.textContent).toContain('Лише один екземпляр');
        expect(tile.getAttribute('title')).toContain('«Панель» не дублюється');
    });
});
