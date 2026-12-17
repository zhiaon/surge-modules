import { useEffect } from 'react';
import { Eye } from 'lucide-react';
import { useI18n } from '@/i18n';

/**
 * Site-wide visit counter in the footer, filled by busuanzi (不蒜子) — the same
 * counter the reference site uses. The script reads the two element ids when
 * its JSONP answer arrives and switches the container from hidden to inline.
 *
 * Loaded lazily from the footer so it never delays the first paint, and only
 * once per document. If the service is unreachable the line simply stays
 * hidden instead of showing a fake number.
 */

const SCRIPT_SRC = 'https://busuanzi.ibruce.info/busuanzi/2.3/busuanzi.pure.mini.js';

let loading: Promise<void> | null = null;

function loadBusuanzi(): Promise<void> {
  if (loading) return loading;
  loading = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-busuanzi]');
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.setAttribute('data-busuanzi', 'true');
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('busuanzi failed to load'));
    };
    document.head.append(script);
  });
  return loading;
}

export function VisitCounter() {
  const { t } = useI18n();
  const [before, after] = t('本站总访问量 {n} 次').split('{n}');

  useEffect(() => {
    void loadBusuanzi().catch(() => {
      /* script blocked or offline: the line stays hidden */
    });
  }, []);

  return (
    <p className="tabular-nums">
      <span id="busuanzi_container_site_pv" style={{ display: 'none' }}>
        <Eye
          className="mr-1 inline size-3 align-[-2px]"
          strokeWidth={1.8}
          aria-hidden="true"
        />
        {before}
        <span id="busuanzi_value_site_pv" className="tabular-nums" />
        {after}
      </span>
    </p>
  );
}
