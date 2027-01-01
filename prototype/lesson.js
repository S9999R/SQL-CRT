// The course: Jake explains, you practise with no risk, and once every sub-level of a chapter is done he tests you.
// In the test each wrong command is a shock, and the third one kills you.
import { bytes } from './bytes.js';
import { Grader } from './grader.js';
import { judge } from './answers.js';
import { sheet } from './terminal.js';
import { RAISE, WAVE } from './man.js';
const LIVES = 3, wait = ms => new Promise(r => setTimeout(r, ms));

export class Lesson {
  constructor(ui) {                                             // ui: term, sound, jake(), say, quiet, go, menu, zap, die, fight, door, changed
    this.ui = ui; this.mode = null; this.busy = false; this.turn = 0; this.saved = { done: {}, passed: [], beaten: [] };
    try { Object.assign(this.saved, JSON.parse(localStorage.getItem('sql-crt') || '{}')); } catch { /* private window: progress lasts until the page closes */ }
    ui.term.onRun = sql => this.run(sql); ui.term.onCode = text => this.code(text);
  }
  save() { try { localStorage.setItem('sql-crt', JSON.stringify(this.saved)); } catch { /* as above */ } this.ui.changed(); }
  isDone(c, i) { return !!this.saved.done[c.name]?.includes(i); }
  canTest(c) { return c.levels.every((l, i) => l.show && (this.saved.open || this.isDone(c, i))); }
  canFight(c) { return !!this.saved.secret || this.saved.passed.includes(c.name) && c.levels.every((l, i) => this.isDone(c, i)); }
  // secret codes, typed on the computer like a command. Nothing in the game tells about them. The answer is the line on the screen.
  // They work in every sub-level, with or without a semicolon. In a test they do nothing, and are no mistake
  code(text) {
    const { saved } = this, word = text.replace(/;\s*$/, '').trim().replace(/\s+/g, ' ').toUpperCase();
    if (!['OPENTESTS', 'DROP JAKE', 'DROP PROGRESS'].includes(word)) return ''; if (this.mode === 'test') return 'NOT IN THE TEST.';
    if (word === 'DROP PROGRESS') { this.saved = { done: {}, passed: [], beaten: [], smooth: saved.smooth }; this.save(); this.ui.door(); return 'READY.'; }      // a new player
    if (word === 'DROP JAKE') saved.secret = true; else saved.open = !saved.open; this.save(); this.ui.sound.right();
    return word === 'DROP JAKE' ? 'SECRET BOSS FIGHT IS OPEN.' : saved.open ? 'ALL TESTS ARE OPEN.' : 'THE TESTS ARE LOCKED AGAIN.';
  }
  warm() { return this.engine ||= import('./vendor/pglite/index.js').then(async m => { const pg = new m.PGlite({ fsBundle: new Blob([await bytes('vendor/pglite/pglite.data.json')]) }); await pg.waitReady; return new Grader(pg); }).catch(e => { this.engine = null; throw e; }); }
  get number() { return this.chapter.name.split(' ')[1]; }

  // ---- a sub-level
  open(chapter, i) { this.leave(); this.chapter = chapter; this.i = i; this.level = chapter.levels[i]; this.step = 0; this.explain(); }
  leave() { this.turn++; this.busy = this.ui.term.busy = false; if (this.mode === 'test') { this.ui.jake().hold(false); this.ui.jake().calmDown(); } this.mode = null; }
  // again: he said this before, so his words are there at once
  explain(page = 0, again = false) {
    const { ui, level } = this; ui.go('seat');                  // so the example and Jake are both in sight
    this.page = page; if (!page && !again) { this.mode = 'explain'; ui.term.load([`${this.number}.${this.i + 1}  ${level.name.toUpperCase()}`, '-'.repeat(41)], ['* EXAMPLE FOR THIS LESSON', ...level.show.split('\n'), '']); }
    ui.say(level.explain[page], page < level.explain.length - 1 ? { Next: () => this.explain(page + 1) } : { 'Try it': () => this.practice(), Again: () => this.explain() }, undefined, again);
  }
  // back in the chair: what Jake was saying is still there
  resume() { if (this.mode === 'explain') this.explain(this.page, true); else if (this.mode === 'done') this.next(true); }
  practice() {
    const { ui, level } = this, first = !Object.keys(this.saved.done).length && !this.step; this.mode = 'practice'; this.show(level.practice[this.step], `${this.number}.${this.i + 1}  YOUR TURN` + (level.practice.length > 1 ? `  ${this.step + 1}/${level.practice.length}` : ''));
    if (first) ui.say((this.task.kind === 'pick' ? 'Your turn. Type the letter of the right answer, then press Enter.' : 'Your turn. Type the command on the computer. End it with a semicolon, then press Enter.') + ' Mistakes are fine here: the command stays, so you only fix the wrong part.', { 'To the screen': () => ui.go('screen') }); else ui.go('screen');
  }
  show(task, title) { this.task = task; this.ui.term.load([title, ...sheet(task), '-'.repeat(41)], [], task.kind, task.pick?.length); }
  finish() { const d = this.saved.done[this.chapter.name] ||= []; if (!d.includes(this.i)) d.push(this.i); this.mode = 'done'; this.save(); this.next(); }
  next(again) {
    const { ui, chapter } = this, i = [...chapter.levels.keys()].map(k => (this.i + 1 + k) % chapter.levels.length).find(k => !this.isDone(chapter, k)); ui.go('seat');
    if (i === undefined) return ui.say(`Good. That was all of ${chapter.name}. Now I test you on it.`, { 'Take the test': () => this.test(chapter), 'Not yet': () => ui.go('seat') }, undefined, again);
    ui.say(`Good. Next: ${chapter.levels[i].name}.`, { Next: () => this.open(chapter, i), Levels: () => ui.menu() }, undefined, again);
  }
  // when you turn to Jake
  ask() {
    const { ui } = this, back = () => ui.go('seat');
    if (!this.mode) return ui.say('Pick a level first.', { Levels: () => ui.menu() }, null);
    if (this.mode === 'test') return ui.say('No help in the test.', { 'To the screen': () => ui.go('screen') }, null);
    if (this.mode === 'done') return this.next();
    if (this.mode === 'explain') return ui.say('What do you need?', { 'Go on': () => this.resume(), 'Try it': () => this.practice(), 'Start over': () => this.explain() }, null);
    ui.say('What do you need?', { Hint: () => ui.say(this.level.hint, { 'To the screen': () => ui.go('screen') }, null), Explain: () => this.explain(), Nothing: back }, null);
  }

