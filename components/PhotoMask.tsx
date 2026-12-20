'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { t, type Language } from '../lib/i18n';
import {
  imagePoint,
  maskBetween,
  maskFromPercent,
  paintPhoto,
  photoIssue,
  usableDimensions,
  type Mask,
  type MaskFields,
  type PhotoIssue,
  type PhotoSize,
  type Point,
} from '../lib/photo-mask';
import { LocalPdf } from './LocalPdf';
import {
  MAX_FILE_BYTES,
  selectedUploads,
  verifiedFile,
  type UploadKey,
  type UploadedFiles,
} from '../lib/uploads';
import { DialogHeader, Modal } from './Modal';
import { Icon } from './Icon';
import '../app/mask.css';

const initialFields: MaskFields = { x: '10', y: '15', width: '40', height: '12' };
type Issue = PhotoIssue | 'count' | 'save';
type Records = {
  files: UploadedFiles;
  labels: Record<UploadKey, string>;
  replace?: (key: UploadKey, file: File) => void;
};
type Props = { language: Language; onClose: () => void; records?: Records };

function issueText(language: Language, issue: Issue) {
  const messages: Record<Issue, string> = {
    format: t(language, 'Choose a JPG, PNG or PDF.', 'JPG, PNG या PDF फ़ाइल चुनें।'),
    large: t(language, 'Choose a file of 10 MB or less.', '10 MB या उससे छोटी फ़ाइल चुनें।'),
    dimensions: t(
      language,
      'Choose a smaller copy, up to 16 megapixels with each side at most 8,192 pixels.',
      'छोटी प्रति चुनें। चित्र 16 मेगापिक्सेल तक और हर किनारा 8,192 पिक्सेल तक होना चाहिए।',
    ),
    unreadable: t(
      language,
      'This image could not be opened. Choose a still JPG or PNG.',
      'यह चित्र नहीं खुला। कोई स्थिर JPG या PNG चित्र चुनें।',
    ),
    count: t(language, 'Choose one file at a time.', 'एक बार में एक ही फ़ाइल चुनें।'),
    save: t(
      language,
      'Could not create the PNG. Try again or use a smaller copy.',
      'PNG नहीं बन सकी। दोबारा कोशिश करें या छोटी प्रति चुनें।',
    ),
  };
  return messages[issue];
}

function position(point: Point, size: PhotoSize) {
  return { left: (point.x / size.width) * 100 + '%', top: (point.y / size.height) * 100 + '%' };
}

