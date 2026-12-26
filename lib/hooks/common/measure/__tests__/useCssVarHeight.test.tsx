// @vitest-environment happy-dom
import { useRef } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useCssVarHeight } from '../useCssVarHeight';

afterEach(cleanup);

function Bar() {
    const ref = useRef<HTMLDivElement>(null);

    useCssVarHeight(ref, '--h', '#head');

    return <div ref={ref} />;
}

const measure = (zoom?: number) => {
    const { container } = render(
        <>
            <div
                id="head"
                ref={(el) => {
                    if (!el) return;

                    Object.defineProperty(el, 'offsetHeight', { value: 50 });
                    Object.defineProperty(el, 'currentCSSZoom', {
                        value: zoom,
                    });
                }}
            />
            <section>
                <Bar />
            </section>
        </>
    );

    return container.querySelector('section')?.style.getPropertyValue('--h');
};

describe('useCssVarHeight', () => {
    it('mirrors the height, scaled by the zoom of the measured element', () => {
        expect(measure(1.2)).toBe('60px');
    });

    it('falls back to the plain height where zoom is not reported', () => {
        expect(measure(undefined)).toBe('50px');
    });
});
