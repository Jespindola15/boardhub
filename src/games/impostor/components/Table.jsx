import { useEffect, useRef, useState } from 'react';
import Button from '../../../shared/Button.jsx';
import { Avatar, GameLog } from '../../../shared/kit/parts.jsx';
import { paletteHex } from '../../../shared/playerPalette.js';
import { ACTIONS } from '../engine/index.js';
import '../impostor.css';

const OUTCOME = {
  caught: (imp, many) => `¡Atraparon ${many ? 'a un impostor' : 'al impostor'}!`,
  guessed: (imp) => `${imp} adivinó la palabra y se salvó`,
  wrong: () => 'Expulsaron a un inocente',
  tie: () => 'Empate en la votación: nadie sale',
  void: () => 'Ronda anulada',
};

export default function ImpostorTable({ view, send, onNextRound, nextRoundLabel = 'Volver' }) {
  const by = Object.fromEntries(view.players.map((p) => [p.id, p]));
  const name = (id) => by[id]?.name ?? '—';
  const can = (t) => (view.legal ?? []).some((a) => a.type === t);
  const drawing = view.options.mode === 'dibujo';
  const finished = view.phase === 'finished';

  return (
    <div className="imp cafe">
      <aside className="imp-side">
        <section className="imp-sheet paper">
          <h3>Ronda {view.round} de {view.rounds}</h3>
          <p className="imp-sub">
            {drawing ? 'Dibujo' : 'Palabras'}, {view.impostorCount > 1 ? 'dos impostores' : 'un impostor'}
          </p>
          <ol className="imp-players">
            {view.players.map((p) => (
              <li key={p.id} className={`${p.left ? 'is-left' : ''} ${view.currentPlayerId === p.id ? 'is-turn' : ''}`}>
                <Avatar player={p} size="sm" />
                <span className="imp-players__name">
                  {p.name}
                  {p.id === view.me ? ' (tú)' : ''}
                </span>
                <span className="imp-players__state">{playerState(view, p)}</span>
                <span className="imp-players__score">{p.score}</span>
              </li>
            ))}
          </ol>
        </section>
        <GameLog lines={view.log} />
      </aside>

      <main className="imp-main">
        {view.role && !finished && <RoleCard role={view.role} stage={view.stage} name={name} />}

        {view.stage === 'reveal' && !finished && (
          <section className="imp-stage paper">
            <h2>Miren su rol en secreto</h2>
            <p>Cuando todos lo hayan visto empiezan los turnos. Faltan {view.players.filter((p) => !p.left).length - view.ready.length}.</p>
            {can(ACTIONS.ACK_ROLE) && (
              <Button variant="primary" size="lg" onClick={() => send(ACTIONS.ACK_ROLE)}>
                Ya vi mi rol
              </Button>
            )}
          </section>
        )}

        {view.stage === 'vote' && !finished && <VotePanel view={view} name={name} send={send} canVote={can(ACTIONS.VOTE)} />}
        {view.stage === 'guess' && !finished && <GuessPanel view={view} name={name} send={send} canGuess={can(ACTIONS.GUESS)} />}
        {view.stage === 'result' && !finished && <ResultPanel view={view} name={name} send={send} canNext={can(ACTIONS.NEXT_ROUND)} />}
        {(view.stage === 'turns' || view.stage === 'vote' || view.stage === 'guess' || view.stage === 'result') && !finished && (
          <section className="imp-stage paper">
            <div className="imp-stage__head">
              <h2>{stageTitle(view, name, drawing)}</h2>
              {view.stage === 'turns' && (
                <span className="imp-sub">
                  Vuelta {view.turn} de {view.turns}
                </span>
              )}
            </div>
            {drawing ? <DrawBoard view={view} by={by} canDraw={can(ACTIONS.STROKE)} send={send} /> : <ClueBoard view={view} by={by} canClue={can(ACTIONS.CLUE)} send={send} />}
          </section>
        )}

        {finished && <FinalPanel view={view} onNextRound={onNextRound} nextRoundLabel={nextRoundLabel} />}
      </main>
    </div>
  );
}

function playerState(view, p) {
  if (p.left) return 'se fue';
  if (view.phase === 'finished') return view.winners.includes(p.id) ? 'ganó' : '';
  if (view.stage === 'reveal') return view.ready.includes(p.id) ? 'listo' : 'mirando';
  if (view.stage === 'turns') return view.currentPlayerId === p.id ? 'le toca' : '';
  if (view.stage === 'vote') return view.voted.includes(p.id) ? 'votó' : 'votando';
  if (view.stage === 'guess') return view.expelled === p.id ? 'adivinando' : '';
  return '';
}

function stageTitle(view, name, drawing) {
  if (view.stage === 'turns') {
    if (view.currentPlayerId === view.me) return drawing ? 'Te toca dibujar un trazo' : 'Te toca decir tu palabra clave';
    return drawing ? `Dibuja ${name(view.currentPlayerId)}` : `Habla ${name(view.currentPlayerId)}`;
  }
  return drawing ? 'El dibujo de todos' : 'Las palabras clave';
}