  // ---- the test
  async test(chapter) {
    this.leave(); this.chapter = chapter; this.mode = 'test'; this.busy = true; const turn = this.turn, { ui } = this;
    ui.term.load([`CHAPTER ${this.number} TEST`, '-'.repeat(41)], []); ui.term.busy = true; ui.go('jake'); await wait(500); if (turn !== this.turn) return;
    ui.jake().hold(true); ui.sound.pull(); await wait(1500); if (turn !== this.turn) return;
    ui.say('See this? You are wired to it. Every time you press Enter on a wrong command, I press the button.', { Next: () => ui.say('Each mistake is a shock. The third one kills you. No hints from here.', { 'Start the test': () => this.begin() }, null) }, null);
  }
  begin() { this.questions = this.chapter.levels.flatMap(l => l.test); this.q = this.strikes = 0; this.ui.jake().calmDown(); this.question(); this.ui.go('screen'); }
  question() { this.busy = this.ui.term.busy = false; this.show(this.questions[this.q], this.title); }
  get title() { return `TEST ${this.q + 1}/${this.questions.length}`.padEnd(29) + `MISTAKES ${this.strikes}/${LIVES}`; }
  async strike(turn) {
    const { ui } = this, last = ++this.strikes === LIVES; this.busy = ui.term.busy = true; ui.term.head[0] = this.title; ui.term.dirty = true;
    await wait(1100); if (turn !== this.turn) return; ui.go('jake'); await wait(900); if (turn !== this.turn) return;
    if (this.strikes === 2) { ui.jake().lit = true; ui.sound.eye(); await wait(1300); if (turn !== this.turn) return; }          // his right eye lights up and stays lit
    if (last) { ui.jake().goodbye(); await wait((RAISE + 2 * WAVE) * 1000 - 180); if (turn !== this.turn) return; }              // he waves goodbye: the shock starts with the third wave and ends with the fifth
    ui.jake().press(); await wait(180); ui.zap(last ? 3 * WAVE : 0.8); await wait(last ? 3 * WAVE * 1000 : 1000); if (turn !== this.turn) return;
    if (last) return ui.die();
    this.busy = ui.term.busy = false; ui.say(this.strikes === 1 ? 'That is one. Two left. Your command is still there. Fix it.' : 'That is two. One more and you are dead. Fix it.', { 'To the screen': () => ui.go('screen') }, null);
  }
  pass() {
    const { ui, chapter } = this; if (!this.saved.passed.includes(chapter.name)) this.saved.passed.push(chapter.name);
    this.leave(); this.save(); if (this.canFight(chapter) && ui.fight(chapter)) return; ui.go('jake'); ui.say(`You lived. ${chapter.name} is done.`, { Levels: () => ui.menu() }, null);
  }

  // ---- a command from the keyboard
  async run(sql) {
    const { term, sound } = this.ui, turn = this.turn;
    if (this.mode !== 'practice' && this.mode !== 'test') return term.note(this.mode === 'explain' ? 'Click Jake and pick "Try it" first.' : 'Click Jake to go on.');
    this.busy = term.busy = true; term.dirty = true; let r;
    try { r = judge(this.task, sql) || await (await this.warm()).check(this.task, sql); } catch (e) { console.warn(e); if (turn !== this.turn) return; this.busy = term.busy = false; return term.note('The computer is stuck. That did not count. Try again, or reload the page.'); }
    if (turn !== this.turn) return; this.busy = term.busy = false;
    term.note(r.ok ? 'CORRECT.' : r.more ? r.why : 'WRONG. ' + r.why, r.names, r.rows); if (r.more) return;
    if (!r.ok) { if (this.mode === 'test') return this.strike(turn); return sound.wrong(); }
    sound.right(); this.busy = term.busy = true; await wait(1100); if (turn !== this.turn) return; this.busy = term.busy = false;
    if (this.mode === 'practice') return ++this.step < this.level.practice.length ? this.practice() : this.finish();
    if (++this.q < this.questions.length) this.question(); else this.pass();
  }
}
