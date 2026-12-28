// The glitch sweep on a laptop, the looks that t53_sweep_laptop leaves (what it checks and how: glitch_sweep.mjs).
process.env.SWEEP_SIZE = 'laptop'; process.env.SWEEP_HALF = '1';
await import('./glitch_sweep.mjs');
