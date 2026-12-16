import { useRef } from 'react'
import { useState } from 'react'
import { Bookmark, BookmarkCheck, ImagePlus, Loader2, Shield, X } from 'lucide-react'
import { KeepBox } from '../compose/Pickers'
import { photo } from '../../data/assets'
import { FORMATS, formatOn, isVertical, mediaInfo } from '../../data/formats'
import { clientNotices, excerpt, submittedNotices } from '../../data/notices'
import { approversFor, can } from '../../data/permissions'
import { clientsOf, firstStage, needsClient } from '../../data/workflow'
import { useWorkspace } from '../../data/store'
import type { NetworkId, Post, PostFormat } from '../../data/types'
import { useI18n } from '../../i18n'
import { useLibraryUpload } from '../library/useUpload'
import { useToast } from '../Toast'
import { Button } from '../ui'

const MAX = 20

/** Who could look at the post if it were sent now, and whether it goes to the client first. */
function reviewTarget(ws: ReturnType<typeof useWorkspace>['ws'], me: string, post: Post) {
  const clientStep = needsClient(ws, post.brandId)
  const stage = firstStage(ws, me, post.brandId)
  const approvers = stage === 'client' ? clientsOf(ws, post.brandId) : approversFor(ws, post.brandId).filter((m) => m.id !== me && (!clientStep || m.role !== 'client'))
  return { clientStep, stage, approvers }
}

/**
 * The drawer's artwork, straight from the calendar: the produced image or
 * video uploaded onto the post (a light copy, added to the brand's library as
 * in the composer), removed again, and — only if wanted — the post sent for
 * review with it. Nothing is sent by uploading alone.
 */
