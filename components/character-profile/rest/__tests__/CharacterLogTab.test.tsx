// @vitest-environment happy-dom
import { NextIntlClientProvider } from 'next-intl';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CharacterLogTab } from '../CharacterLogTab';

import { ProfileProvider } from '@/components/character-profile/ProfileContext';
import type { Namespace } from '@/lib/i18n/config';
import { loadMessages } from '@/lib/i18n/scopes/messages';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { CharacterSheet } from '@/types/characters/sheet';

enableRealIntl();

const rules = vi.hoisted(() => ({ data: undefined as unknown }));

vi.mock('@/lib/hooks/campaigns', async (orig) => ({
    ...(await orig<object>()),
    useCampaignRules: () => rules,
}));
vi.mock('@/lib/hooks/characters', async (orig) => ({
    ...(await orig<object>()),
    useCharacterLog: () => ({
        data: {
            pages: [
                {
                    entries: [
                        {
                            id: 'e1',
                            createdAt: '2026-12-01T10:00:00.000Z',
                            kind: 'corruption',
                            data: {
                                points: 2,
                                total: 8,
                                threshold: 6,
                                mutation: true,
                                summary: {
                                    mutation: {
                                        text: {
                                            message:
                                                'wfrpCorruption.mutations.physical.3',
                                        },
                                    },
                                },
                            },
                        },
                    ],
                },
            ],
        },
    }),
}));

import '@/lib/test/install-systems';

const mount = async (modules: string[], namespaces: Namespace[]) => {
    rules.data = { ...DEFAULT_RULES, system: { key: 'wfrp', modules } };

    render(
        <NextIntlClientProvider
            locale="en"
            timeZone="UTC"
            messages={await loadMessages('en', namespaces)}
        >
            <ProfileProvider
                campaignId="c"
                characterId="h"
                canEdit={false}
                sheet={{} as CharacterSheet}
            >
                <CharacterLogTab />
            </ProfileProvider>
        </NextIntlClientProvider>
    );

    return screen.getByRole('listitem').textContent ?? '';
};

describe('a mutation line of the character log', () => {
    afterEach(cleanup);

    it('names the mutation while corruption is on', async () => {
        const line = await mount([], ['rest', 'wfrpCorruption']);

        expect(line).toContain('Corruption +2 (8/6)');
        expect(line).not.toContain('…');
        expect(line).not.toContain('wfrpCorruption');
    });

    it('stays readable once corruption is switched off and its texts are not loaded', async () => {
        const line = await mount(['-wfrpcorruption'], ['rest']);

        expect(line).toContain('Corruption +2 (8/6)');
        expect(line).toContain('mutation: …');
        expect(line).not.toContain('wfrpCorruption');
    });
});
