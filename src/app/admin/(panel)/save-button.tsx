"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import styles from "../admin.module.css";

/** Where the Merchant was going when the unsaved changes stopped them. */
type Exit = { leave: () => void; leaveAfterSave: () => void };

/** The part of the browser's Navigation API that is used here. TypeScript doesn't have it yet. */
type NavigateEvent = Event & {
  navigationType: string;
  destination: { url: string; key: string };
};
type Navigation = EventTarget & { traverseTo: (key: string) => unknown };

type Save = { pending: boolean; exitRef: RefObject<Exit | undefined> };

/** useActionState for a form with a SaveButton. The action redirects once it has saved. */
export function useSave<State, Payload>(
  action: (previous: State | null, payload: Payload) => Promise<State>,
) {
  const exitRef = useRef<Exit>(undefined);
  const [state, submit, pending] = useActionState<State | null, Payload>(
    async (previous, payload) => {
      try {
        const failed = await action(previous as State | null, payload);
        exitRef.current = undefined; // The Merchant stays, to fix what couldn't be saved.
        return failed;
      } catch (error) {
        // Goes where the Merchant was going, instead of where the action redirects.
        if (isSaved(error)) exitRef.current?.leaveAfterSave();
        throw error;
      }
    },
    null,
  );
  return { state, submit, pending, save: { pending, exitRef } satisfies Save };
}

/** An action that saved ends with a redirect. One whose session has ended redirects to sign in. */
function isSaved(error: unknown): boolean {
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : "";
  return digest.startsWith("NEXT_REDIRECT;") && !digest.includes(";/admin/sign-in;");
}

/**
 * Saves the form it is in. It is disabled until the form differs from how it opened. From then on,
 * going to another page first asks whether to save.
 */
export function SaveButton(props: {
  save: Save;
  /** What the form holds outside its fields, such as a picked image. */
  extra?: unknown;
  /** Whether something in the form is still being prepared. */
  busy?: boolean;
  children: ReactNode;
}) {
  const { save, busy = false, children } = props;
  const { pending, exitRef } = save;
  const extra = JSON.stringify(props.extra);
  const router = useRouter();
  const button = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opened = useRef<string>(undefined);
  const latestExtra = useRef(extra);
  /** Set once the Merchant chose to leave. */
  const leaving = useRef(false);
  const [changed, setChanged] = useState(false);

  // After every render, because a render can change the fields.
  useEffect(() => {
    const form = button.current!.form!;
    opened.current ??= readFields(form, true) + extra;
    latestExtra.current = extra;
    const check = () =>
      setChanged(readFields(form, false) + latestExtra.current !== opened.current);
    // A click or a reset changes the fields only after its event, and maybe after another render.
    const checkLater = () => setTimeout(check);
    const onInput = () => {
      leaving.current = false; // Leaving failed, if the Merchant is still here.
      check();
    };
    check();
    form.addEventListener("input", onInput);
    form.addEventListener("click", checkLater);
    form.addEventListener("reset", checkLater);
    return () => {
      form.removeEventListener("input", onInput);
      form.removeEventListener("click", checkLater);
      form.removeEventListener("reset", checkLater);
    };
  });

  useEffect(() => {
    if (!changed || pending) return;
    const form = button.current!.form;
    const stop = (event: Event, next: Exit) => {
      event.preventDefault();
      event.stopPropagation();
      exitRef.current = next;
      dialog.current?.showModal();
    };

    function onClick(event: MouseEvent) {
      const link = event.target instanceof Element && event.target.closest("a");
      if (leaving.current || !link || !link.href || link.target || link.download) return;
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (link.origin !== location.origin || link.pathname === location.pathname) return;
      const href = link.pathname + link.search + link.hash;
      stop(event, { leave: () => link.click(), leaveAfterSave: () => router.push(href) });
    }
    // The sign-out button is a form of its own.
    function onSubmit(event: SubmitEvent) {
      const other = event.target as HTMLFormElement;
      if (leaving.current || other === form) return;
      const leave = () => other.requestSubmit();
      stop(event, { leave, leaveAfterSave: () => setTimeout(leave) });
    }
    // The browser's back and forward buttons.
    function onNavigate(event: Event) {
      const { navigationType, destination } = event as NavigateEvent;
      if (leaving.current || navigationType !== "traverse" || !event.cancelable) return;
      const { pathname, search, hash } = new URL(destination.url);
      if (pathname === location.pathname) return;
      stop(event, {
        leave: () => navigation!.traverseTo(destination.key),
        leaveAfterSave: () => router.push(pathname + search + hash),
      });
    }
    // Closing or reloading the tab. The browser shows its own warning.
    function onBeforeUnload(event: Event) {
      if (!leaving.current) event.preventDefault();
    }

    const { navigation } = window as { navigation?: Navigation };
    // On the window and while capturing, so that they come before the links' own handlers.
    window.addEventListener("click", onClick, true);
    window.addEventListener("submit", onSubmit, true);
    window.addEventListener("beforeunload", onBeforeUnload);
    navigation?.addEventListener("navigate", onNavigate);
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("beforeunload", onBeforeUnload);
      navigation?.removeEventListener("navigate", onNavigate);
    };
  }, [changed, pending, exitRef, router]);

  const stay = () => {
    exitRef.current = undefined;
    dialog.current?.close();
  };

  return (
    <>
      <button ref={button} className={styles.primary} disabled={!changed || pending || busy}>
        {pending ? "שומר…" : children}
      </button>
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby="unsaved-title"
        aria-describedby="unsaved-text"
        onCancel={() => {
          exitRef.current = undefined;
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) stay();
        }}
      >
        <div className={styles.dialogBody}>
          <h2 id="unsaved-title">יש שינויים שלא נשמרו</h2>
          <p id="unsaved-text">לשמור אותם לפני שעוברים לעמוד אחר?</p>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.primary}
              disabled={busy}
              onClick={() => {
                dialog.current?.close();
                button.current!.form!.requestSubmit();
              }}
            >
              שמירה
            </button>
            <button
              type="button"
              className={styles.secondary}
              onClick={() => {
                const next = exitRef.current;
                stay();
                leaving.current = true;
                next?.leave();
              }}
            >
              ללא שמירה
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}

/**
 * What the fields of a form hold now, or held when it opened. That is read from their defaults,
 * because the Merchant can type before the page is ready. A field with data-helper isn't saved.
 */
function readFields(form: HTMLFormElement, asOpened: boolean): string {
  const values: (string | boolean)[] = [];
  for (const field of form.elements) {
    if (field instanceof HTMLElement && "helper" in field.dataset) continue;
    if (field instanceof HTMLSelectElement) {
      const options = [...field.options];
      const first = options.find((option) => option.defaultSelected) ?? options[0];
      values.push((asOpened ? first?.value : field.value) ?? "");
    } else if (field instanceof HTMLTextAreaElement) {
      values.push((asOpened ? field.defaultValue : field.value).replaceAll("\r\n", "\n"));
    } else if (field instanceof HTMLInputElement && field.type !== "file") {
      if (field.type === "checkbox" || field.type === "radio") {
        values.push(asOpened ? field.defaultChecked : field.checked);
      } else {
        const value = asOpened ? field.defaultValue : field.value;
        values.push(field.type === "color" ? value.toLowerCase() : value);
      }
    }
  }
  return JSON.stringify(values);
}
