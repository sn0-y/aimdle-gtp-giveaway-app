// Draw logic. Every random pick uses crypto.getRandomValues; the race animation only
// plays out a finishing order that is decided before the race starts.

/** `days` is how many days the entrant checked in: one shortlist ticket per day. */
export type Entrant = { name: string; id: string; days: number };

export type Persona = {
	name: string;
	skill: string;
	noise: number;
	shape: (f: number) => number;
};

export const PERSONAS: Persona[] = [
	{
		name: "Front runner",
		skill: "Early jump",
		noise: 0.7,
		shape: (f) => 1.35 - 0.6 * f,
	},
	{
		name: "Closer",
		skill: "Final kick",
		noise: 0.7,
		shape: (f) => (f < 0.6 ? 0.8 : 1.45),
	},
	{
		name: "Stalker",
		skill: "Slipstream",
		noise: 0.7,
		shape: (f) => (f < 0.65 ? 0.95 : 1.3),
	},
	{ name: "Steady", skill: "Second wind", noise: 0.4, shape: () => 1 },
	{ name: "Wildcard", skill: "Wild swing", noise: 1.3, shape: () => 1 },
];

export const CART_COLORS = [
	"#ff8a99",
	"#8fd8ff",
	"#a8f0cb",
	"#c7b0ff",
	"#f0a878",
	"#84fff0",
	"#5cc8ff",
	"#b99cff",
	"#67d1c3",
];

export type Trait = { color: string; persona: number };

export type Profile = { T: number; c: number[]; v: number[]; avg: number };

export type Heat = {
	entrants: Entrant[];
	traits: Trait[];
	/** Finishing order, decided when the heat starts. */
	order: Entrant[] | null;
	/** Speed profile per entrant index. */
	prof: Profile[] | null;
	removed: Set<string>;
	done: boolean;
};

export type DrawConfig = {
	winners: number;
	heats: number;
	shortlistSize: number;
	raceSeconds: number;
};

export const DEFAULT_CONFIG: DrawConfig = {
	winners: 20,
	heats: 5,
	shortlistSize: 40,
	raceSeconds: 20,
};

export const key = (e: Entrant) => `${e.name}|${e.id}`;

export function rand(n: number) {
	const a = new Uint32Array(1);
	crypto.getRandomValues(a);
	return (a[0] ?? 0) % n;
}

export function rand01() {
	const a = new Uint32Array(1);
	crypto.getRandomValues(a);
	return (a[0] ?? 0) / 4294967296;
}

export function shuffle<T>(arr: T[]): T[] {
	for (let i = arr.length - 1; i > 0; i--) {
		const j = rand(i + 1);
		[arr[i], arr[j]] = [arr[j] as T, arr[i] as T];
	}
	return arr;
}

export function ordinal(n: number) {
	const s = ["th", "st", "nd", "rd"];
	const v = n % 100;
	return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
}

/**
 * Reads `username, discord_id, days` lines (ID and days optional).
 * A person listed on several rows is merged and their days are added up,
 * so an export with one row per check-in works too: each row without a
 * days value counts as one day.
 */
export function parseEntrants(text: string) {
	const lines = text.split(/\r?\n/);
	const byKey = new Map<string, Entrant>();
	let merged = 0;
	lines.forEach((raw, i) => {
		const line = raw.trim();
		if (!line) return;
		const parts = line
			.split(/[,\t;]/)
			.map((p) => p.trim().replace(/^"|"$/g, ""));
		const name = parts[0] ?? "";
		const id = (parts[1] ?? "").replace(/\D/g, "");
		const daysRaw = Number.parseInt(parts[2] ?? "", 10);
		if (i === 0 && /user|name/i.test(name) && !id) return;
		if (!name) return;
		const days = Number.isFinite(daysRaw) && daysRaw > 0 ? daysRaw : 1;
		const k = id || name.toLowerCase();
		const existing = byKey.get(k);
		if (existing) {
			existing.days += days;
			merged++;
			return;
		}
		byKey.set(k, { name, id, days });
	});
	const list = [...byKey.values()];
	const tickets = list.reduce((sum, e) => sum + e.days, 0);
	return { list, merged, tickets };
}

export function perHeat(cfg: DrawConfig, i: number) {
	return (
		Math.floor(cfg.winners / cfg.heats) + (i < cfg.winners % cfg.heats ? 1 : 0)
	);
}

export function needsShortlist(cfg: DrawConfig, n: number) {
	return n > cfg.shortlistSize;
}

/**
 * Weighted random sample without replacement (Efraimidis–Spirakis):
 * each entrant gets the key u^(1/days) with u uniform in (0, 1], and the
 * `size` highest keys are kept. This is the same as drawing tickets from a hat
 * one at a time, where each entrant holds one ticket per check-in day and their
 * other tickets are removed once they are picked.
 * Returns the kept indexes, then the cut indexes in random order.
 */
export function weightedShortlist(list: Entrant[], size: number) {
	const keyed = list.map((e, i) => {
		const u = 1 - rand01();
		return { i, k: Math.log(u) / Math.max(1, e.days) };
	});
	keyed.sort((a, b) => b.k - a.k);
	const keep = keyed.slice(0, size).map((x) => x.i);
	const cut = shuffle(keyed.slice(size).map((x) => x.i));
	return { keep, cut };
}

export function makeHeats(cfg: DrawConfig, list: Entrant[]): Heat[] {
	const heats: Heat[] = Array.from({ length: cfg.heats }, () => ({
		entrants: [],
		traits: [],
		order: null,
		prof: null,
		removed: new Set<string>(),
		done: false,
	}));
	for (const [i, e] of shuffle(list.slice()).entries()) {
		heats[i % cfg.heats]?.entrants.push(e);
	}
	for (const h of heats) {
		const cs = shuffle(CART_COLORS.slice());
		h.traits = h.entrants.map((_, j) => ({
			color: cs[j % cs.length] as string,
			persona: rand(PERSONAS.length),
		}));
	}
	return heats;
}

