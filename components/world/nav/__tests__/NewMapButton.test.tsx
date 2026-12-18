// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MapTree } from '../MapTree';
import { NewMapButton } from '../NewMapButton';

import { render } from '@/components/ui/__tests__/uk-intl';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

afterEach(cleanup);

describe('NewMapButton', () => {
    it('renders as the tree footer and fires onClick', () => {
        const onClick = vi.fn();

        render(<MapTree maps={[]} activeId={null} onOpen={vi.fn()} footer={<NewMapButton onClick={onClick} />} />);

        fireEvent.click(screen.getByRole('button', { name: 'Нова карта' }));

        expect(onClick).toHaveBeenCalledTimes(1);
    });
});
