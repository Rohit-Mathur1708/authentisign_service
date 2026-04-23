import {
  HeaderConfig,
  FooterConfig,
  LayoutBlock,
} from "./header-footer-presets";
import {
  DEFAULT_HEADER_ZONE,
  DEFAULT_FOOTER_ZONE,
  resolveZoneHeights,
} from "@/lib/pagination-engine";

interface Props {
  headerConfig: HeaderConfig;
  footerConfig: FooterConfig;
  zoom: number;
  pageWidth: number;
  pageHeight: number;
  currentPage: number;
  totalPages: number;
}

/** Zone heights for header / footer overlays (in CSS px at zoom=1).
 *  Re-exported from the single source of truth in pagination-engine.
 */
export const HEADER_ZONE_PT = DEFAULT_HEADER_ZONE;
export const FOOTER_ZONE_PT = DEFAULT_FOOTER_ZONE;
const SIDE_MARGIN_PT = 36;
const INNER_PAD_PT = 4;

function resolveBlockValue(
  block: LayoutBlock,
  currentPage: number,
  totalPages: number,
): string {
  switch (block.type) {
    case "page-number":
      if (block.value === "page-only") return `Page ${currentPage}`;
      if (block.value === "dash") return `— ${currentPage} —`;
      return `Page ${currentPage} of ${totalPages}`;
    case "date":
      return block.value || new Date().toLocaleDateString();
    case "company-name":
      return block.value || "Company Name";
    case "legal-note":
      return block.value || "Legal disclaimer";
    default:
      return block.value || "";
  }
}

function BlockRow({
  block,
  zoom,
  currentPage,
  totalPages,
}: {
  block: LayoutBlock;
  zoom: number;
  currentPage: number;
  totalPages: number;
}) {
  if (block.type === "divider") {
    return (
      <div style={{ padding: `${1 * zoom}px ${SIDE_MARGIN_PT * zoom}px` }}>
        <div
          style={{
            height: 1,
            background: "rgba(124, 58, 237, 0.25)",
          }}
        />
      </div>
    );
  }

  if (block.type === "spacer") {
    return <div style={{ height: 4 * zoom }} />;
  }

  if (block.type === "logo") {
    const w = (block.imageWidth ?? 80) * zoom;
    const h = (block.imageHeight ?? 28) * zoom;
    const justify =
      block.align === "right"
        ? "flex-end"
        : block.align === "center"
          ? "center"
          : "flex-start";
    return (
      <div
        style={{
          display: "flex",
          justifyContent: justify,
          padding: `0 ${SIDE_MARGIN_PT * zoom}px`,
        }}
      >
        {block.imageUrl ? (
          <img
            src={block.imageUrl}
            alt="Logo"
            style={{
              width: w,
              height: h,
              objectFit: "contain",
            }}
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = "none";
            }}
          />
        ) : (
          <div
            style={{
              width: w,
              height: h,
              border: `1px dashed rgba(124,58,237,0.2)`,
              borderRadius: 2 * zoom,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 8 * zoom,
              color: "rgba(124,58,237,0.3)",
            }}
          >
            Logo
          </div>
        )}
      </div>
    );
  }

  const text = resolveBlockValue(block, currentPage, totalPages);
  if (!text) return null;

  const fontSize = (block.fontSize ?? 9) * zoom;
  const align =
    block.align === "right"
      ? ("right" as const)
      : block.align === "center"
        ? ("center" as const)
        : ("left" as const);

  return (
    <div
      style={{
        padding: `0 ${SIDE_MARGIN_PT * zoom}px`,
        fontSize,
        lineHeight: 1.2,
        fontWeight: block.bold ? 600 : 400,
        fontStyle: block.italic ? "italic" : "normal",
        textAlign: align,
        color: "rgba(124, 58, 237, 0.55)",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
      }}
    >
      {text}
    </div>
  );
}

function renderBlocks(
  blocks: LayoutBlock[],
  zoom: number,
  currentPage: number,
  totalPages: number,
) {
  return blocks.map((block) => (
    <BlockRow
      key={block.id}
      block={block}
      zoom={zoom}
      currentPage={currentPage}
      totalPages={totalPages}
    />
  ));
}

