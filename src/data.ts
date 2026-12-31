import raw from './data/exercises.txt?raw';
import loads from './data/load.txt?raw';
import img from './data/img.json';
import type { Exercise, Kind, ModeId, Template, TplItem } from './types';

export const GROUPS = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Abs', 'Cardio'];
export const EQUIPS = ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Bodyweight', 'Kettlebell', 'Other'];
export const ATLAS = img;
export const PORTRAIT = new Set(img.portrait);

export const BUILTIN: Exercise[] = raw.split('\n').filter(l => l.trim() && l[0] !== '#').map((l, i) => {
  const [id, , name, alias, group, sec, equip, kind, steps, warn] = l.trim().split('|');
  return { id, name, alias, group, sec: sec ? sec.split(', ') : [], equip, kind: kind as Kind, steps: steps.split(';'), warn, thumb: i };
});
const LOAD = new Map(loads.split('\n').filter(l => l.trim() && l[0] !== '#').map(l => {
  const [id, v] = l.split(':'); return [id, Object.fromEntries(v.trim().split(' ').map(x => [x.slice(0, 2), +x[2]])) as Record<string, number>] as const;
}));
/** Hareketin alt kas bölgelerine yükü: kod → 1–5 */
export const loadOf = (ex: Exercise): Record<string, number> => LOAD.get(ex.id) ?? LOAD.get(`@${ex.group}`) ?? {};

export const MODES: { id: ModeId; name: string; text: string }[] = [
  { id: 'std', name: 'Standard', text: 'Your own plan, exactly as you wrote it.' },
  { id: 'fail', name: 'Failure', text: 'Fewer sets. The last one goes until you can’t move it.' },
  { id: 'vol', name: 'Volume', text: 'More sets, a little lighter, for muscle size.' },
  { id: 'str', name: 'Strength', text: 'Heavy weight, few reps, long rests.' },
  { id: 'light', name: 'Light', text: 'Take it easy, so you recover.' },
];
export const modeName = (m: ModeId) => MODES.find(x => x.id === m)?.name ?? 'Standard';

