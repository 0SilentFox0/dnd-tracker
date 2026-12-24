import type { AtlasLayers } from './atlas-layers';
import type { Profile } from './atlas-profiles';

import { heightFieldCached, paintSurface } from '@/lib/utils/dice-style';

interface Size {
    width: number;
    height: number;
}

/** Relief of the material over the whole atlas: into the bump map, then tinted onto the face and the roughness. */
export function paintAtlasSurface(
    {
        face,
        bump,
        rough,
    }: Pick<AtlasLayers, 'face' | 'rough'> & { bump: CanvasRenderingContext2D },
    relief: HTMLCanvasElement,
    {
        profile,
        seed,
        color,
        size,
    }: {
        profile: Profile;
        seed: number;
        color: string;
        size: { face: Size; aux: Size; pixels: Size };
    }
) {
    const { pixels } = size;

    const surface = profile.surface
        ? paintSurface(
              profile.surface,
              pixels.width,
              pixels.height,
              seed,
              color
          )
        : null;

    const heights =
        surface?.height ??
        heightFieldCached(pixels.width, pixels.height, {
            seed,
            frequency: profile.frequency,
            octaves: profile.octaves,
            contrast: profile.contrast,
        });

    if (surface) {
        const tint = bump.createImageData(pixels.width, pixels.height);

        tint.data.set(surface.rgba);
        bump.putImageData(tint, 0, 0);
        face.imageSmoothingEnabled = true;
        face.drawImage(relief, 0, 0, size.face.width, size.face.height);
    }

    const data = bump.createImageData(pixels.width, pixels.height);

    for (let i = 0; i < heights.length; i++) {
        data.data[i * 4] = heights[i];
        data.data[i * 4 + 1] = heights[i];
        data.data[i * 4 + 2] = heights[i];
        data.data[i * 4 + 3] = 255;
    }

    bump.putImageData(data, 0, 0);

    if (profile.albedoAlpha) {
        face.save();
        face.globalCompositeOperation = 'overlay';
        face.globalAlpha = profile.albedoAlpha;
        face.imageSmoothingEnabled = true;
        face.drawImage(relief, 0, 0, size.face.width, size.face.height);
        face.restore();
    }

    if (rough) {
        rough.fillStyle = '#a0a0a0';
        rough.fillRect(0, 0, size.aux.width, size.aux.height);
        rough.save();
        rough.globalCompositeOperation = 'overlay';
        rough.globalAlpha = 0.9;
        rough.drawImage(relief, 0, 0, size.aux.width, size.aux.height);
        rough.restore();
    }
}
