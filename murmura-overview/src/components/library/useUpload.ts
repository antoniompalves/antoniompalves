import { useState } from 'react'
import { ImageIcon, TriangleAlert } from 'lucide-react'
import { useToast } from '../Toast'
import { addToLibrary } from '../../data/lightMedia'
import { isPlanner } from '../../data/planner'
import { api } from '../../data/server'
import { useWorkspace } from '../../data/store'
import { useI18n } from '../../i18n'

/**
 * Adds files to a brand's library, a light copy each (the composer's
 * uploads and the library page's). Returns the seeds that went in.
 */
export function useLibraryUpload() {
  const { t } = useI18n()
  const { ws, mode, dispatch } = useWorkspace()
  const toast = useToast()
  const [uploading, setUploading] = useState(false)
  /** `keep: false` (uploads onto a post): the picture is that post's alone, off the library and let go later (postMedia.ts). */
  const upload = async (files: File[], brandId: string, now: Date, o: { keep?: boolean } = {}): Promise<string[]> => {
    setUploading(true)
    try {
      // The original goes to the server only when posts are published from Kataru (connected accounts);
      // planner mode keeps the light copy alone.
      const keepOriginal = mode === 'server' && !isPlanner(ws) && (await api<unknown[]>('GET', '/accounts').catch(() => [])).length > 0
      const added: string[] = []
      for (const f of files) {
        try {
          const made = await addToLibrary(f, { server: mode === 'server', keepOriginal, brandId, by: ws.currentUserId, now, reference: isPlanner(ws) })
          const asset = o.keep === false ? { ...made, postOnly: true } : made
          dispatch({ type: 'saveMedia', asset })
          added.push(asset.seed)
          const kept = t.data.bytes(asset.bytes ?? 0)
          const of = t.data.bytes(asset.originalBytes ?? 0)
          toast({ text: asset.kind === 'video' ? t.data.upload.video(kept, of) : t.data.upload.done(kept, of), icon: ImageIcon })
        } catch {
          toast({ text: t.data.upload.failed, icon: TriangleAlert })
        }
      }
      return added
    } finally {
      setUploading(false)
    }
  }
  return { upload, uploading }
}
