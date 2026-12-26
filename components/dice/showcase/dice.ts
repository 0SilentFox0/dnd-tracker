import { Quaternion, Vector3 } from 'three';

import { ROLL_MS, type Slot, SLOTS } from './slots';

import type { createDieFactory } from '@/components/dice/die-factory';
import type { DieHandle } from '@/components/dice/engine';
import { faceBase } from '@/components/dice/face-pose';
import { clamp } from '@/lib/utils/common/clamp';
import { cryptoRandom, rollDie } from '@/lib/utils/common/dice';
import { smoothUnit } from '@/lib/utils/common/geometry/easing';
import type { DiceStyle } from '@/types/media/dice-style';

interface Live {
    slot: Slot;
    handle: DieHandle;
    base: Quaternion;
    from: Quaternion;
    axis: Vector3;
    turns: number;
    rollAt: number;
    rolling: boolean;
}

const AX = new Vector3(1, 0, 0);

const AY = new Vector3(0, 1, 0);

const AZ = new Vector3(0, 0, 1);

function createPoser(reduced: boolean) {
    const tmp = new Quaternion();

    const wobble = new Quaternion();

    const euler = new Vector3();

    const spin = new Quaternion();

    const axisQ = new Quaternion();

    const out = new Quaternion();

    return (d: Live, t: number, outerVisible: boolean) => {
        const { slot } = d;

        const time = reduced ? 0 : t / 1000;

        let core = d.base;

        let hop = 0;

        if (d.rolling) {
            const k = clamp((t - d.rollAt) / ROLL_MS, 0, 1);

            const e = smoothUnit(k);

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

        return {
            x: slot.x,
            y: slot.y + Math.sin(time * 0.9 + slot.phase) * 0.14 + hop,
            z: slot.z,
            q: [q.x, q.y, q.z, q.w] as [number, number, number, number],
            settle: 0,
            visible: !(slot.outer && !outerVisible),
        };
    };
}

/** The dice of the showcase: what they show, how they float and how they roll in place. */
export function createShowcaseDice(
    factory: Pick<ReturnType<typeof createDieFactory>, 'createDie'>,
    reduced: boolean
) {
    const slots = SLOTS.map((s) => ({ ...s }));

    const toCam = new Vector3(0, 0.3, 1).normalize();

    let dice: Live[] = [];

    let outerVisible = true;

    const poseOf = createPoser(reduced);

    const dispose = () => {
        dice.forEach((d) => d.handle.dispose());
        dice = [];
    };

    return {
        build(style: DiceStyle) {
            dispose();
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
                };
            });
        },
        showOuter(visible: boolean) {
            outerVisible = visible;
        },
        place(now: number) {
            dice.forEach((d) => d.handle.setPose(poseOf(d, now, outerVisible)));
        },
        roll(now: number) {
            dice.forEach((d, i) => {
                const { slot } = d;

                const value = rollDie(slot.sides, cryptoRandom) as number;

                slot.value = value;
                d.from = d.base.clone();
                d.base = faceBase(slot.sides, value, toCam);
                d.axis = new Vector3(
                    cryptoRandom() - 0.5,
                    cryptoRandom() - 0.5,
                    cryptoRandom() - 0.5
                ).normalize();
                d.turns =
                    (i % 2 ? 1 : -1) * (1 + Math.floor(cryptoRandom() * 2));
                d.rollAt = now + i * 45;
                d.rolling = !reduced;

                if (reduced) d.from.copy(d.base);
            });
        },
        rolling: () => dice.some((d) => d.rolling),
        dispose,
    };
}
