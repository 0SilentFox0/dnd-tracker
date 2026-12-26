import type { SlotCodec, SystemData, SystemSlot } from './slot';

import { isRecord } from '@/lib/utils/common/records/is-record';
import { patchDefined } from '@/lib/utils/common/records/patch-defined';
import type { StateUpgrade } from '@/lib/utils/rules/systems/types/participant';
import type { BattleParticipant } from '@/types/battle';

type BattleData = BattleParticipant['battleData'];

export interface ModuleExt<T> {
    module: string;
    read(slot: SystemSlot | null | undefined): T | undefined;
    /** `undefined` or a value without fields removes the entry and never creates a slot; a slot of another key is returned as is */
    write(
        slot: SystemSlot | undefined,
        value: T | undefined
    ): SystemSlot | undefined;
}

export interface ModuleExtCodec<T> {
    parse(raw: unknown): T | undefined;
    /** Flat pre-ext fields of the slot: read while the entry is absent, dropped by the first write of this module */
    legacy?: {
        fields: readonly string[];
        read(data: SystemData): T | undefined;
    };
}

export interface ParticipantExt<T> {
    of(p: BattleParticipant): T | undefined;
    patch(p: BattleParticipant, value: T | undefined): Partial<BattleData>;
    with(p: BattleParticipant, value: T | undefined): BattleParticipant;
    /** Moves the legacy fields of the slot into `ext` */
    upgrade: StateUpgrade;
}

export const extOf = (data: unknown): SystemData =>
    isRecord(data) && isRecord(data.ext) ? data.ext : {};

const omit = (source: SystemData, keys: readonly string[]): SystemData =>
    Object.fromEntries(
        Object.entries(source).filter(([k]) => !keys.includes(k))
    );

export function withExtEntry(
    data: SystemData,
    module: string,
    value: unknown
): SystemData {
    if (value !== undefined)
        return { ...data, ext: { ...extOf(data), [module]: value } };

    const ext = omit(extOf(data), [module]);

    return {
        ...omit(data, ['ext']),
        ...(Object.keys(ext).length > 0 && { ext }),
    };
}

function storedValue(value: unknown): unknown {
    if (!isRecord(value)) return value;

    const defined = patchDefined<SystemData>({}, value);

    return Object.keys(defined).length > 0 ? defined : undefined;
}

export function defineModuleExt<T>(
    { key }: Pick<SlotCodec<unknown>, 'key'>,
    module: string,
    { parse, legacy }: ModuleExtCodec<T>
): ModuleExt<T> {
    const ownData = (
        slot: SystemSlot | null | undefined
    ): SystemData | undefined =>
        slot?.key === key && isRecord(slot.data) ? slot.data : undefined;

    return {
        module,
        read: (slot) => {
            const data = ownData(slot);

            if (!data) return undefined;

            const entry = extOf(data)[module];

            return entry === undefined ? legacy?.read(data) : parse(entry);
        },
        write: (slot, value) => {
            const data = ownData(slot);

            const entry = storedValue(value);

            if (slot && slot.key !== key) return slot;

            if (!data && entry === undefined) return slot;

            const base = omit(data ?? {}, legacy?.fields ?? []);

            return { key, data: withExtEntry(base, module, entry) };
        },
    };
}

export function participantExt<T>(ext: ModuleExt<T>): ParticipantExt<T> {
    const patch = (
        battleData: BattleData,
        value: T | undefined
    ): Partial<BattleData> => {
        const system = ext.write(battleData.system, value);

        return system ? { system } : {};
    };

    return {
        of: (p) => ext.read(p.battleData.system),
        patch: (p, value) => patch(p.battleData, value),
        with: (p, value) => ({
            ...p,
            battleData: { ...p.battleData, ...patch(p.battleData, value) },
        }),
        upgrade: (battleData) => ({
            ...battleData,
            ...patch(battleData, ext.read(battleData.system)),
        }),
    };
}
