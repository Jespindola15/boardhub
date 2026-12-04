/** El Impostor en línea: tres clientes en una mesa; cada uno recibe sólo su rol. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from '../server/index.js';
import { makeClient, wait } from './helpers/wsclient.js';

const external = process.env.BOARDHUB_URL;
let server;
let api;
before(async () => {
  if (external) api = makeClient(external);
  else {
    server = await startServer({ port: 0, dataFile: join(mkdtempSync(join(tmpdir(), 'bh-')), 'rooms.json'), rateLimit: 100000, maxRooms: 1000 });
    api = makeClient(`http://localhost:${server.port}`);
  }
});
after(async () => {
  api.closeAll();
  await server?.close();
});

async function synced(cs, min = 0) {
  const t0 = Date.now();
  for (;;) {
    const v = cs.map((c) => c.lastView?.version ?? -1);
    if (v.every((x) => x === v[0] && x >= min)) return v[0];
    if (Date.now() - t0 > 3000) throw new Error(`desincronizados: ${v}`);
    await wait(5);
  }
}

for (const mode of ['palabras', 'dibujo']) {
  test(`partida en línea, modo ${mode}: roles secretos, turnos, votación y resultado`, async () => {
    const A = await api.host('impostor', 'Ana', { mode, rounds: 1, turns: 1 }, 'private');
    assert.ok(A.ok, A.error);
    const cs = { [A.playerId]: A.c };
    for (const n of ['Beto', 'Caro', 'Dani']) {
      const c = api.client(A.code);
      const r = await c.call('room:join', { name: n });
      assert.ok(r.ok, r.error);
      cs[r.playerId] = c;
    }
    assert.ok((await A.c.call('room:start')).ok);
    const all = Object.values(cs);
    await synced(all);

    // Roles: exactamente uno sin palabra; los demás, la misma palabra.
    const roles = Object.entries(cs).map(([id, c]) => [id, c.lastView.role]);
    const imps = roles.filter(([, r]) => r.impostor);
    assert.equal(imps.length, 1);
    const words = new Set(roles.filter(([, r]) => !r.impostor).map(([, r]) => r.word));
    assert.equal(words.size, 1);
    const [word] = words;
    const impId = imps[0][0];
    assert.ok(!JSON.stringify(cs[impId].lastView).includes(`"${word}"`), 'el impostor nunca recibe la palabra');

    let v = 0;
    const act = async (id, type, payload) => {
      const r = await cs[id].call('game:action', { type, payload });
      assert.ok(r.ok, `${type}: ${r.error}`);
      v = await synced(all, v + 1);
    };
    for (const id of Object.keys(cs)) await act(id, 'ACK_ROLE');
    let k = 0;
    while (A.c.lastView.stage === 'turns') {
      const cur = A.c.lastView.currentPlayerId;
      await act(cur, mode === 'dibujo' ? 'STROKE' : 'CLUE', mode === 'dibujo' ? { points: [[10 * k, 10], [10 * k + 50, 90]] } : { text: `pista${k}` });
      k++;
    }
    assert.equal(A.c.lastView.stage, 'vote');
    const crew = Object.keys(cs).filter((id) => id !== impId);
    for (const id of Object.keys(cs)) {
      await act(id, 'VOTE', { target: id === impId ? crew[0] : impId });
      if (A.c.lastView.stage === 'vote') assert.equal(A.c.lastView.votes, null, 'votos secretos hasta el final');
    }
    await act(impId, 'GUESS', { text: 'seguroquenoes' });
    assert.equal(A.c.lastView.result.outcome, 'caught');
    assert.equal(A.c.lastView.result.word, word);
    await act(crew[1], 'NEXT_ROUND');
    await wait(50);
    assert.equal(A.c.lastRoom.status, 'finished');
    for (const c of all) assert.deepEqual(c.lastView.winners.sort(), crew.sort());
  });
}
