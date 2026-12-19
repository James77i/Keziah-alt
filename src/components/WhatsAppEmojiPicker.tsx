import EmojiPicker, {
  Categories,
  EmojiStyle,
  SkinTonePickerLocation,
  Theme
} from 'emoji-picker-react';
import { useTheme } from '../context/ThemeContext';
import { CHAT_COMPOSER_EMOJIS } from '../lib/community';
import { WhatsAppEmoji } from './WhatsAppEmoji';

export function WhatsAppEmojiPicker({
  onSelectEmoji
}: {
  onSelectEmoji: (emoji: string) => void;
}) {
  const { theme } = useTheme();

  return (
    <div className="space-y-2">
      {/* Quick Frequently Used Strip */}
      <div className="flex flex-wrap items-center gap-1">
        {CHAT_COMPOSER_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onSelectEmoji(emoji)}
            aria-label={`Insert ${emoji}`}
            className="w-8 h-8 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.1] inline-flex items-center justify-center cursor-pointer transition-transform hover:scale-110"
          >
            <WhatsAppEmoji emoji={emoji} size={20} />
          </button>
        ))}
      </div>

      {/* Full Apple / WhatsApp-Style Picker */}
      <div className="rounded-lg overflow-hidden">
        <EmojiPicker
          emojiStyle={EmojiStyle.APPLE}
          theme={theme === 'dark' ? Theme.DARK : Theme.LIGHT}
          skinTonePickerLocation={SkinTonePickerLocation.SEARCH}
          lazyLoadEmojis
          width="100%"
          height={310}
          previewConfig={{ showPreview: false }}
          searchPlaceholder="Search emojis..."
          categories={[
            { category: Categories.SUGGESTED, name: 'Frequently Used' },
            { category: Categories.SMILEYS_PEOPLE, name: 'Smileys & People' },
            { category: Categories.ANIMALS_NATURE, name: 'Animals & Nature' },
            { category: Categories.FOOD_DRINK, name: 'Food & Drink' },
            { category: Categories.ACTIVITIES, name: 'Activities' },
            { category: Categories.TRAVEL_PLACES, name: 'Travel & Places' },
            { category: Categories.OBJECTS, name: 'Objects' },
            { category: Categories.SYMBOLS, name: 'Symbols' },
            { category: Categories.FLAGS, name: 'Flags' }
          ]}
          onEmojiClick={(data) => onSelectEmoji(data.emoji)}
        />
      </div>
    </div>
  );
}
