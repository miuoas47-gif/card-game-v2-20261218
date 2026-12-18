// The Lanternfall card pool: twenty original cards across four clans.
// Creatures carry cost / attack / health and up to one keyword; several have an
// on-play gift (deal, draw, heal or bless) so sequencing a hand is a decision.
// Spells are the timing tools: burn, removal, a board sweep, card draw, a buff.

export const CARDS = {
  // Ember ▲ — fast, hot, fragile.
  cinder_imp:   { name: 'Cinder Imp',   clan: 'ember', cost: 1, type: 'creature', atk: 2, hp: 1, kw: ['swift'], art: 'imp',    text: 'Swift' },
  ash_hound:    { name: 'Ash Hound',    clan: 'ember', cost: 2, type: 'creature', atk: 3, hp: 2, kw: [],        art: 'hound',  text: 'Smells fear and toast.' },
  forge_brute:  { name: 'Forge Brute',  clan: 'ember', cost: 3, type: 'creature', atk: 3, hp: 4, kw: ['aegis'], art: 'brute',  text: 'Aegis' },
  ember_saint:  { name: 'Ember Saint',  clan: 'ember', cost: 4, type: 'creature', atk: 4, hp: 4, kw: [],        art: 'saint',  text: 'On play: burn enemy hero 1.', onPlay: { kind: 'burnHero', n: 1 } },
  pyre_drake:   { name: 'Pyre Drake',   clan: 'ember', cost: 5, type: 'creature', atk: 6, hp: 5, kw: [],        art: 'drake',  text: 'The sky remembers fire.' },
  // Tide ● — patient, deep, hard to drown.
  puddle_sprite:{ name: 'Puddle Sprite',clan: 'tide',  cost: 1, type: 'creature', atk: 1, hp: 3, kw: [],        art: 'sprite', text: 'Small water, long memory.' },
  tidecaller:   { name: 'Tidecaller',   clan: 'tide',  cost: 2, type: 'creature', atk: 2, hp: 3, kw: [],        art: 'caller', text: 'On play: draw a card.', onPlay: { kind: 'draw', n: 1 } },
  reef_guard:   { name: 'Reef Guard',   clan: 'tide',  cost: 3, type: 'creature', atk: 2, hp: 6, kw: ['aegis'], art: 'reef',   text: 'Aegis' },
  wave_serpent: { name: 'Wave Serpent', clan: 'tide',  cost: 4, type: 'creature', atk: 5, hp: 4, kw: ['swift'], art: 'serpent',text: 'Swift' },
  deep_leviathan:{ name: 'Deep Leviathan', clan: 'tide', cost: 6, type: 'creature', atk: 7, hp: 7, kw: [],      art: 'leviathan', text: 'It was old before the lanterns.' },
  // Thorn ✦ — roots, venom and slow healing.
  seedling:     { name: 'Lantern Seed', clan: 'thorn', cost: 1, type: 'creature', atk: 1, hp: 2, kw: [],    art: 'seedling', text: 'On play: heal hero 2.', onPlay: { kind: 'healHero', n: 2 } },
  briar_wolf:   { name: 'Briar Wolf',   clan: 'thorn', cost: 2, type: 'creature', atk: 2, hp: 3, kw: ['venom'], art: 'wolf',   text: 'Venom' },
  spore_witch:  { name: 'Spore Witch',  clan: 'thorn', cost: 3, type: 'creature', atk: 3, hp: 3, kw: [],        art: 'witch',  text: 'On play: bless a mate +1/+1.', onPlay: { kind: 'blessMate', n: 1 } },
  grove_warden: { name: 'Grove Warden', clan: 'thorn', cost: 4, type: 'creature', atk: 3, hp: 5, kw: ['leech'], art: 'warden', text: 'Leech' },
  thorn_titan:  { name: 'Thorn Titan',  clan: 'thorn', cost: 5, type: 'creature', atk: 5, hp: 7, kw: ['aegis'], art: 'titan',  text: 'Aegis' },
  // Gloom ◆ — the Keeper's favourites: shades, pacts and teeth.
  shade:        { name: 'Hollow Shade', clan: 'gloom', cost: 1, type: 'creature', atk: 2, hp: 1, kw: ['venom'], art: 'shade',  text: 'Venom' },
  dusk_acolyte: { name: 'Dusk Acolyte', clan: 'gloom', cost: 2, type: 'creature', atk: 2, hp: 2, kw: [],        art: 'acolyte',text: 'On play: burn enemy hero 1.', onPlay: { kind: 'burnHero', n: 1 } },
  void_oracle:  { name: 'Void Oracle',  clan: 'gloom', cost: 3, type: 'creature', atk: 2, hp: 4, kw: [],        art: 'oracle', text: 'On play: draw a card.', onPlay: { kind: 'draw', n: 1 } },
  grave_knight: { name: 'Grave Knight', clan: 'gloom', cost: 4, type: 'creature', atk: 4, hp: 5, kw: ['leech'], art: 'knight', text: 'Leech' },
  night_terror: { name: 'Night Terror', clan: 'gloom', cost: 5, type: 'creature', atk: 6, hp: 4, kw: ['swift'], art: 'terror', text: 'Swift' },
  // Spells — one per clan plus two lantern tricks.
  spark_shot:   { name: 'Spark Shot',   clan: 'ember', cost: 1, type: 'spell', art: 'spark',  text: 'Deal 2 damage to any creature or hero.', spell: { kind: 'damageAny', n: 2 } },
  second_wind:  { name: 'Second Wind',  clan: 'tide',  cost: 2, type: 'spell', art: 'wind',   text: 'Draw a card. Heal your hero 3.', spell: { kind: 'drawHeal', draw: 1, heal: 3 } },
  thorn_snare:  { name: 'Thorn Snare',  clan: 'thorn', cost: 2, type: 'spell', art: 'snare',  text: 'Deal 3 damage to a creature.', spell: { kind: 'damageCreature', n: 3 } },
  gloom_pact:   { name: 'Gloom Pact',   clan: 'gloom', cost: 2, type: 'spell', art: 'pact',   text: 'Deal 4 to a creature. Your hero takes 2.', spell: { kind: 'pact', n: 4, self: 2 } },
  ember_nova:   { name: 'Ember Nova',   clan: 'ember', cost: 3, type: 'spell', art: 'nova',   text: 'Deal 2 damage to ALL enemy creatures.', spell: { kind: 'nova', n: 2 } },
  lantern_blessing: { name: 'Lantern Blessing', clan: 'tide', cost: 1, type: 'spell', art: 'blessing', text: 'Give a creature +2/+2, or heal a hero 5.', spell: { kind: 'blessing', buff: 2, heal: 5 } },
};

