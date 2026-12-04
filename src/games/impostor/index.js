import { createElement } from 'react';
import GameShell from '../../shared/kit/GameShell.jsx';
import Table from './components/Table.jsx';
import Rules from './components/Rules.jsx';
import Options from './components/Options.jsx';
import * as engine from './engine/index.js';

export default function ImpostorScreen({ manifest }) {
  return createElement(GameShell, {
    manifest,
    slug: 'impostor',
    accent: '#e2483d',
    logo: 'EL IMPOSTOR',
    intro: 'Todos saben la palabra menos uno. Den pistas o dibujen por turnos y descubran quién está disimulando. De 3 a 10 jugadores.',
    engine,
    Table,
    Rules,
    Options,
    defaultOptions: engine.validateOptions({}),
    checkPlayers: engine.checkPlayers,
  });
}
