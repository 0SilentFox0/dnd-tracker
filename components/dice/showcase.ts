import {
    ACESFilmicToneMapping,
    AdditiveBlending,
    BufferAttribute,
    BufferGeometry,
    CanvasTexture,
    CircleGeometry,
    CylinderGeometry,
    DirectionalLight,
    HemisphereLight,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    PCFShadowMap,
    PerspectiveCamera,
    PlaneGeometry,
    PMREMGenerator,
    PointLight,
    Points,
    PointsMaterial,
    Quaternion,
    RepeatWrapping,
    RingGeometry,
    Scene,
    SRGBColorSpace,
    Vector3,
    WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import { createDieFactory } from './die-factory';
import type { DieHandle } from './engine';
import { faceBase } from './face-pose';

import { CLASSIC_DICE_STYLE } from '@/lib/constants/dice-style';
import { clamp } from '@/lib/utils/common/clamp';
import { cryptoRandom, rollDie } from '@/lib/utils/common/dice';
import { mulberry32 } from '@/lib/utils/common/rng';
import { fbm } from '@/lib/utils/dice-style/surface';
import type { DieSides } from '@/types/battle-actions';
import type { DiceStyle } from '@/types/dice-style';

export interface Showcase {
    setStyle(style: DiceStyle): void;
    roll(): void;
    setActive(active: boolean): void;
    preload(urls: string[]): void;
    dispose(): void;
}

interface Slot {
    sides: DieSides;
    tens?: boolean;
    x: number;
    y: number;
    z: number;
    scale: number;
    outer?: boolean;
    value: number;
    phase: number;
}

const ROLL_MS = 1100;

const FOV = 30;

const SLOTS: Slot[] = [
    { sides: 4, x: -7.05, y: 3.45, z: -0.8, scale: 1.2, outer: true, value: 4, phase: 0.4 },
    { sides: 6, x: -5.3, y: 3.0, z: -0.3, scale: 0.95, value: 6, phase: 2.1 },
    { sides: 8, x: -3.55, y: 2.3, z: 0.3, scale: 1.05, value: 8, phase: 4.0 },
    { sides: 20, x: 0, y: 2.74, z: 0, scale: 2.3, value: 20, phase: 1.3 },
    { sides: 10, x: 3.55, y: 2.3, z: 0.3, scale: 1.05, value: 10, phase: 5.2 },
    { sides: 10, tens: true, x: 5.3, y: 3.0, z: -0.3, scale: 1.0, value: 7, phase: 3.3 },
    { sides: 12, x: 7.05, y: 3.45, z: -0.8, scale: 1.05, outer: true, value: 12, phase: 0.9 },
];

const cellFor = (sides: DieSides) => (sides === 20 ? 192 : 128);

const smooth = (t: number) => t * t * (3 - 2 * t);

function stoneTextures() {
    const size = 256;

    const albedo = document.createElement('canvas');

    const height = document.createElement('canvas');

    albedo.width = albedo.height = height.width = height.height = size;

    const a = albedo.getContext('2d');

    const h = height.getContext('2d');

    if (!a || !h) throw new Error('2d context unavailable');

    const img = a.createImageData(size, size);

    const bump = h.createImageData(size, size);

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const n = fbm((x / size) * 9, (y / size) * 9, 7, 5);

            const fine = fbm((x / size) * 40, (y / size) * 40, 19, 3);

            const v = 0.55 * n + 0.45 * fine;

            const i = (y * size + x) * 4;

            img.data[i] = 30 + v * 42;
            img.data[i + 1] = 28 + v * 37;
            img.data[i + 2] = 25 + v * 31;
            img.data[i + 3] = 255;
            bump.data[i] = bump.data[i + 1] = bump.data[i + 2] = v * 255;
            bump.data[i + 3] = 255;
        }
    }

    a.putImageData(img, 0, 0);
    h.putImageData(bump, 0, 0);

    const c = size / 2;

    for (const [ctx, groove, glint] of [
        [a, 'rgba(8,5,3,0.75)', 'rgba(232,186,92,0.45)'],
        [h, '#000000', '#c0c0c0'],
    ] as const) {
        const ring = (r: number, w: number, color: string) => {
            ctx.strokeStyle = color;
            ctx.lineWidth = w;
            ctx.beginPath();
            ctx.arc(c, c, r, 0, Math.PI * 2);
            ctx.stroke();
        };

        ring(c * 0.93, 3, groove);
        ring(c * 0.62, 2.5, groove);
        ring(c * 0.6, 1, glint);
        ring(c * 0.34, 2.5, groove);
        ring(c * 0.32, 1, glint);

        ctx.strokeStyle = groove;
        ctx.lineWidth = 2;

        for (let i = 0; i < 24; i++) {
            const t = (i / 24) * Math.PI * 2;

            ctx.beginPath();
            ctx.moveTo(c + Math.cos(t) * c * 0.64, c + Math.sin(t) * c * 0.64);
            ctx.lineTo(c + Math.cos(t) * c * 0.78, c + Math.sin(t) * c * 0.78);
            ctx.stroke();
        }

        for (let i = 0; i < 6; i++) {
            const t = (i / 6) * Math.PI * 2;

            ctx.beginPath();
            ctx.moveTo(c + Math.cos(t) * c * 0.34, c + Math.sin(t) * c * 0.34);
            ctx.lineTo(
                c + Math.cos(t + Math.PI * 0.66) * c * 0.34,
                c + Math.sin(t + Math.PI * 0.66) * c * 0.34
            );
            ctx.stroke();
        }
    }

    const map = new CanvasTexture(albedo);

    map.colorSpace = SRGBColorSpace;
    map.wrapS = map.wrapT = RepeatWrapping;

    const bumpMap = new CanvasTexture(height);

    bumpMap.wrapS = bumpMap.wrapT = RepeatWrapping;

    return { map, bumpMap };
}

