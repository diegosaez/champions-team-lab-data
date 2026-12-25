// Champions Team Lab: Pokémon Showdown's battle engine (Champions mod) + the app's AI.
// Built into Data/showdown.js; runs offline in a web view on iPhone and Android.
import './generated-data-map';
import { Battle } from '@ps/sim/battle';
import { Dex } from '@ps/sim/dex';
import { RNG, decide, type Ctx } from './ai';

export interface SetJSON { species: string; item: string; ability: string; nature: string; sp: number[]; moves: string[] }
export interface OpponentJSON { sets: SetJSON[]; myPicks: number[][]; theirPicks: number[][]; mu?: number[][][] }
export interface Config { format: 'doubles' | 'singles'; mine: SetJSON[]; opponents: OpponentJSON[]; seed: number }
export interface Job { opponent: number; start: number; count: number }

/** Newest Champions regulation and its formats, filled in by build.mjs from Showdown's config/formats.ts. */
declare const __CTL_INFO__: { regulation: string; doubles: { id: string; name: string }; singles: { id: string; name: string } };
const INFO = __CTL_INFO__;
const FORMATS = { doubles: INFO.doubles.id, singles: INFO.singles.id };
const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];

function toSet(s: SetJSON, index: number): any {
	const species = Dex.species.get(s.species);
	const name = species.baseSpecies && species.isMega ? species.baseSpecies : species.name;
	const evs: any = {}, ivs: any = {};
	STATS.forEach((k, i) => { evs[k] = s.sp[i] || 0; ivs[k] = 31; });
	return {
		name, species: name, item: s.item ? Dex.items.get(s.item).name : '', ability: Dex.abilities.get(s.ability).name,
		moves: s.moves.map(m => Dex.moves.get(m).name), nature: s.nature || 'Serious', evs, ivs, level: 50, gender: '', teamIndex: index,
	};
}

function pickFrom(ranked: number[][], rng: RNG): number[] {
	const r = rng.unit();
	if (r < 0.6 || ranked.length === 1) return ranked[0];
	if (r < 0.85 || ranked.length === 2) return ranked[1];
	return ranked[2];
}

export interface GameResult { result: number; turns: number; myPick: number[]; theirPick: number[]; kos: number[][]; dealt: number[][]; fainted: boolean[][]; log?: string[] }

/** One game. result: 0 = I win, 1 = they win, -1 = draw. */
export function playGame(cfg: Config, opp: number, seed: number, keepLog = false): GameResult {
	const o = cfg.opponents[opp];
	const rng = new RNG(seed);
	const myPick = pickFrom(o.myPicks, rng), theirPick = pickFrom(o.theirPicks, rng);
	const s0 = cfg.mine.map(toSet), s1 = o.sets.map(toSet);
	const bseed = [rng.int(65536), rng.int(65536), rng.int(65536), rng.int(65536)];
	const battle: any = new Battle({ formatid: FORMATS[cfg.format] as any, seed: bseed as any });
	battle.setPlayer('p1', { name: 'Me', team: s0 });
	battle.setPlayer('p2', { name: 'Them', team: s1 });
	const ctx: Ctx = { battle, rng, mu: o.mu };
	const picks = [myPick, theirPick];
	const kos = [s0.map(() => 0), s1.map(() => 0)];
	const dealt = [s0.map(() => 0), s1.map(() => 0)];
	let guard = 0;
	while (!battle.ended && guard++ < 400) {
		if (battle.turn > 40) { battle.tie(); break; }
		for (let si = 0; si < 2; si++) {
			const side = battle.sides[si];
			const req = side.activeRequest;
			if (!req || req.wait || side.isChoiceDone?.()) continue;
			let choice: string;
			if (req.teamPreview) choice = 'team ' + picks[si].map((i: number) => i + 1).join('');
			else choice = decide(ctx, side, req);
			if (!battle.choose(side.id, choice)) battle.choose(side.id, 'default');
		}
	}
	// Credit KOs and damage from the log: the last Pokémon to use a move gets the faint
	const nameIdx = [new Map<string, number>(), new Map<string, number>()];
	[s0, s1].forEach((sets, si) => sets.forEach((s: any, i: number) => nameIdx[si].set(s.name, i)));
	const who = (ident: string): [number, number] | null => {
		const m = /^p([12])[a-z]?: (.*)$/.exec(ident);
		if (!m) return null;
		const si = Number(m[1]) - 1;
		const i = nameIdx[si].get(m[2]);
		return i === undefined ? null : [si, i];
	};
	let attacker: [number, number] | null = null;
	const lastHP = [new Map<number, number>(), new Map<number, number>()];
	const lines: string[] = battle.log;
	for (let k = 0; k < lines.length; k++) {
		const l = lines[k];
		if (l.startsWith('|split|')) { k++; continue; }   // skip the exact-HP copy, use the public line
		const p = l.split('|');
		if (p[1] === 'move') attacker = who(p[2]);
		else if (p[1] === 'turn') attacker = null;
		else if (p[1] === '-damage' || p[1] === '-heal' || p[1] === 'switch' || p[1] === 'drag') {
			const t = who(p[2]);
			if (!t) continue;
			const hp = p[p[1] === 'switch' || p[1] === 'drag' ? 4 : 3] || '';
			const mm = /^(\d+)\/(\d+)/.exec(hp);
			const frac = hp.startsWith('0') ? 0 : mm ? Number(mm[1]) / Number(mm[2]) : lastHP[t[0]].get(t[1]) ?? 1;
			const before = lastHP[t[0]].get(t[1]) ?? 1;
			if (p[1] === '-damage' && attacker && attacker[0] !== t[0] && !p[4]) dealt[attacker[0]][attacker[1]] += Math.max(0, before - frac);
			lastHP[t[0]].set(t[1], frac);
		} else if (p[1] === 'faint') {
			const t = who(p[2]);
			if (t && attacker && attacker[0] !== t[0]) kos[attacker[0]][attacker[1]] += 1;
		}
	}
	const fainted = [0, 1].map(si => {
		const arr = (si === 0 ? s0 : s1).map(() => false);
		for (const pk of battle.sides[si].pokemon) arr[pk.set.teamIndex] = pk.fainted;
		return arr;
	});
	let result = -1;
	if (battle.winner === 'Me') result = 0; else if (battle.winner === 'Them') result = 1;
	if (!battle.ended || battle.winner === '' || battle.winner === undefined) {
		// Turn limit: more remaining HP wins (same rule as the app engine)
		const h = battle.sides.map((s: any) => s.pokemon.reduce((x: number, pk: any) => x + Math.max(0, pk.hp) / pk.maxhp, 0));
		result = Math.abs(h[0] - h[1]) < 0.05 ? -1 : (h[0] > h[1] ? 0 : 1);
	}
	let log: string[] | undefined;
	if (keepLog) {
		// Public lines only: after "|split|" comes the exact-HP copy, then the public one
		log = [];
		for (let k = 0; k < lines.length; k++) { if (lines[k].startsWith('|split|')) { k++; continue; } log.push(lines[k]); }
	}
	return { result, turns: battle.turn, myPick, theirPick, kos, dealt, fainted, log };
}

