import { type AtlasTone } from '@/lib/constants/terrain/atlas';
import { atlasDefines, toneShader } from '@/lib/constants/terrain/atlas-glsl';
import { refScale } from '@/lib/constants/terrain/world-channels';
import { bindUnit, createTexture } from '@/lib/utils/canvas/gl';
import { openGlScreen } from '@/lib/utils/canvas/gl-screen';
import { GLSL_FX2 } from '@/lib/utils/canvas/terrain/world/glsl/fx2-glsl';
import { GLSL_MOTES } from '@/lib/utils/canvas/terrain/world/glsl/motes-glsl';
import { GLSL_FLAKES, GLSL_FX, GLSL_NOISE, GLSL_RING, GLSL_WAVES, WORLD_VS } from '@/lib/utils/canvas/terrain/world/glsl/shaders';
import { GLSL_WEATHER } from '@/lib/utils/canvas/terrain/world/glsl/weather-glsl';
import type { TerrainStyle } from '@/types/maps/terrain';

// Mask: R = land blur, G = blizzard, B = hell. fxSample remaps it to the FX pass layout (r = blizzard, g = hell).
// uMask2 (R = fog, G = storm, B = sandstorm, A = arcane) and uMask3 (R = deep or ice water, B = necrotic, A = 255 - glowmoss) are further sections of a taller mask; black (A = 255 for uMask3) for older masks.
export const WORLD_ANIM_FS = `#version 300 es
precision highp float;
${atlasDefines()}
out vec4 o;
uniform sampler2D uMask;
uniform sampler2D uMask2;
uniform sampler2D uMask3;
uniform vec2 uRes;
uniform vec2 uOut;
uniform float uStyle;
uniform float uTime;
uniform float uAnim;
uniform float uSeed;
uniform float uPxScale;
uniform float uFxPx;
uniform sampler2D uMask4;
uniform float uLook;${GLSL_NOISE}${GLSL_RING}${GLSL_WAVES}
${GLSL_FLAKES}${GLSL_MOTES}${GLSL_WEATHER}
vec4 fxSample(vec2 uv){return texture(uMask,uv).gbaa;}
vec4 fx2Sample(vec2 uv){return texture(uMask2,uv);}
float fx2Land(vec2 uv){return uLook*smoothstep(.45,.55,texture(uMask,uv).r);}
${GLSL_FX}${GLSL_FX2}
void main(){
 vec2 vUv=vec2(gl_FragCoord.x,uOut.y-gl_FragCoord.y)/uOut;
 vec2 px=vUv*uRes;float t=uTime;
 float R=texture(uMask,vUv).r;
 float wm=R+(fbm(px/140.+uSeed*.3)-.5)*.25;
 float land=smoothstep(.45,.55,R);
 vec4 acc;
 float calm=1.-smoothstep(.42,.58,texture(uMask3,vUv).r+(fbm(px/40.)-.5)*.35);
 if(uStyle<.5){
  float wa=waves4(wm)*.6*(1.-land)*calm;
  float gl=smoothstep(.84,.9,fbm(px/7.+vec2(t*.4,t*.25))*fbm(px/40.-t*.05)*1.9);
  float add=gl*.18*(1.-land)*smoothstep(0.,.25,R);
  acc=vec4(vec3(.8,.92,.92)*wa+vec3(add),wa);
#if GLOW_ON
  // the baked coast glow is as pale as the rings: a sea-coloured halo under each ring keeps it readable
  float ha=clamp(waves4h(wm)*.8,0.,.6)*(1.-land)*calm;
  acc=vec4(acc.rgb+PAL_SEA_SHALLOW*ha*(1.-wa),wa+ha*(1.-wa));
#endif
 }else{
  float ph=fract(t*.07),waves=0.;
  for(int i=0;i<6;i++){float k=float(i)+ph;float tt=.5-k*.058;waves+=ring(wm,tt,.9)*(1.-k/6.)*smoothstep(0.,.35,k);}
  float wa=waves*.55*(1.-land);
  acc=vec4(vec3(.27,.18,.1)*wa,wa);
 }
 vec4 fx=fxAll(px,vUv,t);
 o=fx+acc*(1.-fx.a);
#if MOTES_ON
 vec4 m3=texture(uMask3,vUv);
 o+=motes(px,t,smoothstep(.15,.65,m3.b),smoothstep(.15,.65,1.-m3.a))*fx2Land(vUv)*(1.-o.a);
#endif
#if WEATHER_ON
 vec4 m4=texture(uMask4,vUv);
 o+=weather(px,t,smoothstep(.3,.7,m4.r),smoothstep(.3,.7,m4.g))*fx2Land(vUv)*(1.-o.a);
#endif
}`;

