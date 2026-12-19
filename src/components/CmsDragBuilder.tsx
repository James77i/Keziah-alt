import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  LayoutTemplate,
  MousePointerClick,
  Plus,
  Quote,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Type
} from 'lucide-react';
import {
  CMS_IMAGE_PRESETS,
  CMS_PAGE_LIST,
  CMS_ROUTE_OPTIONS,
  fetchAllCmsPagesAdmin,
  getDefaultCmsPage,
  saveCmsPage,
  type CmsBlock,
  type CmsBlockType,
  type CmsPageDocument,
  type CmsPageSlug
} from '../lib/cms';
import { CmsBlockRenderer } from './CmsPageRenderer';

const BLOCK_PALETTE: Array<{
  type: Exclude<CmsBlockType, 'builtin_module'>;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    type: 'hero',
    label: 'Page Hero',
    description: 'Eyebrow, large serif title, italic subtitle, optional CTAs',
    icon: Type
  },
  {
    type: 'split_feature',
    label: 'Split Feature',
    description: 'Book cover or monogram alongside editorial story copy',
    icon: LayoutTemplate
  },
  {
    type: 'quote',
    label: 'Editorial Quote',
    description: 'Highlighted blockquote with attribution and reflection note',
    icon: Quote
  },
  {
    type: 'story_card',
    label: 'Story Prose Card',
    description: 'Clean narrative card supporting multi-paragraph copy',
    icon: FileText
  },
  {
    type: 'callout_banner',
    label: 'Announcement Banner',
    description: 'Gold-tinted banner for launches, events, or promotions',
    icon: Sparkles
  },
  {
    type: 'cta_row',
    label: 'Action Buttons',
    description: 'Centered primary and secondary navigation buttons',
    icon: MousePointerClick
  }
];