export function makeProfile(
	T: number,
	endBoost: number,
	personaIndex: number,
): Profile {
	const P = PERSONAS[personaIndex] ?? (PERSONAS[0] as Persona);
	const K = 18;
	const v: number[] = [];
	for (let k = 0; k < K; k++) {
		let x = P.shape(k / (K - 1)) * (1 + (rand01() - 0.5) * P.noise);
		if (rand01() < 0.12) x += 0.4 * P.noise;
		v.push(Math.max(0.25, x));
	}
	if (endBoost) v[K - 1] = endBoost;
	const s = v.reduce((a, b) => a + b, 0);
	const c = [0];
	for (let k = 0; k < K; k++) c.push((c[k] as number) + (v[k] as number) / s);
	return { T, c, v, avg: s / K };
}

/** Progress along the track (0–1) at simulated time t. */
export function position(p: Profile, t: number) {
	if (t <= 0) return 0;
	if (t >= p.T) return 1;
	const f = (t / p.T) * (p.c.length - 1);
	const i = Math.floor(f);
	const r = f - i;
	const a = p.c[i] as number;
	const b = p.c[i + 1] as number;
	return a + (b - a) * r;
}

export type RankRow = { i: number; e: Entrant; p: number; T: number };

export function ranking(h: Heat, t: number): RankRow[] {
	const rows = h.entrants.map((e, i) => {
		const prof = h.prof?.[i];
		return {
			i,
			e,
			p: prof ? position(prof, h.done ? 1e12 : t) : 0,
			T: prof?.T ?? 0,
		};
	});
	rows.sort((a, b) => {
		const fa = a.p >= 1;
		const fb = b.p >= 1;
		if (fa && fb) return a.T - b.T;
		if (fa !== fb) return fa ? -1 : 1;
		return b.p - a.p;
	});
	return rows;
}

export type Skill = {
	i: number;
	at: number;
	skill: string;
	color: string;
	fired: boolean;
};

export type RacePlan = {
	order: Entrant[];
	prof: Profile[];
	skills: Skill[];
	photo: boolean;
	lastWinT: number;
	endT: number;
};

/** Decides the finishing order and builds speed profiles that end in that order. */
export function planHeat(
	cfg: DrawConfig,
	h: Heat,
	heatIndex: number,
	isLast: boolean,
): RacePlan {
	const n = h.entrants.length;
	const ph = perHeat(cfg, heatIndex);
	const base = cfg.raceSeconds * 1000 * (isLast ? 1.15 : 1);
	const order = shuffle(h.entrants.slice());
	const photo = n > ph && (isLast || rand01() < 0.6);
	const gapW = Math.min(150, 700 / Math.max(ph, 1));
	const gapL = Math.min(110, 1400 / Math.max(n - ph, 1));
	const prof: Profile[] = new Array(n);
	const finish: number[] = [];
	order.forEach((e, r) => {
		let T: number;
		let boost = 0;
		if (r < ph) T = base + r * gapW;
		else if (r === ph && photo) {
			T = base + (ph - 1) * gapW + 60;
			boost = 2.1;
		} else T = base + ph * gapW + 140 + (r - ph) * gapL;
		if (r === ph - 1 && photo) boost = 1.5;
		const idx = h.entrants.indexOf(e);
		prof[idx] = makeProfile(T, boost, h.traits[idx]?.persona ?? 0);
		finish.push(T);
	});

	const cand: { i: number; r: number; at: number }[] = [];
	prof.forEach((p, i) => {
		for (let k = 2; k < 16; k++)
			cand.push({ i, r: (p.v[k] as number) / p.avg, at: (p.T * k) / 18 });
	});
	cand.sort((a, b) => b.r - a.r);
	const skills: Skill[] = [];
	const used = new Set<number>();
	for (const cd of cand) {
		if (skills.length >= (isLast ? 3 : 2)) break;
		if (used.has(cd.i) || cd.at < 3000) continue;
		if (skills.some((s) => Math.abs(s.at - cd.at) < 5500)) continue;
		used.add(cd.i);
		const tr = h.traits[cd.i] ?? { color: "#67d1c3", persona: 0 };
		skills.push({
			i: cd.i,
			at: cd.at,
			skill: (PERSONAS[tr.persona] as Persona).skill,
			color: tr.color,
			fired: false,
		});
	}
	const lastWinner = order[ph - 1];
	const lastWinT = lastWinner
		? (prof[h.entrants.indexOf(lastWinner)] as Profile).T
		: 0;
	return {
		order,
		prof,
		skills,
		photo,
		lastWinT,
		endT: Math.max(...finish) + 300,
	};
}

export function heatWinners(cfg: DrawConfig, h: Heat, i: number) {
	if (!h.order) return [];
	return h.order
		.filter((e) => !h.removed.has(key(e)))
		.slice(0, perHeat(cfg, i));
}

export function sampleText(n = 140) {
	const first = [
		"nova",
		"kairo",
		"mint",
		"raze",
		"echo",
		"pixel",
		"juno",
		"vex",
		"ludo",
		"sable",
		"orbit",
		"quill",
		"taro",
		"fizz",
		"wren",
		"zephyr",
		"blitz",
		"cobalt",
		"drift",
		"ember",
	];
	const out = ["username,discord_id,days"];
	for (let i = 0; i < n; i++)
		out.push(
			`sample_${first[i % 20]}${Math.floor(i / 20) + 1},100000000000${100000 + i},${1 + rand(6)}`,
		);
	return out.join("\n");
}
