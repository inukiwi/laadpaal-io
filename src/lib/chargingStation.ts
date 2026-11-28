import type {
  Availability,
  ChargePointFeature,
  ConnectorFilter,
  ConnectorFormat,
  ConnectorType,
  FilterState,
  PowerType,
  StationAvailabilityStatus,
  StationSummary,
} from '../types/charging.ts';

export const DEFAULT_FILTERS: FilterState = {
  onlyAvailable: false,
  fastOnly: false,
  connectorType: 'ALL',
};

/**
 * Normalizes `power_max` to kilowatts (kW).
 * Live DOT-NL payloads return Watts (e.g. 11040.0 for 11 kW, 3680.0 for 3.7 kW)
 * even though the OpenAPI specification mentions kW. Values > 500 are treated as Watts.
 */
export function normalizePowerKw(powerMax: number): number {
  if (!Number.isFinite(powerMax) || powerMax <= 0) return 0;
  const kw = powerMax > 500 ? powerMax / 1000 : powerMax;
  if (kw < 10) {
    return Math.round(kw * 10) / 10;
  }
  return Math.round(kw);
}

export function isFastChargerAvailability(availability: Availability): boolean {
  return normalizePowerKw(availability.power_max) >= 50;
}

export function matchesConnectorFilter(
  availability: Availability,
  connectorFilter: ConnectorFilter,
): boolean {
  switch (connectorFilter) {
    case 'ALL':
      return true;
    case 'TYPE2':
      return availability.connector_type === 'IEC_62196_T2';
    case 'CCS':
      return (
        availability.connector_type === 'IEC_62196_T2_COMBO' ||
        availability.connector_type === 'IEC_62196_T1_COMBO'
      );
    case 'CHADEMO':
      return availability.connector_type === 'CHADEMO';
  }
}

export function resolveOperatorLabel(feature: ChargePointFeature): string {
  const { operator_name, suboperator_name, owner_name, cpo_id } = feature.properties;
  return (
    operator_name?.trim() ||
    suboperator_name?.trim() ||
    owner_name?.trim() ||
    cpo_id ||
    'Onbekende aanbieder'
  );
}

/**
 * Derives display and filter metadata for a single DOT-NL charging station feature.
 */
export function summarizeChargingStation(
  feature: ChargePointFeature,
  filters: FilterState = DEFAULT_FILTERS,
): StationSummary {
  const [lon, lat] = feature.geometry.coordinates;
  const rawAvailabilities = feature.properties.availabilities;
  const hasKnownAvailability =
    Array.isArray(rawAvailabilities) && rawAvailabilities.length > 0;

  const matchingAvailabilities = hasKnownAvailability
    ? rawAvailabilities.filter((item) => {
        if (filters.fastOnly && !isFastChargerAvailability(item)) {
          return false;
        }
        if (!matchesConnectorFilter(item, filters.connectorType)) {
          return false;
        }
        return true;
      })
    : [];

  let availableCount = 0;
  let totalCount = 0;
  let maxPowerKw = 0;
  let hasFastDc = false;

  for (const item of matchingAvailabilities) {
    availableCount += Math.max(0, item.available);
    totalCount += Math.max(0, item.total);
    const kw = normalizePowerKw(item.power_max);
    if (kw > maxPowerKw) maxPowerKw = kw;
    if (kw >= 50) hasFastDc = true;
  }

  let status: StationAvailabilityStatus;
  if (!hasKnownAvailability) {
    status = 'unknown';
  } else if (availableCount > 0) {
    status = 'available';
  } else if (totalCount > 0) {
    status = 'occupied';
  } else {
    status = 'unknown';
  }

  const hasTypeOrSpeedFilter =
    filters.fastOnly || filters.connectorType !== 'ALL';

  let matchesFilter = true;
  if (hasTypeOrSpeedFilter && matchingAvailabilities.length === 0) {
    matchesFilter = false;
  }
  if (filters.onlyAvailable && availableCount <= 0) {
    matchesFilter = false;
  }

  return {
    id: feature.id,
    lon,
    lat,
    address: feature.properties.address?.trim() || 'Onbekend adres',
    operatorLabel: resolveOperatorLabel(feature),
    availableCount,
    totalCount,
    maxPowerKw,
    hasFastDc,
    status,
    matchesFilter,
    matchingAvailabilities,
    lastUpdated: feature.properties.last_updated,
    feature,
  };
}

