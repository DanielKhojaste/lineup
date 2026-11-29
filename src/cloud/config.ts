/**
 * Lineup Cloud: where the app signs in and (later) syncs.
 *
 * Both values are public by design: they ship inside every copy of the app.
 * What people can see and change is decided by the database's access rules
 * on the server, never by keeping these secret. Never put a secret key here.
 *
 * To point a build at another project (your own, for testing), set
 * VITE_LINEUP_CLOUD_URL and VITE_LINEUP_CLOUD_KEY in a .env.local file.
 */
export const CLOUD = {
	url: (import.meta.env.VITE_LINEUP_CLOUD_URL as string | undefined) || "https://sbrwfkmfedkmchvtinqf.supabase.co",
	publishableKey:
		(import.meta.env.VITE_LINEUP_CLOUD_KEY as string | undefined) || "sb_publishable_jd0n-RUSl5uAsiXd6qwoKA_SJx2G1iF",
	/** Where the signed-in session is kept between launches. */
	storageKey: "lineup.cloud.auth",
};

/**
 * Whether Lineup Cloud shows in the app (Settings › Account, sign-in, sync).
 * Off until it launches: email from your own domain, the privacy policy and
 * terms. Turn it on for testing with VITE_LINEUP_CLOUD=on in .env.local.
 */
export const CLOUD_IN_APP: boolean =
	(import.meta.env.VITE_LINEUP_CLOUD as string | undefined) === "on" || false;

/** Same as the minimum set in Supabase (Authentication › Email). */
export const MIN_PASSWORD = 8;
/** Supabase stops reading passwords after 72 characters. */
export const MAX_PASSWORD = 72;
export const MAX_EMAIL = 254;
