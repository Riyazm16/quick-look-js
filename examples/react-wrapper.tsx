import React, { useEffect, useRef } from 'react';
import { createQuickLook } from 'quick-file-look-js';
import 'quick-file-look-js/styles.css';

interface FilePreviewProps {
  file: File | null;
  vendorBaseUrl?: string;
}

export function FilePreview({ file, vendorBaseUrl }: FilePreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<ReturnType<typeof createQuickLook> | null>(null);

  useEffect(() => {
    instanceRef.current = createQuickLook(vendorBaseUrl ? { vendorBaseUrl } : {});
    return () => {
      instanceRef.current?.destroy(containerRef.current ?? undefined);
    };
  }, [vendorBaseUrl]);

  useEffect(() => {
    if (!file || !containerRef.current || !instanceRef.current) return;
    instanceRef.current.render(file, containerRef.current).catch(() => {
      // Errors are rendered directly inside the preview container
    });
  }, [file]);

  return <div ref={containerRef} style={{ width: '100%', height: '600px' }} />;
}
