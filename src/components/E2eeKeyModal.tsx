import { useEffect, useState } from 'react';
import { Check, Copy, Download, KeyRound, Lock, ShieldCheck, Upload, X } from 'lucide-react';
import {
  computeConversationSafetyNumber,
  exportEncryptedKeyBackup,
  importEncryptedKeyBackup,
  type StoredIdentityKeys
} from '../lib/e2ee';

interface E2eeKeyModalProps {
  userId: string;
  myKeys: StoredIdentityKeys | null;
  partnerName?: string | null;
  partnerFingerprint?: string | null;
  onKeysImported: (keys: StoredIdentityKeys) => void;
  onClose: () => void;
}

export function E2eeKeyModal({
  userId,
  myKeys,
  partnerName,
  partnerFingerprint,
  onKeysImported,
  onClose
}: E2eeKeyModalProps) {
  const [safetyNumber, setSafetyNumber] = useState<string>('');
  const [copiedFp, setCopiedFp] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [importPassphrase, setImportPassphrase] = useState('');
  const [status, setStatus] = useState<{ text: string; isError: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const calc = async () => {
      if (!myKeys?.fingerprint || !partnerFingerprint) {
        if (active) setSafetyNumber('');
        return;
      }
      const num = await computeConversationSafetyNumber(myKeys.fingerprint, partnerFingerprint);
      if (active) setSafetyNumber(num);
    };
    void calc();
    return () => {
      active = false;
    };
  }, [myKeys?.fingerprint, partnerFingerprint]);

  async function handleExport() {
    if (passphrase.trim().length < 6) {
      setStatus({ text: 'Choose a backup passphrase of at least 6 characters.', isError: true });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const json = await exportEncryptedKeyBackup(userId, passphrase);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `luminous-ink-e2ee-backup-${userId.slice(0, 8)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setPassphrase('');
      setStatus({
        text: 'Encrypted key backup downloaded. Keep it safe with your passphrase to read messages on another device.',
        isError: false
      });
    } catch (err) {
      setStatus({
        text: err instanceof Error ? err.message : 'Export failed.',
        isError: true
      });
    }
    setBusy(false);
  }

  async function handleImportFile(file: File | null) {
    if (!file) return;
    if (importPassphrase.trim().length < 6) {
      setStatus({ text: 'Enter your backup passphrase before selecting the backup file.', isError: true });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const text = await file.text();
      const restored = await importEncryptedKeyBackup(userId, text, importPassphrase);
      onKeysImported(restored);
      setImportPassphrase('');
      setStatus({
        text: 'Encryption keys restored! Encrypted messages on this device can now be decrypted.',
        isError: false
      });
    } catch {
      setStatus({
        text: 'Could not unlock backup. Check that the passphrase and file are correct.',
        isError: true
      });
    }
    setBusy(false);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="End-to-end encryption details"
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#141414] shadow-2xl p-6 space-y-5 max-h-[88vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-li-accent/18 text-li-accent-strong flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                End-to-End Encryption
              </h2>
              <p className="text-xs text-[#6f6a62] dark:text-white/55">
                Zero admin access · Keys never leave your browser
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close security modal"
            className="p-1.5 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.1] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl bg-black/[0.035] dark:bg-white/[0.05] p-4 text-xs leading-relaxed text-[#44403c] dark:text-white/80 space-y-2">
          <p className="flex items-center gap-1.5 font-semibold text-[#111111] dark:text-white">
            <Lock className="w-3.5 h-3.5 text-li-accent-strong" />
            <span>ECDH P-256 + AES-256-GCM</span>
          </p>
          <p>
            Direct messages and private groups are encrypted on your device before reaching the
            server. Only the intended recipient(s) hold the key to decrypt them — no external user,
            admin, or Super Admin can read messages not addressed to them.
          </p>
        </div>

        {myKeys && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#111111] dark:text-white">
                Your Device Key Fingerprint
              </span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(myKeys.fingerprint);
                  setCopiedFp(true);
                  window.setTimeout(() => setCopiedFp(false), 1800);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-li-accent-strong cursor-pointer"
              >
                {copiedFp ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedFp ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <p className="rounded-lg bg-black/[0.04] dark:bg-black/50 px-3.5 py-2.5 font-mono text-[11px] tracking-wider text-[#111111] dark:text-white/85 break-all">
              {myKeys.fingerprint}
            </p>
          </div>
        )}

        {partnerName && safetyNumber && (
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#111111] dark:text-white">
              Safety Number with {partnerName}
            </span>
            <p className="rounded-lg bg-li-accent/10 px-4 py-3 font-mono text-xs tracking-widest text-center text-[#111111] dark:text-white leading-relaxed">
              {safetyNumber}
            </p>
            <p className="text-[11px] text-[#6f6a62] dark:text-white/55">
              Compare these digits with {partnerName} to verify your conversation is completely private.
            </p>
          </div>
        )}

        {status && (
          <p
            role="status"
            className={`rounded-lg px-3.5 py-2.5 text-xs font-medium ${
              status.isError
                ? 'bg-red-500/10 text-[#9b3d35] dark:text-[#f0c1b9]'
                : 'bg-li-accent/14 text-li-accent-strong'
            }`}
          >
            {status.text}
          </p>
        )}

        <div className="space-y-3 pt-1">
          <div className="rounded-xl bg-black/[0.03] dark:bg-white/[0.045] p-4 space-y-2.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#111111] dark:text-white">
              <KeyRound className="w-3.5 h-3.5 text-li-accent-strong" />
              <span>Export Encrypted Key Backup</span>
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Backup passphrase (min 6 chars)"
                className="flex-1 min-w-0 rounded-full px-3.5 py-2 text-xs bg-white dark:bg-[#1a1a1a] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExport()}
                className="inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Backup</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-black/[0.03] dark:bg-white/[0.045] p-4 space-y-2.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#111111] dark:text-white">
              <Upload className="w-3.5 h-3.5 text-li-accent-strong" />
              <span>Restore Keys on This Device</span>
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="password"
                value={importPassphrase}
                onChange={(e) => setImportPassphrase(e.target.value)}
                placeholder="Enter backup passphrase"
                className="flex-1 min-w-0 rounded-full px-3.5 py-2 text-xs bg-white dark:bg-[#1a1a1a] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40"
              />
              <label className="inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold bg-black/[0.07] dark:bg-white/[0.1] text-[#111111] dark:text-white hover:bg-li-accent hover:text-li-accent-fg cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" />
                <span>Import File</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={(e) => void handleImportFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
