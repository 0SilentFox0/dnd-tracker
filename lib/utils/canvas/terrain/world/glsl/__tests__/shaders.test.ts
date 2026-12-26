import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { GLSL_ATLAS } from '../atlas-glsl';
import { GLSL_FX2 } from '../fx2-glsl';
import { BLUR_FS, WORLD_FS, WORLD_FX_FS } from '../shaders';

import { ATLAS_PALETTE, ATLAS_SEA_GRADE } from '@/lib/constants/terrain/atlas';
import { atlasDefines, toneShader } from '@/lib/constants/terrain/atlas-glsl';
import { STAMP_FS, STAMP_VS } from '@/lib/utils/canvas/terrain/shaders';
import { ROAD_VS } from '@/lib/utils/canvas/terrain/world/roads';

const samplers = (src: string) => src.match(/uniform (highp )?sampler\w+/g)?.length ?? 0;

describe('world shaders', () => {
    it('WORLD_FS reads packed fields and the ground texture array within the sampler budget', () => {
        expect(WORLD_FS).toContain('uPxScale');
        expect(WORLD_FS).toContain('uAnim');
        expect(WORLD_FS).toContain('uniform highp sampler2DArray uGround');
        expect(WORLD_FS).not.toContain('tBog');
        expect(WORLD_FS).not.toContain('uniform sampler2D l0');
        expect(samplers(WORLD_FS)).toBe(10);
        expect(samplers(WORLD_FS)).toBeLessThanOrEqual(16);
    });

    it('mixes the grounds in the fixed priority order, snow last', () => {
        const order = ['sav*.9', 'stp*.92', 'jun*.92', 'swp*.92', 'des*.95', 'bad*.95', 'ash*.95', 'vol*.95', 'gmo*.95', 'crs*.95', 'snw*.95'];

        const at = order.map((k) => WORLD_FS.indexOf(k));

        expect(at.every((i) => i > 0)).toBe(true);
        expect([...at].sort((a, b) => a - b)).toEqual(at);
    });

    it('atlas land uses the race tints: steppe, necrotic and cave', () => {
        expect(GLSL_ATLAS).toContain('PAL_STEPPE');
        expect(GLSL_ATLAS).not.toMatch(/PAL_DRY,stp/);
        expect(GLSL_ATLAS).toContain('PAL_NECRO');
        expect(GLSL_ATLAS).toContain('PAL_CAVE');
        expect(GLSL_ATLAS).toContain('nec*.88');
        expect(GLSL_ATLAS).toContain('cav*.9');
        expect(WORLD_FS).toContain('uniform sampler2D uBiomeD');
    });

    it('keeps volcanic ground at least 0.55 of the grass luminance', () => {
        expect(WORLD_FS).toContain('vc*=clamp(lum(g)*.55/max(lum(vc),.01),1.,4.)');
    });

    it('new grounds have ink patterns and emissive effects only in the anim pass', () => {
        for (const v of ['bad*.6', 'ash*.55', 'stp*.6', 'gmo*.55', 'crs*.6']) expect(WORLD_FS).toContain(v);

        expect(WORLD_FS).toMatch(/gmo\*uAnim/);
        expect(WORLD_FS).toMatch(/crs\*uAnim/);
    });

    it('WORLD_FS shades the water channels', () => {
        for (const name of ['uWater', 'shF', 'dpF', 'icF', 'cuF', 'lgF', 'vor(']) {
            expect(WORLD_FS).toContain(name);
        }
    });

    it('WORLD_FX_FS carries the vignette and animation gate', () => {
        expect(WORLD_FX_FS).toContain('1.41421');
        expect(WORLD_FX_FS).toContain('uAnim');
    });

    it('BLUR_FS is parametrised by sigma and direction', () => {
        expect(BLUR_FS).toContain('uSigma');
        expect(BLUR_FS).toContain('uDir');
    });
});

