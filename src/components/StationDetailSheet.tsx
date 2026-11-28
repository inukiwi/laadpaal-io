import { M3eBottomSheet } from '@m3e/react/bottom-sheet';
import { M3eButton } from '@m3e/react/button';
import { M3eCard } from '@m3e/react/card';
import { M3eDivider } from '@m3e/react/divider';
import { M3eHeading } from '@m3e/react/heading';
import { M3eIconButton } from '@m3e/react/icon-button';
import { M3eList, M3eListItem } from '@m3e/react/list';
import { useEffect, useState } from 'react';
import { AppIcon } from '../icons.tsx';
import {
  formatAvailabilityHeadlineNl,
  formatConnectorLabelNl,
  formatPowerKwNl,
  formatPowerTypeNl,
  formatRelativeTimeNl,
  normalizePowerKw,
} from '../lib/chargingStation.ts';
import type { StationSummary } from '../types/charging.ts';

interface StationDetailSheetProps {
  station: StationSummary | null;
  onClose: () => void;
  onRefresh: () => void;
}

function useIsCompactViewport(): boolean {
  const [compact, setCompact] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  );

  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const onChange = () => setCompact(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return compact;
}

function StationDetailBody({
  station,
  onRefresh,
}: {
  station: StationSummary;
  onRefresh: () => void;
}) {
  const allAvailabilities = station.feature.properties.availabilities ?? [];
  const headline = formatAvailabilityHeadlineNl(station);
  const updatedLabel = formatRelativeTimeNl(station.lastUpdated);
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${station.lat},${station.lon}&travelmode=driving`;

  return (
    <>
      <div
        className={`detail-availability-banner detail-availability-banner--${station.status}`}
      >
        <div>
          <div className="detail-availability-title">{headline}</div>
          <div className="detail-meta-row">
            <AppIcon name="schedule" />
            <span>Bijgewerkt {updatedLabel}</span>
          </div>
        </div>
        {station.maxPowerKw > 0 && (
          <div className="detail-availability-title">
            {formatPowerKwNl(station.maxPowerKw)}
          </div>
        )}
      </div>

      {allAvailabilities.length > 0 ? (
        <M3eList>
          {allAvailabilities.map((item, idx) => {
            const kw = normalizePowerKw(item.power_max);
            const isAvailable = item.available > 0;
            return (
              <M3eListItem
                key={`${item.connector_type}-${item.connector_format}-${item.power_max}-${idx}`}
              >
                <AppIcon
                  name={kw >= 50 ? 'bolt' : 'ev_station'}
                  slot="leading"
                />
                {formatConnectorLabelNl(
                  item.connector_type,
                  item.connector_format,
                )}
                <span slot="supporting-text">
                  {formatPowerKwNl(kw)} • {formatPowerTypeNl(item.power_type)}
                </span>
                <span
                  slot="trailing"
                  className={`connector-badge ${isAvailable
                      ? 'connector-badge--available'
                      : 'connector-badge--occupied'
                    }`}
                >
                  {item.available}/{item.total} vrij
                </span>
              </M3eListItem>
            );
          })}
        </M3eList>
      ) : (
        <p className="detail-subtitle">
          Deze aanbieder geeft momenteel geen live aansluitingsdetails door via
          NDW DOT-NL.
        </p>
      )}

      <M3eDivider />

      <div className="detail-actions" style={{ marginTop: 12 }}>
        <M3eButton
          variant="filled"
          href={directionsUrl}
          target="_blank"
          rel="noreferrer"
        >
          <AppIcon name="directions" slot="icon" />
          Navigeer
        </M3eButton>
        <M3eButton variant="tonal" onClick={onRefresh}>
          <AppIcon name="refresh" slot="icon" />
          Vernieuw
        </M3eButton>
      </div>
    </>
  );
}

export function StationDetailSheet({
  station,
  onClose,
  onRefresh,
}: StationDetailSheetProps) {
  const isCompact = useIsCompactViewport();

  if (!station) return null;

  if (isCompact) {
    return (
      <M3eBottomSheet
        open
        handle
        hideable
        handleLabel="Sleep om paneel aan te passen of te sluiten"
        detents={['fit', 'half', 'full']}
        onClosed={onClose}
      >
        <div slot="header" className="detail-header">
          <div>
            <M3eHeading variant="title" size="large" level={2}>
              {station.address}
            </M3eHeading>
            <p className="detail-subtitle">{station.operatorLabel}</p>
          </div>
          <M3eIconButton aria-label="Sluiten" onClick={onClose}>
            <AppIcon name="close" />
          </M3eIconButton>
        </div>

        <StationDetailBody station={station} onRefresh={onRefresh} />
      </M3eBottomSheet>
    );
  }

  return (
    <aside
      className="station-side-panel"
      aria-label={`Details voor ${station.address}`}
    >
      <M3eCard variant="elevated">
        <div slot="header" className="detail-header">
          <div>
            <M3eHeading variant="title" size="large" level={2}>
              {station.address}
            </M3eHeading>
            <p className="detail-subtitle">{station.operatorLabel}</p>
          </div>
          <M3eIconButton aria-label="Sluiten" onClick={onClose}>
            <AppIcon name="close" />
          </M3eIconButton>
        </div>

        <div slot="content">
          <StationDetailBody station={station} onRefresh={onRefresh} />
        </div>
      </M3eCard>
    </aside>
  );
}
