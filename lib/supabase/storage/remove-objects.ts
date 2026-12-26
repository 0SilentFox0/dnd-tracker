import type { StorageBucket } from '@/lib/supabase/storage/list-entries';
import { logger } from '@/lib/utils/common/logger';

/** Local and preview databases share Storage with production but not its rows, so a file unused here may be in use there. */
export const isProductionDeploy = () => process.env.VERCEL_ENV === 'production';

/** Every deletion of stored files goes through here. Outside production it does nothing unless STORAGE_DELETE=true says that this Storage is not shared. */
export async function removeObjects(
    storage: Pick<StorageBucket, 'remove'>,
    paths: string[]
): Promise<{ error: Error | null }> {
    if (!isProductionDeploy() && process.env.STORAGE_DELETE !== 'true') {
        logger.warn('[storage] files are not deleted outside production', {
            paths,
        });

        return { error: null };
    }

    return storage.remove(paths);
}
