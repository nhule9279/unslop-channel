/**
 * Tells a running check whether it is still the one the user wants.
 * Clear data (or a newer check) makes it stale, so it must not save or show
 * its report: that would bring back what the user just cleared.
 */
export function runGuard(): { start: () => () => boolean; invalidate: () => void } {
  let generation = 0;
  return {
    start() {
      const mine = ++generation;
      return () => mine === generation;
    },
    invalidate() {
      generation += 1;
    },
  };
}
