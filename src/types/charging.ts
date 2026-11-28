export type ConnectorFormat = 'CABLE' | 'SOCKET';

export type PowerType = 'AC1' | 'AC2' | 'AC2_SPLIT' | 'AC3' | 'DC';

export type ConnectorType =
  | 'CHADEMO'
  | 'CHAOJI'
  | 'DOMESTIC_A'
  | 'DOMESTIC_B'
  | 'DOMESTIC_C'
  | 'DOMESTIC_D'
  | 'DOMESTIC_E'
  | 'DOMESTIC_F'
  | 'DOMESTIC_G'
  | 'DOMESTIC_H'
  | 'DOMESTIC_I'
  | 'DOMESTIC_J'
  | 'DOMESTIC_K'
  | 'DOMESTIC_L'
  | 'DOMESTIC_M'
  | 'DOMESTIC_N'
  | 'DOMESTIC_O'
  | 'GBT_AC'
  | 'GBT_DC'
  | 'IEC_60309_2_SINGLE_16'
  | 'IEC_60309_2_THREE_16'
  | 'IEC_60309_2_THREE_32'
  | 'IEC_60309_2_THREE_64'
  | 'IEC_62196_T1'
  | 'IEC_62196_T1_COMBO'
  | 'IEC_62196_T2'
  | 'IEC_62196_T2_COMBO'
  | 'IEC_62196_T3A'
  | 'IEC_62196_T3C'
  | 'NEMA_5_20'
  | 'NEMA_6_30'
  | 'NEMA_6_50'
  | 'NEMA_10_30'
  | 'NEMA_10_50'
  | 'NEMA_14_30'
  | 'NEMA_14_50'
  | 'PANTOGRAPH_BOTTOM_UP'
  | 'PANTOGRAPH_TOP_DOWN'
  | 'TESLA_R'
  | 'TESLA_S'
  | (string & {});

export interface Availability {
  available: number;
  total: number;
  connector_format: ConnectorFormat;
  connector_type: ConnectorType;
  /** Returned in Watts by live DOT-NL payloads (despite OpenAPI wording). */
  power_max: number;
  power_type: PowerType;
  tariff_ids?: string[] | null;
}

export interface ChargePointProperties {
  address: string;
  availabilities: Availability[] | null;
  last_updated: string;
  operator_name?: string | null;
  owner_name?: string | null;
  suboperator_name?: string | null;
  cpo_id: string;
  country?: string | null;
}

export interface ChargePointFeature {
  type: 'Feature';
  id: string;
  geometry: {
    type: 'Point';
    coordinates: [longitude: number, latitude: number];
  };
  properties: ChargePointProperties;
}

export interface ChargePointFeatureCollection {
  type: 'FeatureCollection';
  features: ChargePointFeature[];
}

export type ConnectorFilter = 'ALL' | 'TYPE2' | 'CCS' | 'CHADEMO';

export interface FilterState {
  onlyAvailable: boolean;
  fastOnly: boolean;
  connectorType: ConnectorFilter;
}

export type StationAvailabilityStatus = 'available' | 'occupied' | 'unknown';

export interface StationSummary {
  id: string;
  lon: number;
  lat: number;
  address: string;
  operatorLabel: string;
  availableCount: number;
  totalCount: number;
  maxPowerKw: number;
  hasFastDc: boolean;
  status: StationAvailabilityStatus;
  matchesFilter: boolean;
  matchingAvailabilities: Availability[];
  lastUpdated: string;
  feature: ChargePointFeature;
}

/** [lon, lat, locationCount, connectorCount, fastDcCount, expansionZoom] */
export type ClusterTuple = [number, number, number, number, number, number];

export interface ClusterPoint {
  lon: number;
  lat: number;
  locationCount: number;
  connectorCount: number;
  fastDcCount: number;
  expansionZoom: number;
}

export interface ClusterMeta {
  generatedAt: string;
  sourceUrl: string;
  totalLocations: number;
  totalConnectors: number;
  fastDcLocations: number;
  minZoom: number;
  maxZoom: number;
  liveMinZoom: number;
}

export type ThemePreference = 'auto' | 'light' | 'dark';
