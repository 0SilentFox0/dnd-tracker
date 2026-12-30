import { createHmac } from 'node:crypto';

/** The same key for the same cast, from which nobody without the secret of the server tells the caster */
export const opaqueZoneKey = (base: string) =>
    `z${createHmac('sha256', process.env.PUSHER_SECRET ?? '')
        .update(`zone:${base}`)
        .digest('hex')
        .slice(0, 20)}`;
