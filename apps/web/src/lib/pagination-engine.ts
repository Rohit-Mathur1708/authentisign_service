/**
 * Shared pagination engine for builder-mode documents.
 *
 * Used by TemplateEditPage (editor), SignerPage (signing), and
 * buildSignedHtml (download/PDF). Centralises the element-level
 * page-breaking algorithm so all three paths produce identical results.
 */

// ─── Constants ──────────────────────────────────────────────────────────────
export const PAGE_WIDTH = 595;
export const PAGE_HEIGHT = 842;

/**
 * Default zone heights for header / footer overlays (in CSS px at zoom=1).
 * These are the minimum reserved heights when header/footer is enabled.
 */
export const DEFAULT_HEADER_ZONE = 36;
export const DEFAULT_FOOTER_ZONE = 44;

// ─── Types ──────────────────────────────────────────────────────────────────
export interface PageClip {
  top: number;
  bottom: number;
}

export interface PaginationResult {
  /** Number of page cards */
  pageCount: number;
  /** Y-offset into the continuous content for each page card */
  offsets: number[];
  /** Clip boundaries (top/bottom reserved space) for each page card */
  clips: PageClip[];
}

export interface PaginationConfig {
  /** Is the header overlay enabled? */
  headerEnabled: boolean;
  /** Is the footer overlay enabled? */
  footerEnabled: boolean;
  /** Margin values {top, right, bottom, left} */
  margins: { top: number; right: number; bottom: number; left: number };
  /** Override for header zone height (default: DEFAULT_HEADER_ZONE) */
  headerZone?: number;
  /** Override for footer zone height (default: DEFAULT_FOOTER_ZONE) */
  footerZone?: number;
}

// ─── Core pagination algorithm ──────────────────────────────────────────────

/**
 * Resolve effective zone heights from header/footer config objects.
 * Falls back to DEFAULT_HEADER_ZONE / DEFAULT_FOOTER_ZONE when not specified.
 */
export function resolveZoneHeights(
  headerConfig?: { enabled?: boolean; zoneHeight?: number } | null,
  footerConfig?: { enabled?: boolean; zoneHeight?: number } | null,
): { headerZone: number; footerZone: number } {
  return {
    headerZone: headerConfig?.zoneHeight ?? DEFAULT_HEADER_ZONE,
    footerZone: footerConfig?.zoneHeight ?? DEFAULT_FOOTER_ZONE,
  };
}

/**
 * Compute effective clip regions accounting for header/footer zones
 * and user-defined margins.
 */
export function computeClipValues(config: PaginationConfig): {
  clipTop: number;
  clipBottom: number;
} {
  const hdrZone = config.headerZone ?? DEFAULT_HEADER_ZONE;
  const ftrZone = config.footerZone ?? DEFAULT_FOOTER_ZONE;
  const clipTop = config.headerEnabled
    ? Math.max(config.margins.top, hdrZone)
    : config.margins.top;
  const clipBottom = config.footerEnabled
    ? Math.max(config.margins.bottom, ftrZone)
    : config.margins.bottom;
  return { clipTop, clipBottom };
}

/**
 * Paginate content that uses .page class divs (pre-paginated documents).
 *
 * Each .page div starts a new page card. If a .page div is taller than
 * PAGE_HEIGHT, it gets sub-pages with element-level breaks.
 */
