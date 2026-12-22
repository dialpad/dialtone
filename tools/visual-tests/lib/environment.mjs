export function isCI(value = process.env.CI) {
  return value !== undefined && !['', 'false', '0'].includes(value.trim().toLowerCase());
}

export function assertLocalUpdates(args, ci = process.env.CI) {
  if (!isCI(ci)) return;
  const updates = ['--record-assets', '--update-inventory', '--update', '-u'];
  if (args.some((arg) => updates.includes(arg) || arg.startsWith('--update-snapshots'))) {
    throw new Error('Update fixtures, inventory and baselines locally, then review their diffs');
  }
}