function createBlockFromTemplate(type: Exclude<CmsBlockType, 'builtin_module'>): CmsBlock {
  const id = `${type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  switch (type) {
    case 'hero':
      return {
        id,
        type,
        visible: true,
        align: 'center',
        eyebrow: 'Featured Collection',
        title: 'New Heading',
        subtitle: 'Add a short italic line that sets the tone for this page.'
      };
    case 'split_feature':
      return {
        id,
        type,
        visible: true,
        eyebrow: 'Spotlight',
        title: 'Behind the Next Story',
        imageUrl: '/crimson-trails-cover.png',
        imageAlt: 'Book cover spotlight',
        body: 'Share an editorial note, behind-the-scenes reflection, or reading guide here.\n\nSeparate paragraphs with a blank line.',
        ctaLabel: 'Explore the Book',
        ctaHref: '/books/crimson-trails'
      };
    case 'quote':
      return {
        id,
        type,
        visible: true,
        eyebrow: 'Author Reflection',
        quote: 'Silence holds the stories waiting patiently for ink.',
        attribution: 'M.L.'
      };
    case 'callout_banner':
      return {
        id,
        type,
        visible: true,
        eyebrow: 'Announcement',
        title: 'New Chapter Release',
        subtitle: 'Sign in with a Reader Account or unlock the full edition with Paystack.',
        ctaLabel: 'Open Library',
        ctaHref: '/library'
      };
    case 'cta_row':
      return {
        id,
        type,
        visible: true,
        ctaLabel: 'Explore the Library',
        ctaHref: '/library',
        secondaryLabel: 'Meet the Author',
        secondaryHref: '/author'
      };
    default:
      return {
        id,
        type: 'story_card',
        visible: true,
        align: 'center',
        eyebrow: 'Author Note',
        title: 'A Note to Readers',
        body: 'Write paragraphs for this page. Blank lines automatically create clean spacing.'
      };
  }
}

export function CmsDragBuilder({
  userId,
  canEdit,
  onStatusBanner
}: {
  userId?: string;
  canEdit: boolean;
  onStatusBanner: (banner: { text: string; isError: boolean }) => void;
}) {
  const [pages, setPages] = useState<Record<CmsPageSlug, CmsPageDocument>>(() => ({
    home: getDefaultCmsPage('home'),
    about: getDefaultCmsPage('about'),
    dedication: getDefaultCmsPage('dedication'),
    library: getDefaultCmsPage('library'),
    poetry: getDefaultCmsPage('poetry'),
    lens: getDefaultCmsPage('lens')
  }));
  const [loading, setLoading] = useState(true);
  const [needsSql, setNeedsSql] = useState(false);
  const [activeSlug, setActiveSlug] = useState<CmsPageSlug>('home');
  const [selectedBlockId, setSelectedBlockId] = useState<string>('home-hero-intro');
  const [inspectorMode, setInspectorMode] = useState<'edit' | 'preview'>('edit');
  const [saving, setSaving] = useState(false);
  const [dirtySlugs, setDirtySlugs] = useState<Set<CmsPageSlug>>(new Set());

  // Drag-and-drop state
  const [dragBlockIndex, setDragBlockIndex] = useState<number | null>(null);
  const [dragPaletteType, setDragPaletteType] = useState<
    Exclude<CmsBlockType, 'builtin_module'> | null
  >(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetchAllCmsPagesAdmin().then(({ pages: loaded, needsSqlSetup }) => {
      if (!active) return;
      setPages(loaded);
      setNeedsSql(needsSqlSetup);
      setSelectedBlockId((prev) => {
        const exists = loaded.home.blocks.some((b) => b.id === prev);
        return exists ? prev : loaded.home.blocks[0]?.id || '';
      });
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const activeDoc = pages[activeSlug];
  const activeMeta = CMS_PAGE_LIST.find((p) => p.slug === activeSlug) || CMS_PAGE_LIST[0];
  const selectedBlock =
    activeDoc.blocks.find((b) => b.id === selectedBlockId) || activeDoc.blocks[0] || null;

  function markDirty(slug: CmsPageSlug) {
    setDirtySlugs((prev) => {
      const next = new Set(prev);
      next.add(slug);
      return next;
    });
  }

  function updateBlocks(updater: (blocks: CmsBlock[]) => CmsBlock[]) {
    if (!canEdit) return;
    setPages((prev) => ({
      ...prev,
      [activeSlug]: {
        ...prev[activeSlug],
        blocks: updater(prev[activeSlug].blocks)
      }
    }));
    markDirty(activeSlug);
  }

  function handleSelectPage(slug: CmsPageSlug) {
    setActiveSlug(slug);
    setSelectedBlockId(pages[slug].blocks[0]?.id || '');
    setDropTargetIndex(null);
    setDragBlockIndex(null);
  }

  function handleUpdateSelectedBlock(patch: Partial<CmsBlock>) {
    if (!selectedBlock) return;
    updateBlocks((blocks) =>
      blocks.map((b) => (b.id === selectedBlock.id ? { ...b, ...patch } : b))
    );
  }

  function handleAddBlock(
    type: Exclude<CmsBlockType, 'builtin_module'>,
    insertAt?: number
  ) {
    if (!canEdit) return;
    const newBlock = createBlockFromTemplate(type);
    updateBlocks((blocks) => {
      const next = [...blocks];
      if (typeof insertAt === 'number' && insertAt >= 0 && insertAt <= next.length) {
        next.splice(insertAt, 0, newBlock);
      } else {
        next.push(newBlock);
      }
      return next;
    });
    setSelectedBlockId(newBlock.id);
    setInspectorMode('edit');
  }

  function handleMoveBlock(fromIdx: number, toIdx: number) {
    if (!canEdit || fromIdx === toIdx) return;
    updateBlocks((blocks) => {
      if (toIdx < 0 || toIdx >= blocks.length) return blocks;
      const next = [...blocks];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  }

  function handleDuplicateBlock(block: CmsBlock, index: number) {
    if (!canEdit || block.type === 'builtin_module') return;
    const copy: CmsBlock = {
      ...block,
      id: `${block.type}-${Date.now().toString(36)}`
    };
    updateBlocks((blocks) => {
      const next = [...blocks];
      next.splice(index + 1, 0, copy);
      return next;
    });
    setSelectedBlockId(copy.id);
  }

  function handleDeleteBlock(block: CmsBlock) {
    if (!canEdit || block.type === 'builtin_module') return;
    updateBlocks((blocks) => {
      const next = blocks.filter((b) => b.id !== block.id);
      if (selectedBlockId === block.id) {
        setSelectedBlockId(next[0]?.id || '');
      }
      return next;
    });
  }

  function handleResetPageDefault() {
    if (!canEdit) return;
    const def = getDefaultCmsPage(activeSlug);
    setPages((prev) => ({ ...prev, [activeSlug]: def }));
    setSelectedBlockId(def.blocks[0]?.id || '');
    markDirty(activeSlug);
    onStatusBanner({
      text: `Reset "${activeMeta.label}" layout to default draft. Click Save & Publish to apply.`,
      isError: false
    });
  }

  async function handleSaveActivePage() {
    if (!canEdit) return;
    setSaving(true);
    const result = await saveCmsPage(activeDoc, userId);
    setSaving(false);

    if (result.savedToDb) {
      setDirtySlugs((prev) => {
        const next = new Set(prev);
        next.delete(activeSlug);
        return next;
      });
      setNeedsSql(false);
      onStatusBanner({
        text: `Published "${activeMeta.label}" live to Supabase and your website.`,
        isError: false
      });
    } else {
      setNeedsSql(true);
      onStatusBanner({
        text: `Saved "${activeMeta.label}" in browser preview. Run the updated SQL Fix under Readers & Access so all visitors receive CMS updates (${result.error || 'cms_pages table missing'}).`,
        isError: false
      });
    }
  }

  function onDropAtIndex(targetIdx: number) {
    if (!canEdit) return;
    if (dragPaletteType) {
      handleAddBlock(dragPaletteType, targetIdx);
    } else if (dragBlockIndex !== null && dragBlockIndex !== targetIdx) {
      const adjusted = dragBlockIndex < targetIdx ? targetIdx - 1 : targetIdx;
      handleMoveBlock(dragBlockIndex, adjusted);
    }
    setDragBlockIndex(null);
    setDragPaletteType(null);
    setDropTargetIndex(null);
  }

  return (
    <div className="animate-enter-2 space-y-4">
      {/* Page Selector & Publish Bar */}
      <section className="rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-li-accent-strong">
              Visual Website CMS
            </p>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-medium text-[#111111] dark:text-white">
              Drag &amp; Drop Page Builder
            </h2>
            <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/60">
              Drag new blocks from the palette or reorder existing sections below, then save to update the live website.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={activeMeta.route}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Preview Live</span>
            </Link>
            <button
              type="button"
              disabled={!canEdit}
              onClick={handleResetPageDefault}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default</span>
            </button>
            <button
              type="button"
              disabled={!canEdit || saving}
              onClick={() => void handleSaveActivePage()}
              className="inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {saving
                  ? 'Publishing…'
                  : dirtySlugs.has(activeSlug)
                    ? 'Save & Publish Changes'
                    : 'Save & Publish Page'}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Website pages">
          {CMS_PAGE_LIST.map((page) => {
            const active = activeSlug === page.slug;
            const dirty = dirtySlugs.has(page.slug);
            return (
              <button
                key={page.slug}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectPage(page.slug)}
                className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-li-accent text-li-accent-fg shadow-xs'
                    : 'bg-black/[0.045] dark:bg-white/[0.07] text-[#5c564e] dark:text-white/70 hover:text-[#111111] dark:hover:text-white'
                }`}
              >
                <span>{page.label}</span>
                {dirty && (
                  <span
                    aria-label="Unsaved changes"
                    className={`w-1.5 h-1.5 rounded-full ${
                      active ? 'bg-li-accent-fg' : 'bg-li-accent-strong'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {needsSql && (
          <p className="rounded-lg bg-li-accent/12 px-4 py-2.5 text-xs text-[#44403c] dark:text-white/80">
            Heads up: <span className="font-mono">cms_pages</span> is not migrated in Supabase yet. Edits work immediately in your browser preview; run the updated SQL block under Readers &amp; Access to sync CMS edits globally for every visitor.
          </p>
        )}
      </section>

      {loading ? (
        <div className="rounded-xl bg-li-surface p-10 text-center text-sm text-[#6f6a62] dark:text-white/60">
          Loading page blocks…
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Left: Drag Block Palette */}
          <aside className="xl:col-span-3 rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-5 space-y-3">
            <div>
              <h3 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
                Add Section
              </h3>
              <p className="mt-0.5 text-[11px] text-[#6f6a62] dark:text-white/55">
                Drag into the canvas or tap + to append.
              </p>
            </div>

            <div className="space-y-2">
              {BLOCK_PALETTE.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.type}
                    draggable={canEdit}
                    onDragStart={(e) => {
                      setDragPaletteType(item.type);
                      setDragBlockIndex(null);
                      e.dataTransfer.effectAllowed = 'copy';
                      e.dataTransfer.setData('text/plain', item.type);
                    }}
                    onDragEnd={() => {
                      setDragPaletteType(null);
                      setDropTargetIndex(null);
                    }}
                    className="group rounded-lg bg-black/[0.035] dark:bg-white/[0.055] hover:bg-black/[0.06] dark:hover:bg-white/[0.09] p-3 flex items-start gap-2.5 transition-colors cursor-grab active:cursor-grabbing"
                  >
                    <div className="w-8 h-8 rounded-md bg-li-accent/15 text-li-accent-strong flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#111111] dark:text-white">
                        {item.label}
                      </p>
                      <p className="text-[11px] leading-snug text-[#6f6a62] dark:text-white/55">
                        {item.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => handleAddBlock(item.type)}
                      aria-label={`Add ${item.label}`}
                      className="w-7 h-7 rounded-full inline-flex items-center justify-center bg-li-accent/15 text-li-accent-strong hover:bg-li-accent hover:text-li-accent-fg cursor-pointer shrink-0 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Center: Sortable Page Canvas */}
          <section className="xl:col-span-5 rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-5 space-y-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
                  {activeMeta.label} Layout
                </h3>
                <p className="text-[11px] text-[#6f6a62] dark:text-white/55">
                  {activeDoc.blocks.length} sections · Route{' '}
                  <span className="font-mono">{activeMeta.route}</span>
                </p>
              </div>
              <span className="text-[11px] font-medium text-li-accent-strong">
                Drag to reorder
              </span>
            </div>

            <div className="space-y-2">
              {activeDoc.blocks.map((block, index) => {
                const isSelected = selectedBlock?.id === block.id;
                const isBuiltin = block.type === 'builtin_module';
                const showDropBefore = dropTargetIndex === index;

                return (
                  <div key={block.id}>
                    {showDropBefore && (
                      <div className="h-1.5 rounded-full bg-li-accent mb-2 transition-all" />
                    )}
                    <div
                      draggable={canEdit}
                      onDragStart={(e) => {
                        setDragBlockIndex(index);
                        setDragPaletteType(null);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', block.id);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDropTargetIndex(index);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        onDropAtIndex(index);
                      }}
                      onDragEnd={() => {
                        setDragBlockIndex(null);
                        setDropTargetIndex(null);
                      }}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`rounded-xl p-3.5 transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-li-accent/14 ring-2 ring-li-accent/60'
                          : 'bg-black/[0.035] dark:bg-white/[0.05] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]'
                      } ${!block.visible ? 'opacity-55' : ''}`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span
                          aria-hidden="true"
                          className="mt-1 text-[#8e887f] dark:text-white/40 cursor-grab active:cursor-grabbing shrink-0"
                        >
                          <GripVertical className="w-4 h-4" />
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-li-accent-strong">
                            <span>
                              {block.type === 'builtin_module'
                                ? 'Live Module'
                                : block.type.replace('_', ' ')}
                            </span>
                            {!block.visible && <span>· Hidden</span>}
                          </div>
                          <p className="mt-0.5 text-sm font-medium text-[#111111] dark:text-white truncate">
                            {block.title || block.quote || block.ctaLabel || 'Untitled section'}
                          </p>
                          {(block.subtitle || block.eyebrow || block.body) && (
                            <p className="text-[11px] text-[#6f6a62] dark:text-white/55 truncate">
                              {block.subtitle || block.body || block.eyebrow}
                            </p>
                          )}
                        </div>
                      </div>

                      <div
                        className="mt-2.5 pt-2 flex items-center justify-end gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={!canEdit || index === 0}
                          onClick={() => handleMoveBlock(index, index - 1)}
                          aria-label="Move section up"
                          className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#5c564e] dark:text-white/65 hover:bg-black/[0.08] dark:hover:bg-white/[0.12] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={!canEdit || index === activeDoc.blocks.length - 1}
                          onClick={() => handleMoveBlock(index, index + 1)}
                          aria-label="Move section down"
                          className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#5c564e] dark:text-white/65 hover:bg-black/[0.08] dark:hover:bg-white/[0.12] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() =>
                            updateBlocks((blocks) =>
                              blocks.map((b) =>
                                b.id === block.id ? { ...b, visible: !b.visible } : b
                              )
                            )
                          }
                          aria-label={block.visible ? 'Hide section' : 'Show section'}
                          title={block.visible ? 'Hide section' : 'Show section'}
                          className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#5c564e] dark:text-white/65 hover:bg-black/[0.08] dark:hover:bg-white/[0.12] cursor-pointer"
                        >
                          {block.visible ? (
                            <Eye className="w-3.5 h-3.5" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5" />
                          )}
                        </button>
                        {!isBuiltin && (
                          <>
                            <button
                              type="button"
                              disabled={!canEdit}
                              onClick={() => handleDuplicateBlock(block, index)}
                              aria-label="Duplicate section"
                              className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#5c564e] dark:text-white/65 hover:bg-black/[0.08] dark:hover:bg-white/[0.12] cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!canEdit}
                              onClick={() => handleDeleteBlock(block)}
                              aria-label="Remove section"
                              className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#9b3d35] dark:text-[#f0c1b9] hover:bg-red-500/12 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Bottom Drop Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropTargetIndex(activeDoc.blocks.length);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  onDropAtIndex(activeDoc.blocks.length);
                }}
                className={`rounded-xl px-4 py-5 text-center text-xs transition-all ${
                  dropTargetIndex === activeDoc.blocks.length
                    ? 'bg-li-accent/18 text-li-accent-strong font-semibold'
                    : 'bg-black/[0.025] dark:bg-white/[0.03] text-[#8e887f] dark:text-white/45'
                }`}
              >
                Drop a block here to place at the bottom of {activeMeta.label}
              </div>
            </div>
          </section>

          {/* Right: Property Inspector / Live Visual Preview */}
          <aside className="xl:col-span-4 rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-5 space-y-4 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setInspectorMode('edit')}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-all ${
                    inspectorMode === 'edit'
                      ? 'bg-li-accent text-li-accent-fg shadow-xs'
                      : 'text-[#6f6a62] dark:text-white/65'
                  }`}
                >
                  Edit Properties
                </button>
                <button
                  type="button"
                  onClick={() => setInspectorMode('preview')}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-all ${
                    inspectorMode === 'preview'
                      ? 'bg-li-accent text-li-accent-fg shadow-xs'
                      : 'text-[#6f6a62] dark:text-white/65'
                  }`}
                >
                  Live Preview
                </button>
              </div>
            </div>

            {inspectorMode === 'preview' ? (
              <div className="rounded-xl bg-li-canvas/85 p-4 space-y-4 max-h-[640px] overflow-y-auto">
                {activeDoc.blocks
                  .filter((b) => b.visible)
                  .map((b) =>
                    b.type === 'builtin_module' ? (
                      <div
                        key={b.id}
                        className="rounded-lg bg-li-surface p-4 text-center space-y-1"
                      >
                        <p className="text-[10px] font-semibold tracking-[0.16em] uppercase text-li-accent-strong">
                          Live Interactive Module
                        </p>
                        <p className="font-serif text-lg text-[#111111] dark:text-white">
                          {b.title}
                        </p>
                        {b.quote && (
                          <p className="font-serif italic text-xs text-[#5c564e] dark:text-white/70">
                            “{b.quote}”
                          </p>
                        )}
                      </div>
                    ) : (
                      <CmsBlockRenderer key={b.id} block={b} compact />
                    )
                  )}
              </div>
            ) : !selectedBlock ? (
              <p className="text-sm text-[#6f6a62] dark:text-white/60 py-8 text-center">
                Select any section on the canvas to edit its text, links, or image.
              </p>
            ) : (
              <div className="space-y-3.5">
                {selectedBlock.type === 'builtin_module' && (
                  <p className="rounded-lg bg-li-accent/12 px-3.5 py-2.5 text-xs text-[#44403c] dark:text-white/80">
                    This is an interactive built-in module. You can drag to reposition it, hide it, or customize its text overrides below.
                  </p>
                )}

                {selectedBlock.type !== 'builtin_module' && selectedBlock.type !== 'cta_row' && (
                  <>
                    <div>
                      <label className="block text-[11px] font-medium text-[#5c564e] dark:text-white/70 mb-1">
                        Eyebrow / Small Label
                      </label>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={selectedBlock.eyebrow || ''}
                        onChange={(e) => handleUpdateSelectedBlock({ eyebrow: e.target.value })}
                        className="w-full rounded-lg px-3 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#5c564e] dark:text-white/70 mb-1">
                        Heading / Title
                      </label>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={selectedBlock.title || ''}
                        onChange={(e) => handleUpdateSelectedBlock({ title: e.target.value })}
                        className="w-full rounded-lg px-3 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40"
                      />
                    </div>
                  </>
                )}

                {selectedBlock.type === 'builtin_module' &&
                  selectedBlock.moduleKey === 'shelf_books' && (
                    <div>
                      <label className="block text-[11px] font-medium text-[#5c564e] dark:text-white/70 mb-1">
                        Section Heading
                      </label>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={selectedBlock.title || ''}
                        onChange={(e) => handleUpdateSelectedBlock({ title: e.target.value })}
                        className="w-full rounded-lg px-3 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40"
                      />
                    </div>
                  )}

                {(selectedBlock.type === 'hero' ||
                  selectedBlock.type === 'split_feature' ||
                  selectedBlock.type === 'story_card' ||
                  selectedBlock.type === 'callout_banner') && (
                  <div>
                    <label className="block text-[11px] font-medium text-[#5c564e] dark:text-white/70 mb-1">
                      Subtitle / Tagline
                    </label>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={selectedBlock.subtitle || ''}
                      onChange={(e) => handleUpdateSelectedBlock({ subtitle: e.target.value })}
                      className="w-full rounded-lg px-3 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40"
                    />
                  </div>
                )}

                {(selectedBlock.type === 'quote' ||
                  (selectedBlock.type === 'builtin_module' &&
                    selectedBlock.moduleKey === 'hero_reading')) && (
                  <>
                    <div>
                      <label className="block text-[11px] font-medium text-[#5c564e] dark:text-white/70 mb-1">
                        Quote Text
                      </label>
                      <textarea
                        rows={3}
                        disabled={!canEdit}
                        value={selectedBlock.quote || ''}
                        onChange={(e) => handleUpdateSelectedBlock({ quote: e.target.value })}
                        className="w-full rounded-lg px-3 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40 resize-y"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#5c564e] dark:text-white/70 mb-1">
                        Attribution
                      </label>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={selectedBlock.attribution || ''}
                        onChange={(e) =>
                          handleUpdateSelectedBlock({ attribution: e.target.value })
                        }
                        className="w-full rounded-lg px-3 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40"
                      />
                    </div>
                  </>
                )}

                {(selectedBlock.type === 'split_feature' ||
                  selectedBlock.type === 'story_card' ||
                  selectedBlock.type === 'quote') && (
                  <div>
                    <label className="block text-[11px] font-medium text-[#5c564e] dark:text-white/70 mb-1">
                      Body Copy (blank line = new paragraph)
                    </label>
                    <textarea
                      rows={5}
                      disabled={!canEdit}
                      value={selectedBlock.body || ''}
                      onChange={(e) => handleUpdateSelectedBlock({ body: e.target.value })}
                      className="w-full rounded-lg px-3 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40 resize-y"
                    />
                  </div>
                )}

                {selectedBlock.type === 'split_feature' && (
                  <div className="space-y-2">
                    <label className="block text-[11px] font-medium text-[#5c564e] dark:text-white/70">
                      Featured Image
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {CMS_IMAGE_PRESETS.map((img) => (
                        <button
                          key={img.url}
                          type="button"
                          disabled={!canEdit}
                          onClick={() =>
                            handleUpdateSelectedBlock({ imageUrl: img.url, imageAlt: img.label })
                          }
                          className={`rounded-full px-2.5 py-1 text-[11px] cursor-pointer transition-colors ${
                            selectedBlock.imageUrl === img.url
                              ? 'bg-li-accent text-li-accent-fg font-semibold'
                              : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#5c564e] dark:text-white/70'
                          }`}
                        >
                          {img.label}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      disabled={!canEdit}
                      placeholder="/logo.png or https://..."
                      value={selectedBlock.imageUrl || ''}
                      onChange={(e) => handleUpdateSelectedBlock({ imageUrl: e.target.value })}
                      className="w-full rounded-lg px-3 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none"
                    />
                  </div>
                )}

                {(selectedBlock.type === 'hero' || selectedBlock.type === 'story_card') && (
                  <div>
                    <p className="text-[11px] font-medium text-[#5c564e] dark:text-white/70 mb-1.5">
                      Alignment
                    </p>
                    <div className="inline-flex items-center p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08]">
                      {(['left', 'center'] as const).map((align) => (
                        <button
                          key={align}
                          type="button"
                          disabled={!canEdit}
                          onClick={() => handleUpdateSelectedBlock({ align })}
                          className={`rounded-full px-3.5 py-1 text-xs capitalize cursor-pointer ${
                            (selectedBlock.align || 'center') === align
                              ? 'bg-li-accent text-li-accent-fg font-semibold'
                              : 'text-[#6f6a62] dark:text-white/65'
                          }`}
                        >
                          {align}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Primary Button / Link */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div>
                    <label className="block text-[11px] font-medium text-[#5c564e] dark:text-white/70 mb-1">
                      Button / Link Label
                    </label>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={selectedBlock.ctaLabel || ''}
                      onChange={(e) => handleUpdateSelectedBlock({ ctaLabel: e.target.value })}
                      placeholder="Optional"
                      className="w-full rounded-lg px-3 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#5c564e] dark:text-white/70 mb-1">
                      Target Page
                    </label>
                    <select
                      disabled={!canEdit}
                      value={selectedBlock.ctaHref || '/library'}
                      onChange={(e) => handleUpdateSelectedBlock({ ctaHref: e.target.value })}
                      className="w-full rounded-lg px-3 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none"
                    >
                      {CMS_ROUTE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value} className="bg-white dark:bg-[#1a1a1a]">
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {(selectedBlock.type === 'hero' || selectedBlock.type === 'cta_row') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-[#5c564e] dark:text-white/70 mb-1">
                        Secondary Label
                      </label>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={selectedBlock.secondaryLabel || ''}
                        onChange={(e) =>
                          handleUpdateSelectedBlock({ secondaryLabel: e.target.value })
                        }
                        placeholder="Optional"
                        className="w-full rounded-lg px-3 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#5c564e] dark:text-white/70 mb-1">
                        Secondary Target
                      </label>
                      <select
                        disabled={!canEdit}
                        value={selectedBlock.secondaryHref || '/dedication'}
                        onChange={(e) =>
                          handleUpdateSelectedBlock({ secondaryHref: e.target.value })
                        }
                        className="w-full rounded-lg px-3 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none"
                      >
                        {CMS_ROUTE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value} className="bg-white dark:bg-[#1a1a1a]">
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
