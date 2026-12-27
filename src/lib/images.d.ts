export interface PreparedPicture {
  src: string;
  width: number | undefined;
  height: number | undefined;
  avifSrcset: string;
  webpSrcset: string;
}

export function preparePicture(
  src: string,
  options?: { widths?: number[]; optimize?: boolean },
): Promise<PreparedPicture>;

export function flushImageJobs(distDir: string): Promise<{ copied: number; missing: number }>;
