// Dependency-free event bridge so diplomacy modules can notify the epoch rules without import cycles.
// engine.mjs installs `fire`; callers use epochHooks.fire?.(g, playerId, event, payload).
export const epochHooks={fire:null,refreshWonders:null};
