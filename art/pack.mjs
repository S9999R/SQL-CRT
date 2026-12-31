// Turns binary files into base64 text in .json, because visitors of a shared page do not get .glb and .data files. The page reads them with prototype/bytes.js.
// Run:  node art/pack.mjs prototype/assets/*.glb        The binary file is replaced: room.glb becomes room.json, pglite.data becomes pglite.data.json
import { readFileSync, writeFileSync, rmSync } from 'fs';
for (const f of process.argv.slice(2)) { writeFileSync(f.replace(/\.glb$/, '') + '.json', JSON.stringify(readFileSync(f).toString('base64'))); rmSync(f); }
