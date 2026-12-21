import { useMutation } from '@tanstack/react-query';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useLanguage } from '../ui/language.ts';
import { money } from '../ui/money.ts';
import { Picture } from '../ui/picture.tsx';
import { type Answer, api } from './api.ts';
import { problemText, useTexts } from './texts.ts';

type Line = { from: 'customer'; text: string } | ({ from: 'shop' } & Answer);

const DRAWING_COLOR = '#8fb3d1';

export function Assistant() {
  const t = useTexts();
  const language = useLanguage();
  const { pathname } = useLocation();
  const dialog = useRef<HTMLDialogElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const [question, setQuestion] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const product = /^\/products\/([^/]+)/.exec(pathname)?.[1];

  const add = (line: Line) => setLines((before) => [...before, line]);
  const ask = useMutation({
    mutationFn: (text: string) => api.ask(text, language, product),
    onSuccess: (answer) => add({ from: 'shop', ...answer }),
    onError: (error) => add({ from: 'shop', text: problemText(t, error), products: [] }),
  });
  useEffect(() => end.current?.scrollIntoView({ block: 'nearest' }), [lines]);

  const send = (text: string) => {
    if (text.trim().length < 2 || ask.isPending) return;
    add({ from: 'customer', text: text.trim() });
    setQuestion('');
    ask.mutate(text.trim());
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    send(question);
  };

  // Nothing may cover the payment button.
  if (pathname === '/checkout') return null;
  return (
    <>
      <button
        type="button"
        className="fixed right-4 bottom-4 z-10 inline-flex min-h-12 items-center rounded-full bg-ink px-5 font-semibold text-paper shadow-lg sm:right-6 sm:bottom-6"
        onClick={() => dialog.current?.showModal()}
      >
        {t.ask}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="assistant-title"
        className="m-0 mt-auto h-[min(36rem,85dvh)] w-full max-w-none flex-col rounded-t-2xl border border-line bg-card text-ink backdrop:bg-black/45 open:flex sm:mr-6 sm:mb-6 sm:ml-auto sm:w-96 sm:rounded-2xl"
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="flex items-center justify-between border-b border-line py-2 pr-2 pl-5">
          <h2 id="assistant-title" className="text-lg">
            {t.assistant}
          </h2>
          <button
            type="button"
            className="min-h-11 px-3 text-muted hover:text-ink"
            onClick={() => dialog.current?.close()}
          >
            {t.close}
          </button>
        </div>
        <div className="flex grow flex-col overflow-y-auto p-5" aria-live="polite">
          <p className="text-muted">{t.assistantIntro}</p>
          {lines.length === 0 && (
            <div className="mt-4 grid justify-items-start gap-2">
              {t.suggestions.map((text) => (
                <button
                  key={text}
                  type="button"
                  className="button-quiet text-left text-sm"
                  onClick={() => send(text)}
                >
                  {text}
                </button>
              ))}
            </div>
          )}
          {lines.map((line, index) =>
            line.from === 'customer' ? (
              <p
                key={index}
                className="mt-4 ml-8 self-end rounded-xl rounded-br-none bg-ink px-4 py-2.5 text-paper"
              >
                {line.text}
              </p>
            ) : (
              <div key={index} className="mt-4 mr-6">
                <p className="rounded-xl rounded-bl-none bg-paper px-4 py-2.5">{line.text}</p>
                {line.products.map((found) => (
                  <Link
                    key={found.slug}
                    to={`/products/${found.slug}`}
                    className="mt-2 flex items-center gap-3 overflow-hidden rounded-lg border border-line pr-4 hover:border-ink"
                    onClick={() => dialog.current?.close()}
                  >
                    <Picture product={found} color={DRAWING_COLOR} className="max-w-16" />
                    <span className="grow text-sm font-medium">{found.name[language]}</span>
                    <span className="text-sm font-semibold whitespace-nowrap">
                      {money(found.price)}
                    </span>
                  </Link>
                ))}
              </div>
            ),
          )}
          {ask.isPending && <p className="mt-4 text-muted">…</p>}
          <div ref={end} />
        </div>
        <form className="flex gap-2 border-t border-line p-3" onSubmit={submit}>
          <input
            className="field"
            aria-label={t.question}
            placeholder={t.question}
            maxLength={300}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
          />
          <button type="submit" className="button" disabled={ask.isPending}>
            {t.send}
          </button>
        </form>
      </dialog>
    </>
  );
}
