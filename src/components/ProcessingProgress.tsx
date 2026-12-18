export type Phase = 'idle' | 'uploading' | 'queued' | 'processing' | 'finalizing' | 'done' | 'failed'
export const PHASE_LABEL: Record<Phase, string> = {
  idle: '', uploading: 'Uploading', queued: 'Queued', processing: 'Processing', finalizing: 'Finalizing', done: 'Completed', failed: 'Failed',
}

/** Honest progress: width comes from real server-reported progress, never a fake timer. */
export default function ProcessingProgress({ phase, progress }: { phase: Phase; progress: number }) {
  return (
    <div className="status" role="status" aria-live="polite">
      <div className="progress" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><div style={{ width: `${progress}%` }} /></div>
      <span>{PHASE_LABEL[phase]}{phase === 'queued' || phase === 'processing' ? ` ${progress}%` : '…'}</span>
    </div>
  )
}
