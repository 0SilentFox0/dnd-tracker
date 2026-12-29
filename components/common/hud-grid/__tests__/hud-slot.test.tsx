// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useHudSlot } from '@/components/common/hud-grid/hud-slot-context';
import { HudSlot } from '@/components/common/hud-grid/HudSlot';

const px = { x: 10, y: 20, w: 300, h: 200 };

// the body has no box of its own without padding or scale
const PLAIN =
    '<div data-hud-slot="log" data-side="right" class="hud-slot-cell" style="left:10px;top:20px;width:300px;height:200px;align-items:flex-end;justify-content:center"><div class="hud-slot-body" style="display:contents"><span>x</span></div></div>';

function Size() {
    const slot = useHudSlot();

    return <span data-testid="size">{`${slot?.px.w}x${slot?.px.h}`}</span>;
}

const mount = (look: Parameters<typeof HudSlot>[0]['look']) =>
    render(
        <HudSlot id="log" zone="r2" px={px} look={look}>
            <Size />
        </HudSlot>
    );

const slotOf = (view: ReturnType<typeof mount>) =>
    view.container.querySelector<HTMLElement>('[data-hud-slot]')!;

afterEach(cleanup);

describe('HudSlot', () => {
    it('keeps its markup without a style', () => {
        const plain = (look?: object) =>
            renderToStaticMarkup(
                <HudSlot id="log" zone="r2" px={px} look={look}>
                    <span>x</span>
                </HudSlot>
            );

        expect(plain()).toBe(PLAIN);
        expect(plain({ zone: 'r2', px })).toBe(PLAIN);
    });

    it('turns into a row that keeps the zone anchor', () => {
        const view = render(
            <HudSlot id="menu" zone="tr" px={px} row>
                <span>x</span>
            </HudSlot>
        );

        const { style } = slotOf(view);

        expect(style.flexDirection).toBe('row');
        expect(style.justifyContent).toBe('flex-end');
        expect(style.alignItems).toBe('flex-start');
    });

    it('gives its content the size left after padding, over the scale', () => {
        const view = mount({ pad: 10, style: { scale: 115 } });

        expect(view.getByTestId('size').textContent).toBe(
            `${280 / 1.15}x${180 / 1.15}`
        );

        const body = view.container.querySelector<HTMLElement>(
            '.hud-slot-body'
        )!;

        expect(body.style.zoom).toBe('1.15');
        expect(parseFloat(body.style.padding)).toBeCloseTo(10 / 1.15);
    });

    it('keeps the content state while the padding comes and goes', () => {
        const at = (pad: number) => (
            <HudSlot id="log" zone="r2" px={px} look={{ pad }}>
                <input aria-label="hp" />
            </HudSlot>
        );

        const view = render(at(0));

        const input = view.getByRole('textbox') as HTMLInputElement;

        input.value = '7';

        for (const pad of [8, 0]) {
            view.rerender(at(pad));

            expect(view.getByRole('textbox')).toBe(input);
        }

        expect(input.value).toBe('7');
    });

    it('marks frame, background, font and text size on the slot', () => {
        const slot = slotOf(
            mount({
                style: { frame: 'thin', bg: 60, font: 'narrow', text: 120 },
            })
        );

        expect(slot.dataset.frame).toBe('thin');
        expect(slot.hasAttribute('data-bg')).toBe(true);
        expect(slot.style.getPropertyValue('--slot-bg')).toBe('60%');
        expect(slot.dataset.font).toBe('narrow');
        expect(slot.dataset.text).toBe('120');
        expect(slot.style.getPropertyValue('--hud-text-scale')).toBe('1.2');
        expect(
            slot.querySelector<HTMLElement>('.hud-slot-body')!.style.display
        ).toBe('contents');
    });

    it('draws a backing only for a framed block without its own frame', () => {
        const backing = (look: Parameters<typeof mount>[0]) =>
            !!slotOf(mount(look)).querySelector(
                '.hud-slot-backing[aria-hidden]'
            );

        expect(backing({ bare: true, style: { frame: 'thin' } })).toBe(true);
        expect(backing({ bare: true, style: { frame: 'ornate' } })).toBe(true);
        expect(backing({ bare: true, style: { frame: 'none' } })).toBe(false);
        expect(backing({ bare: true })).toBe(false);
        expect(backing({ style: { frame: 'thin' } })).toBe(false);
    });
});
