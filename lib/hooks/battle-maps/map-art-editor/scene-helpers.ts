import { isStampId } from '@/lib/constants/map-art/stamps';
import type { MapArtScene } from '@/types/maps/battle-map';
import type { LogLine } from '@/types/text';

export const notice = (key: string): LogLine => ({
    message: `maps.editor.art.notice.${key}`,
});

export const unknownStampsNotice = (count: number): LogLine => ({
    message: 'maps.editor.art.notice.unknownStamps',
    params: { count },
});

export const dropUnknownStamps = (
    scene: MapArtScene
): { scene: MapArtScene; dropped: number } => {
    const stamps = scene.stamps.filter((s) => isStampId(s.asset));

    const dropped = scene.stamps.length - stamps.length;

    return dropped ? { scene: { ...scene, stamps }, dropped } : { scene, dropped };
};

export const withoutKeys = <T>(rec: Record<string, T>, keys: readonly string[]) => {
    const next = { ...rec };

    for (const k of keys) delete next[k];

    return next;
};