function download(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'challan-jaanch-masked.png';
  anchor.hidden = true;
  document.body.appendChild(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}

function BoxControls({
  language,
  fields,
  preview,
  onChange,
  onAdd,
}: {
  language: Language;
  fields: MaskFields;
  preview: Mask | null;
  onChange: (fields: MaskFields) => void;
  onAdd: (mask: Mask) => void;
}) {
  const labels: Record<keyof Mask, string> = {
    x: t(language, 'Left (%)', 'बाएँ से (%)'),
    y: t(language, 'Top (%)', 'ऊपर से (%)'),
    width: t(language, 'Width (%)', 'चौड़ाई (%)'),
    height: t(language, 'Height (%)', 'ऊँचाई (%)'),
  };
  return (
    <form
      className="mask-numbers"
      aria-labelledby="mask-units"
      onSubmit={(event) => {
        event.preventDefault();
        if (preview) onAdd(preview);
      }}
    >
      <p className="help" id="mask-units">
        {t(
          language,
          'Enter whole percentages of the image. The outline shows the next box.',
          'चित्र का प्रतिशत पूर्ण अंकों में भरें। रेखा से अगला बॉक्स दिखता है।',
        )}
      </p>
      <div className="mask-values">
        {(Object.keys(labels) as (keyof Mask)[]).map((key) => (
          <label key={key}>
            <span>{labels[key]}</span>
            <input
              className="field"
              type="number"
              inputMode="numeric"
              required
              step={1}
              min={key === 'x' || key === 'y' ? 0 : 1}
              max={100}
              value={fields[key]}
              aria-describedby={preview ? 'mask-units' : 'mask-range'}
              onChange={(e) => onChange({ ...fields, [key]: e.currentTarget.value })}
            />
          </label>
        ))}
      </div>
      {!preview && (
        <p className="field-error" id="mask-range" role="status">
          {t(
            language,
            'Enter a positive width and height. Left plus width and top plus height must each be 100% or less.',
            'चौड़ाई और ऊँचाई शून्य से ज़्यादा रखें। बाएँ से दूरी और चौड़ाई का जोड़, और ऊपर से दूरी और ऊँचाई का जोड़, 100% से ज़्यादा न हो।',
          )}
        </p>
      )}
      <button className="btn secondary" type="submit" disabled={!preview}>
        <Icon name="plus" size={18} />
        {t(language, 'Cover area', 'हिस्सा छिपाएँ')}
      </button>
    </form>
  );
}

type Gesture = { id: number; start: Point; client: Point };

function MaskEditor({
  language,
  photo,
  onReset,
  target,
  fromRecords,
  pageNumber,
}: {
  pageNumber?: number;
  target?: { key: UploadKey; label: string; replace: NonNullable<Records['replace']> };
  fromRecords: boolean;
  language: Language;
  photo: ImageBitmap;
  onReset: (issue?: PhotoIssue) => void;
}) {
  const board = useRef<HTMLCanvasElement>(null);
  const instructions = useRef<HTMLParagraphElement>(null);
  const controls = useRef<HTMLButtonElement>(null);
  const active = useRef<Gesture | null>(null);
  const [masks, setMasks] = useState<Mask[]>([]);
  const [corner, setCorner] = useState<Point | null>(null);
  const [drag, setDrag] = useState<Mask | null>(null);
  const [fields, setFields] = useState<MaskFields | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [tooLarge, setTooLarge] = useState(false);
  const preview = fields ? maskFromPercent(fields, photo) : drag;
  const pending = !!(fields || corner || drag);

  useEffect(() => {
    instructions.current?.focus({ preventScroll: true });
    const dialog = instructions.current?.closest('dialog');
    if (dialog) dialog.scrollTop = 0;
  }, []);

  // Only repaint the original when a box is committed or undone. Pointer moves
  // use a lightweight outline so full-resolution photos stay responsive.
  const draw = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      board.current = canvas;
      if (!canvas) return;
      try {
        paintPhoto(canvas, photo, masks);
      } catch {
        onReset('unreadable');
      }
    },
    [photo, masks, onReset],
  );

  function cancelSelection() {
    if (fields) controls.current?.focus();
    active.current = null;
    setCorner(null);
    setDrag(null);
    setFields(null);
  }
  function add(mask: Mask) {
    setMasks((current) => [...current, mask]);
    setSaveFailed(false);
    cancelSelection();
  }
  function point(event: PointerEvent<HTMLCanvasElement>) {
    return imagePoint(
      { x: event.clientX, y: event.clientY },
      event.currentTarget.getBoundingClientRect(),
      photo,
    );
  }
  function begin(event: PointerEvent<HTMLCanvasElement>) {
    if (saving || fields || !event.isPrimary || event.button !== 0 || active.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    active.current = {
      id: event.pointerId,
      start: corner ?? point(event),
      client: { x: event.clientX, y: event.clientY },
    };
  }
  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (zoomed && event.pointerType === 'touch') return;
    const gesture = active.current;
    if (gesture?.id === event.pointerId) setDrag(maskBetween(gesture.start, point(event)));
    else if (!gesture && corner && event.pointerType === 'mouse') setDrag(maskBetween(corner, point(event)));
  }
  function finish(event: PointerEvent<HTMLCanvasElement>) {
    const gesture = active.current;
    if (!gesture || gesture.id !== event.pointerId) return;
    active.current = null;
    const distance = Math.hypot(event.clientX - gesture.client.x, event.clientY - gesture.client.y);
    const tap = distance < (event.pointerType === 'touch' ? 10 : 4);
    if (zoomed && event.pointerType === 'touch' && !tap) return;
    const box = maskBetween(gesture.start, point(event));
    if (box && (corner || !tap)) add(box);
    else {
      setCorner(gesture.start);
      setDrag(null);
    }
  }
  function interrupted(event: PointerEvent<HTMLCanvasElement>) {
    if (active.current?.id !== event.pointerId) return;
    // A native scroll can interrupt a touch between two taps. Retain the first
    // corner so the far end of a long detail can be reached at high zoom.
    active.current = null;
    setDrag(null);
  }
  function undo() {
    if (saving) return;
    if (pending) cancelSelection();
    else setMasks((current) => current.slice(0, -1));
    setSaveFailed(false);
  }
  function save(action: 'download' | 'replace') {
    const canvas = board.current;
    if (!canvas || !masks.length || pending || active.current || saving) return;
    setSaving(true);
    setSaveFailed(false);
    setTooLarge(false);
    try {
      canvas.toBlob((blob) => {
        // The canvas ref is detached when the dialog closes or its photo changes.
        if (board.current !== canvas || !canvas.isConnected) return;
        try {
          if (!blob || !blob.size || blob.type !== 'image/png') throw new Error('PNG unavailable');
          if (action === 'replace' && target) {
            if (blob.size > MAX_FILE_BYTES) setTooLarge(true);
            else
              target.replace(
                target.key,
                new File([blob], 'masked-' + target.key + '.png', { type: 'image/png' }),
              );
          } else download(blob);
        } catch {
          setSaveFailed(true);
        }
        setSaving(false);
      }, 'image/png');
    } catch {
      setSaveFailed(true);
      setSaving(false);
    }
  }

  return (
    <div
      className="mask-editor"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && pending) {
          event.preventDefault();
          cancelSelection();
        } else if (!fields && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
          event.preventDefault();
          undo();
        }
      }}
    >
      <p className="body-copy" id="mask-guidance" ref={instructions} tabIndex={-1}>
        {t(
          language,
          'Drag over a detail or tap two opposite corners. Cover names, addresses, phone numbers and QR codes.',
          'जानकारी पर उँगली या माउस खींचें, या दो आमने-सामने के कोनों पर टैप करें। नाम, पता, फ़ोन नंबर और QR कोड छिपाएँ।',
        )}
      </p>
      {pageNumber && (
        <p className="help mt-3">
          {t(
            language,
            'Only page ' +
              pageNumber +
              ' is in this copy. Check the entire image. Details hidden by annotations may be visible here.',
            'इस कॉपी में सिर्फ़ पेज ' + pageNumber + ' है। पूरा चित्र जाँचें। टिप्पणियों से ढकी जानकारी यहाँ दिख सकती है।',
          )}
        </p>
      )}
      <div className="mask-toolbar mask-actions">
        <span className="help">
          {photo.width} × {photo.height} px
        </span>
        <button
          type="button"
          className="text-button"
          disabled={saving}
          aria-controls="mask-viewport"
          onClick={() => {
            setDrag(null);
            setZoomed(!zoomed);
          }}
        >
          <Icon name={zoomed ? 'minus' : 'plus'} size={18} />
          {zoomed ? t(language, 'Fit image', 'पूरा चित्र') : t(language, 'Zoom in', 'ज़ूम करें')}
        </button>
        <button
          type="button"
          className="text-button"
          disabled={saving || (!masks.length && !pending)}
          onClick={undo}
        >
          <Icon name="undo" size={18} />
          {pending ? t(language, 'Cancel box', 'बॉक्स हटाएँ') : t(language, 'Undo', 'पिछला हटाएँ')}
        </button>
        <button type="button" className="text-button" disabled={saving} onClick={() => onReset()}>
          {t(language, 'Start over', 'फिर से शुरू करें')}
        </button>
      </div>
      {zoomed && (
        <p className="help mask-navigation" id="mask-navigation">
          {t(
            language,
            'Scroll to move around. On touchscreens, tap two opposite corners to cover a detail.',
            'चित्र देखने के लिए स्क्रॉल करें। टचस्क्रीन पर जानकारी छिपाने के लिए दो आमने-सामने के कोनों पर टैप करें।',
          )}
        </p>
      )}
      <div className="mask-stage">
        <div
          id="mask-viewport"
          className="mask-viewport"
          data-zoomed={zoomed}
          tabIndex={zoomed ? 0 : undefined}
          role="group"
          aria-label={t(language, 'Photo preview', 'चित्र का पूर्वावलोकन')}
          aria-describedby={zoomed ? 'mask-navigation' : undefined}
        >
          <div
            className="mask-region"
            style={{ maxWidth: ((zoomed ? 138 : 46) * photo.width) / photo.height + 'svh' }}
          >
            <canvas
              ref={draw}
              tabIndex={-1}
              width={photo.width}
              height={photo.height}
              role="img"
              aria-label={t(language, 'Image with covered areas', 'छिपाए गए हिस्सों वाला चित्र')}
              aria-describedby="mask-guidance mask-status"
              data-editable={!fields && !saving}
              onPointerDown={begin}
              onPointerMove={move}
              onPointerUp={finish}
              onPointerLeave={() => {
                if (!active.current) setDrag(null);
              }}
              onPointerCancel={interrupted}
              onLostPointerCapture={interrupted}
              onContextMenu={(event) => event.preventDefault()}
            />
            {corner && <span aria-hidden className="mask-corner" style={position(corner, photo)} />}
            {preview && (
              <span
                aria-hidden
                className="mask-preview"
                style={{
                  ...position(preview, photo),
                  width: (preview.width / photo.width) * 100 + '%',
                  height: (preview.height / photo.height) * 100 + '%',
                }}
              />
            )}
          </div>
        </div>
      </div>
      <div className="mask-toolbar">
        <p className="help" role="status" id="mask-status">
          {corner
            ? t(language, 'Tap the opposite corner.', 'सामने वाले कोने पर टैप करें।')
            : t(language, `Areas covered: ${masks.length}`, `छिपाए गए हिस्से: ${masks.length}`)}
        </p>
        <button
          className="text-button"
          type="button"
          aria-expanded={!!fields}
          ref={controls}
          aria-controls="mask-coordinates"
          disabled={saving}
          onClick={() => {
            cancelSelection();
            if (!fields) setFields(initialFields);
          }}
        >
          <Icon name="edit" size={17} />
          {fields
            ? t(language, 'Close controls', 'नियंत्रण बंद करें')
            : t(language, 'Set box by numbers', 'अंकों से बॉक्स बनाएँ')}
        </button>
      </div>
      <div id="mask-coordinates" hidden={!fields}>
        {fields && (
          <BoxControls
            language={language}
            fields={fields}
            preview={preview}
            onChange={setFields}
            onAdd={add}
          />
        )}
      </div>
      <div className="mask-footer">
        <p className="help">
          {t(
            language,
            'Review the black boxes before sharing. Other details may still identify you. Keep the untouched original for the authority.',
            'साझा करने से पहले काले बॉक्स जाँचें। बची हुई जानकारी से भी पहचान हो सकती है। विभाग के लिए मूल चित्र सुरक्षित रखें।',
          )}
        </p>
        <button
          type="button"
          className={target ? 'btn secondary' : 'btn primary'}
          disabled={saving || pending || !masks.length}
          onClick={() => save('download')}
        >
          <Icon name="download" size={19} />
          {saving ? t(language, 'Saving…', 'बन रहा है…') : t(language, 'Download PNG', 'PNG डाउनलोड करें')}
        </button>
      </div>
      {fromRecords && (
        <div className="mask-transfer">
          <p className="help">
            {target
              ? t(
                  language,
                  'Downloading keeps your selection. Use the masked copy to replace this reference in the tab only.',
                  'डाउनलोड करने से चुनी फ़ाइल नहीं बदलती। सिर्फ़ इस टैब में फ़ाइल बदलने के लिए ढकी हुई कॉपी इस्तेमाल करें।',
                )
              : t(
                  language,
                  'Downloading keeps selected files unchanged. Choose Replace in Records to use this PNG.',
                  'डाउनलोड करने से चुनी फ़ाइलें नहीं बदलतीं। यह PNG इस्तेमाल करने के लिए रिकॉर्ड में बदलें चुनें।',
                )}
          </p>
          {target && (
            <button
              type="button"
              className="btn primary"
              disabled={saving || pending || !masks.length}
              onClick={() => save('replace')}
            >
              {pageNumber
                ? t(
                    language,
                    'Use only masked page ' + pageNumber + ' for ',
                    'सिर्फ़ ढका पेज ' + pageNumber + ' लगाएँ · ',
                  )
                : t(language, 'Use masked copy for ', 'ढकी हुई कॉपी लगाएँ · ')}
              {target.label}
            </button>
          )}
        </div>
      )}
      {tooLarge && (
        <p className="field-error" role="alert">
          {t(
            language,
            'This PNG is over 10 MB. The selected file is unchanged. You can still download the copy.',
            'यह PNG 10 MB से बड़ी है। चुनी हुई फ़ाइल नहीं बदली। कॉपी फिर भी डाउनलोड कर सकते हैं।',
          )}
        </p>
      )}
      {saveFailed && (
        <p className="field-error" role="alert">
          {issueText(language, 'save')}
        </p>
      )}
    </div>
  );
}

