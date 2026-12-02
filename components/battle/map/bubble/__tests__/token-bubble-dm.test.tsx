// @vitest-environment happy-dom

import type { ReactNode } from 'react';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

vi.mock('@/components/hud/fonts', () => ({ hudFontClassName: '' }));

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<typeof import('@/lib/hooks/common')>()),
    useMediaQuery: () => false,
}));

import { TokenBubble } from '../TokenBubble';

import '@/components/systems/registry';
import { usePublishDmRow } from '@/components/battle/dm/tools/dm-row-store';
import {
    BattleSceneContext,
    useDmParticipantActions,
} from '@/lib/hooks/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { render } from '@/lib/i18n/test/render-uk';

vi.unmock('next-intl');

afterEach(cleanup);

function Publisher() {
    usePublishDmRow(useDmParticipantActions({ onChangeHp: vi.fn() }).row);

    return null;
}

function setup(isDM: boolean, mapBusy = false) {
    const base = fakeScene({
        isDM,
        status: 'active',
        map: { cols: 8, rows: 4, background: null, opacity: 0.3 },
    });

    const Wrapper = ({ children }: { children: ReactNode }) => (
        <base.wrapper>
            <BattleSceneContext.Provider
                value={{ ...base.value, selectedId: 'gob' }}
            >
                {children}
            </BattleSceneContext.Provider>
        </base.wrapper>
    );

    return render(
        <>
            <Publisher />
            <TokenBubble mapBusy={mapBusy} />
        </>,
        { wrapper: Wrapper }
    );
}

describe('TokenBubble DM actions', () => {
    it('the DM gets inline HP and kill', () => {
        setup(true);

        expect(screen.getByRole('button', { name: 'Вбити' })).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Застосувати' })).toBeTruthy();
    });

    it('a player gets none of them', () => {
        setup(false);

        expect(screen.queryByRole('button', { name: 'Вбити' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Застосувати' })).toBeNull();
    });

    it('an active brush (map busy) closes the bubble with its actions', () => {
        setup(true, true);

        expect(screen.queryByRole('button', { name: 'Вбити' })).toBeNull();
    });
});
