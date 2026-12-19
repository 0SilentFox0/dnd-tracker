import { describe, expect, it, vi } from 'vitest';

import { drawStampPass, stampGradeOn } from '../stamp-draw';

import { emptyScene } from '@/lib/utils/terrain/scene';

function fakeGl() {
    const uniforms: Record<string, number[]> = {};

    const draws: number[] = [];

    const gl = {
        TRIANGLE_STRIP: 5,
        useProgram: vi.fn(),
        uniform1i: vi.fn(),
        uniform1f: (n: string, v: number) => (uniforms[n] = [v]),
        uniform2f: (n: string, ...v: number[]) => (uniforms[n] = v),
        uniform3f: vi.fn(),
        drawArraysInstanced: (_m: number, _f: number, _c: number, n: number) => draws.push(uniforms.uShadow[0] * 1000 + n),
    };

    const prog = { program: {}, uniform: (n: string) => n };

    return { gl: gl as unknown as WebGL2RenderingContext, prog: prog as never, uniforms, draws };
}

const size = { w: 1536, h: 1536 };

const pass = (scene: ReturnType<typeof emptyScene>) => ({ scene, view: { x: 0, y: 0, zoom: 1 }, w: 100, h: 100, count: 7 });

describe('drawStampPass', () => {
    it('grades and shadows painted world stamps: shadows first, one per instance', () => {
        const { gl, prog, uniforms, draws } = fakeGl();

        drawStampPass(gl, prog, pass(emptyScene('world', size, 'color', 1, 'ocean')));

        expect(uniforms.uGrade).toEqual([1]);
        expect(draws).toEqual([1007, 7]);
        expect(uniforms.uShadowOff[0]).toBeCloseTo(4);
    });

    it('sets uInk for the ink style only', () => {
        const a = fakeGl();

        drawStampPass(a.gl, a.prog, pass(emptyScene('world', size, 'ink', 1, 'ocean')));

        const b = fakeGl();

        drawStampPass(b.gl, b.prog, pass(emptyScene('world', size, 'color', 1, 'ocean')));

        expect([a.uniforms.uInk, b.uniforms.uInk]).toEqual([[1], [0]]);
    });

    it('does neither for the schematic look', () => {
        const { gl, prog, uniforms, draws } = fakeGl();

        drawStampPass(gl, prog, pass({ ...emptyScene('world', size, 'color', 1, 'ocean'), stampLook: 'schematic' }));

        expect(uniforms.uGrade).toEqual([0]);
        expect(draws).toEqual([7]);
    });

    it('does neither outside world scenes', () => {
        const scene = emptyScene('location', size, 'color', 1, 'grass');

        expect(stampGradeOn(scene)).toBe(false);
    });
});
