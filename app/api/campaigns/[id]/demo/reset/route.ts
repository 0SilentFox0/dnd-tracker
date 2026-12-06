export const maxDuration = 60;

import { resetDemoHandler } from './reset-handler';

export async function POST(
    _req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;

    return resetDemoHandler(id);
}
