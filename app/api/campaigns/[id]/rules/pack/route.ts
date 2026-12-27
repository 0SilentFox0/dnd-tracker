import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { exportRulesPack } from '@/lib/server/campaigns/rules-share/export';
import {
    importRulesPack,
    PackImportBodySchema,
} from '@/lib/server/campaigns/rules-share/import';
import { type RouteCtx, runContent } from '@/lib/server/content/content-routes';
import { NEED } from '@/lib/utils/api/access/need';
import {
    checkRateLimit,
    rateLimitResponse,
} from '@/lib/utils/api/request/rate-limit';
import { readJsonBody } from '@/lib/utils/api/request/read-json-body';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';
import { PACK_LIMITS } from '@/lib/utils/rules/share/limits';

// every tick in either dialog is a read, so reads have their own, wider counter
const LIMITS = {
    read: { scope: 'rulesPackRead', limit: 120 },
    write: { scope: 'rulesPack', limit: 20 },
} as const;

const limited = async (userId: string, kind: keyof typeof LIMITS) => {
    const rate = await checkRateLimit({
        userId,
        ...LIMITS[kind],
        windowSeconds: 60,
    });

    return rate.allowed ? null : rateLimitResponse(rate);
};

const listOf = (value: string | null) => value?.split(',').filter(Boolean) ?? [];

const privately = (body: unknown) =>
    NextResponse.json(body, { headers: PRIVATE_NO_STORE_HEADERS });

export const GET = (req: Request, ctx: RouteCtx) =>
    runContent(
        { req, ctx, need: NEED.readSession, action: 'rules pack export' },
        async (actor) => {
            const refused = await limited(actor.userId, 'read');

            if (refused) return refused;

            const params = new URL(req.url).searchParams;

            const picked = params.has('mechanics') || params.has('scales');

            return privately(
                await exportRulesPack(
                    actor,
                    picked
                        ? {
                              mechanics: listOf(params.get('mechanics')),
                              scales: listOf(params.get('scales')),
                          }
                        : null
                )
            );
        }
    );

export const POST = (req: Request, ctx: RouteCtx) =>
    runContent(
        { req, ctx, need: NEED.writeAll, action: 'rules pack import' },
        async (actor) => {
            // not `parseBody`: it walks the value recursively before any depth check
            const json = await readJsonBody(req, PACK_LIMITS.bytes);

            const body = json.ok
                ? PackImportBodySchema.safeParse(json.value)
                : undefined;

            const writes = body?.success && body.data.basis !== undefined;

            const refused = await limited(
                actor.userId,
                writes ? 'write' : 'read'
            );

            if (refused) return refused;

            if (!json.ok)
                return json.reason === 'size'
                    ? errorResponse(API_ERRORS.BODY_TOO_LARGE, 413)
                    : errorResponse(API_ERRORS.INVALID_JSON, 400);

            if (!body?.success)
                return errorResponse(
                    API_ERRORS.INVALID_BODY,
                    400,
                    body?.error.issues
                );

            return privately(
                await importRulesPack(
                    actor,
                    body.data,
                    await getRequestLocale()
                )
            );
        }
    );
