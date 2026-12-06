import "server-only";
import { cache } from "react";
import { createI18n, DEFAULT_LOCALE, type I18n, type Locale } from "./core";

export const getLocale = async (): Promise<Locale> => DEFAULT_LOCALE;

export const getI18n = cache(async (): Promise<I18n> => createI18n(DEFAULT_LOCALE));
