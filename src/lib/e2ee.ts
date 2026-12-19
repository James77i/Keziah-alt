/**
 * End-to-End Encryption (E2EE) using native Web Crypto API:
 * - Identity keys: ECDH P-256 (private key NEVER leaves the user's browser)
 * - Direct messages: ECDH shared secret -> HKDF-SHA256 -> AES-256-GCM
 * - Group chats: Random AES-256-GCM room key wrapped per recipient via ECDH
 * - Backups: PBKDF2-SHA256 (120k iterations) + AES-256-GCM passphrase export/import
 */

export const E2EE_PREFIX = 'e2ee:v1:';

export interface StoredIdentityKeys {
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
  fingerprint: string;
  createdAt: string;
}

export interface DmEnvelope {
  v: 1;
  k: 'dm';
  iv: string;
  ct: string;
  fp: string;
}

export interface WrappedGroupKeyEntry {
  iv: string;
  wk: string;
}

export interface GroupEnvelope {
  v: 1;
  k: 'grp';
  iv: string;
  ct: string;
  kv: number;
  sid?: string;
  sk?: Record<string, WrappedGroupKeyEntry>;
}

const keyStorageName = (userId: string) => `li-e2ee-identity-v1:${userId}`;
const roomKeysStorageName = (userId: string) => `li-e2ee-room-keys-v1:${userId}`;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getCrypto(): Crypto {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new Error('Secure Web Crypto API is not available in this browser.');
  }
  return window.crypto;
}

export function isEncryptedEnvelope(content: string | null | undefined): boolean {
  return typeof content === 'string' && content.startsWith(E2EE_PREFIX);
}

