// @vitest-environment happy-dom

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { QuizShell } from '../QuizShell';

describe('QuizShell', () => {
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('refits the height when content above it appears after mount', () => {
        let top = 60;

        let resized: () => void = () => {};

        const observed: Element[] = [];

        vi.stubGlobal(
            'ResizeObserver',
            class {
                constructor(cb: () => void) {
                    resized = cb;
                }
                observe(el: Element) {
                    observed.push(el);
                }
                disconnect() {}
            }
        );
        vi.stubGlobal('requestAnimationFrame', (cb: () => void) => {
            cb();

            return 1;
        });
        vi.spyOn(
            HTMLElement.prototype,
            'getBoundingClientRect'
        ).mockImplementation(() => ({ top, bottom: 0 }) as DOMRect);

        const { container } = render(
            <div className="hud-page">
                <form>
                    <QuizShell
                        header={null}
                        stepper={null}
                        preview={null}
                        footer={null}
                    >
                        body
                    </QuizShell>
                </form>
            </div>
        );

        const shell = container.querySelector<HTMLElement>('.quiz-shell');

        expect(shell?.style.getPropertyValue('--quiz-offset')).toBe('60px');
        expect(observed).toEqual([container.querySelector('.hud-page')]);

        top = 150;
        resized();

        expect(shell?.style.getPropertyValue('--quiz-offset')).toBe('150px');
    });
});
