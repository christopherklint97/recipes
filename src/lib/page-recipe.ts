import { decodeHtmlText } from "./html-text.ts";
import { parseIngredientLine } from "./ingredients.ts";

// Reads a recipe out of a web page's text: pasted by hand when a site refuses the server, or
// taken from the page itself when it carries no recipe data.

export interface PageRecipe {
	title: string | null;
	servings: number | null;
	totalMinutes: number | null;
	caloriesPerServing: number | null;
	ingredients: Array<{
		position: number;
		name: string;
		quantity: number | null;
		unit: string | null;
		note: string | null;
		groupName: string | null;
	}>;
	instructions: Array<{
		position: number;
		text: string;
		durationSeconds: null;
	}>;
}

/** Longest text worth reading: a long page with comments. */
export const MAX_PAGE_TEXT = 200_000;

// A heading is a short line of its own, never a sentence that happens to use the word.
const INGREDIENTS =
	/^(?:du behöver|(?:detta|det här) behöver du|ingrediens(?:er)?|ingredients?)\b(?!.*[.!?]$).{0,40}$/iu;
const INSTRUCTIONS =
	/^(?:(?:så )?gör (?:så|du)(?: här)?|så här gör du|tillagning|tillvägagångssätt|instruktion(?:er)?|instructions?|directions?|method|preparation|steg för steg)(?=$|[\s:–-])(?!.*[.!?]$).{0,40}$/iu;
const END =
	/^(?:kommentarer?|\d+ kommentar(?:er)?|lämna (?:ett svar|en kommentar)|skriv en kommentar|dela(?: (?:receptet|detta|inlägget|på).*)?|relaterade?.*|liknande recept|fler recept.*|andra (?:recept|läser).*|(?:mer|fler) från.*|du (?:kanske|gillar) .*|läs (?:mer|också|även).*|taggar.*|etiketter.*|kategorier.*|betygsätt.*|näringsvärde.*|prenumerera.*|nyhetsbrev.*|comments?|\d+ comments?|leave a (?:reply|comment)|related.*|you (?:may|might) also.*|share(?: this.*)?|nutrition.*|tags?:.*|more recipes.*|subscribe.*|newsletter.*|copyright.*|©.*)$/iu;
const NOISE =
	/^(?:skriv ut|spara|pin(?:na)?|dela|print|save|share|annons|advertisement|stäng|kopiera|checklista|x|\+|[-–—•*]+)$/iu;
const SERVINGS =
	/\b(\d{1,2})(?:\s*[-–]\s*\d{1,2})?\s*(?:port(?:ioner|ion)?\b|pers(?:oner)?\b|servings?\b)|\b(?:servings?|serves|portioner|antal)\s*:?\s*(\d{1,2})\b/iu;
const HOURS = /(\d{1,2})\s*(?:h|tim(?:mar|me)?|hours?)\b/iu;
const MINUTES = /(\d{1,3})\s*min(?:uter|utes?)?\b/iu;
const TIME_LINE = /\b(?:tid|time|tar|min(?:uter|utes?)?|tim(?:mar|me)?)\b/iu;
const CALORIES = /\b(\d{2,4})\s*kcal\b/i;
const AMOUNT = /^\W*[\d¼½¾⅓⅔]/u;
/** A sentence this long is not an ingredient: the method started without a heading. */
const LONG_SENTENCE = /^.{70,}[.!]$/u;
const BULLET = /^(?:[-–—•*·▢□☐✓]\s*)+/u;
const STEP_NUMBER = /^(?:steg\s*|step\s*)?\d{1,2}\s*[.):]\s*(?=\D|$)/iu;
const STEP_LABEL = /^(?:(?:steg|step)\s*)?\d{1,2}[.):]?$/iu;

const BLOCK =
	"address|article|blockquote|br|dd|div|dl|dt|figcaption|figure|h[1-6]|hr|li|main|ol|p|section|table|td|th|tr|ul";
const HIDDEN =
	"script|style|noscript|template|svg|head|nav|header|footer|button|select|iframe";

function tidy(line: string): string {
	return line.replace(/[\s\u00a0\u200b\ufeff]+/gu, " ").trim();
}

/** The page's readable text, one line per block, and its main heading. */
export function htmlToText(html: string): {
	text: string;
	heading: string | null;
} {
	const source = html.slice(0, 5_000_000);
	const plain = (part: string) =>
		tidy(decodeHtmlText(part.replace(/<[^>]*>/g, " ")));
	const h1 = source.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
	const text = source
		.replace(/<!--[\s\S]*?-->/g, " ")
		.replace(
			new RegExp(`<(${HIDDEN})\\b[^>]*>[\\s\\S]*?</\\1\\s*>`, "gi"),
			"\n",
		)
		.replace(/\s+/g, " ")
		.replace(new RegExp(`</?(?:${BLOCK})\\b[^>]*>`, "gi"), "\n")
		.replace(/<[^>]*>/g, "")
		.split("\n")
		.map((line) => tidy(decodeHtmlText(line)))
		.filter(Boolean)
		.join("\n");
	return { text, heading: h1 ? plain(h1[1]) || null : null };
}

