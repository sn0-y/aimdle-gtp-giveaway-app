import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { Stage } from "@/components/stage";
import { DrawApp } from "@/draw/draw-app";
import { authClient } from "@/lib/auth-client";

export const Route = createFileRoute("/_auth/")({
	component: DrawPage,
});

function DrawPage() {
	const { user } = Route.useRouteContext();
	const navigate = useNavigate();

	const signOut = async () => {
		await authClient.signOut();
		navigate({ to: "/login" });
	};

	return (
		<Stage user={{ name: user.name, image: user.image }} onSignOut={signOut}>
			<DrawApp />
		</Stage>
	);
}
