import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';

const db = vi.hoisted(() => ({
    campaign: { findUnique: vi.fn() },
}));

vi.mock('@/lib/server/billing/entitlements', async () =>
    (await import('@/lib/test/mock-entitlements')).entitlementsStub()
);
vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/server/templates/publish/export-campaign', () => ({
    exportCampaign: vi.fn(async () => ({ tables: {} })),
}));

import { saveCampaignAsTemplate } from '../action-service';
import { assertNotDemoCopy } from '../demo-guard';

import { getCampaignPlan } from '@/lib/server/billing/entitlements';
import { ContentError } from '@/lib/server/content/errors';
import { exportCampaignDownload } from '@/lib/server/templates/publish/export-download';
import { publishTemplate } from '@/lib/server/templates/publish/service';

beforeEach(() => vi.clearAllMocks());

describe('assertNotDemoCopy', () => {
    it('throws a 403 ContentError for a demo copy', async () => {
        db.campaign.findUnique.mockResolvedValue({ demoOwnerId: 'u1' });

        await expect(assertNotDemoCopy('c1')).rejects.toMatchObject({
            status: 403,
            message: API_ERRORS.DEMO_FEATURE_DISABLED,
        });
        await expect(assertNotDemoCopy('c1')).rejects.toBeInstanceOf(
            ContentError
        );
    });

    it('passes an ordinary campaign', async () => {
        db.campaign.findUnique.mockResolvedValue({ demoOwnerId: null });

        await expect(assertNotDemoCopy('c1')).resolves.toBeUndefined();
    });
});

describe('template export and publish on a demo copy', () => {
    it('export download is refused', async () => {
        db.campaign.findUnique.mockResolvedValue({ demoOwnerId: 'u1' });

        await expect(exportCampaignDownload('c1')).rejects.toMatchObject({
            status: 403,
        });
    });

    it('export download works for an ordinary campaign', async () => {
        db.campaign.findUnique.mockResolvedValue({ demoOwnerId: null });

        await expect(exportCampaignDownload('c1')).resolves.toMatchObject({
            bundle: { tables: {} },
        });
    });

    it('publish is refused', async () => {
        db.campaign.findUnique.mockResolvedValue({
            demoOwnerId: 'u1',
            kind: 'campaign',
            baseSourceId: null,
        });

        await expect(
            publishTemplate({
                campaignId: 'c1',
                userId: 'u1',
                isDM: true,
                via: 'session',
                scopes: null,
            })
        ).rejects.toMatchObject({
            status: 403,
            message: API_ERRORS.DEMO_FEATURE_DISABLED,
        });
    });

    it('save as template is refused', async () => {
        db.campaign.findUnique.mockResolvedValue({ demoOwnerId: 'u1' });

        await expect(
            saveCampaignAsTemplate(
                {
                    campaignId: 'c1',
                    userId: 'u1',
                    isDM: true,
                    via: 'session',
                    scopes: null,
                },
                { name: 'Copy' }
            )
        ).rejects.toMatchObject({
            status: 403,
            message: API_ERRORS.DEMO_FEATURE_DISABLED,
        });
    });
});

describe('template features need the DM plan', () => {
    const actor = {
        campaignId: 'c1',
        userId: 'u1',
        isDM: true,
        via: 'session' as const,
        scopes: null,
    };

    it('save as template and publish are refused without templatePublish', async () => {
        db.campaign.findUnique.mockResolvedValue({ demoOwnerId: null });
        vi.mocked(getCampaignPlan).mockResolvedValue('hero');

        await expect(
            saveCampaignAsTemplate(actor, { name: 'T' })
        ).rejects.toMatchObject({ status: 403, message: API_ERRORS.PLAN_FEATURE });
        await expect(publishTemplate(actor)).rejects.toMatchObject({
            status: 403,
            message: API_ERRORS.PLAN_FEATURE,
        });
    });
});