export function formatNotificationMessageText(rawText: string | null | undefined): string {
  const cleaned = (rawText || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Sent a message';
  if (cleaned.length <= 140) return cleaned;
  return `${cleaned.slice(0, 137).trimEnd()}…`;
}

export function getSafeNotificationPreview(content: string | null | undefined): string {
  if (!content) return 'Sent a message';
  if (isEncryptedEnvelope(content)) return 'New message';
  return formatNotificationMessageText(content);
}

export async function computePublicKeyFingerprint(publicKeyJwk: JsonWebKey): Promise<string> {
  const canonical = JSON.stringify({
    crv: publicKeyJwk.crv || 'P-256',
    kty: publicKeyJwk.kty || 'EC',
    x: publicKeyJwk.x || '',
    y: publicKeyJwk.y || ''
  });
  const enc = new TextEncoder().encode(canonical);
  const hash = new Uint8Array(await getCrypto().subtle.digest('SHA-256', enc));
  const hex = Array.from(hash.slice(0, 16))
    .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
    .join('');
  return hex.match(/.{1,4}/g)?.join(' ') || hex;
}

export async function computeConversationSafetyNumber(
  fpA: string | null | undefined,
  fpB: string | null | undefined
): Promise<string> {
  const pair = [fpA || 'pending-a', fpB || 'pending-b'].sort().join('::');
  const enc = new TextEncoder().encode(pair);
  const hash = new Uint8Array(await getCrypto().subtle.digest('SHA-256', enc));
  // 12 groups of 5 numeric digits like Signal / WhatsApp safety numbers
  const groups: string[] = [];
  for (let i = 0; i < 12; i += 1) {
    const val = ((hash[i * 2] << 8) | hash[i * 2 + 1]) % 100000;
    groups.push(val.toString().padStart(5, '0'));
  }
  return groups.join(' ');
}

export function loadStoredIdentityKeys(userId: string): StoredIdentityKeys | null {
  try {
    const raw = window.localStorage.getItem(keyStorageName(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredIdentityKeys;
    if (!parsed?.publicKeyJwk?.x || !parsed?.privateKeyJwk?.d) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredIdentityKeys(userId: string, keys: StoredIdentityKeys) {
  window.localStorage.setItem(keyStorageName(userId), JSON.stringify(keys));
}

export async function ensureUserIdentityKeys(userId: string): Promise<StoredIdentityKeys> {
  const existing = loadStoredIdentityKeys(userId);
  if (existing) return existing;

  const subtle = getCrypto().subtle;
  const keyPair = await subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey', 'deriveBits']
  );

  const publicKeyJwk = await subtle.exportKey('jwk', keyPair.publicKey);
  const privateKeyJwk = await subtle.exportKey('jwk', keyPair.privateKey);
  const fingerprint = await computePublicKeyFingerprint(publicKeyJwk);

  const stored: StoredIdentityKeys = {
    publicKeyJwk,
    privateKeyJwk,
    fingerprint,
    createdAt: new Date().toISOString()
  };
  saveStoredIdentityKeys(userId, stored);
  return stored;
}

async function importPrivateKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return getCrypto().subtle.importKey(
    'jwk',
    jwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveBits']
  );
}

async function importPublicKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return getCrypto().subtle.importKey(
    'jwk',
    { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, ext: true },
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
}

async function deriveSharedAesKey(
  myPrivateJwk: JsonWebKey,
  peerPublicJwk: JsonWebKey,
  contextInfo: string
): Promise<CryptoKey> {
  const subtle = getCrypto().subtle;
  const privKey = await importPrivateKey(myPrivateJwk);
  const pubKey = await importPublicKey(peerPublicJwk);
  const sharedBits = await subtle.deriveBits(
    { name: 'ECDH', public: pubKey },
    privKey,
    256
  );

  const hkdfKey = await subtle.importKey('raw', sharedBits, 'HKDF', false, ['deriveKey']);
  const enc = new TextEncoder();
  return subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: enc.encode('luminous-ink-e2ee-v1'),
      info: enc.encode(contextInfo)
    },
    hkdfKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptDmMessage(
  myKeys: StoredIdentityKeys,
  peerPublicJwk: JsonWebKey,
  roomSlug: string,
  plaintext: string
): Promise<string> {
  const subtle = getCrypto().subtle;
  const aesKey = await deriveSharedAesKey(myKeys.privateKeyJwk, peerPublicJwk, `dm:${roomSlug}`);
  const iv = getCrypto().getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const ciphertext = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoded));

  const envelope: DmEnvelope = {
    v: 1,
    k: 'dm',
    iv: bytesToBase64(iv),
    ct: bytesToBase64(ciphertext),
    fp: myKeys.fingerprint.slice(0, 9)
  };
  return `${E2EE_PREFIX}${JSON.stringify(envelope)}`;
}

export async function decryptDmMessage(
  myKeys: StoredIdentityKeys,
  peerPublicJwk: JsonWebKey,
  roomSlug: string,
  content: string
): Promise<{ text: string; decrypted: boolean; reason?: string }> {
  if (!isEncryptedEnvelope(content)) {
    return { text: content, decrypted: true };
  }
  try {
    const rawJson = content.slice(E2EE_PREFIX.length);
    const parsed = JSON.parse(rawJson) as DmEnvelope;
    if (parsed.k !== 'dm' || !parsed.iv || !parsed.ct) {
      return { text: 'Unable to read encrypted message.', decrypted: false, reason: 'format' };
    }
    const aesKey = await deriveSharedAesKey(myKeys.privateKeyJwk, peerPublicJwk, `dm:${roomSlug}`);
    const iv = base64ToBytes(parsed.iv);
    const ct = base64ToBytes(parsed.ct);
    const decrypted = await getCrypto().subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, ct);
    return { text: new TextDecoder().decode(decrypted), decrypted: true };
  } catch {
    return {
      text: 'Encrypted with a different device key. Import your key backup to read.',
      decrypted: false,
      reason: 'key_mismatch'
    };
  }
}

