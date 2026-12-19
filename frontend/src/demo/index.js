/**
 * Hosted-demo switch. Only the Vercel demo build sets VITE_DEMO=1; local runs are unaffected.
 * samples.json is written by the recording script (see demo/README.md at the repo root).
 */
import samples from './samples.json';

export const IS_DEMO = import.meta.env.VITE_DEMO === '1';
export const DEMO_SAMPLES = IS_DEMO ? samples : [];
export const REPO_URL = 'https://github.com/Azimlearning/Buildora';
