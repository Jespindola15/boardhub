/** Pruebas del motor del Impostor (modos palabras y dibujo). */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { setup, applyAction, getPlayerView, getPendingDeciders, getLegalActions, getResult, validateOptions, checkPlayers, normalize, ACTIONS, SCORE } from '../src/games/impostor/engine/index.js';
import { CATEGORIES } from '../src/games/impostor/data/words.js';

function seeded(seed = 1) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
    return x / 2 ** 32;
  };
}
const mk = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `J${i + 1}`, colorId: 'violet' }));
const game = (n = 4, options = {}, seed = 3) => setup({ players: mk(n), options, rng: seeded(seed) });
const act = (s, type, playerId, payload) => {
  const r = applyAction(s, { type, playerId, payload }, seeded(11));
  assert.ok(r.ok, `${type} (${playerId}): ${r.error}`);
  return r.state;
};
const reject = (s, type, playerId, payload, match) => {
  const r = applyAction(s, { type, playerId, payload }, seeded(11));
  assert.equal(r.ok, false, `${type} (${playerId}) debía rechazarse`);
  if (match) assert.match(r.error, match);
  return r.error;
};
const ackAll = (s) => {
  for (const id of [...getPendingDeciders(s)]) s = act(s, ACTIONS.ACK_ROLE, id);
  return s;
};
const crew = (s) => s.r.order.filter((id) => !s.r.impostors.includes(id));
/** Cada uno da una pista válida hasta llegar a la votación. */
function playClues(s) {
  let k = 0;
  while (s.r.stage === 'turns') {
    const id = getPendingDeciders(s)[0];
    s = s.options.mode === 'dibujo' ? act(s, ACTIONS.STROKE, id, { points: [[k, k], [k + 10, k + 20]] }) : act(s, ACTIONS.CLUE, id, { text: `pista${k}` });
    k++;
  }
  return s;
}
const voteAll = (s, targetOf) => {
  for (const id of [...getPendingDeciders(s)]) s = act(s, ACTIONS.VOTE, id, { target: targetOf(id) });
  return s;
};

describe('Opciones y jugadores', () => {
  test('opciones por defecto: palabras, 3 rondas, 2 vueltas, 1 impostor, mezcla de categorías y pista de categoría', () => {
    assert.deepEqual(validateOptions({}), { mode: 'palabras', rounds: 3, turns: 2, impostors: 1, category: 'mezcla', hint: true });
    assert.deepEqual(validateOptions({ mode: 'dibujo', rounds: 99, turns: 0, impostors: 5, category: 'no', hint: false }), { mode: 'dibujo', rounds: 3, turns: 2, impostors: 1, category: 'mezcla', hint: false });
  });
  test('de 3 a 10 jugadores con palabras y de 3 a 8 dibujando; dos impostores desde 7', () => {
    assert.match(checkPlayers(2, {}), /desde 3/);
    assert.equal(checkPlayers(10, {}), null);
    assert.match(checkPlayers(11, {}), /hasta 10/);
    assert.equal(checkPlayers(8, { mode: 'dibujo' }), null);
    assert.match(checkPlayers(9, { mode: 'dibujo' }), /hasta 8/);
    assert.match(checkPlayers(6, { impostors: 2 }), /al menos 7/);
    assert.equal(checkPlayers(7, { impostors: 2 }), null);
    assert.throws(() => game(2));
  });
  test('banco de palabras: 9 categorías de 20 palabras sueltas, sin repetidas', () => {
    assert.equal(CATEGORIES.length, 9);
    const all = CATEGORIES.flatMap((c) => c.words);
    assert.equal(all.length, 180);
    assert.equal(new Set(all.map(normalize)).size, 180);
    assert.ok(all.every((w) => !/\s/.test(w)));
  });
});