export function DrawerMedia({ post, now }: { post: Post; now: Date }) {
  const { t } = useI18n()
  const k = t.drawer.artwork
  const { ws, dispatch, undoable } = useWorkspace()
  const toast = useToast()
  const me = ws.currentUserId
  const input = useRef<HTMLInputElement>(null)
  const { upload, uploading } = useLibraryUpload()
  const [keep, setKeep] = useState(false)
  const mayEdit = can(ws, me, 'post.create')
  const { clientStep, stage, approvers } = reviewTarget(ws, me, post)
  const reviewable = mayEdit && ['draft', 'scheduled', 'changes_requested', 'failed'].includes(post.status) && approvers.length > 0

  if (!mayEdit && post.media.length === 0) return null

  // A 9:16 picture going to a feed gets cropped to 4:5 there: offer the story (or, for a video, the reel) instead.
  const info = mediaInfo(ws.media, post.media)
  const asVertical = (n: NetworkId): PostFormat | null => {
    const want: PostFormat = info.every((m) => m.kind === 'video') ? 'reel' : 'story'
    return FORMATS[n].includes(want) && formatOn(n, post.formats, info) === 'post' ? want : null
  }
  const cropped = isVertical(info) ? post.networks.filter((n) => asVertical(n)) : []
  const toVertical = () => {
    const formats = { ...post.formats }
    for (const n of cropped) formats[n] = asVertical(n)!
    toast({ text: k.madeVertical(cropped.length), undo: undoable({ type: 'savePost', post: { ...post, formats }, by: me, at: iso() }) })
  }

  const iso = () => new Date(Math.floor(now.getTime() / 60_000) * 60_000).toISOString()

  const sendForReview = (p: Post) => {
    const at = iso()
    const sent: Post = { ...p, status: 'awaiting_approval', reviews: [...p.reviews, { by: me, at, decision: 'submitted' }], ...(clientStep && { stage }) }
    dispatch({ type: 'savePost', post: sent, by: me, at })
    dispatch({ type: 'audit', event: { id: `au-${Date.now().toString(36)}`, actorId: me, kind: 'approval', action: { type: 'sentForApproval', excerpt: excerpt(p.text) || t.compose.untitled, brandId: p.brandId }, at } })
    dispatch({ type: 'notify', notices: stage === 'client' && clientStep ? clientNotices(ws, me, sent, Date.parse(at)) : submittedNotices(ws, me, sent, Date.parse(at)) })
    toast({ text: stage === 'client' && clientStep ? t.collab.client.sent(t.collab.list(approvers.map((m) => m.name.split(' ')[0]!))) : t.compose.toast.sent(approvers.length), icon: Shield })
  }

  const add = async (files: File[]) => {
    if (!files.length) return
    const seeds = await upload(files, post.brandId, now, { keep })
    if (!seeds.length) return
    const next: Post = { ...post, media: [...post.media, ...seeds].slice(0, MAX) }
    dispatch({ type: 'savePost', post: next, by: me, at: iso() })
    // Uploading never sends: the toast offers it, as does the button below.
    if (reviewable) toast({ text: k.added(seeds.length), icon: ImagePlus, action: { label: k.send, run: () => sendForReview(next) } })
  }

  const asset = (seed: string) => ws.media.find((m) => m.seed === seed)
  /** Keeps an upload in the library after all, or makes it this post's alone again. */
  const toggleKeep = (seed: string) => {
    const a = asset(seed)
    if (!a) return
    toast({ text: a.postOnly ? k.keptToast : k.unkeptToast, undo: undoable({ type: 'saveMedia', asset: { ...a, postOnly: a.postOnly ? undefined : true } }) })
  }

  const remove = (seed: string) => {
    toast({ text: k.removed, undo: undoable({ type: 'savePost', post: { ...post, media: post.media.filter((s) => s !== seed) }, by: me, at: iso() }) })
  }

  return (
    <section aria-label={k.title} className="grid gap-3 rounded-[22px] border border-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold">{k.title}</h3>
        {mayEdit && post.media.length < MAX && (
          <span className="flex flex-wrap items-center gap-2.5">
            <KeepBox keep={keep} onChange={setKeep} />
            <Button size="sm" variant="ghost" icon={uploading ? Loader2 : ImagePlus} onClick={() => input.current?.click()} disabled={uploading} aria-busy={uploading}>
              {uploading ? k.uploading : post.media.length ? k.addMore : k.upload}
            </Button>
          </span>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*,video/*"
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])]
          e.target.value = ''
          void add(files)
        }}
      />
      {post.media.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {post.media.map((seed, i) => (
            <li key={seed} className="relative size-[76px] overflow-hidden rounded-[14px] bg-well">
              <img src={photo(seed, 160)} alt="" className="size-full object-cover" />
              {mayEdit && asset(seed)?.bytes !== undefined && (
                <button
                  type="button"
                  aria-pressed={!asset(seed)!.postOnly}
                  aria-label={asset(seed)!.postOnly ? k.keep : k.kept}
                  title={asset(seed)!.postOnly ? k.keep : k.kept}
                  onClick={() => toggleKeep(seed)}
                  className="absolute left-1 top-1 grid size-6 cursor-pointer place-items-center rounded-full bg-black/60 text-white hover:bg-black/80"
                >
                  {asset(seed)!.postOnly ? <Bookmark className="size-3.5" aria-hidden /> : <BookmarkCheck className="size-3.5" aria-hidden />}
                </button>
              )}
              {mayEdit && (
                <button
                  type="button"
                  aria-label={k.remove(i + 1)}
                  onClick={() => remove(seed)}
                  className="absolute right-1 top-1 grid size-6 cursor-pointer place-items-center rounded-full bg-black/60 text-white hover:bg-black/80"
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            void add([...e.dataTransfer.files].filter((f) => /^(image|video)\//.test(f.type)))
          }}
          className="grid cursor-pointer place-items-center gap-1 rounded-[16px] border border-dashed border-line-2 px-4 py-5 text-center text-2xs text-muted hover:bg-glass-2"
        >
          <ImagePlus className="size-5" aria-hidden />
          {k.drop}
        </button>
      )}
      {cropped.length > 0 && (
        <div className="grid gap-2 rounded-[16px] bg-glass-2 px-3.5 py-3 text-2xs">
          <p className="font-semibold">{k.vertical}</p>
          {mayEdit && (
            <div>
              <Button size="sm" variant="ghost" onClick={toVertical}>
                {info.every((m) => m.kind === 'video') ? k.asReel : k.asStory}
              </Button>
            </div>
          )}
        </div>
      )}
      {reviewable && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" icon={Shield} onClick={() => sendForReview(post)}>
            {k.send}
          </Button>
          <span className="text-2xs text-muted">{k.sendHint(approvers.map((m) => m.name.split(' ')[0]!).join(', '))}</span>
        </div>
      )}
    </section>
  )
}
