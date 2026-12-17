// @vitest-environment happy-dom
import { NextIntlClientProvider } from 'next-intl';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TrackPicker } from '../TrackPicker';

import { AUDIO_SKIN } from '@/components/audio/hud-skin';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import music from '@/messages/uk/music.json';
import show from '@/messages/uk/show.json';

const toggle = vi.hoisted(() => vi.fn());

enableRealIntl();
vi.mock('@/lib/hooks/music', () => ({
    useTracks: () => ({
        data: [
            { id: 't1', title: 'Таверна', kind: 'file', url: 'u', group: null },
        ],
    }),
    useTrackPreview: () => ({
        playingId: null,
        failedId: null,
        progress: null,
        toggle,
        stop: vi.fn(),
    }),
}));

afterEach(cleanup);

describe('TrackPicker', () => {
    it('кнопка прослуховування не вибирає трек', () => {
        const onChange = vi.fn();

        render(
            <NextIntlClientProvider locale="uk" messages={{ music, show }}>
                <TrackPicker
                    campaignId="c"
                    value={undefined}
                    onChange={onChange}
                />
            </NextIntlClientProvider>
        );

        fireEvent.click(
            screen.getByRole('button', { name: /Слухати: Таверна/ })
        );

        expect(toggle).toHaveBeenCalled();
        expect(onChange).not.toHaveBeenCalled();
    });

    it('uses the battle playlist skin for the current row', () => {
        render(
            <NextIntlClientProvider locale="uk" messages={{ music, show }}>
                <TrackPicker campaignId="c" value="t1" onChange={vi.fn()} />
            </NextIntlClientProvider>
        );

        const row = screen.getByRole('button', { name: 'Таверна', pressed: true });

        expect(row.className).toContain(AUDIO_SKIN.rowCurrent);
        expect(screen.getByRole('searchbox').className).toContain('pl-9');
    });
});
