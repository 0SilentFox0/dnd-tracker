import 'server-only';
import { prisma } from '@/lib/db';
import type { PlanGrantInput } from '@/lib/schemas/account/admin';

export async function setPlanGrant(
    userId: string,
    grantedBy: string,
    { plan, expiresAt, note }: PlanGrantInput
): Promise<void> {
    await prisma.planGrant.upsert({
        where: { userId },
        create: { userId, plan, expiresAt, note, grantedBy },
        update: { plan, expiresAt, note, grantedBy },
    });
}

export async function revokePlanGrant(userId: string): Promise<void> {
    await prisma.planGrant.deleteMany({ where: { userId } });
}
