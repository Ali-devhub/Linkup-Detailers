import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

export default function ModalPortal({ children }) {
  const el = useRef(null)
  if (!el.current) el.current = document.createElement('div')

  useEffect(() => {
    document.body.appendChild(el.current)
    document.body.style.overflow = 'hidden'
    return () => {
      if (el.current && document.body.contains(el.current)) {
        document.body.removeChild(el.current)
      }
      document.body.style.overflow = ''
    }
  }, [])

  return createPortal(children, el.current)
}