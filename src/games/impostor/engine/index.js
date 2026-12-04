/**
 * Motor del Impostor — juego de fiesta de deducción social. JS puro, sin dependencias.
 * Especificación: docs/reglas/impostor/ESPECIFICACION.md
 *
 * Todos reciben la misma palabra secreta menos el impostor. Por turnos, cada uno da una
 * palabra clave (modo «palabras») o dibuja un trazo de un dibujo común (modo «dibujo»).
 * Después votan quién es el impostor. Si lo atrapan, el impostor puede salvarse adivinando
 * la palabra. Se juegan varias rondas y gana quien sume más puntos.
 */
import { CATEGORIES, CATEGORY_BY_ID } from '../data/words.js';

export const ACTIONS = {
  ACK_ROLE: 'ACK_ROLE', // ya vi mi rol
  CLUE: 'CLUE', // { text } — modo palabras
  STROKE: 'STROKE', // { points: [[x, y], …] } — modo dibujo, coordenadas 0..1000
  VOTE: 'VOTE', // { target }
  GUESS: 'GUESS', // { text } — el impostor atrapado intenta adivinar la palabra
  NEXT_ROUND: 'NEXT_ROUND',
  LEAVE: 'LEAVE',
};

export const MODES = { palabras: 'Palabras', dibujo: 'Dibujo' };
export const LIMITS = { palabras: { min: 3, max: 10 }, dibujo: { min: 3, max: 8 } };
export const SCORE = { caught: 1, escaped: 2 };
const MAX_POINTS = 600;
const MAX_CLUE = 24;

class RuleError extends Error {}
const fail = (m) => {
  throw new RuleError(m);
};
const check = (c, m) => {
  if (!c) fail(m);
};

const P = (s, id) => s.players.find((p) => p.id === id);
const active = (s) => s.players.filter((p) => !p.left);
const nameOf = (s, id) => P(s, id)?.name ?? '—';
function log(s, text) {
  s.log.push({ id: `l${s.seq++}`, text });
  if (s.log.length > 120) s.log.splice(0, s.log.length - 120);
}

/** Minúsculas, sin tildes ni signos: para comparar la palabra secreta y la adivinanza. */
export function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ]/g, '');
}

function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ------------------------------------------------------------------ */
/* Opciones                                                            */
/* ------------------------------------------------------------------ */

export function validateOptions(o = {}) {
  const int = (v, lo, hi, d) => (Number.isInteger(Number(v)) && Number(v) >= lo && Number(v) <= hi ? Number(v) : d);
  return {
    mode: o.mode === 'dibujo' ? 'dibujo' : 'palabras',
    rounds: int(o.rounds, 1, 10, 3),
    turns: int(o.turns, 1, 3, 2),
    impostors: int(o.impostors, 1, 2, 1),
    category: o.category && CATEGORY_BY_ID[o.category] ? o.category : 'mezcla',
    hint: o.hint !== false,
  };
}

/** Cantidad de jugadores admitida según el modo (y dos impostores sólo desde 7). */
export function checkPlayers(n, options = {}) {
  const o = validateOptions(options);
  const lim = LIMITS[o.mode];
  if (n < lim.min) return `El Impostor se juega desde ${lim.min} jugadores.`;
  if (n > lim.max) return `En el modo ${MODES[o.mode].toLowerCase()} pueden jugar hasta ${lim.max}.`;
  if (o.impostors === 2 && n < 7) return 'Con dos impostores hacen falta al menos 7 jugadores.';
  return null;
}

/* ------------------------------------------------------------------ */
/* Preparación                                                         */
/* ------------------------------------------------------------------ */

export function setup({ id = 'local', players, options = {}, rng = Math.random }) {
  const o = validateOptions(options);
  const err = checkPlayers(players?.length ?? 0, o);
  check(!err, err);
  const s = {
    gameId: 'impostor',
    id,
    version: 0,
    seq: 1,
    options: o,
    players: players.map((p) => ({ id: p.id, name: p.name, colorId: p.colorId, score: 0, left: false })),
    phase: 'playing',
    round: 0,
    starter: Math.floor(rng() * players.length),
    used: [],
    winners: [],
    history: [],
    log: [],
  };
  startRound(s, rng);
  return s;
}

