import { CmsBlockRenderer, useCmsPage } from '../components/CmsPageRenderer';

export function AboutPage() {
  const doc = useCmsPage('about');
  const visibleBlocks = doc.blocks.filter((b) => b.visible);

  return (
    <div className="max-w-[1000px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10 lg:py-12 space-y-6">
      {visibleBlocks.map((block, index) => (
        <div
          key={block.id}
          className={
            index === 0 ? 'animate-enter' : index === 1 ? 'animate-enter-1' : 'animate-enter-2'
          }
        >
          <CmsBlockRenderer block={block} />
        </div>
      ))}
    </div>
  );
}