function flagstoneTexture() {
    const size = 512;

    const canvas = document.createElement('canvas');

    canvas.width = canvas.height = size;

    const g = canvas.getContext('2d');

    if (!g) throw new Error('2d context unavailable');

    const rand = mulberry32(23);

    g.fillStyle = '#0c0a08';
    g.fillRect(0, 0, size, size);

    let y = 0;

    while (y < size) {
        const rowH = 30 + rand() * 20;

        let x = -rand() * 60;

        while (x < size) {
            const w = 50 + rand() * 50;

            const l = 24 + rand() * 20;

            g.fillStyle = `rgb(${l + 6},${l + 2},${l - 3})`;
            g.fillRect(x + 2, y + 2, w - 4, rowH - 4);
            g.fillStyle = `rgba(255,220,160,${0.03 + rand() * 0.05})`;
            g.fillRect(x + 2, y + 2, w - 4, 2);
            x += w;
        }

        y += rowH;
    }

    g.globalCompositeOperation = 'destination-in';

    const mask = g.createRadialGradient(
        size / 2,
        size / 2,
        size * 0.12,
        size / 2,
        size / 2,
        size / 2
    );

    mask.addColorStop(0, 'rgba(0,0,0,1)');
    mask.addColorStop(0.55, 'rgba(0,0,0,0.55)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = mask;
    g.fillRect(0, 0, size, size);

    const texture = new CanvasTexture(canvas);

    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;

    return texture;
}

function radialTexture(stops: [number, string][], size = 64) {
    const canvas = document.createElement('canvas');

    canvas.width = canvas.height = size;

    const g = canvas.getContext('2d');

    if (g) {
        const grad = g.createRadialGradient(
            size / 2,
            size / 2,
            0,
            size / 2,
            size / 2,
            size / 2
        );

        stops.forEach(([o, c]) => grad.addColorStop(o, c));
        g.fillStyle = grad;
        g.fillRect(0, 0, size, size);
    }

    const t = new CanvasTexture(canvas);

    t.colorSpace = SRGBColorSpace;

    return t;
}

export function createShowcase(
    host: HTMLElement,
    opts: { style?: DiceStyle; reducedMotion?: boolean } = {}
): Showcase {
    const reduced = !!opts.reducedMotion;

    const slots = SLOTS.map((s) => ({ ...s }));

    let style = opts.style ?? CLASSIC_DICE_STYLE;

    const renderer = new WebGLRenderer({ alpha: true, antialias: true });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
    host.appendChild(renderer.domElement);

    const scene = new Scene();

    const camera = new PerspectiveCamera(FOV, 2.9, 0.1, 100);

    const pmrem = new PMREMGenerator(renderer);

    const room = new RoomEnvironment();

    const envMap = pmrem.fromScene(room, 0.04).texture;

    room.dispose();
    pmrem.dispose();
    scene.environment = envMap;
    scene.environmentIntensity = 0.5;

    scene.add(new HemisphereLight(0xffd9a0, 0x1a120a, 0.35));

    const key = new DirectionalLight(0xffd9a0, 2.1);

    key.position.set(-3, 11, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 5;
    key.shadow.camera.left = -7;
    key.shadow.camera.right = 7;
    key.shadow.camera.top = 7;
    key.shadow.camera.bottom = -7;
    key.shadow.bias = -0.0004;
    scene.add(key);

    const back = new PointLight(0xffa83c, 90, 22, 2);

    back.position.set(0, 4.2, -3.2);
    scene.add(back);

    const kick = new PointLight(0xffc77a, 28, 16, 2);

    kick.position.set(0, 1.2, 4.5);
    scene.add(kick);

    const stone = stoneTextures();

    const stoneMaterial = new MeshStandardMaterial({
        map: stone.map,
        bumpMap: stone.bumpMap,
        bumpScale: 3,
        color: 0x9a948c,
        roughness: 0.92,
        metalness: 0.04,
        envMapIntensity: 0.12,
    });

    const platform: Mesh[] = [];

    const steps: [number, number, number][] = [
        [5.0, 0.22, -0.1],
        [4.4, 0.3, 0.15],
    ];

    for (const [radius, height, top] of steps) {
        const mesh = new Mesh(
            new CylinderGeometry(radius * 0.98, radius, height, 72),
            stoneMaterial
        );

        mesh.position.y = top - height / 2;
        mesh.receiveShadow = true;
        scene.add(mesh);
        platform.push(mesh);
    }

    const floor = flagstoneTexture();

    const floorMaterial = new MeshStandardMaterial({
        map: floor,
        transparent: true,
        roughness: 1,
        metalness: 0,
        envMapIntensity: 0.05,
        depthWrite: false,
    });

    const floorGeometry = new PlaneGeometry(26, 26);

    const floorMesh = new Mesh(floorGeometry, floorMaterial);

    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.3;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const runeMaterial = new MeshBasicMaterial({
        color: 0xe0b659,
        transparent: true,
        opacity: 0.7,
        blending: AdditiveBlending,
        depthWrite: false,
    });

    const rings = [new RingGeometry(4.28, 4.34, 96)];

    const ringMeshes = rings.map((g) => {
        const m = new Mesh(g, runeMaterial);

        m.rotation.x = -Math.PI / 2;
        m.position.y = 0.157;
        scene.add(m);

        return m;
    });

    const glowTexture = radialTexture([
        [0, 'rgba(255,196,110,0.55)'],
        [0.45, 'rgba(255,160,60,0.2)'],
        [1, 'rgba(255,140,40,0)'],
    ]);

    const glowMaterial = new MeshBasicMaterial({
        map: glowTexture,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
    });

    const glowGeometry = new CircleGeometry(3.9, 48);

    const glow = new Mesh(glowGeometry, glowMaterial);

    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.17;
    scene.add(glow);

    const EMBERS = 80;

    const emberPos = new Float32Array(EMBERS * 3);

    const emberVel = new Float32Array(EMBERS * 2);

    const rand = mulberry32(5);

    for (let i = 0; i < EMBERS; i++) {
        emberPos[i * 3] = (rand() - 0.5) * 17;
        emberPos[i * 3 + 1] = rand() * 6.5;
        emberPos[i * 3 + 2] = -3 + rand() * 5;
        emberVel[i * 2] = 0.12 + rand() * 0.38;
        emberVel[i * 2 + 1] = rand() * Math.PI * 2;
    }

    const emberGeometry = new BufferGeometry();

    emberGeometry.setAttribute('position', new BufferAttribute(emberPos, 3));

    const emberTexture = radialTexture([
        [0, 'rgba(255,225,150,1)'],
        [0.35, 'rgba(255,180,70,0.6)'],
        [1, 'rgba(255,140,30,0)'],
    ]);

    const emberMaterial = new PointsMaterial({
        map: emberTexture,
        color: 0xffc65a,
        size: 0.22,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        opacity: 0.85,
    });

    const embers = new Points(emberGeometry, emberMaterial);

    embers.frustumCulled = false;
    scene.add(embers);

    const factory = createDieFactory(scene, envMap, 8, cellFor, 0, () => {
        if (!disposed) frame(performance.now());
    });

    interface Live {
        slot: Slot;
        handle: DieHandle;
        base: Quaternion;
        from: Quaternion;
        axis: Vector3;
        turns: number;
        rollAt: number;
        rolling: boolean;
        hop: number;
    }

    let dice: Live[] = [];

    const toCam = new Vector3(0, 0.3, 1).normalize();

    function build() {
        dice.forEach((d) => d.handle.dispose());
        dice = slots.map((slot) => {
            const base = faceBase(slot.sides, slot.value, toCam);

            return {
                slot,
                handle: factory.createDie({
                    sides: slot.sides,
                    value: slot.value,
                    tens: slot.tens,
                    style,
                    scale: slot.scale,
                }),
                base,
                from: base.clone(),
                axis: new Vector3(1, 0, 0),
                turns: 0,
                rollAt: 0,
                rolling: false,
                hop: 0,
            };
        });
    }

    let aspect = 2.9;

    let spreadFactor = 1;

    let outerVisible = true;

    let last = 0;

    function layout(width: number, height: number) {
        aspect = width / Math.max(1, height);
        renderer.setPixelRatio(
            Math.min(window.devicePixelRatio || 1, 2, 2048 / Math.max(1, width))
        );
        renderer.setSize(width, height, false);
        camera.aspect = aspect;

        const wide = aspect >= 1.9;

        const halfW = wide ? 8.6 : 6.6;

        const dist = Math.max(
            halfW / (Math.tan((FOV * Math.PI) / 360) * aspect),
            3.5 / Math.tan((FOV * Math.PI) / 360)
        );

        camera.position.set(0, 2.6 + dist * 0.09, dist);
        camera.lookAt(0, 2.6, 0);
        camera.updateProjectionMatrix();
        spreadFactor = 1;
        outerVisible = wide;
        dice.forEach((d) => d.handle.setPose(pose(d, last)));
    }

    const tmp = new Quaternion();

    const wobble = new Quaternion();

    const euler = new Vector3();

    const spin = new Quaternion();

    const axisQ = new Quaternion();

    const out = new Quaternion();

    const AX = new Vector3(1, 0, 0);

    const AY = new Vector3(0, 1, 0);

    const AZ = new Vector3(0, 0, 1);

    function pose(d: Live, t: number) {
        const { slot } = d;

        const time = reduced ? 0 : t / 1000;

        let core = d.base;

        let hop = 0;

        if (d.rolling) {
            const k = clamp((t - d.rollAt) / ROLL_MS, 0, 1);

            const e = smooth(k);

            core = tmp.copy(d.from).slerp(d.base, e);
            core = spin
                .setFromAxisAngle(d.axis, Math.PI * 2 * d.turns * e)
                .multiply(core);
            hop = Math.sin(Math.PI * k) * 0.9;

            if (k >= 1) d.rolling = false;
        }

        euler.set(
            Math.sin(time * 0.55 + slot.phase) * 0.2,
            Math.sin(time * 0.4 + slot.phase * 1.7) * 0.32,
            Math.sin(time * 0.33 + slot.phase * 0.6) * 0.18
        );
        wobble.setFromAxisAngle(AX, euler.x);
        wobble.premultiply(axisQ.setFromAxisAngle(AY, euler.y));
        wobble.premultiply(axisQ.setFromAxisAngle(AZ, euler.z));

        const q = out.copy(wobble).multiply(core);

        const hidden = slot.outer && !outerVisible;

        return {
            x: slot.x * spreadFactor,
            y: slot.y + Math.sin(time * 0.9 + slot.phase) * 0.14 + hop,
            z: slot.z,
            q: [q.x, q.y, q.z, q.w] as [number, number, number, number],
            settle: 0,
            visible: !hidden,
        };
    }

    function frame(now: number) {
        last = now;

        const time = reduced ? 0 : now / 1000;

        dice.forEach((d) => d.handle.setPose(pose(d, now)));

        glowMaterial.opacity = 0.8 + Math.sin(time * 1.4) * 0.12;
        back.intensity = 90 + Math.sin(time * 1.1) * 8;

        ringMeshes.forEach((m, i) => {
            m.rotation.z = reduced ? 0 : time * 0.05 * (i % 2 ? -1 : 1);
        });

        if (!reduced) {
            for (let i = 0; i < EMBERS; i++) {
                emberPos[i * 3 + 1] += 0.004 * emberVel[i * 2] * 6;
                emberPos[i * 3] +=
                    Math.sin(time * 0.7 + emberVel[i * 2 + 1]) * 0.003;

                if (emberPos[i * 3 + 1] > 6.8) emberPos[i * 3 + 1] = -0.2;
            }

            emberGeometry.getAttribute('position').needsUpdate = true;
        }

        renderer.render(scene, camera);
    }

    let raf = 0;

    let active = true;

    let disposed = false;

    const busy = () => dice.some((d) => d.rolling);

    function loop(now: number) {
        raf = 0;

        if (disposed || !active) return;

        frame(now);

        if (!reduced || busy()) raf = requestAnimationFrame(loop);
    }

    function wake() {
        if (!raf && active && !disposed) raf = requestAnimationFrame(loop);
    }

    const observer = new ResizeObserver(() => {
        layout(host.clientWidth || 1, host.clientHeight || 1);
        wake();
        frame(performance.now());
    });

    build();
    layout(host.clientWidth || 1, host.clientHeight || 1);
    observer.observe(host);
    wake();

    return {
        setStyle(next) {
            style = next;
            build();
            layout(host.clientWidth || 1, host.clientHeight || 1);
            frame(performance.now());
        },
        roll() {
            const now = performance.now();

            dice.forEach((d, i) => {
                const { slot } = d;

                const value = rollDie(
                    slot.sides,
                    cryptoRandom
                ) as number;

                slot.value = value;
                d.from = d.base.clone();
                d.base = faceBase(slot.sides, value, toCam);
                d.axis = new Vector3(
                    cryptoRandom() - 0.5,
                    cryptoRandom() - 0.5,
                    cryptoRandom() - 0.5
                ).normalize();
                d.turns = (i % 2 ? 1 : -1) * (1 + Math.floor(cryptoRandom() * 2));
                d.rollAt = now + i * 45;
                d.rolling = !reduced;

                if (reduced) d.from.copy(d.base);
            });

            if (reduced) frame(now);
            else wake();
        },
        setActive(on) {
            active = on;

            if (on) wake();
            else {
                cancelAnimationFrame(raf);
                raf = 0;
            }
        },
        preload: (urls) => factory.preload(urls),
        dispose() {
            disposed = true;
            cancelAnimationFrame(raf);
            observer.disconnect();
            dice.forEach((d) => d.handle.dispose());
            dice = [];
            factory.dispose();
            [stone.map, stone.bumpMap, floor, glowTexture, emberTexture, envMap].forEach(
                (t) => t.dispose()
            );
            [stoneMaterial, floorMaterial, runeMaterial, glowMaterial, emberMaterial].forEach(
                (m) => m.dispose()
            );
            [...rings, glowGeometry, emberGeometry, floorGeometry].forEach((g) => g.dispose());
            platform.forEach((m) => m.geometry.dispose());
            renderer.forceContextLoss();
            renderer.dispose();
            renderer.domElement.remove();
        },
    };
}
