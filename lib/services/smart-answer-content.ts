import "server-only";
import sanitizeHtml from "sanitize-html";

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&#39;");
}

function markdownInline(value: string) {
  return escapeHtml(value)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

export function smartAnswerContentToSafeHtml(content: string) {
  const input = content.trim();
  if (!input) return "";
  const hasHtml = /<\/?[a-z][\s\S]*>/i.test(input);
  const html = hasHtml
    ? input
    : input.split(/\n\s*\n/).map((block) => {
        const lines = block.split("\n");
        if (lines.length > 0 && lines.every((line) => /^\s*[-*]\s+/.test(line))) {
          return `<ul>${lines.map((line) => `<li>${markdownInline(line.replace(/^\s*[-*]\s+/, ""))}</li>`).join("")}</ul>`;
        }
        return `<p>${lines.map(markdownInline).join("<br>")}</p>`;
      }).join("");

  return sanitizeHtml(html, {
    allowedTags: ["a", "b", "blockquote", "br", "code", "em", "h2", "h3", "li", "ol", "p", "strong", "ul"],
    allowedAttributes: { a: ["href", "name", "target", "rel"] },
    allowedSchemes: ["http", "https", "mailto"],
    transformTags: { a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }) },
  });
}
