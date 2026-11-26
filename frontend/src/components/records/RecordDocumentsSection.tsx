import { useState } from 'react';
import {
  Paperclip,
  Download,
  Trash2,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  AlertCircle,
  CheckCircle2,
  UploadCloud,
  Loader2
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { FileUpload } from '../ui/FileUpload';
import { RecordDocument } from '../../utils/types';
import { apiFetch } from '../../utils/api';
import {
  MAX_FILE_SIZE_MB,
  formatFileSize,
  ALLOWED_EXTENSIONS
} from '../../config/upload';

interface RecordDocumentsSectionProps {
  recordId: string;
  documents: RecordDocument[];
  canDelete: boolean;
  canUpload?: boolean;
  onDocumentsChange: (docs: RecordDocument[]) => void;
}

export function RecordDocumentsSection({
  recordId,
  documents = [],
  canDelete,
  canUpload = true,
  onDocumentsChange
}: RecordDocumentsSectionProps) {
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [deleteDoc, setDeleteDoc] = useState<RecordDocument | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const formatDate = (dateStr: string | Date | undefined) => {
    if (!dateStr) return 'Recent';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-GB', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return String(dateStr);
    }
  };

  const getDocIcon = (filename = '', mimeType = '') => {
    const safeFilename = filename || '';
    const safeMime = (mimeType || '').toLowerCase();
    const ext = safeFilename.split('.').pop()?.toLowerCase() || '';

    if (ext === 'pdf' || safeMime.includes('pdf')) {
      return (
        <div className="w-10 h-10 rounded-lg bg-red-50 text-red-600 flex items-center justify-center flex-shrink-0 font-bold text-xs border border-red-100">
          PDF
        </div>
      );
    }
    if (['xls', 'xlsx', 'csv'].includes(ext) || safeMime.includes('excel') || safeMime.includes('spreadsheet') || safeMime.includes('csv')) {
      return (
        <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0 font-bold text-xs border border-emerald-100">
          <FileSpreadsheet className="w-5 h-5" />
        </div>
      );
    }
    if (['jpg', 'jpeg', 'png', 'webp'].includes(ext) || safeMime.includes('image')) {
      return (
        <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center flex-shrink-0 border border-purple-100">
          <ImageIcon className="w-5 h-5" />
        </div>
      );
    }
    if (['doc', 'docx'].includes(ext) || safeMime.includes('word')) {
      return (
        <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0 font-bold text-xs border border-blue-100">
          DOC
        </div>
      );
    }
    return (
      <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center flex-shrink-0 border border-slate-200">
        <FileText className="w-5 h-5" />
      </div>
    );
  };

  const handleUpload = async () => {
    if (stagedFiles.length === 0) {
      setUploadError('Please select at least one document to upload.');
      return;
    }

    setIsUploading(true);
    setUploadProgress(15);
    setUploadError(null);
    setUploadSuccess(null);

    try {
      const formData = new FormData();
      stagedFiles.forEach(file => {
        formData.append('files', file);
      });

      setUploadProgress(45);

      const res = await apiFetch(`/api/records/${recordId}/documents`, {
        method: 'POST',
        body: formData
      });

      setUploadProgress(85);

      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: 'Document upload failed' }));
        throw new Error(err.message || 'Document upload failed');
      }

      setUploadProgress(100);

      const data = await res.json();
      const updatedDocs = data.documents || [];
      onDocumentsChange(updatedDocs);
      setStagedFiles([]);
      setUploadSuccess(`Successfully uploaded ${stagedFiles.length} document(s).`);
      setTimeout(() => setUploadSuccess(null), 4000);
    } catch (err: any) {
      console.error('Failed to upload document:', err);
      setUploadError(err.message || 'Failed to upload document.');
    } finally {
      setIsUploading(false);
      setUploadProgress(null);
    }
  };

  const handleDownload = async (doc: RecordDocument) => {
    const docId = doc._id || doc.id;
    if (!docId) return;

    try {
      const res = await apiFetch(`/api/records/${recordId}/documents/${docId}/download`);

      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: 'Download failed' }));
        throw new Error(err.message || 'Download failed');
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = doc.originalName || 'document';
      document.body.appendChild(link);
      link.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(link);
    } catch (err: any) {
      console.error('Download error:', err);
      alert(err.message || 'Failed to download document');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteDoc) return;
    const docId = deleteDoc._id || deleteDoc.id;
    if (!docId) return;

    setIsDeleting(true);
    try {
      const res = await apiFetch(`/api/records/${recordId}/documents/${docId}`, {
        method: 'DELETE'
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: 'Failed to delete document' }));
        throw new Error(err.message || 'Failed to delete document');
      }

      const data = await res.json();
      onDocumentsChange(data.documents || []);
      setDeleteDoc(null);
    } catch (err: any) {
      console.error('Delete error:', err);
      alert(err.message || 'Failed to delete document');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 space-y-6">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Paperclip className="w-5 h-5 text-[#8B0A2B]" />
          Documents & Attachments
        </h3>
        <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 text-slate-600 rounded-full">
          {documents.length} {documents.length === 1 ? 'file' : 'files'}
        </span>
      </div>

      {/* Upload Section */}
      {canUpload && (
        <div className="space-y-4">
          <FileUpload
            id="tender-documents-upload"
            accept=".pdf,.xls,.xlsx,.csv,.jpg,.jpeg,.png,.webp"
            allowedExts={ALLOWED_EXTENSIONS}
            helperText={`Allowed: PDF, Excel (xls, xlsx, csv), Images (jpg, png, webp). Maximum file size: ${MAX_FILE_SIZE_MB} MB.`}
            files={stagedFiles}
            multiple={true}
            disabled={isUploading}
            isUploading={isUploading}
            uploadProgress={uploadProgress}
            onFilesChange={(newFiles) => {
              setStagedFiles(newFiles);
              setUploadError(null);
            }}
            onError={(msg) => {
              setUploadError(msg);
            }}
          />

          {stagedFiles.length > 0 && (
            <div className="flex justify-between items-center pt-2">
              <span className="text-xs text-slate-500 font-medium">
                {stagedFiles.length} file{stagedFiles.length > 1 ? 's' : ''} ready to upload
              </span>
              <Button
                onClick={handleUpload}
                disabled={isUploading}
                leftIcon={isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
              >
                {isUploading ? 'Uploading Files...' : `Upload ${stagedFiles.length} File${stagedFiles.length > 1 ? 's' : ''}`}
              </Button>
            </div>
          )}

          {/* Inline alert messages */}
          {uploadError && (
            <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-500" />
              <span>{uploadError}</span>
            </div>
          )}

          {uploadSuccess && (
            <div className="p-3.5 bg-green-50 border border-green-200 text-green-700 text-sm rounded-xl flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-green-600" />
              <span>{uploadSuccess}</span>
            </div>
          )}
        </div>
      )}

      {/* Documents List */}
      <div className="space-y-3 pt-2">
        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest">
          Attached Files
        </h4>

        {documents.length === 0 ? (
          <div className="text-center py-8 px-4 bg-slate-50/50 rounded-xl border border-slate-100">
            <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-600">No documents attached yet</p>
            <p className="text-xs text-slate-400 mt-1">
              Upload scanned tender proposals, technical evaluations, or meeting minutes above.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
            {documents.map((doc) => {
              const docId = doc._id || doc.id || '';
              return (
                <div
                  key={docId}
                  className="flex items-center justify-between p-4 hover:bg-slate-50/80 transition-colors gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {getDocIcon(doc.originalName || doc.filename, doc.mimeType || '')}
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate" title={doc.originalName}>
                        {doc.originalName}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-0.5 font-medium">
                        <span>{formatFileSize(doc.size)}</span>
                        <span>•</span>
                        <span>Uploaded by {doc.uploadedByName || doc.uploadedByEmail || 'Staff'}</span>
                        <span>•</span>
                        <span>{formatDate(doc.uploadedAt)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => handleDownload(doc)}
                      className="p-2 text-slate-600 hover:text-[#8B0A2B] hover:bg-[#FFF6E5] rounded-lg transition-colors flex items-center gap-1.5 text-xs font-semibold"
                      title="Download document"
                    >
                      <Download className="w-4 h-4" />
                      <span className="hidden sm:inline">Download</span>
                    </button>

                    {canDelete && (
                      <button
                        onClick={() => setDeleteDoc(doc)}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-semibold"
                        title="Delete document"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span className="hidden sm:inline">Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deleteDoc}
        onClose={() => setDeleteDoc(null)}
        title="Delete Document"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Are you sure you want to permanently delete the document{' '}
            <span className="font-semibold text-slate-900">
              "{deleteDoc?.originalName}"
            </span>? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setDeleteDoc(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleDeleteConfirm}
              disabled={isDeleting}
              leftIcon={isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            >
              {isDeleting ? 'Deleting...' : 'Delete Permanently'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
