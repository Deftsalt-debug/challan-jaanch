import { t, type Language } from '../lib/i18n';
import { type TransmissionState } from '../lib/uploads';

export function TransferNotice({ language, state }: { language: Language; state: TransmissionState }) {
  if (state === 'none') return null;
  const text =
    state === 'openai_completed'
      ? t(
          language,
          'OpenAI received files during this case. Its data retention policies apply.',
          'इस केस में फ़ाइलें OpenAI को मिली थीं। डेटा रखने की उसकी नीति लागू है।',
        )
      : state === 'application_route_only'
        ? t(
            language,
            'This app received files for this case and stopped before sending them to OpenAI.',
            'इस केस में ऐप को फ़ाइलें मिलीं। उन्हें OpenAI को भेजने से पहले अनुरोध रोक दिया गया।',
          )
        : t(
            language,
            'An upload started for this case. Files may have reached OpenAI even if you cancelled.',
            'इस केस में अपलोड शुरू हुआ था। रद्द करने पर भी फ़ाइलें OpenAI तक पहुँची हो सकती हैं।',
          );
  return (
    <div className="callout callout-warn" role="status">
      {text}
    </div>
  );
}
