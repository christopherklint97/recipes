// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { followTheme } from "../../lib/theme.ts";
import { ThemeSetting } from "./ThemeSetting.tsx";

const isDark = () => document.documentElement.classList.contains("dark");
const select = () =>
	screen.getByRole("combobox", { name: "Theme" }) as HTMLSelectElement;

beforeEach(() => {
	localStorage.clear();
	vi.useFakeTimers();
	vi.setSystemTime(new Date(2026, 5, 1, 17, 59, 30));
	window.matchMedia = vi.fn().mockReturnValue({
		matches: false,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
	});
});
afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

describe("ThemeSetting", () => {
	it("starts on the saved theme", () => {
		localStorage.setItem("recipes-theme", "light");
		render(<ThemeSetting />);
		expect(select().value).toBe("light");
	});

	it("changes the theme at once and remembers it", () => {
		render(<ThemeSetting />);
		expect(select().value).toBe("auto");
		fireEvent.change(select(), { target: { value: "dark" } });
		expect(isDark()).toBe(true);
		expect(localStorage.getItem("recipes-theme")).toBe("dark");
		fireEvent.change(select(), { target: { value: "light" } });
		expect(isDark()).toBe(false);
	});
});

describe("followTheme", () => {
	it("turns automatic dark in the evening, but leaves a chosen theme", () => {
		const stop = followTheme();
		expect(isDark()).toBe(false);
		vi.advanceTimersByTime(60_000);
		expect(isDark()).toBe(true);
		localStorage.setItem("recipes-theme", "light");
		vi.advanceTimersByTime(60_000);
		expect(isDark()).toBe(false);
		stop();
	});
});