const slug = (value: string) =>
	value
		.toLowerCase()
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");

/** The line that is the page's own address: /lyxig-tomtegrot/ is "Lyxig tomtegröt". */
function titleFromUrl(lines: string[], url: string | null): string | null {
	if (!url || !URL.canParse(url)) return null;
	const last = new URL(url).pathname.split("/").filter(Boolean).at(-1) ?? "";
	const wanted = slug(last.replace(/\.\w+$/, ""));
	if (!wanted) return null;
	return lines.find((line) => slug(line) === wanted) ?? null;
}

function minutesIn(line: string): number | null {
	if (!TIME_LINE.test(line) || line.length > 80) return null;
	const total =
		Number(line.match(HOURS)?.[1] ?? 0) * 60 +
		Number(line.match(MINUTES)?.[1] ?? 0);
	return total > 0 ? total : null;
}

/** "Till servering:" or "Gröt:" inside the ingredient list names the group that follows. */
function groupHeading(line: string): string | null {
	if (/\d/.test(line) || line.length > 40) return null;
	if (/:$/.test(line)) return line.slice(0, -1).trim() || null;
	return /^(?:till|för) \p{L}+(?: \p{L}+)?$/iu.test(line) ? line : null;
}

/** Null when the text has no ingredient list and no method to be found. */
export function parsePageText(
	value: string,
	options: { url?: string | null; heading?: string | null } = {},
): PageRecipe | null {
	const lines = decodeHtmlText(value.slice(0, MAX_PAGE_TEXT))
		.normalize("NFC")
		.split(/\r\n|\r|\n/)
		.map(tidy)
		.filter((line) => line && !NOISE.test(line));

	// The recipe itself, not a "Jump to ingredients" link: the ingredient heading with the most
	// ingredient-like lines after it.
	const heads = lines.flatMap((line, i) => (INGREDIENTS.test(line) ? [i] : []));
	const amounts = (from: number) =>
		lines.slice(from + 1, from + 13).filter((line) => AMOUNT.test(line)).length;
	let start = heads[0] ?? -1;
	for (const i of heads) if (amounts(i) > amounts(start)) start = i;
	if (start < 0) {
		// No heading over the ingredients: take the list of amounts above the method.
		const method = lines.findIndex((line) => INSTRUCTIONS.test(line));
		const first = lines.findIndex(
			(line, i) => i < method && AMOUNT.test(line) && AMOUNT.test(lines[i + 1]),
		);
		start = first >= 0 ? first : method;
	}
	if (start < 0) return null;

	const ingredients: PageRecipe["ingredients"] = [];
	const steps: string[] = [];
	let section: "ingredients" | "instructions" = "ingredients";
	let groupName: string | null = null;
	let end = lines.length;
	for (let i = start; i < lines.length; i += 1) {
		const line = lines[i];
		if (INSTRUCTIONS.test(line)) {
			section = "instructions";
			continue;
		}
		if (INGREDIENTS.test(line)) {
			section = "ingredients";
			continue;
		}
		if (END.test(line)) {
			// A share row can sit between the ingredients and the method; what follows the
			// method is comments and links.
			if (steps.length === 0) continue;
			end = i;
			break;
		}
		if (
			section === "ingredients" &&
			ingredients.length > 0 &&
			(LONG_SENTENCE.test(line) || /^\d{1,2}[.)]\s+\p{L}/u.test(line))
		)
			section = "instructions";
		if (section === "ingredients") {
			const text = line.replace(BULLET, "").trim();
			if (!text || (SERVINGS.test(text) && text.length < 40)) continue;
			const group = groupHeading(text);
			if (group) {
				groupName = group;
				continue;
			}
			ingredients.push({
				position: ingredients.length,
				groupName,
				...parseIngredientLine(text),
			});
		} else if (!STEP_LABEL.test(line)) {
			const text = line.replace(BULLET, "").replace(STEP_NUMBER, "").trim();
			if (text) steps.push(text);
		}
	}
	if (ingredients.length === 0 && steps.length === 0) return null;

	const before = lines.slice(0, start);
	const own = lines.slice(0, end);
	const servings = own.map((l) => l.match(SERVINGS)).find(Boolean);
	// Only above the method: "koka i 10 minuter" is a step, not the recipe's time.
	const methodAt = lines.findIndex(
		(line, i) => i >= start && INSTRUCTIONS.test(line),
	);
	const facts = lines.slice(0, methodAt < 0 ? start : methodAt);
	const calories = own.map((l) => l.match(CALORIES)).find(Boolean);
	return {
		title:
			titleFromUrl(lines, options.url ?? null) ??
			options.heading ??
			before.find((line) => line.length >= 4 && line.length <= 100) ??
			null,
		servings: servings ? Number(servings[1] ?? servings[2]) || null : null,
		totalMinutes: facts.map(minutesIn).find((m) => m !== null) ?? null,
		caloriesPerServing: calories ? Number(calories[1]) : null,
		ingredients,
		instructions: steps.map((text, position) => ({
			position,
			text,
			durationSeconds: null,
		})),
	};
}
