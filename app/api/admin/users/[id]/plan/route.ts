import { planGrantSchema } from '@/lib/schemas/account/admin';
import { runUserAction } from '@/lib/server/admin/run-user-action';
import { revokePlanGrant, setPlanGrant } from '@/lib/server/billing/grants';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Ctx) {
    return runUserAction(
        { params, action: 'plan_grant', request, schema: planGrantSchema },
        async ({ id }, body, { adminUserId }) => {
            await setPlanGrant(id, adminUserId, body);

            return {
                plan: body.plan,
                expiresAt: body.expiresAt?.toISOString() ?? null,
            };
        }
    );
}

export async function DELETE(_request: Request, { params }: Ctx) {
    return runUserAction({ params, action: 'plan_revoke' }, async ({ id }) => {
        await revokePlanGrant(id);
    });
}
