/**Form primitives: 44px inputs, 12px radius, visible focus and error states.*/

import { AlertCircle, CalendarDays, Clock3 } from "lucide-react";
import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

import { cn } from "@/utils/cn";
import { formatDate } from "@/utils/format";

const MONTHS_UZ = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr",
];

/**Visible, Uzbek-locale rendering of a native picker value.
 *
 * Native date/month/time inputs render in the browser locale (e.g. "December
 * 2026", "12/20/2026, 02:20 PM"), which contradicts the rest of the Uzbek UI.
 * The formatted value is shown instead; the native control stays underneath.
 */
function formatPickerValue(type: string, value: string): string {
  if (type === "month") {
    const [year, month] = value.split("-");
    const index = Number(month) - 1;
    return MONTHS_UZ[index] ? `${MONTHS_UZ[index]} ${year}` : "";
  }
  if (type === "datetime-local") {
    const [date, time = ""] = value.split("T");
    if (!date) return "";
    return `${formatDate(date)} ${time.slice(0, 5)}`.trim();
  }
  if (type === "time") return value.slice(0, 5);
  return value ? formatDate(value) : "";
}

const PICKER_PLACEHOLDER: Record<string, string> = {
  date: "kk.oo.yyyy",
  month: "oy.yyyy",
  "datetime-local": "kk.oo.yyyy ss:mm",
  time: "ss:mm",
};

/**Native picker under a formatted facade: keyboard, mobile picker and
 * min/max/required all stay on the real input. */
function NativePickerInput({
  type,
  className,
  value,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { value: string }) {
  const icon =
    type === "time" || type === "datetime-local" ? (
      <Clock3 size={16} className="shrink-0 text-ink-500" />
    ) : (
      <CalendarDays size={16} className="shrink-0 text-ink-500" />
    );
  return (
    <div className={cn("relative", className)}>
      <span
        aria-hidden="true"
        className={cn(
          base,
          "pointer-events-none flex items-center justify-between gap-2 pr-3",
          !value && "text-ink-500",
        )}
      >
        <span className="tabular-nums">
          {value ? formatPickerValue(type ?? "", value) : PICKER_PLACEHOLDER[type ?? ""]}
        </span>
        {icon}
      </span>
      <input
        type={type}
        value={value}
        {...props}
        className="absolute inset-0 h-full w-full cursor-pointer rounded-input opacity-0 focus-visible:outline-none"
        onClick={(event) => {
          const input = event.currentTarget;
          if (typeof input.showPicker === "function") {
            try {
              input.showPicker();
            } catch {
              // Not opened by a user gesture: the native focus still works.
            }
          }
        }}
      />
    </div>
  );
}

const base =
  "min-h-11 w-full rounded-input border border-input bg-white px-3 text-base text-ink placeholder:text-ink-500 focus:border-indigo focus:outline-none focus:ring-4 focus:ring-cornflower disabled:bg-fog disabled:text-ink-500 aria-[invalid=true]:border-absent aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-absent-bg";

export function Label({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-label text-ink-600">
      {children}
    </label>
  );
}

/**Controlled date input that always reads dd.mm.yyyy (see NativePickerInput).*/
export function DateInput({
  className,
  value,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { value: string }) {
  return <NativePickerInput type="date" className={className} value={value} {...props} />;
}

const PICKER_TYPES = new Set(["date", "month", "time", "datetime-local"]);

export function Input({ className, type, value, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  if (type && PICKER_TYPES.has(type) && typeof value === "string") {
    return <NativePickerInput type={type} className={className} value={value} {...props} />;
  }
  return <input type={type} value={value} className={cn(base, className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(base, "select-chevron", className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(base, "min-h-24 py-2", className)} {...props} />;
}

export function Checkbox({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input type="checkbox" className={cn("h-6 w-6 shrink-0 accent-indigo", className)} {...props} />
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1 flex items-center gap-1.5 text-label text-absent" role="alert">
      <AlertCircle size={14} aria-hidden="true" />
      {message}
    </p>
  );
}
