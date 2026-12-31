import "server-only";

import { formatMessage, type Messages } from "@/i18n/create-i18n";
import { dictionaries } from "@/i18n/messages";
import { getI18n } from "@/i18n/server";

/** Stable identifier of an API error. Every code has a message per language. */
export type ErrorCode = keyof Messages["errors"];
export type FieldName = keyof Messages["fields"];

export interface ErrorParams {
  field?: FieldName;
  /** Bytes. */
  size?: number;
  min?: number;
  max?: number;
  type?: string;
  format?: string;
}

/** An expected failure. Its message is shown to the user, so keep it safe. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    readonly params: ErrorParams = {},
  ) {
    super(code);
  }
}

/** Error code and message in the language of the current request. */
export async function describeError(
  code: ErrorCode,
  { field, size, ...params }: ErrorParams = {},
): Promise<{ code: ErrorCode; message: string }> {
  const { locale, t, bytes } = await getI18n();
  return {
    code,
    message: formatMessage(locale, dictionaries[locale].errors[code], {
      ...params,
      ...(field && { field: t(`fields.${field}`) }),
      ...(size !== undefined && { size: bytes(size) }),
    }),
  };
}
