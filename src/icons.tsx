import '@m3e/icons/rounded/add';
import '@m3e/icons/rounded/bolt';
import '@m3e/icons/rounded/brightness_auto';
import '@m3e/icons/rounded/bug_report';
import '@m3e/icons/rounded/check';
import '@m3e/icons/rounded/close';
import '@m3e/icons/rounded/dark_mode';
import '@m3e/icons/rounded/directions';
import '@m3e/icons/rounded/electrical_services';
import '@m3e/icons/rounded/ev_station';
import '@m3e/icons/rounded/info';
import '@m3e/icons/rounded/light_mode';
import '@m3e/icons/rounded/location_disabled';
import '@m3e/icons/rounded/location_on';
import '@m3e/icons/rounded/location_searching';
import '@m3e/icons/rounded/mail';
import '@m3e/icons/rounded/my_location';
import '@m3e/icons/rounded/power';
import '@m3e/icons/rounded/refresh';
import '@m3e/icons/rounded/remove';
import '@m3e/icons/rounded/schedule';
import '@m3e/icons/rounded/search';
import '@m3e/icons/rounded/share';

import { M3eIcon } from '@m3e/react/icon';

export type AppIconName =
  | 'add'
  | 'bolt'
  | 'brightness_auto'
  | 'bug_report'
  | 'check'
  | 'close'
  | 'dark_mode'
  | 'directions'
  | 'electrical_services'
  | 'ev_station'
  | 'info'
  | 'light_mode'
  | 'location_disabled'
  | 'location_on'
  | 'location_searching'
  | 'mail'
  | 'my_location'
  | 'power'
  | 'refresh'
  | 'remove'
  | 'schedule'
  | 'search'
  | 'share';

interface AppIconProps {
  name: AppIconName;
  slot?: string;
  filled?: boolean;
  ariaHidden?: boolean;
}

export function AppIcon({
  name,
  slot,
  filled = false,
  ariaHidden = true,
}: AppIconProps) {
  return (
    <M3eIcon
      variant="rounded"
      name={name}
      slot={slot}
      filled={filled}
      aria-hidden={ariaHidden ? 'true' : undefined}
    />
  );
}
