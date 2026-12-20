'use client';

import { useThemeChoice } from '../../lib/use-theme';
import { cases } from '../../lib/sample-cases';
import { type Language, pick, t } from '../../lib/i18n';
import { Icon, type IconName } from '../Icon';

type HomeProps = {
  language: Language;
  onStartCase: (id: string) => void;
  onUpload: () => void;
  onPayment: () => void;
  onDates: () => void;
  onMask: () => void;
  resume?: () => void;
  onDelete: () => void;
};

function ToolRow({
  icon,
  title,
  description,
  onClick,
}: {
  icon: IconName;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button className="tool-row" onClick={onClick}>
      <Icon name={icon} size={25} />
      <span>
        <strong>{title}</strong>
        <span>{description}</span>
      </span>
      <Icon name="next" size={18} />
    </button>
  );
}

export function Home({
  language,
  onStartCase,
  onUpload,
  onPayment,
  onDates,
  onMask,
  resume,
  onDelete,
}: HomeProps) {
  const [theme] = useThemeChoice();
  const night = theme === 'system' ? '(prefers-color-scheme: dark)' : theme === 'dark' ? 'all' : 'not all';
  const sizes = '(max-width: 720px) 100vw, (max-width: 1104px) 57vw, min(62vw, 1088px)';
  const samples = [
    {
      key: 'wrong-vehicle',
      icon: 'car',
      detail: t(language, 'A different plate and vehicle type', 'नंबर और वाहन का प्रकार अलग हैं'),
    },
    {
      key: 'ambiguous-photo',
      icon: 'photo',
      detail: t(language, 'One digit is hard to read', 'एक अंक पढ़ना मुश्किल है'),
    },
    {
      key: 'duplicate-event',
      icon: 'copies',
      detail: t(language, 'Two notices share a camera record', 'दो चालान में एक ही कैमरे का रिकॉर्ड है'),
    },
  ] as const;
  return (
    <>
      {resume && (
        <div className="frame draft-banner">
          <p>{t(language, 'Your unfinished case is still in this tab.', 'आपका अधूरा केस इसी टैब में है।')}</p>
          <button className="btn primary" onClick={resume}>
            {t(language, 'Resume case', 'केस जारी रखें')}
          </button>
          <button className="text-button delete" onClick={onDelete}>
            {t(language, 'Delete case', 'केस मिटाएँ')}
          </button>
        </div>
      )}
      <section className="road">
        <div className="frame road-layout">
          <div className="road-copy">
            <h1>{t(language, 'Check your eChallan', 'अपना ई‑चालान जाँचें')}</h1>
            <p>
              {t(
                language,
                'Compare a traffic notice with your vehicle records or check if two challans cover the same incident.',
                'चालान को अपने वाहन के रिकॉर्ड से मिलाएँ या जाँचें कि कहीं एक ही घटना के दो चालान तो नहीं बने।',
              )}
            </p>
            <div className="road-actions">
              <button onClick={onUpload} className="btn primary">
                <Icon name="scan" size={22} />
                {t(language, 'Check my challan', 'मेरा चालान जाँचें')}
              </button>
              <button onClick={() => onStartCase('wrong-vehicle')} className="btn secondary">
                <Icon name="play" size={16} />
                {t(language, 'Try the demo', 'डेमो देखें')}
              </button>
            </div>
            <span className="privacy-line">
              <Icon name="lock" size={17} />
              {t(language, 'Manual checks stay in this tab', 'ख़ुद भरी जानकारी इसी टैब में रहती है')}
            </span>
          </div>
        </div>
        <picture className="road-art">
          <source
            type="image/avif"
            media={night}
            srcSet="/coast-night-small.avif 800w, /coast-night.avif 1536w"
            sizes={sizes}
          />
          <source
            type="image/webp"
            media={night}
            srcSet="/coast-night-small.webp 800w, /coast-night.webp 1536w"
            sizes={sizes}
          />
          <source
            type="image/avif"
            srcSet="/coast-road-small.avif 800w, /coast-road.avif 1536w"
            sizes={sizes}
          />
          <img
            width="1536"
            height="1024"
            fetchPriority="high"
            src="/coast-road.webp"
            srcSet="/coast-road-small.webp 800w, /coast-road.webp 1536w"
            sizes={sizes}
            alt={t(
              language,
              'AI illustration of the blue car from the fictional example on a Mumbai road, plate ZZ 00 CJ 0001.',
              'मुंबई की सड़क पर काल्पनिक उदाहरण की नीली कार, नंबर ZZ 00 CJ 0001। चित्र AI से बना है।',
            )}
          />
        </picture>
      </section>
      <div className="frame home-tools">
        <section>
          <h2 className="h2">{t(language, 'Quick tools', 'काम के टूल')}</h2>
          <ToolRow
            icon="receipt"
            onClick={onPayment}
            title={t(language, 'Already paid?', 'भुगतान कर चुके हैं?')}
            description={t(
              language,
              'Find a receipt or follow up on a debit',
              'रसीद ढूँढें या कटे पैसे की स्थिति जाँचें',
            )}
          />
          <ToolRow
            icon="date"
            onClick={onDates}
            title={t(language, 'Check an issue date', 'जारी तारीख़ जाँचें')}
            description={t(
              language,
              'Check the 45-day estimate and save a date',
              '45 दिन का अनुमान देखें और तारीख़ सहेजें',
            )}
          />
          <ToolRow
            icon="mask"
            onClick={onMask}
            title={t(language, 'Hide personal details', 'निजी जानकारी छिपाएँ')}
            description={t(
              language,
              'Cover details on a photo or PDF page',
              'फ़ोटो या PDF पेज पर निजी जानकारी ढकें',
            )}
          />
        </section>
        <section>
          <h2 className="h2">{t(language, 'Try a sample case', 'उदाहरण से समझें')}</h2>
          {samples.map(({ key, icon, detail }) => (
            <ToolRow
              key={key}
              icon={icon}
              onClick={() => onStartCase(key)}
              title={pick(language, cases[key].title)}
              description={detail}
            />
          ))}
        </section>
      </div>
    </>
  );
}
