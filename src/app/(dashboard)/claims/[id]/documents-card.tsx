"use client";

import { useState, useRef } from "react";
import { Upload, FileText, Download } from "lucide-react";
import { uploadDocument, getDocumentUrl } from "./actions";

interface Document {
  id: string;
  file_path: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  uploaded_at: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentsCard({
  claimId,
  documents,
}: {
  claimId: string;
  documents: Document[];
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.set("file", file);
    const result = await uploadDocument(claimId, formData);

    if (result.error) {
      setError(result.error);
    }
    setUploading(false);

    // Reset input so the same file can be re-uploaded
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleDownload(doc: Document) {
    const result = await getDocumentUrl(doc.file_path);
    if (result.url) {
      window.open(result.url, "_blank");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
          Documents
        </h2>
        <label
          className={`inline-flex items-center gap-1 text-xs font-medium text-orange-600 hover:text-orange-700 cursor-pointer ${
            uploading ? "opacity-50 pointer-events-none" : ""
          }`}
        >
          <Upload className="h-3 w-3" />
          {uploading ? "Uploading..." : "Upload"}
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={handleUpload}
            disabled={uploading}
          />
        </label>
      </div>

      {error && (
        <p className="text-sm text-red-700">{error}</p>
      )}

      {documents.length === 0 ? (
        <p className="text-sm text-muted">No documents attached.</p>
      ) : (
        <ul className="space-y-2">
          {documents.map((doc) => (
            <li
              key={doc.id}
              className="flex items-start gap-2 group"
            >
              <FileText className="h-4 w-4 text-muted shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-foreground truncate" title={doc.file_name}>
                  {doc.file_name}
                </p>
                <p className="text-xs text-muted">
                  {formatFileSize(doc.file_size)} &middot;{" "}
                  {new Date(doc.uploaded_at).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                </p>
              </div>
              <button
                onClick={() => handleDownload(doc)}
                className="shrink-0 text-muted hover:text-orange-600 transition-colors opacity-0 group-hover:opacity-100"
                title="Download"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