/** Tek antrenmanda toplam işi az olan küçük kaslar: başka hareketlerde de çalışırlar */
export const SMALL = new Set(['Biceps', 'Triceps', 'Calves', 'Abs']);
/** Bölgeye göre kısa rehber. Sayıların dayanağı SOURCES. */
export function guide(mode: ModeId, group: string): [string, string][] {
  const s = SMALL.has(group), heavy = ['Quads', 'Hamstrings', 'Glutes', 'Back'].includes(group);
  switch (mode) {
    case 'std': return [['Warm-up', '1–2 lighter sets of your first exercise'], ['Amount', s ? '1–2 exercises, 3–6 sets' : '2–3 exercises, 6–10 sets'], ['Effort', 'Stop with 1–3 reps left'], ['Rest', s ? '60–90 sec' : '2–3 min on big lifts, 60–90 sec on small ones']];
    case 'fail': return [['Warm-up', '2 sets of 6 first, at 40% and 80% of your weight'], ['Amount', s ? '1–2 exercises, up to 3 sets each' : '2–3 exercises, up to 3 sets each'], ['Effort', 'Last set to failure, the others 1–2 reps short'], ['Rest', '2–3 min'], ['Safety', heavy ? 'Heavy squats, rows and deadlifts stop 1 rep short' : group === 'Chest' ? 'Bench with a spotter or safety pins' : 'Stop when your form breaks']];
    case 'vol': return [['Warm-up', '2 sets of 6 first, at 40% and 80% of your weight'], ['Amount', s ? '2–3 exercises, 6–9 sets' : '3 exercises, 9–11 sets'], ['Reps', '2–4 more than your usual'], ['Effort', 'Stop with 1–3 reps left'], ['Rest', '60–90 sec or more']];
    case 'str': return [['Warm-up', '2 sets of 6 first, at 40% and 80% of your weight'], ['Amount', s ? 'Works best on big lifts. Small exercises stay as planned' : '1–2 big lifts, 3–4 sets of 3–5 reps'], ['Weight', 'About 80% of your max or more'], ['Effort', '1–2 reps left, not to failure'], ['Rest', '3 min or more']];
    case 'light': return [['Amount', 'Same exercises, about half the sets'], ['Weight', '20% lighter than usual'], ['Effort', '4 or more reps left'], ['When', 'Often every 4–8 weeks, or when you feel run down']];
  }
}
export const SOURCES: { what: string; from: string; url: string }[] = [
  { what: 'About 10 sets per muscle a week for size. For strength, 2–3 sets per exercise at 80% of your max or more. Training to failure isn’t required.', from: 'American College of Sports Medicine, 2026', url: 'https://acsm.org/resistance-training-guidelines-update-2026/' },
  { what: '12–20 sets per muscle a week works well for trained young men.', from: 'Baz-Valle and others, 2022', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8884877' },
  { what: 'In a single session, extra sets show little clear benefit for size past about 11, counting indirect sets as half. Preprint.', from: 'Remmert and others, 2025', url: 'https://sportrxiv.org/index.php/server/preprint/view/537' },
  { what: 'Muscle growth tends to rise as sets end closer to failure. Strength follows a different pattern.', from: 'Robinson and others, 2024', url: 'https://rke.abertay.ac.uk/en/publications/exploring-the-dose-response-relationship-between-estimated-resist/' },
  { what: 'Resting longer than 60 seconds may help growth slightly. Little difference was seen past 90.', from: 'Singer and others, 2024', url: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11349676/' },
  { what: 'Two warm-up sets of 6, at 40% and 80% of the training weight, worked best before bench press.', from: 'Ribeiro and others, 2020', url: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7558980/' },
  { what: 'Warming up with the exercise itself is enough when time is short.', from: 'Iversen and others, 2021', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8449772' },
  { what: 'Coaches agree that easier periods cut sets and effort to clear fatigue.', from: 'Bell and others, 2023', url: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10511399/' },
];

const T = (id: string, name: string, items: string): Template => ({
  id, name, items: items.trim().split(/\s+/).map((s, i): TplItem => {
    const [ex, sets, reps, rest] = s.split(':'); const [lo, hi] = reps.split('-').map(Number);
    return { id: `${id}-${i}`, ex, sets: +sets, lo, hi: hi || lo, rest: +rest };
  }),
});
export const GALLERY: Template[] = [
  T('push', 'Push', 'bench-press:4:6-8:150 incline-db-press:3:8-10:120 db-shoulder-press:3:8-10:120 lateral-raise:4:12-15:60 rope-pushdown:3:10-12:75 overhead-rope-extension:3:10-12:75'),
  T('pull', 'Pull', 'lat-pulldown:4:8-10:120 barbell-row:3:6-8:150 seated-row:3:8-10:120 face-pull:3:12-15:60 ez-curl:3:8-10:75 hammer-curl:3:10-12:75'),
  T('legs', 'Legs', 'squat:4:6-8:180 leg-press:3:10-12:120 leg-extension:3:12-15:75 romanian-deadlift:3:8-10:150 lying-leg-curl:3:10-12:90 standing-calf-raise:4:12-15:60'),
  T('upper', 'Upper Body', 'bench-press:4:6-8:150 barbell-row:4:6-8:150 db-shoulder-press:3:8-10:120 lat-pulldown:3:8-10:120 lateral-raise:3:12-15:60 cable-curl:3:10-12:75 triceps-pushdown:3:10-12:75'),
  T('lower', 'Lower Body', 'squat:4:6-8:180 romanian-deadlift:3:8-10:150 bulgarian-split-squat:3:8-10:120 seated-leg-curl:3:10-12:90 seated-calf-raise:4:12-15:60 cable-crunch:3:12-15:60'),
  T('full-a', 'Full Body A', 'squat:3:6-8:180 bench-press:3:6-8:150 barbell-row:3:8-10:120 lateral-raise:3:12-15:60 plank:3:45:60'),
  T('full-b', 'Full Body B', 'deadlift:3:5-6:180 overhead-press:3:6-8:150 lat-pulldown:3:8-10:120 leg-press:3:10-12:120 hanging-leg-raise:3:10-15:60'),
  T('arms', 'Arm Day', 'close-grip-bench:3:6-8:120 ez-curl:3:8-10:90 rope-pushdown:3:10-12:75 incline-curl:3:10-12:75 overhead-rope-extension:3:12-15:60 hammer-curl:3:12-15:60'),
  T('glutes', 'Glute Focus', 'hip-thrust:4:8-10:150 romanian-deadlift:3:8-10:150 bulgarian-split-squat:3:8-10:120 cable-kickback:3:12-15:60 hip-abduction:3:15-20:60'),
  T('home', 'At Home, No Equipment', 'push-up:4:10-20:75 bodyweight-squat:4:15-25:60 single-leg-bridge:3:12-15:60 bench-dip:3:10-15:60 mountain-climber:3:40:45 plank:3:45:45'),
];
export const STARTERS = ['push', 'pull', 'legs'];
