import type {
  DownloadOptions,
  StartDownloadPayload,
  StartDownloadResult,
} from "../../global";
import { generateId } from "../../utils/validation";

export interface DownloadButtonParams {
  url: string;
  outputDir: string;
  options: DownloadOptions;
  startDownload: (
    payload: StartDownloadPayload,
  ) => Promise<StartDownloadResult>;
  setSubmitting?: (loading: boolean) => void;
  setError?: (message: string | null) => void;
  onStart?: (id: string) => void;
  onSuccess?: (id: string) => void;
}

export async function handleDownloadButtonClick({
  url,
  outputDir,
  options,
  startDownload,
  setSubmitting,
  setError,
  onStart,
  onSuccess,
}: DownloadButtonParams) {
  const cleanUrl = url.trim();
  if (!cleanUrl) {
    setError?.("Please enter a URL first");
    return;
  }

  setError?.(null);
  setSubmitting?.(true);

  const payload: StartDownloadPayload = {
    id: generateId(),
    url: cleanUrl,
    outputDir: outputDir.trim(),
    options,
  };

  onStart?.(payload.id);

  try {
    const res = await startDownload(payload);
    if (!res.ok) {
      setError?.(res.error ?? "Failed to start download");
      return;
    }
    onSuccess?.(payload.id);
  } catch (err) {
    setError?.(err instanceof Error ? err.message : "Failed to start download");
  } finally {
    setSubmitting?.(false);
  }
}
