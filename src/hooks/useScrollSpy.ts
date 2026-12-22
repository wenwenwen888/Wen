import { useEffect, useState } from 'react';

/**
 * 监听页面中一组锚点区块的滚动位置，返回当前处于视口阅读带中的章节 ID。
 * 兼容顶部吸顶导航（~110px）与到达页底时自动落定最后一个章节。
 */
export function useScrollSpy(sectionIds: readonly string[], offsetTop = 148): string {
  const key = sectionIds.join('|');
  const [activeId, setActiveId] = useState<string>(() => sectionIds[0] ?? '');

  useEffect(() => {
    const ids = key ? key.split('|').filter(Boolean) : [];
    if (ids.length === 0) {
      setActiveId('');
      return;
    }

    let rafId = 0;

    const computeActive = () => {
      rafId = 0;
      const elements = ids
        .map((id) => document.getElementById(id))
        .filter((el): el is HTMLElement => Boolean(el));

      if (elements.length === 0) return;

      // 滚动到底部附近时，自动高亮最后一个可见章节
      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
      if (nearBottom) {
        setActiveId(elements[elements.length - 1].id);
        return;
      }

      // 找到最后一个顶部已经越过 offsetTop 的章节
      let current = elements[0].id;
      for (const el of elements) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= offsetTop) {
          current = el.id;
        } else {
          break;
        }
      }
      setActiveId(current);
    };

    const schedule = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(computeActive);
      }
    };

    computeActive();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [key, offsetTop]);

  return activeId;
}
