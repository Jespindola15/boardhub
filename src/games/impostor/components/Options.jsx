import { CATEGORIES } from '../data/words.js';
import { validateOptions } from '../engine/index.js';

/** Opciones de la mesa del Impostor. */
export default function ImpostorOptions({ options, onChange, disabled }) {
  const o = validateOptions(options);
  const set = (patch) => onChange({ ...o, ...patch });
  return (
    <fieldset className="kit-options" disabled={disabled}>
      <label>
        Modo
        <select value={o.mode} onChange={(e) => set({ mode: e.target.value })}>
          <option value="palabras">Palabras: cada uno dice una palabra clave (3 a 10)</option>
          <option value="dibujo">Dibujo: cada uno hace un trazo del dibujo (3 a 8)</option>
        </select>
      </label>
      <label>
        Rondas
        <select value={o.rounds} onChange={(e) => set({ rounds: Number(e.target.value) })}>
          {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label>
        Vueltas por ronda
        <select value={o.turns} onChange={(e) => set({ turns: Number(e.target.value) })}>
          {[1, 2, 3].map((n) => (
            <option key={n} value={n}>
              {n === 1 ? '1 (cada uno, una vez)' : `${n}`}
            </option>
          ))}
        </select>
      </label>
      <label>
        Impostores
        <select value={o.impostors} onChange={(e) => set({ impostors: Number(e.target.value) })}>
          <option value={1}>1</option>
          <option value={2}>2 (desde 7 jugadores)</option>
        </select>
      </label>
      <label>
        Categoría
        <select value={o.category} onChange={(e) => set({ category: e.target.value })}>
          <option value="mezcla">Todas mezcladas</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        <input type="checkbox" checked={o.hint} onChange={(e) => set({ hint: e.target.checked })} /> El impostor sabe la categoría
      </label>
    </fieldset>
  );
}
