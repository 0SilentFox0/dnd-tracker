// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DemoTourStep } from '@/lib/onboarding/demo-tours';
import {
    endsOnMissingLastTarget,
    prepareTourStep,
    stepWait,
} from '@/lib/utils/onboarding/demo-tour-dom';

const step = (patch: Partial<DemoTourStep> = {}): DemoTourStep => ({
    id: 's',
    target: '[data-tour="x.missing"]',
    titleKey: 't',
    descriptionKey: 'd',
    ...patch,
});

const env = () => ({
    campaignPath: '/campaigns/c',
    push: vi.fn(),
    onTall: vi.fn(),
});

beforeEach(() => {
    vi.useFakeTimers();
    window.history.replaceState({}, '', '/campaigns/c');
});

afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
});

describe('prepareTourStep with a missing anchor', () => {
    it('gives up on an optional target instead of hanging', async () => {
        const e = env();

        const done = vi.fn();

        void prepareTourStep(step({ optional: true }), e).then(done);

        await vi.advanceTimersByTimeAsync(3000);

        expect(done).toHaveBeenCalled();
        expect(e.onTall).not.toHaveBeenCalled();
    });

    it('does not navigate when the link anchor never appears', async () => {
        const e = env();

        const done = vi.fn();

        void prepareTourStep(step({ routeFromTarget: 'x.link' }), e).then(done);

        await vi.advanceTimersByTimeAsync(20000);

        expect(done).toHaveBeenCalled();
        expect(e.push).not.toHaveBeenCalled();
    });

    it('skips a missing click source and still resolves', async () => {
        const e = env();

        const done = vi.fn();

        void prepareTourStep(
            step({ clickFromTarget: 'x.button', optional: true }),
            e
        ).then(done);

        await vi.advanceTimersByTimeAsync(8000);

        expect(done).toHaveBeenCalled();
    });
});

describe('prepareTourStep with a part the layout hides', () => {
    it.each([
        ['target', step({}), 'x.missing'],
        ['click source', step({ clickFromTarget: 'x.button' }), 'x.button'],
    ])('gives up on a hidden %s at once', async (_, item, anchor) => {
        document.body.innerHTML = `<span hidden data-tour-hidden="a.b ${anchor}"></span>`;

        const done = vi.fn();

        void prepareTourStep(item, env()).then(done);

        await vi.advanceTimersByTimeAsync(0);

        expect(done).toHaveBeenCalled();
    });
});

describe('endsOnMissingLastTarget', () => {
    it('ends the tour when the last step anchor is missing', () => {
        expect(
            endsOnMissingLastTarget(
                { type: 'error:target_not_found', index: 8 },
                9
            )
        ).toBe(true);
    });

    it('keeps going for a missing middle anchor or other events', () => {
        expect(
            endsOnMissingLastTarget(
                { type: 'error:target_not_found', index: 3 },
                9
            )
        ).toBe(false);
        expect(endsOnMissingLastTarget({ type: 'tooltip', index: 8 }, 9)).toBe(
            false
        );
    });
});

describe('stepWait', () => {
    it('waits longer for a slow optional step than for a plain optional one', () => {
        expect(stepWait({ optional: true, slow: true })).toBeGreaterThan(
            stepWait({ optional: true })
        );
    });
});
