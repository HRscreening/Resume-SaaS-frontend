import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { cn } from "@/lib/utils";
import { formatScore } from "../scoreExplain";
import { MANUAL_POOL_STATUSES, POOL_STATUSES, POOL_STATUS_LABEL, nextStatusOnDrop } from "../pool";
import type { ManualPoolStatus, PoolEntry, PoolStatus } from "../types";
import { ProspectAvatar } from "./ProspectAvatar";

interface PoolBoardProps {
  entries: PoolEntry[];
  onOpen: (entry: PoolEntry) => void;
  onMove: (entry: PoolEntry, status: ManualPoolStatus) => void;
  error: string | null;
}

function Card({ entry, onOpen }: { entry: PoolEntry; onOpen: (entry: PoolEntry) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: entry.entry_id });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;
  const subtitle = [entry.current_title, entry.current_company].filter(Boolean).join(" at ");
  return (
    <div
      ref={setNodeRef} style={style} {...listeners} {...attributes} onClick={() => onOpen(entry)}
      className={cn("cursor-grab rounded-xl border border-[#E5E3DF] bg-white p-3 shadow-sm", isDragging && "z-10 opacity-80 shadow-md")}
    >
      <div className="flex items-center gap-3">
        <ProspectAvatar name={entry.full_name} photoUrl={entry.photo_url} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-[#0F0F0F]">{entry.full_name ?? "Name hidden"}</p>
          <p className="truncate text-xs text-[#737373]">{subtitle}</p>
        </div>
        {entry.score != null && <span className="text-xs font-semibold tabular-nums text-[#3D3D3D]">{formatScore(entry.score)}%</span>}
      </div>
    </div>
  );
}

function Column({ status, entries, onOpen }: { status: PoolStatus; entries: PoolEntry[]; onOpen: (entry: PoolEntry) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: status, disabled: !MANUAL_POOL_STATUSES.some((s) => s === status) });
  return (
    <div ref={setNodeRef} className={cn("min-h-[8rem] space-y-2 rounded-2xl bg-[#FAFAF8] p-3", isOver && "ring-2 ring-[#C85A17]")}>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-[#737373]">{POOL_STATUS_LABEL[status]} ({entries.length})</h3>
      {entries.map((e) => <Card key={e.entry_id} entry={e} onOpen={onOpen} />)}
    </div>
  );
}

export function PoolBoard({ entries, onOpen, onMove, error }: PoolBoardProps) {
  // A small drag distance keeps a plain click free to open the drawer.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const onDragEnd = (event: DragEndEvent) => {
    const entry = entries.find((e) => e.entry_id === event.active.id);
    if (!entry) return;
    const next = nextStatusOnDrop(entry.status, event.over ? String(event.over.id) : null);
    if (next) onMove(entry, next);
  };
  return (
    <div className="space-y-2">
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {POOL_STATUSES.map((status) => (
            <Column key={status} status={status} entries={entries.filter((e) => e.status === status)} onOpen={onOpen} />
          ))}
        </div>
      </DndContext>
    </div>
  );
}
