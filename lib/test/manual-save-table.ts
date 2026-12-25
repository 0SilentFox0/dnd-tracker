import { act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';
import type { ConfirmOptions } from '@/lib/hooks/common';

/** One table for every editor saved by hand: what a save must do, whatever the document is. */

export type Answer = 'lost' | 'refused';

export interface Tab {
    /** Types `mark` into the field the table watches. */
    edit(mark: string): void;
    dirty(): boolean;
    /** Presses Save without waiting. */
    press(): void;
    close(): void;
    /** After "take theirs": the edits of this tab are gone for the stored version. */
    tookTheirs(): boolean;
}

export interface EditorUnderTest {
    open(): Promise<Tab>;
    stored(): string;
    /** How many times the server has changed the document. */
    changes(): number;
    /** What becomes of the next write. */
    next(answer: Answer): void;
    /** Holds every write until the returned function is called. */
    hold(): () => void;
}

export const windows = {
    answer: 'stay' as 'mine' | 'theirs' | 'stay',
    asked: 0,
};

/** The window of the app: notices are read, a conflict window is answered as `windows.answer` says. */
export const answerWindows = vi.fn(async (question: ConfirmOptions) => {
    if (question.cancelLabel === null) return true;

    windows.asked++;

    if (windows.answer === 'theirs') question.onCancel?.();

    return windows.answer === 'mine';
});

export const flush = () =>
    act(async () => {
        for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));
    });

/** A document behind a version, the way a mocked api module serves it. */
export function createStore(mark: string) {
    const answers: Answer[] = [];

    let gate: Promise<void> | null = null;

    const store = {
        mark,
        version: 1,
        answers,
        reset() {
            Object.assign(store, { mark, version: 1 });
            answers.length = 0;
            gate = null;
        },
        hold() {
            let release = () => {};

            gate = new Promise<void>((resolve) => {
                release = resolve;
            });

            return () => {
                gate = null;
                release();
            };
        },
        async write<T>(expected: number, next: string, result: () => T, errorKey?: string): Promise<T> {
            await gate;

            const answer = answers.shift();

            if (answer === 'refused') throw new ApiError('refused', 500, '/x');

            if (expected !== store.version) throw new ApiError('conflict', 409, '/x', undefined, errorKey);

            Object.assign(store, { mark: next, version: store.version + 1 });

            if (answer === 'lost') throw new TypeError('Failed to fetch');

            return result();
        },
    };

    return store;
}

interface Table {
    editor(): EditorUnderTest;
    asks: boolean;
}

const type = (tab: Tab, mark: string) => act(async () => tab.edit(mark));

const save = async (tab: Tab) => {
    act(() => tab.press());
    await flush();
};

function itHandlesTwoTabs({ editor, asks }: Table) {
    const twoTabs = async () => {
        const first = await editor().open();

        const second = await editor().open();

        await type(first, 'first');
        await save(first);
        await type(second, 'second');

        return second;
    };

    it('leaves the other tab its edits when the conflict window is closed without an answer', async () => {
        const second = await twoTabs();

        await save(second);

        expect(editor().stored()).toBe('first');
        expect(second.dirty()).toBe(true);

        if (asks) expect(windows.asked).toBe(1);
    });

    it('writes my version over the other one on "keep mine"', async () => {
        const second = await twoTabs();

        windows.answer = 'mine';
        await save(second);

        expect(editor().stored()).toBe('second');
        expect(second.dirty()).toBe(false);
    });

    it('keeps the stored version on "take theirs"', async () => {
        const second = await twoTabs();

        windows.answer = 'theirs';
        await save(second);

        expect(editor().stored()).toBe('first');
        expect(second.tookTheirs()).toBe(true);
    });
}

function itHandlesLostAnswers({ editor }: Table) {
    it('does not double a save whose answer was lost, nor call it a conflict', async () => {
        const tab = await editor().open();

        await type(tab, 'first');
        editor().next('lost');
        await save(tab);
        expect(tab.dirty()).toBe(true);

        windows.asked = 0;
        await save(tab);

        expect(editor().stored()).toBe('first');
        expect(editor().changes()).toBe(1);
        expect(tab.dirty()).toBe(false);
        expect(windows.asked).toBe(0);
    });

    it('saves edits made after a lost answer over its own save', async () => {
        const tab = await editor().open();

        await type(tab, 'first');
        editor().next('lost');
        await save(tab);
        await type(tab, 'second');
        await save(tab);

        expect(editor().stored()).toBe('second');
        expect(tab.dirty()).toBe(false);
        expect(windows.asked).toBe(0);
    });
}

function itHandlesLateAndFailedAnswers({ editor }: Table) {
    it('keeps an edit made during the save unsaved, and saves it next', async () => {
        const tab = await editor().open();

        await type(tab, 'first');

        const release = editor().hold();

        act(() => tab.press());
        await flush();
        await type(tab, 'second');
        release();
        await flush();

        expect(editor().stored()).toBe('first');
        expect(tab.dirty()).toBe(true);

        await save(tab);
        expect(editor().stored()).toBe('second');
        expect(tab.dirty()).toBe(false);
    });

    it('takes an answer that comes after the editor closed', async () => {
        const tab = await editor().open();

        await type(tab, 'first');

        const release = editor().hold();

        act(() => tab.press());
        await flush();
        tab.close();
        release();
        await flush();

        expect(editor().stored()).toBe('first');
        expect(windows.asked).toBe(0);
    });

    it('keeps the edits of a save that failed, and the next one stores them', async () => {
        const tab = await editor().open();

        await type(tab, 'first');
        editor().next('refused');
        await save(tab);

        expect(editor().changes()).toBe(0);
        expect(tab.dirty()).toBe(true);

        await save(tab);
        expect(editor().stored()).toBe('first');
        expect(tab.dirty()).toBe(false);
    });
}

export function itSavesByHand(name: string, setup: () => EditorUnderTest, { asks = true } = {}) {
    describe(`${name}: saving by hand`, () => {
        let current: EditorUnderTest;

        beforeEach(() => {
            windows.answer = 'stay';
            windows.asked = 0;
            current = setup();
        });

        const table = { editor: () => current, asks };

        itHandlesTwoTabs(table);
        itHandlesLostAnswers(table);
        itHandlesLateAndFailedAnswers(table);
    });
}
