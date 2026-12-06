import {
	type DrawConfig,
	type Entrant,
	type Heat,
	heatWinners,
	key,
	needsShortlist,
	ordinal,
	PERSONAS,
	perHeat,
	position,
	ranking,
} from "./engine";

export type RaceFx = {
	comm: string[];
	cut: { skill: string; name: string; color: string; k: number } | null;
	banner: { text: string; size: number; k: number } | null;
	skillOn: Record<number, { until: number; color: string }>;
	phase: string;
	seq: number;
};

const PHASE_COLORS: Record<string, string> = {
	Start: "#8fd8ff",
	"Mid race": "#a8f0cb",
	"Final corner": "#c7b0ff",
	"Last spurt": "#ff8a99",
};

const TRACK_PX = 3600;
const START_X = 240;
const VIEW_W = 720;

type Props = {
	cfg: DrawConfig;
	entrants: Entrant[];
	alive: boolean[] | null;
	heats: Heat[];
	cur: number;
	phase: string;
	t: number;
	fx: RaceFx;
	reveal: boolean;
	winners: Entrant[];
	onShortlist: () => void;
	onToHeats: () => void;
	onRunHeat: () => void;
	onDrop: (e: Entrant) => void;
	onNext: () => void;
};

export function RaceView(props: Props) {
	const { cfg, entrants, alive, heats, cur, phase, fx, reveal } = props;
	const hc = heats.length || cfg.heats;
	const heatIndex = Math.min(cur, hc - 1);
	const heat = heats[heatIndex];
	const inPool =
		phase === "pool" || phase === "shortlisting" || phase === "shortlisted";
	const racing =
		phase === "countdown" || phase === "racing" || phase === "heatDone";
	const isLastHeat = heatIndex === hc - 1;

	let stepName: string;
	let stepNum: string | number;
	let stepColor = "#67d1c3";
	let stepNote = "";
	if (phase === "pool" || phase === "shortlisting") {
		stepName = "Shortlist draw";
		stepNum = "S";
		stepColor = "#c7b0ff";
		const left = alive ? alive.filter(Boolean).length : entrants.length;
		stepNote = `${left.toLocaleString("en-US")} in the pool${entrants.length > 260 ? " · first 260 shown" : ""}`;
	} else if (phase === "shortlisted") {
		stepName = "Shortlist locked";
		stepNum = "S";
		stepColor = "#c7b0ff";
	} else {
		stepName = `Heat ${heatIndex + 1} of ${hc}`;
		stepNum = heatIndex + 1;
		if (isLastHeat) stepColor = "#ffd166";
	}

	let actLabel = "";
	let actSub = "";
	let act: (() => void) | undefined;
	if (phase === "pool") {
		actLabel = "Draw the shortlist";
		actSub = `${entrants.length.toLocaleString("en-US")} entrants down to ${cfg.shortlistSize}, weighted by check-ins`;
		act = props.onShortlist;
	} else if (phase === "shortlisting") {
		actLabel = "Drawing the shortlist";
	} else if (phase === "shortlisted") {
		actLabel = "Start the heats";
		actSub = `${cfg.shortlistSize} players · ${hc} heats`;
		act = props.onToHeats;
	} else if (phase === "ready") {
		actLabel = isLastHeat
			? "Start the final heat"
			: `Start heat ${heatIndex + 1}`;
		actSub = heat
			? `${heat.entrants.length} carts · top ${perHeat(cfg, heatIndex)} win`
			: "";
		act = props.onRunHeat;
	} else if (phase === "countdown" || phase === "racing") {
		actLabel = "Racing";
	} else if (phase === "heatDone") {
		actLabel = "Heat finished";
	} else {
		actLabel = "Draw complete";
	}

	return (
		<main
			style={{
				flex: 1,
				minHeight: 0,
				boxSizing: "border-box",
				padding: "20px 40px 28px",
				display: "grid",
				gridTemplateColumns: "1fr 440px",
				gap: 40,
			}}
		>
			<section
				style={{
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					gap: 18,
					minHeight: 0,
				}}
			>
				<div className="range">
					<div
						style={{
							position: "absolute",
							left: 20,
							top: 16,
							right: 20,
							display: "flex",
							justifyContent: "space-between",
							alignItems: "center",
							zIndex: 3,
						}}
					>
						<span className="chip">
							<i className="dot" style={{ background: stepColor }}>
								{stepNum}
							</i>
							{stepName}
						</span>
						<span className="meta">{stepNote}</span>
					</div>
					{inPool ? (
						<Pool
							entrants={entrants}
							alive={alive}
							locked={phase === "shortlisted"}
						/>
					) : heat ? (
						<Track {...props} heat={heat} heatIndex={heatIndex} />
					) : null}
				</div>
				<div style={{ width: 420 }}>
					<button type="button" className="play" disabled={!act} onClick={act}>
						{actLabel}
						<small>{actSub}</small>
					</button>
				</div>
			</section>

			{racing && heat ? (
				<LiveOrder
					cfg={cfg}
					heat={heat}
					heatIndex={heatIndex}
					t={props.t}
					fx={fx}
				/>
			) : (
				<RoadCard {...props} hc={hc} />
			)}

			{reveal && heat ? (
				<HeatResults
					cfg={cfg}
					heat={heat}
					heatIndex={heatIndex}
					isLast={isLastHeat}
					onDrop={props.onDrop}
					onNext={props.onNext}
				/>
			) : null}
		</main>
	);
}