describe('world shaders atlas look', () => {
    const body = (): string => {
        const a = WORLD_FS.indexOf('if(uLook>.5){');

        const start = WORLD_FS.indexOf('}else{', a) + '}else{\n'.length;

        return WORLD_FS.slice(start, WORLD_FS.indexOf('\n  }\n }else{\n  vec3 paper'));
    };

    it('WORLD_FS branches on uLook into atlasColor', () => {
        expect(WORLD_FS).toContain('uniform float uLook');
        expect(WORLD_FS).toContain('atlasColor(');
        expect(WORLD_FS).toContain('uniform float uRelief');
        expect(WORLD_FS).toContain('#define PAL_SEA_DEEP');
    });

    it('keeps the schematic colour branch byte-identical to the pre-atlas shader', () => {
        const fixture = readFileSync(join(__dirname, '../../__tests__/fixtures/schematic-colour-branch.glsl'), 'utf8');

        expect(body()).toBe(fixture.replace(/\n$/, ''));
    });

    it('darkens painted deep water in both colour looks: the open sea has no depth of its own to add to', () => {
        const [, after] = WORLD_FS.split(body());

        expect(after).toContain('if(uStyle<.5)col*=mix(vec3(1.),DEEP_WATER,smoothstep(.2,.8,wt.g+(fbm(px/46.+13.)-.5)*.35)*(1.-land));');
    });

    it('keeps the atlas samplers outside the legacy sampler count', () => {
        expect(WORLD_FS).toContain('uniform mediump sampler2D uHeight');
        expect(WORLD_FS).toContain('uniform mediump sampler2D uShade');
    });

    it('GLSL_ATLAS defines the three entry points', () => {
        for (const fn of ['vec3 atlasLand(', 'vec3 atlasWater(', 'vec3 atlasGrade(']) expect(GLSL_ATLAS).toContain(fn);
    });

    it('GLSL_ATLAS carries no palette literals', () => {
        const nums = (v: readonly number[]): string[] => [v.map((n) => n.toString()).join(','), v.map((n) => n.toString().replace(/^0\./, '.')).join(',')];

        for (const v of Object.values(ATLAS_PALETTE)) for (const lit of nums(v)) expect(GLSL_ATLAS).not.toContain(lit);

        expect(GLSL_ATLAS).toMatch(/PAL_SEA_DEEP/);
        expect(GLSL_ATLAS).toMatch(/GRADE_HAZE/);
    });

    it('grades water with the sea grade and land with the land grade', () => {
        expect(GLSL_ATLAS).toContain('mix(atlasGradeSea(col),atlasGrade(col),land)');
    });

    it('reads the relief only when it has been computed', () => {
        expect(GLSL_ATLAS).toContain('uRelief>.5');
    });

    it('grades painted stamps with the atlas stamp constants', () => {
        expect(STAMP_FS).toContain('#define STAMP_DESAT 0.2');
        expect(STAMP_FS).toContain('#define STAMP_MUL 1.06');
        expect(STAMP_FS).toContain('#define STAMP_TINT_MIX 0.3');
        expect(STAMP_FS).toContain('rgb*=mix(1.,STAMP_MUL,vTint.w)');
    });

    it('has no massif region and no dead atlas parameters', () => {
        expect(WORLD_FS).not.toContain('MASSIF_');
        expect(WORLD_FS).toContain('crs,nec,cav,fo,icF');
        expect(WORLD_FS).not.toContain('fo,mo,inner');
    });

    it('fx boosts storm and sandstorm over land only in the atlas look', () => {
        expect(WORLD_FX_FS).toContain('#define FX_LAND_BOOST 0.2');
        expect(WORLD_FX_FS).toContain('uLook*smoothstep');
        expect(GLSL_FX2).toContain('lb=1.+FX_LAND_BOOST*fx2Land(vUv)');
    });

    it('has no canopy region and grades the ground from the biome mix defines', () => {
        expect(WORLD_FS).not.toContain('canopy(');
        expect(WORLD_FS).not.toContain('CANOPY_');
        expect(WORLD_FS).toContain('PAL_FOREST_FLOOR');
        expect(WORLD_FS).toContain('#define BIOME_MIX_SNOW 0.95');
        expect(WORLD_FS).toContain('#define SNOW_LINE_HEIGHT');
    });

    it('uses the light Inkarnate sea palette and the approved sea grade', () => {
        expect(ATLAS_PALETTE.seaDeep).toEqual([0.24, 0.32, 0.34]);
        expect(ATLAS_PALETTE.seaShallow).toEqual([0.36, 0.45, 0.45]);
        expect(ATLAS_SEA_GRADE).toEqual({ desat: 0.12, warm: 0.04, lift: 0.09 });
    });
});

describe('world shaders coast', () => {
    it('draws a thin beach by distance to the coast, not by height', () => {
        expect(WORLD_FS).toContain('COAST_BEACH_PX');
        expect(WORLD_FS).not.toContain('smoothstep(.03,.06,ht)');
        expect(WORLD_FS).not.toContain('inner*.15');
    });

    it('adds a foam rim and blurred-field ripples to the water', () => {
        expect(WORLD_FS).toContain('#define COAST_RIPPLE_LEVELS float[3](0.42,0.34,0.27)');
        expect(WORLD_FS).toContain('COAST_RIPPLE_LEVELS[i]');
        expect(WORLD_FS).toContain('COAST_FOAM_PX');
        expect(WORLD_FS).toContain('PAL_COAST_INK');
    });
});

describe('oblique relief lift', () => {
    it('WORLD_FS searches the ground point only when uLift is set', () => {
        expect(WORLD_FS).toContain('uniform float uLift');
        expect(WORLD_FS).toContain('if(uLift>0.&&uRelief>.5)sp=liftGround(sp)');
        expect(WORLD_FS).toContain('#define RELIEF_LIFT_STEPS 48.0');
    });

    it('stamp and road vertex shaders lift by the height texture', () => {
        expect(STAMP_VS).toContain('uHeight');
        expect(STAMP_VS).toContain('liftBase(iA.xy)');
        expect(ROAD_VS).toContain('uHeight');
    });

    it('parchment gets slope hatching and cloud dashes only in the atlas look', () => {
        const at = WORLD_FS.indexOf('float hp=(px.x-px.y)/4.5,hw=fwidth(hp)');

        expect(at).toBeGreaterThan(WORLD_FS.indexOf('vec3 paper='));
        expect(WORLD_FS.slice(at - 120, at)).toContain('if(uLook>.5)');
        expect(WORLD_FS).toContain('texture(uShade,vUv).a');
        expect(WORLD_FS).toContain('float dash=step(.5,fract((px.x+px.y)/7.))*smoothstep(.1,.35,cd)');
        expect(samplers(WORLD_FS)).toBe(10);
    });
});

describe('coast glow per tone', () => {
    it.each(['inkarnate', 'bright'] as const)('%s world shader carries the glow branch behind an integer switch', (tone) => {
        const fs = toneShader(WORLD_FS, tone);

        expect(fs).toContain('#if GLOW_ON');
        expect(fs).toContain(atlasDefines(tone));
        expect(fs).toContain(`#define GLOW_ON ${tone === 'bright' ? 1 : 0}`);
        expect(fs).not.toMatch(/#if GLOW_K/);
    });
});
