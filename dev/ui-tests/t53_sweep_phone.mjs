// The glitch sweep on a phone, every other look from the first on (what it checks and how: glitch_sweep.mjs).
process.env.SWEEP_SIZE = 'phone'; process.env.SWEEP_HALF = '0';
await import('./glitch_sweep.mjs');
