import { getRouteApi } from "@tanstack/react-router";
import { formatAmount, type MeasurementSystem } from "../../lib/units.ts";

const appRoute = getRouteApi("/_app");

export function useMeasurementSystem(): MeasurementSystem {
	return appRoute.useLoaderData().measurementSystem;
}

/** An ingredient's amount in the chosen units. */
export function Amount({
	quantity,
	unit,
	suffix = "",
}: {
	quantity: number | null;
	unit: string | null;
	suffix?: string;
}) {
	const parts = formatAmount(quantity, unit, useMeasurementSystem());
	if (parts.length === 0) return null;
	return (
		<span className="shrink-0">
			{parts.map((part, index) => (
				<span key={part.unit}>
					{index > 0 && " "}
					<span className="font-medium tabular-nums">
						{part.quantity}
						{part.quantity && index === parts.length - 1 && suffix}
					</span>
					{part.quantity && part.unit && " "}
					<span className="text-muted-foreground">{part.unit}</span>
				</span>
			))}
		</span>
	);
}
