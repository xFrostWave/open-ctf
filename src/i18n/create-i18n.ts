import { createElement, Fragment, type ReactNode } from "react";

import {
  formatBytes,
  formatNumber,
  formatTimestamp,
  type TimePrecision,
} from "./format.ts";
import { localize, type Locale, type LocalizedText } from "./locale.ts";
import type { en } from "./messages/en.ts";

type Source = typeof en;

export type Namespace = keyof Source;

type Widen<T> = T extends string
  ? string
  : { readonly [Key in keyof T]: Widen<T[Key]> };

/** Shape of a complete dictionary. English defines the keys. */
export type Messages = Widen<Source>;

/** "namespace.key" of every message in the given namespaces. */
export type MessageKey<N extends Namespace = Namespace> = {
  [M in N]: `${M}.${keyof Source[M] & string}`;
}[N];

type MessageAt<Key> = Key extends `${infer N}.${infer M}`
  ? N extends Namespace
    ? M extends keyof Source[N]
      ? Source[N][M]
      : never
    : never
  : never;

type Placeholder<Message> = Message extends string
  ? Message extends `${string}{${infer Name}}${infer Rest}`
    ? Name | Placeholder<Rest>
    : never
  : "count" | Placeholder<Message[keyof Message]>;

type Params<Key, Value> = [Placeholder<MessageAt<Key>>] extends [never]
  ? []
  : [params: Record<Placeholder<MessageAt<Key>>, Value>];

/** A message, or its singular and plural forms chosen by `count`. */
export type Message = string | { readonly one: string; readonly other: string };

const PLACEHOLDER = /\{(\w+)\}/;

/** Splits "a {b} c" into ["a ", "b", " c"]. Odd positions are placeholders. */
function split(message: string): string[] {
  return message.split(PLACEHOLDER);
}

export function formatMessage(
  locale: Locale,
  message: Message,
  params: Readonly<Record<string, string | number>> = {},
): string {
  return split(selectForm(locale, message, params.count))
    .map((part, index) => {
      if (index % 2 === 0) return part;
      const value = params[part];
      return typeof value === "number" ? formatNumber(locale, value) : value;
    })
    .join("");
}

function selectForm(locale: Locale, message: Message, count: unknown): string {
  if (typeof message === "string") return message;
  const rule = new Intl.PluralRules(locale).select(Number(count));
  return rule === "one" ? message.one : message.other;
}

/** Translations and formats of one language, limited to `N` namespaces. */
export function createI18n<N extends Namespace>(
  locale: Locale,
  messages: Pick<Messages, N>,
) {
  function find(key: string): Message {
    const [namespace, name] = key.split(".") as [N, string];
    return (messages[namespace] as Record<string, Message>)[name];
  }

  return {
    locale,
    t: <Key extends MessageKey<N>>(
      key: Key,
      ...[params]: Params<Key, string | number>
    ): string => formatMessage(locale, find(key), params),
    /** Like `t`, but placeholders can be elements such as links. */
    rich: <Key extends MessageKey<N>>(
      key: Key,
      ...[nodes]: Params<Key, ReactNode>
    ): ReactNode =>
      split(find(key) as string).map((part, index) =>
        createElement(
          Fragment,
          { key: index },
          index % 2 === 0
            ? part
            : (nodes as Record<string, ReactNode> | undefined)?.[part],
        ),
      ),
    number: (value: number) => formatNumber(locale, value),
    bytes: (value: number) => formatBytes(locale, value),
    /** Timestamp in UTC, without the "UTC" suffix. */
    utc: (iso: string, precision?: TimePrecision) =>
      formatTimestamp(locale, iso, { precision }),
    localize: (text: LocalizedText) => localize(text, locale),
  };
}

export type I18n<N extends Namespace = Namespace> = ReturnType<
  typeof createI18n<N>
>;
