import { useTranslation } from "react-i18next";
import { Link, Route, BrowserRouter, Routes } from "react-router-dom";

const LOCALES = ["en", "hi", "hinglish"] as const;

function Shell() {
  const { t, i18n } = useTranslation();
  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900">
      <header className="flex items-center justify-between border-b border-neutral-200 bg-white px-6 py-4">
        <div>
          <h1 className="text-xl font-semibold">{t("app.title")}</h1>
          <p className="text-sm text-neutral-500">{t("app.tagline")}</p>
        </div>
        <nav className="flex gap-2">
          {LOCALES.map((locale) => (
            <button
              key={locale}
              type="button"
              onClick={() => void i18n.changeLanguage(locale)}
              className={`rounded-md px-3 py-1 text-sm ${
                i18n.language === locale
                  ? "bg-neutral-900 text-white"
                  : "bg-neutral-100 hover:bg-neutral-200"
              }`}
            >
              {locale}
            </button>
          ))}
        </nav>
      </header>
      <main className="p-6">
        <ul className="grid max-w-xl gap-3">
          {(["nav.approvals", "nav.activity", "nav.conversations", "nav.settings"] as const).map(
            (key) => (
              <li
                key={key}
                className="rounded-lg border border-dashed border-neutral-300 bg-white p-4 text-neutral-600"
              >
                {t(key)} — arrives Weeks 9–14 (PRD-05)
              </li>
            ),
          )}
        </ul>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="*" element={<Shell />} />
      </Routes>
      {/* Link is imported so the router tree-shakes correctly once real routes land */}
      <span className="hidden">
        <Link to="/">.</Link>
      </span>
    </BrowserRouter>
  );
}
