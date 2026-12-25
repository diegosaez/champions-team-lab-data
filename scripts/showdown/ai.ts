// The app's quick battle AI (PokemonChampions/Engine/BattleSim.swift, `candidates`), written for
// Pokémon Showdown's battle state. Showdown plays the exact game rules; this file only decides
// what each side does: same move values, same switching rules, a little randomness.
import { T } from './tables';

export class RNG {
	private s: bigint;
	constructor(seed: number) { this.s = BigInt.asUintN(64, BigInt(Math.floor(seed))); }
	next(): bigint {
		this.s = BigInt.asUintN(64, this.s + 0x9E3779B97F4A7C15n);
		let z = this.s;
		z = BigInt.asUintN(64, (z ^ (z >> 30n)) * 0xBF58476D1CE4E5B9n);
		z = BigInt.asUintN(64, (z ^ (z >> 27n)) * 0x94D049BB133111EBn);
		return z ^ (z >> 31n);
	}
	unit(): number { return Number(this.next() >> 11n) / 9007199254740992; }
	chance(p: number) { return this.unit() < p; }
	int(n: number) { return n <= 1 ? 0 : Number(this.next() % BigInt(n)); }
}

const WEATHER: { [id: string]: string } = {
	sunnyday: 'sun', desolateland: 'sun', raindance: 'rain', primordialsea: 'rain', sandstorm: 'sand', snowscape: 'snow', snow: 'snow', hail: 'snow',
};
const TERRAIN: { [id: string]: string } = {
	grassyterrain: 'grassy', electricterrain: 'electric', psychicterrain: 'psychic', mistyterrain: 'misty',
};
const STAT_IDX = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
const ATE: { [a: string]: string } = { aerilate: 'Flying', pixilate: 'Fairy', refrigerate: 'Ice', galvanize: 'Electric' };
const TYPE_ITEMS: { [i: string]: string } = {
	charcoal: 'Fire', mysticwater: 'Water', miracleseed: 'Grass', magnet: 'Electric', nevermeltice: 'Ice', blackbelt: 'Fighting',
	poisonbarb: 'Poison', softsand: 'Ground', sharpbeak: 'Flying', twistedspoon: 'Psychic', silverpowder: 'Bug', hardstone: 'Rock',
	spelltag: 'Ghost', dragonfang: 'Dragon', blackglasses: 'Dark', metalcoat: 'Steel', silkscarf: 'Normal', fairyfeather: 'Fairy',
};
const RESIST_BERRIES: { [i: string]: string } = {
	occaberry: 'Fire', passhoberry: 'Water', rindoberry: 'Grass', wacanberry: 'Electric', yacheberry: 'Ice', chopleberry: 'Fighting',
	kebiaberry: 'Poison', shucaberry: 'Ground', cobaberry: 'Flying', payapaberry: 'Psychic', tangaberry: 'Bug', chartiberry: 'Rock',
	kasibberry: 'Ghost', habanberry: 'Dragon', colburberry: 'Dark', babiriberry: 'Steel', chilanberry: 'Normal', roseliberry: 'Fairy',
};
const ABILITY_IMMUNE: { [a: string]: string } = {
	levitate: 'Ground', eartheater: 'Ground', flashfire: 'Fire', wellbakedbody: 'Fire', waterabsorb: 'Water', stormdrain: 'Water',
	dryskin: 'Water', voltabsorb: 'Electric', lightningrod: 'Electric', motordrive: 'Electric', sapsipper: 'Grass',
};

/** `mu[side][i][j]`: the app's Team Preview matchup score of team member i against foe member j. */
export interface Ctx { battle: any; rng: RNG; mu?: number[][][] }

function weather(b: any): string | null { return WEATHER[b.field.weather] || null; }
function terrain(b: any): string | null { return TERRAIN[b.field.terrain] || null; }
function trickRoom(b: any): boolean { return !!b.field.pseudoWeather?.trickroom; }
function stageMult(s: number) { return s >= 0 ? (2 + s) / 2 : 2 / (2 - s); }
function types(p: any): string[] { return p.getTypes(); }
function hasType(p: any, t: string) { return types(p).includes(t); }
function ability(p: any): string { return p.ability || ''; }
function item(p: any): string { return p.item || ''; }
function grounded(b: any, p: any) { return !hasType(p, 'Flying') && ability(p) !== 'levitate' && item(p) !== 'airballoon'; }
function hpFrac(p: any) { return Math.max(p.hp, 0) / p.maxhp; }
function stat(p: any, s: string): number { return p.storedStats[s]; }
function moveData(b: any, id: string) { return b.dex.moves.get(id); }
function isDamaging(mv: any) { return mv.category !== 'Status'; }
function isSpread(mv: any) { return mv.target === 'allAdjacentFoes' || mv.target === 'allAdjacent'; }
function alive(side: any): any[] { return side.pokemon.filter((p: any) => !p.fainted); }
function activeMons(side: any): any[] { return side.active.filter((p: any) => p && !p.fainted); }

