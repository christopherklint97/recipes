import { formatQuantity } from "./format.ts";
import { parseQuantity } from "./ingredients.ts";
import { formatScaledQuantity } from "./servings.ts";

/**
 * Shows amounts in the chosen system. Only for display: recipes keep the units they were written
 * in. Spoons are the same in both, and metric amounts stay exactly as written in metric.
 */
export type MeasurementSystem = "metric" | "imperial";

export interface AmountPart {
	quantity: string;
	unit: string;
}

// As in most cookbooks: a cup is 240 ml.
const TSP = 5;
const TBSP = 15;
const CUP = 240;
const OUNCE = 28.35;
const POUND = 453.6;

type Kind = "ml" | "g";
interface Unit {
	kind: Kind;
	size: number;
	system: MeasurementSystem;
}

const UNITS = new Map<string, Unit>();
function define(
	system: MeasurementSystem,
	kind: Kind,
	size: number,
	names: string,
) {
	for (const name of names.split("|")) UNITS.set(name, { kind, size, system });
}
define("metric", "ml", 1, "ml|milliliter|milliliters|krm|kryddmått");
define("metric", "ml", 10, "cl|centiliter");
define("metric", "ml", 100, "dl|deciliter");
define("metric", "ml", 1000, "l|liter|liters|litre|litres");
define("metric", "g", 1, "g|gram|grams");
define("metric", "g", 100, "hg|hektogram");
define("metric", "g", 1000, "kg|kilo|kilogram|kilograms");
define("imperial", "ml", CUP, "cup|cups");
define("imperial", "ml", 30, "fl oz");
define("imperial", "ml", 2 * CUP, "pint|pints");
define("imperial", "ml", 4 * CUP, "quart|quarts");
define("imperial", "g", OUNCE, "oz|ounce|ounces");
define("imperial", "g", POUND, "lb|lbs|pound|pounds");

const SPOONS: Record<string, string> = {
	msk: "tbsp",
	matsked: "tbsp",
	matskedar: "tbsp",
	tsk: "tsp",
	tesked: "tsp",
	teskedar: "tsp",
};

const part = (quantity: number, unit: string): AmountPart => ({
	quantity: formatScaledQuantity(quantity),
	unit,
});
const decimal = (quantity: number, unit: string): AmountPart => ({
	quantity: formatQuantity(quantity),
	unit,
});
const roundTo = (value: number, step: number) =>
	Math.round(value / step) * step;

const CUP_FRACTIONS = [0, 1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4, 1];

function cups(ml: number): AmountPart[] {
	const value = ml / CUP;
	const whole = Math.floor(value);
	const options = CUP_FRACTIONS.map((fraction) => whole + fraction);
	const cup = (amount: number) => part(amount, amount > 1 ? "cups" : "cup");

	const nearest = options.reduce((best, option) =>
		Math.abs(option - value) < Math.abs(best - value) ? option : best,
	);
	if (Math.abs(nearest - value) <= value * 0.05) return [cup(nearest)];

	// Too far from a cup measure: fill up with tablespoons.
	const below = options.findLast((option) => option <= value) ?? whole;
	const rest = part(roundTo((value - below) * (CUP / TBSP), 0.5), "tbsp");
	return [cup(below), { ...rest, quantity: `+ ${rest.quantity}` }];
}

function toImperial(amount: number, kind: Kind): AmountPart[] | null {
	if (kind === "ml") {
		if (amount < 0.5) return null;
		if (amount < TBSP)
			return [part(Math.max(roundTo(amount / TSP, 0.25), 0.125), "tsp")];
		if (amount < CUP / 4) return [part(roundTo(amount / TBSP, 0.5), "tbsp")];
		return cups(amount);
	}
	if (amount < 3) return null;
	const ounces = amount / OUNCE;
	const wholeOunces = Math.round(ounces);
	if (wholeOunces < 16)
		return [
			part(roundTo(ounces, ounces < 1 ? 0.125 : ounces < 8 ? 0.25 : 0.5), "oz"),
		];
	const pounds = part(Math.floor(wholeOunces / 16), "lb");
	return wholeOunces % 16 === 0
		? [pounds]
		: [pounds, part(wholeOunces % 16, "oz")];
}

function toMetric(amount: number, kind: Kind): AmountPart[] {
	if (kind === "ml") {
		if (amount >= 1000) return [decimal(roundTo(amount / 1000, 0.05), "l")];
		return amount >= 100
			? [decimal(roundTo(amount / 100, 0.1), "dl")]
			: [decimal(Math.round(amount), "ml")];
	}
	if (amount >= 1000) return [decimal(roundTo(amount / 1000, 0.05), "kg")];
	return [decimal(amount < 50 ? Math.round(amount) : roundTo(amount, 5), "g")];
}

/** The amount in the other system, or null when it should stay as it is. */
function convert(
	quantity: number,
	unitName: string,
	system: MeasurementSystem,
): AmountPart[] | null {
	const unit = UNITS.get(unitName.toLowerCase().replace(/\s+/g, " "));
	if (!unit || unit.system === system || quantity <= 0) return null;
	const amount = quantity * unit.size;
	return system === "imperial"
		? toImperial(amount, unit.kind)
		: toMetric(amount, unit.kind);
}

