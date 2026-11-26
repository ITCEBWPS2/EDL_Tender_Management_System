import React, { useRef, useState, useEffect } from 'react';
import {
  FileSpreadsheet,
  Image as ImageIcon,
  File as FileGenericIcon,
  X,
  UploadCloud,
  AlertCircle
} from 'lucide-react';
import {
  MAX_FILE_SIZE_MB,
  ALLOWED_EXTENSIONS,
  formatFileSize,
  validateFile,
  getFileCategory
} from '../../config/upload';

export interface FileUploadProps {
  id?: string;
  name?: string;
  label?: string;
  helperText?: string;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  files: File[];
  onFilesChange: (files: File[]) => void;
  onError?: (errorMessage: string) => void;
  allowedExts?: string[];
  maxFileSizeMb?: number;
  uploadProgress?: number | null; // e.g. 0 to 100
  isUploading?: boolean;
}

export function FileUpload({
  id = 'file-upload',
  label,
  helperText = `Allowed: PDF, Excel (xls, xlsx, csv), Images (jpg, png, webp). Maximum file size: ${MAX_FILE_SIZE_MB} MB.`,
  accept = '.pdf,.xls,.xlsx,.csv,.jpg,.jpeg,.png,.webp',
  multiple = false,
  disabled = false,
  files = [],
  onFilesChange,
  onError,
  allowedExts = ALLOWED_EXTENSIONS,
  maxFileSizeMb = MAX_FILE_SIZE_MB,
  uploadProgress = null,
  isUploading = false
}: FileUploadProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [imageThumbnails, setImageThumbnails] = useState<{ [key: string]: string }>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Generate thumbnail previews for image files
  useEffect(() => {
    const urls: { [key: string]: string } = {};
    files.forEach((file, index) => {
      const cat = getFileCategory(file.name);
      if (cat === 'image') {
        const key = `${file.name}-${file.size}-${index}`;
        urls[key] = URL.createObjectURL(file);
      }
    });
    setImageThumbnails(urls);

    return () => {
      Object.values(urls).forEach(url => URL.revokeObjectURL(url));
    };
  }, [files]);

  const processFiles = (candidateFiles: FileList | File[] | null) => {
    if (!candidateFiles || candidateFiles.length === 0) return;

    setInlineError(null);
    const candidateList = Array.from(candidateFiles);
    const validToAdd: File[] = [];
    const errorMessages: string[] = [];

    for (const file of candidateList) {
      const validation = validateFile(file, {
        maxMb: maxFileSizeMb,
        allowedExts: allowedExts
      });

      if (!validation.valid) {
        errorMessages.push(validation.error || `Invalid file: ${file.name}`);
      } else {
        validToAdd.push(file);
      }
    }

    if (errorMessages.length > 0) {
      const combinedError = errorMessages.join(' ');
      setInlineError(combinedError);
      if (onError) onError(combinedError);
    }

    if (validToAdd.length > 0) {
      if (multiple) {
        onFilesChange([...files, ...validToAdd]);
      } else {
        onFilesChange([validToAdd[0]]);
      }
    }

    // Always clear raw input element so selecting the same file triggers onChange
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (disabled || isUploading) return;
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (disabled || isUploading) return;
    processFiles(e.dataTransfer.files);
  };

  const handleRemove = (indexToRemove: number) => {
    if (disabled || isUploading) return;
    const updated = files.filter((_, idx) => idx !== indexToRemove);
    onFilesChange(updated);
    setInlineError(null);
  };

  const renderIcon = (file: File, index: number) => {
    const cat = getFileCategory(file.name);
    const thumbKey = `${file.name}-${file.size}-${index}`;
    const thumbUrl = imageThumbnails[thumbKey];

    if (cat === 'image' && thumbUrl) {
      return (
        <img
          src={thumbUrl}
          alt={file.name}
          className="w-10 h-10 object-cover rounded-lg border border-slate-200 flex-shrink-0"
        />
      );
    }

    if (cat === 'pdf') {
      return (
        <div className="w-10 h-10 rounded-lg bg-red-50 text-red-600 flex items-center justify-center flex-shrink-0 font-bold text-xs border border-red-100">
          PDF
        </div>
      );
    }

    if (cat === 'excel') {
      return (
        <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0 font-bold text-xs border border-emerald-100">
          <FileSpreadsheet className="w-5 h-5" />
        </div>
      );
    }

    if (cat === 'image') {
      return (
        <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center flex-shrink-0 border border-purple-100">
          <ImageIcon className="w-5 h-5" />
        </div>
      );
    }

    return (
      <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center flex-shrink-0 border border-slate-200">
        <FileGenericIcon className="w-5 h-5" />
      </div>
    );
  };

  return (
    <div className="w-full space-y-3">
      {label && (
        <label htmlFor={id} className="block text-sm font-semibold text-slate-800">
          {label}
        </label>
      )}

      {/* Dropzone & Browse Container */}
      <div
        id={`${id}-dropzone`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => {
          if (!disabled && !isUploading) {
            fileInputRef.current?.click();
          }
        }}
        className={`border-2 border-dashed rounded-xl p-6 text-center transition-all duration-200 select-none ${
          disabled || isUploading
            ? 'opacity-60 cursor-not-allowed bg-slate-50 border-slate-200'
            : isDragOver
            ? 'border-[#8B0A2B] bg-[#8B0A2B]/5 scale-[0.99] cursor-pointer'
            : 'border-slate-300 hover:border-[#8B0A2B] bg-slate-50/50 hover:bg-slate-50 cursor-pointer'
        }`}
      >
        <input
          id={id}
          ref={fileInputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled || isUploading}
          className="hidden"
          onChange={(e) => processFiles(e.target.files)}
        />

        <div className="flex flex-col items-center justify-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-[#FFF6E5] text-[#8B0A2B] flex items-center justify-center">
            <UploadCloud className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-800">
              Click to browse or drag & drop documents here
            </p>
            <p className="text-xs text-slate-500 mt-1">{helperText}</p>
          </div>
        </div>
      </div>

      {/* Inline validation error */}
      {inlineError && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm rounded-xl flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-500 mt-0.5" />
          <span className="flex-1">{inlineError}</span>
          <button
            type="button"
            onClick={() => setInlineError(null)}
            className="text-red-400 hover:text-red-600 p-0.5"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Upload Progress Bar */}
      {isUploading && (
        <div className="space-y-1.5 p-3 bg-slate-50 rounded-xl border border-slate-200">
          <div className="flex justify-between text-xs font-medium text-slate-700">
            <span>Uploading...</span>
            {uploadProgress !== null && <span>{Math.round(uploadProgress)}%</span>}
          </div>
          <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
            <div
              className={`bg-gradient-to-r from-[#8B0A2B] to-[#A50D32] h-full transition-all duration-300 ${
                uploadProgress === null ? 'animate-pulse w-full' : ''
              }`}
              style={{ width: uploadProgress !== null ? `${uploadProgress}%` : '100%' }}
            />
          </div>
        </div>
      )}

      {/* Staged Selected Files Rows */}
      {files.length > 0 && (
        <div className="space-y-2 pt-1">
          {files.map((file, idx) => (
            <div
              key={`${file.name}-${idx}`}
              className="flex items-center justify-between p-2.5 bg-white rounded-xl border border-slate-200 shadow-sm hover:border-slate-300 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0 pr-2">
                {renderIcon(file, idx)}
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-slate-800 truncate" title={file.name}>
                    {file.name}
                  </p>
                  <p className="text-[11px] text-slate-500 font-medium">
                    {formatFileSize(file.size)}
                  </p>
                </div>
              </div>

              {!disabled && !isUploading && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemove(idx);
                  }}
                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0"
                  title="Remove file"
                  aria-label={`Remove ${file.name}`}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