describe('Roles', () => {
  test('todos ven la palabra menos el impostor, que sólo ve la categoría (si está la pista)', () => {
    const s = game(5);
    const imp = s.r.impostors[0];
    for (const p of s.players) {
      const v = getPlayerView(s, p.id);
      if (p.id === imp) {
        assert.equal(v.role.impostor, true);
        assert.equal(v.role.word, undefined);
        assert.ok(v.role.category);
        assert.ok(!JSON.stringify(v).includes(`"${s.r.word}"`), 'el impostor no recibe la palabra en ninguna parte de su vista');
      } else assert.deepEqual([v.role.impostor, v.role.word], [false, s.r.word]);
    }
    const noHint = game(5, { hint: false });
    assert.equal(getPlayerView(noHint, noHint.r.impostors[0]).role.category, null);
    assert.equal(getPlayerView(s, null).role, null, 'un espectador no ve nada secreto');
    assert.equal(getPlayerView(s, s.players[0].id).votes, null);
  });
  test('categoría fija: la palabra sale de esa categoría', () => {
    const s = game(4, { category: 'animales' });
    assert.ok(CATEGORIES.find((c) => c.id === 'animales').words.includes(s.r.word));
  });
  test('con dos impostores cada uno sabe quién es su compañero', () => {
    const s = game(8, { impostors: 2 });
    assert.equal(s.r.impostors.length, 2);
    const [a, b] = s.r.impostors;
    assert.deepEqual(getPlayerView(s, a).role.partners, [b]);
  });
  test('primero todos confirman que vieron su rol; recién ahí empiezan los turnos', () => {
    let s = game(4);
    assert.equal(getPendingDeciders(s).length, 4);
    reject(s, ACTIONS.CLUE, s.r.order[0], { text: 'hola' }, /mirando su rol/);
    s = act(s, ACTIONS.ACK_ROLE, 'p1');
    reject(s, ACTIONS.ACK_ROLE, 'p1');
    s = ackAll(s);
    assert.equal(s.r.stage, 'turns');
    assert.deepEqual(getPendingDeciders(s), [s.r.order[0]]);
  });
});

describe('Modo palabras', () => {
  test('por turnos y en orden, una sola palabra, sin repetir y sin decir la secreta', () => {
    let s = ackAll(game(4));
    const [a, b] = s.r.order;
    reject(s, ACTIONS.CLUE, b, { text: 'algo' }, /Le toca/);
    reject(s, ACTIONS.CLUE, a, { text: 'dos palabras' }, /sola palabra/);
    reject(s, ACTIONS.CLUE, a, { text: '' });
    reject(s, ACTIONS.CLUE, a, { text: 'x'.repeat(25) });
    reject(s, ACTIONS.STROKE, a, { points: [[0, 0], [1, 1]] }, /palabras clave/);
    const crewId = crew(s)[0];
    if (crewId === a) reject(s, ACTIONS.CLUE, a, { text: s.r.word.toUpperCase() }, /palabra secreta/);
    s = act(s, ACTIONS.CLUE, a, { text: 'Rápido' });
    reject(s, ACTIONS.CLUE, b, { text: 'rapido' }, /ya la dijo/);
    s = act(s, ACTIONS.CLUE, b, { text: 'grande' });
    assert.deepEqual(s.r.clues.map((c) => c.text), ['Rápido', 'grande']);
  });
  test('después de las vueltas configuradas se pasa a votar', () => {
    let s = ackAll(game(4, { turns: 3 }));
    s = playClues(s);
    assert.equal(s.r.clues.length, 12);
    assert.equal(s.r.stage, 'vote');
  });
});

describe('Modo dibujo', () => {
  test('cada turno es un trazo; las coordenadas se limitan a 0..1000 y se redondean', () => {
    let s = ackAll(game(3, { mode: 'dibujo', turns: 1 }));
    const [a, b] = s.r.order;
    reject(s, ACTIONS.CLUE, a, { text: 'hola' }, /se dibuja/);
    reject(s, ACTIONS.STROKE, a, { points: [[1, 1]] }, /no es válido/);
    reject(s, ACTIONS.STROKE, a, { points: 'nada' });
    reject(s, ACTIONS.STROKE, a, { points: [[1, 'x'], [2, 2]] });
    reject(s, ACTIONS.STROKE, a, { points: Array.from({ length: 601 }, (_, i) => [i, i]) });
    reject(s, ACTIONS.STROKE, b, { points: [[0, 0], [5, 5]] }, /Le toca/);
    s = act(s, ACTIONS.STROKE, a, { points: [[-50, 20.4], [1500, 999.6]] });
    assert.deepEqual(s.r.strokes[0].points, [[0, 20], [1000, 1000]]);
    s = playClues(s);
    assert.equal(s.r.strokes.length, 3);
    assert.equal(s.r.stage, 'vote');
    assert.equal(getPlayerView(s, b).strokes.length, 3, 'todos ven el dibujo completo');
  });
});

