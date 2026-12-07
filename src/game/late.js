// Every top-level name of every game module, as live getters (and setters where the name can be reassigned), filled as
// each module loads. Modules reach a name through `late.X` where a static import cannot be used: a cycle (the owner
// loads later), an engine module reaching a view-only name (the engine's import graph holds engine files only), or an
// assignment from another module. Dev tools and the in-page tests read the whole registry (src/game/dev-globals.js).
export const late = Object.create(null);
Object.defineProperty(late, 'register', { value(accessors) { Object.defineProperties(late, Object.getOwnPropertyDescriptors(accessors)); } });
