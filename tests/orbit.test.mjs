import { strict as assert } from "node:assert";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { DEFAULT_TOPICS, EXAMPLE_NOTES, itemSchema, makeNote, parseBackup, backupPayload, searchNotes } from "../lib/knowledge.ts";
import { lesson, quiz, initialOrbit, navigateOrbit, position, personalOrbit, linked, lessonDraft } from "../lib/orbit.ts";

test("Orbit is a single topic, independent of optional example imports", () => {
  assert.equal(DEFAULT_TOPICS.filter(t => t.id === "orbit" && t.name === "知识星图").length, 1);
  assert.equal(EXAMPLE_NOTES.filter(n => n.topicIds.includes("orbit")).length, 0);
  for (const image of ["orbit", "orbit/sky", ...lesson.map((_,i) => "orbit/planet-" + i)]) {
    const bytes = readFileSync(new URL("../public/art/" + image + ".webp", import.meta.url));
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
  }
});

test("All seven planets are reachable through the case study, with Japanese and English text", () => {
  assert.equal(lesson.length, 7);
  const visited = new Set([0]);
  for (const id of visited) {
    const {links} = lesson[id];
    assert.equal(new Set(links.map(([target]) => target)).size, 3);
    for (const [target, label] of links) {
      assert.ok(label && target !== id && lesson[target]);
      visited.add(target);
    }
  }
  assert.equal(visited.size, lesson.length);
  assert.match(lesson.find(it => it.lang === "ja").quote, /復旧/);
  assert.match(lesson.find(it => it.lang === "en").quote, /restored VPN/);
});

test("Navigation swaps the center only, counts unique visits, and does not mutate the initial state", () => {
  let state = initialOrbit;
  for (const id of [1,4,5,0,3,2,6,6,4]) {
    state = navigateOrbit(state, { type: "visit", id });
    assert.equal(state.order[0], id);
    assert.equal(new Set(state.order).size, 7);
  }
  assert.equal(state.seen.length, 7);
  assert.deepEqual(initialOrbit.seen,[0]);
  assert.deepEqual(initialOrbit.order,[0,1,2,3,4,5,6]);
});

test("Challenge locks answers, survives visits, scores all five questions, and allows review or restart", () => {
  assert.equal(quiz.length, 5);
  for (const score of [0, 4, 5]) {
    let state = navigateOrbit(initialOrbit, {type:"start"});
    for (const [step,q] of quiz.entries()) {
      assert.equal(state.step, step);
      assert.equal(navigateOrbit(state, {type:"next"}),state);
      assert.ok(lesson[q.id] && q.why && q.answers[q.correct]);
      const index = step < score ? q.correct : (q.correct + 1) % q.answers.length;
      state = navigateOrbit(state, { type:"answer", index });
      assert.equal(state.order[0], q.id);
      assert.equal(navigateOrbit(state, {type:"answer", index:0}),state);
      state = navigateOrbit(state, {type:"visit", id:6});
      assert.equal(state.step,step);
      assert.equal(state.answers[step],index);
      state = navigateOrbit(state, {type:"next"});
    }
    assert.equal(state.step,quiz.length);
    assert.equal(quiz.filter((q,i) => state.answers[i] === q.correct).length,score);
    assert.equal(navigateOrbit(state,{type:"visit",id:1}).step,null);
    assert.equal(navigateOrbit(state,{type:"exit"}).step,null);
    assert.deepEqual(navigateOrbit(state,{type:"start"}).answers,[]);
  }
});

test("Lesson drafts are distinct valid notes, searchable and restorable through normal backups", () => {
  const notes = lesson.map((entry,i) => {
    const note = lessonDraft(i);
    assert.notEqual(note.id, lessonDraft(i).id);
    assert.deepEqual(note.topicIds,["orbit"]);
    assert.ok(note.question && note.body.includes(entry.body));
    if (entry.quote) assert.ok(note.body.includes(entry.quote));
    assert.equal(note.review,null);
    return itemSchema.parse({kind:"note", value:note});
  });
  assert.deepEqual(parseBackup(JSON.stringify(backupPayload(notes))),notes);
  const hits = searchNotes([...EXAMPLE_NOTES,...notes.map(row=>row.value)],"VPN",DEFAULT_TOPICS,{topicIds:["orbit"]});
  assert.equal(hits.length,7);
});

test("Personal view handles an empty collection, deleted focus, mixed links and a large topic", () => {
  const pool = Array.from({length:11}, (_,i) => makeNote("正文", "笔记 "+i));
  assert.deepEqual(personalOrbit([], "nothing"),[]);
  pool[9].relatedIds = [pool[0].id];
  pool[0].relatedIds = [pool[10].id, "deleted-id"];
  const group = personalOrbit(pool,"deleted-id");
  assert.equal(group.length,7);
  assert.deepEqual(group.slice(0,3),[pool[0],pool[9],pool[10]]);
  assert.deepEqual(group.filter(n=>linked(n,pool[0])),[pool[9],pool[10]]);
  for (const note of pool) {
    const result = personalOrbit(pool, note.id);
    assert.equal(result[0],note);
    assert.equal(new Set(result).size,7);
  }
});

test("One through seven planets fit within the sky with distinct touch targets", () => {
  for (let count=1;count<=7;count++) {
    const points = Array.from({length:count},(_,i) => position(i,count));
    for (const [i,p] of points.entries()) {
      assert.ok(p.x >= 13 && p.x <= 87 && p.y >= 15 && p.y <= 77);
      for (const q of points.slice(i+1)) {
        assert.ok(Math.hypot((q.x-p.x)*2.92,(q.y-p.y)*3.5)>65);
      }
    }
  }
});
