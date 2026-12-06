import { createHash, randomBytes } from 'node:crypto';

import 'server-only';
import {
    API_TOKEN_PREFIX,
    type ApiTokenScope,
    isApiTokenScope,
    READ_ONLY_API_TOKEN_SCOPES,
} from '@/lib/constants/ai';
import { isDemoCopy, isDemoKind } from '@/lib/constants/campaigns';
import { prisma } from '@/lib/db';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { isDmMember } from '@/lib/utils/api/is-dm';
import type {
    ApiTokenSummary,
    CreateApiTokenInput,
    CreatedApiToken,
} from '@/types/ai';

export const isTokenActive = (
    token: { revokedAt: Date | null; expiresAt: Date | null },
    now = Date.now()
) => !token.revokedAt && !(token.expiresAt && token.expiresAt.getTime() <= now);

const SELECT = {
    id: true,
    name: true,
    prefix: true,
    scopes: true,
    executionMode: true,
    lastUsedAt: true,
    expiresAt: true,
    createdAt: true,
} as const;

const LAST_USED_THROTTLE_MS = 60_000;

export const hashToken = (raw: string) =>
    createHash('sha256').update(raw).digest('hex');

const knownScopes = (raw: string[]): ApiTokenScope[] =>
    raw.filter(isApiTokenScope);

const toSummary = (r: {
    id: string;
    name: string;
    prefix: string;
    scopes: string[];
    lastUsedAt: Date | null;
    expiresAt: Date | null;
    createdAt: Date;
    executionMode?: string;
}): ApiTokenSummary => ({
    ...r,
    executionMode: r.executionMode === 'auto' ? 'auto' : 'review',
    scopes: knownScopes(r.scopes),
    lastUsedAt: r.lastUsedAt?.toISOString() ?? null,
    expiresAt: r.expiresAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
});

export async function createApiToken(
    campaignId: string,
    userId: string,
    { name, scopes, expiresAt }: CreateApiTokenInput,
    executionMode?: string,
    db: Pick<typeof prisma, 'apiToken'> = prisma
): Promise<CreatedApiToken> {
    const token = `${API_TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`;

    const row = await db.apiToken.create({
        data: {
            campaignId,
            userId,
            name,
            tokenHash: hashToken(token),
            prefix: token.slice(0, API_TOKEN_PREFIX.length + 4),
            scopes: [...scopes],
            expiresAt: expiresAt ? new Date(expiresAt) : null,
            ...(executionMode && { executionMode }),
        },
        select: SELECT,
    });

    return { ...toSummary(row), token };
}

export async function listApiTokens(
    campaignId: string,
    userId: string
): Promise<ApiTokenSummary[]> {
    const rows = await prisma.apiToken.findMany({
        where: { campaignId, userId, revokedAt: null },
        select: SELECT,
        orderBy: { createdAt: 'desc' },
    });

    return rows.map(toSummary);
}

export async function revokeApiToken(
    campaignId: string,
    userId: string,
    tokenId: string
): Promise<boolean> {
    return (
        (
            await prisma.apiToken.updateMany({
                where: { id: tokenId, campaignId, userId, revokedAt: null },
                data: { revokedAt: new Date() },
            })
        ).count > 0
    );
}

export async function rotateApiToken(
    campaignId: string,
    userId: string,
    tokenId: string
): Promise<CreatedApiToken | null> {
    const old = await prisma.apiToken.findFirst({
        where: { id: tokenId, campaignId, userId, revokedAt: null },
        select: { ...SELECT },
    });

    if (!old) return null;

    const ttlMs = old.expiresAt
        ? old.expiresAt.getTime() - old.createdAt.getTime()
        : null;

    return prisma.$transaction(async (tx) => {
        // the conditional revoke is the claim: a parallel rotate of the same token matches no row and rolls back
        const claimed = await tx.apiToken.updateMany({
            where: { id: tokenId, campaignId, userId, revokedAt: null },
            data: { revokedAt: new Date() },
        });

        if (claimed.count === 0) return null;

        return createApiToken(
            campaignId,
            userId,
            {
                name: old.name,
                scopes: knownScopes(old.scopes),
                expiresAt:
                    ttlMs === null
                        ? null
                        : new Date(Date.now() + ttlMs).toISOString(),
            },
            old.executionMode,
            tx
        );
    });
}

export type VerifiedApiToken = {
    id: string;
    campaignId: string;
    userId: string;
    scopes: ApiTokenScope[];
    locale: Locale;
};

export async function verifyApiToken(
    raw: string
): Promise<VerifiedApiToken | 'expired' | null> {
    if (!raw.startsWith(API_TOKEN_PREFIX)) return null;

    const row = await prisma.apiToken.findUnique({
        where: { tokenHash: hashToken(raw) },
        select: {
            id: true,
            campaignId: true,
            userId: true,
            revokedAt: true,
            expiresAt: true,
            scopes: true,
            campaign: {
                select: { kind: true, dmUserId: true, demoOwnerId: true },
            },
        },
    });

    if (!row || row.revokedAt) return null;

    if (row.campaign && isDemoCopy(row.campaign)) return null;

    if (!isTokenActive(row)) return 'expired';

    const [members, owner] = await Promise.all([
        prisma.campaignMember.findMany({
            where: { campaignId: row.campaignId, userId: row.userId },
            select: { role: true },
        }),
        prisma.user.findUnique({
            where: { id: row.userId },
            select: { locale: true },
        }),
    ]);

    const legacyDemo = isDemoKind(row.campaign?.kind);

    const ownerOk = legacyDemo
        ? row.userId === row.campaign?.dmUserId
        : isDmMember(members);

    if (!ownerOk) return null;

    await prisma.apiToken.updateMany({
        where: {
            id: row.id,
            OR: [
                { lastUsedAt: null },
                {
                    lastUsedAt: {
                        lt: new Date(Date.now() - LAST_USED_THROTTLE_MS),
                    },
                },
            ],
        },
        data: { lastUsedAt: new Date() },
    });

    const scopes = knownScopes(row.scopes);

    return {
        id: row.id,
        campaignId: row.campaignId,
        userId: row.userId,
        scopes: legacyDemo
            ? scopes.filter((s) => READ_ONLY_API_TOKEN_SCOPES.includes(s))
            : scopes,
        locale: isLocale(owner?.locale) ? owner.locale : 'en',
    };
}
