import { useCallback, useState } from 'react';
import type { SubstationData } from '../../data/schema';
import { es } from '../../i18n/es';
import { AssetHoverCard, AssetInfoCard } from '../components/AssetInfoCard';
import { Button } from '../components/Button';
import { ScreenLayout } from '../components/ScreenLayout';
import { SubstationMap } from '../components/SubstationMap';

interface MapScreenProps {
  data: SubstationData;
  onNext: () => void;
}

export function MapScreen({ data, onNext }: MapScreenProps) {
  const [openAssetId, setOpenAssetId] = useState<string | null>(null);
  const openAsset = data.assets.find((asset) => asset.id === openAssetId);
  const close = useCallback(() => setOpenAssetId(null), []);
  const [hover, setHover] = useState<{ assetId: string; anchor: DOMRect } | null>(null);
  const hoverAsset = data.assets.find((asset) => asset.id === hover?.assetId);
  const onHover = useCallback((assetId: string | null, anchor?: DOMRect) => {
    setHover(assetId && anchor ? { assetId, anchor } : null);
  }, []);

  return (
    <ScreenLayout
      title={es.map.title}
      hint={es.map.hint}
      step={0}
      footer={<Button onClick={onNext}>{es.map.next}</Button>}
    >
      <SubstationMap data={data} onAssetTap={setOpenAssetId} onAssetHover={onHover} />
      {hover && hoverAsset && !openAsset && (
        <AssetHoverCard asset={hoverAsset} anchor={hover.anchor} />
      )}
      {openAsset && <AssetInfoCard asset={openAsset} onClose={close} />}
    </ScreenLayout>
  );
}
