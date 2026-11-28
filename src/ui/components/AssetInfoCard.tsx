import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import type { Asset } from '../../data/schema';
import { assetRisk } from '../../engine/risk';
import { es } from '../../i18n/es';
import { Button } from './Button';

/** Header, description, protocol and risk of one asset; shared by the modal and the hover card. */
function AssetDetails({ asset, children }: { asset: Asset; children?: ReactNode }) {
  const t = es.assetCard;
  const risk = assetRisk(asset);
  return (
    <>
      <div className="flex items-center gap-5 border-b border-navy-700 px-6 py-4">
        <span aria-hidden="true" className="font-display text-7xl leading-none text-cyan-accent">
          {asset.level}
        </span>
        <div>
          <h2 id="asset-card-title" className="text-4xl leading-tight">
            {asset.name}
          </h2>
          <p className="text-text-muted">
            {es.levelLabel(asset.level)}: {es.levels[asset.level]}
          </p>
        </div>
      </div>
      <div className="px-6 py-5">
        <p className="text-2xl">{asset.description}</p>
        <dl className="mt-5 grid grid-cols-2 gap-4">
          <div>
            <dt className="text-text-muted">{t.protocol}</dt>
            <dd className="text-xl font-bold">{asset.protocol}</dd>
          </div>
          <div>
            <dt className="text-text-muted">{t.risk}</dt>
            <dd>
              <span className="font-display text-4xl text-attack">{risk}</span>
              <span className="block text-text-muted">
                {t.riskFormula(asset.probability, asset.impact, risk)}
              </span>
            </dd>
          </div>
        </dl>
        {children}
      </div>
    </>
  );
}

const cardClass =
  'rounded-md border-2 border-cyan-accent bg-navy-900 shadow-[0_0_60px_-20px_var(--color-cyan-accent)]';

interface AssetInfoCardProps {
  asset: Asset;
  onClose: () => void;
}

/** Modal info card for one asset (touch and keyboard). Tapping outside or pressing Escape closes it. */
export function AssetInfoCard({ asset, onClose }: AssetInfoCardProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-navy-950/80 p-6 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="asset-card-title"
        className={`pop-in w-full max-w-xl ${cardClass}`}
        onClick={(event) => event.stopPropagation()}
      >
        <AssetDetails asset={asset}>
          <div className="mt-6 flex justify-end">
            <Button onClick={onClose} autoFocus>
              {es.assetCard.close}
            </Button>
          </div>
        </AssetDetails>
      </div>
    </div>
  );
}

/** Gap between the hovered asset and its card, and between the card and the window edge (px). */
const GAP = 16;
/** Hover card width when there is room (matches max-w-xl), in px. */
const HOVER_WIDTH = 576;

interface AssetHoverCardProps {
  asset: Asset;
  /** Screen box of the hovered asset; the card is placed beside it, on the side with more room. */
  anchor: DOMRect;
}

/** Non-modal card shown while the mouse is over an asset. It never captures the pointer. */
export function AssetHoverCard({ asset, anchor }: AssetHoverCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState<number | null>(null);

  // Center the card vertically on the asset, kept inside the window once its height is known.
  useLayoutEffect(() => {
    const height = ref.current?.offsetHeight ?? 0;
    const centered = anchor.top + anchor.height / 2 - height / 2;
    setTop(Math.max(GAP, Math.min(centered, window.innerHeight - height - GAP)));
  }, [anchor]);

  const onLeftHalf = anchor.left + anchor.width / 2 < window.innerWidth / 2;
  const room = onLeftHalf ? window.innerWidth - anchor.right : anchor.left;
  const style: CSSProperties = {
    top: top ?? 0,
    visibility: top === null ? 'hidden' : 'visible',
    width: Math.min(HOVER_WIDTH, room - 2 * GAP),
    ...(onLeftHalf
      ? { left: anchor.right + GAP }
      : { right: window.innerWidth - anchor.left + GAP }),
  };

  return (
    <div
      ref={ref}
      role="tooltip"
      style={style}
      className={`pop-in pointer-events-none fixed z-40 ${cardClass}`}
    >
      <AssetDetails asset={asset} />
    </div>
  );
}
