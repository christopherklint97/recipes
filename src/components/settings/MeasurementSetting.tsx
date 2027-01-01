import type { MeasurementSystem } from "../../lib/units.ts";
import { Label } from "../ui/label.tsx";

export function MeasurementSetting({
	value,
	onChange,
	saving,
}: {
	value: MeasurementSystem;
	onChange: (value: MeasurementSystem) => void;
	saving: boolean;
}) {
	return (
		<div className="space-y-2">
			<Label htmlFor="measurement-system">Units</Label>
			<select
				id="measurement-system"
				value={value}
				disabled={saving}
				onChange={(event) => onChange(event.target.value as MeasurementSystem)}
				className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 sm:max-w-64"
			>
				<option value="metric">Metric (g, dl, °C)</option>
				<option value="imperial">Imperial (oz, cups, °F)</option>
			</select>
			<p className="text-sm text-muted-foreground">
				Converted amounts are rounded to what you can measure.
			</p>
		</div>
	);
}
