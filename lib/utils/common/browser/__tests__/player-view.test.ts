// @vitest-environment happy-dom
import { type ComponentProps, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';

import { PlayerViewGuard } from '@/components/common/shell/PlayerViewGuard';
import {
    PLAYER_VIEW_BOOTSTRAP,
    PLAYER_VIEW_PENDING_ATTR,
    playerViewKey,
    type PlayerViewScope,
} from '@/lib/utils/common/browser/player-view';

afterEach(() => {
    window.sessionStorage.clear();
    document.documentElement.removeAttribute(PLAYER_VIEW_PENDING_ATTR);
});

const run = (scope: PlayerViewScope, storage: Storage = sessionStorage) =>
    new Function('document', 'sessionStorage', PLAYER_VIEW_BOOTSTRAP)(
        {
            documentElement: document.documentElement,
            currentScript: { dataset: { key: playerViewKey(scope) } },
        },
        storage
    );

describe('playerViewKey', () => {
    it('matches the flag keys', () => {
        expect(playerViewKey({ kind: 'battle', id: 'b1' })).toBe(
            'player-view:b1'
        );
        expect(playerViewKey({ kind: 'show', id: 'c1' })).toBe(
            'player-view:show:c1'
        );
    });
});

describe('PLAYER_VIEW_BOOTSTRAP', () => {
    it('marks <html> when the flag is on', () => {
        window.sessionStorage.setItem('player-view:b1', 'on');
        run({ kind: 'battle', id: 'b1' });

        expect(
            document.documentElement.hasAttribute(PLAYER_VIEW_PENDING_ATTR)
        ).toBe(true);
    });

    it('leaves <html> alone when off, missing or for another scope', () => {
        window.sessionStorage.setItem('player-view:b1', 'off');
        window.sessionStorage.setItem('player-view:show:c1', 'on');
        run({ kind: 'battle', id: 'b1' });
        run({ kind: 'battle', id: 'b2' });

        expect(
            document.documentElement.hasAttribute(PLAYER_VIEW_PENDING_ATTR)
        ).toBe(false);
    });

    it('does not throw when storage is unavailable', () => {
        expect(() =>
            run({ kind: 'show', id: 'c' }, {
                getItem() {
                    throw new Error('x');
                },
            } as unknown as Storage)
        ).not.toThrow();
    });
});

it('the guard hands the key to the script and escapes it', () => {
    const html = renderToStaticMarkup(
        createElement(
            PlayerViewGuard,
            {
                scope: { kind: 'battle', id: '"></script>' },
            } as ComponentProps<typeof PlayerViewGuard>,
            'scene'
        )
    );

    expect(html).toContain(
        `<script data-key="player-view:&quot;&gt;&lt;/script&gt;">${PLAYER_VIEW_BOOTSTRAP}</script>`
    );
});
