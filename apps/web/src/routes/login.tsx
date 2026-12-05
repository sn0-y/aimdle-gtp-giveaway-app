import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";

import { Stage } from "@/components/stage";
import { authClient } from "@/lib/auth-client";

export const Route = createFileRoute("/login")({
	validateSearch: z.object({ error: z.string().optional() }),
	beforeLoad: async () => {
		const session = await authClient.getSession();
		if (session.data) throw redirect({ to: "/" });
	},
	component: LoginPage,
});

function LoginPage() {
	const { error } = Route.useSearch();
	const [pending, setPending] = useState(false);

	const signIn = async () => {
		setPending(true);
		await authClient.signIn.social({
			provider: "discord",
			callbackURL: window.location.origin,
			errorCallbackURL: `${window.location.origin}/login`,
		});
	};

	return (
		<Stage>
			<main
				style={{
					flex: 1,
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
					gap: 80,
					padding: "0 40px",
				}}
			>
				<Creature />
				<div
					style={{
						width: 440,
						display: "flex",
						flexDirection: "column",
						gap: 18,
					}}
				>
					<h2
						style={{
							margin: 0,
							font: "800 44px/1 var(--font-display)",
							letterSpacing: "-0.045em",
						}}
					>
						Staff only
					</h2>
					<p style={{ margin: 0, color: "var(--fog)", fontSize: 18 }}>
						For GTP staff server members.
					</p>
					{error ? (
						<p
							role="alert"
							style={{ margin: 0, color: "var(--pink)", fontWeight: 600 }}
						>
							Unauthorized.
						</p>
					) : null}
					<div style={{ marginTop: 8 }}>
						<button
							type="button"
							className="discord"
							onClick={signIn}
							disabled={pending}
						>
							<DiscordIcon />
							Sign in with Discord
						</button>
					</div>
				</div>
			</main>
		</Stage>
	);
}

function Creature() {
	return (
		<div
			style={{
				position: "relative",
				width: 420,
				height: 470,
				display: "flex",
				flexDirection: "column",
				alignItems: "center",
			}}
		>
			<div
				aria-hidden="true"
				style={{
					position: "absolute",
					top: 40,
					left: "50%",
					width: 560,
					height: 560,
					marginLeft: -280,
					borderRadius: "50%",
					background:
						"radial-gradient(circle, var(--ring-1) 0 38%, var(--ring-2) 38% 56%, var(--ring-3) 56% 72%, transparent 72%)",
				}}
			/>
			<div
				className="orb"
				style={{
					position: "relative",
					zIndex: 2,
					width: 84,
					height: 84,
					borderRadius: "50%",
					background: "var(--gold)",
					boxShadow: "var(--shadow-orb)",
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					justifyContent: "center",
					color: "var(--ink)",
				}}
			>
				<span
					style={{
						font: "600 10.5px/1 var(--font-body)",
						letterSpacing: "0.04em",
					}}
				>
					winners
				</span>
				<span
					style={{
						font: "800 31px/0.9 var(--font-display)",
						letterSpacing: "-0.04em",
					}}
				>
					20
				</span>
			</div>
			<div
				style={{
					position: "relative",
					zIndex: 1,
					marginTop: 18,
					width: 380,
					height: 340,
					borderRadius: "190px 190px 150px 150px",
					background: "var(--hero)",
					boxShadow: "var(--shadow-belly)",
					border: "3px solid var(--ink)",
					boxSizing: "border-box",
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					paddingTop: 48,
				}}
			>
				<div style={{ display: "flex", gap: 46 }} aria-hidden="true">
					<span className="eye" style={eye} />
					<span className="eye" style={eye} />
				</div>
				<div
					style={{
						marginTop: 26,
						width: 300,
						boxSizing: "border-box",
						padding: "20px 22px",
						borderRadius: 28,
						background: "var(--tummy)",
						color: "var(--ink)",
						textAlign: "center",
					}}
				>
					<h1
						style={{
							margin: 0,
							font: "800 44px/0.95 var(--font-display)",
							letterSpacing: "-0.045em",
						}}
					>
						Giveaway draw
					</h1>
					<p
						style={{
							margin: "10px 0 14px",
							font: "600 14.5px/1.45 var(--font-body)",
						}}
					>
						Daily check-ins · 5–10 Dec 2026
					</p>
					<div
						style={{
							display: "grid",
							gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
							gap: 8,
						}}
					>
						<div
							className="tile"
							style={{ background: "var(--tile)", padding: "8px 4px" }}
						>
							<b>20</b>
							<span>winners</span>
						</div>
						<div
							className="tile"
							style={{
								background: "var(--ink)",
								color: "var(--text)",
								padding: "8px 4px",
							}}
						>
							<b>$10</b>
							<span>gift card each</span>
						</div>
					</div>
				</div>
			</div>
			<div
				aria-hidden="true"
				style={{
					width: 300,
					height: 28,
					marginTop: 10,
					borderRadius: "50%",
					background: "var(--ground)",
				}}
			/>
		</div>
	);
}

const eye = {
	width: 22,
	height: 32,
	borderRadius: "50%",
	background: "var(--ink)",
	display: "block",
} as const;

function DiscordIcon() {
	return (
		<svg
			width="24"
			height="24"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<path d="M8 4.5c-1.6.3-3 .8-4.2 1.5C2.3 9 1.8 12 2 15c1.4 1.1 3 1.9 4.6 2.4l1-1.7" />
			<path d="M16 4.5c1.6.3 3 .8 4.2 1.5 1.5 3 2 6 1.8 9-1.4 1.1-3 1.9-4.6 2.4l-1-1.7" />
			<path d="M7 16c3.2 1.3 6.8 1.3 10 0" />
			<circle cx="9" cy="12" r="1.2" />
			<circle cx="15" cy="12" r="1.2" />
		</svg>
	);
}