function Pool({
	entrants,
	alive,
	locked,
}: {
	entrants: Entrant[];
	alive: boolean[] | null;
	locked: boolean;
}) {
	return (
		<div
			style={{
				position: "absolute",
				left: 20,
				right: 20,
				top: 64,
				bottom: 20,
				display: "flex",
				flexWrap: "wrap",
				alignContent: "flex-start",
				gap: 5,
				overflow: "hidden",
			}}
		>
			{entrants.slice(0, 260).map((e, i) => {
				const on = !alive || alive[i];
				const gold = locked && on;
				return (
					<span
						key={key(e)}
						style={{
							padding: "2px 8px",
							borderRadius: 999,
							font: "600 11.5px/1.5 var(--font-body)",
							whiteSpace: "nowrap",
							transition: "opacity 300ms, background 300ms",
							background: gold ? "#ffdb4d" : "#21254a",
							color: gold ? "#14162b" : "#d6d7e6",
							opacity: on ? 1 : 0.12,
						}}
					>
						{e.name}
						{e.days > 1 ? (
							<b style={{ marginLeft: 5, opacity: 0.7 }}>×{e.days}</b>
						) : null}
					</span>
				);
			})}
		</div>
	);
}

function Track({
	cfg,
	heat,
	heatIndex,
	phase,
	t,
	fx,
}: Props & { heat: Heat; heatIndex: number }) {
	const n = heat.entrants.length;
	const ph = perHeat(cfg, heatIndex);
	const finishWorld = START_X + TRACK_PX + 40;
	const rows = ranking(heat, t);
	const rankOf = new Map(rows.map((r, k) => [r.i, k]));
	const lead = rows[0]?.p ?? 0;
	const cam = Math.max(
		0,
		Math.min(
			START_X + lead * TRACK_PX - VIEW_W * 0.62,
			finishWorld + 90 - VIEW_W,
		),
	);
	const lh = Math.max(14, Math.floor(334 / Math.max(n, 1)));
	const small = lh < 30;
	const preRace = phase === "ready" || phase === "countdown";

	const markers: { x: number; label: string }[] = [];
	for (let m = 200; m < 1600; m += 200) {
		const x = START_X + (m / 1600) * TRACK_PX + 40 - cam;
		if (x > -60 && x < VIEW_W + 40)
			markers.push({ x, label: `${(1600 - m).toLocaleString("en-US")}m` });
	}

	return (
		<>
			<div
				style={{
					position: "absolute",
					left: 0,
					right: 0,
					top: 56,
					height: 352,
					overflow: "hidden",
				}}
			>
				<div
					style={{
						position: "absolute",
						left: 0,
						right: 0,
						top: 0,
						height: 18,
						borderBottom: "1px solid #fff3df1a",
					}}
				/>
				{markers.map((m) => (
					<div
						key={m.label}
						aria-hidden="true"
						style={{
							position: "absolute",
							left: m.x,
							top: 0,
							bottom: 0,
							borderLeft: "1px solid #fff3df14",
						}}
					>
						<span
							style={{
								position: "absolute",
								left: 4,
								top: 1,
								font: "700 11px/1.3 var(--font-body)",
								color: "var(--muted)",
								whiteSpace: "nowrap",
							}}
						>
							{m.label}
						</span>
					</div>
				))}
				<div
					className="finish-line"
					aria-hidden="true"
					style={{ left: finishWorld - cam }}
				/>
				{heat.entrants.map((e, i) => {
					const prof = heat.prof?.[i];
					const p = prof ? position(prof, heat.done ? 1e12 : t) : 0;
					const k = rankOf.get(i) ?? i;
					const finished = p >= 1;
					const win = finished && k < ph && !heat.removed.has(key(e));
					const tr = heat.traits[i] ?? { color: "#67d1c3", persona: 0 };
					const sk = fx.skillOn[i];
					const label =
						(finished ? `${ordinal(k + 1)} · ` : "") +
						e.name +
						(preRace ? ` · ${PERSONAS[tr.persona]?.name ?? ""}` : "");
					const inWinZone = !preRace && k < ph && !finished;
					return (
						<div
							key={key(e)}
							style={{
								position: "absolute",
								left: 0,
								right: 0,
								top: 18 + i * lh,
								height: lh,
								borderBottom: "1px dashed #fff3df12",
								background: win ? "#ffd16614" : "transparent",
							}}
						>
							<div
								style={{
									position: "absolute",
									left: START_X + p * TRACK_PX - cam,
									top: "50%",
									width: 0,
									height: 0,
								}}
							>
								{sk ? (
									<span
										className="speedlines"
										aria-hidden="true"
										style={{
											position: "absolute",
											right: 4,
											top: -8,
											width: 70,
											height: 16,
											background: `repeating-linear-gradient(180deg, ${sk.color} 0 3px, transparent 3px 6px)`,
										}}
									/>
								) : null}
								<span
									style={{
										position: "absolute",
										right: 6,
										top: 0,
										transform: "translateY(-50%)",
										whiteSpace: "nowrap",
										padding: small ? "1px 7px" : "3px 10px",
										borderRadius: 999,
										background: win
											? "#ffd166"
											: inWinZone
												? "#fff3df"
												: "#21254a",
										color: win || inWinZone ? "#14162b" : "#fff3df",
										font: small
											? "700 11px/1.3 var(--font-body)"
											: "700 14px/1.3 var(--font-body)",
									}}
								>
									{label}
								</span>
								<div
									aria-hidden="true"
									style={{
										position: "absolute",
										left: -2,
										top: 0,
										width: 40,
										height: 28,
										transform: `translateY(-50%) scale(${Math.min(1, (lh - 4) / 28)})`,
										transformOrigin: "left center",
										filter: sk ? `drop-shadow(0 0 6px ${sk.color})` : "none",
									}}
								>
									<Cart color={tr.color} />
								</div>
							</div>
						</div>
					);
				})}
				{fx.cut ? (
					<div
						key={fx.cut.k}
						className="cut"
						style={{
							position: "absolute",
							right: 14,
							top: 28,
							display: "flex",
							alignItems: "center",
							gap: 10,
							padding: "8px 16px 8px 8px",
							borderRadius: 16,
							background: "#21254a",
							border: `3px solid ${fx.cut.color}`,
							zIndex: 5,
						}}
					>
						<span
							aria-hidden="true"
							style={{
								width: 28,
								height: 28,
								borderRadius: "50%",
								background: fx.cut.color,
								border: "2.5px solid #14162b",
								boxSizing: "border-box",
							}}
						/>
						<span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
							<b
								style={{
									font: "800 18px/1 var(--font-display)",
									letterSpacing: "-0.03em",
								}}
							>
								{fx.cut.skill}
							</b>
							<span
								style={{
									font: "600 12.5px/1 var(--font-body)",
									color: "#d6d7e6",
								}}
							>
								{fx.cut.name}
							</span>
						</span>
					</div>
				) : null}
				{fx.banner ? (
					<div
						style={{
							position: "absolute",
							inset: 0,
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							zIndex: 6,
							pointerEvents: "none",
						}}
					>
						<span
							key={fx.banner.k}
							className="banner"
							style={{ fontSize: fx.banner.size }}
						>
							{fx.banner.text}
						</span>
					</div>
				) : null}
			</div>
			<div
				style={{
					position: "absolute",
					left: 12,
					right: 12,
					bottom: 12,
					height: 46,
					borderRadius: 16,
					background: "var(--bg2)",
					display: "flex",
					alignItems: "center",
					gap: 12,
					padding: "0 14px",
					overflow: "hidden",
				}}
			>
				<span
					style={{
						flex: "none",
						font: "700 0.74rem/1.3 var(--font-body)",
						letterSpacing: "0.08em",
						color: "var(--ink)",
						background: "var(--pink)",
						padding: "4px 8px",
						borderRadius: 5,
					}}
				>
					LIVE
				</span>
				<span
					key={fx.comm[0] ?? "idle"}
					className="comm"
					aria-live="polite"
					style={{
						flex: 1,
						minWidth: 0,
						font: "700 17px/1.2 var(--font-body)",
						whiteSpace: "nowrap",
						overflow: "hidden",
						textOverflow: "ellipsis",
					}}
				>
					{fx.comm[0] ?? `Carts on the line for heat ${heatIndex + 1}.`}
				</span>
				<span
					style={{
						flex: "none",
						maxWidth: 230,
						font: "500 13px/1.2 var(--font-body)",
						color: "var(--muted)",
						whiteSpace: "nowrap",
						overflow: "hidden",
						textOverflow: "ellipsis",
					}}
				>
					{fx.comm[1] ?? ""}
				</span>
			</div>
		</>
	);
}

