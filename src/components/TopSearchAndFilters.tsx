import { M3eCard } from '@m3e/react/card';
import { M3eFilterChip, M3eFilterChipSet } from '@m3e/react/chips';
import { M3eIconButton } from '@m3e/react/icon-button';
import { M3eList, M3eListItem } from '@m3e/react/list';
import { M3eSearchBar } from '@m3e/react/search';
import { useEffect, useRef, useState } from 'react';
import { AppIcon } from '../icons.tsx';
import {
  type GeocoderLocation,
  type GeocoderSuggestion,
  lookupDutchLocation,
  suggestDutchLocations,
} from '../lib/pdokGeocoder.ts';
import type {
  ConnectorFilter,
  FilterState,
  ThemePreference,
} from '../types/charging.ts';

interface TopSearchAndFiltersProps {
  filters: FilterState;
  onFiltersChange: (next: FilterState) => void;
  themePreference: ThemePreference;
  onCycleTheme: () => void;
  infoOpen: boolean;
  onToggleInfo: () => void;
  onSelectLocation: (location: GeocoderLocation) => void;
  isLiveMode: boolean;
}

const THEME_LABELS: Record<ThemePreference, { icon: 'brightness_auto' | 'light_mode' | 'dark_mode'; label: string }> = {
  auto: { icon: 'brightness_auto', label: 'Thema: automatisch (klik voor licht)' },
  light: { icon: 'light_mode', label: 'Thema: licht (klik voor donker)' },
  dark: { icon: 'dark_mode', label: 'Thema: donker (klik voor automatisch)' },
};

export function TopSearchAndFilters({
  filters,
  onFiltersChange,
  themePreference,
  onCycleTheme,
  infoOpen,
  onToggleInfo,
  onSelectLocation,
  isLiveMode,
}: TopSearchAndFiltersProps) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<GeocoderSuggestion[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const rowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const header = headerRef.current;
    const row = rowRef.current;
    const shell = header?.closest<HTMLElement>('.app-shell');
    if (!header || !row || !shell) return;

    const updateOffset = () => {
      const target = isLiveMode ? header : row;
      const shellRect = shell.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const bottom = Math.round(targetRect.bottom - shellRect.top);
      if (bottom > 0) {
        shell.style.setProperty('--overlay-top-bottom', `${bottom}px`);
      }
    };

    updateOffset();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateOffset);
    observer.observe(header);
    observer.observe(row);
    return () => observer.disconnect();
  }, [isLiveMode]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setDropdownOpen(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const results = await suggestDutchLocations(trimmed, controller.signal);
        if (!controller.signal.aborted) {
          setSuggestions(results);
          setDropdownOpen(results.length > 0);
        }
      } catch {
        // Ignore aborted or transient geocoder failures
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [query]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  const handleChooseSuggestion = async (suggestion: GeocoderSuggestion) => {
    setQuery(suggestion.label);
    setDropdownOpen(false);
    const location = await lookupDutchLocation(suggestion.id);
    if (location) {
      onSelectLocation(location);
    }
  };

  const toggleConnector = (target: Exclude<ConnectorFilter, 'ALL'>) => {
    onFiltersChange({
      ...filters,
      connectorType: filters.connectorType === target ? 'ALL' : target,
    });
  };

  const themeMeta = THEME_LABELS[themePreference];

  return (
    <header className="overlay-top" ref={headerRef}>
      <div className="overlay-top__row" ref={rowRef}>
        <div className="search-container" ref={containerRef}>
          <M3eSearchBar
            clearable
            clearLabel="Zoekopdracht wissen"
            onClear={() => {
              setQuery('');
              setSuggestions([]);
              setDropdownOpen(false);
            }}
          >
            <AppIcon name="search" slot="leading" />
            <input
              slot="input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => {
                if (suggestions.length > 0) setDropdownOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && suggestions.length > 0) {
                  e.preventDefault();
                  void handleChooseSuggestion(suggestions[0]);
                } else if (e.key === 'Escape') {
                  setDropdownOpen(false);
                }
              }}
              placeholder="Zoek stad, straat of postcode in Nederland..."
              aria-label="Zoek een locatie in Nederland"
              autoComplete="off"
            />
          </M3eSearchBar>

          {dropdownOpen && suggestions.length > 0 && (
            <div className="search-suggestions">
              <M3eCard variant="elevated">
                <M3eList>
                  {suggestions.map((item) => (
                    <M3eListItem
                      key={item.id}
                      className="search-suggestion-item"
                      role="option"
                      tabIndex={0}
                      onClick={() => void handleChooseSuggestion(item)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          void handleChooseSuggestion(item);
                        }
                      }}
                    >
                      <AppIcon name="location_on" slot="leading" />
                      {item.label}
                    </M3eListItem>
                  ))}
                </M3eList>
              </M3eCard>
            </div>
          )}
        </div>

        <M3eIconButton
          variant="filled"
          shape="rounded"
          aria-label={themeMeta.label}
          title={themeMeta.label}
          onClick={onCycleTheme}
        >
          <AppIcon name={themeMeta.icon} />
        </M3eIconButton>

        <M3eIconButton
          variant="filled"
          shape="rounded"
          aria-label={infoOpen ? 'Informatiepaneel sluiten' : 'Over Laadpaal.io'}
          aria-expanded={infoOpen}
          title="Over Laadpaal.io"
          onClick={onToggleInfo}
        >
          <AppIcon name="info" filled={infoOpen} />
        </M3eIconButton>
      </div>

      <div
        className={`filter-strip${isLiveMode ? ' filter-strip--visible' : ' filter-strip--hidden'}`}
        aria-hidden={!isLiveMode}
        inert={!isLiveMode}
      >
        <M3eFilterChipSet multi aria-label="Filter laadpalen">
          <M3eFilterChip
            variant="elevated"
            selected={filters.onlyAvailable}
            onClick={() =>
              onFiltersChange({
                ...filters,
                onlyAvailable: !filters.onlyAvailable,
              })
            }
          >
            <AppIcon name="ev_station" slot="icon" />
            Alleen beschikbaar
          </M3eFilterChip>

          <M3eFilterChip
            variant="elevated"
            selected={filters.fastOnly}
            onClick={() =>
              onFiltersChange({
                ...filters,
                fastOnly: !filters.fastOnly,
              })
            }
          >
            <AppIcon name="bolt" slot="icon" />
            Snelladen (≥50 kW)
          </M3eFilterChip>

          <M3eFilterChip
            variant="elevated"
            selected={filters.connectorType === 'TYPE2'}
            onClick={() => toggleConnector('TYPE2')}
          >
            <AppIcon name="power" slot="icon" />
            Type 2
          </M3eFilterChip>

          <M3eFilterChip
            variant="elevated"
            selected={filters.connectorType === 'CCS'}
            onClick={() => toggleConnector('CCS')}
          >
            <AppIcon name="electrical_services" slot="icon" />
            CCS2
          </M3eFilterChip>

          <M3eFilterChip
            variant="elevated"
            selected={filters.connectorType === 'CHADEMO'}
            onClick={() => toggleConnector('CHADEMO')}
          >
            CHAdeMO
          </M3eFilterChip>
        </M3eFilterChipSet>
      </div>
    </header>
  );
}
