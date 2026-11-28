// Bump PROTOCOL whenever the simulation or wire format changes: peers with a
// different PROTOCOL cannot play together (their simulations would diverge).
export const GAME_VERSION = '1.5.1';
// ?fakeproto=N lets tests impersonate an incompatible build.
const fake = typeof location !== 'undefined' ? Number(new URLSearchParams(location.search).get('fakeproto')) : 0;
export const PROTOCOL = fake || 7;
