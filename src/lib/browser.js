// Firefox exposes the promise-based `browser` namespace; Chrome MV3 exposes
// `chrome`, whose APIs also return promises. Use whichever is present.
export const api = globalThis.browser ?? globalThis.chrome;
