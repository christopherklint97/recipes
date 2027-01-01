import { describe, expect, it } from "vitest";
import {
	amountText,
	convertText,
	formatAmount,
	type MeasurementSystem,
} from "./units.ts";

const show = (
	quantity: number | null,
	unit: string | null,
	system: MeasurementSystem,
) => amountText(formatAmount(quantity, unit, system));

describe("formatAmount", () => {
	it.each([
		[30, "g", "1 oz"],
		[300, "g", "10½ oz"],
		[450, "g", "1 lb"],
		[1, "kg", "2 lb 3 oz"],
		[1000, "g kött", "2 lb 3 oz kött"],
		[4, "krm", "¾ tsp"],
		[30, "ml", "2 tbsp"],
		[177, "ml", "¾ cup"],
		[5, "Dl", "2 cups"],
		[2, "dl", "¾ cup + 1½ tbsp"],
		[2, "msk", "2 tbsp"],
		[1, "tsk", "1 tsp"],
	])("shows %s %s as %s", (quantity, unit, expected) => {
		expect(show(quantity, unit, "imperial")).toBe(expected);
	});

	it.each([
		[1, "cup", "2.4 dl"],
		[0.25, "cup", "60 ml"],
		[5, "cups", "1.2 l"],
		[8, "oz", "225 g"],
		[2.5, "lb", "1.15 kg"],
		[2, "fl oz", "60 ml"],
	])("shows %s %s as %s in metric", (quantity, unit, expected) => {
		expect(show(quantity, unit, "metric")).toBe(expected);
	});

	it("leaves everything else as written", () => {
		expect(show(1000, "g", "metric")).toBe("1000 g");
		expect(show(2.5, "dl", "metric")).toBe("2½ dl");
		expect(show(1, "msk", "metric")).toBe("1 msk");
		expect(show(2, "tbsp", "metric")).toBe("2 tbsp");
		expect(show(2, "clove", "imperial")).toBe("2 clove");
		expect(show(0, "ml", "imperial")).toBe("0 ml");
		expect(show(2, null, "imperial")).toBe("2");
		expect(show(null, "pinch", "imperial")).toBe("pinch");
		expect(show(null, null, "imperial")).toBe("");
	});
});

describe("convertText", () => {
	it.each([
		["Sätt ugnen på 225 °C.", "Sätt ugnen på 435°F."],
		["ovnen på 200 grader (varmluft)", "ovnen på 390°F (varmluft)"],
		["between 55 and 60°C", "between 131 and 140°F"],
		["54–56°C, 14–16 min", "129–133°F, 14–16 min"],
		["2 × 225 g (450 g in total)", "2 × 8 oz (1 lb in total)"],
		["Ta 1,5 dl och 2 msk", "Ta ½ cup + 2 tbsp och 2 tbsp"],
		["½ dl vatten", "3½ tbsp vatten"],
		["Mix step 3 and 30 g butter", "Mix step 3 and 1 oz butter"],
		["Mix step 40 and 30 g butter", "Mix step 40 and 1 oz butter"],
	])("turns %j into %j", (text, expected) => {
		expect(convertText(text, "imperial")).toBe(expected);
	});

	it("turns imperial into metric", () => {
		expect(convertText("Bake at 350°F with 1 1/4 cups milk", "metric")).toBe(
			"Bake at 175°C with 3 dl milk",
		);
	});

	it.each([
		"1/3 cup (80 ml) of batter",
		"200°C (400°F)",
		"1/4 tsp = 1 krm",
		"Spara bitarna till steg 5 Lägg dem i formen",
		"2,5 mm tunna skivor, 25 minuter, 3 gånger",
		"i 45 graders vinkel",
		"2 large eggs, 4 glasses",
	])("leaves %j alone in both", (text) => {
		expect(convertText(text, "imperial")).toBe(text);
		expect(convertText(text, "metric")).toBe(text);
	});
});
