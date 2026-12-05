import { Toaster } from "@aimdle-gtp-giveaway-app/ui/components/sonner";
import type { QueryClient } from "@tanstack/react-query";
import {
	createRootRouteWithContext,
	HeadContent,
	Outlet,
} from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";

import { ThemeProvider } from "@/components/theme-provider";
import type { orpc } from "@/utils/orpc";

import "../index.css";
import "../styles/aimdle.css";

export interface RouterAppContext {
	orpc: typeof orpc;
	queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterAppContext>()({
	component: RootComponent,
	head: () => ({
		meta: [
			{ title: "Giveaway draw · GTP × Aimdle" },
			{ name: "theme-color", content: "#171a31" },
		],
		links: [{ rel: "icon", href: "/gtp-logo.png" }],
	}),
});

function RootComponent() {
	return (
		<>
			<HeadContent />
			<ThemeProvider
				attribute="class"
				forcedTheme="dark"
				disableTransitionOnChange
			>
				<Outlet />
				<Toaster position="bottom-center" />
			</ThemeProvider>
			{import.meta.env.DEV ? (
				<TanStackRouterDevtools position="bottom-left" />
			) : null}
		</>
	);
}