/** Tarjeta secreta: se ve mientras se mantiene apretada (o al tocarla, en pantallas táctiles). */
function RoleCard({ role, stage, name }) {
  const [shown, setShown] = useState(stage === 'reveal');
  useEffect(() => setShown(stage === 'reveal'), [stage]);
  return (
    <section className={`imp-role ${role.impostor ? 'is-impostor' : ''} ${shown ? 'is-shown' : ''}`} aria-live="polite">
      {shown ? (
        role.impostor ? (
          <div>
            <strong className="imp-role__big">Sos el impostor</strong>
            <span>
              {role.category ? `La categoría es ${role.category}. ` : ''}
              {role.partners?.length ? `Tu compañero es ${role.partners.map(name).join(' y ')}. ` : ''}
              Disimulá y tratá de descubrir la palabra.
            </span>
          </div>
        ) : (
          <div>
            <span>Tu palabra es</span>
            <strong className="imp-role__big">{role.word}</strong>
            <span>Categoría: {role.category}</span>
          </div>
        )
      ) : (
        <span className="imp-role__hidden">Tu rol está tapado para que nadie lo vea.</span>
      )}
      <Button size="sm" onClick={() => setShown(!shown)}>
        {shown ? 'Tapar' : 'Ver mi rol'}
      </Button>
    </section>
  );
}

