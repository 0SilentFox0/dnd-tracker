// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { AtmosphereBlock } from '../AtmosphereBlock';

import '@/lib/test/install-systems';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

afterEach(cleanup);

describe('AtmosphereBlock', () => {
    it('keeps the DM-only view toggles and drops weather, light and look', () => {
        const { wrapper: Wrapper } = fakeScene({ isDM: true });

        render(
            <Wrapper>
                <AtmosphereBlock mode="advanced" inUse={new Set()} />
            </Wrapper>
        );

        for (const name of ['Лампи', 'Підлога', 'Дощ', 'Темрява'])
            expect(screen.queryByRole('button', { name })).toBeNull();

        expect(screen.getByRole('button', { name: 'Анімації' })).toBeTruthy();
    });
});
