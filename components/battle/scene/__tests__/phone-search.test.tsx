// @vitest-environment happy-dom

import { createRef } from 'react';
import { cleanup, fireEvent, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { SceneTopButtons } from '../layout/SceneShared';

import '@/lib/test/install-systems';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { searchWindow, useSearchWindowOpen } from '@/lib/hooks/help';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

afterEach(() => {
    cleanup();
    searchWindow.close();
});

describe('search on the phone battle screen', () => {
    it.each([
        ['DM', true],
        ['player', false],
    ])('%s opens it from the settings menu only', (_, isDM) => {
        const opened = renderHook(() => useSearchWindowOpen());

        render(
            <SceneTopButtons
                ref={createRef<HTMLDivElement>()}
                className=""
                phone
                settings={{ tabs: { value: 'map', set: () => {} } }}
                drawers={{ toggle: () => {}, active: null }}
            />,
            { wrapper: fakeScene({ isDM }).wrapper }
        );

        expect(screen.queryByRole('button', { name: 'База знань' })).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Налаштування' }));
        fireEvent.click(screen.getByRole('button', { name: 'База знань' }));

        expect(opened.result.current).toBe(true);
    });
});
