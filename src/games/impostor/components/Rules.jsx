import { makeRules } from '../../../shared/kit/RulesModal.jsx';

export default makeRules({
  title: 'Reglamento del Impostor',
  source: 'Juego de fiesta popular de deducción social, en dos modos. Palabras y reglas de puntaje propias de BoardHub. Detalle en docs/reglas/impostor/ESPECIFICACION.md.',
  sections: [
    ['Objetivo', 'Todos reciben la misma palabra secreta, menos el impostor. Los demás tienen que descubrir quién es; el impostor tiene que pasar desapercibido o adivinar la palabra.'],
    ['Preparación', 'Cada uno mira su rol en secreto. El impostor ve «Sos el impostor» y, si la opción está activa, la categoría de la palabra. Con dos impostores, cada uno sabe quién es el otro. Cuando todos vieron su rol, empiezan los turnos.'],
    ['Modo palabras', ['Por turnos, cada uno escribe una sola palabra relacionada con la secreta. No vale decir la palabra secreta ni repetir una que ya se dijo en la ronda.', 'Hay que dar pistas que muestren que sabés la palabra sin regalársela al impostor.', 'Se dan tantas vueltas como diga la opción «Vueltas por ronda».']],
    ['Modo dibujo', ['Entre todos dibujan la palabra secreta en un mismo papel. En su turno, cada uno hace un solo trazo, sin levantar el dedo o el mouse, con su color.', 'Antes de pasar el turno se puede borrar el trazo y repetirlo.', 'El impostor tiene que dibujar algo que encaje sin saber qué es.']],
    ['Votación', 'Al terminar las vueltas, todos votan en secreto a quién creen el impostor. Los votos se muestran cuando vota el último. El más votado queda expulsado; si hay empate, no sale nadie.'],
    ['Adivinanza', 'Si expulsan a un impostor, tiene una última oportunidad: escribir la palabra secreta. No importan las mayúsculas ni las tildes.'],
    ['Puntos', ['Atrapan al impostor y no adivina: cada uno de los demás suma 1 punto.', 'El impostor adivina, expulsan a un inocente o hay empate: cada impostor suma 2 puntos.', 'Si un impostor abandona, la ronda se anula y nadie suma.', 'Después de las rondas elegidas gana quien tenga más puntos; puede haber empate.']],
  ],
});
