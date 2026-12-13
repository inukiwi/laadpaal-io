import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useUserLocation } from '../useUserLocation.ts';
import { USER_LOCATION_STORAGE_KEY } from '../userLocation.ts';

interface WatchCallbacks {
  onSuccess: PositionCallback;
  onError: PositionErrorCallback;
}

function makePosition(
  lat: number,
  lon: number,
  accuracy = 15,
): GeolocationPosition {
  return {
    coords: {
      latitude: lat,
      longitude: lon,
      accuracy,
      altitude: null,
      altitudeAccuracy: null,
      heading: null,
      speed: null,
      toJSON: () => ({}),
    },
    timestamp: Date.now(),
    toJSON: () => ({}),
  } as GeolocationPosition;
}

function makeError(code: number): GeolocationPositionError {
  return {
    code,
    message: 'Geolocation error',
    PERMISSION_DENIED: 1,
    POSITION_UNAVAILABLE: 2,
    TIMEOUT: 3,
  };
}

describe('useUserLocation', () => {
  let watches: Map<number, WatchCallbacks>;
  let nextWatchId: number;
  let watchPositionMock: ReturnType<typeof vi.fn>;
  let clearWatchMock: ReturnType<typeof vi.fn>;
  let onCenter: ReturnType<typeof vi.fn>;
  let onNotify: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    window.localStorage.clear();
    watches = new Map();
    nextWatchId = 1;
    onCenter = vi.fn();
    onNotify = vi.fn();

    watchPositionMock = vi.fn(
      (onSuccess: PositionCallback, onError?: PositionErrorCallback | null) => {
        const id = nextWatchId++;
        watches.set(id, {
          onSuccess,
          onError: onError ?? (() => undefined),
        });
        return id;
      },
    );

    clearWatchMock = vi.fn((id: number) => {
      watches.delete(id);
    });

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      writable: true,
      value: {
        watchPosition: watchPositionMock,
        clearWatch: clearWatchMock,
        getCurrentPosition: vi.fn(),
      },
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  function emitSuccess(id: number, lat: number, lon: number, accuracy = 15) {
    const watch = watches.get(id);
    if (!watch) throw new Error(`No active watch with id ${id}`);
    act(() => {
      watch.onSuccess(makePosition(lat, lon, accuracy));
    });
  }

  function emitError(id: number, code: number) {
    const watch = watches.get(id);
    if (!watch) throw new Error(`No active watch with id ${id}`);
    act(() => {
      watch.onError(makeError(code));
    });
  }

  it('starts watching automatically on mount and enters active mode without centering camera', () => {
    const { result } = renderHook(() =>
      useUserLocation({ onCenter, onNotify }),
    );

    expect(watchPositionMock).toHaveBeenCalledTimes(1);
    expect(result.current.mode).toBe('locating');
    expect(result.current.isLocatingManually).toBe(false);

    emitSuccess(1, 52.3676, 4.9041, 20);

    expect(result.current.mode).toBe('active');
    expect(result.current.location).toEqual({
      lat: 52.3676,
      lon: 4.9041,
      accuracy: 20,
    });
    expect(onCenter).not.toHaveBeenCalled();
    expect(onNotify).not.toHaveBeenCalled();
  });

  it('does not start watching on mount when preference is stored as off', () => {
    window.localStorage.setItem(USER_LOCATION_STORAGE_KEY, 'off');

    const { result } = renderHook(() =>
      useUserLocation({ onCenter, onNotify }),
    );

    expect(watchPositionMock).not.toHaveBeenCalled();
    expect(result.current.mode).toBe('off');
    expect(result.current.location).toBeNull();
  });

  it('centers and enters following mode on click from active, throttles jitter, and follows real movement', () => {
    const { result } = renderHook(() =>
      useUserLocation({ onCenter, onNotify }),
    );

    emitSuccess(1, 52.3676, 4.9041, 20);
    expect(result.current.mode).toBe('active');

    act(() => {
      result.current.handleLocateClick();
    });

    expect(result.current.mode).toBe('following');
    expect(onCenter).toHaveBeenCalledTimes(1);
    expect(onCenter).toHaveBeenLastCalledWith(52.3676, 4.9041, {
      minZoom: 14.5,
      duration: 750,
    });

    // Small GPS jitter (< 8 m) updates location & accuracy without re-centering
    emitSuccess(1, 52.36762, 4.90412, 12);
    expect(result.current.location).toEqual({
      lat: 52.36762,
      lon: 4.90412,
      accuracy: 12,
    });
    expect(onCenter).toHaveBeenCalledTimes(1);

    // Real movement (>= 8 m) re-centers without minZoom
    emitSuccess(1, 52.368, 4.9041, 10);
    expect(onCenter).toHaveBeenCalledTimes(2);
    expect(onCenter).toHaveBeenLastCalledWith(52.368, 4.9041, {
      duration: 400,
    });
  });

  it('drops from following to active when user moves the camera', () => {
    const { result } = renderHook(() =>
      useUserLocation({ onCenter, onNotify }),
    );

    emitSuccess(1, 52.3676, 4.9041, 15);
    act(() => {
      result.current.handleLocateClick();
    });
    expect(result.current.mode).toBe('following');

    act(() => {
      result.current.handleUserCameraMove();
    });
    expect(result.current.mode).toBe('active');

    emitSuccess(1, 52.37, 4.906, 18);
    expect(result.current.location).toEqual({
      lat: 52.37,
      lon: 4.906,
      accuracy: 18,
    });
    expect(onCenter).toHaveBeenCalledTimes(1);
  });

  it('turns off location, clears fix, stops watch, and persists off when clicked in following mode', () => {
    const { result } = renderHook(() =>
      useUserLocation({ onCenter, onNotify }),
    );

    emitSuccess(1, 52.3676, 4.9041, 15);
    act(() => {
      result.current.handleLocateClick();
    });
    expect(result.current.mode).toBe('following');

    act(() => {
      result.current.handleLocateClick();
    });

    expect(result.current.mode).toBe('off');
    expect(result.current.location).toBeNull();
    expect(clearWatchMock).toHaveBeenCalledWith(1);
    expect(window.localStorage.getItem(USER_LOCATION_STORAGE_KEY)).toBe('off');
  });

  it('re-enables tracking and centers on first fix when clicked from off mode', () => {
    window.localStorage.setItem(USER_LOCATION_STORAGE_KEY, 'off');
    const { result } = renderHook(() =>
      useUserLocation({ onCenter, onNotify }),
    );

    expect(result.current.mode).toBe('off');

    act(() => {
      result.current.handleLocateClick();
    });

    expect(window.localStorage.getItem(USER_LOCATION_STORAGE_KEY)).toBe('on');
    expect(result.current.mode).toBe('locating');
    expect(result.current.isLocatingManually).toBe(true);
    expect(watchPositionMock).toHaveBeenCalledTimes(1);

    emitSuccess(1, 52.0907, 5.1214, 25);

    expect(result.current.mode).toBe('following');
    expect(result.current.isLocatingManually).toBe(false);
    expect(onCenter).toHaveBeenCalledWith(52.0907, 5.1214, {
      minZoom: 14.5,
      duration: 750,
    });
  });

  it('upgrades auto-locating to manual centering on first click and cancels on second click', () => {
    const { result } = renderHook(() =>
      useUserLocation({ onCenter, onNotify }),
    );

    expect(result.current.mode).toBe('locating');
    expect(result.current.isLocatingManually).toBe(false);

    // First click while auto-locating upgrades to manual centering
    act(() => {
      result.current.handleLocateClick();
    });
    expect(result.current.mode).toBe('locating');
    expect(result.current.isLocatingManually).toBe(true);

    // Second click cancels locating and turns off
    act(() => {
      result.current.handleLocateClick();
    });
    expect(result.current.mode).toBe('off');
    expect(result.current.isLocatingManually).toBe(false);
    expect(clearWatchMock).toHaveBeenCalledWith(1);
    expect(window.localStorage.getItem(USER_LOCATION_STORAGE_KEY)).toBe('off');
  });

  it('cancels pending auto-center if user moves the camera while manually locating', () => {
    window.localStorage.setItem(USER_LOCATION_STORAGE_KEY, 'off');
    const { result } = renderHook(() =>
      useUserLocation({ onCenter, onNotify }),
    );

    act(() => {
      result.current.handleLocateClick();
    });
    expect(result.current.isLocatingManually).toBe(true);

    act(() => {
      result.current.handleUserCameraMove();
    });
    expect(result.current.isLocatingManually).toBe(false);

    emitSuccess(1, 52.3676, 4.9041, 15);
    expect(result.current.mode).toBe('active');
    expect(onCenter).not.toHaveBeenCalled();
  });

  it('silently stops on permission denied or outside-NL fix during auto start, but notifies when user-initiated', () => {
    // Auto start: outside NL -> silent
    const { result, unmount } = renderHook(() =>
      useUserLocation({ onCenter, onNotify }),
    );
    emitSuccess(1, 48.8566, 2.3522, 20);
    expect(result.current.mode).toBe('off');
    expect(result.current.location).toBeNull();
    expect(onNotify).not.toHaveBeenCalled();

    // User-initiated: outside NL -> notifies
    act(() => {
      result.current.handleLocateClick();
    });
    emitSuccess(2, 48.8566, 2.3522, 20);
    expect(result.current.mode).toBe('off');
    expect(onNotify).toHaveBeenCalledWith(
      'Je huidige locatie ligt buiten Nederland.',
    );

    // User-initiated: permission denied -> notifies
    onNotify.mockClear();
    act(() => {
      result.current.handleLocateClick();
    });
    emitError(3, 1);
    expect(result.current.mode).toBe('off');
    expect(onNotify).toHaveBeenCalledWith(
      'Locatietoegang is geweigerd. Sta locatie toe in je browserinstellingen.',
    );
    unmount();

    // Auto start: permission denied -> silent
    onNotify.mockClear();
    window.localStorage.clear();
    const autoHook = renderHook(() => useUserLocation({ onCenter, onNotify }));
    emitError(4, 1);
    expect(autoHook.result.current.mode).toBe('off');
    expect(onNotify).not.toHaveBeenCalled();
  });

  it('keeps watching on transient errors after a fix, stops before a fix, and clears watch on unmount', () => {
    // Error before fix stops watching
    const first = renderHook(() => useUserLocation({ onCenter, onNotify }));
    emitError(1, 3);
    expect(first.result.current.mode).toBe('off');
    expect(clearWatchMock).toHaveBeenCalledWith(1);
    first.unmount();

    // Error after fix keeps watching
    clearWatchMock.mockClear();
    const second = renderHook(() => useUserLocation({ onCenter, onNotify }));
    emitSuccess(2, 52.3676, 4.9041, 15);
    expect(second.result.current.mode).toBe('active');

    emitError(2, 3);
    expect(second.result.current.mode).toBe('active');
    expect(second.result.current.location).toEqual({
      lat: 52.3676,
      lon: 4.9041,
      accuracy: 15,
    });
    expect(clearWatchMock).not.toHaveBeenCalled();

    second.unmount();
    expect(clearWatchMock).toHaveBeenCalledWith(2);
  });
});
