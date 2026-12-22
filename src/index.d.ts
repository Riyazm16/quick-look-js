/*! quick-file-look-js | MIT License | (c) Riyaj Mulla */

export type QuickLookCategory =
  | 'pdf'
  | 'image'
  | 'text'
  | 'spreadsheet'
  | 'docx'
  | 'pptx';

export type SupportedFormat =
  | 'pdf'
  | 'png'
  | 'jpg'
  | 'jpeg'
  | 'txt'
  | 'docx'
  | 'xlsx'
  | 'xls'
  | 'ods'
  | 'csv'
  | 'pptx';

export interface QuickLookBufferInput {
  name: string;
  buffer: ArrayBuffer;
  size?: number;
}

export type QuickLookInput = File | QuickLookBufferInput;

export interface QuickLookParsers {
  xlsx?: unknown;
  docxPreview?: {
    renderAsync: (
      data: ArrayBuffer,
      bodyContainer: HTMLElement,
      styleContainer?: HTMLElement,
      options?: Record<string, unknown>
    ) => Promise<unknown>;
  };
  pptxPreview?: {
    init: (
      container: HTMLElement,
      options?: { width?: number; height?: number }
    ) => { preview: (data: ArrayBuffer) => Promise<unknown> };
  };
}

export interface QuickLookRenderSummary {
  format: string;
  category: QuickLookCategory;
  elapsedMs: number;
  details: string;
}

export interface QuickLookOptions {
  /** Base URL for lazy-loading local vendor parsers (e.g. '/vendor'). */
  vendorBaseUrl?: string;
  /** Pre-imported parser instances for bundler setups (Vite, Next.js, Webpack). */
  parsers?: QuickLookParsers;
  /** Initial row cap for spreadsheet previews (default: 300). */
  initialRowLimit?: number;
  /** Initial line cap for plain text previews (default: 2000). */
  initialTextLines?: number;
  /** Callback fired once rendering finishes. */
  onRenderComplete?: (summary: QuickLookRenderSummary) => void;
  /** Callback fired if rendering fails. */
  onError?: (error: unknown) => void;
}

export interface QuickLookInstance {
  render(
    file: QuickLookInput,
    container: HTMLElement,
    options?: QuickLookOptions
  ): Promise<QuickLookRenderSummary | null>;
  destroy(container?: HTMLElement): void;
}

export declare const FORMAT_EXTENSIONS: Readonly<Record<QuickLookCategory, readonly string[]>>;
export declare const SUPPORTED_FORMATS: readonly SupportedFormat[];

export declare function getExtension(filename: string): string;
export declare function detectFormat(filename: string): QuickLookCategory | null;
export declare function isSupportedFile(filename: string): boolean;
export declare function formatBytes(bytes: number): string;
export declare function escapeHtml(value: unknown): string;
export declare function debounce<T extends (...args: never[]) => void>(
  fn: T,
  waitMs?: number
): (...args: Parameters<T>) => void;

export declare function createQuickLook(defaultOptions?: QuickLookOptions): QuickLookInstance;
export declare function renderQuickLook(
  file: QuickLookInput,
  container: HTMLElement,
  options?: QuickLookOptions
): Promise<QuickLookRenderSummary | null>;
