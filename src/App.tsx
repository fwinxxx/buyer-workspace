import { useEffect, useRef, useState } from 'react'
import { CopyButton, Header, OrderStages } from './Controls'
import { Summary } from './Summary'
import { Items } from './Items'
import { initialView, getScenario, itemsFor, order, summarize, type Scenario } from './order'

function readScenario() {
  return getScenario(new URLSearchParams(location.search).get('stage'))
}

export function App() {
  const [scenario, setScenario] = useState(readScenario)
  const table = useRef<HTMLDivElement>(null)
  const [view, setView] = useState(initialView)
  useEffect(() => {
    const restore = () => {
      setView(initialView)
      setScenario(readScenario())
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  function select(value: Scenario) {
    if (value === scenario) return
    const url = new URL(location.href)
    if (value === 'matching') url.searchParams.delete('stage')
    else url.searchParams.set('stage', value)
    history.pushState(null, '', url)
    setView(initialView)
    setScenario(value)
  }
  function showPending() {
    setView({ ...initialView, filter: 'pending' })
    table.current?.focus({ preventScroll: true })
    table.current?.scrollIntoView({ block: 'start' })
  }
  const items = itemsFor(scenario)
  const { matched, total } = summarize(items)
  return (
    <>
      <Header />
      <main className="container">
        <div className="titlebar">
          <div className="title">
            <h1>Заявка №{order.number}</h1>
            <CopyButton value={order.number} label="Скопировать номер заявки" />
          </div>
          <OrderStages scenario={scenario} onChange={select} />
        </div>
        {scenario !== 'matching' && (
          <div className="stage-preview">
            <span>Просмотр этапа</span>
            <button className="link" onClick={() => select('matching')}>
              К текущему этапу
            </button>
          </div>
        )}
        <Summary scenario={scenario} count={matched} total={total} showPending={showPending} />
        <div ref={table} className="table-anchor" tabIndex={-1}>
          <Items items={items} scenario={scenario} view={view} onChange={setView} />
        </div>
      </main>
    </>
  )
}
