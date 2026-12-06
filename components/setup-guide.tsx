"use client";

import { ChevronRight } from "lucide-react";
import { useId } from "react";
import { translate, useTranslation, type Language } from "@/lib/i18n";
import { setupGroups, setupSources } from "@/lib/setup-guide";

export function SetupGuide({ inDialog = false, fixedLanguage }: { inDialog?: boolean; fixedLanguage?: Language }) {
  const preferences = useTranslation();
  const language = fixedLanguage ?? preferences.language;
  const t = (key: string) => translate(language, key);
  const sectionId = useId();

  function jumpTo(id: string) {
    const heading = document.getElementById(`${sectionId}-${id}`);
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start" });
  }

  return (
    <div className={inDialog ? "setup-guide" : "page-content setup-guide"} lang={language === "zh" ? "zh-CN" : "en"}>
      {!inDialog && <h1>{t("Kart setup guide")}</h1>}
      <p className="lead">{t("Find what the driver feels, check the likely causes and pick one change for the next Run.")}</p>
      <div className="setup-jump" role="group" aria-label={t("Jump to setup topic")}>
        {setupGroups.map(group => (
          <button type="button" key={group.id} onClick={() => jumpTo(group.id)}>{group.title[language]}</button>
        ))}
      </div>
      <section className="summary-card" aria-labelledby="setup-baseline">
        <h2 id="setup-baseline">{t("Start from a baseline")}</h2>
        <ol>
          <li>{t("Use the setup sheet for your chassis, your tyre maker’s pressure guidance and your class rules. Check the kart before testing, especially after contact or a sudden handling change.")}</li>
          <li>{t("Record the corner, when it happens, track grip and tyre readings. Compare repeatable laps on the same tyre set in similar conditions.")}</li>
          <li>{t("Change one setting at a time. Save the starting values and use the Run experiment journal to record what changed, what you expected and what happened.")}</li>
        </ol>
        <p className="help-text">{t("Use the manufacturer’s fitment and torque instructions. Have a kart mechanic inspect steering or braking faults, looseness, or suspected damage before driving again.")}</p>
      </section>
      {setupGroups.map(group => (
        <section className="list-section setup-group" key={group.id} aria-labelledby={`${sectionId}-${group.id}`}>
          <div className="section-heading"><h2 id={`${sectionId}-${group.id}`} tabIndex={-1}>{group.title[language]}</h2></div>
          {group.topics.map(topic => (
            <details className="editor-section setup-topic" key={topic.id}>
              <summary><span>{topic.title[language]}</span><ChevronRight aria-hidden="true" /></summary>
              <div className="editor-body">
                <p>{topic.feels[language]}</p>
                <dl>
                  <dt>{t("Check first")}</dt><dd>{topic.check[language]}</dd>
                  <dt>{t("One test to try")}</dt><dd>{topic.try[language]}</dd>
                  <dt>{t("Compare next run")}</dt><dd>{topic.compare[language]}</dd>
                </dl>
                <ul className="setup-sources" aria-label={t("Sources")}>
                  {topic.sources.map(key => (
                    <li key={key}><a href={setupSources[key].url} target="_blank" rel="noreferrer">{setupSources[key].title[language]}</a></li>
                  ))}
                </ul>
              </div>
            </details>
          ))}
        </section>
      ))}
    </div>
  );
}
