import { useCallback, useEffect, useRef, useState } from 'react';
import { isPointInNetherlandsEnvelope } from '../../shared/nlBoundary.ts';
import {
  FOLLOW_MIN_MOVE_METERS,
  type UserLocationFix,
  type UserLocationMode,
  calculateDistanceMeters,
  formatGeolocationErrorNl,
  loadShowLocationPreference,
  saveShowLocationPreference,
} from './userLocation.ts';

export interface UseUserLocationOptions {
  onCenter: (
    lat: number,
    lon: number,
    options: { minZoom?: number; duration: number },
  ) => void;
  onNotify: (message: string) => void;
}

export interface UseUserLocationResult {
  location: UserLocationFix | null;
  mode: UserLocationMode;
  isLocatingManually: boolean;
  handleLocateClick: () => void;
  handleUserCameraMove: () => void;
}

const WATCH_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  maximumAge: 15_000,
  timeout: 15_000,
};

/**
 * Manages live browser geolocation (`watchPosition`) state, persistence,
 * Netherlands boundary checks, and follow-mode camera behavior.
 */
export function useUserLocation({
  onCenter,
  onNotify,
}: UseUserLocationOptions): UseUserLocationResult {
  const [location, setLocation] = useState<UserLocationFix | null>(null);
  const [mode, setMode] = useState<UserLocationMode>('off');
  const [isLocatingManually, setIsLocatingManually] = useState(false);

  const callbacksRef = useRef({ onCenter, onNotify });
  callbacksRef.current = { onCenter, onNotify };

  const watchIdRef = useRef<number | null>(null);
  const sessionIdRef = useRef(0);
  const modeRef = useRef<UserLocationMode>('off');
  const locationRef = useRef<UserLocationFix | null>(null);
  const shouldCenterOnFixRef = useRef(false);
  const userInitiatedRef = useRef(false);
  const hasFixRef = useRef(false);
  const lastFollowCenterRef = useRef<{ lat: number; lon: number } | null>(null);

  const updateMode = useCallback((nextMode: UserLocationMode) => {
    modeRef.current = nextMode;
    setMode(nextMode);
  }, []);

  const updateLocation = useCallback((nextLocation: UserLocationFix | null) => {
    locationRef.current = nextLocation;
    setLocation(nextLocation);
  }, []);

  const stopWatching = useCallback(() => {
    sessionIdRef.current += 1;
    if (
      watchIdRef.current !== null &&
      typeof navigator !== 'undefined' &&
      'geolocation' in navigator
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    watchIdRef.current = null;
  }, []);

  const disableLocation = useCallback(() => {
    stopWatching();
    updateLocation(null);
    updateMode('off');
    setIsLocatingManually(false);
    shouldCenterOnFixRef.current = false;
    userInitiatedRef.current = false;
    hasFixRef.current = false;
    lastFollowCenterRef.current = null;
  }, [stopWatching, updateLocation, updateMode]);

  const startWatching = useCallback(
    ({
      centerOnFix,
      userInitiated,
    }: {
      centerOnFix: boolean;
      userInitiated: boolean;
    }) => {
      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        updateMode('off');
        setIsLocatingManually(false);
        if (userInitiated) {
          callbacksRef.current.onNotify(
            'Locatiebepaling wordt niet ondersteund door deze browser.',
          );
        }
        return;
      }

      stopWatching();
      const sessionId = ++sessionIdRef.current;

      shouldCenterOnFixRef.current = centerOnFix;
      userInitiatedRef.current = userInitiated;
      hasFixRef.current = false;
      lastFollowCenterRef.current = null;

      updateMode('locating');
      setIsLocatingManually(userInitiated);

      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          if (sessionId !== sessionIdRef.current) return;

          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          const accuracy =
            Number.isFinite(pos.coords.accuracy) && pos.coords.accuracy > 0
              ? pos.coords.accuracy
              : null;

          if (!isPointInNetherlandsEnvelope(lon, lat)) {
            const shouldNotify = userInitiatedRef.current;
            disableLocation();
            if (shouldNotify) {
              callbacksRef.current.onNotify(
                'Je huidige locatie ligt buiten Nederland.',
              );
            }
            return;
          }

          const fix: UserLocationFix = { lat, lon, accuracy };
          updateLocation(fix);

          if (!hasFixRef.current) {
            hasFixRef.current = true;
            setIsLocatingManually(false);

            if (shouldCenterOnFixRef.current) {
              shouldCenterOnFixRef.current = false;
              updateMode('following');
              lastFollowCenterRef.current = { lat, lon };
              callbacksRef.current.onCenter(lat, lon, {
                minZoom: 14.5,
                duration: 750,
              });
            } else {
              updateMode('active');
            }
            return;
          }

          if (modeRef.current === 'following') {
            const prev = lastFollowCenterRef.current;
            if (
              !prev ||
              calculateDistanceMeters(prev.lat, prev.lon, lat, lon) >=
                FOLLOW_MIN_MOVE_METERS
            ) {
              lastFollowCenterRef.current = { lat, lon };
              callbacksRef.current.onCenter(lat, lon, { duration: 400 });
            }
          }
        },
        (err) => {
          if (sessionId !== sessionIdRef.current) return;

          if (err.code === 1 || !hasFixRef.current) {
            const shouldNotify = userInitiatedRef.current;
            disableLocation();
            if (shouldNotify) {
              callbacksRef.current.onNotify(formatGeolocationErrorNl(err.code));
            }
          }
        },
        WATCH_OPTIONS,
      );
    },
    [disableLocation, stopWatching, updateLocation, updateMode],
  );

  useEffect(() => {
    if (loadShowLocationPreference()) {
      startWatching({ centerOnFix: false, userInitiated: false });
    }
    return () => {
      stopWatching();
    };
  }, [startWatching, stopWatching]);

  const handleLocateClick = useCallback(() => {
    switch (modeRef.current) {
      case 'off':
        saveShowLocationPreference(true);
        startWatching({ centerOnFix: true, userInitiated: true });
        break;
      case 'locating':
        if (!userInitiatedRef.current) {
          shouldCenterOnFixRef.current = true;
          userInitiatedRef.current = true;
          setIsLocatingManually(true);
          saveShowLocationPreference(true);
        } else {
          saveShowLocationPreference(false);
          disableLocation();
        }
        break;
      case 'active': {
        const fix = locationRef.current;
        if (fix) {
          updateMode('following');
          lastFollowCenterRef.current = { lat: fix.lat, lon: fix.lon };
          callbacksRef.current.onCenter(fix.lat, fix.lon, {
            minZoom: 14.5,
            duration: 750,
          });
        } else {
          startWatching({ centerOnFix: true, userInitiated: true });
        }
        break;
      }
      case 'following':
        saveShowLocationPreference(false);
        disableLocation();
        break;
    }
  }, [disableLocation, startWatching, updateMode]);

  const handleUserCameraMove = useCallback(() => {
    if (modeRef.current === 'following') {
      updateMode('active');
    } else if (modeRef.current === 'locating' && shouldCenterOnFixRef.current) {
      shouldCenterOnFixRef.current = false;
      setIsLocatingManually(false);
    }
  }, [updateMode]);

  return {
    location,
    mode,
    isLocatingManually,
    handleLocateClick,
    handleUserCameraMove,
  };
}
