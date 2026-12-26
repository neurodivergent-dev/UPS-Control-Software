export type ReportLevel = 'ok' | 'watch' | 'problem';

export interface AIReport {
  level: ReportLevel;
  summary: string;
  findings: { name: string; text: string }[];
}

/** What is kept of the last analysis. */
export interface SavedReport {
  text: string;
  at?: number;
  provider?: string;
}

/** Tells the model how to answer, so that the screen can show the parts. The keywords stay English in every language. */
export const reportFormat = (turkish: boolean) => (turkish
  ? `Yalnızca şu düzende yanıt ver, başka hiçbir şey yazma:
STATUS: ok, watch veya problem (bu üç sözcükten biri)
SUMMARY: En fazla 12 sözcüklük genel sonuç
- Akü: en fazla 12 sözcük
- Yük: en fazla 12 sözcük
- Sıcaklık: en fazla 12 sözcük
- Öneri: en fazla 12 sözcük
Her şey normalse ok, izlenmesi gereken bir şey varsa watch, hemen ilgilenmek gerekiyorsa problem yaz. STATUS dışındaki her şeyi Türkçe yaz. Gerekirse en çok iki madde daha ekle.`
  : `Answer only in this layout and write nothing else:
STATUS: ok, watch or problem (one of these three words)
SUMMARY: overall result in at most 12 words
- Battery: at most 12 words
- Load: at most 12 words
- Temperature: at most 12 words
- Advice: at most 12 words
Write ok when everything is normal, watch when something should be watched, problem when it needs attention now. Add at most two more points if needed.`);

const LEVELS: [ReportLevel, RegExp][] = [
  ['problem', /problem|sorun|critical|kritik/],
  ['watch', /watch|dikkat|izle|warning|uyarı/],
  ['ok', /\bok\b|iyi|good|normal/],
];

/** Some models print their reasoning before the answer. */
export const withoutThinking = (text: string) => text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

/** Reads the layout above. Null when the model did not keep to it; the text is then shown as it is. */
export const parseReport = (text: string): AIReport | null => {
  let level: ReportLevel | undefined;
  let summary = '';
  const findings: AIReport['findings'] = [];
  for (const raw of withoutThinking(text).split('\n')) {
    const line = raw.replace(/[*_`#]+/g, '').replace(/^\s*(?:[-•–]|\d+[.)])\s*/, '').trim();
    if (!line) continue;
    const [, name, value] = line.match(/^([^:]{2,28}):\s*(.+)$/) ?? [];
    if (!level && name && /^(status|durum)$/i.test(name)) {
      const word = value.replace(/İ/g, 'i').toLowerCase();
      level = LEVELS.find(([, words]) => words.test(word))?.[0];
    } else if (!summary && name && /^(summary|özet)$/i.test(name)) summary = value;
    else if (name) findings.push({ name, text: value });
    else if (findings.length) findings[findings.length - 1].text += ` ${line}`;
  }
  return level && summary && findings.length ? { level, summary, findings } : null;
};
