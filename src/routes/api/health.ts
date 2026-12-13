import { createFileRoute } from "@tanstack/react-router";
import { sql } from "drizzle-orm";
import { db } from "../../db/index.ts";

/** Liveness + database check for the container healthcheck and deploy script. No auth. */
export const Route = createFileRoute("/api/health")({
	server: {
		handlers: {
			GET: () => {
				try {
					db.get(sql`select 1`);
					return Response.json(
						{ ok: true },
						{ headers: { "Cache-Control": "no-store" } },
					);
				} catch {
					return Response.json(
						{ ok: false },
						{ status: 503, headers: { "Cache-Control": "no-store" } },
					);
				}
			},
		},
	},
});
