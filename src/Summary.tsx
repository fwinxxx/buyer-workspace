import { useEffect, useRef, useState } from 'react'
import { Check, Download, Eye, LoaderCircle } from 'lucide-react'
import { money, order, scenarios, stages, type Scenario } from './order'

type SummaryProps = { scenario: Scenario; count: number; total: number | null; showPending: () => void }

function Status({ scenario, count, showPending }: SummaryProps) {
  const current = scenarios[scenario]
  const descriptions = {
    received: (
      <>
        Получили список из {order.items.length} позиций. Проверим заявку и начнём подбор. Пока от вас
        ничего не требуется.
      </>
    ),
    matching: (
      <>
        В подборе{' '}
        <button className="pending-link" onClick={showPending}>
          тройник DN160/110 45°
        </button>
        <br />
        Пока от вас ничего не требуется.
      </>
    ),
    offered: (
      <>
        Проверьте {count} позиций и реквизиты перед оплатой.
        <br />
        Тройник DN160/110 подбираем отдельно.
      </>
    ),
    paid: (
      <>
        Оплату за {count} позиций получили. Дальше соберём заказ.
        <br />
        Тройник DN160/110 подбираем отдельно.
      </>
    ),
    shipping: (
      <>
        Собираем {count} оплаченных позиций. Сроки указаны в таблице. Тройник DN160/110 подбираем
        отдельно.
      </>
    ),
  }
  return (
    <section className="status" aria-label="Ход обработки">
      <div className="progress-text" aria-live="polite" aria-atomic="true">
        <h2>
          {scenario === 'matching' ? (
            <>
              Подобрано {count} из {order.items.length} позиций
            </>
          ) : (
            current.title
          )}
        </h2>
        <p>{descriptions[scenario]}</p>
      </div>
      <ol>
        {stages.map((name, index) => {
          const state = index < current.stage ? 'done' : index === current.stage ? 'active' : 'future'
          return (
            <li key={name} className={state} aria-current={state === 'active' ? 'step' : undefined}>
              <span className="marker">
                {state === 'done' ? <Check size={15} strokeWidth={3} /> : index + 1}
              </span>
              <span className="step-name">
                <span className="sr-only">
                  {state === 'done' ? 'Пройдено. ' : state === 'active' ? 'Сейчас. ' : 'Далее. '}
                </span>
                {name}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

const pdfUrl = import.meta.env.BASE_URL + order.invoice.filename
function DownloadInvoice() {
  const [state, setState] = useState<'idle' | 'busy' | 'error' | 'saved'>('idle')
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => {
    if (state !== 'saved') return
    const timer = setTimeout(() => setState('idle'), 2700)
    return () => clearTimeout(timer)
  }, [state])

  async function download() {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setState('busy')
    const timeout = setTimeout(() => controller.abort(), 12000)
    try {
      const response = await fetch(pdfUrl, { signal: controller.signal })
      if (!response.ok) throw new Error('Invoice unavailable')
      const file = await response.blob()
      if (
        (await file.slice(0, 5).text()) !== '%PDF-' ||
        !(await file.slice(-1024).text()).includes('%%EOF')
      )
        throw new Error('Invalid PDF')
      if (controller.signal.aborted) return
      const anchor = document.createElement('a')
      const url = URL.createObjectURL(file)
      anchor.href = url
      anchor.download = 'Счёт-' + order.invoice.number + '.pdf'
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      setTimeout(() => URL.revokeObjectURL(url), 60000)
      setState('saved')
    } catch {
      setState('error')
    } finally {
      clearTimeout(timeout)
      request.current = null
    }
  }
  return (
    <>
      <div className="invoice-actions">
        <button className="download" onClick={download} disabled={state === 'busy'}>
          {state === 'busy' ? (
            <LoaderCircle size={19} className="spin" />
          ) : state === 'saved' ? (
            <Check size={19} />
          ) : (
            <Download size={18} />
          )}
          <span aria-live="polite">
            {
              {
                idle: 'Скачать счёт',
                busy: 'Загружаем…',
                saved: 'Загрузка началась',
                error: 'Повторить',
              }[state]
            }
          </span>
          {state === 'idle' && <span className="file-type">PDF</span>}
        </button>
        <a
          href={pdfUrl}
          target="_blank"
          rel="noopener"
          aria-label="Открыть счёт в новой вкладке"
          title="Посмотреть счёт"
        >
          <Eye size={20} />
        </a>
      </div>
      {state === 'error' && (
        <p role="alert" className="error">
          Не удалось скачать PDF. Проверьте соединение и повторите попытку.
        </p>
      )}
    </>
  )
}

function Invoice({ scenario, count, total }: SummaryProps) {
  const { payment } = scenarios[scenario]
  const paid = payment === 'paid'
  if (total === null)
    return (
      <section className="invoice empty-invoice">
        <h2>Счёт ещё не выставлен</h2>
        <p>Здесь появятся сумма и PDF, когда поставщик подберёт товары и укажет цены.</p>
      </section>
    )
  return (
    <section className="invoice" aria-label="Счёт и оплата">
      <div className="invoice-heading">
        <h2>Счёт на {count} позиций</h2>
        <span className={paid ? 'badge paid' : 'badge'}>{paid ? 'Оплачен' : 'Не оплачен'}</span>
      </div>
      <strong className="total">{money(total)}</strong>
      <p>
        {scenario === 'matching'
          ? 'Счёт для сверки. После подбора тройника сумма заявки может измениться.'
          : 'Тройник DN160/110 в этот счёт не входит.'}
      </p>
      <DownloadInvoice />
      <p className="training">№ {order.invoice.number} · Учебный счёт, не для оплаты</p>
    </section>
  )
}

export function Summary(props: SummaryProps) {
  return (
    <div className="overview">
      <Status {...props} />
      <Invoice {...props} />
    </div>
  )
}
