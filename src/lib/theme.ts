export const THEMES = ["auto", "light", "dark"] as const;
export type ThemePreference = (typeof THEMES)[number];

const STORAGE_KEY = "recipes-theme";

export function savedTheme(): ThemePreference {
	const saved = localStorage.getItem(STORAGE_KEY);
	return THEMES.find((theme) => theme === saved) ?? "auto";
}

export function saveTheme(preference: ThemePreference) {
	localStorage.setItem(STORAGE_KEY, preference);
	applyTheme();
}

function shouldUseDark(preference: ThemePreference) {
	if (preference !== "auto") return preference === "dark";
	const hour = new Date().getHours();
	return (
		hour >= 18 ||
		hour < 6 ||
		window.matchMedia("(prefers-color-scheme: dark)").matches
	);
}

export function applyTheme() {
	const dark = shouldUseDark(savedTheme());
	document.documentElement.classList.toggle("dark", dark);
	document.documentElement.style.colorScheme = dark ? "dark" : "light";
	const themeColor = document.querySelector<HTMLMetaElement>(
		'meta[name="theme-color"]',
	);
	if (themeColor) themeColor.content = dark ? "#0a0a0a" : "#ffffff";
}

/** Keeps "auto" right while the app is open. Returns the clean-up. */
export function followTheme() {
	applyTheme();
	const media = window.matchMedia("(prefers-color-scheme: dark)");
	media.addEventListener("change", applyTheme);
	const timer = window.setInterval(applyTheme, 60_000);
	return () => {
		media.removeEventListener("change", applyTheme);
		window.clearInterval(timer);
	};
}
