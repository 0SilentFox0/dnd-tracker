import 'server-only';
import { prisma } from '@/lib/db';
import { hashEmail } from '@/lib/utils/admin/email-hash';
import { logger } from '@/lib/utils/common/logger';

let warnedNoSecret = false;

/** Account deletion cascades `billing_customers`, so the used trial is remembered by email hash in `account_deletions`. */
export async function trialUsedByDeletedAccount(
    email: string | null
): Promise<boolean> {
    if (!email) return false;

    const emailHash = hashEmail(email, process.env.ADMIN_HASH_SECRET);

    if (!emailHash) {
        if (!warnedNoSecret) {
            warnedNoSecret = true;
            logger.warn('[billing] ADMIN_HASH_SECRET is unset, the trial tombstone check is disabled');
        }

        return false;
    }

    const tombstone = await prisma.accountDeletion.findFirst({
        where: { emailHash, trialUsed: true },
        select: { id: true },
    });

    return tombstone !== null;
}