// Your deck leans Tide/Thorn with Ember teeth; the Keeper leans Gloom/Ember.
// Both are 24 cards: 18 creatures, 6 spells, a curve from 1 to 6.
export const PLAYER_DECK = [
  'cinder_imp', 'cinder_imp', 'ash_hound', 'ash_hound', 'forge_brute', 'ember_saint', 'pyre_drake',
  'puddle_sprite', 'puddle_sprite', 'tidecaller', 'tidecaller', 'reef_guard', 'wave_serpent', 'deep_leviathan',
  'seedling', 'briar_wolf', 'briar_wolf', 'spore_witch', 'grove_warden', 'thorn_titan',
  'spark_shot', 'second_wind', 'thorn_snare', 'lantern_blessing',
];
export const KEEPER_DECK = [
  'shade', 'shade', 'dusk_acolyte', 'dusk_acolyte', 'void_oracle', 'grave_knight', 'grave_knight', 'night_terror',
  'cinder_imp', 'ash_hound', 'ash_hound', 'forge_brute', 'ember_saint', 'pyre_drake',
  'briar_wolf', 'spore_witch', 'grove_warden', 'wave_serpent',
  'spark_shot', 'gloom_pact', 'gloom_pact', 'thorn_snare', 'ember_nova', 'second_wind',
];

export function cardDef(id) { return CARDS[id]; }
export function isCreature(id) { return CARDS[id].type === 'creature'; }
