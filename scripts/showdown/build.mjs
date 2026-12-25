// Bundles Pokémon Showdown's battle engine (Champions mod only) + the app's AI into one file
// that runs offline in a web view (iPhone WKWebView, Android WebView) and in Node for tests.
// Usage: SHOWDOWN_SRC=/path/to/pokemon-showdown NODE_MODULES=/path/to/node_modules node build.mjs [--minify]
// NODE_MODULES needs esbuild and ts-chacha20 (npm install --ignore-scripts esbuild ts-chacha20).
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { createHash } from 'crypto';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const psSrc = path.resolve(process.env.SHOWDOWN_SRC || path.join(here, '../ps-src/pokemon-showdown-master'));
const nodeModules = path.resolve(process.env.NODE_MODULES || path.join(here, '../sd/node_modules'));
const esbuild = createRequire(path.join(nodeModules, 'x.js'))('esbuild');

const patches = {
	'sim/dex.ts': s => s
		.replace("const DATA_DIR = path.resolve(__dirname, '../data');", "const DATA_DIR = 'data';")
		.replace("const MODS_DIR = path.resolve(DATA_DIR, './mods');", "const MODS_DIR = 'data/mods';")
		.replace('const dataObject = require(filePath);', 'const dataObject = (globalThis as any).__psData(filePath);')
		.replace('for (const mod of fs.readdirSync(MODS_DIR)) {', 'for (const mod of (globalThis as any).__psMods) {')
		.replace("const exported = require(path.resolve(DATA_DIR, 'aliases'));", "const exported = (globalThis as any).__psData('data/aliases');")
		.replace("import * as fs from 'fs';", '').replace("import * as path from 'path';", ''),
	'sim/dex-formats.ts': s => s
		.replace('customFormats = require(`${__dirname}/../config/custom-formats`).Formats;', "throw Object.assign(new Error('none'), { code: 'MODULE_NOT_FOUND' });")
		.replace('let Formats: AnyObject[] = require(`${__dirname}/../config/formats`).Formats;', "let Formats: AnyObject[] = (globalThis as any).__psData('config/formats').Formats;"),
	'sim/dex-text.ts': s => s
		.replace("const TEXT_DIR = path.resolve(__dirname, '../data/text');", "const TEXT_DIR = 'data/text';")
		.replace("import * as path from 'path';", '')
		.replace('return require(filePath)[exportName];', 'return {};'),
	'sim/teams.ts': s => s.replace(/TeamGenerator = require\(`[^`]*`\)\.default;/g, "throw new Error('Random teams are not included');"),
	'sim/dex-species.ts': s => s.replace("import { isDeepStrictEqual } from 'node:util';",
		"const isDeepStrictEqual = (a: any, b: any): boolean => JSON.stringify(a) === JSON.stringify(b);"),
	'sim/prng.ts': s => s.replace("globalThis.crypto = require('node:crypto');", "throw new Error('no crypto');"),
};

const patchPlugin = {
	name: 'showdown-patches',
	setup(build) {
		build.onResolve({ filter: /^@ps\// }, args => ({ path: path.join(psSrc, args.path.slice(4)) + (args.path.endsWith('.ts') ? '' : '.ts') }));
		build.onLoad({ filter: /\/sim\/[a-z-]+\.ts$/ }, args => {
			if (!args.path.startsWith(psSrc)) return undefined;
			const rel = 'sim/' + path.basename(args.path);
			let src = readFileSync(args.path, 'utf8');
			if (patches[rel]) {
				const out = patches[rel](src);
				src = out;
			}
			return { contents: src, loader: 'ts' };
		});
	},
};

// --- The newest Champions regulation on Showdown (so a new regulation needs no code change) ---
function championsFormats() {
	const src = readFileSync(path.join(psSrc, 'config/formats.ts'), 'utf8');
	const found = [];
	const re = /\{\s*name:\s*"(\[Gen 9 Champions\] (VGC \d{4} Reg ([A-Z]-[A-Z])|BSS Reg ([A-Z]-[A-Z])))"/g;
	let m;
	while ((m = re.exec(src))) {
		// The format's object literal: from "{" to its matching "}"
		let depth = 0, end = m.index;
		for (let i = m.index; i < src.length; i++) {
			if (src[i] === '{') depth++;
			else if (src[i] === '}' && --depth === 0) { end = i + 1; break; }
		}
		const obj = new Function('return (' + src.slice(m.index, end) + ')')();
		if (/\(Bo3\)|Best of/.test(obj.name) || (obj.ruleset || []).some(r => /^Best of/.test(r))) continue;
		obj.ruleset = (obj.ruleset || []).filter(r => r !== 'VGC Timer' && !/^Best of/.test(r));
		delete obj.bestOfDefault;
		found.push({ obj, reg: m[3] || m[4], doubles: !!m[3] });
	}
	const newest = list => list.sort((a, b) => a.reg < b.reg ? 1 : -1)[0];
	const d = newest(found.filter(f => f.doubles)), sg = newest(found.filter(f => !f.doubles));
	if (!d || !sg) throw new Error('No Champions VGC/BSS formats found in config/formats.ts');
	const id = n => n.toLowerCase().replace(/[^a-z0-9]/g, '');
	return {
		regulation: d.reg > sg.reg ? d.reg : sg.reg,
		doubles: { id: id(d.obj.name), name: d.obj.name, reg: d.reg }, singles: { id: id(sg.obj.name), name: sg.obj.name, reg: sg.reg },
		formats: [d.obj, sg.obj],
	};
}

// --- Static table of the data files those formats need (base data + their mod and its parents) ---
const DATA_FILES = ['abilities', 'aliases', 'conditions', 'formats-data', 'items', 'moves', 'natures', 'pokedex', 'rulesets', 'scripts', 'typechart'];
const MOD_FILES = ['abilities', 'conditions', 'formats-data', 'items', 'moves', 'natures', 'pokedex', 'rulesets', 'scripts', 'typechart'];
function writeDataMap(info) {
	const mods = [];
	let mod = info.formats[0].mod;
	while (mod && mod !== 'base' && !mods.includes(mod) && existsSync(path.join(psSrc, 'data/mods', mod))) {
		mods.push(mod);
		const scripts = path.join(psSrc, 'data/mods', mod, 'scripts.ts');
		const inh = existsSync(scripts) ? /inherit:\s*'([a-z0-9]+)'/.exec(readFileSync(scripts, 'utf8')) : null;
		mod = inh ? inh[1] : null;
	}
	for (const f of info.formats) if (f.mod !== info.formats[0].mod) throw new Error(`Formats use different mods: ${info.formats.map(x => x.mod)}`);
	const lines = ['// Generated by build.mjs: the Showdown data files of the newest Champions formats.', ''];
	const entries = [];
	let n = 0;
	const add = (key, file) => { const v = `D${n++}`; lines.push(`import * as ${v} from '@ps/${file}';`); entries.push(`\t'${key}': ${v},`); };
	for (const f of DATA_FILES) add(`data/${f}`, `data/${f}`);
	for (const m of mods) for (const f of MOD_FILES) if (existsSync(path.join(psSrc, 'data/mods', m, f + '.ts'))) add(`data/mods/${m}/${f}`, `data/mods/${m}/${f}`);
	lines.push('', `const Formats = ${JSON.stringify(info.formats, null, '\t')};`, '', 'const DATA: { [path: string]: any } = {', ...entries,
		"\t'data/learnsets': { Learnsets: {} }, 'data/pokemongo': { PokemonGoData: {} }, 'config/formats': { Formats },", '};', '',
		'(globalThis as any).__psMods = ' + JSON.stringify(mods) + ';',
		'(globalThis as any).__psData = (p: string) => {',
		"\tconst key = p.replace(/^.*?(data\\/|config\\/)/, '$1').replace(/\\.(ts|js)$/, '');",
		'\tif (key in DATA) return DATA[key];',
		"\tconst e: any = new Error(`Cannot find module '${key}'`);",
		"\te.code = 'MODULE_NOT_FOUND';",
		'\tthrow e;', '};', '');
	writeFileSync(path.join(here, 'generated-data-map.ts'), lines.join('\n'));
	return mods;
}

const info = championsFormats();
const mods = writeDataMap(info);
console.log(`Regulation ${info.regulation}: ${info.doubles.name} + ${info.singles.name} (mods: ${mods.join(', ')})`);

const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const entry = path.resolve(here, args[0] || 'entry.ts');
const outfile = path.resolve(here, args[1] || 'out/showdown.js');
await esbuild.build({
	entryPoints: [entry], bundle: true, outfile, format: 'iife', platform: 'neutral', target: 'es2020',
	minify: process.argv.includes('--minify'), legalComments: 'none', logLevel: 'warning',
	nodePaths: [nodeModules], mainFields: ['module', 'main'],
	banner: { js: '// Pokémon Showdown battle engine (MIT, github.com/smogon/pokemon-showdown), Champions mod only, + Champions Team Lab AI. Built by scripts/showdown/build.mjs' },
	plugins: [patchPlugin],
	define: {
		'process.env.NODE_ENV': '"production"',
		'__CTL_INFO__': JSON.stringify({ regulation: info.regulation, doubles: info.doubles, singles: info.singles }),
	},
});
const bytes = readFileSync(outfile);
// Manifest read by the app's updater (same API number as ChampionsShowdown.version in entry.ts)
const manifest = {
	api: 1, built: new Date().toISOString().slice(0, 16).replace('T', ' '), regulation: info.regulation,
	doublesFormat: info.doubles.name, singlesFormat: info.singles.name, bytes: bytes.length,
	sha256: createHash('sha256').update(bytes).digest('hex'),
};
writeFileSync(path.join(path.dirname(outfile), 'showdown-version.json'), JSON.stringify(manifest, null, 1) + '\n');
console.log('built', outfile, (bytes.length / 1024).toFixed(0), 'KB', manifest.sha256.slice(0, 12));