function Cart({ color }: { color: string }) {
	return (
		<svg width="40" height="28" viewBox="0 0 40 28" aria-hidden="true">
			<path
				d="M3 6 H37 L33 20 H7 Z"
				fill={color}
				stroke="#14162b"
				strokeWidth="2.5"
				strokeLinejoin="round"
			/>
			<circle cx="12" cy="23" r="3.6" fill="#14162b" />
			<circle cx="28" cy="23" r="3.6" fill="#14162b" />
			<circle cx="16" cy="12" r="1.8" fill="#14162b" />
			<circle cx="24" cy="12" r="1.8" fill="#14162b" />
		</svg>
	);
}

function LiveOrder({
	cfg,
	heat,
	heatIndex,
	t,
	fx,
}: {
	cfg: DrawConfig;
	heat: Heat;
	heatIndex: number;
	t: number;
	fx: RaceFx;
}) {
	const rows = ranking(heat, t);
	const ph = perHeat(cfg, heatIndex);
	const lead = rows[0]?.p ?? 0;
	const oh = Math.min(36, Math.floor(470 / Math.max(rows.length, 1)));
	const big = oh > 26;
	return (
		<section className="card" style={{ gap: 10 }}>
			<div
				style={{
					display: "flex",
					justifyContent: "space-between",
					alignItems: "baseline",
				}}
			>
				<h2 className="card-title">Live order</h2>
				<span
					style={{
						font: "700 0.78rem/1.3 var(--font-body)",
						color: "var(--ink)",
						background: PHASE_COLORS[fx.phase] ?? "#8fd8ff",
						padding: "4px 10px",
						borderRadius: 999,
					}}
				>
					{fx.phase}
				</span>
			</div>
			<ol
				style={{
					margin: 0,
					padding: 0,
					listStyle: "none",
					display: "flex",
					flexDirection: "column",
					flex: 1,
					minHeight: 0,
				}}
			>
				{rows.map((r, k) => {
					const inWin = k < ph;
					const tr = heat.traits[r.i] ?? { color: "#67d1c3", persona: 0 };
					const gap =
						r.p >= 1
							? "Fin"
							: k === 0
								? "Lead"
								: Math.round((lead - r.p) * 1600) < 1
									? "Level"
									: `+${Math.round((lead - r.p) * 1600)}m`;
					return (
						<li
							key={key(r.e)}
							style={{
								display: "flex",
								alignItems: "center",
								gap: 10,
								height: oh,
								borderBottom:
									k === ph - 1 ? "3px solid #ffd166" : "1px solid #fff3df1f",
								background: fx.skillOn[r.i] ? "#fff3df14" : "transparent",
								borderRadius: 6,
								padding: "0 6px",
								transition: "background 200ms",
							}}
						>
							<span
								style={{
									flex: "none",
									width: 28,
									height: Math.min(24, oh - 6),
									borderRadius: 8,
									display: "flex",
									alignItems: "center",
									justifyContent: "center",
									font: "800 13px/1 var(--font-display)",
									background: inWin ? "#ffd166" : "#14172e",
									color: inWin ? "#14162b" : "#a3a8c9",
								}}
							>
								{k + 1}
							</span>
							<span
								aria-hidden="true"
								style={{
									flex: "none",
									width: 10,
									height: 10,
									borderRadius: "50%",
									background: tr.color,
									border: "2px solid #14162b",
								}}
							/>
							<span
								style={{
									flex: 1,
									minWidth: 0,
									font: big
										? "700 15px/1.2 var(--font-body)"
										: "700 12.5px/1.1 var(--font-body)",
									color: inWin ? "#fff3df" : "#d6d7e6",
									whiteSpace: "nowrap",
									overflow: "hidden",
									textOverflow: "ellipsis",
								}}
							>
								{r.e.name}
							</span>
							{big ? (
								<span
									style={{
										flex: "none",
										font: "600 12px/1 var(--font-body)",
										color: "var(--muted)",
									}}
								>
									{PERSONAS[tr.persona]?.name}
								</span>
							) : null}
							<span
								style={{
									flex: "none",
									font: "600 12.5px/1 var(--font-body)",
									color: "var(--muted)",
									fontVariantNumeric: "tabular-nums",
								}}
							>
								{gap}
							</span>
						</li>
					);
				})}
			</ol>
		</section>
	);
}

