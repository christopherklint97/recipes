import { Play } from "lucide-react";
import { convertText } from "#/lib/units.ts";
import { cn } from "#/lib/utils.ts";
import { useMeasurementSystem } from "./Amount.tsx";

// The last character is never the punctuation of the sentence around the link.
const LINK = /(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)])/;

function hostOf(url: string): string | null {
	try {
		return new URL(url).hostname.replace(/^(www|m)\./, "");
	} catch {
		return null;
	}
}

/** A link out of the app: a video gets a button, anything else its label or the name of the site. */
export function RecipeLink({ url, label }: { url: string; label?: string }) {
	const host = hostOf(url);
	const isVideo = host === "youtu.be" || host === "youtube.com";
	return (
		<a
			href={url}
			target="_blank"
			rel="noreferrer"
			className={cn(
				isVideo
					? "inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-md border px-3 align-middle text-sm font-medium text-foreground hover:bg-accent"
					: "underline underline-offset-4",
			)}
		>
			{isVideo && <Play className="size-4" />}
			{isVideo ? "Watch video" : (label ?? host ?? url)}
		</a>
	);
}

/** The text of a step or a note: web addresses as links, amounts in the chosen units. */
export function RecipeText({ text }: { text: string }) {
	const system = useMeasurementSystem();
	return text.split(LINK).map((part, index) =>
		index % 2 === 1 ? (
			// biome-ignore lint/suspicious/noArrayIndexKey: the parts of one text never move
			<RecipeLink key={index} url={part} />
		) : (
			convertText(part, system)
		),
	);
}