/** An ingredient's amount, as one or more parts ("1 lb" "2 oz"). */
export function formatAmount(
	quantity: number | null,
	unit: string | null,
	system: MeasurementSystem,
): AmountPart[] {
	if (quantity == null) return unit ? [{ quantity: "", unit }] : [];
	// "g meat": the unit field may say more than the unit.
	const [, name = "", rest = ""] =
		unit?.trim().match(/^(fl oz|[\p{L}]+)(.*)$/iu) ?? [];
	const converted = convert(quantity, name, system);
	if (converted) {
		const last = converted[converted.length - 1];
		last.unit += rest;
		return converted;
	}
	const spoon = system === "imperial" && SPOONS[name.toLowerCase()];
	return [part(quantity, spoon ? spoon + rest : (unit ?? ""))];
}

export function amountText(parts: AmountPart[]): string {
	return parts
		.flatMap(({ quantity, unit }) => [quantity, unit])
		.filter(Boolean)
		.join(" ");
}

const NUMBER =
	"(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?\\s?[¼½¾⅓⅔⅛⅜⅝⅞]|\\d+(?:[.,]\\d+)?|[¼½¾⅓⅔⅛⅜⅝⅞])";
const UNIT_NAMES = [...UNITS.keys(), ...Object.keys(SPOONS), "tbsp", "tsp"]
	.sort((a, b) => b.length - a.length)
	.join("|")
	.replaceAll(" ", "\\s");
const CELSIUS = "°\\s?C|℃|degrees C|degrees Celsius|grader";
const FAHRENHEIT = "°\\s?F|℉|degrees F|degrees Fahrenheit";
const RANGE = `(?<![\\p{L}\\d.,/])(${NUMBER})(?:(\\s?[–-]\\s?|\\s(?:to|and|or|och|till|eller|og|til)\\s)(${NUMBER}))?`;
const MEASURE = new RegExp(
	`${RANGE}\\s?(${CELSIUS}|${FAHRENHEIT}|${UNIT_NAMES})(?![\\p{L}\\d])`,
	"giu",
);

const TEMPERATURE = new RegExp(`^(?:${CELSIUS}|${FAHRENHEIT})$`, "i");

function systemOf(unit: string): MeasurementSystem | null {
	if (new RegExp(`^(?:${CELSIUS})$`, "i").test(unit)) return "metric";
	if (new RegExp(`^(?:${FAHRENHEIT})$`, "i").test(unit)) return "imperial";
	// Spoons are never converted, but "2 tbsp (30 ml)" also says it in both.
	if (/^(tbsp|tsp)$/i.test(unit)) return "imperial";
	return UNITS.get(unit.toLowerCase().replace(/\s/g, " "))?.system ?? null;
}

function temperature(value: number, to: MeasurementSystem): string {
	// An oven is set in fives, the inside of a roast is read to the degree.
	if (to === "imperial")
		return String(roundTo(value * 1.8 + 32, value >= 100 ? 5 : 1));
	return String(roundTo((value - 32) / 1.8, value >= 212 ? 5 : 1));
}

/** The temperatures, volumes and weights in the text of a step or a note. */
export function convertText(text: string, system: MeasurementSystem): string {
	const found = [...text.matchAll(MEASURE)].map((match) => ({
		match,
		start: match.index,
		end: match.index + match[0].length,
		system: systemOf(match[4]),
	}));
	let result = "";
	let position = 0;
	found.forEach((item, index) => {
		const { match, start, end } = item;
		const [whole, first, joiner, second, unit] = match;
		// "1/3 cup (80 ml)" already says it in both.
		const inBoth = [found[index - 1], found[index + 1]].some((other) => {
			if (!other?.system || !item.system || other.system === item.system)
				return false;
			const between =
				other.start > start
					? text.slice(end, other.start)
					: text.slice(other.end, start);
			return /^\s?[(/=]\s?$/.test(between);
		});
		result += text.slice(position, start);
		result += inBoth
			? whole
			: measure(
					whole,
					first,
					joiner,
					second,
					unit,
					/\b(between|mellan|mellem|mellom)\s$/i.test(text.slice(0, start)),
				);
		position = end;
	});
	return result + text.slice(position);

	function measure(
		whole: string,
		first: string,
		joiner: string | undefined,
		second: string | undefined,
		unit: string,
		afterBetween = false,
	): string {
		const a = parseQuantity(first);
		const b = second ? parseQuantity(second) : null;
		if (a == null || (second && b == null)) return whole;
		// "step 3 and 30 g" isn't a range, "between 55 and 60°C" is.
		const isList = /and|och|og/i.test(joiner ?? "") && !afterBetween;
		if (b != null && (b <= a || isList))
			return `${first}${joiner}${measure(whole.slice(first.length + (joiner ?? "").length), second as string, undefined, undefined, unit)}`;

		if (TEMPERATURE.test(unit)) {
			if (systemOf(unit) === system) return whole;
			const range = [a, ...(b == null ? [] : [b])].map((value) =>
				temperature(value, system),
			);
			return `${range.join(joiner ?? "")}${system === "imperial" ? "°F" : "°C"}`;
		}

		const spoon = SPOONS[unit.toLowerCase()];
		if (spoon)
			return system === "imperial"
				? whole.slice(0, -unit.length) + spoon
				: whole;
		const high = convert(b ?? a, unit, system);
		if (!high) return whole;
		if (b == null) return amountText(high);
		const low = convert(a, unit, system);
		if (!low) return whole;
		// "4–8 oz" rather than "4 oz–8 oz".
		return low.length === 1 && high.length === 1 && low[0].unit === high[0].unit
			? `${low[0].quantity}${joiner}${amountText(high)}`
			: `${amountText(low)}${joiner}${amountText(high)}`;
	}
}