export function speed(b: any, p: any): number {
	let s = stat(p, 'spe') * stageMult(p.boosts.spe);
	if (item(p) === 'choicescarf') s *= 1.5;
	if (p.status === 'par') s *= 0.5;
	if (p.side.sideConditions.tailwind) s *= 2;
	if (p.volatiles.unburden || (ability(p) === 'unburden' && !p.item && p.itemState?.knockedOff !== true && p.lastItem)) s *= 2;
	const w = weather(b), t = terrain(b), a = ability(p);
	if ((a === 'chlorophyll' && w === 'sun') || (a === 'swiftswim' && w === 'rain') || (a === 'sandrush' && w === 'sand') ||
		(a === 'slushrush' && w === 'snow') || (a === 'surgesurfer' && t === 'electric')) s *= 2;
	return s;
}

function effectiveness(b: any, type: string, d: any): number {
	const a = ability(d);
	if (ABILITY_IMMUNE[a] === type) return 0;
	if (type === 'Ground' && item(d) === 'airballoon') return 0;
	if (!b.dex.getImmunity(type, types(d))) return 0;
	let e = Math.pow(2, b.dex.getEffectiveness(type, types(d)));
	if (a === 'wonderguard' && e <= 1) return 0;
	return e;
}

function movePriority(b: any, p: any, id: string): number {
	const mv = moveData(b, id);
	let pri = mv.priority || 0;
	if (id === 'grassyglide' && terrain(b) === 'grassy' && grounded(b, p)) pri += 1;
	if (ability(p) === 'prankster' && mv.category === 'Status') pri += 1;
	if (ability(p) === 'galewings' && mv.type === 'Flying' && p.hp === p.maxhp) pri += 1;
	if (ability(p) === 'triage' && T.drain[id] !== undefined) pri += 3;
	return pri;
}

function hasSecondary(id: string) { return T.dropTarget[id] !== undefined || T.flinch[id] !== undefined || T.statusHit[id] !== undefined || id === 'fakeout'; }

