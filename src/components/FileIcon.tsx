import {
  File,
  FileSpreadsheet,
  FileText,
  Folder,
  Image as ImageIcon,
} from 'lucide-react';
import { getFileExtension } from '../utils/fileUtils';

interface FileIconProps {
  type: 'folder' | 'file';
  filename: string;
  size?: 'sm' | 'md';
}

export function FileIcon({ type, filename, size = 'md' }: FileIconProps) {
  const boxClass =
    size === 'sm'
      ? 'w-8 h-8 rounded-md flex items-center justify-center shrink-0'
      : 'w-9 h-9 rounded-lg flex items-center justify-center shrink-0';
  const iconClass = size === 'sm' ? 'w-4 h-4' : 'w-[18px] h-[18px]';

  if (type === 'folder') {
    return (
      <div className={`${boxClass} bg-teal-50 text-teal-700 border border-teal-200/70`}>
        <Folder className={iconClass} />
      </div>
    );
  }

  const ext = getFileExtension(filename);

  if (ext === '.pdf') {
    return (
      <div className={`${boxClass} bg-rose-50 text-rose-700 border border-rose-200/70`}>
        <FileText className={iconClass} />
      </div>
    );
  }

  if (ext === '.docx') {
    return (
      <div className={`${boxClass} bg-sky-50 text-sky-700 border border-sky-200/70`}>
        <FileText className={iconClass} />
      </div>
    );
  }

  if (ext === '.xlsx') {
    return (
      <div className={`${boxClass} bg-emerald-50 text-emerald-700 border border-emerald-200/70`}>
        <FileSpreadsheet className={iconClass} />
      </div>
    );
  }

  if (ext === '.jpg' || ext === '.jpeg') {
    return (
      <div className={`${boxClass} bg-amber-50 text-amber-700 border border-amber-200/70`}>
        <ImageIcon className={iconClass} />
      </div>
    );
  }

  return (
    <div className={`${boxClass} bg-slate-100 text-slate-600 border border-slate-200`}>
      <File className={iconClass} />
    </div>
  );
}
