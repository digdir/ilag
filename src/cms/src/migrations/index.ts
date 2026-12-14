import * as migration_20261209_114702_initial from './20261209_114702_initial';
import * as migration_20261214_084806_front_page_entry_cards from './20261214_084806_front_page_entry_cards';

export const migrations = [
  {
    up: migration_20261209_114702_initial.up,
    down: migration_20261209_114702_initial.down,
    name: '20261209_114702_initial',
  },
  {
    up: migration_20261214_084806_front_page_entry_cards.up,
    down: migration_20261214_084806_front_page_entry_cards.down,
    name: '20261214_084806_front_page_entry_cards'
  },
];