export function PhotoMask({ language, onClose, records }: Props) {
  const choices = records ? selectedUploads(records.files) : [];
  const [pdf, setPdf] = useState<File>();
  const [pageNumber, setPageNumber] = useState<number>();
  const pdfTitle = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (pdf) pdfTitle.current?.focus();
  }, [pdf]);
  const [source, setSource] = useState<UploadKey>();
  const input = useRef<HTMLInputElement>(null);
  const choose = useRef<HTMLButtonElement>(null);
  const generation = useRef(0);
  const [photo, setPhoto] = useState<ImageBitmap | null>(null);
  const [opening, setOpening] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [issue, setIssue] = useState<Issue | null>(null);

  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  useEffect(() => () => photo?.close(), [photo]);
  useEffect(() => {
    if (issue && !opening) choose.current?.focus();
  }, [issue, opening]);

  const reset = useCallback((problem?: PhotoIssue) => {
    generation.current++;
    setPhoto(null);
    setPdf(undefined);
    setPageNumber(undefined);
    setSource(undefined);
    setIssue(problem ?? null);
    requestAnimationFrame(() => choose.current?.focus());
  }, []);

  async function open(files: File[], role?: UploadKey) {
    if (!files.length || opening) return;
    if (files.length !== 1) {
      setIssue('count');
      return;
    }
    const current = ++generation.current;
    setOpening(true);
    setIssue(null);
    try {
      const file = files[0];
      if (file.type === 'application/pdf') {
        const valid = await verifiedFile(file);
        if (current !== generation.current) return;
        if (!valid) {
          setIssue(file.size > MAX_FILE_BYTES ? 'large' : 'format');
          return;
        }
        setSource(role);
        setPdf(file);
        return;
      }
      const problem = await photoIssue(file);
      if (current !== generation.current) return;
      if (problem) {
        setIssue(problem);
        return;
      }
      const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
      if (current !== generation.current || !usableDimensions(image)) {
        image.close();
        if (current === generation.current) setIssue('dimensions');
        return;
      }
      setSource(role);
      setPhoto(image);
    } catch {
      if (current === generation.current) setIssue('unreadable');
    } finally {
      if (current === generation.current) setOpening(false);
    }
  }

  return (
    <Modal open onClose={onClose} labelledBy="mask-title" placement="wide">
      <div className="mask-tool">
        <DialogHeader
          title={t(language, 'Hide personal details', 'निजी जानकारी छिपाएँ')}
          id="mask-title"
          onClose={onClose}
          closeLabel={t(language, 'Close image tool', 'चित्र टूल बंद करें')}
        />
        <div className="dialog-body">
          {photo ? (
            <MaskEditor
              language={language}
              photo={photo}
              onReset={reset}
              fromRecords={!!records?.replace}
              pageNumber={pageNumber}
              target={
                source && records?.replace
                  ? { key: source, label: records.labels[source], replace: records.replace }
                  : undefined
              }
            />
          ) : pdf ? (
            <div className="mask-pdf">
              <p className="body-copy" ref={pdfTitle} tabIndex={-1}>
                {t(
                  language,
                  'Choose one page to make a PNG. Check what appears here against your original. Fields and annotations may be missing, including boxes that hide personal details.',
                  'PNG बनाने के लिए एक पेज चुनें। झलक को मूल PDF से मिलाएँ। कुछ फ़ील्ड और टिप्पणियाँ गायब हो सकती हैं, जिनमें निजी जानकारी ढकने वाले बॉक्स भी शामिल हैं।',
                )}
              </p>
              <button className="text-button" type="button" onClick={() => reset()}>
                {t(language, 'Choose another file', 'दूसरी फ़ाइल चुनें')}
              </button>
              <LocalPdf
                file={pdf}
                language={language}
                onChoose={(bitmap, number) => {
                  setPageNumber(number);
                  setPhoto(bitmap);
                  setPdf(undefined);
                }}
              />
            </div>
          ) : (
            <div className="mask-picker">
              <p className="body-copy">
                {t(
                  language,
                  'Cover private details on a photo, screenshot or one PDF page. Save a separate PNG with solid black boxes.',
                  'फ़ोटो, स्क्रीनशॉट या PDF के एक पेज पर निजी जानकारी ढकें। काले बॉक्स वाली नई PNG कॉपी सहेजें।',
                )}
              </p>
              {records && choices.length > 0 && (
                <div className="mask-sources">
                  <h3 className="h3">{t(language, 'From your records', 'आपके रिकॉर्ड से')}</h3>
                  {choices.map(([key, file]) => (
                    <button
                      type="button"
                      key={key}
                      className="text-button"
                      disabled={opening}
                      onClick={() => void open([file], key)}
                    >
                      <Icon name={file.type === 'application/pdf' ? 'file' : 'photo'} size={20} />
                      <span>
                        <strong>{records.labels[key]}</strong> <bdi>{file.name}</bdi>
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <div
                className="mask-drop"
                data-dragging={dragging}
                aria-busy={opening}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  void open(Array.from(event.dataTransfer.files));
                }}
              >
                <Icon name="mask" size={40} />
                <input
                  id="mask-file"
                  type="file"
                  hidden
                  accept="image/jpeg,image/png,application/pdf"
                  aria-label={t(language, 'File to mask', 'जानकारी छिपाने की फ़ाइल')}
                  ref={input}
                  onChange={(event) => {
                    const files = Array.from(event.currentTarget.files ?? []);
                    event.currentTarget.value = '';
                    void open(files);
                  }}
                />
                <button
                  className="btn primary"
                  type="button"
                  ref={choose}
                  disabled={opening}
                  onClick={() => input.current?.click()}
                  aria-describedby={issue ? 'mask-file-error' : 'mask-formats'}
                >
                  {opening
                    ? t(language, 'Opening image…', 'चित्र खुल रहा है…')
                    : t(language, 'Choose image or PDF', 'चित्र या PDF चुनें')}
                </button>
                <p className="help" id="mask-formats">
                  {t(
                    language,
                    'JPG, PNG or PDF · Up to 10 MB. Photos up to 16 megapixels.',
                    'JPG, PNG या PDF · 10 MB तक। फ़ोटो 16 मेगापिक्सेल तक।',
                  )}
                </p>
              </div>
              {issue && (
                <p className="field-error" id="mask-file-error" role="alert">
                  {issueText(language, issue)}
                </p>
              )}
              <p className="mask-privacy help">
                <Icon name="lock" size={18} />
                {t(
                  language,
                  'Your file stays in this tab. Keep the original for the issuing authority.',
                  'फ़ाइल इसी टैब में रहती है। जारी करने वाले विभाग के लिए मूल फ़ाइल सुरक्षित रखें।',
                )}
              </p>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
