import { describe, expect, it } from "vitest";
import { htmlToText, parsePageText } from "./page-recipe.ts";

const names = (r: ReturnType<typeof parsePageText>) =>
	r?.ingredients.map((i) => i.name);
const steps = (r: ReturnType<typeof parsePageText>) =>
	r?.instructions.map((i) => i.text);

const PAGE = `Hoppa till innehåll
Meny
Recept
Julbord
Krämig julgröt
Publicerad 1 december
En gräddig gröt som räcker till hela familjen. Den tar en stund.
Hoppa till ingredienser
Tid: 1 timme 10 min
Skriv ut
Ingredienser
4 portioner
3 dl grötris
½ tsk salt
1 liter mjölk
1 kanelstång
Till servering:
Socker
Kanel
Gör så här
1. Koka upp ris, salt och vatten.
2. Tillsätt mjölken och låt sjuda i 40 minuter.
Servera med kanel.
Dela receptet
3 kommentarer
Anna
Jag använde 5 dl ris. Så gott!`;

describe("parsePageText", () => {
	it("reads a whole Swedish page and leaves menus and comments out", () => {
		const recipe = parsePageText(PAGE, {
			url: "https://example.com/recept/kramig-julgrot/",
		});
		expect(recipe?.title).toBe("Krämig julgröt");
		expect(recipe?.servings).toBe(4);
		expect(recipe?.totalMinutes).toBe(70);
		expect(names(recipe)).toEqual([
			"grötris",
			"salt",
			"mjölk",
			"kanelstång",
			"Socker",
			"Kanel",
		]);
		expect(recipe?.ingredients[1]).toMatchObject({
			quantity: 0.5,
			unit: "tsp",
			groupName: null,
		});
		expect(recipe?.ingredients[4].groupName).toBe("Till servering");
		expect(steps(recipe)).toEqual([
			"Koka upp ris, salt och vatten.",
			"Tillsätt mjölken och låt sjuda i 40 minuter.",
			"Servera med kanel.",
		]);
	});

	it("keeps the method when share buttons sit above it", () => {
		const recipe = parsePageText(
			"Bröd\nIngredients\n500 g flour\n1 tsp salt\nShare this\nMethod\nMix.\nBake it.",
		);
		expect(names(recipe)).toEqual(["flour", "salt"]);
		expect(steps(recipe)).toEqual(["Mix.", "Bake it."]);
	});

	it("finds the parts without their headings", () => {
		const noMethod = parsePageText(
			`Gröt\nIngredienser:\n3 dl ris\n1 l mjölk\nKoka upp vatten och ris i en stor kastrull och låt det sjuda under lock i tio minuter.\nRör om.`,
		);
		expect(names(noMethod)).toEqual(["ris", "mjölk"]);
		expect(steps(noMethod)).toHaveLength(2);
		const noList = parsePageText(
			"Gröt\n3 dl ris\n1 l mjölk\nGör så här:\nKoka.",
		);
		expect(names(noList)).toEqual(["ris", "mjölk"]);
		expect(steps(noList)).toEqual(["Koka."]);
	});

	it("does not take a sentence for a heading, or guess without a recipe", () => {
		expect(
			parsePageText("Ingredienserna köpte vi i går.\nMetoden är enkel."),
		).toBeNull();
		expect(parsePageText("")).toBeNull();
	});
});

describe("htmlToText", () => {
	it("puts list items on their own lines and drops scripts and menus", () => {
		const { text, heading } = htmlToText(
			`<head><title>x</title></head><nav>Meny</nav><header><h1>Gr&ouml;t <b>deluxe</b></h1></header>
			<script>var a = "<p>no</p>";</script><h2>Ingredienser</h2><ul><li>3&nbsp;dl <span>ris</span></li><li>1 l
			mj&ouml;lk</li></ul><h2>Gör så här</h2><p>Koka.<br>Rör.</p>`,
		);
		expect(heading).toBe("Gröt deluxe");
		expect(text).toBe(
			"Ingredienser\n3 dl ris\n1 l mjölk\nGör så här\nKoka.\nRör.",
		);
		expect(parsePageText(text, { heading })?.title).toBe("Gröt deluxe");
	});
});
