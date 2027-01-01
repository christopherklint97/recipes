// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const settings = vi.hoisted(() => ({ measurementSystem: "metric" }));
vi.mock("@tanstack/react-router", () => ({
	getRouteApi: () => ({ useLoaderData: () => settings }),
}));

import { RecipeText } from "./RecipeLink.tsx";

afterEach(cleanup);

const links = () =>
	screen
		.queryAllByRole("link")
		.map((link) => [link.textContent, link.getAttribute("href")]);

describe("RecipeText", () => {
	it("makes a video and a site into links and leaves the sentence alone", () => {
		const { container } = render(
			<RecipeText text="Cut (see https://youtu.be/abc123). More: https://www.example.com/a?b=1, enjoy." />,
		);
		expect(links()).toEqual([
			["Watch video", "https://youtu.be/abc123"],
			["example.com", "https://www.example.com/a?b=1"],
		]);
		expect(container.textContent).toBe(
			"Cut (see Watch video). More: example.com, enjoy.",
		);
	});

	it("only links web addresses", () => {
		const text =
			"Heat to 200. <b>Stir</b> javascript:alert(1) http:// www.a.se";
		const { container } = render(<RecipeText text={text} />);
		expect(links()).toEqual([]);
		expect(container.textContent).toBe(text);
	});

	it("takes only YouTube itself for a video", () => {
		render(<RecipeText text="https://youtube.com.example.org/watch" />);
		expect(links()[0]?.[0]).toBe("youtube.com.example.org");
	});

	it("shows the chosen units, but never changes an address", () => {
		settings.measurementSystem = "imperial";
		const { container } = render(
			<RecipeText text="Bake 300 g at 200°C: https://example.com/200g-300g" />,
		);
		expect(links()).toEqual([["example.com", "https://example.com/200g-300g"]]);
		expect(container.textContent).toBe("Bake 10½ oz at 390°F: example.com");
		settings.measurementSystem = "metric";
	});
});
