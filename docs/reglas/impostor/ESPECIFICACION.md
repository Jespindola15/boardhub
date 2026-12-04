# El Impostor — Especificación

Juego de fiesta popular de deducción social, sin dueño ni reglamento oficial único. Esta especificación fija **las reglas de BoardHub**: los puntos, el empate y el manejo de abandonos son decisiones propias y están marcados como tales. Motor: `src/games/impostor/engine/index.js`. Pruebas: `tests/impostor.engine.test.js` y `tests/impostor.online.test.js`.

## Jugadores y opciones

| Opción | Valores | Por defecto |
|---|---|---|
| Modo | `palabras` (3 a 10 jugadores) · `dibujo` (3 a 8) | `palabras` |
| Rondas | 1 a 10 | 3 |
| Vueltas por ronda | 1 a 3 | 2 |
| Impostores | 1 · 2 (desde 7 jugadores) | 1 |
| Categoría | una de las 9, o todas mezcladas | mezcla |
| El impostor sabe la categoría | sí / no | sí |

Banco de palabras: `src/games/impostor/data/words.js`, 9 categorías de 20 palabras sueltas (180 en total, sin repetidas). Dentro de una partida no se repite la palabra hasta agotar la categoría.

## Ronda

1. **Roles.** Se sortea la palabra y el o los impostores. Cada jugador ve su rol en secreto: la palabra y la categoría, o «Sos el impostor» (con la categoría si la opción está activa). Con dos impostores, cada uno ve quién es el otro. El servidor nunca envía la palabra al impostor.
2. **Confirmación.** Todos confirman que vieron su rol (`ACK_ROLE`); recién entonces empiezan los turnos.
3. **Turnos.** El orden rota en cada ronda (empieza el siguiente jugador). Se dan tantas vueltas como diga la opción.
   - *Palabras* (`CLUE`): una sola palabra, de 1 a 24 caracteres, sin espacios. No vale decir la palabra secreta (ni una que la contenga; sólo se controla a quienes la conocen) ni repetir una palabra ya dicha en la ronda. Las comparaciones ignoran mayúsculas, tildes y signos.
   - *Dibujo* (`STROKE`): un solo trazo continuo por turno, de 2 a 600 puntos, en coordenadas 0–1000 (se redondean y se limitan al lienzo). Cada jugador dibuja con su color. Antes de enviarlo se puede borrar y repetir (sólo en la pantalla de quien dibuja).
4. **Votación** (`VOTE`). Todos votan en secreto a otro jugador; no vale votarse. Los votos se publican cuando vota el último. El más votado queda expulsado. **Empate: no sale nadie** (decisión de BoardHub).
5. **Adivinanza** (`GUESS`). Si el expulsado es impostor, escribe la palabra que cree que era. Acierta si coincide ignorando mayúsculas, tildes y espacios.
6. **Resultado** (`NEXT_ROUND`). Cualquier jugador pasa a la ronda siguiente; después de la última, termina la partida.

## Puntos (decisión de BoardHub)

| Resultado | Puntos |
|---|---|
| Atrapan al impostor y no adivina | +1 a cada uno de los demás |
| El impostor adivina la palabra | +2 a cada impostor |
| Expulsan a un inocente | +2 a cada impostor |
| Empate en la votación | +2 a cada impostor |
| Ronda anulada (se fueron los impostores) | nadie suma |

Gana quien tenga más puntos al final; puede haber empate.

## Abandonos (decisión de BoardHub)

- Si se va quien tenía el turno, sigue el próximo.
- Si se van todos los impostores de la ronda, se anula sin puntos.
- Si se va el impostor atrapado antes de adivinar, cuenta como atrapado.
- Durante la votación se borran el voto de quien se fue y los votos que tenía.
- Con menos de 3 jugadores, termina la partida y gana quien tenga más puntos.

## Partida local

Funciona pasando la compu: entre jugadores aparece la cortina «Le toca a…», así cada uno ve su rol, da su pista o vota sin que lo vean los demás.
