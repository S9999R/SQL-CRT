// A shared page gives visitors only text, pictures, fonts, sound and wasm. So the 3D models and the database's files travel as base64 text in .json: see art/pack.mjs.
import { GLTFLoader } from './vendor/three/loaders/GLTFLoader.js';

export async function bytes(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); const text = atob(await r.json()), out = new Uint8Array(text.length); for (let i = 0; i < out.length; i++) out[i] = text.charCodeAt(i); return out;
}
// `use` runs before the manager hears that the model is there, so it can still ask for textures
export async function model(url, manager, use) {
  manager?.itemStart(url);
  try { const g = await new GLTFLoader(manager).parseAsync((await bytes(url)).buffer, ''); use?.(g); return g; } catch (e) { manager?.itemError(url); throw e; } finally { manager?.itemEnd(url); }
}
