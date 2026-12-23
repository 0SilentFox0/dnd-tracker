// @vitest-environment happy-dom
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ScenarioDesk } from '../ScenarioDesk';

vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));

afterEach(cleanup);

const layout = {
    ref: () => {},
    measured: true,
    scenesInDrawer: true,
    contextInDrawer: true,
};

function Desk() {
    const [scenes, setScenes] = useState(false);

    const [context, setContext] = useState(false);

    const [gone, setGone] = useState(false);

    return (
        <div className="scenario-book">
            <div className="sb-bar">
                <button type="button" className="sb-bar-more">more</button>
            </div>
            <button type="button" onClick={() => setScenes(true)}>scenes</button>
            {!gone && (
                <button type="button" onClick={() => setContext(true)}>panel</button>
            )}
            <ScenarioDesk
                focus={false}
                layout={layout}
                zones={{
                    scenes: (
                        <a
                            href="#sec-s1"
                            className="sd-sec"
                            data-sec="s1"
                            onClick={(e) => {
                                e.preventDefault();
                                setScenes(false);
                            }}
                        >
                            section
                        </a>
                    ),
                    context: (
                        <button type="button" onClick={() => setGone(true)}>
                            drop opener
                        </button>
                    ),
                }}
                sheets={{
                    scenes: { open: scenes, onOpenChange: setScenes },
                    context: { open: context, onOpenChange: setContext },
                }}
            >
                <section id="sec-s1">body</section>
            </ScenarioDesk>
        </div>
    );
}

// Radix returns focus in a timeout after unmounting
const settle = () => act(() => new Promise((r) => setTimeout(r, 20)));

const open = async (name: string) => {
    const opener = screen.getByText(name);

    opener.focus();
    fireEvent.click(opener);
    await settle();

    return opener;
};

describe('desk drawers return focus', () => {
    it.each(['scenes', 'panel'])('%s: Escape goes back to the opener', async (name) => {
        render(<Desk />);

        const opener = await open(name);

        expect(document.activeElement).not.toBe(opener);
        fireEvent.keyDown(document.activeElement as Element, { key: 'Escape' });
        await settle();

        expect(document.activeElement).toBe(opener);
    });

    it('the close button goes back to the opener', async () => {
        render(<Desk />);

        const opener = await open('panel');

        const close = screen.getByLabelText('sheet.close');

        close.focus();
        fireEvent.click(close);
        await settle();

        expect(document.activeElement).toBe(opener);
    });

    it('a gone opener falls back to the bar menu', async () => {
        render(<Desk />);

        await open('panel');
        fireEvent.click(screen.getByText('drop opener'));
        fireEvent.keyDown(document.activeElement as Element, { key: 'Escape' });
        await settle();

        expect(document.activeElement).toBe(screen.getByText('more'));
    });

    it('picking a section focuses the section, not the opener', async () => {
        render(<Desk />);

        await open('scenes');

        const link = screen.getByText('section');

        link.focus();
        fireEvent.click(link);
        await settle();

        expect(document.activeElement?.id).toBe('sec-s1');
    });
});