function startRound(s, rng) {
  s.round += 1;
  const players = active(s);
  const pool = s.options.category === 'mezcla' ? CATEGORIES : [CATEGORY_BY_ID[s.options.category]];
  let choices = pool.flatMap((c) => c.words.map((w) => ({ category: c.id, word: w }))).filter((x) => !s.used.includes(x.word));
  if (!choices.length) {
    s.used = [];
    choices = pool.flatMap((c) => c.words.map((w) => ({ category: c.id, word: w })));
  }
  const pick = choices[Math.floor(rng() * choices.length)];
  s.used.push(pick.word);
  const count = Math.min(s.options.impostors, players.length >= 7 ? 2 : 1);
  // Empieza a hablar (o a dibujar) el siguiente en la ronda; el orden rota cada ronda.
  const ids = players.map((p) => p.id);
  const start = s.starter % ids.length;
  s.starter += 1;
  s.r = {
    category: pick.category,
    word: pick.word,
    impostors: shuffle(ids, rng).slice(0, count),
    order: [...ids.slice(start), ...ids.slice(0, start)],
    stage: 'reveal',
    ready: [],
    turnIndex: 0,
    turn: 1,
    clues: [],
    strokes: [],
    votes: {},
    expelled: null,
    guess: null,
    result: null,
  };
  log(s, `Ronda ${s.round} de ${s.options.rounds}: cada uno mira su rol en secreto.`);
}

/* ------------------------------------------------------------------ */
/* Acciones                                                            */
/* ------------------------------------------------------------------ */

export function applyAction(state, action, rng = Math.random) {
  try {
    const s = structuredClone(state);
    reduce(s, action, rng);
    s.version += 1;
    return { ok: true, state: s };
  } catch (e) {
    if (e instanceof RuleError) return { ok: false, error: e.message };
    throw e;
  }
}

function reduce(s, { type, playerId, payload = {} }, rng) {
  const p = P(s, playerId);
  check(p, 'Ese jugador no está en la partida.');
  if (type === ACTIONS.LEAVE) return leave(s, p, rng);
  check(s.phase === 'playing', 'La partida terminó.');
  check(!p.left, 'Abandonaste la partida.');
  const r = s.r;

  switch (type) {
    case ACTIONS.ACK_ROLE: {
      check(r.stage === 'reveal', 'Ya empezaron los turnos.');
      check(!r.ready.includes(p.id), 'Ya confirmaste que viste tu rol.');
      r.ready.push(p.id);
      if (active(s).every((x) => r.ready.includes(x.id))) beginTurns(s);
      return;
    }
    case ACTIONS.CLUE: {
      check(s.options.mode === 'palabras', 'En este modo se dibuja.');
      checkTurn(s, p);
      const text = String(payload.text ?? '').trim().replace(/\s+/g, ' ');
      check(text.length >= 1 && text.length <= MAX_CLUE, `La palabra clave tiene que tener entre 1 y ${MAX_CLUE} letras.`);
      check(!/\s/.test(text), 'Es una sola palabra, sin espacios.');
      check(normalize(text).length > 0, 'Escribí una palabra con letras.');
      if (!r.impostors.includes(p.id)) check(!normalize(text).includes(normalize(r.word)), 'No vale decir la palabra secreta.');
      check(!r.clues.some((c) => normalize(c.text) === normalize(text)), 'Esa palabra ya la dijo alguien en esta ronda.');
      r.clues.push({ playerId: p.id, text, turn: r.turn });
      log(s, `${p.name}: «${text}».`);
      return advance(s);
    }
    case ACTIONS.STROKE: {
      check(s.options.mode === 'dibujo', 'En este modo se dan palabras clave.');
      checkTurn(s, p);
      const pts = payload.points;
      check(Array.isArray(pts) && pts.length >= 2 && pts.length <= MAX_POINTS, 'El trazo no es válido.');
      const clean = pts.map((pt) => {
        check(Array.isArray(pt) && pt.length === 2, 'El trazo no es válido.');
        const [x, y] = pt.map(Number);
        check(Number.isFinite(x) && Number.isFinite(y), 'El trazo no es válido.');
        return [Math.max(0, Math.min(1000, Math.round(x))), Math.max(0, Math.min(1000, Math.round(y)))];
      });
      r.strokes.push({ playerId: p.id, points: clean, turn: r.turn });
      log(s, `${p.name} dibujó su parte.`);
      return advance(s);
    }
    case ACTIONS.VOTE: {
      check(r.stage === 'vote', 'Todavía no es momento de votar.');
      check(!(p.id in r.votes), 'Ya votaste.');
      const t = P(s, payload.target);
      check(t && !t.left, 'Elegí a alguien que esté jugando.');
      check(t.id !== p.id, 'No podés votarte a vos.');
      r.votes[p.id] = t.id;
      log(s, `${p.name} votó.`);
      if (active(s).every((x) => x.id in r.votes)) countVotes(s);
      return;
    }
    case ACTIONS.GUESS: {
      check(r.stage === 'guess', 'No es momento de adivinar.');
      check(r.expelled === p.id, 'Sólo adivina el impostor atrapado.');
      const text = String(payload.text ?? '').trim();
      check(normalize(text).length > 0, 'Escribí qué palabra creés que era.');
      r.guess = text.slice(0, 40);
      const right = normalize(text) === normalize(r.word);
      log(s, `${p.name} dijo «${r.guess}»: ${right ? '¡acertó!' : 'no era.'}`);
      return endRound(s, right ? 'guessed' : 'caught');
    }
    case ACTIONS.NEXT_ROUND: {
      check(r.stage === 'result', 'La ronda todavía no terminó.');
      if (s.round >= s.options.rounds) return finish(s);
      return startRound(s, rng);
    }
    default:
      fail('Acción desconocida.');
  }
}