describe('Votación, adivinanza y puntos', () => {
  test('los votos son secretos hasta que vota el último; no vale votarse', () => {
    let s = playClues(ackAll(game(4)));
    const [a, b, c] = s.r.order;
    reject(s, ACTIONS.VOTE, a, { target: a }, /votarte/);
    reject(s, ACTIONS.VOTE, a, { target: 'nadie' });
    s = act(s, ACTIONS.VOTE, a, { target: b });
    reject(s, ACTIONS.VOTE, a, { target: c }, /Ya votaste/);
    const v = getPlayerView(s, c);
    assert.deepEqual(v.voted, [a]);
    assert.equal(v.votes, null);
    assert.equal(v.myVote, null);
    assert.equal(getPlayerView(s, a).myVote, b);
  });

  test('atrapan al impostor y no adivina: +1 para cada uno de los demás', () => {
    let s = playClues(ackAll(game(4)));
    const imp = s.r.impostors[0];
    s = voteAll(s, (id) => (id === imp ? crew(s)[0] : imp));
    assert.equal(s.r.stage, 'guess');
    assert.deepEqual(getPendingDeciders(s), [imp]);
    reject(s, ACTIONS.GUESS, crew(s)[0], { text: 'x' }, /impostor atrapado/);
    s = act(s, ACTIONS.GUESS, imp, { text: 'otracosa' });
    assert.equal(s.r.stage, 'result');
    assert.equal(s.r.result.outcome, 'caught');
    for (const p of s.players) assert.equal(p.score, p.id === imp ? 0 : SCORE.caught);
    const v = getPlayerView(s, crew(s)[0]);
    assert.equal(v.result.word, s.r.word);
    assert.ok(v.votes);
  });

  test('atrapado pero adivina la palabra (sin importar mayúsculas ni tildes): gana el impostor, +2', () => {
    let s = playClues(ackAll(game(4, {}, 9)));
    const imp = s.r.impostors[0];
    s = voteAll(s, (id) => (id === imp ? crew(s)[0] : imp));
    const guess = s.r.word.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    s = act(s, ACTIONS.GUESS, imp, { text: ` ${guess} ` });
    assert.equal(s.r.result.outcome, 'guessed');
    assert.equal(s.players.find((p) => p.id === imp).score, SCORE.escaped);
  });

  test('expulsan a uno que no era: gana el impostor', () => {
    let s = playClues(ackAll(game(4)));
    const imp = s.r.impostors[0];
    const [x, y] = crew(s);
    s = voteAll(s, (id) => (id === x ? y : x));
    assert.equal(s.r.result.outcome, 'wrong');
    assert.equal(s.r.result.expelled, x);
    assert.equal(s.players.find((p) => p.id === imp).score, SCORE.escaped);
  });

  test('empate en la votación: nadie sale y gana el impostor', () => {
    let s = playClues(ackAll(game(4)));
    const [a, b, c, d] = s.r.order;
    const plan = { [a]: b, [b]: a, [c]: a, [d]: b };
    s = voteAll(s, (id) => plan[id]);
    assert.equal(s.r.result.outcome, 'tie');
    assert.equal(s.r.result.expelled, null);
  });

  test('se juegan las rondas configuradas, el orden rota y gana quien más puntos tiene', () => {
    let s = game(4, { rounds: 2 });
    const firstStarter = s.r.order[0];
    const words = [s.r.word];
    s = playClues(ackAll(s));
    const imp = s.r.impostors[0];
    s = voteAll(s, (id) => (id === imp ? crew(s)[0] : imp));
    s = act(s, ACTIONS.GUESS, imp, { text: 'zzz' });
    reject(s, ACTIONS.CLUE, s.r.order[0], { text: 'x' });
    s = act(s, ACTIONS.NEXT_ROUND, s.r.order[2]);
    assert.equal(s.round, 2);
    assert.notEqual(s.r.order[0], firstStarter);
    assert.ok(!words.includes(s.r.word), 'no se repite la palabra');
    s = playClues(ackAll(s));
    const imp2 = s.r.impostors[0];
    s = voteAll(s, (id) => (id === imp2 ? crew(s)[0] : imp2));
    s = act(s, ACTIONS.GUESS, imp2, { text: 'zzz' });
    s = act(s, ACTIONS.NEXT_ROUND, s.r.order[0]);
    assert.equal(s.phase, 'finished');
    const best = Math.max(...s.players.map((p) => p.score));
    assert.deepEqual(getResult(s).winners, s.players.filter((p) => p.score === best).map((p) => p.id));
    assert.deepEqual(getLegalActions(s, 'p1'), []);
  });
});

