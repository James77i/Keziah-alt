import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Check,
  Minus,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  X
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import {
  PALETTE_PRESETS,
  ensureReadableAccentText,
  getContrastRatio,
  isValidHex,
  resolveTokensForMode,
  type CustomPaletteColors,
  type DefaultReaderCanvas,
  type DefaultReadingMode
} from '../lib/palette';
import {
  getDeviceNotificationPermission,
  isDeviceNotificationsSupported,
  requestDeviceNotificationPermission,
  showDeviceNotification,
  subscribePermissionChange,
  type DeviceNotificationStatus
} from '../lib/deviceNotifications';

interface ColorPickerFieldProps {
  id: string;
  label: string;
  hint: string;
  value: string;
  onChange: (hex: string) => void;
}

function ColorPickerField({ id, label, hint, value, onChange }: ColorPickerFieldProps) {
  const [draft, setDraft] = useState(value);
  const displayHex = draft.toUpperCase() === value.toUpperCase() ? value.toUpperCase() : draft;

  function handleHexInput(raw: string) {
    setDraft(raw);
    const cleaned = raw.startsWith('#') ? raw : `#${raw}`;
    if (isValidHex(cleaned)) {
      onChange(cleaned.toUpperCase());
    }
  }

  return (
    <div className="rounded-lg bg-black/[0.03] dark:bg-white/[0.05] p-3.5 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-xs font-semibold text-[#111111] dark:text-white">
          {label}
        </label>
        <p className="mt-0.5 text-[11px] text-[#6f6a62] dark:text-white/55">{hint}</p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <input
          id={id}
          type="color"
          value={value}
          onChange={(e) => {
            const next = e.target.value.toUpperCase();
            setDraft(next);
            onChange(next);
          }}
          aria-label={`${label} color picker`}
          className="w-9 h-9 rounded-lg cursor-pointer bg-transparent p-0"
        />
        <input
          type="text"
          maxLength={7}
          value={displayHex}
          onChange={(e) => handleHexInput(e.target.value)}
          onBlur={() => setDraft(value.toUpperCase())}
          aria-label={`${label} hex code`}
          className="w-20 rounded-md px-2 py-1.5 text-xs font-mono tabular-nums uppercase bg-li-surface text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40"
        />
      </div>
    </div>
  );
}

