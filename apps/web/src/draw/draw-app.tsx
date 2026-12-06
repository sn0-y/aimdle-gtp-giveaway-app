import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
	DEFAULT_CONFIG,
	type DrawConfig,
	type Entrant,
	type Heat,
	heatWinners,
	key,
	makeHeats,
	needsShortlist,
	ordinal,
	PERSONAS,
	parseEntrants,
	perHeat,
	planHeat,
	type RacePlan,
	ranking,
	sampleText,
	weightedShortlist,
} from "./engine";
import { type RaceFx, RaceView } from "./race-view";

type Screen = "upload" | "draw" | "results";
type Phase =
	| "pool"
	| "shortlisting"
	| "shortlisted"
	| "ready"
	| "countdown"
	| "racing"
	| "heatDone"
	| "done";

type Runtime = {
	plan: RacePlan;
	simT: number;
	comm: string[];
	lastSay: number;
	prevLead: number | null;
	prevTop: number[] | null;
	phase: string;
	finished: Set<number>;
	skillOn: Record<number, { until: number; color: string }>;
	cut: RaceFx["cut"];
	banner: RaceFx["banner"];
	pfShown: boolean;
	ph: number;
};

const EMPTY_FX: RaceFx = {
	comm: [],
	cut: null,
	banner: null,
	skillOn: {},
	phase: "Start",
	seq: 0,
};

