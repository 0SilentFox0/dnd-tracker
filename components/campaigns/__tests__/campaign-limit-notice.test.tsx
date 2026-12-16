// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { CampaignLimitNotice } from '../CampaignLimitNotice';

afterEach(cleanup);

describe('CampaignLimitNotice', () => {
    it('links back and, when billing is on, to the plans', () => {
        render(
            <CampaignLimitNotice
                title="Limit"
                message="Your plan allows up to 1 of these"
                backLabel="Back"
                seePlansLabel="See plans"
            />
        );

        expect(screen.getByRole('link', { name: 'See plans' }).getAttribute('href')).toBe(
            '/settings/subscription'
        );
        expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe(
            '/campaigns'
        );
    });

    it('has no plans link without a label', () => {
        render(<CampaignLimitNotice title="L" message="m" backLabel="Back" />);

        expect(screen.queryByRole('link', { name: 'See plans' })).toBeNull();
    });
});
