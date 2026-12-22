import { afterEach, describe, expect, it, vi } from "vitest";
import { scrapeRecipeFromUrl } from "./jsonld.ts";

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("scrapeRecipeFromUrl instruction text", () => {
	it("fully decodes repeatedly encoded Swedish HTML entities", async () => {
		const recipe = {
			"@context": "https://schema.org",
			"@type": "Recipe",
			name: "One pot pasta",
			recipeYield: "4 portioner",
			recipeIngredient: ["1 zucchini"],
			recipeInstructions: [
				{
					"@type": "HowToStep",
					text: "T&amp;auml;rna zucchini. R&amp;ouml;r om och tills&amp;auml;tt pur&amp;eacute;.",
				},
			],
		};
		vi.stubGlobal(
			"fetch",
			vi.fn(
				async () =>
					new Response(
						`<script type="application/ld+json">${JSON.stringify(recipe)}</script>`,
						{ status: 200 },
					),
			),
		);

		const result = await scrapeRecipeFromUrl("https://example.com/recipe");

		expect(result.instructions[0]?.text).toBe(
			"Tärna zucchini. Rör om och tillsätt puré.",
		);
	});
});

describe("scrapeRecipeFromUrl without recipe data", () => {
	const respond = (body: string, status = 200) =>
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => new Response(body, { status })),
		);

	it("reads the recipe from the page's text and marks it as guessed", async () => {
		respond(
			`<meta property="og:image" content="https://example.com/a.jpg"><h1>Gröt</h1><h2>Ingredienser</h2><ul><li>3 dl ris</li><li>1 l mjölk</li></ul><h2>Gör så här</h2><ol><li>Koka.</li></ol>`,
		);
		const result = await scrapeRecipeFromUrl("https://example.com/grot");
		expect(result).toMatchObject({
			title: "Gröt",
			guessed: true,
			heroImage: "https://example.com/a.jpg",
			servings: 2,
		});
		expect(result.ingredients).toHaveLength(2);
		expect(result.instructions).toHaveLength(1);
	});

	it("explains a refused page and a page without a recipe", async () => {
		respond("Checking your browser...", 454);
		await expect(scrapeRecipeFromUrl("https://example.com/a")).rejects.toThrow(
			"doesn't let the app read this page (454)",
		);
		respond("<h1>Om oss</h1><p>Hej.</p>");
		await expect(scrapeRecipeFromUrl("https://example.com/a")).rejects.toThrow(
			"No recipe was found",
		);
	});
});