export function DrawApp({ config = DEFAULT_CONFIG }: { config?: DrawConfig }) {
	const cfg = config;
	const [screen, setScreen] = useState<Screen>("upload");
	const [text, setText] = useState("");
	const [fileNote, setFileNote] = useState("");
	const [entrants, setEntrants] = useState<Entrant[]>([]);
	const [alive, setAlive] = useState<boolean[] | null>(null);
	const [shortlist, setShortlist] = useState<Entrant[] | null>(null);
	const [heats, setHeats] = useState<Heat[]>([]);
	const [cur, setCur] = useState(0);
	const [phase, setPhase] = useState<Phase>("ready");
	const [t, setT] = useState(0);
	const [reveal, setReveal] = useState(false);
	const [fx, setFx] = useState<RaceFx>(EMPTY_FX);

	const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
	const raf = useRef<number | null>(null);
	const rt = useRef<Runtime | null>(null);
	const heatsRef = useRef<Heat[]>([]);
	heatsRef.current = heats;

	const later = (fn: () => void, ms: number) => {
		timers.current.push(setTimeout(fn, ms));
	};
	const stopAll = useCallback(() => {
		for (const id of timers.current) clearTimeout(id);
		timers.current = [];
		if (raf.current !== null) cancelAnimationFrame(raf.current);
		raf.current = null;
	}, []);
	useEffect(() => stopAll, [stopAll]);

	const parsed = parseEntrants(text);

	// ---------- Upload ----------
	const startDraw = () => {
		stopAll();
		rt.current = null;
		const list = parsed.list.slice();
		setEntrants(list);
		setAlive(null);
		setShortlist(null);
		setCur(0);
		setReveal(false);
		setT(0);
		setFx(EMPTY_FX);
		if (needsShortlist(cfg, list.length)) {
			setHeats([]);
			setPhase("pool");
		} else {
			setHeats(makeHeats(cfg, list));
			setPhase("ready");
		}
		setScreen("draw");
	};

	// ---------- Shortlist ----------
	const runShortlist = () => {
		const { keep, cut } = weightedShortlist(entrants, cfg.shortlistSize);
		let a = entrants.map(() => true);
		setAlive(a);
		setPhase("shortlisting");
		const waves = 9;
		const per = Math.ceil(cut.length / waves);
		for (let w = 0; w < waves; w++) {
			later(
				() => {
					a = a.slice();
					for (const i of cut.slice(w * per, (w + 1) * per)) a[i] = false;
					setAlive(a);
				},
				500 + w * (380 + w * 70),
			);
		}
		later(
			() => {
				setShortlist(keep.map((i) => entrants[i] as Entrant));
				setPhase("shortlisted");
			},
			500 + waves * (380 + waves * 70) + 400,
		);
	};

	const toHeats = () => {
		setHeats(makeHeats(cfg, shortlist ?? []));
		setCur(0);
		setPhase("ready");
	};

	// ---------- Race ----------
	const pushFx = () => {
		const r = rt.current;
		if (!r) return;
		setFx((f) => ({
			comm: r.comm,
			cut: r.cut,
			banner: r.banner,
			skillOn: { ...r.skillOn },
			phase: r.phase || "Start",
			seq: f.seq + 1,
		}));
	};

	const say = (line: string) => {
		const r = rt.current;
		if (!r) return;
		r.comm = [line, ...r.comm].slice(0, 2);
		r.lastSay = r.simT;
	};

	const personaName = (h: Heat, i: number) =>
		PERSONAS[h.traits[i]?.persona ?? 0]?.name ?? "Cart";

	const tickEvents = (h: Heat) => {
		const r = rt.current;
		if (!r) return;
		const rows = ranking(h, r.simT);
		const ph = r.ph;
		const lead = rows[0];
		if (!lead) return;
		const lp = lead.p;
		const nextPhase =
			lp < 0.12
				? "Start"
				: lp < 0.55
					? "Mid race"
					: lp < 0.8
						? "Final corner"
						: "Last spurt";
		if (nextPhase !== r.phase) {
			if (r.phase) {
				r.banner = { text: nextPhase, size: 84, k: r.simT };
				const shown = r.banner;
				later(() => {
					if (rt.current === r && r.banner === shown) r.banner = null;
				}, 1100);
			}
			r.phase = nextPhase;
			if (nextPhase === "Final corner") {
				const closer = rows
					.slice(ph)
					.find((row) => personaName(h, row.i) === "Closer");
				say(
					closer
						? `Final corner. Watch closer ${closer.e.name} on the outside.`
						: `Into the final corner, ${lead.e.name} leads the pack.`,
				);
			}
			if (nextPhase === "Last spurt")
				say(`Last spurt. Who takes the ${ph} winning spots?`);
		}
		for (const s of r.plan.skills) {
			if (!s.fired && r.simT >= s.at) {
				s.fired = true;
				r.skillOn[s.i] = { until: r.simT + 2000, color: s.color };
				const name = h.entrants[s.i]?.name ?? "";
				const shown = { skill: s.skill, name, color: s.color, k: r.simT };
				r.cut = shown;
				say(`${name} fires ${s.skill}.`);
				later(() => {
					if (r.cut === shown) r.cut = null;
				}, 1700);
			}
		}
		for (const k of Object.keys(r.skillOn)) {
			const on = r.skillOn[Number(k)];
			if (on && r.simT > on.until) delete r.skillOn[Number(k)];
		}
		for (const row of rows) {
			if (row.p >= 1 && !r.finished.has(row.i)) {
				r.finished.add(row.i);
				const place = r.finished.size;
				if (place === 1) say(`${row.e.name} crosses the line first.`);
				else if (place === ph)
					say(`${row.e.name} takes the last winning spot.`);
				else if (place === ph + 1)
					say(`So close for ${row.e.name}, ${ordinal(place)} by a whisker.`);
				else if (place < ph) say(`${row.e.name} finishes ${ordinal(place)}.`);
			}
		}
		if (lp < 1 && r.simT - r.lastSay > 1100) {
			if (r.prevLead !== null && r.prevLead !== lead.i && r.simT > 1200) {
				say(`${personaName(h, lead.i)} ${lead.e.name} takes the lead.`);
			} else if (r.prevTop && lp > 0.3) {
				const top = rows.slice(0, ph).map((row) => row.i);
				const moved = top.find((i) => !r.prevTop?.includes(i));
				if (moved !== undefined) {
					const row = rows.find((x) => x.i === moved);
					if (row)
						say(
							`${personaName(h, row.i)} ${row.e.name} moves into the winning spots.`,
						);
				}
			}
		}
		r.prevLead = lead.i;
		r.prevTop = rows.slice(0, ph).map((row) => row.i);
	};

	const runHeat = () => {
		const h0 = heats[cur];
		if (!h0) return;
		const isLast = cur === heats.length - 1;
		const plan = planHeat(cfg, h0, cur, isLast);
		const h: Heat = { ...h0, order: plan.order, prof: plan.prof };
		setHeats((hs) => hs.map((x, i) => (i === cur ? h : x)));
		rt.current = {
			plan,
			simT: 0,
			comm: [],
			lastSay: -9999,
			prevLead: null,
			prevTop: null,
			phase: "",
			finished: new Set(),
			skillOn: {},
			cut: null,
			banner: null,
			pfShown: false,
			ph: perHeat(cfg, cur),
		};
		setT(0);
		setPhase("countdown");
		["3", "2", "1", "Go"].forEach((b, j) => {
			later(() => {
				const r = rt.current;
				if (!r) return;
				r.banner = { text: b, size: b === "Go" ? 120 : 140, k: j };
				pushFx();
			}, j * 650);
		});
		later(() => {
			const r = rt.current;
			if (!r) return;
			r.banner = null;
			say(
				`And they are off. ${h.entrants.length} carts, ${r.ph} winning spots.`,
			);
			setPhase("racing");
			pushFx();
			let last: number | null = null;
			const step = (now: number) => {
				const run = rt.current;
				if (!run) return;
				if (last === null) last = now;
				const dt = Math.min(50, now - last);
				last = now;
				let scale = 1;
				if (
					run.plan.photo &&
					run.simT > run.plan.lastWinT - 520 &&
					run.simT < run.plan.lastWinT + 260
				) {
					scale = 0.2;
					if (!run.pfShown) {
						run.pfShown = true;
						run.banner = { text: "Photo finish", size: 72, k: run.simT };
						say("It is neck and neck for the last winning spot.");
					}
				} else if (
					run.pfShown &&
					run.banner?.text === "Photo finish" &&
					run.simT >= run.plan.lastWinT + 260
				) {
					run.banner = null;
				}
				run.simT += dt * scale;
				tickEvents(h);
				setT(run.simT);
				pushFx();
				if (run.simT < run.plan.endT) {
					raf.current = requestAnimationFrame(step);
				} else {
					raf.current = null;
					say("That is the heat. Results are in.");
					pushFx();
					later(() => {
						setReveal(true);
						setPhase("heatDone");
					}, 900);
				}
			};
			raf.current = requestAnimationFrame(step);
		}, 4 * 650);
	};

	const dropWinner = (e: Entrant) => {
		setHeats((hs) =>
			hs.map((h, i) =>
				i === cur ? { ...h, removed: new Set([...h.removed, key(e)]) } : h,
			),
		);
	};

	const nextHeat = () => {
		const isLast = cur === heats.length - 1;
		setHeats((hs) => hs.map((h, i) => (i === cur ? { ...h, done: true } : h)));
		setReveal(false);
		rt.current = null;
		setFx(EMPTY_FX);
		if (isLast) {
			setPhase("done");
			setCur(heats.length);
			setScreen("results");
		} else {
			setPhase("ready");
			setCur(cur + 1);
			setT(0);
		}
	};

	// ---------- Results ----------
	const winners = heats.flatMap((h, i) =>
		h.done ? heatWinners(cfg, h, i) : [],
	);

	const copyList = async () => {
		const txt = winners
			.map((w, i) => `${i + 1}. ${w.name}${w.id ? ` (<@${w.id}>)` : ""}`)
			.join("\n");
		try {
			await navigator.clipboard.writeText(txt);
			toast.success("Winner list copied");
		} catch {
			toast.error("Copy blocked by the browser");
		}
	};

	const downloadCsv = () => {
		const rows = ["place,username,discord_id,days"].concat(
			winners.map(
				(w, i) => `${i + 1},"${w.name.replace(/"/g, '""')}",${w.id},${w.days}`,
			),
		);
		const url = URL.createObjectURL(
			new Blob([rows.join("\n")], { type: "text/csv" }),
		);
		const a = document.createElement("a");
		a.href = url;
		a.download = "aimdle-giveaway-winners.csv";
		a.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	};

	const newDraw = () => {
		stopAll();
		rt.current = null;
		setEntrants([]);
		setHeats([]);
		setCur(0);
		setPhase("ready");
		setReveal(false);
		setAlive(null);
		setShortlist(null);
		setFx(EMPTY_FX);
		setScreen("upload");
	};

	// ---------- Render ----------
	if (screen === "upload") {
		return (
			<UploadScreen
				cfg={cfg}
				text={text}
				fileNote={fileNote}
				parsed={parsed}
				onText={setText}
				onFile={(name, content) => {
					setText(content);
					setFileNote(`Loaded ${name}`);
				}}
				onSample={() => {
					setText(sampleText());
					setFileNote("");
				}}
				onStart={startDraw}
			/>
		);
	}

	if (screen === "results") {
		return (
			<ResultsScreen
				winners={winners}
				onCopy={copyList}
				onDownload={downloadCsv}
				onNew={newDraw}
			/>
		);
	}

	return (
		<RaceView
			cfg={cfg}
			entrants={entrants}
			alive={alive}
			heats={heats}
			cur={cur}
			phase={phase}
			t={t}
			fx={fx}
			reveal={reveal}
			winners={winners}
			onShortlist={runShortlist}
			onToHeats={toHeats}
			onRunHeat={runHeat}
			onDrop={dropWinner}
			onNext={nextHeat}
		/>
	);
}

