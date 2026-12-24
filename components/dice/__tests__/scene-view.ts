type Three = typeof import('three');

type Object3D = InstanceType<Three['Object3D']>;

export type Geometry = InstanceType<Three['BufferGeometry']>;

export type Material = InstanceType<Three['Material']>;

export type Texture = InstanceType<Three['Texture']>;

export type Scene = InstanceType<Three['Scene']>;

export type Camera = InstanceType<Three['PerspectiveCamera']>;

/** A child of the scene; a light has neither geometry nor material */
export type SceneObject = Object3D & {
    geometry?: Geometry;
    material?: Material;
};

const isTexture = (value: unknown): value is Texture =>
    typeof value === 'object' && value !== null && 'isTexture' in value;

export const round = (n: number) => Number(n.toFixed(5)) + 0;

export const rounded = (value: unknown): unknown =>
    JSON.parse(
        JSON.stringify(value, (_, v) => (typeof v === 'number' ? round(v) : v))
    );

const MATERIAL_KEYS = [
    'color',
    'opacity',
    'transparent',
    'blending',
    'depthWrite',
    'roughness',
    'metalness',
    'bumpScale',
    'envMapIntensity',
    'size',
] as const;

const LIGHT_KEYS = ['intensity', 'distance', 'decay', 'castShadow'] as const;

const pickKeys = (from: object, keys: readonly string[]) =>
    Object.fromEntries(
        Object.entries(from).filter(([key]) => keys.includes(key))
    );

const mapNames = (material: Material) =>
    Object.fromEntries(
        Object.entries(material).flatMap(([key, value]) =>
            isTexture(value) ? [[key, value.name]] : []
        )
    );

/** What a scene object looks like, without ids and defaults */
export const describeObject = (object: SceneObject) => {
    const { geometry, material } = object;

    const light = 'isLight' in object;

    return rounded({
        type: object.type,
        position: object.position.toArray(),
        rotation: object.rotation.toArray().slice(0, 3),
        receiveShadow: object.receiveShadow,
        frustumCulled: object.frustumCulled,
        ...(light && {
            ...pickKeys(object, LIGHT_KEYS),
            ...pickKeys(object, ['color', 'groundColor']),
        }),
        ...(geometry && {
            geometry: geometry.type,
            parameters: 'parameters' in geometry ? geometry.parameters : null,
        }),
        ...(material && {
            material: material.type,
            ...pickKeys(material, MATERIAL_KEYS),
            maps: mapNames(material),
        }),
    });
};
