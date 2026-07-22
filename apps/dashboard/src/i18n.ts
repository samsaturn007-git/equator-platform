import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import hi from "./locales/hi.json";
import hinglish from "./locales/hinglish.json";

/**
 * DSH: hinglish is a FIRST-CLASS locale, not a fallback. Owner-facing copy
 * must never contain internal jargon (a CI banned-words lint arrives with
 * the copy deck — PRD-05).
 */
void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
    hinglish: { translation: hinglish },
  },
  lng: "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

export default i18n;
