import React, { useMemo, useState } from 'react';
import { emojiByUnified } from 'emoji-picker-react';

const APPLE_EMOJI_BASE = 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@16.0.0/img/apple/64';

const EMOJI_TOKEN_REGEX =
  /([0-9#*]\uFE0F?\u20E3|[\u{1F1E6}-\u{1F1FF}]{2}|\p{Extended_Pictographic}(?:\uFE0F|\uFE0E|[\u{1F3FB}-\u{1F3FF}])?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\uFE0E|[\u{1F3FB}-\u{1F3FF}])?)*)/gu;

function emojiToUnifiedHex(emoji: string): string {
  return Array.from(emoji)
    .map((cp) => (cp.codePointAt(0) ?? 0).toString(16).toLowerCase())
    .filter((hex) => hex !== '0')
    .join('-');
}

function resolveAppleUnified(emoji: string): string | null {
  const trimmed = emoji.trim();
  if (!trimmed) return null;

  const full = emojiToUnifiedHex(trimmed);
  const withoutFe0f = full.replace(/-fe0f/g, '');
  const withFe0fFirst = full.includes('-') ? full : `${full}-fe0f`;

  const candidates = Array.from(new Set([full, withoutFe0f, withFe0fFirst]));
  for (const cand of candidates) {
    const entry = emojiByUnified(cand);
    if (entry) {
      if (entry.v && entry.v.includes(cand)) return cand;
      return entry.u || cand;
    }
  }
  return null;
}

function getAppleEmojiUrl(emoji: string): string | null {
  const unified = resolveAppleUnified(emoji);
  if (!unified) return null;
  return `${APPLE_EMOJI_BASE}/${unified}.png`;
}

export function WhatsAppEmoji({
  emoji,
  size = 18,
  className = ''
}: {
  emoji: string;
  size?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const url = useMemo(() => getAppleEmojiUrl(emoji), [emoji]);

  if (!url || failed) {
    return (
      <span
        className={`inline-block leading-none select-text ${className}`}
        style={{ fontSize: `${size}px` }}
      >
        {emoji}
      </span>
    );
  }

  return (
    <img
      src={url}
      alt={emoji}
      width={size}
      height={size}
      draggable={false}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`inline-block align-[-0.2em] object-contain shrink-0 select-none ${className}`}
      style={{ width: `${size}px`, height: `${size}px` }}
    />
  );
}

export function EmojiText({
  text,
  emojiSize = 18,
  jumboSingleEmoji = false
}: {
  text: string;
  emojiSize?: number;
  jumboSingleEmoji?: boolean;
}) {
  const parsed = useMemo(() => {
    const parts: Array<{ type: 'text' | 'emoji'; value: string }> = [];
    let lastIndex = 0;
    let emojiCount = 0;
    let hasNonWhitespaceText = false;

    const tokenRegex = new RegExp(EMOJI_TOKEN_REGEX.source, 'gu');
    let match: RegExpExecArray | null;
    while ((match = tokenRegex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        const chunk = text.slice(lastIndex, match.index);
        if (chunk.trim().length > 0) hasNonWhitespaceText = true;
        parts.push({ type: 'text', value: chunk });
      }
      parts.push({ type: 'emoji', value: match[0] });
      emojiCount += 1;
      lastIndex = tokenRegex.lastIndex;
    }

    if (lastIndex < text.length) {
      const tail = text.slice(lastIndex);
      if (tail.trim().length > 0) hasNonWhitespaceText = true;
      parts.push({ type: 'text', value: tail });
    }

    const isJumbo =
      jumboSingleEmoji && !hasNonWhitespaceText && emojiCount > 0 && emojiCount <= 3;

    return { parts, isJumbo };
  }, [text, jumboSingleEmoji]);

  if (parsed.parts.length === 0) {
    return <>{text}</>;
  }

  const effectiveSize = parsed.isJumbo ? 28 : emojiSize;

  return (
    <>
      {parsed.parts.map((part, idx) =>
        part.type === 'emoji' ? (
          <WhatsAppEmoji
            key={`${idx}-${part.value}`}
            emoji={part.value}
            size={effectiveSize}
            className="mx-[0.5px]"
          />
        ) : (
          <React.Fragment key={idx}>{part.value}</React.Fragment>
        )
      )}
    </>
  );
}