const current = (s) => s.r.order[s.r.turnIndex];

/** Todos vieron su rol: empiezan los turnos (salteando a quien se haya ido). */
function beginTurns(s) {
  s.r.stage = 'turns';
  if (P(s, current(s)).left) advance(s);
  if (s.r.stage === 'turns') log(s, s.options.mode === 'dibujo' ? `Empieza a dibujar ${nameOf(s, current(s))}.` : `Empieza ${nameOf(s, current(s))} con su palabra clave.`);
}

function checkTurn(s, p) {
  check(s.r.stage === 'turns', s.r.stage === 'reveal' ? 'Todavía hay jugadores mirando su rol.' : 'Ya terminaron los turnos.');
  check(current(s) === p.id, `Le toca a ${nameOf(s, current(s))}.`);
}

function advance(s) {
  const r = s.r;
  do {
    r.turnIndex += 1;
    if (r.turnIndex >= r.order.length) {
      r.turnIndex = 0;
      r.turn += 1;
    }
  } while (r.turn <= s.options.turns && P(s, current(s)).left);
  if (r.turn > s.options.turns) {
    r.stage = 'vote';
    log(s, '¡A votar! ¿Quién es el impostor?');
  }
}

function countVotes(s) {
  const r = s.r;
  const tally = {};
  for (const t of Object.values(r.votes)) tally[t] = (tally[t] ?? 0) + 1;
  const max = Math.max(...Object.values(tally));
  const top = Object.keys(tally).filter((id) => tally[id] === max);
  if (top.length > 1) {
    log(s, `Empate en la votación (${top.map((id) => nameOf(s, id)).join(', ')}): nadie es expulsado.`);
    return endRound(s, 'tie');
  }
  r.expelled = top[0];
  if (r.impostors.includes(r.expelled)) {
    log(s, `Atraparon a ${nameOf(s, r.expelled)}: era impostor. Tiene una oportunidad de adivinar la palabra.`);
    r.stage = 'guess';
  } else {
    log(s, `Expulsaron a ${nameOf(s, r.expelled)}, pero no era impostor.`);
    endRound(s, 'wrong');
  }
}

/**
 * outcome: 'caught' (atrapado y no adivinó) → ganan los demás, +1 cada uno.
 *          'guessed' | 'wrong' | 'tie' → gana el impostor, +2 a cada impostor.
 *          'void' → ronda anulada (se fue el impostor), sin puntos.
 */
function endRound(s, outcome) {
  const r = s.r;
  const impostorsWin = ['guessed', 'wrong', 'tie'].includes(outcome);
  if (outcome === 'caught') for (const p of active(s)) if (!r.impostors.includes(p.id)) p.score += SCORE.caught;
  if (impostorsWin) for (const id of r.impostors) if (!P(s, id).left) P(s, id).score += SCORE.escaped;
  r.stage = 'result';
  r.result = { outcome, impostorsWin, word: r.word, category: r.category, impostors: [...r.impostors], expelled: r.expelled, guess: r.guess, votes: { ...r.votes } };
  s.history.push({ round: s.round, word: r.word, impostors: [...r.impostors], outcome });
  const who = r.impostors.map((id) => nameOf(s, id)).join(' y ');
  if (outcome === 'void') log(s, `Ronda anulada. La palabra era «${r.word}».`);
  else log(s, `${impostorsWin ? `Gana ${r.impostors.length > 1 ? 'el equipo impostor' : 'el impostor'}` : 'Ganan los demás'}: ${who} ${r.impostors.length > 1 ? 'eran' : 'era'} ${r.impostors.length > 1 ? 'los impostores' : 'el impostor'}. La palabra era «${r.word}».`);
}

function finish(s) {
  const players = active(s);
  const best = Math.max(...players.map((p) => p.score));
  s.winners = players.filter((p) => p.score === best).map((p) => p.id);
  s.phase = 'finished';
  log(s, `Fin de la partida. ${s.winners.length > 1 ? 'Empatan' : 'Gana'} ${s.winners.map((id) => nameOf(s, id)).join(' y ')} con ${best} puntos.`);
}

