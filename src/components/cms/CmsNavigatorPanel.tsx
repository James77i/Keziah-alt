import { useState } from 'react';
import {
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Layers,
  Monitor,
  Smartphone,
  Tablet,
  Trash2,
  X
} from 'lucide-react';
import type { CmsBlock } from '../../lib/cms';
import { getBlockLabel } from './cmsWidgets';

export function CmsNavigatorPanel({
  blocks,
  selectedBlockId,
  canEdit,
  onSelect,
  onMove,
  onToggleVisible,
  onDuplicate,
  onDelete,
  onClose
}: {
  blocks: CmsBlock[];
  selectedBlockId: string;
  canEdit: boolean;
  onSelect: (id: string) => void;
  onMove: (fromIdx: number, toIdx: number) => void;
  onToggleVisible: (id: string) => void;
  onDuplicate: (block: CmsBlock, idx: number) => void;
  onDelete: (block: CmsBlock) => void;
  onClose: () => void;
}) {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dropIdx, setDropIdx] = useState<number | null>(null);

  return (
    <aside className="w-full xl:w-64 shrink-0 rounded-xl bg-li-surface shadow-xs flex flex-col max-h-[calc(100vh-140px)] overflow-hidden">
      <div className="px-4 py-3 bg-black/[0.025] dark:bg-white/[0.03] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#111111] dark:text-white">
          <Layers className="w-3.5 h-3.5 text-li-accent-strong" />
          <span>Navigator</span>
          <span className="text-[11px] font-normal text-[#6f6a62] dark:text-white/50 tabular-nums">
            ({blocks.length})
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigator"
          className="p-1 rounded-md hover:bg-black/[0.06] dark:hover:bg-white/[0.1] text-[#6f6a62] dark:text-white/60 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
        {blocks.length === 0 ? (
          <p className="text-xs text-center text-[#6f6a62] dark:text-white/50 py-8">
            No sections yet. Drag a widget from the left panel.
          </p>
        ) : (
          blocks.map((block, idx) => {
            const isSelected = block.id === selectedBlockId;
            const isBuiltin = block.type === 'builtin_module';
            const hiddenSomeDevice =
              block.style?.hideDesktop || block.style?.hideTablet || block.style?.hideMobile;
            return (
              <div key={block.id}>
                {dropIdx === idx && (
                  <div className="h-1 rounded-full bg-li-accent my-1" />
                )}
                <div
                  draggable={canEdit}
                  onDragStart={(e) => {
                    setDragIdx(idx);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', block.id);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropIdx(idx);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIdx !== null && dragIdx !== idx) {
                      const target = dragIdx < idx ? idx - 1 : idx;
                      onMove(dragIdx, target);
                    }
                    setDragIdx(null);
                    setDropIdx(null);
                  }}
                  onDragEnd={() => {
                    setDragIdx(null);
                    setDropIdx(null);
                  }}
                  onClick={() => onSelect(block.id)}
                  className={`group rounded-lg px-2 py-2 flex items-center gap-1.5 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-li-accent/18 text-[#111111] dark:text-white'
                      : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-[#44403c] dark:text-white/75'
                  } ${!block.visible ? 'opacity-50' : ''}`}
                >
                  <GripVertical className="w-3.5 h-3.5 text-[#8e887f] dark:text-white/35 shrink-0 cursor-grab" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium truncate">
                      {getBlockLabel(block)}
                    </p>
                    <p className="text-[10px] opacity-60 truncate">
                      {block.title || block.quote || block.ctaLabel || `${block.items?.length || 0} items`}
                    </p>
                    {hiddenSomeDevice && (
                      <div className="flex items-center gap-1 mt-0.5 text-[9px] text-li-accent-strong">
                        {block.style?.hideDesktop && <Monitor className="w-2.5 h-2.5" />}
                        {block.style?.hideTablet && <Tablet className="w-2.5 h-2.5" />}
                        {block.style?.hideMobile && <Smartphone className="w-2.5 h-2.5" />}
                        <span>hidden on selected</span>
                      </div>
                    )}
                  </div>
                  <div
                    className="flex items-center gap-0.5 opacity-80 xl:opacity-0 xl:group-hover:opacity-100 transition-opacity shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => onToggleVisible(block.id)}
                      aria-label={block.visible ? 'Hide layer' : 'Show layer'}
                      className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                    >
                      {block.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    </button>
                    {!isBuiltin && (
                      <>
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() => onDuplicate(block, idx)}
                          aria-label="Duplicate layer"
                          className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() => onDelete(block)}
                          aria-label="Delete layer"
                          className="p-1 rounded text-[#9b3d35] dark:text-[#f0c1b9] hover:bg-red-500/12 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
