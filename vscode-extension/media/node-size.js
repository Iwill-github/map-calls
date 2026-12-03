"use strict";

const mapCallsSizing = (() => {
  const wordSegmenter = new Intl.Segmenter(undefined, { granularity: "word" });

  function textWidth(label) {
    return Array.from(label).reduce(
      (width, c) => width + (c.codePointAt(0) > 255 ? 14 : 8.5),
      0,
    );
  }

  function wrapDescription(paragraphs, width, measure) {
    const lines = [];
    for (const paragraph of paragraphs) {
      let line = "";
      for (const word of paragraph) {
        const next = line + (line ? word : word.trimStart());
        if (line && measure(next) > width) {
          lines.push(line);
          line = word.trimStart();
        } else {
          line = next;
        }
      }
      lines.push(line);
    }
    return lines;
  }

  function nodeSize(node, showDescription, size, measureText = textWidth) {
    const measure = (text) => Math.ceil(measureText(text, "node-description"));
    const padding = 28;
    const paragraphs = showDescription && node.description.trim()
      ? node.description.split(/\r?\n/).map(line => line.trim().replace(/\s+/g, " "))
      : [];
    const words = paragraphs.map(line => (line.match(/ *\S+/g) ?? []).flatMap(word => {
      if (!/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(word)) return [word];
      const parts = Array.from(wordSegmenter.segment(word.trimStart()), ({ segment }) => segment);
      if (word.startsWith(" ")) parts[0] = " " + parts[0];
      return parts;
    }));
    const widest = (lines) => lines.reduce((max, text) => Math.max(max, measure(text)), 0);
    const wordWidth = words.reduce((max, line) => Math.max(max, widest(line.map(word => word.trimStart()))), 0);
    const descriptionWidth = widest(paragraphs) + padding;
    let width = Math.max(168, Math.ceil(measureText(node.name, "node-name")) + 68,
      wordWidth + padding, size?.width ?? Math.min(360, descriptionWidth));
    let description = wrapDescription(words, width - padding, measure);
    const wider = Math.min(384, descriptionWidth);
    if (size?.width === undefined && width < wider) {
      const fewerLines = wrapDescription(words, wider - padding, measure);
      if (fewerLines.length < description.length) {
        width = Math.max(width, widest(fewerLines) + padding);
        description = fewerLines;
      }
    }
    const height = Math.max(60 + description.length * 16, size?.height ?? 0);
    return { width, height, description };
  }

  return { textWidth, nodeSize };
})();

if (typeof module !== "undefined") module.exports = mapCallsSizing;
