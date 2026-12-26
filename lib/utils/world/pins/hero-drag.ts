import type { MapPoint } from '@/types/campaign/world';

const DROP_EPS = 0.002;

export function dragGroup(clusterIds: string[], selected: string[]): string[] {
    const picked = new Set(selected);

    if (!clusterIds.some((id) => picked.has(id))) return clusterIds;

    return [...new Set([...selected, ...clusterIds])];
}

export function dropIsNoop(
    group: { x: number; y: number }[],
    to: MapPoint,
    eps = DROP_EPS
): boolean {
    return group.every((p) => Math.hypot(p.x - to.x, p.y - to.y) < eps);
}