function renderAdvancedText(
  text: string | undefined,
  zoom: number,
  align: "left" | "center" | "right" = "center",
) {
  if (!text) return null;
  return (
    <div
      style={{
        padding: `0 ${SIDE_MARGIN_PT * zoom}px`,
        fontSize: 8 * zoom,
        lineHeight: 1.2,
        textAlign: align,
        color: "rgba(124, 58, 237, 0.55)",
        whiteSpace: "pre-wrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
      }}
    >
      {text}
    </div>
  );
}

function renderAdvancedHtml(
  html: string | undefined,
  css: string | undefined,
  zoom: number,
) {
  if (!html) return null;
  const sanitizedCss = css
    ? `<style>${css.replace(/<\/style>/gi, "")}</style>`
    : "";
  return (
    <div
      style={{
        padding: `0 ${SIDE_MARGIN_PT * zoom}px`,
        fontSize: 9 * zoom,
        lineHeight: 1.3,
        overflow: "hidden",
        transform: `scale(${zoom > 0 ? 1 : 1})`,
      }}
      dangerouslySetInnerHTML={{ __html: sanitizedCss + html }}
    />
  );
}

export default function HeaderFooterPreview({
  headerConfig,
  footerConfig,
  zoom,
  pageWidth: _pageWidth,
  pageHeight: _pageHeight,
  currentPage,
  totalPages,
}: Props) {
  const showHeader = headerConfig.enabled;
  const showFooter = footerConfig.enabled;

  if (!showHeader && !showFooter) return null;

  const { headerZone, footerZone } = resolveZoneHeights(
    headerConfig,
    footerConfig,
  );
  const headerH = headerZone * zoom;
  const footerH = footerZone * zoom;
  const pad = INNER_PAD_PT * zoom;
  const hasHeaderContent =
    (headerConfig.blocks && headerConfig.blocks.length > 0) ||
    headerConfig.html ||
    headerConfig.text;
  const hasFooterContent =
    (footerConfig.blocks && footerConfig.blocks.length > 0) ||
    footerConfig.html ||
    footerConfig.text;

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {showHeader && (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: headerH,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: 1 * zoom,
            paddingTop: pad,
            paddingBottom: pad,
            borderBottom: `${1 * zoom}px dashed rgba(124, 58, 237, 0.2)`,
            background: hasHeaderContent
              ? "rgba(124, 58, 237, 0.03)"
              : "transparent",
          }}
        >
          {headerConfig.blocks && headerConfig.blocks.length > 0 ? (
            renderBlocks(headerConfig.blocks, zoom, currentPage, totalPages)
          ) : headerConfig.html ? (
            renderAdvancedHtml(headerConfig.html, headerConfig.css, zoom)
          ) : headerConfig.text ? (
            renderAdvancedText(headerConfig.text, zoom)
          ) : (
            <div
              style={{
                fontSize: 7 * zoom,
                textAlign: "center",
                color: "rgba(124,58,237,0.25)",
                letterSpacing: 0.5,
              }}
            >
              HEADER
            </div>
          )}
        </div>
      )}

      {showFooter && (
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: footerH,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            gap: 1 * zoom,
            paddingTop: pad,
            paddingBottom: pad,
            borderTop: `${1 * zoom}px dashed rgba(124, 58, 237, 0.2)`,
            background: hasFooterContent
              ? "rgba(124, 58, 237, 0.03)"
              : "transparent",
          }}
        >
          {footerConfig.blocks && footerConfig.blocks.length > 0 ? (
            renderBlocks(footerConfig.blocks, zoom, currentPage, totalPages)
          ) : footerConfig.html ? (
            renderAdvancedHtml(footerConfig.html, footerConfig.css, zoom)
          ) : footerConfig.text ? (
            renderAdvancedText(footerConfig.text, zoom)
          ) : (
            <div
              style={{
                fontSize: 7 * zoom,
                textAlign: "center",
                color: "rgba(124,58,237,0.25)",
                letterSpacing: 0.5,
              }}
            >
              FOOTER
            </div>
          )}
        </div>
      )}
    </div>
  );
}