/** Average damage of one use of a move (same formula as BattleSim.swift `damage`, without the roll). */
export function damage(b: any, a: any, d: any, id: string, spread: boolean): number {
	const mv = moveData(b, id);
	if (!mv.exists || !isDamaging(mv)) return 0;
	let type: string = mv.type;
	let bp: number = mv.basePower || 0;
	let power = 1;
	const w = weather(b), t = terrain(b);
	if (type === 'Normal' && ATE[ability(a)]) { type = ATE[ability(a)]; power *= 1.2; }
	switch (id) {
	case 'weatherball': if (w) { type = { sun: 'Fire', rain: 'Water', sand: 'Rock', snow: 'Ice' }[w]!; bp = 100; } break;
	case 'terrainpulse': if (t && grounded(b, a)) { type = { grassy: 'Grass', psychic: 'Psychic', electric: 'Electric', misty: 'Fairy' }[t]!; bp = 100; } break;
	case 'lowkick': case 'grassknot': { const wt = d.getWeight() / 10; bp = wt < 10 ? 20 : wt < 25 ? 40 : wt < 50 ? 60 : wt < 100 ? 80 : wt < 200 ? 100 : 120; break; }
	case 'heavyslam': case 'heatcrash': { const r = a.getWeight() / Math.max(d.getWeight(), 1); bp = r >= 5 ? 120 : r >= 4 ? 100 : r >= 3 ? 80 : r >= 2 ? 60 : 40; break; }
	case 'seismictoss': case 'nightshade': return effectiveness(b, type, d) === 0 ? 0 : 50;
	case 'superfang': case 'ruination': case 'naturesmadness': return effectiveness(b, type, d) === 0 ? 0 : Math.max(1, Math.floor(d.hp / 2));
	case 'eruption': case 'waterspout': case 'dragonenergy': bp = Math.max(1, Math.floor(150 * hpFrac(a))); break;
	case 'lastrespects': bp = 50 + 50 * Math.min(a.side.totalFainted || 0, 5); break;
	case 'ragefist': bp = 50 + 50 * Math.min(a.timesAttacked || 0, 6); break;
	case 'hex': case 'infernalparade': case 'bittermalice': if (d.status) bp *= 2; break;
	case 'facade': if (a.status) bp *= 2; break;
	case 'knockoff': if (d.item && !b.dex.items.get(d.item).megaStone) bp *= 1.5; break;
	case 'acrobatics': if (!a.item) bp *= 2; break;
	case 'storedpower': case 'powertrip': bp = 20 + 20 * ['atk', 'def', 'spa', 'spd', 'spe'].reduce((x, s) => x + Math.max(0, a.boosts[s]), 0); break;
	case 'gyroball': bp = Math.min(150, Math.floor(25 * speed(b, d) / Math.max(1, speed(b, a))) + 1); break;
	case 'expandingforce': if (t === 'psychic' && grounded(b, a)) bp *= 1.5; break;
	case 'risingvoltage': if (t === 'electric' && grounded(b, d)) bp *= 2; break;
	case 'solarbeam': case 'solarblade': if (w && w !== 'sun') bp *= 0.5; break;
	}
	if (bp <= 0) return 0;
	const ab = ability(a);
	if (ab === 'technician' && bp <= 60) bp *= 1.5;
	const f = mv.flags || {};
	if (ab === 'toughclaws' && f.contact) power *= 1.3;
	else if (ab === 'ironfist' && f.punch) power *= 1.2;
	else if (ab === 'sharpness' && f.slicing) power *= 1.5;
	else if (ab === 'strongjaw' && f.bite) power *= 1.5;
	else if (ab === 'punkrock' && f.sound) power *= 1.3;
	else if (ab === 'megalauncher' && f.pulse) power *= 1.5;
	else if (ab === 'transistor' && type === 'Electric') power *= 1.3;
	else if (ab === 'dragonsmaw' && type === 'Dragon') power *= 1.5;
	else if (ab === 'steelworker' && type === 'Steel') power *= 1.5;
	else if (ab === 'rockypayload' && type === 'Rock') power *= 1.5;
	else if (ab === 'waterbubble' && type === 'Water') power *= 2;
	else if (ab === 'sheerforce' && hasSecondary(id)) power *= 1.3;
	else if (ab === 'sandforce' && w === 'sand' && ['Rock', 'Ground', 'Steel'].includes(type)) power *= 1.3;
	else if (ab === 'supremeoverlord') power *= 1 + 0.1 * Math.min(a.side.totalFainted || 0, 5);
	else if (ab === 'reckless' && T.recoil[id] !== undefined) power *= 1.2;
	const pinch: { [k: string]: string } = { blaze: 'Fire', torrent: 'Water', overgrow: 'Grass', swarm: 'Bug' };
	if (pinch[ab] === type && hpFrac(a) <= 1 / 3) power *= 1.5;
	if (t && grounded(b, a) && ((t === 'grassy' && type === 'Grass') || (t === 'electric' && type === 'Electric') || (t === 'psychic' && type === 'Psychic'))) power *= 1.3;
	if (t && grounded(b, d)) {
		if (t === 'misty' && type === 'Dragon') power *= 0.5;
		if (t === 'grassy' && (id === 'earthquake' || id === 'bulldoze')) power *= 0.5;
	}
	if (item(a) === 'muscleband' && mv.category === 'Physical') power *= 1.1;
	if (item(a) === 'wiseglasses' && mv.category === 'Special') power *= 1.1;
	if (item(a) === 'punchingglove' && f.punch) power *= 1.1;
	bp = Math.floor(bp * power);

	const physical = mv.category === 'Physical' && !mv.overrideDefensiveStat;
	const usesDef = mv.overrideDefensiveStat === 'def' || (physical && !mv.overrideDefensiveStat) ? 'def' : 'spd';
	const atkStat = id === 'bodypress' ? 'def' : (mv.category === 'Physical' ? 'atk' : 'spa');
	const atkMon = id === 'foulplay' ? d : a;
	let atkBoost = atkMon.boosts[atkStat], defBoost = d.boosts[usesDef];
	if (ability(d) === 'unaware') atkBoost = 0;
	if (ab === 'unaware') defBoost = 0;
	const crit = T.alwaysCrit.has(id);
	if (crit) { atkBoost = Math.max(0, atkBoost); defBoost = Math.min(0, defBoost); }
	let atk = stat(atkMon, atkStat) * stageMult(atkBoost);
	let def = stat(d, usesDef) * stageMult(defBoost);
	if (mv.category === 'Physical' && (ab === 'hugepower' || ab === 'purepower')) atk *= 2;
	if (mv.category === 'Physical' && ab === 'gorillatactics') atk *= 1.5;
	if (mv.category === 'Physical' && ab === 'guts' && a.status) atk *= 1.5;
	if (mv.category === 'Special' && ab === 'solarpower' && w === 'sun') atk *= 1.5;
	if (item(a) === 'choiceband' && mv.category === 'Physical') atk *= 1.5;
	if (item(a) === 'choicespecs' && mv.category === 'Special') atk *= 1.5;
	if (usesDef === 'def' && ability(d) === 'furcoat') def *= 2;
	if (usesDef === 'spd' && item(d) === 'assaultvest') def *= 1.5;
	if (item(d) === 'eviolite') def *= 1.5;
	if (usesDef === 'spd' && w === 'sand' && hasType(d, 'Rock')) def *= 1.5;
	if (usesDef === 'def' && w === 'snow' && hasType(d, 'Ice')) def *= 1.5;

	let dmg = Math.floor(Math.floor(22 * bp * atk / Math.max(1, def)) / 50) + 2;
	if (spread) dmg = Math.floor(dmg * 0.75);
	if (w === 'sun' || ab === 'megasol') {
		if (type === 'Fire') dmg = Math.floor(dmg * 1.5); else if (type === 'Water' && ab !== 'megasol') dmg = Math.floor(dmg * 0.5);
	} else if (w === 'rain') {
		if (type === 'Water') dmg = Math.floor(dmg * 1.5); else if (type === 'Fire') dmg = Math.floor(dmg * 0.5);
	}
	if (crit) dmg = Math.floor(dmg * 1.5);
	dmg = Math.floor(dmg * 92 / 100);
	if (hasType(a, type) || ab === 'protean' || ab === 'libero') dmg = Math.floor(dmg * (ab === 'adaptability' ? 2 : 1.5));
	let eff = effectiveness(b, type, d);
	if (type === 'Ground' && eff === 0 && id === 'thousandarrows') eff = 1;
	if (eff === 0) return 0;
	dmg = Math.floor(dmg * eff);
	if (mv.category === 'Physical' && a.status === 'brn' && ab !== 'guts' && id !== 'facade') dmg = Math.floor(dmg * 0.5);
	let mod = 1;
	const sc = d.side.sideConditions;
	if (!crit && ab !== 'infiltrator') {
		const screen = b.gameType === 'doubles' ? 2732 / 4096 : 0.5;
		if (sc.auroraveil || (physical && sc.reflect) || (!physical && sc.lightscreen)) mod *= screen;
	}
	if (item(a) === 'lifeorb') mod *= 1.3;
	if (item(a) === 'expertbelt' && eff > 1) mod *= 1.2;
	if (TYPE_ITEMS[item(a)] === type) mod *= 1.2;
	if (ab === 'tintedlens' && eff < 1) mod *= 2;
	if (eff > 1 && ['filter', 'solidrock', 'prismarmor'].includes(ability(d))) mod *= 0.75;
	if (!physical && ability(d) === 'icescales') mod *= 0.5;
	if (f.contact && ability(d) === 'fluffy') mod *= 0.5;
	if (type === 'Fire' && ability(d) === 'fluffy') mod *= 2;
	if (RESIST_BERRIES[item(d)] === type && (eff > 1 || type === 'Normal')) mod *= 0.5;
	dmg = Math.floor(dmg * mod);
	let hits = 1;
	if (Array.isArray(mv.multihit)) hits = ab === 'skilllink' ? mv.multihit[1] : (item(a) === 'loadeddice' ? 4.5 : (mv.multihit[1] === 5 ? 3 : (mv.multihit[0] + mv.multihit[1]) / 2));
	else if (typeof mv.multihit === 'number') hits = mv.multihit;
	if (id === 'populationbomb') hits = item(a) === 'loadeddice' ? 7 : 6;
	if (ab === 'parentalbond' && hits === 1) hits = 1.25;
	// Multiscale / Shadow Shield only halve the first hit of a multi-hit move
	if (['multiscale', 'shadowshield'].includes(ability(d)) && d.hp === d.maxhp) return Math.max(1, Math.floor(Math.floor(dmg * 0.5) + dmg * (hits - 1)));
	return Math.max(1, Math.floor(dmg * hits));
}

