import { useRef, useState } from 'react';
import { Download, FileJson, LayoutTemplate, Plus, Upload, X } from 'lucide-react';
import {
  CMS_SECTION_TEMPLATES,
  parseImportedCmsDocument,
  type CmsBlock,
  type CmsPageDocument,
  type CmsPageSlug,
  type CmsSectionTemplate
} from '../../lib/cms';

const CATEGORIES = ['All', 'Heroes', 'Editorial', 'Social Proof', 'Conversion'] as const;

export function CmsTemplatesModal({
  activeDoc,
  canEdit,
  onInsertTemplate,
  onImportBlocks,
  onClose
}: {
  activeDoc: CmsPageDocument;
  canEdit: boolean;
  onInsertTemplate: (tpl: CmsSectionTemplate) => void;
  onImportBlocks: (blocks: CmsBlock[], title?: string) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'templates' | 'json'>('templates');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const visibleTemplates =
    category === 'All'
      ? CMS_SECTION_TEMPLATES
      : CMS_SECTION_TEMPLATES.filter((t) => t.category === category);

  function handleExportJson() {
    const payload = JSON.stringify(
      {
        slug: activeDoc.slug,
        title: activeDoc.title,
        exportedAt: new Date().toISOString(),
        blocks: activeDoc.blocks
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `luminous-ink-${activeDoc.slug}-layout.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportFile(file: File) {
    setImportError(null);
    if (file.size > 1_000_000) {
      setImportError('Layout file must be smaller than 1 MB.');
      return;
    }
    const text = await file.text();
    const res = parseImportedCmsDocument(text, activeDoc.slug as CmsPageSlug);
    if (res.error || !res.blocks) {
      setImportError(res.error || 'Could not import layout JSON.');
      return;
    }
    onImportBlocks(res.blocks, res.title);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl bg-white dark:bg-[#141414] shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-4 bg-black/[0.025] dark:bg-white/[0.03] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-li-accent/16 text-li-accent-strong flex items-center justify-center shrink-0">
              <LayoutTemplate className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif text-2xl font-medium text-[#111111] dark:text-white leading-tight">
                Template Library
              </h3>
              <p className="text-xs text-[#6f6a62] dark:text-white/55">
                Insert pre-designed Luminous Ink sections or import/export page JSON.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close template library"
            className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/[0.1] text-[#111111] dark:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-3 flex flex-wrap items-center justify-between gap-3 bg-black/[0.015] dark:bg-white/[0.02]">
          <div className="inline-flex items-center p-1 rounded-lg bg-black/[0.05] dark:bg-white/[0.07]">
            <button
              type="button"
              onClick={() => setTab('templates')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                tab === 'templates'
                  ? 'bg-white dark:bg-[#222222] text-[#111111] dark:text-white shadow-xs'
                  : 'text-[#6f6a62] dark:text-white/60'
              }`}
            >
              Section Kits
            </button>
            <button
              type="button"
              onClick={() => setTab('json')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                tab === 'json'
                  ? 'bg-white dark:bg-[#222222] text-[#111111] dark:text-white shadow-xs'
                  : 'text-[#6f6a62] dark:text-white/60'
              }`}
            >
              Export / Import JSON
            </button>
          </div>

          {tab === 'templates' && (
            <div className="flex flex-wrap items-center gap-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    category === cat
                      ? 'bg-li-accent text-li-accent-fg'
                      : 'text-[#6f6a62] dark:text-white/60 hover:bg-black/[0.05] dark:hover:bg-white/[0.08]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'templates' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="rounded-xl bg-black/[0.035] dark:bg-white/[0.05] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-[11px] text-li-accent-strong font-medium">
                      <span>{tpl.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {tpl.blocks.length} {tpl.blocks.length === 1 ? 'section' : 'sections'}
                      </span>
                    </div>
                    <h4 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
                      {tpl.name}
                    </h4>
                    <p className="text-xs leading-relaxed text-[#5c564e] dark:text-white/65">
                      {tpl.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => {
                      onInsertTemplate(tpl);
                      onClose();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Insert Section</span>
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-5 max-w-lg mx-auto py-4">
              <div className="rounded-xl bg-black/[0.035] dark:bg-white/[0.05] p-5 space-y-3">
                <div className="flex items-center gap-2.5 text-[#111111] dark:text-white">
                  <FileJson className="w-5 h-5 text-li-accent-strong" />
                  <h4 className="font-serif text-xl font-medium">Export Current Layout</h4>
                </div>
                <p className="text-xs leading-relaxed text-[#5c564e] dark:text-white/65">
                  Download all {activeDoc.blocks.length} sections and style rules for{' '}
                  <span className="font-medium text-[#111111] dark:text-white">
                    {activeDoc.title}
                  </span>{' '}
                  as a reusable JSON backup.
                </p>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download JSON Backup</span>
                </button>
              </div>

              <div className="rounded-xl bg-black/[0.035] dark:bg-white/[0.05] p-5 space-y-3">
                <div className="flex items-center gap-2.5 text-[#111111] dark:text-white">
                  <Upload className="w-5 h-5 text-li-accent-strong" />
                  <h4 className="font-serif text-xl font-medium">Import Layout JSON</h4>
                </div>
                <p className="text-xs leading-relaxed text-[#5c564e] dark:text-white/65">
                  Load a previously exported Luminous Ink layout into this page. All blocks and links are sanitized automatically before rendering.
                </p>
                {importError && (
                  <p className="rounded-lg bg-red-500/12 px-3 py-2 text-xs text-[#9b3d35] dark:text-[#f0c1b9]">
                    {importError}
                  </p>
                )}
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium bg-black/[0.07] dark:bg-white/[0.1] text-[#111111] dark:text-white hover:bg-black/[0.12] dark:hover:bg-white/[0.16] cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Choose JSON File</span>
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImportFile(f);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
