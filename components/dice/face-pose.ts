import { Matrix4, Quaternion, Vector3 } from 'three';

import { getPolyhedron, type Vec3 } from '@/lib/utils/battle/fx/dice';
import type { DieSides } from '@/types/battle-actions';

const Y = new Vector3(0, 1, 0);

export function faceBase(sides: DieSides, value: number, toCam: Vector3) {
    const face = getPolyhedron(sides).faces.find((f) => f.value === value);

    const q = new Quaternion();

    if (!face) return q;

    const n = new Vector3(...(face.normal as Vec3));

    const u = new Vector3(...(face.up as Vec3));

    const r = new Vector3().crossVectors(u, n);

    const wu = Y.clone().addScaledVector(toCam, -Y.dot(toCam)).normalize();

    const wr = new Vector3().crossVectors(wu, toCam);

    const local = new Matrix4().makeBasis(r, u, n);

    const world = new Matrix4().makeBasis(wr, wu, toCam);

    return q.setFromRotationMatrix(world.multiply(local.transpose()));
}