export function AccountSettingsPanel({ onClose }: { onClose?: () => void }) {
  const {
    theme,
    setTheme,
    palette,
    tokens,
    setPalettePreset,
    updateCustomColors,
    resetPalette,
    readingPrefs,
    updateReadingPrefs,
    communityPrefs,
    updateCommunityPrefs
  } = useTheme();

  const [savedToast, setSavedToast] = useState<string>('');
  const [devicePerm, setDevicePerm] = useState<DeviceNotificationStatus>(
    getDeviceNotificationPermission
  );

  useEffect(() => {
    const syncPerm = () => setDevicePerm(getDeviceNotificationPermission());
    const unsub = subscribePermissionChange(syncPerm);
    window.addEventListener('focus', syncPerm);
    return () => {
      unsub();
      window.removeEventListener('focus', syncPerm);
    };
  }, []);

  function flashSaved(label: string) {
    setSavedToast(label);
    window.setTimeout(() => {
      setSavedToast((prev) => (prev === label ? '' : prev));
    }, 2400);
  }

  const lightPreview = resolveTokensForMode(palette, 'light');
  const darkPreview = resolveTokensForMode(palette, 'dark');

  const activeCanvasHex = tokens.canvas;
  const activeSurfaceHex = tokens.surface;
  const activeContrast = getContrastRatio(tokens.accentStrong, activeSurfaceHex);
  const buttonContrast = getContrastRatio(tokens.accent, tokens.accentFg);
  const lowContrast = activeContrast < 4.5 || buttonContrast < 4.5;

  function handleCustomPatch(patch: Partial<CustomPaletteColors>) {
    updateCustomColors(patch);
    flashSaved('Custom palette applied site-wide.');
  }

  function handleAutoImproveContrast() {
    const fixedLight = ensureReadableAccentText(
      palette.custom.lightAccent,
      palette.custom.lightSurface,
      false
    );
    const fixedDark = ensureReadableAccentText(
      palette.custom.darkAccent,
      palette.custom.darkSurface,
      true
    );
    handleCustomPatch({
      lightAccent: fixedLight.toUpperCase(),
      darkAccent: fixedDark.toUpperCase()
    });
  }

  return (
    <section
      aria-label="Account settings and color palette"
      className="animate-enter rounded-lg bg-li-surface p-6 sm:p-8 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#6f6a62] dark:text-white/55">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Profile &amp; Account Settings</span>
          </div>
          <h3 className="mt-1 font-serif text-2xl sm:text-3xl font-medium text-[#111111] dark:text-white">
            Color Palette, Reading &amp; Alert Preferences
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedToast && (
            <span role="status" className="text-xs font-medium text-li-accent-strong">
              {savedToast}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              resetPalette();
              flashSaved('Restored Luminous Gold palette.');
            }}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.13] text-[#111111] dark:text-white cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Palette</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close account settings"
              className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#111111] dark:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Appearance & Curated Color Palettes */}
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#111111] dark:text-white">
            <Palette className="w-4 h-4 text-li-accent-strong" />
            <span>Site-Wide Color Palette</span>
          </div>

          <div
            role="group"
            aria-label="Theme mode"
            className="inline-flex items-center p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08] self-start"
          >
            <button
              type="button"
              onClick={() => {
                setTheme('light');
                flashSaved('Switched to Light Mode.');
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                theme === 'light'
                  ? 'bg-li-accent text-li-accent-fg shadow-xs'
                  : 'text-[#5c564e] dark:text-white/65 hover:text-[#111111] dark:hover:text-white'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Light Mode</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTheme('dark');
                flashSaved('Switched to Dark Mode.');
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                theme === 'dark'
                  ? 'bg-li-accent text-li-accent-fg shadow-xs'
                  : 'text-[#5c564e] dark:text-white/65 hover:text-[#111111] dark:hover:text-white'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Dark Mode</span>
            </button>
          </div>
        </div>

        {/* Preset Swatches */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {PALETTE_PRESETS.map((preset) => {
            const isSelected = palette.presetId === preset.id;
            const modeTokens = theme === 'dark' ? preset.dark : preset.light;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setPalettePreset(preset.id);
                  flashSaved(`${preset.name} palette applied.`);
                }}
                className={`text-left rounded-xl p-3.5 transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  isSelected
                    ? 'bg-li-accent/15 ring-2 ring-li-accent'
                    : 'bg-black/[0.03] hover:bg-black/[0.055] dark:bg-white/[0.045] dark:hover:bg-white/[0.08]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#111111] dark:text-white truncate">
                      {preset.name}
                    </span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-li-accent-strong shrink-0" />}
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#6f6a62] dark:text-white/60 truncate">
                    {preset.subtitle}
                  </p>
                </div>

                <div className="flex items-center -space-x-1.5 shrink-0" aria-hidden="true">
                  <span
                    className="w-5 h-5 rounded-full shadow-xs ring-2 ring-white dark:ring-[#121212]"
                    style={{ backgroundColor: modeTokens.canvas }}
                  />
                  <span
                    className="w-5 h-5 rounded-full shadow-xs ring-2 ring-white dark:ring-[#121212]"
                    style={{ backgroundColor: modeTokens.surface }}
                  />
                  <span
                    className="w-5 h-5 rounded-full shadow-xs ring-2 ring-white dark:ring-[#121212]"
                    style={{ backgroundColor: modeTokens.accent }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom Color Builder + Live Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-7 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#111111] dark:text-white">
                Custom Palette Colors
              </p>
              <button
                type="button"
                onClick={() => {
                  setPalettePreset('custom');
                  flashSaved('Custom palette active.');
                }}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer transition-all ${
                  palette.presetId === 'custom'
                    ? 'bg-li-accent text-li-accent-fg'
                    : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white'
                }`}
              >
                {palette.presetId === 'custom' ? 'Custom Active' : 'Use Custom Colors'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <ColorPickerField
                id="profileLightAccent"
                label="Light Mode Accent"
                hint="Buttons & links"
                value={palette.custom.lightAccent}
                onChange={(hex) => handleCustomPatch({ lightAccent: hex })}
              />
              <ColorPickerField
                id="profileDarkAccent"
                label="Dark Mode Accent"
                hint="Highlights & buttons"
                value={palette.custom.darkAccent}
                onChange={(hex) => handleCustomPatch({ darkAccent: hex })}
              />
              <ColorPickerField
                id="profileLightCanvas"
                label="Light Canvas"
                hint="Page background"
                value={palette.custom.lightCanvas}
                onChange={(hex) => handleCustomPatch({ lightCanvas: hex })}
              />
              <ColorPickerField
                id="profileDarkCanvas"
                label="Dark Canvas"
                hint="Page background"
                value={palette.custom.darkCanvas}
                onChange={(hex) => handleCustomPatch({ darkCanvas: hex })}
              />
              <ColorPickerField
                id="profileLightSurface"
                label="Light Card Surface"
                hint="Cards & sidebar"
                value={palette.custom.lightSurface}
                onChange={(hex) => handleCustomPatch({ lightSurface: hex })}
              />
              <ColorPickerField
                id="profileDarkSurface"
                label="Dark Card Surface"
                hint="Cards & panels"
                value={palette.custom.darkSurface}
                onChange={(hex) => handleCustomPatch({ darkSurface: hex })}
              />
            </div>

            <div className="rounded-lg bg-black/[0.03] dark:bg-white/[0.045] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                {lowContrast ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                ) : (
                  <Check className="w-3.5 h-3.5 text-li-accent-strong shrink-0" />
                )}
                <span className="text-[#44403c] dark:text-white/80 tabular-nums">
                  Contrast: {activeContrast.toFixed(1)}:1 text · {buttonContrast.toFixed(1)}:1 button
                </span>
              </div>
              {lowContrast && (
                <button
                  type="button"
                  onClick={handleAutoImproveContrast}
                  className="font-semibold text-li-accent-strong hover:underline cursor-pointer"
                >
                  Auto-balance
                </button>
              )}
            </div>
          </div>

          {/* Live Preview */}
          <div className="lg:col-span-5 rounded-xl p-4 flex flex-col justify-between gap-3 bg-li-canvas">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#6f6a62] dark:text-white/60">
              <span className="font-semibold text-li-accent-strong">Live Preview</span>
              <span className="font-mono tabular-nums">
                {activeCanvasHex.toUpperCase()} / {activeSurfaceHex.toUpperCase()}
              </span>
            </div>

            <div className="rounded-lg bg-li-surface p-4 space-y-2.5">
              <p className="text-xs text-[#6f6a62] dark:text-white/55">
                Luminous Ink · Preview
              </p>
              <h4 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
                Silence, Put Into Words
              </h4>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md px-3 py-1 text-[11px] font-semibold bg-li-accent text-li-accent-fg">
                  Primary Button
                </span>
                <span className="rounded-md px-3 py-1 text-[11px] font-medium bg-li-accent/15 text-li-accent-strong">
                  Soft Accent
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div
                className="rounded-lg p-2 flex items-center justify-between"
                style={{ backgroundColor: lightPreview.canvas, color: '#111111' }}
              >
                <span className="font-medium">Light</span>
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                  style={{ backgroundColor: lightPreview.accent, color: lightPreview.accentFg }}
                >
                  Sample
                </span>
              </div>
              <div
                className="rounded-lg p-2 flex items-center justify-between"
                style={{ backgroundColor: darkPreview.canvas, color: '#ffffff' }}
              >
                <span className="font-medium">Dark</span>
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                  style={{ backgroundColor: darkPreview.accent, color: darkPreview.accentFg }}
                >
                  Sample
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Reading Defaults & Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2">
        <div className="lg:col-span-7 rounded-xl bg-black/[0.03] dark:bg-white/[0.045] p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#111111] dark:text-white">
            <BookOpen className="w-4 h-4 text-li-accent-strong" />
            <span>Reading Room Defaults</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <span className="block text-[11px] font-medium text-[#5c564e] dark:text-white/65 mb-1.5">
                Default Layout
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-li-surface">
                {(
                  [
                    { id: 'vertical', label: 'Vertical' },
                    { id: 'horizontal', label: 'Pages' }
                  ] as Array<{ id: DefaultReadingMode; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      updateReadingPrefs({ defaultMode: opt.id });
                      flashSaved('Reading layout saved.');
                    }}
                    className={`py-1.5 rounded-md text-xs font-medium cursor-pointer transition-all ${
                      readingPrefs.defaultMode === opt.id
                        ? 'bg-li-accent text-li-accent-fg'
                        : 'text-[#5c564e] dark:text-white/65'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-medium text-[#5c564e] dark:text-white/65 mb-1.5">
                Default Paper
              </span>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-li-surface">
                {(
                  [
                    { id: 'auto', label: 'Auto' },
                    { id: 'paper', label: 'Paper' },
                    { id: 'sepia', label: 'Sepia' },
                    { id: 'midnight', label: 'Black' }
                  ] as Array<{ id: DefaultReaderCanvas; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      updateReadingPrefs({ defaultCanvas: opt.id });
                      flashSaved('Reader paper saved.');
                    }}
                    className={`py-1.5 rounded-md text-[11px] font-medium cursor-pointer transition-all ${
                      readingPrefs.defaultCanvas === opt.id
                        ? 'bg-li-accent text-li-accent-fg'
                        : 'text-[#5c564e] dark:text-white/65'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-[#111111] dark:text-white">
              Default Story Font Size
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease default font size"
                onClick={() => {
                  updateReadingPrefs({ defaultFontSize: Math.max(15, readingPrefs.defaultFontSize - 1) });
                  flashSaved('Font size saved.');
                }}
                className="w-7 h-7 rounded-full inline-flex items-center justify-center bg-li-surface text-[#111111] dark:text-white cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="w-10 text-center text-xs font-mono tabular-nums font-semibold text-li-accent-strong">
                {readingPrefs.defaultFontSize}px
              </span>
              <button
                type="button"
                aria-label="Increase default font size"
                onClick={() => {
                  updateReadingPrefs({ defaultFontSize: Math.min(24, readingPrefs.defaultFontSize + 1) });
                  flashSaved('Font size saved.');
                }}
                className="w-7 h-7 rounded-full inline-flex items-center justify-center bg-li-surface text-[#111111] dark:text-white cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-2.5 flex flex-col justify-between">
          <button
            type="button"
            role="switch"
            aria-checked={communityPrefs.incomingNotifications}
            onClick={() => {
              const next = !communityPrefs.incomingNotifications;
              updateCommunityPrefs({ incomingNotifications: next });
              flashSaved(
                next ? 'Chat notification bubbles enabled.' : 'Chat notification bubbles muted.'
              );
            }}
            className="w-full rounded-xl bg-black/[0.03] dark:bg-white/[0.045] p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <Bell className="w-4 h-4 text-li-accent-strong mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#111111] dark:text-white">
                  Live Chat Notification Bubbles
                </p>
                <p className="mt-0.5 text-[11px] text-[#6f6a62] dark:text-white/55">
                  Show pop-ups when new messages arrive
                </p>
              </div>
            </div>
            <span
              className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                communityPrefs.incomingNotifications
                  ? 'bg-li-accent justify-end'
                  : 'bg-black/20 dark:bg-white/20 justify-start'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
            </span>
          </button>

          {isDeviceNotificationsSupported() && (
            <div className="w-full rounded-xl bg-black/[0.03] dark:bg-white/[0.045] p-4 space-y-3">
              <button
                type="button"
                role="switch"
                aria-checked={communityPrefs.deviceNotifications && devicePerm === 'granted'}
                onClick={async () => {
                  if (devicePerm === 'denied') {
                    flashSaved('Notifications are blocked in your browser or phone settings.');
                    return;
                  }
                  if (devicePerm !== 'granted') {
                    const nextPerm = await requestDeviceNotificationPermission();
                    setDevicePerm(nextPerm);
                    if (nextPerm === 'granted') {
                      updateCommunityPrefs({ deviceNotifications: true });
                      await showDeviceNotification({
                        title: 'Luminous Ink Alerts Active',
                        body: 'Mobile notification bar alerts are now enabled.',
                        url: '/community',
                        tag: 'luminous-alerts-ready',
                        ignorePreference: true
                      });
                      flashSaved('Phone notification bar alerts enabled.');
                    } else {
                      flashSaved('Permission needed in browser/phone settings for bar alerts.');
                    }
                    return;
                  }
                  const next = !communityPrefs.deviceNotifications;
                  updateCommunityPrefs({ deviceNotifications: next });
                  flashSaved(
                    next
                      ? 'Phone notification bar alerts enabled.'
                      : 'Phone notification bar alerts paused.'
                  );
                }}
                className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <Bell className="w-4 h-4 text-li-accent-strong mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#111111] dark:text-white">
                      Phone Notification Bar Alerts
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#6f6a62] dark:text-white/55">
                      {devicePerm === 'granted'
                        ? communityPrefs.deviceNotifications
                          ? 'Active — alerts appear in your phone notification bar'
                          : 'Paused — toggle on to show alerts in your notification bar'
                        : devicePerm === 'denied'
                          ? 'Blocked — enable Notifications in browser or device settings'
                          : 'Tap to allow alerts in your phone notification bar'}
                    </p>
                  </div>
                </div>
                <span
                  className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                    communityPrefs.deviceNotifications && devicePerm === 'granted'
                      ? 'bg-li-accent justify-end'
                      : 'bg-black/20 dark:bg-white/20 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                </span>
              </button>

              {devicePerm !== 'denied' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={async () => {
                      let perm: DeviceNotificationStatus = devicePerm;
                      if (perm !== 'granted') {
                        perm = await requestDeviceNotificationPermission();
                        setDevicePerm(perm);
                      }
                      if (perm === 'granted') {
                        updateCommunityPrefs({ deviceNotifications: true });
                        const sent = await showDeviceNotification({
                          title: 'Luminous Ink',
                          body: 'Test alert — your phone notification bar is connected.',
                          url: '/community',
                          tag: 'luminous-test-alert',
                          ignorePreference: true
                        });
                        flashSaved(
                          sent
                            ? 'Test alert sent to your notification bar.'
                            : 'Allow notifications in your device settings to view alerts.'
                        );
                      } else {
                        flashSaved('Notification permission not granted yet.');
                      }
                    }}
                    className="rounded-lg bg-li-surface px-3 py-1.5 text-[11px] font-medium text-li-accent-strong hover:bg-li-accent/12 transition-colors cursor-pointer"
                  >
                    {devicePerm === 'granted' ? 'Send test alert' : 'Allow & test alert'}
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            role="switch"
            aria-checked={communityPrefs.reduceMotion}
            onClick={() => {
              const next = !communityPrefs.reduceMotion;
              updateCommunityPrefs({ reduceMotion: next });
              flashSaved(next ? 'Reduced motion enabled.' : 'Standard animations restored.');
            }}
            className="w-full rounded-xl bg-black/[0.03] dark:bg-white/[0.045] p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#111111] dark:text-white">
                Reduce Animations
              </p>
              <p className="mt-0.5 text-[11px] text-[#6f6a62] dark:text-white/55">
                Minimize motion effects site-wide
              </p>
            </div>
            <span
              className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                communityPrefs.reduceMotion
                  ? 'bg-li-accent justify-end'
                  : 'bg-black/20 dark:bg-white/20 justify-start'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