export function paginatePageDivs(
  pageDivs: ArrayLike<HTMLElement>,
  config: PaginationConfig,
): PaginationResult {
  const ftrZone = config.footerZone ?? DEFAULT_FOOTER_ZONE;
  const offsets: number[] = [];
  const clips: PageClip[] = [];
  let yOffset = 0;

  for (let i = 0; i < pageDivs.length; i++) {
    const pageDiv = pageDivs[i];
    const h = pageDiv.offsetHeight;

    if (h <= PAGE_HEIGHT) {
      offsets.push(yOffset);
      clips.push({ top: 0, bottom: 0 });
    } else {
      // Multi-page .page div — element-level page breaking
      const hdrZone = config.headerZone ?? DEFAULT_HEADER_ZONE;
      const subClipTop = config.headerEnabled ? hdrZone : 0;
      const subClipBottom = config.footerEnabled ? ftrZone : 25;
      const usableH = PAGE_HEIGHT - subClipTop - subClipBottom;
      const pageDivTop = pageDiv.offsetTop;
      let subStartY = 0;
      let forceBreakNext = false;

      // Collect visible children
      const visChildren: HTMLElement[] = [];
      for (let c = 0; c < pageDiv.children.length; c++) {
        const child = pageDiv.children[c] as HTMLElement;
        if (
          child.style?.position === "absolute" ||
          child.style?.position === "fixed"
        )
          continue;
        visChildren.push(child);
      }

      for (let ci = 0; ci < visChildren.length; ci++) {
        const child = visChildren[ci];
        if (child.offsetHeight === 0 && !isForceBreak(child)) continue;

        const relTop = child.offsetTop - pageDivTop;
        const relBottom = relTop + child.offsetHeight;

        // ── Forced page break ──
        if (forceBreakNext || isForceBreak(child)) {
          forceBreakNext = false;
          if (relTop > subStartY) {
            const contentH = relTop - subStartY;
            offsets.push(yOffset + subStartY);
            clips.push({
              top: subClipTop,
              bottom: Math.max(
                subClipBottom,
                PAGE_HEIGHT - subClipTop - contentH,
              ),
            });
          }
          subStartY = relTop;
          if (child.offsetHeight === 0) continue;
        }

        if (relBottom - subStartY > usableH) {
          if (relTop > subStartY) {
            const contentH = relTop - subStartY;
            offsets.push(yOffset + subStartY);
            clips.push({
              top: subClipTop,
              bottom: Math.max(
                subClipBottom,
                PAGE_HEIGHT - subClipTop - contentH,
              ),
            });
            subStartY = relTop;
          }
          // Oversized element — try child-level breaks
          if (relBottom - subStartY > usableH) {
            const sub = breakOversizedElement(
              child,
              relTop,
              usableH,
              subClipTop,
              subClipBottom,
            );
            for (let s = 0; s < sub.offsets.length - 1; s++) {
              offsets.push(yOffset + sub.offsets[s]);
              clips.push(sub.clips[s]);
            }
            if (sub.offsets.length > 0) {
              subStartY = sub.offsets[sub.offsets.length - 1];
            }
          }
        }

        // ── Heading orphan prevention ──
        if (HEADING_TAGS.has(child.tagName)) {
          const headingPageY = relTop - subStartY;
          if (headingPageY > usableH * 0.85 && ci + 1 < visChildren.length) {
            const contentH = relTop - subStartY;
            if (contentH > 0) {
              offsets.push(yOffset + subStartY);
              clips.push({
                top: subClipTop,
                bottom: Math.max(
                  subClipBottom,
                  PAGE_HEIGHT - subClipTop - contentH,
                ),
              });
              subStartY = relTop;
            }
          }
        }

        if (isForceBreakAfter(child)) {
          forceBreakNext = true;
        }
      }
      // Final sub-page
      if (subStartY < h) {
        offsets.push(yOffset + subStartY);
        clips.push({ top: subClipTop, bottom: subClipBottom });
      }
    }
    yOffset += h;
  }

  return { pageCount: offsets.length, offsets, clips };
}

/**
 * Check whether an element requests a forced page break (before itself).
 * Detects: data-page-break attribute, page-break-before/after CSS,
 * break-before/after CSS, and .page-break class.
 */
function isForceBreak(el: HTMLElement): boolean {
  if (el.dataset?.pageBreak === "true") return true;
  if (el.classList?.contains("page-break")) return true;
  const style = el.style;
  if (style?.pageBreakBefore === "always" || style?.breakBefore === "page")
    return true;
  return false;
}

/**
 * Check whether an element requests a page break AFTER itself.
 */
