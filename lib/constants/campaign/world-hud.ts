import type { HudRegistry } from '@/lib/utils/common/hud-layout/types';
import {
    hudPlace as at,
    hudSize as size,
} from '@/lib/utils/common/hud-layout/zones';
import type {
    WorldBlockId,
    WorldBlocks,
} from '@/types/campaign/world-interface';

export const WORLD_HUD: HudRegistry<WorldBlockId> = {
    blocks: {
        view: {
            zones: [
                'tr', 'tr2', 'tc', 'tl2', 'tl',
                'r1', 'r2', 'l1', 'l2', 'br', 'bl',
            ],
            min: size(2, 1),
            max: size(12, 8),
            default: at('tr', 7, 2),
            px: { row: size(254, 54), col: size(54, 254) },
            audience: 'dm',
            required: true,
        },
        tools: {
            zones: [
                'tl', 'tl2', 'tc', 'tr2', 'tr',
                'l1', 'l2', 'r1', 'r2', 'bl', 'br',
            ],
            min: size(2, 1),
            max: size(20, 14),
            default: at('tl', 11, 2),
            px: { row: size(448, 54), col: size(54, 374) },
            audience: 'dm',
            required: true,
        },
        crumbs: {
            zones: ['tc', 't2', 'tl2', 'tr2', 'tl', 'tr', 'b2'],
            min: size(4, 1),
            max: size(14, 2),
            default: at('tc', 10, 1),
            px: { row: size(180, 36) },
            audience: 'all',
            copy: true,
            required: true,
        },
        places: {
            zones: ['l1', 'l2', 'l3', 'li', 'r1', 'r2', 'r3', 'ri'],
            min: size(5, 4),
            max: size(12, 16),
            default: at('l1', 9, 12),
            px: { row: size(280, 240) },
            audience: 'all',
            warnOff: true,
        },
        work: {
            zones: ['r1', 'r2', 'r3', 'ri', 'l1', 'l2', 'l3', 'li'],
            min: size(6, 5),
            max: size(14, 16),
            default: at('r1', 10, 11),
            px: { row: size(320, 280) },
            audience: 'all',
        },
        zoom: {
            zones: [
                'br', 'r3', 'r2', 'r1', 'bl', 'l3',
                'l2', 'bc', 'br2', 'bl2', 'tr2', 'tl2',
            ],
            min: size(1, 1),
            max: size(6, 6),
            default: at('br', 2, 5),
            px: { row: size(174, 54), col: size(54, 174) },
            audience: 'all',
            warnOff: true,
        },
        call: {
            zones: [
                'bl2', 'bl', 'br2', 'br', 'bc',
                'b2', 'l3', 'r3', 'li', 'ri',
            ],
            min: size(4, 3),
            max: size(12, 9),
            default: at('bl2', 6, 5),
            px: { row: size(220, 120) },
            audience: 'all',
            style: 'scale',
            defaultOff: true,
        },
        filters: {
            zones: ['tl', 'tl2', 'tr2', 'tr', 'l1', 'r1', 'bl', 'br'],
            min: size(1, 1),
            max: size(2, 2),
            default: at('tl', 2, 2),
            px: { row: size(54, 54) },
            audience: 'player',
        },
        legend: {
            zones: ['br2', 'bc', 'bl2', 'bl', 'br', 'b2'],
            min: size(3, 1),
            max: size(10, 3),
            default: at('br2', 8, 1),
            px: { row: size(270, 32) },
            audience: 'all',
            copy: true,
        },
    },
    priority: [
        'view',
        'tools',
        'crumbs',
        'places',
        'work',
        'zoom',
        'call',
        'filters',
        'legend',
    ],
};