export async function generateGroupRoomKey(): Promise<CryptoKey> {
  return getCrypto().subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

export async function exportRawRoomKeyBase64(roomKey: CryptoKey): Promise<string> {
  const raw = new Uint8Array(await getCrypto().subtle.exportKey('raw', roomKey));
  return bytesToBase64(raw);
}

export async function importRawRoomKeyBase64(b64: string): Promise<CryptoKey> {
  const raw = base64ToBytes(b64);
  return getCrypto().subtle.importKey('raw', raw, { name: 'AES-GCM', length: 256 }, true, [
    'encrypt',
    'decrypt'
  ]);
}

export async function loadStoredRoomKeys(
  userId: string
): Promise<Record<string, CryptoKey[]>> {
  const result: Record<string, CryptoKey[]> = {};
  try {
    const raw = window.localStorage.getItem(roomKeysStorageName(userId));
    if (!raw) return result;
    const parsed = JSON.parse(raw) as Record<string, string[]>;
    for (const [roomId, b64List] of Object.entries(parsed)) {
      if (!Array.isArray(b64List)) continue;
      const imported: CryptoKey[] = [];
      for (const b64 of b64List) {
        try {
          imported.push(await importRawRoomKeyBase64(b64));
        } catch {
          // Skip invalid entry
        }
      }
      if (imported.length > 0) {
        result[roomId] = imported;
      }
    }
  } catch {
    // Ignore storage read failure
  }
  return result;
}

export async function saveStoredRoomKey(
  userId: string,
  roomId: string,
  roomKey: CryptoKey
): Promise<void> {
  try {
    const b64 = await exportRawRoomKeyBase64(roomKey);
    const raw = window.localStorage.getItem(roomKeysStorageName(userId));
    const parsed: Record<string, string[]> = raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
    const existing = Array.isArray(parsed[roomId]) ? parsed[roomId] : [];
    if (!existing.includes(b64)) {
      parsed[roomId] = [b64, ...existing].slice(0, 10);
      window.localStorage.setItem(roomKeysStorageName(userId), JSON.stringify(parsed));
    }
  } catch {
    // Ignore storage write failure
  }
}

export async function wrapGroupKeyForMember(
  myPrivateJwk: JsonWebKey,
  memberPublicJwk: JsonWebKey,
  roomId: string,
  roomKey: CryptoKey
): Promise<{ wrappedKey: string; iv: string }> {
  const subtle = getCrypto().subtle;
  const wrappingAes = await deriveSharedAesKey(myPrivateJwk, memberPublicJwk, `grp-wrap:${roomId}`);
  const rawRoomKey = new Uint8Array(await subtle.exportKey('raw', roomKey));
  const iv = getCrypto().getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, wrappingAes, rawRoomKey));
  return {
    wrappedKey: bytesToBase64(ct),
    iv: bytesToBase64(iv)
  };
}

export async function unwrapGroupKeyFromSender(
  myPrivateJwk: JsonWebKey,
  senderPublicJwk: JsonWebKey,
  roomId: string,
  wrappedKeyB64: string,
  ivB64: string
): Promise<CryptoKey> {
  const subtle = getCrypto().subtle;
  const wrappingAes = await deriveSharedAesKey(myPrivateJwk, senderPublicJwk, `grp-wrap:${roomId}`);
  const rawRoomKey = await subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(ivB64) },
    wrappingAes,
    base64ToBytes(wrappedKeyB64)
  );
  return subtle.importKey('raw', rawRoomKey, { name: 'AES-GCM', length: 256 }, true, [
    'encrypt',
    'decrypt'
  ]);
}

export async function unwrapInlineGroupKeyFromEnvelope(
  myUserId: string,
  myPrivateJwk: JsonWebKey,
  peerKeysByUser: Record<string, { jwk: JsonWebKey; fingerprint: string }>,
  roomId: string,
  content: string,
  fallbackSenderId?: string
): Promise<CryptoKey | null> {
  if (!isEncryptedEnvelope(content)) return null;
  try {
    const parsed = JSON.parse(content.slice(E2EE_PREFIX.length)) as GroupEnvelope;
    if (parsed.k !== 'grp' || !parsed.sk) return null;
    const myEntry = parsed.sk[myUserId];
    if (!myEntry?.iv || !myEntry?.wk) return null;
    const senderId = parsed.sid || fallbackSenderId;
    if (!senderId) return null;
    const senderPub = peerKeysByUser[senderId]?.jwk;
    if (!senderPub) return null;
    return await unwrapGroupKeyFromSender(
      myPrivateJwk,
      senderPub,
      roomId,
      myEntry.wk,
      myEntry.iv
    );
  } catch {
    return null;
  }
}

export async function encryptGroupMessage(
  roomKey: CryptoKey,
  plaintext: string,
  keyVersion = 1,
  inlineDistribution?: {
    senderId: string;
    senderKeys: Record<string, WrappedGroupKeyEntry>;
  }
): Promise<string> {
  const iv = getCrypto().getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const ct = new Uint8Array(
    await getCrypto().subtle.encrypt({ name: 'AES-GCM', iv }, roomKey, encoded)
  );
  const envelope: GroupEnvelope = {
    v: 1,
    k: 'grp',
    iv: bytesToBase64(iv),
    ct: bytesToBase64(ct),
    kv: keyVersion,
    ...(inlineDistribution && Object.keys(inlineDistribution.senderKeys).length > 0
      ? { sid: inlineDistribution.senderId, sk: inlineDistribution.senderKeys }
      : {})
  };
  return `${E2EE_PREFIX}${JSON.stringify(envelope)}`;
}

