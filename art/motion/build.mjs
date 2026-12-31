// Copies the game and adds the compare buttons. Run: node art/motion/build.mjs <empty-folder>
import fs from 'fs'; import path from 'path'; import assert from 'assert/strict';
const here = import.meta.dirname, game = path.join(here, '../../prototype'), to = process.argv[2]; assert.ok(to, 'name a folder');
fs.cpSync(game, to, { recursive: true }); for (const f of ['demo.js', 'demo.css', 'hum1.mp3', 'hum2.mp3']) fs.copyFileSync(path.join(here, f), path.join(to, f));
let html = fs.readFileSync(path.join(game, 'index.html'), 'utf8');
const swap = (a, b) => { assert.match(html, a); html = html.replace(a, b); };
swap(/<title>.*<\/title>/, '<title>Retro motion test</title>'); swap(/(name="claude:search" content=").*?"/, '$1A test page for SQL-CRT, a first-person game in chunky early-2000s console 3D. Buttons switch the movement of Jake, a masked man in a cowboy hat, and of the player between 24 steps a second, 60 and 12, while typing on the old CRT computer stays smooth. Walk in, let Jake explain, wave or press his device, and compare how each one feels."');
swap(/<\/head>/, '<link rel="stylesheet" href="demo.css">\n</head>'); swap(/<script type="module" src="main.js"><\/script>/, '$&\n<script type="module" src="demo.js"></script>');
fs.writeFileSync(path.join(to, 'index.html'), html);
