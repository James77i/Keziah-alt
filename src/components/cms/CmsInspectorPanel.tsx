import { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  ClipboardCopy,
  ClipboardPaste,
  Monitor,
  Palette,
  Plus,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  Trash2,
  Type,
  Upload
} from 'lucide-react';
import {
  CMS_COLOR_SWATCHES,
  CMS_IMAGE_PRESETS,
  CMS_ROUTE_OPTIONS,
  type CmsAnimationType,
  type CmsAspectRatio,
  type CmsBlock,
  type CmsBlockItem,
  type CmsBlockStyle,
  type CmsFontFamily,
  type CmsFontSizeScale,
  type CmsFontWeight,
  type CmsMaxWidth,
  type CmsShadowDepth,
  type CmsSurfacePreset
} from '../../lib/cms';
import { uploadLensImage, validateLensImageFile } from '../../lib/lens';

type InspectorTab = 'content' | 'style' | 'advanced';

const ICON_OPTIONS: Array<{ value: NonNullable<CmsBlockItem['icon']>; label: string }> = [
  { value: 'book', label: 'Book' },
  { value: 'feather', label: 'Feather' },
  { value: 'sparkles', label: 'Sparkles' },
  { value: 'heart', label: 'Heart' },
  { value: 'camera', label: 'Camera' },
  { value: 'compass', label: 'Compass' },
  { value: 'star', label: 'Star' },
  { value: 'shield', label: 'Shield' }
];

const SURFACE_OPTIONS: Array<{ value: CmsSurfacePreset; label: string }> = [
  { value: 'default', label: 'Surface' },
  { value: 'canvas', label: 'Canvas' },
  { value: 'accent', label: 'Gold Wash' },
  { value: 'ivory', label: 'Warm Ivory' },
  { value: 'obsidian', label: 'Obsidian' },
  { value: 'transparent', label: 'Clear' }
];

const ANIMATION_OPTIONS: Array<{ value: CmsAnimationType; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'fade_up', label: 'Fade Up' },
  { value: 'fade_in', label: 'Fade In' },
  { value: 'scale_in', label: 'Scale In' },
  { value: 'slide_left', label: 'Slide Left' },
  { value: 'slide_right', label: 'Slide Right' }
];

function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  unit = 'px',
  disabled,
  onChange
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  onChange: (next: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-[#5c564e] dark:text-white/70">{label}</span>
        <span className="font-mono tabular-nums text-[#111111] dark:text-white">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-li-accent cursor-pointer disabled:opacity-40"
      />
    </div>
  );
}

