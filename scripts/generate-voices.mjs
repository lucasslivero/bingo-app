// Generates the recorded number voices with ElevenLabs. See "Number voice" in README.md.
import { existsSync } from "node:fs";
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { MAX_NUMBER } from "../src/lib/constants.ts";
import { getLetterForNumber } from "../src/lib/utils.ts";

const API = "https://api.elevenlabs.io";
const ROOT = path.resolve(import.meta.dirname, "..");
const SAMPLE_NUMBERS = [7, 22, 38, 59, 75];
const VOICE_SETTINGS = { stability: 0.7, similarity_boost: 0.75, style: 0, speed: 0.95 };

const LETTER_NAMES = { B: "Bê", I: "Í", N: "Ene", G: "Gê", O: "Ó" };
const UNITS =
	"zero um dois três quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove".split(
		" ",
	);
const TENS = [
	"",
	"",
	..."vinte trinta quarenta cinquenta sessenta setenta oitenta noventa".split(" "),
];

// Not spoken. Without it, phrases this short are sometimes read with a foreign accent.
const CONTEXT = {
	previous_text: "Atenção, pessoal! Vamos sortear mais uma bolinha do bingo. O próximo número é:",
	next_text: "Quem tem esse número na cartela, pode marcar!",
};

const USAGE = `Usage: node --env-file=.env.local scripts/generate-voices.mjs <option>
  --list                    List the female voices and models available to the account
  --sample <id> [<id>...]   Generate a few test numbers per voice in voice-samples/
  --voice <id>              Generate the missing clips in public/voice/
      --only 13,59          Only these numbers
      --force               Replace clips that already exist
  --model <id>              Model to use (default: eleven_multilingual_v2)`;

function fail(message) {
	console.error(message);
	process.exit(1);
}

function phraseFor(n) {
	const tens = TENS[Math.floor(n / 10)];
	const words = n < 20 ? UNITS[n] : n % 10 ? `${tens} e ${UNITS[n % 10]}` : tens;
	return `${LETTER_NAMES[getLetterForNumber(n)]}, ${words}.`;
}

async function request(url, options = {}) {
	const response = await fetch(API + url, {
		...options,
		headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY, "Content-Type": "application/json" },
	});
	if (!response.ok) fail(`ElevenLabs returned ${response.status}: ${await response.text()}`);
	return response;
}

async function generate(n, voiceId, model, file) {
	const response = await request(
		`/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_64`,
		{
			method: "POST",
			body: JSON.stringify({
				text: phraseFor(n),
				...CONTEXT,
				model_id: model,
				// Multilingual v2 detects the language from the text and does not accept a code.
				...(model !== "eleven_multilingual_v2" && { language_code: "pt" }),
				seed: 75,
				voice_settings: VOICE_SETTINGS,
			}),
		},
	);
	await mkdir(path.dirname(file), { recursive: true });
	// Written in two steps so an interrupted run never leaves half a clip behind.
	await writeFile(`${file}.tmp`, Buffer.from(await response.arrayBuffer()));
	await rename(`${file}.tmp`, file);
	console.log(`${path.relative(ROOT, file)}  ${phraseFor(n)}`);
}

async function list() {
	const { voices } = await (await request("/v2/voices?page_size=100")).json();
	console.log("Female voices:");
	for (const { voice_id, name, category, labels, verified_languages } of voices) {
		if (labels?.gender !== "female") continue;
		const portuguese = verified_languages?.some(({ language }) => language === "pt");
		console.log(
			`  ${voice_id}  ${name} [${category}]${portuguese ? " (Portuguese verified)" : ""}`,
		);
	}
	console.log("Text-to-speech models:");
	for (const model of await (await request("/v1/models")).json()) {
		if (model.can_do_text_to_speech) console.log(`  ${model.model_id}  ${model.name}`);
	}
}

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		list: { type: "boolean" },
		sample: { type: "boolean" },
		voice: { type: "string" },
		only: { type: "string" },
		force: { type: "boolean" },
		model: { type: "string", default: "eleven_multilingual_v2" },
	},
});

if (!values.list && !values.voice && !(values.sample && positionals.length)) fail(USAGE);
if (!process.env.ELEVENLABS_API_KEY) fail("ELEVENLABS_API_KEY is not set. Add it to .env.local.");

if (values.list) {
	await list();
} else if (values.sample) {
	for (const voiceId of positionals) {
		for (const n of SAMPLE_NUMBERS) {
			const file = path.join(ROOT, "voice-samples", values.model, voiceId, `${n}.mp3`);
			await generate(n, voiceId, values.model, file);
		}
	}
} else {
	const numbers = values.only
		? values.only.split(",").map(Number)
		: Array.from({ length: MAX_NUMBER }, (_, index) => index + 1);
	if (numbers.some((n) => !Number.isInteger(n) || n < 1 || n > MAX_NUMBER)) {
		fail(`--only takes numbers from 1 to ${MAX_NUMBER}, separated by commas.`);
	}
	for (const n of numbers) {
		const file = path.join(ROOT, "public", "voice", `${n}.mp3`);
		if (existsSync(file) && !values.force) continue;
		await generate(n, values.voice, values.model, file);
	}
}
