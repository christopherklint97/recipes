// @vitest-environment jsdom

import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RecipeImage } from "./RecipeImage.tsx";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

const loading = () =>
	vi
		.spyOn(HTMLImageElement.prototype, "complete", "get")
		.mockReturnValue(false);

describe("RecipeImage", () => {
	it("shows the picture", () => {
		loading();
		const { container } = render(<RecipeImage src="/a.jpg" />);
		expect(container.querySelector("img")?.getAttribute("src")).toBe("/a.jpg");
	});

	it("leaves nothing behind without a picture", () => {
		const { container } = render(<RecipeImage src={null} />);
		expect(container.childElementCount).toBe(0);
	});

	it("goes away when the picture can't be loaded, and tries a new one", () => {
		loading();
		const { container, rerender } = render(
			<RecipeImage src="/lost.jpg" fallback={<i />} />,
		);
		fireEvent.error(container.querySelector("img") as HTMLImageElement);
		expect(container.innerHTML).toBe("<i></i>");
		rerender(<RecipeImage src="/new.jpg" fallback={<i />} />);
		expect(container.querySelector("img")?.getAttribute("src")).toBe(
			"/new.jpg",
		);
	});

	it("notices a picture that failed before React was ready", () => {
		vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(
			true,
		);
		const { container } = render(<RecipeImage src="/lost.jpg" />);
		expect(container.childElementCount).toBe(0);
	});
});
