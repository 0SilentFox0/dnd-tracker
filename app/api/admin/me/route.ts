import { getAuthUserOptional } from '@/lib/auth';
import { isAdmin } from '@/lib/utils/api/access/admin-access';
import { privateJson } from '@/lib/utils/api/response/api-response';

export const dynamic = 'force-dynamic';

export async function GET() {
    const user = await getAuthUserOptional();

    return privateJson({ isAdmin: !!user && isAdmin(user) });
}
