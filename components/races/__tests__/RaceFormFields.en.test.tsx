// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RaceFormFields } from '@/components/races/RaceFormFields';
import '@/components/systems/registry';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { campaignKeys } from '@/lib/hooks/campaigns/keys';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

enableRealIntl();

describe('RaceFormFields (en)', () => {
    afterEach(cleanup);

    it('renders English text without raw keys', async () => {
        const client = new QueryClient();

        client.setQueryData(campaignKeys.system('c1'), { key: 'dnd5e' });

        const { container } = await renderWithIntl(
            <ConfirmProvider>
                <QueryClientProvider client={client}>
                    <RaceFormFields
                        campaignId="c1"
                        form={{
                            data: {
                                name: 'Elf',
                                icon: '',
                                availableSkills: [],
                                disabledSkills: [],
                                abilities: [],
                            },
                            set: vi.fn(),
                        }}
                        compact
                    />
                </QueryClientProvider>
            </ConfirmProvider>,
            {
                locale: 'en',
                namespaces: [
                    'common',
                    'validation',
                    'races',
                    'choices',
                    'abilities',
                ],
            }
        );

        expect(screen.getByText('Race name *')).toBeInTheDocument();
        expect(screen.getByRole('tab', { name: /Stats/ })).toBeInTheDocument();
        expect(
            await screen.findByText('Spell slot progression')
        ).toBeInTheDocument();
        expect(container.textContent).not.toMatch(/races\./);
    });
});
