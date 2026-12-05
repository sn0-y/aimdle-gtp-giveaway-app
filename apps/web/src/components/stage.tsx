import { type ReactNode, useEffect, useState } from "react";

const W = 1280;
const H = 720;

function useFitScale() {
	const [scale, setScale] = useState(1);
	useEffect(() => {
		const fit = () =>
			setScale(Math.min(window.innerWidth / W, window.innerHeight / H));
		fit();
		window.addEventListener("resize", fit);
		return () => window.removeEventListener("resize", fit);
	}, []);
	return scale;
}

export type StaffUser = { name: string; image?: string | null };

export function Stage({
	user,
	onSignOut,
	children,
}: {
	user?: StaffUser | null;
	onSignOut?: () => void;
	children: ReactNode;
}) {
	const scale = useFitScale();
	return (
		<div className="viewport">
			<div
				className="stage"
				style={{ transform: `translate(-50%, -50%) scale(${scale})` }}
			>
				<header className="app-header">
					<div className="brand">
						<img src="/gtp-logo.png" alt="Game Test Pilot" />
						<span className="times">×</span>
						<div
							className="wm"
							role="img"
							aria-label="aimdle"
							style={{ fontSize: 30 }}
						>
							a<i>ı</i>mdle
						</div>
						<span className="title">Giveaway draw</span>
					</div>
					{user ? (
						<div className="staff">
							{user.image ? (
								<img src={user.image} alt="" />
							) : (
								<span className="initial" aria-hidden="true">
									{user.name.slice(0, 1).toUpperCase()}
								</span>
							)}
							<span className="name">{user.name}</span>
							<button type="button" className="btn small" onClick={onSignOut}>
								Sign out
							</button>
						</div>
					) : null}
				</header>
				{children}
			</div>
		</div>
	);
}
