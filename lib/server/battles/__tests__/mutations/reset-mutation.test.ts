import { describe, expect, it } from 'vitest';

import { context, participant } from './fixtures';

import { resetMutation } from '@/lib/server/battles/mutations/reset/reset-mutation';
import { withoutStartZones } from '@/lib/utils/battle/participant/presence/reserve';

describe('reset mutation', () => {
    it('повертає бій у prepared, прибирає учасників і весь журнал', () => {
        const out = resetMutation(context());

        expect(out.participants).toEqual([]);
        expect(out.pending).toEqual([]);
        expect(out.scene).toEqual({
            status: 'prepared',
            round: 1,
            turnIndex: 0,
            pendingChoice: null,
            sceneState: null,
            startedAt: null,
            completedAt: null,
        });
        expect(out.history).toEqual({ clear: true });
    });

    it('прибирає барʼєри з карти (вони лише для бою), решту місцевості лишає', () => {
        const map = { cols: 8, rows: 8, background: null, opacity: 0.3 };

        const terrain = {
            '1:1': { kind: 'barrier' as const, untilRound: 5 },
            '2:2': { kind: 'wall' as const },
        };

        const ctx = context();

        const out = resetMutation({
            ...ctx,
            meta: { ...ctx.meta, map: { ...map, terrain } },
        });

        expect(out.scene?.map).toEqual({
            ...map,
            terrain: { '2:2': { kind: 'wall' } },
        });
        expect(
            resetMutation({ ...ctx, meta: { ...ctx.meta, map } }).scene
        ).not.toHaveProperty('map');
    });

    it('зберігає motion і weather карти', () => {
        const map = {
            cols: 8,
            rows: 8,
            background: null,
            opacity: 0.3,
            motion: { axis: 'y' as const, speed: -2.5 },
            weather: 'rain' as const,
        };

        const ctx = context();

        expect(
            resetMutation({
                ...ctx,
                meta: {
                    ...ctx.meta,
                    map: {
                        ...map,
                        terrain: {
                            '1:1': { kind: 'barrier' as const, untilRound: 5 },
                        },
                    },
                },
            }).scene?.map
        ).toEqual(map);
    });

    it('скидає стан карти (видалені ребра, двері), якщо він непорожній', () => {
        const ctx = context();

        const state = { removedEdges: ['1:1:e'], doors: {} };

        expect(
            resetMutation({ ...ctx, meta: { ...ctx.meta, mapState: state } })
                .scene
        ).toHaveProperty('mapState', null);
        expect(
            resetMutation({
                ...ctx,
                meta: {
                    ...ctx.meta,
                    mapRef: { mapId: 'm1', version: 1 },
                    mapState: {
                        removedEdges: [],
                        doors: { '0:0:e': { open: true, locked: false } },
                    },
                },
            }).scene
        ).toHaveProperty('mapState', null);
        expect(resetMutation(ctx).scene).not.toHaveProperty('mapState');
    });

    it('maps a bound plan back to slot refs and clears its run state', () => {
        const ctx = context({
            participants: [
                participant('rt-1', { sourceId: 'unit1', instanceNumber: 1 }),
            ],
        });

        ctx.meta.plan = {
            triggers: [
                {
                    id: 't',
                    label: 't',
                    mode: 'ask',
                    repeat: false,
                    enabled: true,
                    when: { type: 'turnStart', participantId: 'rt-1' },
                    conditions: [],
                    actions: [{ type: 'weather', weather: 'rain' }],
                },
            ],
            state: {
                fired: { t: 1 },
                pending: [
                    { id: 'p', triggerId: 't', firedAt: { round: 1, seq: 1 } },
                ],
            },
        } as never;

        const out = resetMutation(ctx);

        expect(out.scene?.plan?.triggers[0].when).toEqual({
            type: 'turnStart',
            participantId: 'slot:unit1:1',
        });
        expect(out.scene?.plan?.state).toEqual({ fired: {}, pending: [] });
    });

    it('the start zones the DM drew survive a start and a reset', () => {
        const startZones = { ally: [{ x: 0, y: 0, w: 2, h: 2 }], enemy: [] };

        const map = {
            cols: 8,
            rows: 8,
            background: null,
            opacity: 0.3,
            startZones,
        };

        const started = withoutStartZones(map);

        expect(started).not.toHaveProperty('startZones');

        const ctx = context();

        const out = resetMutation({
            ...ctx,
            meta: { ...ctx.meta, map: started },
        });

        expect(out.scene?.map).toEqual(map);
    });
});