function ColorPickerRow({
  label,
  value,
  disabled,
  onChange,
  onClear
}: {
  label: string;
  value?: string;
  disabled?: boolean;
  onChange: (hex: string) => void;
  onClear: () => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-[#5c564e] dark:text-white/70">{label}</span>
        {value && (
          <button
            type="button"
            disabled={disabled}
            onClick={onClear}
            className="text-[10px] font-medium text-[#6f6a62] dark:text-white/50 hover:text-li-accent-strong cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>
      <div className="flex items-center gap-2">
        <input
          type="color"
          disabled={disabled}
          value={value || '#b98b4d'}
          onChange={(e) => onChange(e.target.value)}
          className="w-8 h-8 rounded-lg bg-transparent cursor-pointer shrink-0"
        />
        <input
          type="text"
          disabled={disabled}
          value={value || ''}
          placeholder="Theme default"
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 min-w-0 rounded-lg px-2.5 py-1.5 text-[11px] font-mono bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none"
        />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {CMS_COLOR_SWATCHES.map((sw) => (
          <button
            key={sw.value}
            type="button"
            disabled={disabled}
            title={sw.label}
            aria-label={`${label}: ${sw.label}`}
            onClick={() => onChange(sw.value)}
            className={`w-5 h-5 rounded-full cursor-pointer transition-transform hover:scale-110 ${
              value?.toLowerCase() === sw.value.toLowerCase() ? 'ring-2 ring-li-accent ring-offset-1' : 'ring-1 ring-black/15 dark:ring-white/20'
            }`}
            style={{ backgroundColor: sw.value }}
          />
        ))}
      </div>
    </div>
  );
}

export function CmsInspectorPanel({
  block,
  canEdit,
  copiedStyle,
  onUpdate,
  onCopyStyle,
  onPasteStyle,
  onUploadStatus
}: {
  block: CmsBlock;
  canEdit: boolean;
  copiedStyle: CmsBlockStyle | null;
  onUpdate: (patch: Partial<CmsBlock>) => void;
  onCopyStyle: () => void;
  onPasteStyle: () => void;
  onUploadStatus: (banner: { text: string; isError: boolean }) => void;
}) {
  const [tab, setTab] = useState<InspectorTab>('content');
  const [uploadingField, setUploadingField] = useState<'imageUrl' | 'bgImageUrl' | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);

  const s = block.style || {};
  const isBuiltin = block.type === 'builtin_module';
  const hasItems =
    block.type === 'columns' ||
    block.type === 'feature_boxes' ||
    block.type === 'stats' ||
    block.type === 'accordion' ||
    block.type === 'testimonials' ||
    block.type === 'gallery';

  function updateStyle(patch: Partial<CmsBlockStyle>) {
    onUpdate({ style: { ...(block.style || {}), ...patch } });
  }

  async function handleImageUpload(file: File, target: 'imageUrl' | 'bgImageUrl') {
    const validationError = validateLensImageFile(file);
    if (validationError) {
      onUploadStatus({ text: validationError, isError: true });
      return;
    }
    setUploadingField(target);
    const result = await uploadLensImage(file);
    setUploadingField(null);
    if (result.error || !result.url) {
      onUploadStatus({ text: result.error || 'Could not upload image.', isError: true });
      return;
    }
    if (target === 'imageUrl') {
      onUpdate({ imageUrl: result.url, imageAlt: block.imageAlt || file.name.replace(/\.[^.]+$/, '') });
    } else {
      updateStyle({ bgImageUrl: result.url });
    }
    onUploadStatus({
      text:
        result.source === 'inline'
          ? 'Image compressed and added to this section.'
          : 'Image uploaded to Supabase Storage and applied.',
      isError: false
    });
  }

  function updateItem(idx: number, patch: Partial<CmsBlockItem>) {
    const next = [...(block.items || [])];
    next[idx] = { ...next[idx], ...patch };
    onUpdate({ items: next });
  }

  function moveItem(from: number, to: number) {
    const next = [...(block.items || [])];
    if (to < 0 || to >= next.length) return;
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onUpdate({ items: next });
  }

  function addItem() {
    const id = `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const blank: CmsBlockItem =
      block.type === 'stats'
        ? { id, value: '10+', label: 'New Metric' }
        : block.type === 'gallery'
          ? { id, imageUrl: '/crimson-trails-cover.png', title: 'Gallery Frame' }
          : block.type === 'accordion'
            ? { id, title: 'New question?', body: 'Write the answer here.' }
            : block.type === 'testimonials'
              ? { id, body: 'Reader praise quote goes here.', title: 'Reader Name', subtitle: 'Subscriber' }
              : block.type === 'feature_boxes'
                ? { id, icon: 'sparkles', title: 'New Highlight', body: 'Describe this highlight concisely.' }
                : { id, title: 'New Column', body: 'Add concise copy for this column.', ctaLabel: 'Explore', ctaHref: '/library' };
    onUpdate({ items: [...(block.items || []), blank] });
  }

  function removeItem(idx: number) {
    const next = (block.items || []).filter((_, i) => i !== idx);
    onUpdate({ items: next });
  }

  const inputCls =
    'w-full rounded-lg px-3 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40 disabled:opacity-50';
  const labelCls = 'block text-[11px] font-medium text-[#5c564e] dark:text-white/70 mb-1';

  return (
    <div className="space-y-4">
      {/* Elementor 3-Tab Switcher */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/[0.05] dark:bg-white/[0.07]">
        {(
          [
            { id: 'content', label: 'Content', icon: Type },
            { id: 'style', label: 'Style', icon: Palette },
            { id: 'advanced', label: 'Advanced', icon: SlidersHorizontal }
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-2 text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-[#1e1e1e] text-li-accent-strong shadow-xs'
                  : 'text-[#6f6a62] dark:text-white/60 hover:text-[#111111] dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Quick Style Clipboard Row */}
      <div className="flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={onCopyStyle}
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-medium bg-black/[0.04] dark:bg-white/[0.06] text-[#5c564e] dark:text-white/70 hover:text-[#111111] dark:hover:text-white cursor-pointer"
        >
          <ClipboardCopy className="w-3 h-3" />
          <span>Copy Style</span>
        </button>
        <button
          type="button"
          disabled={!canEdit || !copiedStyle}
          onClick={onPasteStyle}
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-medium bg-black/[0.04] dark:bg-white/[0.06] text-[#5c564e] dark:text-white/70 hover:text-li-accent-strong cursor-pointer disabled:opacity-35"
        >
          <ClipboardPaste className="w-3 h-3" />
          <span>Paste Style</span>
        </button>
      </div>

      {/* ==================== TAB 1: CONTENT ==================== */}
      {tab === 'content' && (
        <div className="space-y-3.5">
          {isBuiltin && (
            <p className="rounded-lg bg-li-accent/12 px-3 py-2.5 text-xs text-[#44403c] dark:text-white/80">
              Built-in live module. You can drag to reorder, toggle visibility, or edit its heading/quote copy below.
            </p>
          )}

          {block.type === 'spacer' && (
            <SliderRow
              label="Spacer Height"
              value={s.spacerHeight ?? 48}
              min={8}
              max={240}
              disabled={!canEdit}
              onChange={(spacerHeight) => updateStyle({ spacerHeight })}
            />
          )}

          {block.type === 'divider' && (
            <div className="space-y-3">
              <SliderRow
                label="Line Width"
                value={s.dividerWidth ?? 100}
                min={10}
                max={100}
                unit="%"
                disabled={!canEdit}
                onChange={(dividerWidth) => updateStyle({ dividerWidth })}
              />
              <div>
                <p className={labelCls}>Line Style</p>
                <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-black/[0.04] dark:bg-white/[0.06]">
                  {(['accent', 'solid', 'dashed', 'dotted'] as const).map((ds) => (
                    <button
                      key={ds}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => updateStyle({ dividerStyle: ds })}
                      className={`rounded-md py-1.5 text-[11px] capitalize cursor-pointer ${
                        (s.dividerStyle || 'accent') === ds
                          ? 'bg-li-accent text-li-accent-fg font-semibold'
                          : 'text-[#6f6a62] dark:text-white/65'
                      }`}
                    >
                      {ds}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {block.type !== 'builtin_module' &&
            block.type !== 'cta_row' &&
            block.type !== 'button' &&
            block.type !== 'divider' &&
            block.type !== 'spacer' &&
            block.type !== 'text_editor' &&
            block.type !== 'image' && (
              <>
                <div>
                  <label className={labelCls}>Eyebrow / Kicker</label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={block.eyebrow || ''}
                    onChange={(e) => onUpdate({ eyebrow: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Heading / Title</label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={block.title || ''}
                    onChange={(e) => onUpdate({ title: e.target.value })}
                    className={inputCls}
                  />
                </div>
              </>
            )}

          {isBuiltin && block.moduleKey === 'shelf_books' && (
            <div>
              <label className={labelCls}>Section Heading</label>
              <input
                type="text"
                disabled={!canEdit}
                value={block.title || ''}
                onChange={(e) => onUpdate({ title: e.target.value })}
                className={inputCls}
              />
            </div>
          )}

          {(block.type === 'hero' ||
            block.type === 'heading' ||
            block.type === 'split_feature' ||
            block.type === 'story_card' ||
            block.type === 'callout_banner' ||
            block.type === 'feature_boxes' ||
            block.type === 'image' ||
            block.type === 'video') && (
            <div>
              <label className={labelCls}>
                {block.type === 'image' ? 'Caption' : 'Subtitle / Tagline'}
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={block.subtitle || ''}
                onChange={(e) => onUpdate({ subtitle: e.target.value })}
                className={inputCls}
              />
            </div>
          )}

          {block.type === 'video' && (
            <div>
              <label className={labelCls}>YouTube or Vimeo URL</label>
              <input
                type="url"
                disabled={!canEdit}
                placeholder="https://www.youtube.com/watch?v=..."
                value={block.videoUrl || ''}
                onChange={(e) => onUpdate({ videoUrl: e.target.value })}
                className={inputCls}
              />
            </div>
          )}

          {(block.type === 'quote' || (isBuiltin && block.moduleKey === 'hero_reading')) && (
            <>
              <div>
                <label className={labelCls}>Quote Text</label>
                <textarea
                  rows={3}
                  disabled={!canEdit}
                  value={block.quote || ''}
                  onChange={(e) => onUpdate({ quote: e.target.value })}
                  className={`${inputCls} resize-y`}
                />
              </div>
              <div>
                <label className={labelCls}>Attribution</label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={block.attribution || ''}
                  onChange={(e) => onUpdate({ attribution: e.target.value })}
                  className={inputCls}
                />
              </div>
            </>
          )}

          {(block.type === 'split_feature' ||
            block.type === 'story_card' ||
            block.type === 'quote' ||
            block.type === 'text_editor') && (
            <div>
              <label className={labelCls}>Body Copy (blank line = new paragraph)</label>
              <textarea
                rows={5}
                disabled={!canEdit}
                value={block.body || ''}
                onChange={(e) => onUpdate({ body: e.target.value })}
                className={`${inputCls} resize-y`}
              />
            </div>
          )}

          {(block.type === 'split_feature' || block.type === 'image') && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-medium text-[#5c564e] dark:text-white/70">
                  Image Source
                </label>
                <button
                  type="button"
                  disabled={!canEdit || uploadingField === 'imageUrl'}
                  onClick={() => imageInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold bg-li-accent/15 text-li-accent-strong hover:bg-li-accent/25 cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3 h-3" />
                  <span>{uploadingField === 'imageUrl' ? 'Uploading…' : 'Upload'}</span>
                </button>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImageUpload(f, 'imageUrl');
                    e.target.value = '';
                  }}
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CMS_IMAGE_PRESETS.map((img) => (
                  <button
                    key={img.url}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => onUpdate({ imageUrl: img.url, imageAlt: img.label })}
                    className={`rounded-md px-2 py-1 text-[10px] cursor-pointer transition-colors ${
                      block.imageUrl === img.url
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
                value={block.imageUrl || ''}
                onChange={(e) => onUpdate({ imageUrl: e.target.value })}
                className={inputCls}
              />
              <input
                type="text"
                disabled={!canEdit}
                placeholder="Alt description for accessibility"
                value={block.imageAlt || ''}
                onChange={(e) => onUpdate({ imageAlt: e.target.value })}
                className={inputCls}
              />
            </div>
          )}

          {/* Repeatable Items Editor (Columns, Stats, FAQ, Icon Boxes, Testimonials, Gallery) */}
          {hasItems && (
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#111111] dark:text-white">
                  Items ({block.items?.length || 0})
                </span>
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={addItem}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Item</span>
                </button>
              </div>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
                {(block.items || []).map((item, idx) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-black/[0.035] dark:bg-white/[0.055] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono text-li-accent-strong">
                        #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={!canEdit || idx === 0}
                          onClick={() => moveItem(idx, idx - 1)}
                          aria-label="Move item up"
                          className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={!canEdit || idx === (block.items?.length || 0) - 1}
                          onClick={() => moveItem(idx, idx + 1)}
                          aria-label="Move item down"
                          className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() => removeItem(idx)}
                          aria-label="Remove item"
                          className="p-1 rounded text-[#9b3d35] dark:text-[#f0c1b9] hover:bg-red-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {block.type === 'stats' && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          disabled={!canEdit}
                          placeholder="Value (e.g. 24+)"
                          value={item.value || ''}
                          onChange={(e) => updateItem(idx, { value: e.target.value })}
                          className={inputCls}
                        />
                        <input
                          type="text"
                          disabled={!canEdit}
                          placeholder="Label"
                          value={item.label || ''}
                          onChange={(e) => updateItem(idx, { label: e.target.value })}
                          className={inputCls}
                        />
                      </div>
                    )}

                    {block.type === 'feature_boxes' && (
                      <select
                        disabled={!canEdit}
                        value={item.icon || 'book'}
                        onChange={(e) =>
                          updateItem(idx, { icon: e.target.value as CmsBlockItem['icon'] })
                        }
                        className={inputCls}
                      >
                        {ICON_OPTIONS.map((ic) => (
                          <option key={ic.value} value={ic.value} className="bg-white dark:bg-[#1a1a1a]">
                            Icon: {ic.label}
                          </option>
                        ))}
                      </select>
                    )}

                    {(block.type === 'gallery' || block.type === 'columns') && (
                      <input
                        type="text"
                        disabled={!canEdit}
                        placeholder="Image URL (optional for columns)"
                        value={item.imageUrl || ''}
                        onChange={(e) => updateItem(idx, { imageUrl: e.target.value })}
                        className={inputCls}
                      />
                    )}

                    {block.type !== 'stats' && (
                      <input
                        type="text"
                        disabled={!canEdit}
                        placeholder={
                          block.type === 'testimonials'
                            ? 'Author name'
                            : block.type === 'accordion'
                              ? 'Question'
                              : 'Title / Caption'
                        }
                        value={item.title || ''}
                        onChange={(e) => updateItem(idx, { title: e.target.value })}
                        className={inputCls}
                      />
                    )}

                    {block.type === 'testimonials' && (
                      <input
                        type="text"
                        disabled={!canEdit}
                        placeholder="Role or city"
                        value={item.subtitle || ''}
                        onChange={(e) => updateItem(idx, { subtitle: e.target.value })}
                        className={inputCls}
                      />
                    )}

                    {block.type !== 'stats' && block.type !== 'gallery' && (
                      <textarea
                        rows={2}
                        disabled={!canEdit}
                        placeholder={block.type === 'testimonials' ? 'Quote text' : 'Description'}
                        value={item.body || ''}
                        onChange={(e) => updateItem(idx, { body: e.target.value })}
                        className={`${inputCls} resize-y`}
                      />
                    )}

                    {block.type === 'columns' && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          disabled={!canEdit}
                          placeholder="Link label"
                          value={item.ctaLabel || ''}
                          onChange={(e) => updateItem(idx, { ctaLabel: e.target.value })}
                          className={inputCls}
                        />
                        <input
                          type="text"
                          disabled={!canEdit}
                          placeholder="/library"
                          value={item.ctaHref || ''}
                          onChange={(e) => updateItem(idx, { ctaHref: e.target.value })}
                          className={inputCls}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action Links */}
          {block.type !== 'divider' &&
            block.type !== 'spacer' &&
            block.type !== 'text_editor' &&
            block.type !== 'image' &&
            block.type !== 'video' &&
            !hasItems && (
              <div className="space-y-2.5 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className={labelCls}>Primary Button</label>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={block.ctaLabel || ''}
                      onChange={(e) => onUpdate({ ctaLabel: e.target.value })}
                      placeholder="Optional"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Target Route</label>
                    <select
                      disabled={!canEdit}
                      value={block.ctaHref || '/library'}
                      onChange={(e) => onUpdate({ ctaHref: e.target.value })}
                      className={inputCls}
                    >
                      {CMS_ROUTE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value} className="bg-white dark:bg-[#1a1a1a]">
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {(block.type === 'hero' || block.type === 'cta_row') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className={labelCls}>Secondary Button</label>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={block.secondaryLabel || ''}
                        onChange={(e) => onUpdate({ secondaryLabel: e.target.value })}
                        placeholder="Optional"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Secondary Route</label>
                      <select
                        disabled={!canEdit}
                        value={block.secondaryHref || '/dedication'}
                        onChange={(e) => onUpdate({ secondaryHref: e.target.value })}
                        className={inputCls}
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

          {/* Alignment Quick Picker */}
          {block.type !== 'spacer' && block.type !== 'builtin_module' && (
            <div>
              <p className={labelCls}>Alignment</p>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-black/[0.04] dark:bg-white/[0.06]">
                {(
                  [
                    { value: 'left', icon: AlignLeft, label: 'Left' },
                    { value: 'center', icon: AlignCenter, label: 'Center' },
                    { value: 'right', icon: AlignRight, label: 'Right' }
                  ] as const
                ).map((a) => {
                  const Icon = a.icon;
                  const active = (block.align || (block.type === 'hero' || block.type === 'quote' ? 'center' : 'left')) === a.value;
                  return (
                    <button
                      key={a.value}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => onUpdate({ align: a.value })}
                      className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] cursor-pointer ${
                        active
                          ? 'bg-li-accent text-li-accent-fg font-semibold'
                          : 'text-[#6f6a62] dark:text-white/65'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{a.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: STYLE ==================== */}
      {tab === 'style' && (
        <div className="space-y-4">
          {/* Layout-specific options */}
          {block.type === 'split_feature' && (
            <div>
              <p className={labelCls}>Image Position</p>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-black/[0.04] dark:bg-white/[0.06]">
                {(['left', 'right'] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => updateStyle({ imagePosition: pos })}
                    className={`rounded-md py-1.5 text-xs capitalize cursor-pointer ${
                      (s.imagePosition || 'left') === pos
                        ? 'bg-li-accent text-li-accent-fg font-semibold'
                        : 'text-[#6f6a62] dark:text-white/65'
                    }`}
                  >
                    Image {pos}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(block.type === 'columns' ||
            block.type === 'feature_boxes' ||
            block.type === 'stats' ||
            block.type === 'testimonials' ||
            block.type === 'gallery') && (
            <div className="space-y-3">
              <div>
                <p className={labelCls}>Columns (Desktop)</p>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-black/[0.04] dark:bg-white/[0.06]">
                  {([2, 3, 4] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => updateStyle({ columnCount: n })}
                      className={`rounded-md py-1.5 text-xs font-mono cursor-pointer ${
                        (s.columnCount || 3) === n
                          ? 'bg-li-accent text-li-accent-fg font-semibold'
                          : 'text-[#6f6a62] dark:text-white/65'
                      }`}
                    >
                      {n} Cols
                    </button>
                  ))}
                </div>
              </div>
              <SliderRow
                label="Column Gap"
                value={s.gap ?? 18}
                min={0}
                max={48}
                disabled={!canEdit}
                onChange={(gap) => updateStyle({ gap })}
              />
            </div>
          )}

          {(block.type === 'image' || block.type === 'gallery' || block.type === 'split_feature') && (
            <div>
              <p className={labelCls}>Image Aspect Ratio</p>
              <select
                disabled={!canEdit}
                value={s.imageAspect || 'auto'}
                onChange={(e) => updateStyle({ imageAspect: e.target.value as CmsAspectRatio })}
                className={inputCls}
              >
                <option value="auto">Auto</option>
                <option value="16/9">16:9 Wide</option>
                <option value="4/3">4:3 Classic</option>
                <option value="1/1">1:1 Square</option>
                <option value="3/4">3:4 Portrait</option>
                <option value="2/3">2:3 Book Cover</option>
              </select>
            </div>
          )}

          {/* Button Style */}
          {(block.type === 'button' ||
            block.type === 'hero' ||
            block.type === 'cta_row' ||
            block.type === 'split_feature' ||
            block.type === 'callout_banner' ||
            block.type === 'story_card') && (
            <div className="space-y-2.5">
              <div>
                <p className={labelCls}>Button Style</p>
                <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-black/[0.04] dark:bg-white/[0.06]">
                  {(['solid', 'soft', 'dark', 'link'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => updateStyle({ buttonVariant: v })}
                      className={`rounded-md py-1.5 text-[11px] capitalize cursor-pointer ${
                        (s.buttonVariant || 'solid') === v
                          ? 'bg-li-accent text-li-accent-fg font-semibold'
                          : 'text-[#6f6a62] dark:text-white/65'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className={labelCls}>Button Size</p>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-black/[0.04] dark:bg-white/[0.06]">
                  {(['sm', 'md', 'lg'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => updateStyle({ buttonSize: sz })}
                      className={`rounded-md py-1.5 text-[11px] uppercase cursor-pointer ${
                        (s.buttonSize || 'md') === sz
                          ? 'bg-li-accent text-li-accent-fg font-semibold'
                          : 'text-[#6f6a62] dark:text-white/65'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Typography */}
          {block.type !== 'divider' && block.type !== 'spacer' && (
            <div className="space-y-2.5 pt-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-li-accent-strong">
                Typography
              </p>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-black/[0.04] dark:bg-white/[0.06]">
                {(['serif', 'sans', 'mono'] as CmsFontFamily[]).map((fam) => (
                  <button
                    key={fam}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => updateStyle({ fontFamily: fam })}
                    className={`rounded-md py-1.5 text-xs capitalize cursor-pointer ${
                      fam === 'serif' ? 'font-serif' : fam === 'mono' ? 'font-mono' : 'font-sans'
                    } ${
                      (s.fontFamily || 'serif') === fam
                        ? 'bg-li-accent text-li-accent-fg font-semibold'
                        : 'text-[#6f6a62] dark:text-white/65'
                    }`}
                  >
                    {fam}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelCls}>Size Scale</label>
                  <select
                    disabled={!canEdit}
                    value={s.fontSize || 'lg'}
                    onChange={(e) => updateStyle({ fontSize: e.target.value as CmsFontSizeScale })}
                    className={inputCls}
                  >
                    <option value="sm">Small</option>
                    <option value="md">Medium</option>
                    <option value="lg">Large</option>
                    <option value="xl">Extra Large</option>
                    <option value="display">Display</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Weight</label>
                  <select
                    disabled={!canEdit}
                    value={s.fontWeight || '500'}
                    onChange={(e) => updateStyle({ fontWeight: e.target.value as CmsFontWeight })}
                    className={inputCls}
                  >
                    <option value="400">Regular (400)</option>
                    <option value="500">Medium (500)</option>
                    <option value="600">Semibold (600)</option>
                    <option value="700">Bold (700)</option>
                  </select>
                </div>
              </div>
              <SliderRow
                label="Letter Spacing"
                value={s.letterSpacing ?? 0}
                min={-2}
                max={8}
                step={0.5}
                disabled={!canEdit}
                onChange={(letterSpacing) => updateStyle({ letterSpacing })}
              />
              <label className="flex items-center gap-2 text-xs text-[#44403c] dark:text-white/80 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={Boolean(s.italic)}
                  onChange={(e) => updateStyle({ italic: e.target.checked })}
                  className="accent-li-accent"
                />
                <span>Italicize primary heading / prose</span>
              </label>
            </div>
          )}

          {/* Surface & Colors */}
          <div className="space-y-3 pt-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-li-accent-strong">
              Surface &amp; Colors
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {SURFACE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => updateStyle({ surface: opt.value, bgColor: undefined })}
                  className={`rounded-lg py-1.5 text-[11px] font-medium cursor-pointer transition-colors ${
                    (s.surface || 'default') === opt.value && !s.bgColor
                      ? 'bg-li-accent text-li-accent-fg'
                      : 'bg-black/[0.045] dark:bg-white/[0.07] text-[#5c564e] dark:text-white/70'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <ColorPickerRow
              label="Background Color"
              value={s.bgColor}
              disabled={!canEdit}
              onChange={(bgColor) => updateStyle({ bgColor })}
              onClear={() => updateStyle({ bgColor: undefined })}
            />
            <ColorPickerRow
              label="Text Color"
              value={s.textColor}
              disabled={!canEdit}
              onChange={(textColor) => updateStyle({ textColor })}
              onClear={() => updateStyle({ textColor: undefined })}
            />
            <ColorPickerRow
              label="Accent / Button Color"
              value={s.accentColor}
              disabled={!canEdit}
              onChange={(accentColor) => updateStyle({ accentColor })}
              onClear={() => updateStyle({ accentColor: undefined })}
            />

            {/* Background Image + Scrim */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#5c564e] dark:text-white/70">
                  Background Image
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!canEdit || uploadingField === 'bgImageUrl'}
                    onClick={() => bgInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold bg-li-accent/15 text-li-accent-strong cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-3 h-3" />
                    <span>{uploadingField === 'bgImageUrl' ? 'Uploading…' : 'Upload'}</span>
                  </button>
                  {s.bgImageUrl && (
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => updateStyle({ bgImageUrl: undefined })}
                      className="text-[10px] text-[#9b3d35] dark:text-[#f0c1b9] cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <input
                  ref={bgInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImageUpload(f, 'bgImageUrl');
                    e.target.value = '';
                  }}
                />
              </div>
              <input
                type="text"
                disabled={!canEdit}
                placeholder="https://... (optional backdrop)"
                value={s.bgImageUrl || ''}
                onChange={(e) => updateStyle({ bgImageUrl: e.target.value })}
                className={inputCls}
              />
              {s.bgImageUrl && (
                <SliderRow
                  label="Dark Scrim Opacity"
                  value={s.bgOverlayOpacity ?? 52}
                  min={0}
                  max={90}
                  unit="%"
                  disabled={!canEdit}
                  onChange={(bgOverlayOpacity) => updateStyle({ bgOverlayOpacity })}
                />
              )}
            </div>
          </div>

          {/* Corners & Elevation */}
          <div className="space-y-3 pt-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-li-accent-strong">
              Corners &amp; Depth
            </p>
            <SliderRow
              label="Corner Radius"
              value={s.borderRadius ?? 16}
              min={0}
              max={48}
              disabled={!canEdit}
              onChange={(borderRadius) => updateStyle({ borderRadius })}
            />
            <div>
              <p className={labelCls}>Shadow Depth</p>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-black/[0.04] dark:bg-white/[0.06]">
                {(['none', 'soft', 'elevated', 'floating'] as CmsShadowDepth[]).map((sh) => (
                  <button
                    key={sh}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => updateStyle({ shadow: sh })}
                    className={`rounded-md py-1.5 text-[10px] capitalize cursor-pointer ${
                      (s.shadow || 'soft') === sh
                        ? 'bg-li-accent text-li-accent-fg font-semibold'
                        : 'text-[#6f6a62] dark:text-white/65'
                    }`}
                  >
                    {sh}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className={labelCls}>Content Max Width</p>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-black/[0.04] dark:bg-white/[0.06]">
                {(['narrow', 'standard', 'wide', 'full'] as CmsMaxWidth[]).map((mw) => (
                  <button
                    key={mw}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => updateStyle({ maxWidth: mw })}
                    className={`rounded-md py-1.5 text-[10px] capitalize cursor-pointer ${
                      (s.maxWidth || 'full') === mw
                        ? 'bg-li-accent text-li-accent-fg font-semibold'
                        : 'text-[#6f6a62] dark:text-white/65'
                    }`}
                  >
                    {mw}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: ADVANCED ==================== */}
      {tab === 'advanced' && (
        <div className="space-y-4">
          {/* Box Model Spacing */}
          <div className="space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-li-accent-strong">
              Padding (Inner Spacing)
            </p>
            <div className="rounded-xl bg-black/[0.03] dark:bg-white/[0.05] p-3 grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] text-[#6f6a62] dark:text-white/55">Top (px)</label>
                <input
                  type="number"
                  min={0}
                  max={140}
                  disabled={!canEdit}
                  value={s.paddingTop ?? ''}
                  placeholder="auto"
                  onChange={(e) =>
                    updateStyle({ paddingTop: e.target.value === '' ? undefined : Number(e.target.value) })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[10px] text-[#6f6a62] dark:text-white/55">Bottom (px)</label>
                <input
                  type="number"
                  min={0}
                  max={140}
                  disabled={!canEdit}
                  value={s.paddingBottom ?? ''}
                  placeholder="auto"
                  onChange={(e) =>
                    updateStyle({ paddingBottom: e.target.value === '' ? undefined : Number(e.target.value) })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[10px] text-[#6f6a62] dark:text-white/55">Left (px)</label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  disabled={!canEdit}
                  value={s.paddingLeft ?? ''}
                  placeholder="auto"
                  onChange={(e) =>
                    updateStyle({ paddingLeft: e.target.value === '' ? undefined : Number(e.target.value) })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[10px] text-[#6f6a62] dark:text-white/55">Right (px)</label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  disabled={!canEdit}
                  value={s.paddingRight ?? ''}
                  placeholder="auto"
                  onChange={(e) =>
                    updateStyle({ paddingRight: e.target.value === '' ? undefined : Number(e.target.value) })
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-li-accent-strong pt-1">
              Margin (Outer Spacing)
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] text-[#6f6a62] dark:text-white/55">Top (px)</label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  disabled={!canEdit}
                  value={s.marginTop ?? ''}
                  placeholder="0"
                  onChange={(e) =>
                    updateStyle({ marginTop: e.target.value === '' ? undefined : Number(e.target.value) })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[10px] text-[#6f6a62] dark:text-white/55">Bottom (px)</label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  disabled={!canEdit}
                  value={s.marginBottom ?? ''}
                  placeholder="0"
                  onChange={(e) =>
                    updateStyle({ marginBottom: e.target.value === '' ? undefined : Number(e.target.value) })
                  }
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          {/* Entrance Motion */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-li-accent-strong block">
              Motion Effect
            </label>
            <select
              disabled={!canEdit}
              value={s.animation || 'none'}
              onChange={(e) => updateStyle({ animation: e.target.value as CmsAnimationType })}
              className={inputCls}
            >
              {ANIMATION_OPTIONS.map((an) => (
                <option key={an.value} value={an.value} className="bg-white dark:bg-[#1a1a1a]">
                  {an.label}
                </option>
              ))}
            </select>
          </div>

          {/* Responsive Visibility */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-li-accent-strong">
              Responsive Visibility
            </p>
            <div className="space-y-1.5">
              {(
                [
                  { key: 'hideDesktop', label: 'Hide on Desktop', icon: Monitor },
                  { key: 'hideTablet', label: 'Hide on Tablet', icon: Tablet },
                  { key: 'hideMobile', label: 'Hide on Mobile', icon: Smartphone }
                ] as const
              ).map((row) => {
                const Icon = row.icon;
                const checked = Boolean(s[row.key]);
                return (
                  <label
                    key={row.key}
                    className="flex items-center justify-between rounded-lg bg-black/[0.03] dark:bg-white/[0.05] px-3 py-2 text-xs cursor-pointer"
                  >
                    <span className="flex items-center gap-2 text-[#111111] dark:text-white">
                      <Icon className="w-3.5 h-3.5 text-li-accent-strong" />
                      <span>{row.label}</span>
                    </span>
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={checked}
                      onChange={(e) => updateStyle({ [row.key]: e.target.checked })}
                      className="accent-li-accent"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          {/* Anchor ID & Safe Custom Class */}
          <div className="space-y-2.5 pt-1">
            <div>
              <label className={labelCls}>Section Anchor ID (for #links)</label>
              <input
                type="text"
                disabled={!canEdit}
                placeholder="e.g. featured-books"
                value={s.anchorId || ''}
                onChange={(e) => updateStyle({ anchorId: e.target.value })}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>CSS Classes (alphanumeric only)</label>
              <input
                type="text"
                disabled={!canEdit}
                placeholder="Optional utility class"
                value={s.customClass || ''}
                onChange={(e) => updateStyle({ customClass: e.target.value })}
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
