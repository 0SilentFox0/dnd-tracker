import { placeCamp } from '../sites/camp';
import { placeVillage } from '../sites/village';
import type { Pass } from './pass';

export const sitePass: Pass = (d, p, b, rnd) => {
    if (p.site === 'camp') placeCamp(d, p, b, rnd);
    else if (p.site === 'village') placeVillage(d, p, b, rnd);
};