export interface WorldAnimRenderer {
    resize(w: number, h: number): void;
    frame(time: number): void;
    dispose(): void;
}

export function createWorldAnimRenderer(
    canvas: HTMLCanvasElement,
    mask: { rgba: Uint8ClampedArray; w: number; h: number; style: TerrainStyle; worldScale?: number; fx2?: boolean; calm?: boolean; weather?: boolean; painted?: boolean; tone?: AtlasTone },
): WorldAnimRenderer | null {
    const screen = openGlScreen(canvas, {
        vertex: WORLD_VS,
        fs: toneShader(WORLD_ANIM_FS, mask.tone ?? 'inkarnate'),
        uniforms: ['uOut', 'uRes', 'uStyle', 'uTime', 'uAnim', 'uLook', 'uSeed', 'uPxScale', 'uFxPx'],
        samplers: ['uMask', 'uMask2', 'uMask3', 'uMask4'],
    });

    if (!screen) return null;

    const { gl, u } = screen;

    const upload = (t: WebGLTexture, w: number, h: number, data: Uint8Array) => {
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    };

    const bytes = new Uint8Array(mask.rgba.buffer, mask.rgba.byteOffset, mask.rgba.byteLength);

    const textures = [createTexture(gl), createTexture(gl), createTexture(gl), createTexture(gl)];

    const [tex, tex2, tex3, tex4] = textures;

    // sections stacked in one image: base, fx2 (if any), calm (if any); `mask.h` is one section's height
    const section = mask.w * mask.h * 4;

    const part = (i: number) => bytes.subarray(section * i, section * (i + 1));

    upload(tex, mask.w, mask.h, part(0));

    if (mask.fx2) upload(tex2, mask.w, mask.h, part(1));
    else upload(tex2, 1, 1, new Uint8Array(4));

    if (mask.calm) upload(tex3, mask.w, mask.h, part(2));
    else upload(tex3, 1, 1, new Uint8Array([0, 0, 0, 255]));

    if (mask.weather) upload(tex4, mask.w, mask.h, part(3));
    else upload(tex4, 1, 1, new Uint8Array(4));

    let size = { w: Math.max(1, canvas.width), h: Math.max(1, canvas.height) };

    return {
        resize(w, h) {
            size = { w: Math.max(1, w), h: Math.max(1, h) };
            screen.resize(size.w, size.h);
        },
        frame(time) {
            const rs = refScale(size, mask.worldScale ?? 1);

            screen.clear();
            textures.forEach((t, unit) => bindUnit(gl, unit, t));
            gl.uniform2f(u.uOut, size.w, size.h);
            gl.uniform2f(u.uRes, size.w * rs, size.h * rs);
            gl.uniform1f(u.uStyle, mask.style === 'ink' ? 1 : 0);
            gl.uniform1f(u.uTime, time);
            gl.uniform1f(u.uAnim, 1);
            gl.uniform1f(u.uLook, mask.painted ? 1 : 0);
            gl.uniform1f(u.uSeed, 0);
            gl.uniform1f(u.uPxScale, 1);
            gl.uniform1f(u.uFxPx, 1);
            screen.draw();
        },
        dispose() {
            for (const t of textures) gl.deleteTexture(t);

            screen.dispose();
        },
    };
}