function hitCount(b: any, a: any, id: string): number {
	const mv = moveData(b, id);
	let hits = 1;
	if (Array.isArray(mv.multihit)) hits = ability(a) === 'skilllink' ? mv.multihit[1] : (item(a) === 'loadeddice' ? 4.5 : (mv.multihit[1] === 5 ? 3 : (mv.multihit[0] + mv.multihit[1]) / 2));
	else if (typeof mv.multihit === 'number') hits = mv.multihit;
	return hits;
}

function accuracy(b: any, a: any, d: any, id: string): number {
	const mv = moveData(b, id);
	if (mv.accuracy === true || ability(a) === 'noguard' || (d && ability(d) === 'noguard')) return 1;
	const w = weather(b);
	if ((id === 'thunder' || id === 'hurricane') && w === 'rain') return 1;
	if (id === 'blizzard' && w === 'snow') return 1;
	let acc = mv.accuracy / 100;
	if ((id === 'thunder' || id === 'hurricane') && w === 'sun') acc = 0.5;
	if (ability(a) === 'compoundeyes') acc *= 1.3;
	if (ability(a) === 'hustle' && mv.category === 'Physical') acc *= 0.8;
	return Math.min(1, acc);
}

/** Average damage as a fraction of the target's current HP. */
export function estimate(b: any, a: any, d: any, id: string, spread: boolean): number {
	let dmg = damage(b, a, d, id, spread);
	if (dmg > 0 && d.volatiles.substitute && !moveData(b, id).flags?.sound && ability(a) !== 'infiltrator') dmg = Math.min(dmg, d.volatiles.substitute.hp || d.maxhp / 4) * 0.5;
	if (d.species.id === 'mimikyu' && ability(d) === 'disguise' && dmg > 0) {
		const h = hitCount(b, a, id);
		dmg = Math.floor(d.maxhp / 8) + (h > 1 ? dmg * (h - 1) / h : 0);
	}
	return dmg * accuracy(b, a, d, id) / Math.max(1, d.hp);
}

