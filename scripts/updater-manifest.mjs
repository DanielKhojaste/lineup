// Writes latest.json for the in-app updater from the signed installers of a
// release: `node scripts/updater-manifest.mjs <installers dir> <tag>`.
//
// The app asks https://github.com/DanielKhojaste/lineup/releases/latest/download/latest.json
// whether there's a newer version, then downloads the file for its system and
// checks its signature (docs/auto-update.md). Writes nothing when the
// installers aren't signed yet.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

const [dir, tag] = process.argv.slice(2);
if (!dir || !tag) {
	console.error("usage: node scripts/updater-manifest.mjs <installers dir> <tag>");
	process.exit(1);
}

const files = [];
const walk = (d) => {
	for (const name of readdirSync(d)) {
		const path = join(d, name);
		if (statSync(path).isDirectory()) walk(path);
		else files.push(path);
	}
};
walk(dir);

const signed = (pattern) => {
	const file = files.find((f) => pattern.test(basename(f)) && files.includes(`${f}.sig`));
	return file && { file, signature: readFileSync(`${file}.sig`, "utf8").trim() };
};

const base = `https://github.com/DanielKhojaste/lineup/releases/download/${tag}/`;
// GitHub turns spaces in uploaded file names into dots.
const url = (file) => base + encodeURIComponent(basename(file).replace(/ /g, "."));

const platforms = {};
const windows = signed(/-setup\.exe$/);
if (windows) platforms["windows-x86_64"] = { signature: windows.signature, url: url(windows.file) };
const mac = signed(/\.app\.tar\.gz$/);
if (mac) {
	// One universal build serves both kinds of Mac.
	for (const p of ["darwin-aarch64", "darwin-x86_64"]) platforms[p] = { signature: mac.signature, url: url(mac.file) };
}
const linux = signed(/\.AppImage$/);
if (linux) platforms["linux-x86_64"] = { signature: linux.signature, url: url(linux.file) };

if (Object.keys(platforms).length === 0) {
	console.log("No signed installers: no latest.json (see docs/auto-update.md).");
	process.exit(0);
}

const manifest = {
	version: tag.replace(/^v/, ""),
	notes: `See https://github.com/DanielKhojaste/lineup/releases/tag/${tag}`,
	pub_date: new Date().toISOString(),
	platforms,
};
writeFileSync("latest.json", `${JSON.stringify(manifest, null, "\t")}\n`);
console.log(`latest.json: ${Object.keys(platforms).join(", ")}`);