function UploadScreen({
	cfg,
	text,
	fileNote,
	parsed,
	onText,
	onFile,
	onSample,
	onStart,
}: {
	cfg: DrawConfig;
	text: string;
	fileNote: string;
	parsed: { list: Entrant[]; merged: number; tickets: number };
	onText: (v: string) => void;
	onFile: (name: string, content: string) => void;
	onSample: () => void;
	onStart: () => void;
}) {
	const n = parsed.list.length;
	const enough = n >= cfg.winners;
	const note = !enough
		? `Needs ${cfg.winners} or more`
		: needsShortlist(cfg, n)
			? `Weighted shortlist of ${cfg.shortlistSize} · ${cfg.heats} heats`
			: `${cfg.heats} heats`;

	return (
		<main
			style={{
				flex: 1,
				minHeight: 0,
				boxSizing: "border-box",
				padding: "32px 40px",
				display: "grid",
				gridTemplateColumns: "680px 1fr",
				gap: 32,
			}}
		>
			<section className="card" style={{ gap: 14, padding: 26 }}>
				<div
					style={{
						display: "flex",
						alignItems: "baseline",
						justifyContent: "space-between",
					}}
				>
					<h2 className="card-title">Add the eligible entrants</h2>
					<button type="button" className="btn link" onClick={onSample}>
						Load sample list
					</button>
				</div>
				<label
					htmlFor="entrants"
					className="meta"
					style={{ color: "var(--fog)" }}
				>
					One per line: username, user ID, days checked in. Repeated names are
					added up.
				</label>
				<textarea
					id="entrants"
					className="entrants"
					value={text}
					onChange={(e) => onText(e.target.value)}
					placeholder={
						"snowy, 123456789012345678, 5\nkiara, 234567890123456789, 2"
					}
				/>
				<div style={{ display: "flex", alignItems: "center", gap: 12 }}>
					<label className="btn" style={{ cursor: "pointer" }}>
						Upload CSV
						<input
							type="file"
							accept=".csv,.txt"
							style={{ position: "absolute", width: 1, height: 1, opacity: 0 }}
							onChange={(e) => {
								const f = e.target.files?.[0];
								if (!f) return;
								f.text().then((content) => onFile(f.name, content));
							}}
						/>
					</label>
					<span className="meta">{fileNote}</span>
				</div>
			</section>
			<section
				style={{
					display: "flex",
					flexDirection: "column",
					gap: 18,
					minHeight: 0,
				}}
			>
				<div
					style={{
						display: "grid",
						gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
						gap: 8,
					}}
				>
					<div
						className="tile"
						style={{ background: "var(--bg2)", padding: 16 }}
					>
						<b style={{ fontSize: 34 }}>{n.toLocaleString("en-US")}</b>
						<span style={{ color: "var(--muted)" }}>entrants</span>
					</div>
					<div
						className="tile"
						style={{ background: "var(--bg2)", padding: 16 }}
					>
						<b style={{ fontSize: 34 }}>
							{parsed.tickets.toLocaleString("en-US")}
						</b>
						<span style={{ color: "var(--muted)" }}>check-in days</span>
					</div>
					<div
						className="tile"
						style={{
							background: "var(--hero)",
							color: "var(--ink)",
							padding: 16,
						}}
					>
						<b style={{ fontSize: 34 }}>{cfg.winners}</b>
						<span>winners to draw</span>
					</div>
				</div>
				<div className="card" style={{ flex: 1, gap: 10 }}>
					<h3 className="card-title" style={{ fontSize: "1.15rem" }}>
						Preview
					</h3>
					{n > 0 ? (
						<>
							<ol style={{ margin: 0, padding: 0, listStyle: "none" }}>
								{parsed.list.slice(0, 7).map((p) => (
									<li
										key={key(p)}
										style={{
											display: "flex",
											justifyContent: "space-between",
											gap: 12,
											padding: "7px 0",
											borderBottom: "1px solid var(--line)",
											fontSize: 15,
										}}
									>
										<span style={{ fontWeight: 600, flex: 1, minWidth: 0 }}>
											{p.name}
										</span>
										<span
											style={{
												color: "var(--muted)",
												font: "500 13px/1.6 var(--font-mono)",
											}}
										>
											{p.id || "no ID"}
										</span>
										<span
											style={{
												flex: "none",
												width: 64,
												textAlign: "right",
												fontWeight: 600,
												color: "var(--fog)",
											}}
										>
											{p.days} {p.days === 1 ? "day" : "days"}
										</span>
									</li>
								))}
							</ol>
							{n > 7 ? (
								<span className="meta" style={{ fontSize: 13 }}>
									and {(n - 7).toLocaleString("en-US")} more
								</span>
							) : null}
						</>
					) : (
						<p style={{ margin: 0, color: "var(--muted)" }}>No entrants yet.</p>
					)}
				</div>
				<div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
					<button
						type="button"
						className="btn primary"
						style={{ padding: "16px 24px", fontSize: 18 }}
						disabled={!enough}
						onClick={onStart}
					>
						Start the draw
					</button>
					<span className="meta" style={{ textAlign: "center", fontSize: 13 }}>
						{note}
					</span>
				</div>
			</section>
		</main>
	);
}