function RoadCard({
	cfg,
	entrants,
	heats,
	cur,
	phase,
	winners,
	hc,
}: Props & { hc: number }) {
	const usesShortlist = needsShortlist(cfg, entrants.length);
	const funnel = [
		{
			num: entrants.length.toLocaleString("en-US"),
			label: "in the pool",
			hero: false,
			dim: false,
		},
		{
			num: usesShortlist ? String(cfg.shortlistSize) : "—",
			label: usesShortlist ? "shortlisted" : "no shortlist",
			hero: false,
			dim: !usesShortlist,
		},
		{
			num: `${winners.length}/${cfg.winners}`,
			label: "winners",
			hero: true,
			dim: false,
		},
	];
	return (
		<section className="card" style={{ gap: 14 }}>
			<h2 className="card-title">Road to {cfg.winners}</h2>
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
					gap: 8,
				}}
			>
				{funnel.map((f) => (
					<div
						key={f.label}
						className="tile"
						style={{
							background: f.hero ? "#ffdb4d" : "#14172e",
							color: f.hero ? "#14162b" : "#fff3df",
							opacity: f.dim ? 0.55 : 1,
						}}
					>
						<b>{f.num}</b>
						<span>{f.label}</span>
					</div>
				))}
			</div>
			<div
				style={{
					display: "flex",
					flexDirection: "column",
					gap: 6,
					flex: 1,
					minHeight: 0,
				}}
			>
				{Array.from({ length: hc }, (_, i) => {
					const h = heats[i];
					const ws = h?.done ? heatWinners(cfg, h, i) : [];
					const isCur = heats.length > 0 && i === cur && phase !== "done";
					return (
						<div
							key={`heat-${i + 1}`}
							style={{
								display: "flex",
								gap: 10,
								alignItems: "flex-start",
								padding: "6px 0",
								borderBottom: "1px solid var(--line)",
								opacity: h?.done || isCur ? 1 : 0.6,
							}}
						>
							<i
								className="dot"
								style={{
									background: "#67d1c3",
									marginTop: 2,
									boxShadow: isCur
										? "0 0 0 3px #21254a, 0 0 0 6px #ffdb4d"
										: "none",
								}}
							>
								{i + 1}
							</i>
							<div
								style={{
									flex: 1,
									minWidth: 0,
									display: "grid",
									gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
									columnGap: 10,
									rowGap: 2,
								}}
							>
								{Array.from({ length: perHeat(cfg, i) }, (_, j) => {
									const w = ws[j];
									return (
										<span
											key={`slot-${i}-${j}`}
											style={{
												font: w
													? "700 14px/1.35 var(--font-body)"
													: "500 13px/1.35 var(--font-body)",
												color: w ? "#fff3df" : "#a3a8c9",
												whiteSpace: "nowrap",
												overflow: "hidden",
												textOverflow: "ellipsis",
											}}
										>
											{w ? w.name : "—"}
										</span>
									);
								})}
							</div>
						</div>
					);
				})}
			</div>
		</section>
	);
}