function fakeOutReady(p: any) { return p.activeTurns <= 1 && p.activeMoveActions === 0; }

export function threat(b: any, a: any, d: any): number {
	let best = 0;
	for (const slot of a.moveSlots) {
		const mv = moveData(b, slot.id);
		if (!isDamaging(mv)) continue;
		if ((slot.id === 'fakeout' || slot.id === 'firstimpression') && !fakeOutReady(a)) continue;
		best = Math.max(best, estimate(b, a, d, slot.id, b.gameType === 'doubles' && isSpread(mv)));
	}
	return best;
}

/** The app's matchup score (passed in from MatchupEngine); falls back to threat given minus threat taken. */
export function matchScore(ctx: Ctx, me: any, foe: any): number {
	const mu = ctx.mu, si = me.side.n, i = me.set.teamIndex, j = foe.set.teamIndex;
	if (mu && mu[si] && mu[si][i] && mu[si][i][j] !== undefined) return mu[si][i][j];
	const b = ctx.battle;
	return Math.min(threat(b, me, foe), 1.5) - Math.min(threat(b, foe, me), 1.5);
}

function priorityBlocked(b: any, d: any) {
	return (terrain(b) === 'psychic' && grounded(b, d)) || activeMons(d.side).some((x: any) => ['armortail', 'queenlymajesty', 'dazzling'].includes(ability(x)));
}

function dropValue(b: any, change: number[], f: any, me: any): number {
	if (item(f) === 'clearamulet' || ['clearbody', 'whitesmoke', 'fullmetalbody', 'defiant', 'competitive', 'contrary'].includes(ability(f))) return 0;
	let v = 0;
	if (change[0] < 0 && stat(f, 'atk') >= stat(f, 'spa') && f.boosts.atk > -2) v += 0.12;
	if (change[2] < 0 && stat(f, 'spa') > stat(f, 'atk') && f.boosts.spa > -2) v += 0.12;
	if (change[4] < 0 && f.boosts.spe > -2 && ((speed(b, f) > speed(b, me)) !== trickRoom(b))) v += 0.12;
	if (change[1] < 0 || change[3] < 0) v += 0.04;
	return v;
}

function statusMoveCount(b: any, p: any) { return p.moveSlots.filter((s: any) => !isDamaging(moveData(b, s.id))).length; }

function canStatus(b: any, p: any, s: string, fromMove: boolean): boolean {
	if (p.status || p.fainted) return false;
	if (fromMove && ability(p) === 'goodasgold') return false;
	if (grounded(b, p) && terrain(b) === 'misty') return false;
	switch (s) {
	case 'brn': return !hasType(p, 'Fire') && !['waterveil', 'waterbubble'].includes(ability(p));
	case 'par': return !hasType(p, 'Electric') && ability(p) !== 'limber';
	case 'slp': return !(grounded(b, p) && terrain(b) === 'electric') && !['insomnia', 'vitalspirit', 'sweetveil'].includes(ability(p));
	default: return !hasType(p, 'Poison') && !hasType(p, 'Steel') && ability(p) !== 'immunity';
	}
}

export interface Option { kind: 'move' | 'switch'; move?: string; moveIndex?: number; target?: number; switchTo?: number; value: number }

