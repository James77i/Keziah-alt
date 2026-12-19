import { CmsBlockRenderer, useCmsPage } from '../components/CmsPageRenderer';

export function DedicationPage() {
  const doc = useCmsPage('dedication');
  const visibleBlocks = doc.blocks.filter((b) => b.visible);

  return (
    <div className="max-w-[920px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10 lg:py-12 space-y-5">
      {visibleBlocks.map((block, index) => (
        <div
          key={block.id}
          className={
            index === 0
              ? 'animate-enter'
              : index === 1
                ? 'animate-enter-1'
                : index === 2
                  ? 'animate-enter-2'
                  : 'animate-enter-3'
          }
        >
          <CmsBlockRenderer block={block} />
        </div>
      ))}
    </div>
  );
}