function leave(s, p, rng) {
  if (p.left || s.phase === 'finished') return;
  p.left = true;
  log(s, `${p.name} abandonó la partida.`);
  const left = active(s);
  if (left.length < 3) {
    log(s, 'Quedan menos de 3 jugadores: termina la partida.');
    return finish(s);
  }
  const r = s.r;
  if (r.stage === 'result') return;
  if (r.stage === 'guess' && r.expelled === p.id) return endRound(s, 'caught');
  if (r.impostors.includes(p.id) && r.impostors.every((id) => P(s, id).left)) return endRound(s, 'void');
  if (r.stage === 'reveal') {
    if (left.every((x) => r.ready.includes(x.id))) beginTurns(s);
    return;
  }
  if (r.stage === 'turns' && current(s) === p.id) return advance(s);
  if (r.stage === 'vote') {
    delete r.votes[p.id];
    for (const [voter, target] of Object.entries(r.votes)) if (target === p.id) delete r.votes[voter];
    if (left.every((x) => x.id in r.votes)) countVotes(s);
  }
}

/* ------------------------------------------------------------------ */
/* Consultas                                                           */
/* ------------------------------------------------------------------ */

export function getPendingDeciders(s) {
  if (s.phase === 'finished') return [];
  const r = s.r;
  const ids = active(s).map((p) => p.id);
  if (r.stage === 'reveal') return r.order.filter((id) => ids.includes(id) && !r.ready.includes(id));
  if (r.stage === 'turns') return [current(s)];
  if (r.stage === 'vote') return r.order.filter((id) => ids.includes(id) && !(id in r.votes));
  if (r.stage === 'guess') return [r.expelled];
  return r.order.filter((id) => ids.includes(id)).slice(0, 1); // resultado: cualquiera sigue
}

export function getLegalActions(s, playerId) {
  const p = P(s, playerId);
  if (!p || p.left || s.phase === 'finished') return [];
  const r = s.r;
  const out = [];
  if (r.stage === 'reveal' && !r.ready.includes(p.id)) out.push({ type: ACTIONS.ACK_ROLE });
  if (r.stage === 'turns' && current(s) === p.id) out.push({ type: s.options.mode === 'dibujo' ? ACTIONS.STROKE : ACTIONS.CLUE });
  if (r.stage === 'vote' && !(p.id in r.votes)) out.push({ type: ACTIONS.VOTE, targets: active(s).filter((x) => x.id !== p.id).map((x) => x.id) });
  if (r.stage === 'guess' && r.expelled === p.id) out.push({ type: ACTIONS.GUESS });
  if (r.stage === 'result') out.push({ type: ACTIONS.NEXT_ROUND });
  out.push({ type: ACTIONS.LEAVE });
  return out;
}

export function getPlayerView(s, viewerId) {
  const r = s.r;
  const me = viewerId ? P(s, viewerId) : null;
  const open = r.stage === 'result' || s.phase === 'finished';
  const iAmImpostor = me ? r.impostors.includes(me.id) : false;
  let role = null;
  if (me) {
    role = iAmImpostor
      ? { impostor: true, category: s.options.hint ? CATEGORY_BY_ID[r.category].name : null, partners: r.impostors.length > 1 ? r.impostors.filter((id) => id !== me.id) : [] }
      : { impostor: false, word: r.word, category: CATEGORY_BY_ID[r.category].name };
  }
  return {
    gameId: s.gameId,
    version: s.version,
    phase: s.phase,
    me: viewerId,
    options: s.options,
    round: s.round,
    rounds: s.options.rounds,
    players: s.players.map((p) => ({ id: p.id, name: p.name, colorId: p.colorId, score: p.score, left: p.left })),
    role,
    stage: r.stage,
    order: r.order,
    currentPlayerId: r.stage === 'turns' ? current(s) : null,
    turn: Math.min(r.turn, s.options.turns),
    turns: s.options.turns,
    impostorCount: r.impostors.length,
    ready: r.ready,
    clues: r.clues,
    strokes: r.strokes,
    voted: Object.keys(r.votes),
    myVote: me ? r.votes[me.id] ?? null : null,
    votes: open ? r.votes : null,
    expelled: r.expelled,
    result: open ? r.result : null,
    history: s.history,
    winners: s.winners,
    log: s.log.slice(-60),
    legal: getLegalActions(s, viewerId),
    deciders: getPendingDeciders(s),
  };
}

export const getResult = (s) => (s.phase === 'finished' ? { winners: s.winners, scores: Object.fromEntries(s.players.map((p) => [p.id, p.score])) } : null);
export const removePlayer = (s, playerId, rng) => applyAction(s, { type: ACTIONS.LEAVE, playerId }, rng);

export const definition = {
  id: 'impostor',
  players: { min: 3, max: 10 },
  edition: 'Juego de fiesta del impostor (modos palabras y dibujo)',
  setup,
  applyAction,
  getPlayerView,
  getLegalActions,
  getPendingDeciders,
  getResult,
  removePlayer,
  validateOptions,
  checkPlayers,
};
