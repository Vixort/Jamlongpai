import * as THREE from 'three';

/**
 * Photo-scanned surface detail from ambientCG (CC0, no attribution required), shrunk to 512 px and
 * kept in /public/textures. Colour stays mostly procedural; these add bump (normal) and wear
 * (roughness) so light catches cracks, tile courses and corrugations.
 */
export type PbrSet = 'asphalt' | 'concrete' | 'roof-tiles' | 'corrugated';
type Kind = 'color' | 'normal' | 'rough';

const listeners = new Set<() => void>();
const loader = typeof window !== 'undefined' ? new THREE.TextureLoader() : null;
const cache = new Map<string, THREE.Texture>();

/** Called whenever a texture finishes loading, so an on-demand canvas can redraw. Returns an unsubscribe. */
export function onPbrLoaded(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** A repeating texture from /textures/<set>/<kind>.jpg; `repeat` = tiles per UV unit. Cached per set/kind/repeat. */
export function pbr(set: PbrSet, kind: Kind, repeat: number): THREE.Texture | null {
  if (!loader) return null;
  const key = `${set}/${kind}@${repeat}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const t = loader.load(`/textures/${set}/${kind}.jpg`, () => {
    for (const cb of listeners) cb();
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  t.colorSpace = kind === 'color' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  cache.set(key, t);
  return t;
}
