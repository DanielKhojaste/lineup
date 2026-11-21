import { encodeDocument, isObject, parseBoard } from "./file";
import { parsePlan, Plan, planSessionIds } from "./plan";
import { parseSession, Session } from "./session";
import { drillsOf } from "./sessionFile";
import { Board } from "./types";

/**
 * A plan as it's shared: the plan, every session it uses and every drill
 * those sessions use, so whoever opens it gets the whole thing. (The plan
 * files in the library itself only hold the plan.)
 */
export interface SharedPlan {
	plan: Plan;
	sessions: Session[];
	drills: Board[];
}

/** The sessions a plan uses (once each, in order) and their drills. */
export function contentsOf(
	plan: Plan,
	getSession: (id: string) => Session | undefined,
	getBoard: (id: string) => Board | undefined,
): { sessions: Session[]; drills: Board[] } {
	const sessions = [...new Set(planSessionIds(plan))].map(getSession).filter((s): s is Session => !!s);
	const seen = new Set<string>();
	const drills: Board[] = [];
	for (const session of sessions)
		for (const drill of drillsOf(session, getBoard)) {
			if (seen.has(drill.id)) continue;
			seen.add(drill.id);
			drills.push(drill);
		}
	return { sessions, drills };
}

/** Where things are filed means nothing to whoever gets them. */
function unfiled<T extends { meta: { folders: string[]; imported?: boolean } }>(doc: T): T {
	const { imported: _imported, ...meta } = doc.meta;
	return { ...doc, meta: { ...meta, folders: [] } };
}

/** The bytes of a `.lineup-plan` file to share, with its sessions and drills inside. */
export function encodeSharedPlan(plan: Plan, sessions: Session[], drills: Board[]): Uint8Array {
	return encodeDocument({ ...plan, sessions: sessions.map(unfiled), drills: drills.map(unfiled) });
}

/** A plan file's text: the plan, and the sessions and drills inside it if it has any. */
export function parseSharedPlan(text: string): SharedPlan {
	const plan = parsePlan(text);
	const raw = JSON.parse(text) as unknown;
	const sessions: Session[] = [];
	const drills: Board[] = [];
	if (isObject(raw)) {
		// A damaged session or drill is left out; the plan shows it as missing.
		for (const s of Array.isArray(raw.sessions) ? raw.sessions : []) {
			try {
				sessions.push(parseSession(JSON.stringify(s)));
			} catch {
				/* skip */
			}
		}
		for (const d of Array.isArray(raw.drills) ? raw.drills : []) {
			try {
				drills.push(parseBoard(JSON.stringify(d)));
			} catch {
				/* skip */
			}
		}
	}
	return { plan, sessions, drills };
}

/** Whether two sessions are the same: title, details and blocks (not where they're filed or when saved). */
export function sameSession(a: Session, b: Session): boolean {
	const content = (x: Session) => stableJson({ title: x.meta.title, header: x.header, blocks: x.blocks });
	return content(a) === content(b);
}

function stableJson(value: unknown): string {
	if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
	if (isObject(value))
		return `{${Object.keys(value)
			.filter((k) => value[k] !== undefined)
			.sort()
			.map((k) => `${JSON.stringify(k)}:${stableJson(value[k])}`)
			.join(",")}}`;
	return JSON.stringify(value);
}
