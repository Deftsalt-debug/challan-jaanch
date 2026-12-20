import type { KeyboardEvent } from 'react';

/** Joins class names, dropping falsy entries. */
export function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(' ');
}

/**
 * Arrow-key movement for a tab list or radio group: one stop in the tab order,
 * arrows (plus Home and End) move both focus and selection, as the ARIA
 * patterns for those roles expect. The options must be sibling elements.
 */
export function moveSelection(
  event: KeyboardEvent<HTMLElement>,
  index: number,
  count: number,
  select: (next: number) => void,
  vertical = true,
) {
  const forward = event.key === 'ArrowRight' || (vertical && event.key === 'ArrowDown');
  const back = event.key === 'ArrowLeft' || (vertical && event.key === 'ArrowUp');
  const next = forward
    ? (index + 1) % count
    : back
      ? (index - 1 + count) % count
      : event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? count - 1
          : null;
  if (next === null) return;
  event.preventDefault();
  select(next);
  (event.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
}

/** A row of mutually exclusive choices rendered as a segmented control. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  className,
  panelId,
}: {
  panelId: string;
  value: T;
  options: Array<{ id: T; label: string }>;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div className={cx('segmented', className)} role="tablist" aria-label={label}>
      {options.map((option, index) => (
        <button
          key={option.id}
          type="button"
          id={panelId + '-' + option.id}
          role="tab"
          aria-controls={panelId}
          aria-selected={value === option.id}
          tabIndex={value === option.id ? 0 : -1}
          onClick={() => onChange(option.id)}
          onKeyDown={(event) =>
            moveSelection(event, index, options.length, (next) => onChange(options[next].id), false)
          }
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
