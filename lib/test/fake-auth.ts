import * as real from '../auth';
import { fakeableFunctions } from './fake-modules';

export type * from '../auth';

export const {
    getAuthUserOptional,
    getSessionUserId,
    getAuthUser,
    getAccountSeed,
} = fakeableFunctions('@/lib/auth', real);
