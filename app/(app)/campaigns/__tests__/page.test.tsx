import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import Link from 'next/link';
import { describe, expect, it, vi } from 'vitest';

import CampaignsPage from '../page';

import { CampaignCard } from '@/components/campaigns/list/CampaignCard';
import { CampaignsHeader } from '@/components/campaigns/list/CampaignsHeader';
import { TemplateTiles } from '@/components/campaigns/templates/TemplateTiles';
import { CampaignRole, CampaignStatus } from '@/lib/constants/campaign/campaigns';
import { fakeModule } from '@/lib/test/fake-modules';

const findMany = vi.fn();

const findUnique = vi.fn();

const count = vi.fn(async () => 0);

vi.mock('@/lib/server/billing/entitlements', async () =>
    (await import('@/lib/test/mock-entitlements')).entitlementsStub()
);

fakeModule('@/lib/auth', () => ({
    getAuthUser: async () => ({ id: 'owner' }),
}));
fakeModule('@/lib/db', () => ({
    prisma: {
        campaign: {
            findMany: (...args: unknown[]) => findMany(...args),
            findUnique: (...args: unknown[]) => findUnique(...args),
            count: (...args: unknown[]) => count(...(args as [])),
        },
        user: { findUnique: async () => ({ id: 'owner', email: null }) },
    },
}));

function tileProps(node: ReactNode): Record<string, unknown> | null {
    if (!isValidElement(node)) return null;

    const element = node as ReactElement<{ children?: ReactNode }>;

    if (element.type === TemplateTiles)
        return element.props as Record<string, unknown>;

    for (const child of ([] as ReactNode[]).concat(
        element.props.children ?? []
    )) {
        const found = tileProps(child);

        if (found) return found;
    }

    return null;
}

describe('campaign owner template tiles', () => {
    it('omits legacy official uk even for its owner while preserving private same-name templates', async () => {
        const srd = {
            kind: 'template',
            visibility: 'official',
            name: '5e SRD 5.2',
            templateKey: 'srd-5.2',
            description: null,
            rules: { system: { key: 'dnd5e' } },
        };

        findMany
            .mockResolvedValueOnce([
                { ...srd, id: 'canonical', locale: null },
                { ...srd, id: 'legacy', locale: 'uk' },
                { ...srd, id: 'private', visibility: 'private', locale: 'uk' },
            ])
            .mockResolvedValueOnce([]);
        findUnique.mockResolvedValue(null);

        expect(
            tileProps(
                await CampaignsPage({ searchParams: Promise.resolve({}) })
            )?.templates
        ).toEqual([
            expect.objectContaining({ id: 'canonical' }),
            expect.objectContaining({ id: 'private' }),
        ]);
        expect(findMany.mock.calls[0][0].select).toMatchObject({
            kind: true,
            visibility: true,
        });
    });

    it('links the Demo card to /demo and keeps the copy out of the list', async () => {
        findMany
            .mockReset()
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([]);
        findUnique.mockResolvedValueOnce({ id: 'copy-1' });

        const tree = await CampaignsPage({ searchParams: Promise.resolve({}) });

        const links: Array<{ href?: string; children?: ReactNode }> = [];

        const visit = (node: ReactNode) => {
            if (!isValidElement(node)) return;

            const element = node as ReactElement<{
                href?: string;
                children?: ReactNode;
            }>;

            if (element.type === Link) links.push(element.props);

            for (const child of ([] as ReactNode[]).concat(
                element.props.children ?? []
            ))
                visit(child);
        };

        visit(tree);

        expect(links).toContainEqual(
            expect.objectContaining({ href: '/demo' })
        );
        expect(findMany.mock.calls[1][0].where).toMatchObject({
            demoOwnerId: null,
        });
    });
    it('lists only the signed-in member’s active campaigns', async () => {
        findMany.mockReset().mockResolvedValue([]);
        findUnique.mockResolvedValue(null);

        await CampaignsPage({ searchParams: Promise.resolve({}) });

        expect(findMany.mock.calls[1][0].where).toMatchObject({
            status: CampaignStatus.ACTIVE,
            members: { some: { userId: 'owner' } },
        });
    });

    it('offers deletion only to the owner, not to every DM', async () => {
        const campaign = (id: string, dmUserId: string) => ({
            id,
            name: id,
            description: null,
            coverImage: null,
            maxLevel: 5,
            inviteCode: 'CODE',
            dmUserId,
            members: [{ userId: 'owner', role: CampaignRole.DM }],
        });

        findMany
            .mockReset()
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([
                campaign('mine', 'owner'),
                campaign('helped', 'someone-else'),
            ]);
        findUnique.mockResolvedValue(null);

        const canDelete: Record<string, boolean> = {};

        const visit = (node: ReactNode) => {
            if (!isValidElement(node)) return;

            const element = node as ReactElement<{
                children?: ReactNode;
                campaign?: { id: string };
                canDelete?: boolean;
            }>;

            if (element.type === CampaignCard && element.props.campaign)
                canDelete[element.props.campaign.id] =
                    element.props.canDelete === true;

            for (const child of Children.toArray(element.props.children))
                visit(child);
        };

        visit(await CampaignsPage({ searchParams: Promise.resolve({}) }));

        expect(canDelete).toEqual({ mine: true, helped: false });
    });

    it('replaces the New campaign card with a non-link note at the limit', async () => {
        findMany.mockReset().mockResolvedValue([]);
        findUnique.mockResolvedValue(null);
        count.mockResolvedValue(25);

        const hrefs: string[] = [];

        let disabled = 0;

        const visit = (node: ReactNode) => {
            if (!isValidElement(node)) return;

            const element = node as ReactElement<{
                href?: string;
                children?: ReactNode;
                'aria-disabled'?: string;
            }>;

            if (element.type === Link && element.props.href)
                hrefs.push(element.props.href);

            if (element.type === CampaignsHeader)
                visit(
                    CampaignsHeader(
                        element.props as Parameters<typeof CampaignsHeader>[0]
                    )
                );

            if (element.props['aria-disabled'] === 'true') disabled += 1;

            for (const child of ([] as ReactNode[]).concat(
                element.props.children ?? []
            ))
                visit(child);
        };

        visit(await CampaignsPage({ searchParams: Promise.resolve({}) }));

        expect(hrefs).not.toContain('/campaigns/new');
        expect(disabled).toBe(1);
    });
});