export async function decryptGroupMessage(
  roomKeys: CryptoKey | CryptoKey[] | null | undefined,
  content: string
): Promise<{ text: string; decrypted: boolean; reason?: string }> {
  if (!isEncryptedEnvelope(content)) {
    return { text: content, decrypted: true };
  }
  const keyList = Array.isArray(roomKeys) ? roomKeys : roomKeys ? [roomKeys] : [];
  if (keyList.length === 0) {
    return {
      text: 'Encrypted message — syncs automatically when a group member is online',
      decrypted: false,
      reason: 'no_room_key'
    };
  }
  try {
    const parsed = JSON.parse(content.slice(E2EE_PREFIX.length)) as GroupEnvelope;
    if (parsed.k !== 'grp' || !parsed.iv || !parsed.ct) {
      return { text: 'Unable to read encrypted group message.', decrypted: false, reason: 'format' };
    }
    const iv = base64ToBytes(parsed.iv);
    const ct = base64ToBytes(parsed.ct);
    for (const key of keyList) {
      try {
        const decrypted = await getCrypto().subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
        return { text: new TextDecoder().decode(decrypted), decrypted: true };
      } catch {
        // Try next key in the room's key ring
      }
    }
    return {
      text: 'Encrypted with an earlier device key',
      decrypted: false,
      reason: 'key_mismatch'
    };
  } catch {
    return {
      text: 'Unable to read encrypted group message.',
      decrypted: false,
      reason: 'format'
    };
  }
}

export interface MessageDecryptionResolver {
  getRoomMeta: (roomId: string) => Promise<{ kind: string; name: string; slug: string } | null>;
  getPublicKeyJwk: (userId: string) => Promise<JsonWebKey | null>;
  getRoomKeyRecords: (
    roomId: string
  ) => Promise<Array<{ encrypted_key: string; iv: string; sender_id: string }>>;
}

export async function decryptMessageContentForUser(
  userId: string,
  roomId: string,
  authorId: string,
  content: string | null | undefined,
  resolver: MessageDecryptionResolver
): Promise<{
  text: string;
  decrypted: boolean;
  roomName?: string;
  roomKind?: string;
}> {
  const roomMeta = await resolver.getRoomMeta(roomId).catch(() => null);

  if (!content) {
    return {
      text: 'Sent a message',
      decrypted: true,
      roomName: roomMeta?.name,
      roomKind: roomMeta?.kind
    };
  }

  if (!isEncryptedEnvelope(content)) {
    return {
      text: formatNotificationMessageText(content),
      decrypted: true,
      roomName: roomMeta?.name,
      roomKind: roomMeta?.kind
    };
  }

  try {
    const rawJson = content.slice(E2EE_PREFIX.length);
    const parsed = JSON.parse(rawJson) as {
      k?: 'dm' | 'grp';
      sid?: string;
      sk?: Record<string, WrappedGroupKeyEntry>;
    };
    const myKeys = loadStoredIdentityKeys(userId) || (await ensureUserIdentityKeys(userId));

    if (parsed.k === 'dm') {
      const [peerPub, resolvedMeta] = await Promise.all([
        authorId ? resolver.getPublicKeyJwk(authorId) : Promise.resolve(null),
        roomMeta ? Promise.resolve(roomMeta) : resolver.getRoomMeta(roomId)
      ]);
      const slug = resolvedMeta?.slug;
      if (peerPub && slug) {
        const res = await decryptDmMessage(myKeys, peerPub, slug, content);
        if (res.decrypted) {
          return {
            text: formatNotificationMessageText(res.text),
            decrypted: true,
            roomName: resolvedMeta?.name,
            roomKind: resolvedMeta?.kind
          };
        }
      }
    } else if (parsed.k === 'grp') {
      const storedMap = await loadStoredRoomKeys(userId);
      const cachedKeys = storedMap[roomId] || [];
      if (cachedKeys.length > 0) {
        const cachedRes = await decryptGroupMessage(cachedKeys, content);
        if (cachedRes.decrypted) {
          return {
            text: formatNotificationMessageText(cachedRes.text),
            decrypted: true,
            roomName: roomMeta?.name,
            roomKind: roomMeta?.kind
          };
        }
      }

      if (parsed.sk?.[userId]) {
        const entry = parsed.sk[userId];
        const senderId = parsed.sid || authorId;
        const senderPub = senderId ? await resolver.getPublicKeyJwk(senderId) : null;
        if (senderPub && entry?.wk && entry?.iv) {
          try {
            const unwrapped = await unwrapGroupKeyFromSender(
              myKeys.privateKeyJwk,
              senderPub,
              roomId,
              entry.wk,
              entry.iv
            );
            await saveStoredRoomKey(userId, roomId, unwrapped);
            const inlineRes = await decryptGroupMessage(unwrapped, content);
            if (inlineRes.decrypted) {
              return {
                text: formatNotificationMessageText(inlineRes.text),
                decrypted: true,
                roomName: roomMeta?.name,
                roomKind: roomMeta?.kind
              };
            }
          } catch {
            // Try room key records below
          }
        }
      }

      const keyRecords = await resolver.getRoomKeyRecords(roomId);
      const unwrappedRing: CryptoKey[] = [];
      for (const rec of keyRecords) {
        if (!rec?.encrypted_key || !rec?.iv || !rec?.sender_id) continue;
        const senderPub = await resolver.getPublicKeyJwk(rec.sender_id);
        if (!senderPub) continue;
        try {
          const unwrapped = await unwrapGroupKeyFromSender(
            myKeys.privateKeyJwk,
            senderPub,
            roomId,
            rec.encrypted_key,
            rec.iv
          );
          await saveStoredRoomKey(userId, roomId, unwrapped);
          unwrappedRing.push(unwrapped);
        } catch {
          // Skip stale or mismatched record
        }
      }
      if (unwrappedRing.length > 0) {
        const dbRes = await decryptGroupMessage(unwrappedRing, content);
        if (dbRes.decrypted) {
          return {
            text: formatNotificationMessageText(dbRes.text),
            decrypted: true,
            roomName: roomMeta?.name,
            roomKind: roomMeta?.kind
          };
        }
      }
    }
  } catch {
    // Fall back cleanly below
  }

  return {
    text: 'New message',
    decrypted: false,
    roomName: roomMeta?.name,
    roomKind: roomMeta?.kind
  };
}

