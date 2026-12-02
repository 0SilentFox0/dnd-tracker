// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ParticipantModeMark } from '../ParticipantModeMark';

import '@/lib/test/install-systems';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';

enableRealIntl();

afterEach(cleanup);

describe('ParticipantModeMark', () => {
    it('renders nothing on a map without a mode', () => {
        const { container } = render(<ParticipantModeMark />, {
            wrapper: fakeScene().wrapper,
        });

        expect(container.querySelector('svg')).toBeNull();
    });

    it('renders the active mode mark', () => {
        render(<ParticipantModeMark />, {
            wrapper: fakeScene({ map: mazeMap({}, 8, 6) }).wrapper,
        });

        expect(screen.getByLabelText(/./)).toBeTruthy();
    });
});
