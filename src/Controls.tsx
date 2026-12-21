import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Copy, MonitorPlay, X } from 'lucide-react'
import { order, scenarios, type Scenario } from './order'

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [message, setMessage] = useState('')
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), 2600)
    return () => clearTimeout(timer)
  }, [message])
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setMessage('Скопировано')
    } catch {
      setMessage('Выделите текст и скопируйте вручную')
    }
  }
  return (
    <span className="copy">
      <button type="button" aria-label={label} title={label} onClick={copy} className="icon-btn">
        {message === 'Скопировано' ? <Check size={18} /> : <Copy size={17} />}
      </button>
      <span role="status" className="tip">
        {message}
      </span>
    </span>
  )
}

const payer = order.payer
const fields = [
  ['Покупатель и плательщик', payer.name],
  ['ИНН', payer.inn],
  ['КПП', payer.kpp],
  ['Адрес', payer.address],
  ['Электронная почта', payer.email],
]

export function Header() {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <header>
      <div className="container masthead">
        <div className="identity">
          <img src="./mark.svg" width="36" height="36" alt="" />
          Поток
        </div>
        <span className="product-name">Кабинет покупателя</span>
        <button
          className="profile"
          onClick={(e) => {
            e.currentTarget.focus({ preventScroll: true })
            dialog.current?.showModal()
          }}
          aria-label="Реквизиты покупателя"
          aria-haspopup="dialog"
        >
          <span className="avatar">УП</span>
          <span className="company">
            {payer.name}
            <small>Реквизиты</small>
          </span>
          <ChevronDown size={16} />
        </button>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="payer-title"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close()
        }}
      >
        <div className="details">
          <div className="dialog-title">
            <h2 id="payer-title">Реквизиты покупателя</h2>
            <button className="icon-btn" onClick={() => dialog.current?.close()} aria-label="Закрыть">
              <X size={20} />
            </button>
          </div>
          <dl>
            {fields.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  {value}
                  <CopyButton value={value} label={'Копировать поле «' + label + '»'} />
                </dd>
              </div>
            ))}
          </dl>
          <p>{payer.note}</p>
        </div>
      </dialog>
    </header>
  )
}

export function Demo({ scenario, onChange }: { scenario: Scenario; onChange: (s: Scenario) => void }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  function close() {
    setOpen(false)
    toggle.current?.focus()
  }
  return (
    <div
      className="demo"
      ref={root}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) close()
      }}
    >
      <button
        className="demo-toggle"
        aria-expanded={open}
        aria-controls="scenarios"
        ref={toggle}
        onClick={(e) => {
          e.currentTarget.focus({ preventScroll: true })
          setOpen(!open)
        }}
      >
        <MonitorPlay size={18} />
        <span>
          Демо<span className="wide">-сценарии</span>
        </span>
        <ChevronDown size={15} />
      </button>
      <div id="scenarios" hidden={!open} className="scenarios">
        <h2>Сценарии заявки</h2>
        <p>Переключение меняет только демо.</p>
        {(Object.keys(scenarios) as Scenario[]).map((key, index) => {
          const option = scenarios[key]
          return (
            <button
              key={key}
              aria-pressed={scenario === key}
              onClick={() => {
                onChange(key)
                close()
              }}
            >
              <span className="ordinal">{index + 1}</span>
              <span>
                {option.title}
                <small>{option.detail}</small>
              </span>
              {scenario === key && <Check size={18} />}
            </button>
          )
        })}
      </div>
    </div>
  )
}