/** Every option for the Pokémon in `slot`, with the heuristic's value (same values as BattleSim.swift). */
export function candidates(ctx: Ctx, side: any, slot: number, req: any): Option[] {
	const b = ctx.battle, rng = ctx.rng;
	const m = side.active[slot];
	const doubles = b.gameType === 'doubles';
	const foeSide = side.foe;
	const foes: [number, any][] = [];
	foeSide.active.forEach((p: any, i: number) => { if (p && !p.fainted) foes.push([i, p]); });
	const ally = doubles ? side.active[1 - slot] : null;
	const allyOk = ally && !ally.fainted ? ally : null;
	const mySpeed = speed(b, m);
	const incoming = foes.reduce((x, [, f]) => x + threat(b, f, m), 0);
	const tr = trickRoom(b);
	const foesFaster = foes.filter(([, f]) => speed(b, f) > mySpeed).length;
	const myTeamSpeed = activeMons(side).reduce((x: number, p: any) => x + speed(b, p), 0);
	const foeTeamSpeed = foes.reduce((x, [, f]) => x + speed(b, f), 0);
	const out: Option[] = [];
	let best: Option = { kind: 'move', moveIndex: 0, value: -1 };
	const moves = req.moves as any[];
	const w = weather(b);

	moves.forEach((rm: any, mi: number) => {
		if (rm.disabled) return;
		const id: string = rm.id;
		if (T.useless.has(id)) return;
		const mv = moveData(b, id);
		if (!mv.exists) return;
		const pri = movePriority(b, m, id);
		const options: [number, number][] = [];
		if (isDamaging(mv) || id === 'struggle') {
			if ((id === 'fakeout' || id === 'firstimpression') && !fakeOutReady(m)) return;
			if (T.twoTurn.has(id) && !m.volatiles.twoturnmove) {
				const instant = (['solarbeam', 'solarblade'].includes(id) && w === 'sun') || (id === 'electroshot' && w === 'rain') || item(m) === 'powerherb';
				if (!instant) options.push([foes[0]?.[0] ?? 0, 0.15]);
			}
			if (options.length === 0) {
				const spread = doubles && (isSpread(mv) || (id === 'expandingforce' && terrain(b) === 'psychic' && grounded(b, m)));
				if (spread) {
					let v = 0;
					for (const [, f] of foes) {
						const e = estimate(b, m, f, id, foes.length > 1);
						v += Math.min(e, 1) + (e >= 1 ? 0.5 : 0);
					}
					if (mv.target === 'allAdjacent' && allyOk) {
						const e = estimate(b, m, allyOk, id, true);
						v -= e >= 1 ? 2 : 1.2 * e;
					}
					const d = T.dropTarget[id];
					if (d && d[0] >= 1) for (const [, f] of foes) v += dropValue(b, d[1], f, m);
					options.push([-1, v]);
				} else {
					for (const [s, f] of foes) {
						let e = estimate(b, m, f, id, false);
						if (id === 'suckerpunch' || id === 'thunderclap') e *= 0.7;
						if (pri > 0 && priorityBlocked(b, f)) e = 0;
						let v = Math.min(e, 1) + (e >= 1 ? 0.6 : 0);
						if (e >= 1 && pri > 0 && (speed(b, f) > mySpeed) !== tr) v += 0.3;
						if (id === 'fakeout') {
							const canFlinch = !hasType(f, 'Ghost') && ability(f) !== 'innerfocus' && item(f) !== 'covertcloak';
							v += canFlinch ? (doubles ? 0.8 : 0.3) : 0;
						}
						const d = T.dropTarget[id];
						if (d && d[0] >= 1) v += dropValue(b, d[1], f, m);
						options.push([s, v]);
					}
				}
			}
		} else {
			let v = 0;
			let target = foes[0]?.[0] ?? 0;
			const protectCount = m.volatiles.stall ? (m.volatiles.stall.counter || 1) : 0;
			if (T.protect.has(id)) {
				if (protectCount === 0 || !m.volatiles.stall) {
					v = incoming >= 0.6 ? 0.45 : 0.15;
					if (b.field.pseudoWeather?.trickroom?.duration === 1 || foeSide.sideConditions.tailwind?.duration === 1) v += 0.25;
					if (!doubles) v *= 0.5;
				}
			} else if (id === 'wideguard') {
				v = (!m.volatiles.stall && doubles) ? 0.2 : 0;
			} else if (id === 'tailwind') {
				if (!side.sideConditions.tailwind && !tr) v = doubles ? 0.55 + 0.12 * foesFaster : 0.3;
			} else if (id === 'trickroom') {
				if (tr) v = myTeamSpeed > foeTeamSpeed ? 0.35 : 0;
				else if (myTeamSpeed < foeTeamSpeed * 0.9) v = doubles ? 0.9 : 0.6;
			} else if (T.screens.has(id)) {
				if (!side.sideConditions[id] && (id !== 'auroraveil' || w === 'snow')) v = 0.5;
			} else if (T.setup[id]) {
				const current = ['atk', 'def', 'spa', 'spd', 'spe'].reduce((x, s) => x + m.boosts[s], 0);
				if (current < 2 && incoming < 0.5 && (id !== 'bellydrum' || hpFrac(m) > 0.6)) {
					v = Math.min(0.8, 0.55 * T.setup[id].reduce((x: number, c: number) => x + Math.max(0, c), 0) / 2);
				}
			} else if (T.statusMoves[id]) {
				const st = T.statusMoves[id];
				let bestT = 0;
				for (const [s, f] of foes) {
					if (!canStatus(b, f, st, true)) continue;
					if (T.powder.has(id) && (hasType(f, 'Grass') || ability(f) === 'overcoat' || item(f) === 'safetygoggles')) continue;
					if (ability(m) === 'prankster' && hasType(f, 'Dark')) continue;
					let tv = st === 'slp' ? 0.8 : st === 'brn' ? (stat(f, 'atk') > stat(f, 'spa') ? 0.6 : 0.2) : st === 'par' ? (speed(b, f) > mySpeed && !tr ? 0.5 : 0.25) : 0.25;
					tv *= accuracy(b, m, f, id);
					if (tv > bestT) { bestT = tv; target = s; }
				}
				v = bestT;
			} else if (T.debuff[id]) {
				v = id === 'partingshot' ? 0.35 : 0.2;
				if (T.debuff[id][0] < 0 && foes.length) target = foes.reduce((x, y) => stat(y[1], 'atk') > stat(x[1], 'atk') ? y : x)[0];
			} else if (T.recovery[id] !== undefined) {
				const h = T.recovery[id];
				v = hpFrac(m) < 0.5 ? 0.6 * h * 2 : (hpFrac(m) < 0.75 ? 0.2 : 0);
			} else if (T.redirect.has(id)) {
				if (allyOk) {
					const allySetsUp = (allyOk.moveSlots.some((s: any) => s.id === 'trickroom') && !tr) || allyOk.moveSlots.some((s: any) => T.setup[s.id]);
					v = allySetsUp ? 0.6 : 0.3;
				}
			} else if (id === 'helpinghand') {
				if (allyOk) v = 0.15 + 0.3 * Math.min(1, Math.max(0, ...foes.map(([, f]) => threat(b, allyOk, f))));
			} else if (T.weatherMoves[id]) {
				const wt = T.weatherMoves[id];
				const benefit = activeMons(side).some((x: any) =>
					(wt === 'sun' && (ability(x) === 'chlorophyll' || x.moveSlots.some((s: any) => { const d = moveData(b, s.id); return d.type === 'Fire' && isDamaging(d); }))) ||
					(wt === 'rain' && (ability(x) === 'swiftswim' || x.moveSlots.some((s: any) => { const d = moveData(b, s.id); return d.type === 'Water' && isDamaging(d); }))) ||
					(wt === 'snow' && x.moveSlots.some((s: any) => s.id === 'auroraveil')) || (wt === 'sand' && ability(x) === 'sandrush'));
				v = w !== wt && benefit ? 0.4 : 0;
			} else if (T.terrainMoves[id]) {
				v = terrain(b) !== T.terrainMoves[id] ? 0.15 : 0;
			} else if (id === 'strengthsap') {
				v = hpFrac(m) < 0.6 ? 0.5 : 0.1;
			} else if (id === 'encore') {
				let bestT = 0;
				for (const [s, f] of foes) {
					const lm = f.lastMove?.id;
					if (!lm || f.volatiles.encore || lm === 'encore' || lm === 'struggle') continue;
					if (ability(m) === 'prankster' && hasType(f, 'Dark')) continue;
					let tv = 0.05;
					const lmv = moveData(b, lm);
					if (isDamaging(lmv)) { if (estimate(b, f, m, lm, false) < 0.35) tv = 0.35; } else tv = T.protect.has(lm) ? 0.45 : 0.6;
					if (tv > bestT) { bestT = tv; target = s; }
				}
				v = bestT;
			} else if (id === 'taunt') {
				let bestT = 0;
				for (const [s, f] of foes) {
					if (f.volatiles.taunt || ability(f) === 'oblivious' || ability(f) === 'aromaveil') continue;
					if (ability(m) === 'prankster' && hasType(f, 'Dark')) continue;
					const stm = f.moveSlots.map((x: any) => x.id).filter((x: string) => !isDamaging(moveData(b, x)));
					let tv = 0;
					if (stm.includes('trickroom') && !tr) tv = foeTeamSpeed < myTeamSpeed * 0.9 ? 0.7 : 0.3;
					else if (stm.some((x: string) => T.setup[x] || T.redirect.has(x) || x === 'tailwind' || T.recovery[x] !== undefined)) tv = 0.45;
					else if (stm.length) tv = 0.2;
					if (tv > bestT) { bestT = tv; target = s; }
				}
				v = bestT;
			} else if (id === 'trick' || id === 'switcheroo') {
				const it = item(m);
				if (it.startsWith('choice') || ['flameorb', 'toxicorb', 'laggingtail', 'ironball', 'stickybarb'].includes(it)) {
					let bestT = 0;
					for (const [s, f] of foes) {
						if (f.volatiles.substitute || ability(f) === 'stickyhold') continue;
						const fi = item(f);
						if (fi && (b.dex.items.get(fi).megaStone || fi.startsWith('choice'))) continue;
						const tv = Math.min(0.7, 0.15 + 0.2 * statusMoveCount(b, f));
						if (tv > bestT) { bestT = tv; target = s; }
					}
					v = bestT;
				}
			} else if (id === 'substitute') {
				if (!m.volatiles.substitute && hpFrac(m) > 0.5 && incoming < 0.35) v = 0.35;
			}
			options.push([target, v]);
		}
		for (const [t, v0] of options) {
			const v = v0 + 0.12 * rng.unit();
			const o: Option = { kind: 'move', move: id, moveIndex: mi, target: t, value: v };
			out.push(o);
			if (v > best.value) best = o;
		}
	});
	if (!out.length) out.push(best);

	const benchIdx = req.trapped || req.maybeTrapped ? [] : side.pokemon.map((p: any, i: number) => i).filter((i: number) => {
		const p = side.pokemon[i];
		return !p.fainted && !p.isActive;
	});
	// Singles: switch out of a bad matchup
	if (!doubles && best.value < 0.3 && hpFrac(m) > 0.3 && foes.length && benchIdx.length) {
		const foe = foes[0][1];
		const current = matchScore(ctx, m, foe);
		let bb: [number, number] | null = null;
		for (const i of benchIdx) {
			const s = matchScore(ctx, side.pokemon[i], foe);
			if (s > current + 0.5 && (!bb || s > bb[1])) bb = [i, s];
		}
		if (bb && rng.chance(0.7)) out.push({ kind: 'switch', switchTo: bb[0], value: 1 });
	}
	// Doubles: get out when a foe threatens a KO and a much safer partner is on the bench
	if (doubles && !m.volatiles.encore && foes.length && benchIdx.length) {
		const danger = Math.max(...foes.map(([, f]) => threat(b, f, m)));
		const sash = item(m) === 'focussash' && m.hp === m.maxhp;
		if (danger >= 1 && best.value < 0.7 && !sash) {
			const current = foes.reduce((x, [, f]) => x + matchScore(ctx, m, f), 0) - Math.min(danger, 1.5);
			let bb: [number, number] | null = null;
			for (const i of benchIdx) {
				const p = side.pokemon[i];
				const takes = Math.max(...foes.map(([, f]) => threat(b, f, p)));
				const sc = foes.reduce((x, [, f]) => x + matchScore(ctx, p, f), 0) - Math.min(takes, 1.5);
				if (sc > current + 0.5 && (!bb || sc > bb[1])) bb = [i, sc];
			}
			if (bb && rng.chance(0.6)) out.push({ kind: 'switch', switchTo: bb[0], value: 0.75 });
		}
	}
	return out;
}