function isForceBreakAfter(el: HTMLElement): boolean {
  if (el.dataset?.pageBreak === "true") return true;
  const style = el.style;
  if (style?.pageBreakAfter === "always" || style?.breakAfter === "page")
    return true;
  return false;
}

/** Heading tag names for orphan prevention. */
const HEADING_TAGS = new Set(["H1", "H2", "H3", "H4", "H5", "H6"]);

/**
 * Try to break an oversized element at child boundaries.
 * Returns offsets relative to the element's own top if children exist,
 * otherwise falls back to fixed-interval splitting.
 */
function breakOversizedElement(
  el: HTMLElement,
  startY: number,
  usableH: number,
  clipTop: number,
  clipBottom: number,
): { offsets: number[]; clips: PageClip[] } {
  const offsets: number[] = [];
  const clips: PageClip[] = [];
  const elTop = el.offsetTop;
  const elH = el.offsetHeight;

  // If element has children, try child-level breaks
  if (el.children.length > 1) {
    let subStartY = 0;
    for (let i = 0; i < el.children.length; i++) {
      const child = el.children[i] as HTMLElement;
      if (
        child.style?.position === "absolute" ||
        child.style?.position === "fixed"
      )
        continue;
      if (child.offsetHeight === 0) continue;

      const childRelTop = child.offsetTop - elTop;
      const childRelBottom = childRelTop + child.offsetHeight;

      if (childRelBottom - subStartY > usableH) {
        if (childRelTop > subStartY) {
          const contentH = childRelTop - subStartY;
          offsets.push(startY + subStartY);
          clips.push({
            top: clipTop,
            bottom: Math.max(clipBottom, PAGE_HEIGHT - clipTop - contentH),
          });
          subStartY = childRelTop;
        }
        // If single child still exceeds usableH, fixed-interval split
        while (childRelBottom - subStartY > usableH) {
          offsets.push(startY + subStartY);
          clips.push({ top: clipTop, bottom: clipBottom });
          subStartY += usableH;
        }
      }
    }
    if (subStartY < elH && offsets.length > 0) {
      offsets.push(startY + subStartY);
      clips.push({ top: clipTop, bottom: clipBottom });
    }
  }

  // Fallback: fixed-interval splitting if no child-level breaks found
  if (offsets.length === 0) {
    let pos = 0;
    while (pos + usableH < elH) {
      offsets.push(startY + pos);
      clips.push({ top: clipTop, bottom: clipBottom });
      pos += usableH;
    }
    if (pos < elH) {
      offsets.push(startY + pos);
      clips.push({ top: clipTop, bottom: clipBottom });
    }
  }

  return { offsets, clips };
}

/**
 * Paginate standard-flow content using element-level breaks.
 *
 * Walks direct children of the block container, breaks pages when
 * accumulated height exceeds usable page height.
 *
 * Smart features:
 * - Detects explicit page-break markers (data-page-break, CSS page-break-*)
 * - Prevents heading orphans (keeps heading with following content)
 * - Breaks oversized elements at child boundaries when possible
 */