/** Seed for game g against opponent o (same idea as SimRNG.seed). */
export function gameSeed(base: number, o: number, g: number): number {
	const r = new RNG(base * 1000003 + o * 7919 + g);
	return Number(r.next() >> 12n);
}

export interface Partial {
	games: number; wins: number; turns: number;
	opponents: { games: number; wins: number }[];
	members: { brought: number; winsBrought: number; kos: number; damage: number; survived: number }[];
	threats: { [species: string]: { brought: number; kos: number } };
}

/** Plays games [start, start+count) against one opponent. */
export function runJob(cfg: Config, job: Job): Partial {
	const out: Partial = {
		games: 0, wins: 0, turns: 0, opponents: cfg.opponents.map(() => ({ games: 0, wins: 0 })),
		members: cfg.mine.map(() => ({ brought: 0, winsBrought: 0, kos: 0, damage: 0, survived: 0 })), threats: {},
	};
	const o = cfg.opponents[job.opponent];
	for (let g = job.start; g < job.start + job.count; g++) {
		const r = playGame(cfg, job.opponent, gameSeed(cfg.seed, job.opponent, g));
		const w = r.result === 0 ? 1 : r.result === -1 ? 0.5 : 0;
		out.games++; out.wins += w; out.turns += r.turns;
		out.opponents[job.opponent].games++; out.opponents[job.opponent].wins += w;
		for (const i of r.myPick) {
			const m = out.members[i];
			m.brought++; m.winsBrought += w; m.kos += r.kos[0][i]; m.damage += r.dealt[0][i]; if (!r.fainted[0][i]) m.survived++;
		}
		for (const i of r.theirPick) {
			const id = o.sets[i].species;
			const t = out.threats[id] || (out.threats[id] = { brought: 0, kos: 0 });
			t.brought++; t.kos += r.kos[1][i];
		}
	}
	return out;
}

export function merge(a: Partial, b: Partial): Partial {
	a.games += b.games; a.wins += b.wins; a.turns += b.turns;
	b.opponents.forEach((o, i) => { a.opponents[i].games += o.games; a.opponents[i].wins += o.wins; });
	b.members.forEach((m, i) => {
		const x = a.members[i];
		x.brought += m.brought; x.winsBrought += m.winsBrought; x.kos += m.kos; x.damage += m.damage; x.survived += m.survived;
	});
	for (const k in b.threats) {
		const t = a.threats[k] || (a.threats[k] = { brought: 0, kos: 0 });
		t.brought += b.threats[k].brought; t.kos += b.threats[k].kos;
	}
	return a;
}

/** Splits a run into jobs of `chunk` games. */
export function jobs(cfg: Config, gamesPerOpponent: number, chunk = 10): Job[] {
	const out: Job[] = [];
	cfg.opponents.forEach((_, o) => { for (let g = 0; g < gamesPerOpponent; g += chunk) out.push({ opponent: o, start: g, count: Math.min(chunk, gamesPerOpponent - g) }); });
	return out;
}

const api = { playGame, runJob, merge, jobs, gameSeed, version: 1, info: INFO };
(globalThis as any).ChampionsShowdown = api;
