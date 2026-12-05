import type { Database } from "@aimdle-gtp-giveaway-app/db";
import * as schema from "@aimdle-gtp-giveaway-app/db/schema/auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { betterAuth } from "better-auth";
import type { DiscordProfile } from "better-auth/social-providers";

export type AuthConfig = {
	BETTER_AUTH_URL: string;
	BETTER_AUTH_SECRET: string;
	CORS_ORIGIN: string;
	DISCORD_CLIENT_ID: string;
	DISCORD_CLIENT_SECRET: string;
	STAFF_GUILD_ID: string;
};

type DiscordUser = {
	id: string;
	username: string;
	global_name: string | null;
	avatar: string | null;
};

type GuildMember = {
	nick: string | null;
	avatar: string | null;
	user: DiscordUser;
};

function avatarUrl(guildId: string, member: GuildMember) {
	const { user } = member;
	if (member.avatar) {
		const ext = member.avatar.startsWith("a_") ? "gif" : "png";
		return `https://cdn.discordapp.com/guilds/${guildId}/users/${user.id}/avatars/${member.avatar}.${ext}`;
	}
	if (user.avatar) {
		const ext = user.avatar.startsWith("a_") ? "gif" : "png";
		return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}`;
	}
	return `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(user.id) >> 22n) % 6}.png`;
}

/**
 * Looks up the signed-in user's membership in the staff server.
 * Returns null when they are not a member, which makes Better Auth refuse the sign-in.
 */
async function fetchStaffMember(accessToken: string, guildId: string) {
	const res = await fetch(
		`https://discord.com/api/users/@me/guilds/${guildId}/member`,
		{
			headers: { authorization: `Bearer ${accessToken}` },
		},
	);
	if (!res.ok) return null;
	return (await res.json()) as GuildMember;
}

export function createAuth(
	env: AuthConfig,
	database: Database,
	desktopOrigins: readonly string[] = [],
) {
	return betterAuth({
		database: drizzleAdapter(database, {
			provider: "sqlite",
			schema,
		}),
		trustedOrigins: [env.CORS_ORIGIN, ...desktopOrigins],
		socialProviders: {
			discord: {
				clientId: env.DISCORD_CLIENT_ID,
				clientSecret: env.DISCORD_CLIENT_SECRET,
				// No email: the app only needs identity and staff-server membership.
				disableDefaultScope: true,
				scope: ["identify", "guilds.members.read"],
				async getUserInfo(token) {
					if (!token.accessToken) return null;
					const member = await fetchStaffMember(
						token.accessToken,
						env.STAFF_GUILD_ID,
					);
					if (!member) return null;
					const { user } = member;
					return {
						user: {
							name: member.nick || user.global_name || user.username,
							email: `${user.id}@users.discord.invalid`,
							emailVerified: false,
							image: avatarUrl(env.STAFF_GUILD_ID, member),
						},
						// The member endpoint's user object is a subset of the full profile; only `id` is used downstream.
						data: { ...user, nick: member.nick } as unknown as DiscordProfile,
					};
				},
			},
		},
		session: {
			expiresIn: 60 * 60 * 24,
			updateAge: 60 * 60,
		},
		secret: env.BETTER_AUTH_SECRET,
		baseURL: env.BETTER_AUTH_URL,
		advanced: {
			// Dokploy routes traffic through Traefik, which sets X-Forwarded-For.
			ipAddress: { ipAddressHeaders: ["x-forwarded-for"] },
			defaultCookieAttributes: {
				sameSite: "none",
				secure: true,
				httpOnly: true,
			},
		},
		plugins: [],
	});
}

export type Session = ReturnType<typeof createAuth>["$Infer"]["Session"];
