import { cookies } from "next/headers";
import { normalizeLocale, type Locale } from "./i18n";

export function getServerLocale(): Locale {
  try {
    const raw = cookies().get("kash_lang")?.value;
    return normalizeLocale(raw);
  } catch {
    return "pt-BR";
  }
}
