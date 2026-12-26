import { getMessages } from '@/lib/i18n';
import { editorFiles } from '../drafts';
import { Editor } from '../editor';
import { MAX_CODE_LENGTH } from '../schema';

export async function CodeTab({ projectId }: { projectId: string }) {
  const { hosting: t } = getMessages();
  const files = await editorFiles(projectId);
  return (
    <div className="space-y-5">
      <p className="text-muted">{t.editor.help}</p>
      <Editor projectId={projectId} initial={files} maxLength={MAX_CODE_LENGTH} t={t.editor} previewText={t.preview} />
    </div>
  );
}
