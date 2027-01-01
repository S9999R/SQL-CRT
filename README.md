# SQL-CRT

A browser game that teaches SQL. You sit in a dark room in front of an old CRT computer. Jake explains a topic, then you type the answer yourself.

**[Play it here](https://s9999r.github.io/SQL-CRT/)**. Nothing to install. A computer with a keyboard is best, but it also runs on a phone.

![Walking into the room, a short lesson from Jake, and a CREATE TABLE command typed on the computer](docs/game.gif)

## What it is for

It is practice for a university database course. You learn by typing real commands, not by reading about them.

| Chapter | Topic |
|---|---|
| 6 | Basic SQL |
| 7 | Advanced SQL |
| 8 | Relational algebra |
| 9 | From an ER diagram to tables |
| 14 | Functional dependencies and normal forms |

## How it works

1. Open the door, sit down and pick a chapter.
2. Jake explains one small topic, with an example on the screen.
3. Your turn: type the answer on the computer and press Enter. Mistakes cost nothing here. Click Jake for a hint.
4. When all levels of a chapter are done, its test opens. Every mistake is an electric shock, and the third one ends the test.

Your SQL runs in a real PostgreSQL database inside the browser. The game compares results, not text, so every correct way to write a query counts. Your progress is saved in your browser.

## Run it yourself

    git clone https://github.com/S9999R/SQL-CRT.git
    python3 -m http.server 8000 --directory SQL-CRT/prototype

Then open http://localhost:8000.

- `prototype/`: the game. Its [README](prototype/README.md) explains the files, the checks, and the sources and licences of sounds, models and fonts.
- `art/`: the Blender scripts that build the room and Jake.
- `docs/chapter-plan.md`: the study notes behind the lessons.
- `test/`: the automatic checks.
