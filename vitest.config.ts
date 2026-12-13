import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import type { PluginOption } from "vite";
import { defineConfig } from "vitest/config";

// TanStack Start's route-tree plugin has a `configureVitest` hook that calls
// `defineCacheKeyGenerator`, which only exists in Vitest 5. Drop the hook until the Vitest 5
// upgrade; it only tunes Vitest's module cache for the generated route tree.
function withoutVitestHooks(option: PluginOption): PluginOption {
	if (Array.isArray(option)) return option.map(withoutVitestHooks);
	if (option && typeof option === "object" && "configureVitest" in option) {
		const { configureVitest: _ignored, ...plugin } = option;
		return plugin;
	}
	return option;
}

export default defineConfig({
	plugins: [withoutVitestHooks(tanstackStart())],
});
