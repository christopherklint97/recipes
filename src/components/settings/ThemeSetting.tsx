import { useEffect, useState } from "react";
import {
	savedTheme,
	saveTheme,
	type ThemePreference,
} from "../../lib/theme.ts";
import { Label } from "../ui/label.tsx";

/** Saved on this device only. */
export function ThemeSetting() {
	const [theme, setTheme] = useState<ThemePreference>("auto");
	useEffect(() => setTheme(savedTheme()), []);

	return (
		<div className="space-y-2">
			<Label htmlFor="theme">Theme</Label>
			<select
				id="theme"
				value={theme}
				onChange={(event) => {
					const next = event.target.value as ThemePreference;
					setTheme(next);
					saveTheme(next);
				}}
				className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:max-w-64"
			>
				<option value="auto">Automatic</option>
				<option value="light">Light</option>
				<option value="dark">Dark</option>
			</select>
			<p className="text-sm text-muted-foreground">
				Automatic is dark from 18:00 to 06:00, and whenever your device is.
			</p>
		</div>
	);
}
