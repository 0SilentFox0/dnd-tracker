import { ACESFilmicToneMapping, PCFShadowMap, PMREMGenerator, SRGBColorSpace, type Texture, WebGLRenderer } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const MAX_RATIO = 2;

const MAX_BACKING_WIDTH = 2048;

/** Backing pixels per CSS pixel; a wide canvas stays within the backing limit. */
export const dicePixelRatio = (width = 0) =>
    Math.min(window.devicePixelRatio || 1, MAX_RATIO, MAX_BACKING_WIDTH / Math.max(1, width));

interface DiceRendererOptions {
    exposure: number;
    shadows?: boolean;
    pixelRatio?: number;
    /** A fixed square canvas in px; without it the caller sizes the renderer to its host. */
    size?: number;
}

/** The one way to open a THREE renderer: transparent, filmic, sRGB. */
export function openDiceRenderer({ exposure, shadows = false, pixelRatio = dicePixelRatio(), size }: DiceRendererOptions) {
    const renderer = new WebGLRenderer({ alpha: true, antialias: true });

    renderer.setPixelRatio(pixelRatio);

    if (size) renderer.setSize(size, size, false);

    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = exposure;
    renderer.outputColorSpace = SRGBColorSpace;

    if (shadows) {
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = PCFShadowMap;
    }

    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';

    return {
        renderer,
        /** Gives the context back at once: browsers allow only a few. */
        dispose() {
            renderer.forceContextLoss();
            renderer.dispose();
            renderer.domElement.remove();
        },
    };
}

/** The soft room every die reflects; the caller disposes the texture. */
export function roomEnvMap(renderer: WebGLRenderer): Texture {
    const pmrem = new PMREMGenerator(renderer);

    const room = new RoomEnvironment();

    const envMap = pmrem.fromScene(room, 0.04).texture;

    room.dispose();
    pmrem.dispose();

    return envMap;
}