export function paginateStandardFlow(
  measureEl: HTMLElement,
  config: PaginationConfig,
): PaginationResult {
  const { clipTop, clipBottom } = computeClipValues(config);
  const contentHeight = measureEl.scrollHeight;
  const usableH = PAGE_HEIGHT - clipTop - clipBottom;

  // Drill down through single-child wrappers to find block container
  let blockRoot: HTMLElement = measureEl;
  while (
    blockRoot.children.length === 1 &&
    blockRoot.children[0] instanceof HTMLElement &&
    (blockRoot.children[0] as HTMLElement).children.length > 0
  ) {
    blockRoot = blockRoot.children[0] as HTMLElement;
  }

  const containerTop = blockRoot.offsetTop;
  const offsets: number[] = [];
  const clips: PageClip[] = [];
  let pageStartY = 0;
  let forceBreakNext = false;

  // Collect visible children
  const children: HTMLElement[] = [];
  for (let c = 0; c < blockRoot.children.length; c++) {
    const child = blockRoot.children[c] as HTMLElement;
    if (
      child.style?.position === "absolute" ||
      child.style?.position === "fixed"
    )
      continue;
    children.push(child);
  }

  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    if (child.offsetHeight === 0 && !isForceBreak(child)) continue;

    const relTop = child.offsetTop - containerTop;
    const relBottom = relTop + child.offsetHeight;

    // ── Forced page break ──
    if (forceBreakNext || isForceBreak(child)) {
      forceBreakNext = false;
      if (relTop > pageStartY) {
        const contentH = relTop - pageStartY;
        offsets.push(pageStartY);
        clips.push({
          top: clipTop,
          bottom: Math.max(clipBottom, PAGE_HEIGHT - clipTop - contentH),
        });
      } else if (offsets.length === 0) {
        // First page is empty up to the break — still emit it
        offsets.push(0);
        clips.push({ top: clipTop, bottom: clipBottom });
      }
      pageStartY = relTop;
      // Skip zero-height break markers
      if (child.offsetHeight === 0) continue;
    }

    // ── Check if element fits on current page ──
    if (relBottom - pageStartY > usableH) {
      if (relTop > pageStartY) {
        const contentH = relTop - pageStartY;
        offsets.push(pageStartY);
        clips.push({
          top: clipTop,
          bottom: Math.max(clipBottom, PAGE_HEIGHT - clipTop - contentH),
        });
        pageStartY = relTop;
      }
      // If single element exceeds usableH, try child-level breaks
      if (relBottom - pageStartY > usableH) {
        const sub = breakOversizedElement(
          child,
          relTop,
          usableH,
          clipTop,
          clipBottom,
        );
        // Append all sub-pages except the last (the last continues accumulation)
        for (let s = 0; s < sub.offsets.length - 1; s++) {
          offsets.push(sub.offsets[s]);
          clips.push(sub.clips[s]);
        }
        if (sub.offsets.length > 0) {
          pageStartY = sub.offsets[sub.offsets.length - 1];
        }
      }
    }

    // ── Heading orphan prevention ──
    // If this is a heading and it would land in the last 15% of the usable
    // page height, push it to the next page (keeping it with its content).
    if (HEADING_TAGS.has(child.tagName)) {
      const headingPageY = relTop - pageStartY;
      const threshold = usableH * 0.85;
      if (headingPageY > threshold && i + 1 < children.length) {
        // End current page before the heading
        const contentH = relTop - pageStartY;
        if (contentH > 0) {
          offsets.push(pageStartY);
          clips.push({
            top: clipTop,
            bottom: Math.max(clipBottom, PAGE_HEIGHT - clipTop - contentH),
          });
          pageStartY = relTop;
        }
      }
    }

    // ── Check for break-after on this element ──
    if (isForceBreakAfter(child)) {
      forceBreakNext = true;
    }
  }

  if (pageStartY < contentHeight) {
    offsets.push(pageStartY);
    clips.push({ top: clipTop, bottom: clipBottom });
  }

  if (offsets.length === 0) {
    offsets.push(0);
    clips.push({ top: clipTop, bottom: clipBottom });
  }

  return { pageCount: offsets.length, offsets, clips };
}

/**
 * Main entry point: paginate a measurement element.
 * Automatically detects page-aware (.page divs) vs standard-flow content.
 *
 * For page-aware content, also zeroes out margins (they're embedded in the
 * .page div's own padding).
 */
export function paginateContent(
  measureEl: HTMLElement,
  config: PaginationConfig,
): PaginationResult & { hasPageDivs: boolean } {
  const pageDivs = measureEl.querySelectorAll(".page");

  if (pageDivs.length > 0) {
    const result = paginatePageDivs(
      pageDivs as unknown as ArrayLike<HTMLElement>,
      config,
    );
    return { ...result, hasPageDivs: true };
  }

  const result = paginateStandardFlow(measureEl, config);
  return { ...result, hasPageDivs: false };
}
