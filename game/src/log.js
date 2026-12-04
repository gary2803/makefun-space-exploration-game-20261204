// Discovery log: every scan writes one dated entry. The four Meridian Fleet
// ships tell the sector's story, one fragment each, in scan order.
export const STORY_TEXT = {
  'MERIDIAN DAWN': 'Her log ends mid-sentence: "the signal is not a beacon. It is a—"',
  'MERIDIAN HOPE': 'Escape pods launched, all of them — toward the green world, not away from it.',
  'MERIDIAN VIGIL': 'She kept station for 41 days, broadcasting the same warning on loop.',
  'MERIDIAN LARK': 'A child\u2019s drawing is taped to the helm: a green planet, a small ship, the words HOME?',
};

const WRECK_LINES = [
  'Hull plates stamped MERIDIAN FLEET. Salvage intact.',
  'Escape pod bay is empty. The log ends mid-sentence.',
  'Her reactor is cold, but her cargo holds are full.',
  'Scorch marks on the hull — she was running from something.',
];

const ANOMALY_LINES = [
  'The readings fold back on themselves. The needle points everywhere at once.',
  'A signal with no source, repeating your own ping back at you.',
  'Cold light, no heat. The instruments disagree about what it is.',
  'It hums in a key no instrument can name.',
];

export function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

// The log entry a scan of this signal writes.
export function entryFor(sig) {
  switch (sig.type) {
    case 'wreck':
      return { title: 'WRECK — ' + sig.name, text: WRECK_LINES[sig.id % WRECK_LINES.length] };
    case 'anomaly':
      return { title: 'ANOMALY — ' + sig.name, text: ANOMALY_LINES[sig.id % ANOMALY_LINES.length] };
    case 'cache':
      return { title: 'SUPPLY CACHE', text: 'Supply cache, seals unbroken. Someone meant to come back for this.' };
    case 'beacon':
      return { title: 'BEACON — ' + sig.name, text: 'Old survey beacon, still singing. Pings +2, fuel full.' };
    case 'story':
      return { title: 'MERIDIAN FLEET — ' + sig.name, text: STORY_TEXT[sig.name] || 'A Meridian Fleet hull, silent.' };
    case 'planet':
      return { title: 'AURELIA — CLASS-M OCEAN WORLD', text: 'Breathable air. Liquid water. Green continents. This is the world the fleet died looking for.' };
    default:
      return { title: sig.name, text: '' };
  }
}

export function addEntry(game, time, title, text) {
  game.log.unshift({ time, title, text });
  if (game.log.length > 14) game.log.pop();
}

export function pushLog(game, title, text) {
  addEntry(game, fmtTime(game.time), title, text);
}
