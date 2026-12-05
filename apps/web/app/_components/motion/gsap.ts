import { useGSAP } from '@gsap/react';
import { gsap } from 'gsap';

gsap.registerPlugin(useGSAP);
// Keep to the clock on a slow device: skip frames rather than make people wait longer for the text.
gsap.ticker.lagSmoothing(0);

/** Every animation runs only for people who have not asked their device for less motion. */
export const MOTION = '(prefers-reduced-motion: no-preference)';

export { gsap, useGSAP };
