import { cases } from '../lib/cases';
import { type Language, t } from '../lib/i18n';

function Vehicle({ car }: { car: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 104 58"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 51h94" opacity=".32" />
      {car ? (
        <>
          <path
            d="m8 34 3-17 7-1 5-4c3-3 25-3 31-1 7 2 15 12 21 13l16 4q6 2 6 12l-5 3H10l-4-3z"
            fill="#88b9d8"
          />
          <path d="M16 24l6-8c2-2 11-2 14-2v10zm25-10 11 1c3 1 10 6 13 9H41z" fill="#e0eff5" />
          <path d="M40 29v10m3-10h4m-33 6H8m82-3h5" />
          {[25, 78].map((x) => (
            <g key={x}>
              <circle cx={x} cy="42" r="9" fill="#243c3c" />
              <circle cx={x} cy="42" r="4.5" fill="#dbe3dd" />
            </g>
          ))}
        </>
      ) : (
        <>
          {[27, 78].map((x) => (
            <g key={x}>
              <circle cx={x} cy="41" r="10" strokeWidth="5.5" />
              <circle cx={x} cy="41" r="2.2" fill="currentColor" />
            </g>
          ))}
          <path d="M78 41 65 12H55m10 0 5-9h5m-9 11h7v5h-5" />
          <path
            d="M14 33c0-5 4-11 11-12h21c2 5-5 11-4 15h11c8 0 10-12 8-18l8 4c-1 8-4 15-10 20H39C36 28 22 27 14 33Z"
            fill="#36514f"
          />
          <path d="M20 21q-2-5 2-5l22 2 3 3z" fill="currentColor" />
          <path d="M67 31q9-9 21-1M27 41l11-1M59 43H42" strokeWidth="3.6" />
          <path d="M26 25h7" stroke="#faac73" />
        </>
      )}
    </svg>
  );
}

export function ExampleSlip({ language, onClick }: { language: Language; onClick: () => void }) {
  const sample = cases['wrong-vehicle'];
  return (
    <button className="example-slip" type="button" onClick={onClick}>
      <span className="slip-paper">
        <span className="slip-heading">
          {t(language, 'Fictional case', 'काल्पनिक केस')}
          <span>{sample.id}</span>
        </span>
        {['rcPlate', 'photoPlate'].map((key, index) => {
          const plate = sample.facts.find((f) => f.key === key)?.value ?? '';
          return (
            <span className="slip-entry" key={key}>
              <Vehicle car={index === 0} />
              <span>
                <span className="slip-label">
                  {index === 0
                    ? t(language, 'Vehicle record', 'वाहन रिकॉर्ड')
                    : t(language, 'Traffic camera', 'ट्रैफ़िक कैमरा')}
                </span>
                <span className="slip-plate" dir="ltr">
                  {plate.slice(0, 2)} {plate.slice(2, 4)} {plate.slice(4, 6)} {plate.slice(6, -1)}
                  <mark>{plate.at(-1)}</mark>
                </span>
              </span>
            </span>
          );
        })}
        <span className="slip-link">
          {t(language, 'Try the demo', 'डेमो आज़माएँ')}
          <span aria-hidden>→</span>
        </span>
      </span>
    </button>
  );
}
