import { describe, expect, it } from 'vitest';

import {
    isFullBleedRoute,
    isInterfaceEditorRoute,
    isRailHiddenRoute,
    shouldUseGameShell,
} from '../game-shell-route';

describe('shouldUseGameShell', () => {
    it('enables the shell for the campaign list, dashboard, journal and both world views', () => {
        expect(shouldUseGameShell('/campaigns')).toBe(true);
        expect(shouldUseGameShell('/campaigns/campaign-1')).toBe(true);
        expect(shouldUseGameShell('/campaigns/campaign-1/')).toBe(true);
        expect(shouldUseGameShell('/campaigns/campaign-1/journal')).toBe(true);
        expect(shouldUseGameShell('/campaigns/campaign-1/rules')).toBe(true);
        expect(shouldUseGameShell('/campaigns/campaign-1/world')).toBe(true);
        expect(shouldUseGameShell('/campaigns/campaign-1/dm/world/')).toBe(
            true
        );
        expect(shouldUseGameShell('/campaigns/campaign-1/character')).toBe(
            true
        );
        expect(
            shouldUseGameShell('/campaigns/campaign-1/dm/characters/ch-1')
        ).toBe(true);
        expect(shouldUseGameShell('/campaigns/campaign-1/character/new')).toBe(
            false
        );
        expect(shouldUseGameShell('/campaigns/campaign-1/character/edit')).toBe(
            false
        );
        expect(
            shouldUseGameShell('/campaigns/campaign-1/character/draft')
        ).toBe(false);
        expect(shouldUseGameShell('/campaigns/campaign-1/dm/characters')).toBe(
            false
        );
        expect(
            shouldUseGameShell('/campaigns/campaign-1/dm/characters/new')
        ).toBe(false);
        expect(
            shouldUseGameShell('/campaigns/campaign-1/battles/battle-1')
        ).toBe(false);
        expect(shouldUseGameShell('/campaigns/campaign-1/help')).toBe(true);
        expect(shouldUseGameShell('/campaigns/campaign-1/help/dm-ai')).toBe(
            true
        );
        expect(shouldUseGameShell('/campaigns/new')).toBe(false);
        expect(shouldUseGameShell(null)).toBe(false);
    });
});

describe('shouldUseGameShell account pages', () => {
    it('covers profile, settings sub-pages, help and the sound library', () => {
        for (const p of [
            '/profile',
            '/settings/ai',
            '/settings/subscription',
            '/help',
            '/help/x',
            '/library/sounds',
        ])
            expect(shouldUseGameShell(p)).toBe(true);

        expect(shouldUseGameShell('/library')).toBe(false);
        expect(shouldUseGameShell('/settings')).toBe(false);
    });
});

describe('shouldUseGameShell invite link', () => {
    it('covers the join page, which draws the shell itself', () => {
        expect(shouldUseGameShell('/join/ABC123')).toBe(true);
        expect(shouldUseGameShell('/join/ABC123/')).toBe(true);
        expect(shouldUseGameShell('/join')).toBe(false);
    });
});

describe('isFullBleedRoute', () => {
    it('is true only for a single battle screen', () => {
        expect(isFullBleedRoute('/campaigns/c1/battles/b1')).toBe(true);
        expect(isFullBleedRoute('/campaigns/c1/battles/b1/')).toBe(true);
        expect(isFullBleedRoute('/campaigns/c1/battles')).toBe(false);
        expect(isFullBleedRoute('/campaigns/new')).toBe(false);
        expect(isFullBleedRoute('/campaigns/c1')).toBe(false);
        expect(isFullBleedRoute(null)).toBe(false);
    });
});

describe('isRailHiddenRoute', () => {
    it.each([
        ['/campaigns/c1/battles/b1', true],
        ['/campaigns/c1/dm/print', true],
        ['/campaigns/c1/dm/print/sheet', true],
        ['/campaigns/c1', false],
        ['/campaigns/c1/dm/spells', false],
        ['/campaigns/c1/dm/world', false],
    ])('%s -> %s', (path, hidden) => {
        expect(isRailHiddenRoute(path)).toBe(hidden);
    });
});

describe('isInterfaceEditorRoute', () => {
    it.each([
        '/campaigns/x/dm/interface',
        '/campaigns/x/dm/interface/',
        '/campaigns/x/dm/world/interface',
        '/campaigns/x/dm/world/interface/',
    ])('%s hides the rail but keeps the demo banner', (path) => {
        expect(isInterfaceEditorRoute(path)).toBe(true);
        expect(isRailHiddenRoute(path)).toBe(true);
        expect(isFullBleedRoute(path)).toBe(false);
    });

    it.each(['/campaigns/x/dm/world', '/campaigns/x/dm/interface/a', null])(
        '%s is not the editor',
        (path) => {
            expect(isInterfaceEditorRoute(path)).toBe(false);
        }
    );
});
