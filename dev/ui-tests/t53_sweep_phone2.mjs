// The glitch sweep on a phone, the looks that t53_sweep_phone leaves (what it checks and how: glitch_sweep.mjs).
process.env.SWEEP_SIZE = 'phone'; process.env.SWEEP_HALF = '1';
await import('./glitch_sweep.mjs');
