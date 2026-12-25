import { Eraser, Hammer } from 'lucide-react';

import type { TerrainEditorApi, TerrainPoint, TerrainPointerPhase, TerrainToolDef } from '@/lib/hooks/terrain';
import type { SettlementTools } from '@/lib/hooks/terrain-location';
import type { SettlementGhost } from '@/lib/utils/canvas/terrain/settlement/ghost';
import { type Bundle, clusterTick, dockFree, makeBundle, roadBundle, wallBundle } from '@/lib/utils/terrain/settlement/edit/bundle';
import { commitBundle } from '@/lib/utils/terrain/settlement/edit/commit';
import { eraseAt, standingAnchor } from '@/lib/utils/terrain/settlement/edit/erase';
import { commitPlacement } from '@/lib/utils/terrain/settlement/edit/gates';
import { PALETTE_FLAGS } from '@/lib/utils/terrain/settlement/edit/palette';
import { type PlaceReason, validate } from '@/lib/utils/terrain/settlement/edit/validate';
import { pickStanding, renderLookOf } from '@/lib/utils/terrain/settlement/oblique';
import { mulberry32 } from '@/lib/utils/terrain/settlement/rng';
import { settlementScale } from '@/lib/utils/terrain/settlement/scene';
import type { Pt, Settlement, TerrainScene } from '@/types/terrain';

export const PLACE_TOOL_ID = 'settlement-place';

export const ERASE_TOOL_ID = 'settlement-erase';

const CLICK_SLOP = 8;

const SNAP_TOWER = 14;

const ERASE_FACTOR = 0.5;

type Scheduler = (fn: () => void) => void;

type Toolkit = Pick<SettlementTools, 'ref' | 'set' | 'setGhost' | 'setStatus'>;

interface Down {
    x: number;
    y: number;
    alt: boolean;
    moved: number;
}

interface Group {
    last: { x: number; y: number };
    acc: number;
    changed: number;
    dir: number;
    ticks: number;
    start: Settlement;
}

interface Line {
    a: Pt;
    b: Pt;
    pts: Pt[];
}

const frameScheduler: Scheduler = (fn) => {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(fn);
    else fn();
};

const lineKind = (id: string): 'wall' | 'road' | 'dock' | null => (id === 'wall' ? 'wall' : id === 'road' ? 'road' : id === 'dock' ? 'dock' : null);

const missingFor = (brush: string): PlaceReason => (brush === 'gate' ? 'needWall' : 'needWater');

const roadWidth = (road: 'path' | 'dirt' | 'street') => (road === 'path' ? 6 : road === 'street' ? 15 : 11);

const toSu = (scene: TerrainScene, p: TerrainPoint) => {
    const k = settlementScale(scene);

    return { x: p.x / k, y: p.y / k };
};

export interface SettlementToolset {
    place: TerrainToolDef;
    erase: TerrainToolDef;
    onKey: (e: KeyboardEvent, api: TerrainEditorApi) => boolean;
}

