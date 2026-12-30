/** Loads the website's texts once, when the server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const [de, fr, es, pt, it, nl] = await Promise.all([
    import("./i18n/de.json"),
    import("./i18n/fr.json"),
    import("./i18n/es.json"),
    import("./i18n/pt.json"),
    import("./i18n/it.json"),
    import("./i18n/nl.json"),
  ]);
  globalThis.__callioLanguages = { de: de.default, fr: fr.default, es: es.default, pt: pt.default, it: it.default, nl: nl.default };
}
