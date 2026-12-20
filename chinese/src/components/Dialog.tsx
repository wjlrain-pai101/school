import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Dialog({ title, close, children, variant = '' }: {
  title: string; close: () => void; children: ReactNode; variant?: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog ref={dialog} className={variant} aria-label={title} onCancel={close}
    onClick={e => { if (e.target === dialog.current) close() }}>
    <div className="dialog-top row spread"><h2>{title}</h2>
      <button className="icon" aria-label="关闭" onClick={close}><X/></button>
    </div>
    <div className="dialog-body stack">{children}</div>
  </dialog>
}
