"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  parseSmartAnswerText,
  smartAnswerGraphToMermaid,
  type SmartAnswerGraph,
} from "@/lib/smart-answer-graph";

type Props = {
  text: string;
  graph?: SmartAnswerGraph;
  ariaLabel?: string;
  className?: string;
  emptyMessage?: string;
};

const MIN_ZOOM = 0.6;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.2;

function AccessibleDecisionTree({ graph }: { graph: SmartAnswerGraph }) {
  const nodesById = new Map(graph.nodes.map((node) => [node.id, node]));
  const questions = graph.nodes.filter((node) => node.kind === "question");
  const outcomes = graph.nodes.filter((node) => node.kind === "outcome");

  if (!graph.nodes.length) return null;

  return (
    <ul className="govuk-list govuk-list--bullet">
      {questions.map((question) => {
        const branches = graph.edges.filter((edge) => edge.from === question.id);
        return (
          <li key={question.id}>
            <strong>Question:</strong> {question.label}
            {branches.length ? (
              <ul className="govuk-list govuk-list--bullet">
                {branches.map((branch, index) => {
                  const target = nodesById.get(branch.to);
                  const destination = branch.broken
                    ? `missing destination "${branch.to}"`
                    : target
                      ? `${target.kind === "outcome" ? "outcome" : "question"}: ${target.label}`
                      : branch.to;
                  return (
                    <li key={`${branch.from}-${index}`}>
                      {branch.label}: go to {destination}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <span> This question has no answer routes.</span>
            )}
          </li>
        );
      })}
      {outcomes.map((outcome) => (
        <li key={outcome.id}>
          <strong>Outcome:</strong> {outcome.label}
        </li>
      ))}
    </ul>
  );
}

export default function SmartAnswerDiagram({
  text,
  graph: providedGraph,
  ariaLabel = "Decision tree flowchart showing questions and outcomes",
  className,
  emptyMessage = "No decision tree is available for this service yet.",
}: Props) {
  const componentId = useId();
  const renderIdRef = useRef(`smartAnswerDiagram${componentId.replace(/[^a-zA-Z0-9]/g, "")}`);
  const renderCountRef = useRef(0);
  const hostRef = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState(true);
  const [zoom, setZoom] = useState(1);

  const graph = useMemo(
    () => providedGraph ?? parseSmartAnswerText(text ?? ""),
    [providedGraph, text],
  );
  const mermaidSource = useMemo(() => smartAnswerGraphToMermaid(graph), [graph]);
  const isEmpty = graph.nodes.length === 0;

  useEffect(() => {
    let cancelled = false;

    async function renderDiagram() {
      if (!mermaidSource || isEmpty) {
        setSvg("");
        setError(null);
        setIsRendering(false);
        return;
      }

      setIsRendering(true);
      setError(null);

      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: "base",
          flowchart: {
            curve: "basis",
          },
          themeVariables: {
            fontFamily: '"GDS Transport", Arial, sans-serif',
            fontSize: "16px",
            primaryColor: "#ffffff",
            primaryTextColor: "#0b0c0c",
            primaryBorderColor: "#0b0c0c",
            lineColor: "#0b0c0c",
            secondaryColor: "#cce2d8",
            tertiaryColor: "#f3f2f1",
          },
        });

        renderCountRef.current += 1;
        const { svg: renderedSvg } = await mermaid.render(
          `${renderIdRef.current}${renderCountRef.current}`,
          mermaidSource,
        );
        if (cancelled) return;
        setSvg(renderedSvg);
      } catch (renderError) {
        if (cancelled) return;
        console.error("[v0] SmartAnswerDiagram could not render Mermaid SVG:", renderError);
        setSvg("");
        setError(
          renderError instanceof Error && renderError.message
            ? renderError.message
            : "The decision tree could not be rendered.",
        );
      } finally {
        if (!cancelled) setIsRendering(false);
      }
    }

    void renderDiagram();
    return () => {
      cancelled = true;
    };
  }, [isEmpty, mermaidSource]);

  useEffect(() => {
    const svgElement = hostRef.current?.querySelector("svg") as SVGSVGElement | null;
    if (!svgElement) return;

    const viewBox = svgElement.viewBox?.baseVal;
    const naturalWidth = viewBox?.width || Number.parseFloat(svgElement.getAttribute("width") || "0") || 0;
    const naturalHeight = viewBox?.height || Number.parseFloat(svgElement.getAttribute("height") || "0") || 0;

    svgElement.style.maxWidth = "none";
    svgElement.style.display = "block";
    if (naturalWidth > 0 && naturalHeight > 0) {
      svgElement.style.width = `${naturalWidth * zoom}px`;
      svgElement.style.height = `${naturalHeight * zoom}px`;
    }
    svgElement.setAttribute("role", "presentation");
    svgElement.setAttribute("aria-hidden", "true");
    svgElement.setAttribute("focusable", "false");
  }, [svg, zoom]);

  if (isEmpty) {
    return (
      <div className={className}>
        <div className="govuk-inset-text">{emptyMessage}</div>
      </div>
    );
  }

  const changeZoom = (delta: number) => {
    setZoom((current) => {
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, current + delta));
      return Math.round(next * 100) / 100;
    });
  };

  const downloadSvg = () => {
    const svgElement = hostRef.current?.querySelector("svg") as SVGSVGElement | null;
    if (!svgElement) return;

    const clone = svgElement.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const viewBox = svgElement.viewBox?.baseVal;
    if (viewBox?.width && viewBox?.height) {
      clone.setAttribute("width", String(viewBox.width));
      clone.setAttribute("height", String(viewBox.height));
    }
    clone.style.width = "";
    clone.style.height = "";
    clone.style.maxWidth = "none";
    clone.removeAttribute("aria-hidden");
    clone.setAttribute("role", "img");
    clone.setAttribute("aria-label", ariaLabel);

    const markup = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "smart-answer-decision-tree.svg";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={className}>
      <div className="govuk-button-group govuk-!-margin-bottom-3">
        <button
          type="button"
          className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0"
          onClick={() => changeZoom(ZOOM_STEP)}
          disabled={!svg || zoom >= MAX_ZOOM}
        >
          Zoom in
        </button>
        <button
          type="button"
          className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0"
          onClick={() => changeZoom(-ZOOM_STEP)}
          disabled={!svg || zoom <= MIN_ZOOM}
        >
          Zoom out
        </button>
        <button
          type="button"
          className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0"
          onClick={() => setZoom(1)}
          disabled={!svg || zoom === 1}
        >
          Reset
        </button>
        <button
          type="button"
          className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0"
          onClick={downloadSvg}
          disabled={!svg}
        >
          Download SVG
        </button>
        <span className="govuk-body-s govuk-!-margin-bottom-0" aria-live="polite">
          {Math.round(zoom * 100)}%
        </span>
      </div>

      {error ? (
        <div className="govuk-inset-text" role="status">
          We could not draw the decision tree. The accessible text version below lists the same
          questions and outcomes.
        </div>
      ) : null}

      <div
        role="img"
        aria-label={ariaLabel}
        aria-busy={isRendering}
        tabIndex={0}
        className="govuk-!-margin-bottom-4"
        style={{
          width: "100%",
          overflowX: "auto",
          WebkitOverflowScrolling: "touch",
          border: "1px solid #b1b4b6",
          backgroundColor: "#f3f2f1",
          padding: "1rem",
          boxSizing: "border-box",
        }}
      >
        {svg ? (
          <div ref={hostRef} dangerouslySetInnerHTML={{ __html: svg }} />
        ) : isRendering ? (
          <p className="govuk-body govuk-!-margin-bottom-0">Rendering decision tree...</p>
        ) : (
          <p className="govuk-body govuk-!-margin-bottom-0">The decision tree is not available.</p>
        )}
      </div>

      <details className="govuk-details">
        <summary className="govuk-details__summary">
          <span className="govuk-details__summary-text">View decision tree as accessible text</span>
        </summary>
        <div className="govuk-details__text">
          <AccessibleDecisionTree graph={graph} />
        </div>
      </details>
    </div>
  );
}