/** Which benched Pokémon comes in. */
export function chooseReplacement(ctx: Ctx, side: any, taken: Set<number>): number | null {
	const b = ctx.battle;
	const foes = activeMons(side.foe);
	let best: [number, number] | null = null;
	side.pokemon.forEach((p: any, i: number) => {
		if (p.fainted || p.isActive || taken.has(i)) return;
		let v = foes.reduce((x: number, f: any) => x + matchScore(ctx, p, f), 0);
		v += 0.3 * hpFrac(p) + 0.1 * ctx.rng.unit();
		if (!best || v > best[1]) best = [i, v];
	});
	return best ? (best as [number, number])[0] : null;
}

/** Showdown choice string for one side's request. */
export function decide(ctx: Ctx, side: any, req: any): string {
	const b = ctx.battle;
	if (req.forceSwitch) {
		const taken = new Set<number>();
		const parts = req.forceSwitch.map((need: boolean) => {
			if (!need) return 'pass';
			const i = chooseReplacement(ctx, side, taken);
			if (i === null) return 'pass';
			taken.add(i);
			return `switch ${i + 1}`;
		});
		return parts.join(', ');
	}
	const parts: string[] = [];
	const switching = new Set<number>();
	let megaUsed = false;
	req.active.forEach((ra: any, slot: number) => {
		const m = side.active[slot];
		if (!m || m.fainted || (side.pokemon[slot] && req.side?.pokemon?.[slot]?.commanding)) { parts.push('pass'); return; }
		const opts = candidates(ctx, side, slot, ra);
		let best = opts[0];
		for (const o of opts.slice(1)) if (o.value > best.value) best = o;
		if (best.kind === 'switch' && best.switchTo !== undefined && !switching.has(best.switchTo)) {
			switching.add(best.switchTo);
			parts.push(`switch ${best.switchTo + 1}`);
			return;
		}
		if (best.kind === 'switch') {
			// The partner already takes that Pokémon: use the best move instead
			best = opts.filter(o => o.kind === 'move').reduce((x, y) => y.value > x.value ? y : x, { kind: 'move', moveIndex: 0, value: -1 } as Option);
		}
		const rm = ra.moves[best.moveIndex ?? 0];
		let choice = `move ${(best.moveIndex ?? 0) + 1}`;
		const needsTarget = b.gameType === 'doubles' && ['normal', 'any', 'adjacentFoe'].includes(rm?.target);
		if (needsTarget) choice += ` ${(best.target ?? 0) + 1}`;
		else if (b.gameType === 'doubles' && rm?.target === 'adjacentAlly') choice += ` -${2 - slot}`;
		if (ra.canMegaEvo && !megaUsed) { choice += ' mega'; megaUsed = true; }
		parts.push(choice);
	});
	return parts.join(', ');
}
