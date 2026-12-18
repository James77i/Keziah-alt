(function () {
  try {
    var saved = localStorage.getItem('luminous-theme');
    var root = document.documentElement;
    var mode = saved === 'light' ? 'light' : 'dark';
    if (mode === 'light') {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }

    var motionRaw = localStorage.getItem('luminous-community-prefs-v1');
    if (motionRaw) {
      var motionPrefs = JSON.parse(motionRaw);
      if (motionPrefs && motionPrefs.reduceMotion === true) {
        root.classList.add('reduce-motion');
      }
    }

    var paletteRaw = localStorage.getItem('luminous-palette-v1');
    if (paletteRaw) {
      var PRESETS = {
        'luminous-gold': {
          light: ['#b98b4d', '#a67a3e', '#8a642f', '#ffffff', '#F2F3F5', '#ffffff', '#ffffff', '#E8EAEE'],
          dark: ['#dfb777', '#e7c793', '#dfb777', '#000000', '#000000', '#121212', '#0d0d0d', '#000000']
        },
        'midnight-sapphire': {
          light: ['#2563EB', '#1D4ED8', '#1E40AF', '#ffffff', '#EEF2F7', '#ffffff', '#ffffff', '#E3E9F2'],
          dark: ['#60A5FA', '#93C5FD', '#60A5FA', '#06101F', '#050811', '#0F1629', '#0B1120', '#050811']
        },
        'crimson-velvet': {
          light: ['#B91C1C', '#991B1B', '#881337', '#ffffff', '#F6F1F2', '#ffffff', '#ffffff', '#ECE4E6'],
          dark: ['#F87171', '#FCA5A5', '#F87171', '#140507', '#0A0506', '#170D10', '#12090C', '#0A0506']
        },
        'emerald-botanical': {
          light: ['#0F766E', '#115E59', '#134E4A', '#ffffff', '#EFF4F2', '#ffffff', '#ffffff', '#E3ECE8'],
          dark: ['#34D399', '#6EE7B7', '#34D399', '#04140E', '#050C0A', '#0E1A16', '#091410', '#050C0A']
        },
        'amethyst-dusk': {
          light: ['#7C3AED', '#6D28D9', '#5B21B6', '#ffffff', '#F3F1F7', '#ffffff', '#ffffff', '#E9E5F0'],
          dark: ['#C084FC', '#D8B4FE', '#C084FC', '#12071F', '#08060E', '#141022', '#0F0B1A', '#08060E']
        },
        'warm-parchment': {
          light: ['#B45309', '#92400E', '#78350F', '#ffffff', '#F5EFE4', '#FCF9F3', '#FCF9F3', '#EBE2D2'],
          dark: ['#FBBF24', '#FCD34D', '#FBBF24', '#171005', '#120E0A', '#1D1712', '#17120E', '#120E0A']
        }
      };

      var cfg = JSON.parse(paletteRaw);
      if (cfg && cfg.presetId && PRESETS[cfg.presetId]) {
        var t = PRESETS[cfg.presetId][mode];
        root.style.setProperty('--li-accent', t[0]);
        root.style.setProperty('--li-accent-hover', t[1]);
        root.style.setProperty('--li-accent-strong', t[2]);
        root.style.setProperty('--li-accent-fg', t[3]);
        root.style.setProperty('--li-canvas', t[4]);
        root.style.setProperty('--li-surface', t[5]);
        root.style.setProperty('--li-sidebar', t[6]);
        root.style.setProperty('--li-footer', t[7]);
      } else if (cfg && cfg.presetId === 'custom' && cfg.custom) {
        var c = cfg.custom;
        var accent = mode === 'dark' ? c.darkAccent : c.lightAccent;
        var canvas = mode === 'dark' ? c.darkCanvas : c.lightCanvas;
        var surface = mode === 'dark' ? c.darkSurface : c.lightSurface;
        if (/^#[0-9A-Fa-f]{6}$/.test(accent)) {
          root.style.setProperty('--li-accent', accent);
          root.style.setProperty('--li-accent-strong', accent);
        }
        if (/^#[0-9A-Fa-f]{6}$/.test(canvas)) {
          root.style.setProperty('--li-canvas', canvas);
          root.style.setProperty('--li-footer', canvas);
        }
        if (/^#[0-9A-Fa-f]{6}$/.test(surface)) {
          root.style.setProperty('--li-surface', surface);
          root.style.setProperty('--li-sidebar', surface);
        }
      }
    }
  } catch (e) {
    // ignore storage access errors
  }
})();
