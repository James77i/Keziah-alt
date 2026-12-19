import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookMarked,
  Camera,
  ClipboardCopy,
  Compass,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Feather,
  Globe,
  GripVertical,
  Heart,
  HelpCircle,
  Home,
  Info,
  LayoutGrid,
  LayoutTemplate,
  Layers,
  Maximize2,
  Menu,
  MessageSquare,
  Minimize2,
  Monitor,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Search,
  Shield,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Undo2,
  User
} from 'lucide-react';
import {
  CMS_PAGE_LIST,
  fetchAllCmsPagesAdmin,
  getDefaultCmsPage,
  saveCmsPage,
  type CmsBlock,
  type CmsBlockStyle,
  type CmsPageDocument,
  type CmsPageSlug,
  type CmsSectionTemplate
} from '../lib/cms';
import {
  fetchSiteMenu,
  getCachedSiteMenu,
  saveSiteMenu,
  type SiteMenuConfig,
  type SiteNavIconKey
} from '../lib/siteMenu';
import { BOOKS } from '../data/catalog';
import { CmsBlockRenderer } from './CmsPageRenderer';
import { BuiltinModulePreview, HomeTodayHeaderPreview } from './cms/CmsBuiltinPreview';
import { CmsInspectorPanel } from './cms/CmsInspectorPanel';
import { CmsMenuEditor } from './cms/CmsMenuEditor';
import { CmsNavigatorPanel } from './cms/CmsNavigatorPanel';
import { CmsTemplatesModal } from './cms/CmsTemplatesModal';

function resolveSidebarIcon(icon: SiteNavIconKey) {
  switch (icon) {
    case 'home':
      return Home;
    case 'library':
      return BookMarked;
    case 'poetry':
      return Feather;
    case 'camera':
      return Camera;
    case 'community':
      return MessageSquare;
    case 'info':
      return Info;
    case 'author':
      return Feather;
    case 'heart':
      return Heart;
    case 'help':
      return HelpCircle;
    case 'user':
      return User;
    case 'sparkles':
      return Sparkles;
    case 'compass':
      return Compass;
    case 'globe':
    default:
      return Globe;
  }
}
import {
  CMS_WIDGET_CATALOG,
  createBlockFromTemplate,
  getBlockLabel,
  type EditableCmsBlockType
} from './cms/cmsWidgets';

type DeviceMode = 'desktop' | 'tablet' | 'mobile';
type LeftDockMode = 'widgets' | 'inspector' | 'menu';

const WIDGET_CATEGORIES = ['All', 'Basic', 'Editorial', 'Interactive'] as const;

