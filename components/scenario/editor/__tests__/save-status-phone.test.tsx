// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';

import { SaveStatus } from '@/components/scenario/editor/chrome/SaveStatus';
import type { DraftState } from '@/lib/hooks/scenario';

const css = readFileSync('components/scenario/book/scenario-book.css', 'utf8');

const happy = (
    window as unknown as {
        happyDOM: { setViewport: (v: { width: number }) => void };
    }
).happyDOM;

function shown(state: DraftState) {
    happy.setViewport({ width: 390 });

    const style = document.createElement('style');

    style.textContent = css;
    document.head.appendChild(style);
    render(
        <div className="scenario-book">
            <span className="sb-bar-slot">
                <SaveStatus
                    state={state}
                    onRetry={() => {}}
                    onReload={() => {}}
                />
            </span>
        </div>
    );

    // not getByRole: it skips what is display:none
    const status = document.querySelector('.sb-saved') as Element;

    return getComputedStyle(status).display !== 'none';
}

afterEach(() => {
    cleanup();
    document.head.innerHTML = '';
    happy.setViewport({ width: 1024 });
});

describe('save status on a phone', () => {
    it.each(['error', 'conflict'] as const)('shows %s', (state) => {
        expect(shown(state)).toBe(true);
    });

    it.each(['saved', 'saving', 'dirty'] as const)('hides %s', (state) => {
        expect(shown(state)).toBe(false);
    });
});
