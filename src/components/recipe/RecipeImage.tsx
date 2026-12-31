import { type ReactNode, useCallback, useState } from "react";
import { cn } from "../../lib/utils.ts";

/**
 * A recipe's picture. Without one, or when it can't be loaded, the `fallback` is shown instead:
 * nothing, unless the place needs something. Never leave an empty box for it.
 */
export function RecipeImage({
	src,
	className,
	fallback = null,
}: {
	src: string | null | undefined;
	className?: string;
	fallback?: ReactNode;
}) {
	const [failed, setFailed] = useState<string | null>(null);
	// A server-rendered picture can fail before React listens for the error.
	const checkLoaded = useCallback((image: HTMLImageElement | null) => {
		if (image?.complete && image.naturalWidth === 0)
			setFailed(image.getAttribute("src"));
	}, []);

	if (!src || failed === src) return fallback;
	return (
		<img
			key={src}
			ref={checkLoaded}
			src={src}
			alt=""
			className={cn("object-cover", className)}
			onError={() => setFailed(src)}
		/>
	);
}