export async function exportEncryptedKeyBackup(
  userId: string,
  passphrase: string
): Promise<string> {
  if (passphrase.trim().length < 6) {
    throw new Error('Passphrase must be at least 6 characters.');
  }
  const keys = await ensureUserIdentityKeys(userId);
  const subtle = getCrypto().subtle;
  const salt = getCrypto().getRandomValues(new Uint8Array(16));
  const iv = getCrypto().getRandomValues(new Uint8Array(12));
  const baseKey = await subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  const wrapKey = await subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );
  const ct = new Uint8Array(
    await subtle.encrypt(
      { name: 'AES-GCM', iv },
      wrapKey,
      new TextEncoder().encode(JSON.stringify(keys))
    )
  );
  return JSON.stringify(
    {
      format: 'luminous-ink-e2ee-backup-v1',
      fingerprint: keys.fingerprint,
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      ct: bytesToBase64(ct)
    },
    null,
    2
  );
}

export async function importEncryptedKeyBackup(
  userId: string,
  backupJson: string,
  passphrase: string
): Promise<StoredIdentityKeys> {
  const parsed = JSON.parse(backupJson) as {
    format?: string;
    salt?: string;
    iv?: string;
    ct?: string;
  };
  if (parsed.format !== 'luminous-ink-e2ee-backup-v1' || !parsed.salt || !parsed.iv || !parsed.ct) {
    throw new Error('Invalid Luminous Ink key backup file.');
  }
  const subtle = getCrypto().subtle;
  const baseKey = await subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  const wrapKey = await subtle.deriveKey(
    { name: 'PBKDF2', salt: base64ToBytes(parsed.salt), iterations: 120000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );
  const decrypted = await subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(parsed.iv) },
    wrapKey,
    base64ToBytes(parsed.ct)
  );
  const keys = JSON.parse(new TextDecoder().decode(decrypted)) as StoredIdentityKeys;
  if (!keys?.publicKeyJwk?.x || !keys?.privateKeyJwk?.d) {
    throw new Error('Backup did not contain valid identity keys.');
  }
  keys.fingerprint = await computePublicKeyFingerprint(keys.publicKeyJwk);
  saveStoredIdentityKeys(userId, keys);
  return keys;
}
