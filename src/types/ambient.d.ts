declare module "three";
declare module "postprocessing";

// Side-effect global CSS imports in src/app (globals, synthetica, frost) are
// handled by Next at build time; TS just needs to accept them.
declare module "*.css";
