import {
    Color,
    type Material,
    MeshPhysicalMaterial,
    MeshStandardMaterial,
    type Texture,
} from 'three';

import { DIM_FACES, DIM_NUMBERS, MARK_LIFT } from '@/lib/utils/battle/fx/dice';
import {
    faceColor,
    glowIntensity,
    materialParams,
} from '@/lib/utils/dice-style';
import type { DieSides } from '@/types/battle/actions';
import type { DiceStyle } from '@/types/media/dice-style';

const GOLD = 'vec3( 1.0, 0.78, 0.3 )';

const DROPPED_DIM = 0.6;

export interface DieTextures {
    map: Texture;
    bump: Texture | null;
    rough: Texture | null;
    emissive: Texture | null;
}

export function createDieMaterial(
    style: DiceStyle,
    sides: DieSides,
    textures: DieTextures,
    dropped: boolean,
    envMap: Texture | null
): { material: Material; settle: { value: number } } {
    const settle = { value: 0 };

    const drop = { value: dropped ? 1 : 0 };

    const base = { value: new Color(faceColor(style, sides)) };

    const params = materialParams(style.material);

    const glow = glowIntensity(style);

    const common = {
        map: textures.map,
        roughness: params.roughness,
        metalness: params.metalness,
        envMap,
        envMapIntensity: params.envMapIntensity,
        ...(textures.bump && {
            bumpMap: textures.bump,
            bumpScale: params.bumpScale,
        }),
        ...(textures.rough && { roughnessMap: textures.rough }),
        ...(textures.emissive && {
            emissiveMap: textures.emissive,
            emissive: new Color(0xffffff),
            emissiveIntensity: glow,
        }),
        ...(params.transparent !== undefined && {
            transparent: params.transparent,
        }),
        opacity: params.opacity ?? 1,
    };

    const material =
        params.kind === 'physical'
            ? new MeshPhysicalMaterial({
                  ...common,
                  clearcoat: params.clearcoat ?? 0,
                  ...(params.transmission && {
                      transmission: params.transmission,
                      thickness: params.thickness ?? 0.5,
                      ior: params.ior ?? 1.5,
                      attenuationColor: new Color(faceColor(style, sides)),
                      attenuationDistance: 1.1,
                  }),
              })
            : new MeshStandardMaterial(common);

    material.onBeforeCompile = (shader) => {
        shader.uniforms.uSettle = settle;
        shader.uniforms.uBase = base;
        shader.uniforms.uDropped = drop;
        shader.vertexShader = shader.vertexShader
            .replace(
                '#include <common>',
                '#include <common>\nattribute float faceMark;\nvarying float vMark;'
            )
            .replace(
                '#include <begin_vertex>',
                '#include <begin_vertex>\nvMark = faceMark;'
            );
        shader.fragmentShader = shader.fragmentShader
            .replace(
                '#include <common>',
                '#include <common>\nuniform float uSettle;\nuniform vec3 uBase;\nuniform float uDropped;\nvarying float vMark;'
            )
            .replace(
                '#include <map_fragment>',
                `vec4 texel = texture2D( map, vMapUv );\ntexel.rgb = mix( texel.rgb, uBase, uSettle * ${DIM_NUMBERS.toFixed(2)} * ( 1.0 - vMark ) );\ndiffuseColor *= texel;\ndiffuseColor.rgb *= 1.0 - uSettle * uDropped * ${DROPPED_DIM.toFixed(2)};`
            )
            .replace(
                '#include <emissivemap_fragment>',
                `#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 - uSettle * ${DIM_NUMBERS.toFixed(2)} * ( 1.0 - vMark );\ntotalEmissiveRadiance += mix( uBase, ${GOLD}, 0.35 ) * uSettle * vMark * ${MARK_LIFT.toFixed(2)} * ( 1.0 - uDropped );`
            )
            .replace(
                '#include <dithering_fragment>',
                `#include <dithering_fragment>\ngl_FragColor.rgb *= 1.0 - uSettle * ${DIM_FACES.toFixed(2)} * ( 1.0 - vMark );`
            );
    };

    return { material, settle };
}
