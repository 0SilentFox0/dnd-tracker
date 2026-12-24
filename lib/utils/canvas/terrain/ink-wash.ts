/**
 * A photo texture as an ink wash: what is darker than its own average (`mean`, the smallest mip) is drawn with ink over
 * tinted paper, so it reads on parchment whatever its brightness is. `k` is the strength, `tint` how much hue it keeps.
 */
export const GLSL_INK_WASH = `
vec3 inkWash(vec3 paper,vec3 ink,vec3 mean,vec3 c,float k,float tint){
  const vec3 lw=vec3(.3,.59,.11);
  float lm=max(dot(mean,lw),.04),d=(dot(c,lw)-lm)/lm;
  vec3 base=paper*mix(vec3(1.),clamp(mean/lm,.6,1.5),tint*k)*mix(1.,mix(.66,1.05,smoothstep(.04,.6,lm)),k);
  base=mix(base,ink,clamp(-d*1.2*k,0.,.7));
  return mix(base,min(base*1.18,vec3(1.)),clamp(d*.35*k,0.,.35));
}`;

/** The same on a 2D canvas: `texture` paints the whole area, the paper shows through it; `k` is the strength. */
export function drawInkWash(ctx: CanvasRenderingContext2D, paper: string, area: { w: number; h: number }, texture: () => void, k = 1): void {
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, area.w, area.h);
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.55 * k;
    texture();
    ctx.restore();
}
