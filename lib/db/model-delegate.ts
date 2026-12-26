import { isRecord } from '@/lib/utils/common/records/is-record';

type Row = Record<string, unknown>;

export interface ModelDelegate {
    findMany(args: Row): Promise<Row[]>;
    groupBy(args: Row): Promise<Row[]>;
    aggregate(args: Row): Promise<Row>;
    update(args: { where: Row; data: unknown }): Promise<unknown>;
    createMany(args: { data: unknown[] }): Promise<unknown>;
    updateMany(args: { where: Row; data: unknown }): Promise<{ count: number }>;
    deleteMany(args: { where: Row }): Promise<{ count: number }>;
}

// Prisma gives every model the same methods, so only the name can be wrong
const isDelegate = (value: unknown): value is ModelDelegate => isRecord(value);

/** The Prisma delegate of a model known only by name at run time; its rows stay opaque. */
export function modelDelegate(db: object, model: string): ModelDelegate {
    const delegate: unknown = Reflect.get(db, model);

    if (!isDelegate(delegate)) throw new Error(`No model "${model}"`);

    return delegate;
}
