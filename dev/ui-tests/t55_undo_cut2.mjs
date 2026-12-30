// The second half of t55_undo_cut (run.sh starts each test by its name).
process.env.PART = '2';
await import('./t55_undo_cut.mjs');