function HeatResults({
	cfg,
	heat,
	heatIndex,
	isLast,
	onDrop,
	onNext,
}: {
	cfg: DrawConfig;
	heat: Heat;
	heatIndex: number;
	isLast: boolean;
	onDrop: (e: Entrant) => void;
	onNext: () => void;
}) {
	const ws = heatWinners(cfg, heat, heatIndex);
	return (
		<div className="scrim">
			<div
				className="modal"
				role="dialog"
				aria-modal="true"
				aria-labelledby="heat-results-title"
			>
				<div className="modal-head">
					<h2 id="heat-results-title">
						{isLast ? "Final heat results" : `Heat ${heatIndex + 1} results`}
					</h2>
					<span
						style={{
							font: "700 0.78rem/1.3 var(--font-body)",
							background: "var(--ink)",
							color: "var(--gold)",
							padding: "6px 12px",
							borderRadius: 999,
						}}
					>
						$10 gift card each
					</span>
				</div>
				<div
					style={{
						padding: "22px 28px 26px",
						display: "flex",
						flexDirection: "column",
						gap: 10,
					}}
				>
					{ws.map((e, k) => (
						<div
							key={key(e)}
							className="pop"
							style={{
								display: "flex",
								alignItems: "center",
								gap: 14,
								padding: "10px 14px",
								borderRadius: 16,
								background: "var(--panel)",
							}}
						>
							<span
								style={{
									flex: "none",
									width: 34,
									height: 30,
									borderRadius: 8,
									display: "flex",
									alignItems: "center",
									justifyContent: "center",
									font: "800 15px/1 var(--font-display)",
									background: "var(--gold)",
									color: "var(--ink)",
								}}
							>
								{k + 1}
							</span>
							<div style={{ flex: 1, minWidth: 0 }}>
								<div
									style={{
										font: "800 26px/1.1 var(--font-display)",
										letterSpacing: "-0.04em",
										whiteSpace: "nowrap",
										overflow: "hidden",
										textOverflow: "ellipsis",
									}}
								>
									{e.name}
								</div>
								<div
									style={{
										font: "500 12.5px/1.4 var(--font-mono)",
										color: "var(--muted)",
									}}
								>
									{e.id ? `ID ${e.id}` : "No ID on the list"}
								</div>
							</div>
							<button
								type="button"
								className="btn small"
								onClick={() => onDrop(e)}
							>
								Not eligible
							</button>
						</div>
					))}
					<div
						style={{
							display: "flex",
							justifyContent: "flex-end",
							marginTop: 6,
						}}
					>
						<button
							type="button"
							className="btn primary"
							style={{ padding: "12px 28px" }}
							onClick={onNext}
						>
							{isLast ? "See all winners" : "Next heat"}
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}
