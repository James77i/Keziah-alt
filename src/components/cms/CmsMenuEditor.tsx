import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Trash2
} from 'lucide-react';
import {
  DEFAULT_SITE_MENU,
  SITE_NAV_ICON_OPTIONS,
  type SiteMenuConfig,
  type SiteNavIconKey,
  type SiteNavItem
} from '../../lib/siteMenu';

const COMMON_SITE_ROUTES = [
  { label: 'Home / Today (/)', value: '/' },
  { label: 'Library (/library)', value: '/library' },
  { label: 'Poetry Room (/poetry)', value: '/poetry' },
  { label: 'Through My Lens (/lens)', value: '/lens' },
  { label: 'Community (/community)', value: '/community' },
  { label: 'About (/about)', value: '/about' },
  { label: 'Meet the Author (/author)', value: '/author' },
  { label: 'Dedication (/dedication)', value: '/dedication' },
  { label: 'Help & FAQs (/support)', value: '/support' },
  { label: 'Privacy Policy (/privacy)', value: '/privacy' },
  { label: 'Terms (/terms)', value: '/terms' }
];

export function CmsMenuEditor({
  menu,
  canEdit,
  saving,
  dirty,
  onChange,
  onSave
}: {
  menu: SiteMenuConfig;
  canEdit: boolean;
  saving: boolean;
  dirty: boolean;
  onChange: (next: SiteMenuConfig) => void;
  onSave: () => void;
}) {
  function updateItem(id: string, patch: Partial<SiteNavItem>) {
    if (!canEdit) return;
    onChange({
      ...menu,
      items: menu.items.map((item) => (item.id === id ? { ...item, ...patch } : item))
    });
  }

  function moveItem(index: number, delta: number) {
    if (!canEdit) return;
    const target = index + delta;
    if (target < 0 || target >= menu.items.length) return;
    const next = [...menu.items];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChange({ ...menu, items: next });
  }

  function addItem() {
    if (!canEdit || menu.items.length >= 18) return;
    const newItem: SiteNavItem = {
      id: `nav-${Date.now().toString(36)}`,
      label: 'New Link',
      to: '/library',
      icon: 'sparkles',
      visible: true,
      requiresAuth: false
    };
    onChange({ ...menu, items: [...menu.items, newItem] });
  }

  function removeItem(id: string) {
    if (!canEdit || menu.items.length <= 1) return;
    onChange({ ...menu, items: menu.items.filter((item) => item.id !== id) });
  }

  function resetDefaults() {
    if (!canEdit) return;
    onChange({
      ...DEFAULT_SITE_MENU,
      items: DEFAULT_SITE_MENU.items.map((it) => ({ ...it }))
    });
  }

  return (
    <div className="space-y-4">
      {!canEdit && (
        <div className="rounded-xl bg-amber-500/12 p-3 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
          <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <p>
            Site Menu &amp; Branding editing is restricted by the Super Admin. Ask for the{' '}
            <span className="font-semibold">Site Menu &amp; Branding</span> permission to update links.
          </p>
        </div>
      )}

      {/* Brand Wordmark & Header Identity */}
      <div className="rounded-xl bg-black/[0.03] dark:bg-white/[0.045] p-3 space-y-2.5">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-li-accent-strong">
          Brand &amp; Header Text
        </p>

        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-[#5c564e] dark:text-white/70">
            Header Wordmark
          </span>
          <input
            type="text"
            disabled={!canEdit}
            value={menu.brandName}
            maxLength={40}
            onChange={(e) => onChange({ ...menu, brandName: e.target.value })}
            className="w-full rounded-lg px-2.5 py-1.5 text-xs bg-white dark:bg-[#1a1a1a] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent disabled:opacity-55"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-[#5c564e] dark:text-white/70">
            Sidebar Heading
          </span>
          <input
            type="text"
            disabled={!canEdit}
            value={menu.sidebarTitle}
            maxLength={48}
            onChange={(e) => onChange({ ...menu, sidebarTitle: e.target.value })}
            className="w-full rounded-lg px-2.5 py-1.5 text-xs bg-white dark:bg-[#1a1a1a] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent disabled:opacity-55"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-[#5c564e] dark:text-white/70">
            Footer Tagline
          </span>
          <input
            type="text"
            disabled={!canEdit}
            value={menu.tagline}
            maxLength={100}
            onChange={(e) => onChange({ ...menu, tagline: e.target.value })}
            className="w-full rounded-lg px-2.5 py-1.5 text-xs bg-white dark:bg-[#1a1a1a] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent disabled:opacity-55"
          />
        </label>
      </div>

      {/* Navigation Links */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-li-accent-strong">
            Navigation Links ({menu.items.length})
          </p>
          <button
            type="button"
            disabled={!canEdit || menu.items.length >= 18}
            onClick={addItem}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold bg-li-accent/15 text-li-accent-strong hover:bg-li-accent/25 cursor-pointer disabled:opacity-40"
          >
            <Plus className="w-3 h-3" />
            <span>Add Link</span>
          </button>
        </div>

        <div className="space-y-2">
          {menu.items.map((item, idx) => (
            <div
              key={item.id}
              className={`rounded-xl bg-black/[0.03] dark:bg-white/[0.045] p-2.5 space-y-2 ${
                item.visible ? '' : 'opacity-60'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <input
                  type="text"
                  disabled={!canEdit}
                  value={item.label}
                  maxLength={40}
                  aria-label={`Label for link ${idx + 1}`}
                  onChange={(e) => updateItem(item.id, { label: e.target.value })}
                  className="flex-1 min-w-0 rounded-md px-2 py-1 text-xs font-medium bg-white dark:bg-[#1a1a1a] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent disabled:opacity-55"
                />
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={!canEdit || idx === 0}
                    onClick={() => moveItem(idx, -1)}
                    aria-label="Move link up"
                    className="p-1 rounded hover:bg-black/[0.08] dark:hover:bg-white/[0.12] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={!canEdit || idx === menu.items.length - 1}
                    onClick={() => moveItem(idx, 1)}
                    aria-label="Move link down"
                    className="p-1 rounded hover:bg-black/[0.08] dark:hover:bg-white/[0.12] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => updateItem(item.id, { visible: !item.visible })}
                    aria-label={item.visible ? 'Hide link' : 'Show link'}
                    className="p-1 rounded hover:bg-black/[0.08] dark:hover:bg-white/[0.12] disabled:opacity-30 cursor-pointer"
                  >
                    {item.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    disabled={!canEdit || menu.items.length <= 1}
                    onClick={() => removeItem(item.id)}
                    aria-label="Remove link"
                    className="p-1 rounded text-red-600 dark:text-red-400 hover:bg-red-500/15 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  list={`cms-route-list-${item.id}`}
                  disabled={!canEdit}
                  value={item.to}
                  placeholder="/library or https://…"
                  aria-label={`URL for ${item.label}`}
                  onChange={(e) => updateItem(item.id, { to: e.target.value })}
                  className="rounded-md px-2 py-1 text-[11px] font-mono bg-white dark:bg-[#1a1a1a] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent disabled:opacity-55"
                />
                <datalist id={`cms-route-list-${item.id}`}>
                  {COMMON_SITE_ROUTES.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </datalist>

                <select
                  disabled={!canEdit}
                  value={item.icon}
                  aria-label={`Icon for ${item.label}`}
                  onChange={(e) =>
                    updateItem(item.id, { icon: e.target.value as SiteNavIconKey })
                  }
                  className="rounded-md px-2 py-1 text-[11px] bg-white dark:bg-[#1a1a1a] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent disabled:opacity-55 cursor-pointer"
                >
                  {SITE_NAV_ICON_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-white dark:bg-[#1a1a1a]">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <label className="inline-flex items-center gap-1.5 text-[11px] text-[#5c564e] dark:text-white/65 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={Boolean(item.requiresAuth)}
                  onChange={(e) => updateItem(item.id, { requiresAuth: e.target.checked })}
                  className="accent-li-accent"
                />
                <span>Only show to signed-in readers</span>
              </label>
            </div>
          ))}
        </div>

        <p className="text-[11px] text-[#6f6a62] dark:text-white/50">
          Account Dashboard and Admin Dashboard links stay pinned automatically so you can never lock yourself out.
        </p>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          disabled={!canEdit || saving}
          onClick={onSave}
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover cursor-pointer disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Saving menu…' : dirty ? 'Save Site Menu *' : 'Save Site Menu'}</span>
        </button>
        <button
          type="button"
          disabled={!canEdit}
          onClick={resetDefaults}
          title="Reset menu to defaults"
          aria-label="Reset menu to defaults"
          className="w-9 h-9 rounded-lg inline-flex items-center justify-center bg-black/[0.05] dark:bg-white/[0.08] text-[#5c564e] dark:text-white/70 hover:text-[#111111] dark:hover:text-white cursor-pointer disabled:opacity-40"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
