import "server-only";
import sanitizeHtml from "sanitize-html";

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&#39;");
}

function markdownInline(value: string) {
  return escapeHtml(value)
    // Generate plain <a> tags without class attribute
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

function splitInlineNumberedSteps(html: string) {
  return html.replace(/<p(\s[^>]*)?>([\s\S]*?)<\/p>/gi, (paragraph, attributes = "", content: string) => {
    const stepPattern = /<(strong|b)\b[^>]*>\s*step\s+\d+\s*:?\s*<\/\1>/gi;
    const markers = [...content.matchAll(stepPattern)];
    if (!markers.length) return paragraph;

    const paragraphs: string[] = [];
    const firstMarkerIndex = markers[0].index ?? 0;
    const introduction = content.slice(0, firstMarkerIndex).trim();
    if (introduction) paragraphs.push(`<p${attributes}>${introduction}</p>`);

    markers.forEach((marker, index) => {
      const start = marker.index ?? 0;
      const end = index + 1 < markers.length ? markers[index + 1].index ?? content.length : content.length;
      const step = content.slice(start, end).trim();
      if (step) paragraphs.push(`<p${attributes}>${step}</p>`);
    });

    return paragraphs.join("");
  });
}

export function smartAnswerContentToSafeHtml(content: string) {
  const input = content.trim();
  if (!input) return "";
  const hasHtml = /<\/?[a-z][\s\S]*>/i.test(input);
  const hasBlockHtml = /<\/?(?:p|ul|ol|li|h[1-6]|blockquote)\b/i.test(input);
  const html = hasHtml
    ? hasBlockHtml ? input : `<p>${input}</p>`
    : input.split(/\n\s*\n/).map((block) => {
        const lines = block.split("\n");
        if (lines.length > 0 && lines.every((line) => /^\s*[-*]\s+/.test(line))) {
          return `<ul>${lines.map((line) => `<li>${markdownInline(line.replace(/^\s*[-*]\s+/, ""))}</li>`).join("")}</ul>`;
        }
        return `<p>${lines.map(markdownInline).join("<br>")}</p>`;
      }).join("");

  const formattedHtml = splitInlineNumberedSteps(html);

  return sanitizeHtml(formattedHtml, {
    allowedTags: ["a", "b", "blockquote", "br", "code", "em", "h2", "h3", "li", "ol", "p", "strong", "ul"],
    // ✅ Add "class" to allowed attributes for <a> tags
    allowedAttributes: { a: ["href", "name", "target", "rel", "class"] },
    allowedSchemes: ["http", "https", "mailto", "tel"],
  });
}