function ResultsScreen({
	winners,
	onCopy,
	onDownload,
	onNew,
}: {
	winners: Entrant[];
	onCopy: () => void;
	onDownload: () => void;
	onNew: () => void;
}) {
	return (
		<main
			style={{
				flex: 1,
				minHeight: 0,
				boxSizing: "border-box",
				padding: "28px 40px",
				display: "grid",
				gridTemplateColumns: "360px 1fr",
				gap: 40,
			}}
		>
			<section
				style={{
					display: "flex",
					flexDirection: "column",
					gap: 16,
					justifyContent: "center",
				}}
			>
				<h2
					style={{
						margin: 0,
						font: "800 68px/0.95 var(--font-display)",
						letterSpacing: "-0.045em",
						textWrap: "balance",
					}}
				>
					{winners.length} winners
				</h2>
				<p style={{ margin: 0, color: "var(--fog)", fontSize: 18 }}>
					$10 gift card each.
				</p>
				<div
					style={{
						display: "flex",
						flexDirection: "column",
						gap: 10,
						marginTop: 8,
					}}
				>
					<button
						type="button"
						className="btn primary"
						style={{ padding: "14px 24px", fontSize: 17 }}
						onClick={onCopy}
					>
						Copy winner list
					</button>
					<button type="button" className="btn" onClick={onDownload}>
						Download CSV
					</button>
					<button type="button" className="btn quiet" onClick={onNew}>
						Start a new draw
					</button>
				</div>
			</section>
			<section className="card" style={{ padding: 24 }}>
				<ol
					style={{
						margin: 0,
						padding: 0,
						listStyle: "none",
						display: "grid",
						gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
						gridAutoFlow: "column",
						gridTemplateRows: "repeat(10, minmax(0, 1fr))",
						columnGap: 24,
						height: "100%",
					}}
				>
					{winners.map((w, i) => (
						<li
							key={key(w)}
							style={{
								display: "flex",
								alignItems: "center",
								gap: 12,
								borderBottom: "1px solid var(--line)",
								minWidth: 0,
							}}
						>
							<span
								style={{
									flex: "none",
									width: 30,
									height: 26,
									borderRadius: 8,
									display: "inline-flex",
									alignItems: "center",
									justifyContent: "center",
									font: "800 13px/1 var(--font-display)",
									background: "var(--hero)",
									color: "var(--ink)",
								}}
							>
								{i + 1}
							</span>
							<span
								style={{
									font: "600 16px/1.3 var(--font-body)",
									flex: 1,
									whiteSpace: "nowrap",
									overflow: "hidden",
									textOverflow: "ellipsis",
								}}
							>
								{w.name}
							</span>
							<span
								style={{
									font: "500 12.5px/1.3 var(--font-mono)",
									color: "var(--muted)",
								}}
							>
								{w.id}
							</span>
						</li>
					))}
				</ol>
			</section>
		</main>
	);
}
