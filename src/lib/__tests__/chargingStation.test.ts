import { describe, expect, it } from 'vitest';
import type { ChargePointFeature } from '../../types/charging.ts';
import {
  formatAvailabilityHeadlineNl,
  formatCompactCountNl,
  formatConnectorLabelNl,
  normalizePowerKw,
  summarizeChargingStation,
} from '../chargingStation.ts';

function makeFeature(
  availabilities: ChargePointFeature['properties']['availabilities'],
): ChargePointFeature {
  return {
    type: 'Feature',
    id: 'NL-TEST-1',
    geometry: { type: 'Point', coordinates: [5.12, 52.09] },
    properties: {
      address: 'Janskerkhof 13',
      cpo_id: 'TCB',
      operator_name: 'TotalEnergies',
      last_updated: '2026-11-28T10:00:00Z',
      availabilities,
    },
  };
}

describe('chargingStation helpers', () => {
  it('normalizes Watts and kW values accurately', () => {
    expect(normalizePowerKw(3680)).toBe(3.7);
    expect(normalizePowerKw(11040)).toBe(11);
    expect(normalizePowerKw(22000)).toBe(22);
    expect(normalizePowerKw(175000)).toBe(175);
    expect(normalizePowerKw(50)).toBe(50);
    expect(normalizePowerKw(0)).toBe(0);
  });

  it('summarizes available, occupied, and unknown stations accurately', () => {
    const availableStation = summarizeChargingStation(
      makeFeature([
        {
          available: 2,
          total: 4,
          connector_format: 'SOCKET',
          connector_type: 'IEC_62196_T2',
          power_max: 11040,
          power_type: 'AC3',
        },
        {
          available: 1,
          total: 2,
          connector_format: 'CABLE',
          connector_type: 'IEC_62196_T2_COMBO',
          power_max: 150000,
          power_type: 'DC',
        },
      ]),
    );

    expect(availableStation.status).toBe('available');
    expect(availableStation.availableCount).toBe(3);
    expect(availableStation.totalCount).toBe(6);
    expect(availableStation.maxPowerKw).toBe(150);
    expect(availableStation.hasFastDc).toBe(true);
    expect(formatAvailabilityHeadlineNl(availableStation)).toBe(
      '3 van 6 aansluitingen vrij',
    );

    const occupiedStation = summarizeChargingStation(
      makeFeature([
        {
          available: 0,
          total: 2,
          connector_format: 'SOCKET',
          connector_type: 'IEC_62196_T2',
          power_max: 11000,
          power_type: 'AC3',
        },
      ]),
    );
    expect(occupiedStation.status).toBe('occupied');
    expect(formatAvailabilityHeadlineNl(occupiedStation)).toBe(
      'Alle 2 aansluitingen bezet',
    );

    const unknownStation = summarizeChargingStation(makeFeature(null));
    expect(unknownStation.status).toBe('unknown');
    expect(formatAvailabilityHeadlineNl(unknownStation)).toBe(
      'Beschikbaarheid onbekend',
    );
  });

  it('applies onlyAvailable, fastOnly, and connectorType filters', () => {
    const feature = makeFeature([
      {
        available: 2,
        total: 2,
        connector_format: 'SOCKET',
        connector_type: 'IEC_62196_T2',
        power_max: 11000,
        power_type: 'AC3',
      },
      {
        available: 0,
        total: 1,
        connector_format: 'CABLE',
        connector_type: 'IEC_62196_T2_COMBO',
        power_max: 175000,
        power_type: 'DC',
      },
    ]);

    const ccsAll = summarizeChargingStation(feature, {
      onlyAvailable: false,
      fastOnly: true,
      connectorType: 'CCS',
    });
    expect(ccsAll.matchesFilter).toBe(true);
    expect(ccsAll.availableCount).toBe(0);
    expect(ccsAll.totalCount).toBe(1);

    const ccsAvailableOnly = summarizeChargingStation(feature, {
      onlyAvailable: true,
      fastOnly: true,
      connectorType: 'CCS',
    });
    expect(ccsAvailableOnly.matchesFilter).toBe(false);
  });

  it('formats Dutch connector labels and compact counts', () => {
    expect(formatConnectorLabelNl('IEC_62196_T2', 'SOCKET')).toBe(
      'Type 2 (Stekkerdoos)',
    );
    expect(formatConnectorLabelNl('IEC_62196_T2_COMBO', 'CABLE')).toBe(
      'CCS2 (Vaste kabel)',
    );
    expect(formatCompactCountNl(48)).toBe('48');
    expect(formatCompactCountNl(1420)).toBe('1,4k');
    expect(formatCompactCountNl(2000)).toBe('2k');
    expect(formatCompactCountNl(12400)).toBe('12k');
  });
});
