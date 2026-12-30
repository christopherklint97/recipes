import {
	AutoScrollActivator,
	closestCenter,
	DndContext,
	KeyboardSensor,
	type Modifier,
	PointerSensor,
	useSensor,
	useSensors,
} from "@dnd-kit/core";
import {
	SortableContext,
	sortableKeyboardCoordinates,
	useSortable,
	verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { GripVertical } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "#/lib/utils.ts";

/** Straight up and down, and never out of the list. */
const withinList: Modifier = ({
	transform,
	draggingNodeRect: step,
	containerNodeRect: list,
}) => ({
	...transform,
	x: 0,
	y:
		step && list
			? Math.max(
					list.top - step.top,
					Math.min(transform.y, list.bottom - step.bottom),
				)
			: transform.y,
});

// The page follows the step, not the finger, so it stops where the list ends.
const autoScroll = {
	activator: AutoScrollActivator.DraggableRect,
	acceleration: 5,
	threshold: { x: 0, y: 0.15 },
};

/** The steps of a recipe, dragged by their number. A step is known by its place, counted from 1. */
export function SortableSteps({
	count,
	onMove,
	children,
}: {
	count: number;
	onMove: (from: number, to: number) => void;
	children: ReactNode;
}) {
	const sensors = useSensors(
		useSensor(PointerSensor),
		useSensor(KeyboardSensor, {
			coordinateGetter: sortableKeyboardCoordinates,
		}),
	);
	return (
		<DndContext
			id="recipe-steps"
			sensors={sensors}
			collisionDetection={closestCenter}
			modifiers={[withinList]}
			autoScroll={autoScroll}
			onDragEnd={({ active, over }) => {
				if (over && over.id !== active.id)
					onMove(Number(active.id) - 1, Number(over.id) - 1);
			}}
		>
			<SortableContext
				items={Array.from({ length: count }, (_, index) => index + 1)}
				strategy={verticalListSortingStrategy}
			>
				{children}
			</SortableContext>
		</DndContext>
	);
}

export function SortableStep({
	index,
	children,
}: {
	index: number;
	children: ReactNode;
}) {
	const {
		attributes,
		listeners,
		setNodeRef,
		setActivatorNodeRef,
		transform,
		transition,
		isDragging,
	} = useSortable({ id: index + 1 });
	return (
		<div
			ref={setNodeRef}
			style={{
				transform: transform
					? `translate3d(0, ${transform.y}px, 0)`
					: undefined,
				transition,
			}}
			className={cn(
				"flex items-start gap-2",
				isDragging &&
					"relative z-10 rounded-md bg-card shadow-lg ring-1 ring-ring",
			)}
		>
			<button
				type="button"
				ref={setActivatorNodeRef}
				{...attributes}
				{...listeners}
				aria-label={`Move step ${index + 1}`}
				className="flex h-14 w-10 shrink-0 cursor-grab touch-none select-none flex-col items-center justify-center gap-1 rounded-md bg-muted text-sm font-medium text-muted-foreground outline-none [-webkit-touch-callout:none] focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing"
			>
				{index + 1}
				<GripVertical className="size-4" />
			</button>
			<div className="min-w-0 flex-1 space-y-2">{children}</div>
		</div>
	);
}