/** Place/erase tools share one interaction state so Esc and the hotkeys reach an active drag. */
export function createSettlementTools(t: Toolkit, schedule: Scheduler = frameScheduler): SettlementToolset {
    let down: Down | null = null;

    let group: Group | null = null;

    let line: Line | null = null;

    let eraseStart: Settlement | null = null;

    let eraseHits = 0;

    /** Set until the pointer leaves the clicked spot: a trembling click must not erase what was under the removed object. */
    let eraseClick: { x: number; y: number } | null = null;

    let lastHover: { p: TerrainPoint; api: TerrainEditorApi } | null = null;

    let hoverQueued = false;

    const settlementOf = (api: TerrainEditorApi) => api.scene.settlement ?? null;

    const lineGhost = (kind: 'wall' | 'road' | 'dock', l: Line): SettlementGhost => ({
        bundle: null,
        reason: null,
        at: { x: l.b[0], y: l.b[1] },
        line: { kind, a: l.a, b: l.b, pts: l.pts, width: roadWidth(t.ref.current.road) },
    });

    const refuse = (reason: PlaceReason) => t.setStatus(reason);

    const computeGhost = (p: TerrainPoint, api: TerrainEditorApi) => {
        const s = settlementOf(api);

        const st = t.ref.current;

        const flags = PALETTE_FLAGS[st.brush];

        if (!s || api.tool !== PLACE_TOOL_ID || down || flags.line || (st.mode === 'group' && flags.cl)) return t.setGhost(null);

        const at = toSu(api.scene, p);

        if (at.x < 0 || at.y < 0 || at.x > s.w || at.y > s.h) return t.setGhost(null);

        const bundle = makeBundle(s, st.brush, at.x, at.y, st, { seed: st.vseed });

        const reason: PlaceReason | null = !bundle ? missingFor(st.brush) : st.brush === 'dock' ? null : validate(s, bundle);

        t.setGhost({ bundle, reason, at });
    };

    const queueGhost = (p: TerrainPoint, api: TerrainEditorApi) => {
        lastHover = { p, api };

        if (hoverQueued) return;

        hoverQueued = true;
        schedule(() => {
            hoverQueued = false;

            if (lastHover) computeGhost(lastHover.p, lastHover.api);
        });
    };

    const rebuildGhost = () => {
        if (lastHover) computeGhost(lastHover.p, lastHover.api);
    };

    const place = (api: TerrainEditorApi, s: Settlement, at: { x: number; y: number }, force: boolean) => {
        const st = t.ref.current;

        const bundle = makeBundle(s, st.brush, at.x, at.y, st, { seed: st.vseed });

        if (!bundle) return refuse(missingFor(st.brush));

        const reason = st.brush === 'dock' ? null : validate(s, bundle);

        if (reason && !force) return refuse(reason);

        api.updateScene({ settlement: commitPlacement(s, bundle) });
        t.set({ vseed: st.vseed + 1 });
        t.setStatus(null);
    };

    const tick = (api: TerrainEditorApi, g: Group, at: { x: number; y: number }) => {
        const s = settlementOf(api);

        if (!s) return;

        const st = t.ref.current;

        const rng = mulberry32(st.vseed * 7919 + g.ticks++);

        const bundles = clusterTick(s, st.brush, at, st, g.dir, rng);

        if (!bundles.length) return;

        const next = bundles.reduce<Settlement>((cur, b: Bundle) => commitBundle(cur, b), s);

        g.changed += bundles.length;
        api.updateScene({ settlement: next }, { undoable: false });
    };

    const finishLine = (api: TerrainEditorApi, s: Settlement, l: Line, at: { x: number; y: number }, d: Down) => {
        const st = t.ref.current;

        const len = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]);

        let add: Bundle | null = null;

        if (st.brush === 'dock') {
            if (len >= 16) add = dockFree(s, l.a, l.b, mulberry32(st.vseed * 7919 + 1));
            else return place(api, s, at, d.alt);
        } else if (st.brush === 'wall') {
            if (len >= 20) add = wallBundle(s, l.a, l.b);
        } else if (st.brush === 'road' && len >= 20 && l.pts.length >= 2) {
            add = roadBundle(s, [...l.pts.slice(0, -1), [at.x, at.y]], st.road);
        }

        if (add) api.updateScene({ settlement: commitPlacement(s, add) });
    };

    const snapEnd = (s: Settlement, at: { x: number; y: number }): Pt => {
        const tw = s.utowers.find((u) => Math.hypot(u.x - at.x, u.y - at.y) < SNAP_TOWER);

        return tw ? [tw.x, tw.y] : [at.x, at.y];
    };

    const placePointer = (phase: TerrainPointerPhase, p: TerrainPoint, api: TerrainEditorApi) => {
        const s = settlementOf(api);

        if (!s) return;

        const st = t.ref.current;

        const flags = PALETTE_FLAGS[st.brush];

        const at = toSu(api.scene, p);

        if (phase === 'down') {
            down = { x: at.x, y: at.y, alt: !!p.alt, moved: 0 };
            t.setGhost(null);

            if (flags.line || flags.drag) {
                const a: Pt = st.brush === 'wall' ? snapEnd(s, at) : [at.x, at.y];

                line = { a, b: a, pts: [[at.x, at.y]] };
            } else if (st.mode === 'group' && flags.cl) {
                group = { last: at, acc: 0, changed: 0, dir: 0, ticks: 0, start: s };
                tick(api, group, at);
            }

            return;
        }

        if (!down) return;

        if (phase === 'move') {
            down.moved = Math.max(down.moved, Math.hypot(at.x - down.x, at.y - down.y));

            if (group) {
                const d = Math.hypot(at.x - group.last.x, at.y - group.last.y);

                if (d > 0) {
                    group.dir = Math.atan2(at.y - group.last.y, at.x - group.last.x);
                    group.acc += d;
                    group.last = at;
                }

                if (group.acc >= 54 - 38 * st.dens) {
                    group.acc = 0;
                    tick(api, group, at);
                }
            } else if (line) {
                const kind = lineKind(st.brush);

                line.b = st.brush === 'wall' ? snapEnd(s, at) : [at.x, at.y];

                const tail = line.pts[line.pts.length - 1];

                if (Math.hypot(at.x - tail[0], at.y - tail[1]) >= 6) line.pts.push([at.x, at.y]);

                if (kind) t.setGhost(lineGhost(kind, line));
            }

            return;
        }

        const d = down;

        down = null;
        t.setGhost(null);

        if (group) {
            const g = group;

            group = null;

            if (g.changed) api.updateScene({ settlement: api.scene.settlement ?? g.start }, { before: { settlement: g.start } });

            return;
        }

        if (line) {
            const l = line;

            line = null;

            return finishLine(api, s, l, at, d);
        }

        if (d.moved < CLICK_SLOP) place(api, s, at, d.alt);
    };

    const erasePointer = (phase: TerrainPointerPhase, p: TerrainPoint, api: TerrainEditorApi) => {
        const s = settlementOf(api);

        if (!s) return;

        const st = t.ref.current;

        const at = toSu(api.scene, p);

        const apply = () => {
            const cur = settlementOf(api);

            if (!cur) return;

            const { next, hits } = eraseAt(cur, at, st.rad * ERASE_FACTOR, { trees: st.eraseTrees, roads: st.eraseRoads, fields: st.eraseFields });

            if (!hits) return;

            eraseHits += hits;
            api.updateScene({ settlement: next }, { undoable: false });
        };

        if (phase === 'down') {
            eraseStart = s;
            eraseHits = 0;
            eraseClick = at;

            if (renderLookOf(api.scene) === 'painted') {
                const picked = pickStanding(s, [at.x, at.y]);

                if (picked) {
                    const anchor = standingAnchor(picked);

                    const { next, hits } = anchor ? eraseAt(s, anchor, 0.5, { trees: true, roads: false, fields: false }) : { next: s, hits: 0 };

                    if (hits) {
                        eraseHits += hits;
                        api.updateScene({ settlement: next }, { undoable: false });

                        return;
                    }
                }
            }

            apply();
        } else if (phase === 'move') {
            if (eraseClick && Math.hypot(at.x - eraseClick.x, at.y - eraseClick.y) < CLICK_SLOP) return;

            eraseClick = null;

            if (eraseStart) apply();
        } else if (eraseStart) {
            const start = eraseStart;

            eraseStart = null;

            if (eraseHits > 0) api.updateScene({ settlement: api.scene.settlement ?? start }, { before: { settlement: start } });
        }
    };

    const cursorFor = (factor: number) => (api: TerrainEditorApi) => {
        const st = t.ref.current;

        if (!settlementOf(api)) return null;

        return { size: st.rad * factor * settlementScale(api.scene), dashed: factor === ERASE_FACTOR };
    };

    return {
        place: {
            id: PLACE_TOOL_ID,
            icon: Hammer,
            hotkey: 'B',
            group: 'objects',
            labelKey: 'location.tools.place',
            onPointer: placePointer,
            onHover: (p, api) => {
                if (!p) {
                    lastHover = null;

                    return t.setGhost(null);
                }

                queueGhost(p, api);
            },
            cursor: (api) => {
                const st = t.ref.current;

                const flags = PALETTE_FLAGS[st.brush];

                return st.mode === 'group' && flags.cl ? cursorFor(1)(api) : null;
            },
        },
        erase: {
            id: ERASE_TOOL_ID,
            icon: Eraser,
            hotkey: 'E',
            group: 'erase',
            labelKey: 'location.tools.erase',
            onPointer: erasePointer,
            cursor: cursorFor(ERASE_FACTOR),
        },
        onKey: (e) => {
            if (e.metaKey || e.ctrlKey || e.altKey) return false;

            const key = e.key.toLowerCase();

            const st = t.ref.current;

            if (key === 'escape') {
                if (!line) return false;

                line = null;
                down = null;
                t.setGhost(null);

                return true;
            }

            if (key === 'r') t.set({ rot: st.rot + (e.shiftKey ? Math.PI / 12 : Math.PI / 2) });
            else if (key === 'v') t.set({ vseed: st.vseed + 1 });
            else if (key === 'q') t.set({ mode: st.mode === 'click' ? 'group' : 'click' });
            else return false;

            rebuildGhost();

            return true;
        },
    };
}
