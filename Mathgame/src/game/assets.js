import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

/**
 * Preloads the CC0 Poly Haven outdoor highway overpass HDRI (/textures/overpass.hdr)
 * to drive photorealistic physically-based Image-Based Lighting (IBL) reflections
 * across human skin, matte military uniforms, firearms, vehicles, and wet asphalt.
 */

const cache = {
  ready: false,
  hdrEnvTexture: null
};

export async function preloadGameAssets(renderer) {
  if (cache.ready) return cache;

  const rgbeLoader = new RGBELoader();
  const hdrTex = await rgbeLoader.loadAsync('./textures/overpass.hdr').catch(() => null);

  if (hdrTex && renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    cache.hdrEnvTexture = pmrem.fromEquirectangular(hdrTex).texture;
    hdrTex.dispose();
    pmrem.dispose();
  }

  cache.ready = true;
  return cache;
}

export function getHdrEnvironment() {
  return cache.hdrEnvTexture;
}
