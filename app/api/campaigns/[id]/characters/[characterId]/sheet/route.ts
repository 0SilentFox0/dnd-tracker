import {
    parseSheetView,
    readCharacterSheet,
} from '@/lib/server/characters/core/read-sheet';

export async function GET(
    request: Request,
    { params }: { params: Promise<{ id: string; characterId: string }> }
) {
    const view = parseSheetView(new URL(request.url).searchParams.get('view'));

    return readCharacterSheet({ ...(await params), view });
}