describe('Abandonos', () => {
  test('si se va el que tenía el turno, sigue el próximo', () => {
    let s = ackAll(game(5));
    const [a, b] = s.r.order;
    s = act(s, ACTIONS.LEAVE, a);
    if (s.r.stage === 'turns') assert.equal(getPendingDeciders(s)[0], b);
  });
  test('si se va el impostor, la ronda se anula sin puntos', () => {
    let s = ackAll(game(5));
    s = act(s, ACTIONS.LEAVE, s.r.impostors[0]);
    assert.equal(s.r.result.outcome, 'void');
    assert.ok(s.players.every((p) => p.score === 0));
  });
  test('durante la votación se borran los votos del que se fue y los que tenía', () => {
    let s = playClues(ackAll(game(5)));
    const imp = s.r.impostors[0];
    const [x, y] = crew(s);
    s = act(s, ACTIONS.VOTE, imp, { target: x });
    s = act(s, ACTIONS.VOTE, y, { target: x });
    s = act(s, ACTIONS.LEAVE, x);
    assert.equal(s.r.votes[imp], undefined);
    assert.equal(s.r.votes[x], undefined);
  });
  test('con menos de 3 jugadores termina la partida', () => {
    let s = game(3);
    const c = crew(s);
    s = act(s, ACTIONS.LEAVE, c[0]);
    assert.equal(s.phase, 'finished');
  });
});

describe('Partidas al azar', () => {
  test('200 partidas completas en los dos modos terminan siempre sin errores', () => {
    for (let g = 0; g < 200; g++) {
      const rng = seeded(100 + g);
      const mode = g % 2 ? 'dibujo' : 'palabras';
      const n = 3 + (g % (mode === 'dibujo' ? 6 : 8));
      let s = setup({ players: mk(n), options: { mode, rounds: 1 + (g % 3), turns: 1 + (g % 3), impostors: n >= 7 && g % 3 === 0 ? 2 : 1 }, rng });
      for (let step = 0; step < 3000 && s.phase === 'playing'; step++) {
        const id = getPendingDeciders(s)[0];
        const legal = getLegalActions(s, id).filter((a) => a.type !== ACTIONS.LEAVE);
        let a;
        if (rng() < 0.01 && step > 5) a = { type: ACTIONS.LEAVE, playerId: s.players[Math.floor(rng() * n)].id };
        else {
          const t = legal[0].type;
          const payload =
            t === ACTIONS.CLUE ? { text: `w${step}` } : t === ACTIONS.STROKE ? { points: [[rng() * 1000, rng() * 1000], [rng() * 1000, rng() * 1000]] } : t === ACTIONS.VOTE ? { target: legal[0].targets[Math.floor(rng() * legal[0].targets.length)] } : t === ACTIONS.GUESS ? { text: rng() < 0.3 ? s.r.word : 'nope' } : {};
          a = { type: t, playerId: id, payload };
        }
        const r = applyAction(s, a, rng);
        assert.ok(r.ok || a.type === ACTIONS.LEAVE, `${a.type}: ${r.error}`);
        if (r.ok) s = r.state;
      }
      assert.equal(s.phase, 'finished', `la partida ${g} no terminó`);
    }
  });
});
