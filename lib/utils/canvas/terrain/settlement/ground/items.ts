import { drawDecorItem, drawUPlaza } from '@/lib/utils/canvas/terrain/settlement/decor';
import { drawGatehouse, drawWallRun, drawWallTower } from '@/lib/utils/canvas/terrain/settlement/fortif/fortif';
import { drawYard } from '@/lib/utils/canvas/terrain/settlement/ground/ground';
import { type PaintCtx, polyPath } from '@/lib/utils/canvas/terrain/settlement/style';
import { drawBoat, drawBridge, drawDock } from '@/lib/utils/canvas/terrain/settlement/water-objects';
import type { Settlement } from '@/types/maps/terrain';

/** Everything that lies flat on the ground; props are drawn separately (painted look stands them up). */
type FlatSource = Pick<Settlement, 'uplazas' | 'ubaileys' | 'uyards' | 'bridges' | 'docks' | 'boats'>;

export function drawGroundFlat(p: PaintCtx, s: FlatSource, standing = false): void {
    const { c, S } = p;

    for (const pl of s.uplazas) drawUPlaza(p, pl);

    for (const b of s.ubaileys) {
        polyPath(c, b.poly);
        c.fillStyle = S.bailey;
        c.fill();
    }

    for (const y of s.uyards) drawYard(p, y);

    for (const b of s.bridges) drawBridge(p, b);

    if (standing) return;

    for (const d of s.docks) drawDock(p, d);

    for (const b of s.boats) drawBoat(p, b);
}

export function drawGroundItems(p: PaintCtx, s: FlatSource & Pick<Settlement, 'decor'>): void {
    drawGroundFlat(p, s);

    for (const d of s.decor) if (d.t !== 'windmill') drawDecorItem(p, d);
}

export function drawUserFortif(p: PaintCtx, s: Pick<Settlement, 'uwalls' | 'ugates' | 'utowers'>): void {
    for (const w of s.uwalls) drawWallRun(p, w.run);

    for (const g of s.ugates) drawGatehouse(p, g);

    for (const t of s.utowers) drawWallTower(p, t);
}
