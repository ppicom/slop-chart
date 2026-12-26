import {
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  createContext,
  useContext,
  useCallback,
  type ReactNode,
} from "react";
import { Link } from "react-router";
import { Icon, type IconName } from "../art/Icon";
import { messageFor } from "../api";

export function Brand() {
  return (
    <Link to="/" className="brand">
      <img width={47} height={40} src="/slime.svg" alt="" />
      Slop Chart
    </Link>
  );
}

export function Loading() {
  return (
    <div className="loading center" role="status">
      <img src="/slime.svg" width="56" alt="" />
      Loading…
    </div>
  );
}

export function ErrorBox({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p className="error-box" role="alert">
      {typeof error === "string" ? error : messageFor(error)}
    </p>
  );
}

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const guard = useRef(false);
  const run = async (action: () => Promise<unknown>) => {
    if (guard.current) return;
    guard.current = true;
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(e);
    } finally {
      guard.current = false;
      setBusy(false);
    }
  };
  return { run, busy, error, setError };
}

const ToastContext = createContext<((text: string) => void) | null>(null);
export const useToast = () => useContext(ToastContext)!;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState("");
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback((text: string) => {
    setMessage(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(""), 3800);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div role="status" aria-live="polite" className={message ? "toast" : "sr-only"}>
        {message && <Icon name="check" />}
        {message}
      </div>
    </ToastContext.Provider>
  );
}

interface ModalProps {
  title: string;
  icon?: IconName;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
  wide?: boolean;
}

export function Modal({ title, icon, children, onClose, busy, wide }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const startedOutside = useRef(false);
  useLayoutEffect(() => {
    const opener = document.activeElement;
    const dialog = ref.current!;
    dialog.showModal();
    const first = dialog.querySelector<HTMLElement>("[data-first]");
    first?.focus();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      className={wide ? "modal wide" : "modal"}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onPointerDown={(event) => {
        startedOutside.current = event.target === ref.current;
      }}
      onClick={(event) => {
        if (!busy && startedOutside.current && event.target === ref.current) onClose();
      }}
    >
      <div>
        <header className="modal-head">
          <h2 id="modal-title">
            {icon && <Icon name={icon} size={28} />}
            {title}
          </h2>
          <button
            type="button"
            className="icon-btn"
            disabled={busy}
            onClick={onClose}
            aria-label="Close dialog"
          >
            <Icon name="close" />
          </button>
        </header>
        <div className="modal-body stack">{children}</div>
      </div>
    </dialog>
  );
}

export function Popover({
  label,
  trigger,
  children,
  className = "",
  align = "right",
}: {
  label: string;
  trigger: ReactNode;
  className?: string;
  align?: "right" | "left";
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div ref={ref} className="popover">
      <button
        className={className}
        type="button"
        title={label}
        aria-label={label}
        ref={button}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {trigger}
      </button>
      {open && (
        <div
          className={"popover-list " + align}
          onClick={(e) => {
            if ((e.target as Element).closest("a,button")) {
              setOpen(false);
              button.current?.focus();
            }
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export function Empty({
  icon,
  title,
  children,
}: {
  icon: IconName;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty center">
      <Icon name={icon} size={36} />
      <h3>{title}</h3>
      {children}
    </div>
  );
}

export function CopyField({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div>
      <div className="copy-field">
        <input
          ref={input}
          aria-label={label}
          value={value}
          readOnly
          onFocus={(e) => e.target.select()}
        />
        <button
          className="btn yellow"
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setCopied(true);
              setTimeout(() => setCopied(false), 2500);
            } catch {
              input.current?.select();
              setManual(true);
            }
          }}
        >
          <Icon name={copied ? "check" : "copy"} />
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      {manual && <small>Select the link and copy it using your browser.</small>}
    </div>
  );
}
