import { aiCatalog } from '@/lib/utils/ai-catalog';

export const dynamic = 'force-static';

export function GET() {
    return Response.json(aiCatalog());
}
