/**
 * Banco de palabras del Impostor: cosas concretas, fáciles de describir y de dibujar.
 * Una palabra por entrada (sin espacios), para que la adivinanza del impostor sea clara.
 */
export const CATEGORIES = [
  { id: 'animales', name: 'Animales', words: ['perro', 'gato', 'caballo', 'vaca', 'jirafa', 'elefante', 'tortuga', 'pingüino', 'conejo', 'león', 'mono', 'serpiente', 'pulpo', 'tiburón', 'ballena', 'mariposa', 'araña', 'búho', 'cocodrilo', 'oveja'] },
  { id: 'comida', name: 'Comida', words: ['pizza', 'empanada', 'asado', 'helado', 'banana', 'manzana', 'hamburguesa', 'milanesa', 'torta', 'sandía', 'queso', 'huevo', 'pan', 'sushi', 'pochoclo', 'alfajor', 'medialuna', 'zanahoria', 'tomate', 'chocolate'] },
  { id: 'casa', name: 'Cosas de la casa', words: ['heladera', 'cama', 'lámpara', 'sillón', 'escoba', 'reloj', 'espejo', 'tijera', 'paraguas', 'televisor', 'ventilador', 'inodoro', 'pava', 'mate', 'llave', 'almohada', 'cuchara', 'escalera', 'ducha', 'mesa'] },
  { id: 'lugares', name: 'Lugares', words: ['playa', 'escuela', 'hospital', 'cine', 'aeropuerto', 'estadio', 'biblioteca', 'supermercado', 'circo', 'castillo', 'zoológico', 'iglesia', 'farmacia', 'gimnasio', 'museo', 'puerto', 'granja', 'montaña', 'desierto', 'plaza'] },
  { id: 'profesiones', name: 'Profesiones', words: ['bombero', 'médico', 'cocinero', 'policía', 'maestra', 'astronauta', 'pirata', 'payaso', 'mecánico', 'peluquero', 'pintor', 'jardinero', 'piloto', 'dentista', 'cartero', 'carpintero', 'veterinaria', 'futbolista', 'mago', 'detective'] },
  { id: 'deportes', name: 'Deportes', words: ['fútbol', 'tenis', 'básquet', 'natación', 'boxeo', 'rugby', 'golf', 'esquí', 'surf', 'ciclismo', 'vóley', 'hockey', 'ajedrez', 'karate', 'atletismo', 'bowling', 'patinaje', 'polo', 'pesca', 'escalada'] },
  { id: 'transporte', name: 'Transporte', words: ['avión', 'barco', 'tren', 'colectivo', 'bicicleta', 'moto', 'helicóptero', 'submarino', 'cohete', 'taxi', 'tractor', 'camión', 'ambulancia', 'grúa', 'velero', 'monopatín', 'subte', 'carruaje', 'canoa', 'trineo'] },
  { id: 'naturaleza', name: 'Naturaleza', words: ['sol', 'luna', 'nube', 'lluvia', 'volcán', 'árbol', 'flor', 'río', 'cascada', 'arcoíris', 'rayo', 'nieve', 'estrella', 'cactus', 'hoja', 'piedra', 'isla', 'ola', 'bosque', 'tornado'] },
  { id: 'objetos', name: 'Objetos', words: ['guitarra', 'anteojos', 'zapatilla', 'sombrero', 'mochila', 'celular', 'pelota', 'vela', 'cámara', 'auriculares', 'martillo', 'lápiz', 'regalo', 'corona', 'globo', 'llavero', 'brújula', 'linterna', 'candado', 'campana'] },
];

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