export function CmsDragBuilder({
  userId,
  canEdit,
  canManageMenu = false,
  standaloneFullWidth = false,
  onStatusBanner
}: {
  userId?: string;
  canEdit: boolean;
  canManageMenu?: boolean;
  standaloneFullWidth?: boolean;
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
  const [leftDock, setLeftDock] = useState<LeftDockMode>(canEdit ? 'widgets' : 'menu');
  const [widgetSearch, setWidgetSearch] = useState('');
  const [widgetCategory, setWidgetCategory] = useState<(typeof WIDGET_CATEGORIES)[number]>('All');
  const [device, setDevice] = useState<DeviceMode>('desktop');
  const [previewOnly, setPreviewOnly] = useState(false);
  const [showNavigator, setShowNavigator] = useState(true);
  const [showTemplates, setShowTemplates] = useState(false);
  const [fullscreen, setFullscreen] = useState(standaloneFullWidth);
  const [saving, setSaving] = useState(false);
  const [savingMenu, setSavingMenu] = useState(false);
  const [menuConfig, setMenuConfig] = useState<SiteMenuConfig>(() => getCachedSiteMenu());
  const [menuDirty, setMenuDirty] = useState(false);
  const [dirtySlugs, setDirtySlugs] = useState<Set<CmsPageSlug>>(new Set());
  const [copiedStyle, setCopiedStyle] = useState<CmsBlockStyle | null>(null);

  // History stacks per page
  const [undoStack, setUndoStack] = useState<CmsBlock[][]>([]);
  const [redoStack, setRedoStack] = useState<CmsBlock[][]>([]);

  // Drag-and-drop state
  const [dragBlockIndex, setDragBlockIndex] = useState<number | null>(null);
  const [dragPaletteType, setDragPaletteType] = useState<EditableCmsBlockType | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);

  const canvasScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([fetchAllCmsPagesAdmin(), fetchSiteMenu()]).then(
      ([{ pages: loaded, needsSqlSetup }, loadedMenu]) => {
        if (!active) return;
        setPages(loaded);
        setMenuConfig(loadedMenu);
        setNeedsSql(needsSqlSetup);
        setSelectedBlockId((prev) => {
          const exists = loaded.home.blocks.some((b) => b.id === prev);
          return exists ? prev : loaded.home.blocks[0]?.id || '';
        });
        setLoading(false);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  const activeDoc = pages[activeSlug];
  const activeMeta = CMS_PAGE_LIST.find((p) => p.slug === activeSlug) || CMS_PAGE_LIST[0];
  const selectedBlock = activeDoc.blocks.find((b) => b.id === selectedBlockId) || null;

  const filteredWidgets = useMemo(() => {
    const q = widgetSearch.trim().toLowerCase();
    return CMS_WIDGET_CATALOG.filter((w) => {
      if (widgetCategory !== 'All' && w.category !== widgetCategory) return false;
      if (!q) return true;
      return (
        w.label.toLowerCase().includes(q) ||
        w.description.toLowerCase().includes(q) ||
        w.category.toLowerCase().includes(q)
      );
    });
  }, [widgetCategory, widgetSearch]);

  const markDirty = useCallback((slug: CmsPageSlug) => {
    setDirtySlugs((prev) => {
      const next = new Set(prev);
      next.add(slug);
      return next;
    });
  }, []);

  const commitBlocks = useCallback(
    (updater: (blocks: CmsBlock[]) => CmsBlock[]) => {
      if (!canEdit) return;
      setPages((prev) => {
        const current = prev[activeSlug].blocks;
        const nextBlocks = updater(current);
        setUndoStack((u) => [...u.slice(-39), current]);
        setRedoStack([]);
        return {
          ...prev,
          [activeSlug]: {
            ...prev[activeSlug],
            blocks: nextBlocks
          }
        };
      });
      markDirty(activeSlug);
    },
    [activeSlug, canEdit, markDirty]
  );

  const handleUndo = useCallback(() => {
    if (!canEdit || undoStack.length === 0) return;
    const prevSnapshot = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r.slice(-39), activeDoc.blocks]);
    setPages((prev) => ({
      ...prev,
      [activeSlug]: { ...prev[activeSlug], blocks: prevSnapshot }
    }));
    markDirty(activeSlug);
  }, [activeDoc.blocks, activeSlug, canEdit, markDirty, undoStack]);

  const handleRedo = useCallback(() => {
    if (!canEdit || redoStack.length === 0) return;
    const nextSnapshot = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u.slice(-39), activeDoc.blocks]);
    setPages((prev) => ({
      ...prev,
      [activeSlug]: { ...prev[activeSlug], blocks: nextSnapshot }
    }));
    markDirty(activeSlug);
  }, [activeDoc.blocks, activeSlug, canEdit, markDirty, redoStack]);

  const handleSaveMenu = useCallback(async () => {
    if (!canManageMenu || savingMenu) return;
    setSavingMenu(true);
    const result = await saveSiteMenu(menuConfig, userId);
    setSavingMenu(false);
    setMenuDirty(false);
    if (result.savedToDb) {
      onStatusBanner({
        text: 'Published live website menu & branding to Supabase.',
        isError: false
      });
    } else {
      onStatusBanner({
        text: `Updated menu in browser preview. Run the updated SQL script in Admin → Readers & Access so all visitors receive menu updates (${result.error || 'site_settings table missing'}).`,
        isError: false
      });
    }
  }, [canManageMenu, menuConfig, onStatusBanner, savingMenu, userId]);

  const handleSaveActivePage = useCallback(async () => {
    if ((!canEdit && !(canManageMenu && menuDirty)) || saving) return;
    setSaving(true);
    const tasks: Array<Promise<unknown>> = [];
    let pageResult: { savedToDb: boolean; error?: string } | null = null;
    if (canEdit) {
      tasks.push(
        saveCmsPage(activeDoc, userId).then((res) => {
          pageResult = res;
        })
      );
    }
    if (canManageMenu && menuDirty) {
      tasks.push(
        saveSiteMenu(menuConfig, userId).then(() => {
          setMenuDirty(false);
        })
      );
    }
    await Promise.all(tasks);
    setSaving(false);

    if (!pageResult) {
      onStatusBanner({
        text: 'Published live website menu updates.',
        isError: false
      });
      return;
    }

    const res = pageResult as { savedToDb: boolean; error?: string };
    if (res.savedToDb) {
      setDirtySlugs((prev) => {
        const next = new Set(prev);
        next.delete(activeSlug);
        return next;
      });
      setNeedsSql(false);
      onStatusBanner({
        text: menuDirty
          ? `Published "${activeMeta.label}" and live website menu.`
          : `Published "${activeMeta.label}" live to Supabase and your website.`,
        isError: false
      });
    } else {
      setNeedsSql(true);
      onStatusBanner({
        text: `Saved "${activeMeta.label}" in browser preview. Run the updated SQL script under Readers & Access so all visitors receive CMS updates (${res.error || 'cms_pages table missing'}).`,
        isError: false
      });
    }
  }, [
    activeDoc,
    activeMeta.label,
    activeSlug,
    canEdit,
    canManageMenu,
    menuConfig,
    menuDirty,
    onStatusBanner,
    saving,
    userId
  ]);

  // Keyboard shortcuts (Undo, Redo, Save, Esc)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSaveActivePage();
        return;
      }
      if (isEditingField) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && e.shiftKey) {
        e.preventDefault();
        handleRedo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if (e.key === 'Escape' && showTemplates) {
        setShowTemplates(false);
      } else if (e.key === 'Escape' && previewOnly) {
        setPreviewOnly(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRedo, handleSaveActivePage, handleUndo, previewOnly, showTemplates]);

  function handleSelectPage(slug: CmsPageSlug) {
    setActiveSlug(slug);
    setSelectedBlockId(pages[slug].blocks[0]?.id || '');
    setUndoStack([]);
    setRedoStack([]);
    setDropTargetIndex(null);
    setDragBlockIndex(null);
  }

  function selectAndFocusBlock(blockId: string, openInspector = true) {
    setSelectedBlockId(blockId);
    if (openInspector) setLeftDock('inspector');
    const el = document.getElementById(`cms-canvas-block-${blockId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function handleUpdateBlock(blockId: string, patch: Partial<CmsBlock>) {
    commitBlocks((blocks) =>
      blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b))
    );
  }

  function handleAddBlock(type: EditableCmsBlockType, insertAt?: number) {
    if (!canEdit) return;
    const newBlock = createBlockFromTemplate(type);
    commitBlocks((blocks) => {
      const next = [...blocks];
      if (typeof insertAt === 'number' && insertAt >= 0 && insertAt <= next.length) {
        next.splice(insertAt, 0, newBlock);
      } else {
        next.push(newBlock);
      }
      return next;
    });
    setSelectedBlockId(newBlock.id);
    setLeftDock('inspector');
    window.setTimeout(() => {
      document.getElementById(`cms-canvas-block-${newBlock.id}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });
    }, 60);
  }

  function handleInsertTemplate(tpl: CmsSectionTemplate) {
    if (!canEdit) return;
    const created: CmsBlock[] = tpl.blocks.map((raw, i) => ({
      ...raw,
      id: `${raw.type}-${Date.now().toString(36)}-${i}-${Math.random().toString(36).slice(2, 5)}`,
      ...(raw.style ? { style: { ...raw.style } } : {}),
      ...(raw.items
        ? {
            items: raw.items.map((it, j) => ({
              ...it,
              id: `item-${Date.now().toString(36)}-${i}-${j}`
            }))
          }
        : {})
    }));
    commitBlocks((blocks) => [...blocks, ...created]);
    if (created[0]) {
      setSelectedBlockId(created[0].id);
      setLeftDock('inspector');
      onStatusBanner({
        text: `Inserted "${tpl.name}" template into ${activeMeta.label}.`,
        isError: false
      });
    }
  }

  function handleImportBlocks(blocks: CmsBlock[], title?: string) {
    if (!canEdit) return;
    commitBlocks(() => blocks);
    if (title) {
      setPages((prev) => ({
        ...prev,
        [activeSlug]: { ...prev[activeSlug], title, blocks }
      }));
    }
    setSelectedBlockId(blocks[0]?.id || '');
    onStatusBanner({
      text: `Imported ${blocks.length} sections into ${activeMeta.label}. Click Save & Publish to go live.`,
      isError: false
    });
  }

  function handleMoveBlock(fromIdx: number, toIdx: number) {
    if (!canEdit || fromIdx === toIdx) return;
    commitBlocks((blocks) => {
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
      id: `${block.type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      ...(block.style ? { style: { ...block.style } } : {}),
      ...(block.items ? { items: block.items.map((it, i) => ({ ...it, id: `${it.id}-c${i}` })) } : {})
    };
    commitBlocks((blocks) => {
      const next = [...blocks];
      next.splice(index + 1, 0, copy);
      return next;
    });
    setSelectedBlockId(copy.id);
  }

  function handleDeleteBlock(block: CmsBlock) {
    if (!canEdit || block.type === 'builtin_module') return;
    commitBlocks((blocks) => {
      const next = blocks.filter((b) => b.id !== block.id);
      if (selectedBlockId === block.id) {
        setSelectedBlockId(next[0]?.id || '');
        if (!next[0]) setLeftDock('widgets');
      }
      return next;
    });
  }

  function handleCopyStyle(block: CmsBlock) {
    setCopiedStyle(block.style ? { ...block.style } : {});
    onStatusBanner({
      text: `Copied style from "${getBlockLabel(block)}". Select another section and click Paste Style.`,
      isError: false
    });
  }

  function handlePasteStyle(targetBlock: CmsBlock) {
    if (!canEdit || !copiedStyle) return;
    handleUpdateBlock(targetBlock.id, { style: { ...copiedStyle } });
    onStatusBanner({
      text: `Applied copied style to "${getBlockLabel(targetBlock)}".`,
      isError: false
    });
  }

  function handleResetPageDefault() {
    if (!canEdit) return;
    const def = getDefaultCmsPage(activeSlug);
    setUndoStack((u) => [...u.slice(-39), activeDoc.blocks]);
    setRedoStack([]);
    setPages((prev) => ({ ...prev, [activeSlug]: def }));
    setSelectedBlockId(def.blocks[0]?.id || '');
    markDirty(activeSlug);
    onStatusBanner({
      text: `Reset "${activeMeta.label}" layout to default draft. Click Save & Publish to apply.`,
      isError: false
    });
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

  const canvasMaxWidth =
    device === 'mobile' ? 'max-w-[390px]' : device === 'tablet' ? 'max-w-[780px]' : 'max-w-full';

  const isEdgeToEdge = standaloneFullWidth || fullscreen;
  const shellClass = isEdgeToEdge
    ? 'fixed inset-0 z-50 w-screen h-screen bg-li-canvas flex flex-col overflow-hidden p-2 sm:p-2.5 gap-2'
    : 'animate-enter-2 space-y-3';

  return (
    <div className={shellClass}>
      {/* ==================== TOP STUDIO BAR ==================== */}
      <section className="rounded-xl bg-li-surface shadow-xs px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        {/* Zone 1: Exit, Page Selector & Status */}
        <div className="flex items-center gap-2 min-w-0">
          {standaloneFullWidth ? (
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold bg-black/[0.06] dark:bg-white/[0.09] text-[#111111] dark:text-white hover:bg-black/[0.1] dark:hover:bg-white/[0.14] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Admin</span>
            </Link>
          ) : (
            <Link
              to="/admin/builder"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold bg-li-accent/15 text-li-accent-strong hover:bg-li-accent/25 whitespace-nowrap shrink-0"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Full-Width</span>
            </Link>
          )}

          <select
            aria-label="Select page to edit"
            value={activeSlug}
            onChange={(e) => handleSelectPage(e.target.value as CmsPageSlug)}
            className="rounded-lg px-3 py-1.5 text-xs font-semibold bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white focus:outline-none cursor-pointer"
          >
            {CMS_PAGE_LIST.map((page) => (
              <option key={page.slug} value={page.slug} className="bg-white dark:bg-[#1a1a1a]">
                {page.label} {dirtySlugs.has(page.slug) ? '•' : ''}
              </option>
            ))}
          </select>

          <Link
            to={activeMeta.route}
            title={`Open ${activeMeta.route}`}
            className="hidden sm:inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-[#5c564e] dark:text-white/65 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>View Live</span>
          </Link>

          {(dirtySlugs.has(activeSlug) || menuDirty) && (
            <span className="text-[11px] font-medium text-li-accent-strong whitespace-nowrap shrink-0">
              Unsaved changes
            </span>
          )}
        </div>

        {/* Zone 2: Responsive Device Switcher */}
        <div className="inline-flex items-center gap-0.5 p-1 rounded-lg bg-black/[0.05] dark:bg-white/[0.07] shrink-0">
          {(
            [
              { id: 'desktop', icon: Monitor, label: 'Desktop preview' },
              { id: 'tablet', icon: Tablet, label: 'Tablet preview (768px)' },
              { id: 'mobile', icon: Smartphone, label: 'Mobile preview (390px)' }
            ] as const
          ).map((d) => {
            const Icon = d.icon;
            const active = device === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setDevice(d.id)}
                aria-label={d.label}
                title={d.label}
                className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                  active
                    ? 'bg-white dark:bg-[#242424] text-li-accent-strong shadow-xs'
                    : 'text-[#6f6a62] dark:text-white/60 hover:text-[#111111] dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
        </div>

        {/* Zone 3: History, Tools & Publish */}
        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          <button
            type="button"
            disabled={!canEdit || undoStack.length === 0}
            onClick={handleUndo}
            aria-label="Undo"
            title="Undo (Ctrl/Cmd+Z)"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-black/[0.045] dark:bg-white/[0.07] text-[#111111] dark:text-white hover:bg-black/[0.08] dark:hover:bg-white/[0.12] disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canEdit || redoStack.length === 0}
            onClick={handleRedo}
            aria-label="Redo"
            title="Redo (Ctrl/Cmd+Shift+Z)"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-black/[0.045] dark:bg-white/[0.07] text-[#111111] dark:text-white hover:bg-black/[0.08] dark:hover:bg-white/[0.12] disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowTemplates(true)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium bg-black/[0.045] dark:bg-white/[0.07] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] cursor-pointer whitespace-nowrap shrink-0"
          >
            <LayoutTemplate className="w-3.5 h-3.5 text-li-accent-strong" />
            <span className="hidden md:inline">Templates</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNavigator((v) => !v)}
            aria-label="Toggle Navigator layers"
            title="Navigator layers"
            className={`w-8 h-8 rounded-lg inline-flex items-center justify-center cursor-pointer transition-colors ${
              showNavigator && !previewOnly
                ? 'bg-li-accent/18 text-li-accent-strong'
                : 'bg-black/[0.045] dark:bg-white/[0.07] text-[#111111] dark:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setPreviewOnly((p) => !p)}
            aria-label={previewOnly ? 'Exit preview' : 'Preview mode'}
            title={previewOnly ? 'Exit preview' : 'Preview mode'}
            className={`w-8 h-8 rounded-lg inline-flex items-center justify-center cursor-pointer transition-colors ${
              previewOnly
                ? 'bg-li-accent text-li-accent-fg'
                : 'bg-black/[0.045] dark:bg-white/[0.07] text-[#111111] dark:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
          </button>

          {!standaloneFullWidth && (
            <button
              type="button"
              onClick={() => setFullscreen((f) => !f)}
              aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen studio'}
              title={fullscreen ? 'Exit fullscreen' : 'Fullscreen studio'}
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-black/[0.045] dark:bg-white/[0.07] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] cursor-pointer"
            >
              {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          )}

          <button
            type="button"
            disabled={!canEdit}
            onClick={handleResetPageDefault}
            aria-label="Reset page to default"
            title="Reset page to default"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-black/[0.045] dark:bg-white/[0.07] text-[#5c564e] dark:text-white/70 hover:text-[#111111] dark:hover:text-white cursor-pointer disabled:opacity-35"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            disabled={(!canEdit && !(canManageMenu && menuDirty)) || saving}
            onClick={() => void handleSaveActivePage()}
            className="inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all cursor-pointer disabled:opacity-55 whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Publishing…' : 'Publish'}</span>
          </button>
        </div>
      </section>

      {needsSql && (
        <p className="rounded-lg bg-li-accent/12 px-4 py-2 text-xs text-[#44403c] dark:text-white/80 shrink-0">
          Edits save immediately in your browser preview. Run the updated SQL block under Readers &amp; Access to publish globally via Supabase <span className="font-mono">cms_pages</span>.
        </p>
      )}

      {loading ? (
        <div className="rounded-xl bg-li-surface p-12 text-center text-sm text-[#6f6a62] dark:text-white/60">
          Loading visual page studio…
        </div>
      ) : (
        <div
          className={`flex flex-col xl:flex-row gap-2.5 items-stretch ${
            isEdgeToEdge ? 'flex-1 min-h-0 overflow-hidden' : 'min-h-[700px]'
          }`}
        >
          {/* ==================== LEFT DOCK: WIDGETS / INSPECTOR / MENU ==================== */}
          {!previewOnly && (
            <aside
              className={`w-full xl:w-[320px] shrink-0 rounded-xl bg-li-surface shadow-xs flex flex-col overflow-hidden ${
                isEdgeToEdge ? 'h-full' : 'max-h-[calc(100vh-140px)]'
              }`}
            >
              {/* Dock Header */}
              <div className="px-2.5 py-2 bg-black/[0.025] dark:bg-white/[0.03] flex items-center justify-between gap-1 shrink-0">
                <div className="inline-flex items-center gap-1 w-full">
                  <button
                    type="button"
                    onClick={() => setLeftDock('widgets')}
                    aria-label="Open widgets library"
                    className={`flex-1 px-2 py-1.5 rounded-md text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                      leftDock === 'widgets'
                        ? 'bg-li-accent text-li-accent-fg'
                        : 'bg-black/[0.045] dark:bg-white/[0.07] text-[#5c564e] dark:text-white/70 hover:text-[#111111] dark:hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="w-3 h-3" />
                    <span>Widgets</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeftDock('inspector')}
                    aria-label="Edit selected section"
                    className={`flex-1 px-2 py-1.5 rounded-md text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                      leftDock === 'inspector'
                        ? 'bg-li-accent text-li-accent-fg'
                        : 'bg-black/[0.045] dark:bg-white/[0.07] text-[#5c564e] dark:text-white/70 hover:text-[#111111] dark:hover:text-white'
                    }`}
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeftDock('menu')}
                    aria-label="Edit live site menu"
                    className={`flex-1 px-2 py-1.5 rounded-md text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                      leftDock === 'menu'
                        ? 'bg-li-accent text-li-accent-fg'
                        : 'bg-black/[0.045] dark:bg-white/[0.07] text-[#5c564e] dark:text-white/70 hover:text-[#111111] dark:hover:text-white'
                    }`}
                  >
                    <Menu className="w-3 h-3" />
                    <span>Menu{menuDirty ? ' *' : ''}</span>
                  </button>
                </div>
              </div>

              {/* Dock Body */}
              <div className="flex-1 overflow-y-auto p-3.5">
                {leftDock === 'menu' ? (
                  <CmsMenuEditor
                    menu={menuConfig}
                    canEdit={canManageMenu}
                    saving={savingMenu}
                    dirty={menuDirty}
                    onChange={(next) => {
                      setMenuConfig(next);
                      setMenuDirty(true);
                    }}
                    onSave={() => void handleSaveMenu()}
                  />
                ) : leftDock === 'widgets' ? (
                  <div className="space-y-3">
                    <label className="relative block">
                      <span className="sr-only">Search widgets</span>
                      <Search className="w-3.5 h-3.5 text-[#8e887f] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={widgetSearch}
                        onChange={(e) => setWidgetSearch(e.target.value)}
                        placeholder="Search 19 widgets…"
                        className="w-full pl-8 pr-3 py-2 rounded-lg text-xs bg-black/[0.045] dark:bg-white/[0.07] text-[#111111] dark:text-white placeholder:text-[#8e887f] focus:outline-none"
                      />
                    </label>

                    <div className="flex flex-wrap gap-1">
                      {WIDGET_CATEGORIES.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setWidgetCategory(cat)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                            widgetCategory === cat
                              ? 'bg-li-accent text-li-accent-fg'
                              : 'bg-black/[0.04] dark:bg-white/[0.06] text-[#6f6a62] dark:text-white/65'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {filteredWidgets.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.type}
                            type="button"
                            draggable={canEdit}
                            disabled={!canEdit}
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
                            onClick={() => handleAddBlock(item.type)}
                            title={`${item.description} — click to append or drag onto canvas`}
                            className="rounded-xl p-3 bg-black/[0.03] dark:bg-white/[0.05] hover:bg-li-accent/14 hover:text-li-accent-strong flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-grab active:cursor-grabbing disabled:opacity-45"
                          >
                            <Icon className="w-4 h-4 text-li-accent-strong" />
                            <span className="text-[11px] font-medium text-[#111111] dark:text-white leading-tight">
                              {item.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowTemplates(true)}
                      className="w-full rounded-xl p-3 bg-li-accent/12 hover:bg-li-accent/20 text-li-accent-strong text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <LayoutTemplate className="w-3.5 h-3.5" />
                      <span>Browse Pre-Built Templates</span>
                    </button>
                  </div>
                ) : selectedBlock ? (
                  <CmsInspectorPanel
                    block={selectedBlock}
                    canEdit={canEdit}
                    copiedStyle={copiedStyle}
                    onUpdate={(patch) => handleUpdateBlock(selectedBlock.id, patch)}
                    onCopyStyle={() => handleCopyStyle(selectedBlock)}
                    onPasteStyle={() => handlePasteStyle(selectedBlock)}
                    onUploadStatus={onStatusBanner}
                  />
                ) : (
                  <p className="text-xs text-center text-[#6f6a62] dark:text-white/55 py-10">
                    Click any section on the live canvas to edit its Content, Style, and Advanced settings.
                  </p>
                )}
              </div>
            </aside>
          )}

          {/* ==================== CENTER: LIVE WYSIWYG CANVAS ==================== */}
          <main
            ref={canvasScrollRef}
            className={`flex-1 min-w-0 rounded-xl bg-black/[0.035] dark:bg-[#090909] p-2.5 sm:p-5 overflow-y-auto flex flex-col items-center ${
              isEdgeToEdge ? 'h-full' : 'max-h-[calc(100vh-140px)]'
            }`}
          >
            <div
              className={`w-full ${canvasMaxWidth} transition-all duration-200 rounded-2xl bg-li-canvas shadow-lg overflow-hidden min-h-[560px]`}
            >
              {/* Live Editable Website Menu Bar (click to edit branding & nav links in Menu tab) */}
              <div
                onClick={() => {
                  if (!previewOnly) setLeftDock('menu');
                }}
                role={previewOnly ? undefined : 'button'}
                tabIndex={previewOnly ? undefined : 0}
                onKeyDown={(e) => {
                  if (!previewOnly && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    setLeftDock('menu');
                  }
                }}
                title={
                  previewOnly
                    ? undefined
                    : 'Click to edit live website menu, brand wordmark & links'
                }
                className={`group relative w-full px-4 sm:px-6 py-3 bg-li-surface/95 flex items-center justify-between gap-4 shadow-xs transition-all ${
                  previewOnly
                    ? ''
                    : leftDock === 'menu'
                      ? 'ring-2 ring-inset ring-li-accent cursor-pointer'
                      : 'hover:ring-2 hover:ring-inset hover:ring-li-accent/55 cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-2 shrink-0 min-w-0">
                  <img
                    src="/logo.png"
                    alt={menuConfig.brandName}
                    className="w-6 h-6 object-contain shrink-0"
                  />
                  <span className="font-serif text-base font-semibold tracking-[0.03em] text-[#8a642f] dark:text-[#dfb777] truncate">
                    {menuConfig.brandName}
                  </span>
                </div>

                <div className="hidden md:flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {menuConfig.items
                    .filter((it) => it.visible)
                    .slice(0, 7)
                    .map((it) => (
                      <span
                        key={it.id}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap ${
                          it.to === activeMeta.route
                            ? 'bg-li-accent text-li-accent-fg'
                            : 'text-[#5c564e] dark:text-white/70'
                        }`}
                      >
                        {it.label}
                      </span>
                    ))}
                </div>

                {!previewOnly && (
                  <span className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold bg-[#111111] text-[#dfb777] shrink-0">
                    <Pencil className="w-2.5 h-2.5" />
                    <span>{canManageMenu ? 'Edit Menu' : 'Menu Locked'}</span>
                  </span>
                )}
              </div>

              {/* Live Website Canvas Shell: Real Left Sidebar (Desktop) + Content Area */}
              <div className={`flex ${device === 'desktop' ? 'flex-row items-stretch' : 'flex-col'}`}>
                {device === 'desktop' && (
                  <div
                    onClick={() => {
                      if (!previewOnly) setLeftDock('menu');
                    }}
                    role={previewOnly ? undefined : 'button'}
                    tabIndex={previewOnly ? undefined : 0}
                    onKeyDown={(e) => {
                      if (!previewOnly && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        setLeftDock('menu');
                      }
                    }}
                    title={
                      previewOnly
                        ? undefined
                        : 'Click sidebar to edit navigation links & headings in Menu tab'
                    }
                    className={`hidden md:flex flex-col w-[228px] shrink-0 bg-li-sidebar p-3.5 justify-between transition-all ${
                      previewOnly
                        ? ''
                        : leftDock === 'menu'
                          ? 'ring-2 ring-inset ring-li-accent cursor-pointer'
                          : 'hover:ring-2 hover:ring-inset hover:ring-li-accent/55 cursor-pointer'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 px-2.5 mb-2.5">
                        <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-li-accent-strong truncate">
                          {menuConfig.sidebarTitle}
                        </p>
                        {!previewOnly && (
                          <span className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9px] font-semibold bg-[#111111] text-[#dfb777] shrink-0">
                            <Pencil className="w-2.5 h-2.5" />
                            <span>{canManageMenu ? 'Edit' : 'Lock'}</span>
                          </span>
                        )}
                      </div>

                      <nav aria-label="Editor sidebar preview" className="space-y-0.5">
                        {menuConfig.items
                          .filter((it) => it.visible)
                          .map((it) => {
                            const Icon = resolveSidebarIcon(it.icon);
                            const active = it.to === activeMeta.route;
                            return (
                              <div
                                key={it.id}
                                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] font-medium ${
                                  active
                                    ? 'bg-li-accent text-li-accent-fg shadow-xs'
                                    : 'text-[#5c564e] dark:text-white/65'
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{it.label}</span>
                              </div>
                            );
                          })}
                        <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] font-medium text-[#5c564e] dark:text-white/65">
                          <User className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">User Dashboard</span>
                        </div>
                        <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] font-medium text-[#5c564e] dark:text-white/65">
                          <Shield className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Admin Dashboard</span>
                        </div>
                      </nav>
                    </div>

                    <div className="mt-4 rounded-lg bg-[#F2F3F5] dark:bg-[#161616] p-2.5 flex items-center gap-2.5">
                      <img
                        src={BOOKS[1].cover}
                        alt={BOOKS[1].title}
                        className="w-8 aspect-[2/3] rounded object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="block text-[9px] font-medium uppercase tracking-[0.12em] text-li-accent-strong">
                          Reading Room
                        </span>
                        <span className="block text-[11px] font-medium text-[#111111] dark:text-white truncate">
                          {BOOKS[1].title}
                        </span>
                        <span className="block text-[10px] text-li-accent-strong">
                          Open book →
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex-1 min-w-0 p-4 sm:p-7 space-y-5">
                  {/* Subtle Device Frame Header */}
                  <div className="flex items-center justify-between text-[11px] text-[#6f6a62] dark:text-white/45 pb-0.5">
                    <span>
                      {activeMeta.label} ·{' '}
                      <span className="font-mono">{activeMeta.route}</span>
                    </span>
                    <span className="capitalize">
                      {device} view
                      {!previewOnly ? ' · Double-click text to edit inline' : ''}
                    </span>
                  </div>

              {activeDoc.blocks.length === 0 ? (
                <div className="rounded-2xl bg-li-surface p-12 text-center space-y-4">
                  <p className="font-serif text-2xl text-[#111111] dark:text-white">
                    Start building {activeMeta.label}
                  </p>
                  <p className="text-xs text-[#6f6a62] dark:text-white/60 max-w-sm mx-auto">
                    Drag widgets from the left panel or insert a ready-made Luminous Ink section template.
                  </p>
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => setShowTemplates(true)}
                    className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg cursor-pointer"
                  >
                    <LayoutTemplate className="w-3.5 h-3.5" />
                    <span>Open Templates</span>
                  </button>
                </div>
              ) : (
                activeDoc.blocks.map((block, index) => {
                  const isSelected = !previewOnly && selectedBlock?.id === block.id;
                  const isBuiltin = block.type === 'builtin_module';
                  const showDropBefore = !previewOnly && dropTargetIndex === index;
                  const hiddenOnDevice =
                    (device === 'desktop' && block.style?.hideDesktop) ||
                    (device === 'tablet' && block.style?.hideTablet) ||
                    (device === 'mobile' && block.style?.hideMobile);

                  if (previewOnly && (!block.visible || hiddenOnDevice)) {
                    return null;
                  }

                  return (
                    <div key={block.id} id={`cms-canvas-block-${block.id}`}>
                      {showDropBefore && (
                        <div className="h-1.5 rounded-full bg-li-accent mb-3 transition-all" />
                      )}

                      <div
                        draggable={canEdit && !previewOnly}
                        onDragStart={(e) => {
                          if (previewOnly) return;
                          setDragBlockIndex(index);
                          setDragPaletteType(null);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', block.id);
                        }}
                        onDragOver={(e) => {
                          if (previewOnly) return;
                          e.preventDefault();
                          setDropTargetIndex(index);
                        }}
                        onDrop={(e) => {
                          if (previewOnly) return;
                          e.preventDefault();
                          onDropAtIndex(index);
                        }}
                        onDragEnd={() => {
                          setDragBlockIndex(null);
                          setDropTargetIndex(null);
                        }}
                        onClick={() => {
                          if (!previewOnly) selectAndFocusBlock(block.id, true);
                        }}
                        className={`group relative rounded-2xl transition-all ${
                          previewOnly
                            ? ''
                            : isSelected
                              ? 'ring-2 ring-li-accent ring-offset-2 ring-offset-li-canvas'
                              : 'hover:ring-2 hover:ring-li-accent/45 hover:ring-offset-2 hover:ring-offset-li-canvas cursor-pointer'
                        } ${!block.visible || hiddenOnDevice ? 'opacity-45' : ''}`}
                      >
                        {/* Elementor Floating Handle Toolbar */}
                        {!previewOnly && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className={`absolute -top-3.5 left-3 z-20 inline-flex items-center gap-0.5 rounded-lg px-1.5 py-1 bg-[#111111] text-white shadow-lg transition-opacity ${
                              isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                            }`}
                          >
                            <span className="p-0.5 text-[#dfb777] cursor-grab" aria-hidden="true">
                              <GripVertical className="w-3 h-3" />
                            </span>
                            <span className="text-[10px] font-medium px-1 whitespace-nowrap">
                              {getBlockLabel(block)}
                              {hiddenOnDevice ? ` (hidden ${device})` : !block.visible ? ' (hidden)' : ''}
                            </span>
                            <button
                              type="button"
                              disabled={!canEdit || index === 0}
                              onClick={() => handleMoveBlock(index, index - 1)}
                              aria-label="Move up"
                              className="p-1 rounded hover:bg-white/15 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={!canEdit || index === activeDoc.blocks.length - 1}
                              onClick={() => handleMoveBlock(index, index + 1)}
                              aria-label="Move down"
                              className="p-1 rounded hover:bg-white/15 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopyStyle(block)}
                              aria-label="Copy style"
                              title="Copy style"
                              className="p-1 rounded hover:bg-white/15 cursor-pointer"
                            >
                              <ClipboardCopy className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={!canEdit}
                              onClick={() =>
                                handleUpdateBlock(block.id, { visible: !block.visible })
                              }
                              aria-label={block.visible ? 'Hide section' : 'Show section'}
                              className="p-1 rounded hover:bg-white/15 cursor-pointer"
                            >
                              {block.visible ? (
                                <Eye className="w-3 h-3" />
                              ) : (
                                <EyeOff className="w-3 h-3" />
                              )}
                            </button>
                            {!isBuiltin && (
                              <>
                                <button
                                  type="button"
                                  disabled={!canEdit}
                                  onClick={() => handleDuplicateBlock(block, index)}
                                  aria-label="Duplicate section"
                                  className="p-1 rounded hover:bg-white/15 cursor-pointer"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={!canEdit}
                                  onClick={() => handleDeleteBlock(block)}
                                  aria-label="Delete section"
                                  className="p-1 rounded text-[#fca5a5] hover:bg-red-500/25 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </>
                            )}
                          </div>
                        )}

                        {/* Live Block Output — Matches Live Website 1:1 */}
                        {block.id === 'home-hero-intro' && block.type === 'hero' ? (
                          <HomeTodayHeaderPreview
                            block={block}
                            editorMode={!previewOnly}
                            onInlineChange={(patch) => handleUpdateBlock(block.id, patch)}
                          />
                        ) : isBuiltin ? (
                          <BuiltinModulePreview
                            block={block}
                            compact={device === 'mobile'}
                            editorMode={!previewOnly}
                            onInlineChange={(patch) => handleUpdateBlock(block.id, patch)}
                          />
                        ) : (
                          <CmsBlockRenderer
                            block={previewOnly ? block : { ...block, visible: true }}
                            editorMode={!previewOnly}
                            compact={device === 'mobile'}
                            onInlineChange={(patch) => handleUpdateBlock(block.id, patch)}
                          />
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {/* Bottom Drop Zone & Quick Add Strip */}
              {!previewOnly && (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropTargetIndex(activeDoc.blocks.length);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    onDropAtIndex(activeDoc.blocks.length);
                  }}
                  className={`rounded-2xl p-5 text-center space-y-3 transition-all ${
                    dropTargetIndex === activeDoc.blocks.length
                      ? 'bg-li-accent/18 ring-2 ring-li-accent'
                      : 'bg-black/[0.03] dark:bg-white/[0.04]'
                  }`}
                >
                  <p className="text-xs text-[#6f6a62] dark:text-white/55">
                    Drop any widget here or click to add a new section to {activeMeta.label}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {(
                      [
                        { type: 'heading', label: '+ Heading' },
                        { type: 'columns', label: '+ 2-Col Grid' },
                        { type: 'split_feature', label: '+ Split Feature' },
                        { type: 'accordion', label: '+ FAQ' }
                      ] as const
                    ).map((q) => (
                      <button
                        key={q.type}
                        type="button"
                        disabled={!canEdit}
                        onClick={() => handleAddBlock(q.type)}
                        className="rounded-lg px-3 py-1.5 text-xs font-medium bg-li-surface text-[#111111] dark:text-white hover:text-li-accent-strong shadow-xs cursor-pointer disabled:opacity-40"
                      >
                        {q.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => setShowTemplates(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold bg-li-accent text-li-accent-fg cursor-pointer disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Templates</span>
                    </button>
                  </div>
                </div>
              )}
                </div>
              </div>
            </div>
          </main>

          {/* ==================== RIGHT PANEL: NAVIGATOR TREE ==================== */}
          {!previewOnly && showNavigator && (
            <CmsNavigatorPanel
              blocks={activeDoc.blocks}
              selectedBlockId={selectedBlock?.id || ''}
              canEdit={canEdit}
              onSelect={(id) => selectAndFocusBlock(id, true)}
              onMove={handleMoveBlock}
              onToggleVisible={(id) =>
                commitBlocks((blocks) =>
                  blocks.map((b) => (b.id === id ? { ...b, visible: !b.visible } : b))
                )
              }
              onDuplicate={handleDuplicateBlock}
              onDelete={handleDeleteBlock}
              onClose={() => setShowNavigator(false)}
            />
          )}
        </div>
      )}

      {/* Templates & JSON Import/Export Modal */}
      {showTemplates && (
        <CmsTemplatesModal
          activeDoc={activeDoc}
          canEdit={canEdit}
          onInsertTemplate={handleInsertTemplate}
          onImportBlocks={handleImportBlocks}
          onClose={() => setShowTemplates(false)}
        />
      )}
    </div>
  );
}
