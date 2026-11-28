import { M3eButton } from '@m3e/react/button';
import { M3eCard } from '@m3e/react/card';
import { M3eDivider } from '@m3e/react/divider';
import { M3eHeading } from '@m3e/react/heading';
import { M3eIconButton } from '@m3e/react/icon-button';
import { useEffect } from 'react';
import { AppIcon } from '../icons.tsx';
import { useIsCompactViewport } from '../lib/useIsCompactViewport.ts';
import { PanelBottomSheet } from './PanelBottomSheet.tsx';

export const GITHUB_REPO_URL = 'https://github.com/inukiwi/laadpaal-io';
export const GITHUB_NEW_ISSUE_URL =
  'https://github.com/inukiwi/laadpaal-io/issues/new';
export const CONTACT_EMAIL = 'laadpaal@inu.kiwi';

interface InfoPanelProps {
  open: boolean;
  isLiveMode: boolean;
  onClose: () => void;
}

function InfoPanelBody() {
  return (
    <>
      <section className="info-section">
        <p className="info-text">
          Laadpaal.io is een open-source kaart met openbare laadpalen in
          Nederland. Zoom in op een stad, wijk of straat om direct per locatie
          het aantal beschikbare en bezette laadpunten te zien. Gebruik de filters
          om te zoeken naar beschikbaarheid, snelladen en stekkertype.
        </p>
      </section>

      <section className="info-section">
        <h3 className="info-section-title">Probleem melden of idee delen</h3>
        <p className="info-text">
          Klopt er iets niet, mis je een functie of heb je een suggestie? Maak
          een issue aan op GitHub of stuur een e-mail.
        </p>
        <div className="detail-actions">
          <M3eButton
            variant="filled"
            href={GITHUB_NEW_ISSUE_URL}
            target="_blank"
            rel="noreferrer"
          >
            <AppIcon name="bug_report" slot="icon" />
            GitHub issue aanmaken
          </M3eButton>
          <M3eButton variant="tonal" href={`mailto:${CONTACT_EMAIL}`}>
            <AppIcon name="mail" slot="icon" />
            {CONTACT_EMAIL}
          </M3eButton>
        </div>
      </section>

      <section className="info-section">
        <h3 className="info-section-title">Overzichten &amp; uitleg</h3>
        <ul className="info-sources-list">
          <li>
            <a href="/laadpalen/">Laadpalen per stad in Nederland</a>
          </li>
          <li>
            <a href="/over/">Uitleg &amp; veelgestelde vragen</a>
          </li>
        </ul>
      </section>

      <M3eDivider />

      <section className="info-section">
        <h3 className="info-section-title">Gegevens &amp; broncode</h3>
        <ul className="info-sources-list">
          <li>
            Laadpaaldata &amp; beschikbaarheid:{' '}
            <a href="https://docs.ndw.nu/" target="_blank" rel="noreferrer">
              NDW DOT-NL
            </a>{' '}
            (Open Data)
          </li>
          <li>
            Kaart:{' '}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
            >
              OpenStreetMap
            </a>{' '}
            via{' '}
            <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">
              OpenFreeMap
            </a>{' '}
            &amp;{' '}
            <a href="https://maplibre.org/" target="_blank" rel="noreferrer">
              MapLibre GL JS
            </a>
          </li>
          <li>
            Adreszoeken:{' '}
            <a href="https://api.pdok.nl/" target="_blank" rel="noreferrer">
              PDOK Locatieserver
            </a>
          </li>
          <li>
            Broncode:{' '}
            <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
              github.com/inukiwi/laadpaal-io
            </a>{' '}
            (MIT)
          </li>
        </ul>
        <p className="info-disclaimer">
          Live beschikbaarheidsinformatie wordt aangeleverd door laadpaalbeheerders
          via NDW DOT-NL. Aan de getoonde gegevens kunnen geen rechten worden
          ontleend.
        </p>
      </section>
    </>
  );
}

/** Responsive info panel ("Over Laadpaal.io") rendered as a bottom sheet on mobile or side card on desktop. */
export function InfoPanel({ open, isLiveMode, onClose }: InfoPanelProps) {
  const isCompact = useIsCompactViewport();

  useEffect(() => {
    if (!open || isCompact) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, isCompact, onClose]);

  if (isCompact) {
    return (
      <PanelBottomSheet open={open} onClose={onClose}>
        <div slot="header" className="detail-header">
          <div>
            <M3eHeading variant="title" size="large" level={2}>
              Laadpaal.io
            </M3eHeading>
            <p className="detail-subtitle">Openbare laadpalen in Nederland</p>
          </div>
          <M3eIconButton aria-label="Sluiten" onClick={onClose}>
            <AppIcon name="close" />
          </M3eIconButton>
        </div>

        <InfoPanelBody />
      </PanelBottomSheet>
    );
  }

  if (!open) return null;


  return (
    <aside
      className={
        isLiveMode
          ? 'station-side-panel'
          : 'station-side-panel station-side-panel--compact-top'
      }
      aria-label="Informatie over Laadpaal.io"
    >
      <M3eCard variant="elevated">
        <div slot="header" className="detail-header">
          <div>
            <M3eHeading variant="title" size="large" level={2}>
              Laadpaal.io
            </M3eHeading>
            <p className="detail-subtitle">Openbare laadpalen in Nederland</p>
          </div>
          <M3eIconButton aria-label="Sluiten" onClick={onClose}>
            <AppIcon name="close" />
          </M3eIconButton>
        </div>

        <div slot="content">
          <InfoPanelBody />
        </div>
      </M3eCard>
    </aside>
  );
}