export function formatConnectorTypeNl(type: ConnectorType): string {
  switch (type) {
    case 'IEC_62196_T2':
      return 'Type 2';
    case 'IEC_62196_T2_COMBO':
      return 'CCS2';
    case 'IEC_62196_T1':
      return 'Type 1';
    case 'IEC_62196_T1_COMBO':
      return 'CCS1';
    case 'CHADEMO':
      return 'CHAdeMO';
    case 'CHAOJI':
      return 'ChaoJi';
    case 'TESLA_S':
    case 'TESLA_R':
      return 'Tesla';
    case 'DOMESTIC_F':
      return 'Schuko (230V)';
    case 'IEC_60309_2_SINGLE_16':
    case 'IEC_60309_2_THREE_16':
    case 'IEC_60309_2_THREE_32':
    case 'IEC_60309_2_THREE_64':
      return 'CEE-stekker';
    default:
      return type.replaceAll('_', ' ');
  }
}

export function formatConnectorFormatNl(format: ConnectorFormat): string {
  return format === 'CABLE' ? 'Vaste kabel' : 'Stekkerdoos';
}

export function formatConnectorLabelNl(
  type: ConnectorType,
  format: ConnectorFormat,
): string {
  return `${formatConnectorTypeNl(type)} (${formatConnectorFormatNl(format)})`;
}

export function formatPowerTypeNl(powerType: PowerType): string {
  switch (powerType) {
    case 'AC1':
      return 'AC 1-fase';
    case 'AC2':
    case 'AC2_SPLIT':
      return 'AC 2-fase';
    case 'AC3':
      return 'AC 3-fase';
    case 'DC':
      return 'DC snelladen';
  }
}

export function formatPowerKwNl(kw: number): string {
  if (kw <= 0) return 'Onbekend vermogen';
  const formatted = new Intl.NumberFormat('nl-NL', {
    maximumFractionDigits: kw < 10 ? 1 : 0,
  }).format(kw);
  return `${formatted} kW`;
}

export function formatAvailabilityHeadlineNl(summary: StationSummary): string {
  if (summary.status === 'unknown') {
    return 'Beschikbaarheid onbekend';
  }
  if (summary.availableCount === 0) {
    return summary.totalCount === 1
      ? 'Aansluiting bezet'
      : `Alle ${summary.totalCount} aansluitingen bezet`;
  }
  if (summary.totalCount === 1) {
    return '1 van 1 aansluiting vrij';
  }
  return `${summary.availableCount} van ${summary.totalCount} aansluitingen vrij`;
}

export function formatRelativeTimeNl(isoDate: string, nowMs = Date.now()): string {
  const parsedMs = Date.parse(isoDate);
  if (!Number.isFinite(parsedMs)) return 'Onbekend';

  const diffSeconds = Math.round((parsedMs - nowMs) / 1000);
  const absSeconds = Math.abs(diffSeconds);

  if (absSeconds < 45) return 'zojuist';

  const rtf = new Intl.RelativeTimeFormat('nl-NL', { numeric: 'auto' });
  if (absSeconds < 3600) {
    return rtf.format(Math.round(diffSeconds / 60), 'minute');
  }
  if (absSeconds < 86_400) {
    return rtf.format(Math.round(diffSeconds / 3600), 'hour');
  }
  return rtf.format(Math.round(diffSeconds / 86_400), 'day');
}

export function formatCompactCountNl(count: number): string {
  if (count >= 10_000) {
    return `${Math.round(count / 1000)}k`;
  }
  if (count >= 1_000) {
    const k = (count / 1000).toFixed(1).replace('.', ',');
    return `${k.endsWith(',0') ? k.slice(0, -2) : k}k`;
  }
  return String(count);
}
