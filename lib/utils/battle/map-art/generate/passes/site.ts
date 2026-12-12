import { placeCamp } from '../sites/camp';
import type { Pass } from './pass';

export const sitePass: Pass = (d, p, b, rnd) => {
    if (p.site === 'camp') placeCamp(d, p, b, rnd);
};