function ClueBoard({ view, by, canClue, send }) {
  const [text, setText] = useState('');
  const submit = () => {
    const t = text.trim();
    if (!t) return;
    send(ACTIONS.CLUE, { text: t });
    setText('');
  };
  const turns = Array.from({ length: view.turns }, (_, i) => i + 1);
  return (
    <div className="imp-clues">
      {turns.map((t) => {
        const list = view.clues.filter((c) => c.turn === t);
        if (!list.length && t > view.turn) return null;
        return (
          <div key={t} className="imp-clues__turn">
            <span className="imp-sub">Vuelta {t}</span>
            <ul>
              {list.map((c) => (
                <li key={`${c.playerId}-${c.turn}`} style={{ '--c': paletteHex(by[c.playerId]?.colorId) }}>
                  <span className="imp-clues__who">{by[c.playerId]?.name}</span>
                  <span className="imp-clues__word">{c.text}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {canClue && (
        <form
          className="imp-input"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <input autoFocus maxLength={24} placeholder="Una sola palabra" value={text} onChange={(e) => setText(e.target.value.replace(/\s/g, ''))} aria-label="Tu palabra clave" />
          <Button variant="primary" type="submit" disabled={!text.trim()}>
            Decir
          </Button>
        </form>
      )}
    </div>
  );
}

const SIZE = 1000;
const toPath = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');

function DrawBoard({ view, by, canDraw, send }) {
  const svg = useRef(null);
  const [pending, setPending] = useState(null); // trazo terminado sin enviar
  const [live, setLive] = useState(null); // trazo en curso
  const drawingRef = useRef(false);
  const meColor = paletteHex(by[view.me]?.colorId);

  useEffect(() => {
    setPending(null);
    setLive(null);
  }, [view.strokes.length, view.stage]);

  const point = (e) => {
    const r = svg.current.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * SIZE), Math.round(((e.clientY - r.top) / r.height) * SIZE)];
  };
  const down = (e) => {
    if (!canDraw || pending) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    setLive([point(e)]);
  };
  const move = (e) => {
    if (!drawingRef.current) return;
    const p = point(e);
    setLive((pts) => {
      const last = pts[pts.length - 1];
      if (pts.length >= 600 || Math.hypot(p[0] - last[0], p[1] - last[1]) < 4) return pts;
      return [...pts, p];
    });
  };
  const up = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    setLive((pts) => {
      if (pts && pts.length >= 2) setPending(pts);
      return null;
    });
  };

  return (
    <div className="imp-draw">
      <svg
        ref={svg}
        className={`imp-canvas ${canDraw && !pending ? 'is-active' : ''}`}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        role="img"
        aria-label={`Dibujo con ${view.strokes.length} trazos`}
      >
        <rect width={SIZE} height={SIZE} fill="#fbf6e8" />
        {view.strokes.map((s, i) => (
          <path key={i} d={toPath(s.points)} stroke={paletteHex(by[s.playerId]?.colorId)} />
        ))}
        {(pending || live) && <path d={toPath(pending || live)} stroke={meColor} className="is-mine" />}
      </svg>
      {canDraw && (
        <div className="imp-draw__bar">
          {pending ? (
            <>
              <Button onClick={() => setPending(null)}>Borrar y repetir</Button>
              <Button variant="primary" onClick={() => send(ACTIONS.STROKE, { points: pending })}>
                Listo, pasar el turno
              </Button>
            </>
          ) : (
            <span className="imp-sub">Hacé un solo trazo sin levantar el dedo o el mouse.</span>
          )}
        </div>
      )}
      <ul className="imp-legend">
        {view.players
          .filter((p) => !p.left)
          .map((p) => (
            <li key={p.id}>
              <span style={{ background: paletteHex(p.colorId) }} />
              {p.name}
            </li>
          ))}
      </ul>
    </div>
  );
}

function VotePanel({ view, name, send, canVote }) {
  const targets = view.players.filter((p) => !p.left && p.id !== view.me);
  const missing = view.players.filter((p) => !p.left).length - view.voted.length;
  return (
    <section className="imp-stage paper">
      <h2>¿Quién es el impostor?</h2>
      {canVote ? (
        <div className="imp-vote">
          {targets.map((p) => (
            <button key={p.id} type="button" onClick={() => send(ACTIONS.VOTE, { target: p.id })}>
              <span className="cafe-chip cafe-chip--sm" style={{ '--chip': paletteHex(p.colorId) }}>
                {p.name[0].toUpperCase()}
              </span>
              {p.name}
            </button>
          ))}
        </div>
      ) : (
        <p>
          {view.myVote ? `Votaste a ${name(view.myVote)}. ` : ''}
          Faltan {missing} {missing === 1 ? 'voto' : 'votos'}. Los votos se muestran cuando vota el último.
        </p>
      )}
    </section>
  );
}

function GuessPanel({ view, name, send, canGuess }) {
  const [text, setText] = useState('');
  return (
    <section className="imp-stage paper">
      <h2>{canGuess ? '¡Te atraparon! Última oportunidad' : `Atraparon a ${name(view.expelled)}`}</h2>
      {canGuess ? (
        <form
          className="imp-input"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) send(ACTIONS.GUESS, { text: text.trim() });
          }}
        >
          <input autoFocus maxLength={40} placeholder="¿Cuál era la palabra?" value={text} onChange={(e) => setText(e.target.value)} aria-label="Tu adivinanza" />
          <Button variant="primary" type="submit" disabled={!text.trim()}>
            Adivinar
          </Button>
        </form>
      ) : (
        <p>Era el impostor. Si adivina la palabra, se salva.</p>
      )}
    </section>
  );
}

function ResultPanel({ view, name, send, canNext }) {
  const r = view.result;
  const imp = r.impostors.map(name).join(' y ');
  const last = view.round >= view.rounds;
  return (
    <section className={`imp-stage imp-result paper ${r.impostorsWin ? 'is-impostor' : ''}`}>
      <h2>{OUTCOME[r.outcome](r.outcome === 'guessed' ? name(r.expelled) : imp, r.impostors.length > 1)}</h2>
      <p className="imp-result__word">
        La palabra era <strong>{r.word}</strong>
      </p>
      <p>
        {r.impostors.length > 1 ? 'Los impostores eran' : 'El impostor era'} <strong>{imp}</strong>.{r.guess ? ` Intentó con «${r.guess}».` : ''}{' '}
        {r.outcome === 'void' ? 'Nadie suma puntos.' : r.impostorsWin ? `${r.impostors.length > 1 ? 'Suman' : 'Suma'} 2 puntos.` : 'Los demás suman 1 punto cada uno.'}
      </p>
      {view.votes && Object.keys(view.votes).length > 0 && (
        <ul className="imp-votes">
          {Object.entries(view.votes).map(([v, t]) => (
            <li key={v}>
              {name(v)} votó a {name(t)}
            </li>
          ))}
        </ul>
      )}
      {canNext && (
        <Button variant="primary" size="lg" onClick={() => send(ACTIONS.NEXT_ROUND)}>
          {last ? 'Ver el resultado final' : 'Siguiente ronda'}
        </Button>
      )}
    </section>
  );
}

function FinalPanel({ view, onNextRound, nextRoundLabel }) {
  const ranking = [...view.players].sort((a, b) => b.score - a.score);
  const names = view.winners.map((id) => view.players.find((p) => p.id === id)?.name);
  return (
    <section className="imp-stage imp-final paper">
      <h2>{view.winners.includes(view.me) ? '¡Ganaste!' : `${names.length > 1 ? 'Empatan' : 'Gana'} ${names.join(' y ')}`}</h2>
      <ol className="imp-ranking">
        {ranking.map((p) => (
          <li key={p.id}>
            <Avatar player={p} size="sm" />
            <span>{p.name}</span>
            <strong>{p.score}</strong>
          </li>
        ))}
      </ol>
      {view.history.length > 0 && (
        <p className="imp-sub">Palabras: {view.history.map((h) => h.word).join(', ')}.</p>
      )}
      {onNextRound && (
        <Button variant="primary" size="lg" onClick={onNextRound}>
          {nextRoundLabel}
        </Button>
      )}
    </section>
  );
}
