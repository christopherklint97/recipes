// @vitest-environment jsdom

import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RecipeForm, type RecipeFormValues } from "./RecipeForm.tsx";

const steps = [
	{ text: "Whisk", durationSeconds: null },
	{ text: "Fold", durationSeconds: 120 },
	{ text: "Chill", durationSeconds: 600 },
];

// jsdom has no layout: each step is 100 px high, in the order of the page.
beforeEach(() => {
	vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
		function (this: HTMLElement) {
			const inside = this.querySelectorAll("[aria-label^='Move step']");
			const first = Number(
				inside[0]?.getAttribute("aria-label")?.slice("Move step ".length) ?? 1,
			);
			return new DOMRect(
				0,
				(first - 1) * 100,
				300,
				Math.max(1, inside.length) * 100 - 10,
			);
		},
	);
	Element.prototype.scrollIntoView = () => {};
});
afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

const press = async (target: Element, code: string) => {
	fireEvent.keyDown(target, { code });
	// The keyboard sensor starts to listen a moment later.
	await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
};

describe("RecipeForm steps", () => {
	it("saves a moved step in its new place, with its timer", async () => {
		const onSubmit = vi.fn<(values: RecipeFormValues) => void>();
		render(
			<RecipeForm
				submitLabel="Save"
				defaultValues={{ title: "Tiramisu", instructions: steps }}
				onSubmit={onSubmit}
			/>,
		);

		const handle = screen.getByRole("button", { name: "Move step 3" });
		handle.focus();
		await press(handle, "Space");
		await press(handle, "ArrowUp");
		await press(handle, "Space");
		fireEvent.click(screen.getByRole("button", { name: "Save" }));

		await waitFor(() => expect(onSubmit).toHaveBeenCalled());
		expect(onSubmit.mock.calls[0]?.[0].instructions).toEqual([
			steps[0],
			steps[2],
			steps[1],
		]);
	});
});
