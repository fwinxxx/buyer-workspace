import { useState } from 'react'
import { ArrowRight, Clock3, Search, SearchX, Truck, X, ChevronDown } from 'lucide-react'
import {
  initialView,
  type View,
  filterItems,
  money,
  needsSku,
  shortEta,
  summarize,
  type Filter,
  type Item,
  type Scenario,
} from './order'

const filters = { all: 'Все', matched: 'Подобраны', pending: 'В подборе' } as const

// Единица длины остаётся на одной строке с числом.
function productName(value: string | null) {
  return value?.replace(/(\d) (мм|м)(?=\s|$|,)/g, '$1\u00a0$2')
}

function ProductRow({ item, separate, showSku }: { item: Item; separate: boolean; showSku: boolean }) {
  const pending = item.unitPriceKopecks === null
  return (
    <tr className={pending ? 'unmatched' : ''}>
      <td className="number">{item.id}</td>
      <td className="requested">
        <div className="original">
          <img
            src={'./parts/' + item.id + '.webp'}
            width="52"
            height="52"
            alt=""
            onError={(e) => {
              e.currentTarget.hidden = true
            }}
          />
          <div>
            <span className="mobile-label">В заявке · №{item.id}</span>
            {productName(item.clientName)}
          </div>
        </div>
      </td>
      <td className="offered">
        <div className="offer-content">
          <ArrowRight aria-hidden="true" size={16} />
          <div>
            {pending ? (
              <>
                <span className="unpriced">
                  <Clock3 size={15} />
                  {separate ? 'Подбираем отдельно' : 'Ожидает подбора'}
                </span>
                <span className="item-note">
                  {separate ? 'В счёт не входит' : 'Цена пока неизвестна'}
                </span>
              </>
            ) : (
              <>
                <span className="mobile-label">Предложение поставщика</span>
                {productName(item.supplierName)}
                {showSku && <span className="item-note">Арт. {item.supplierSku}</span>}
              </>
            )}
          </div>
        </div>
      </td>
      <td className="num qty">
        <span className="mobile-label">Кол-во</span>
        {item.quantity} {item.unit}
      </td>
      <td className="num cost">
        <span className="mobile-label">Цена за ед.</span>
        {pending ? '—' : money(item.unitPriceKopecks)}
      </td>
      <td className="num subtotal">
        <span className="mobile-label">Сумма</span>
        {pending ? '—' : money(item.quantity * item.unitPriceKopecks)}
      </td>
      <td className="delivery">
        <span className="mobile-label">
          <Truck size={16} />
          Отгрузка
        </span>
        {item.shippingEta ? (
          <span>
            {shortEta(item.shippingEta)} <span className="after-payment">после оплаты</span>
          </span>
        ) : (
          <span>Уточняется</span>
        )}
      </td>
    </tr>
  )
}

type ItemsProps = { items: Item[]; scenario: Scenario; view: View; onChange: (value: View) => void }

export function Items({ items, scenario, view, onChange }: ItemsProps) {
  const { filter, query, eta } = view
  const [showSku, setShowSku] = useState(false)
  const counts = { all: items.length, ...summarize(items) }
  const options = Array.from(new Set(items.flatMap((i) => (i.shippingEta ? [i.shippingEta] : []))))
  const visible = filterItems(items, filter, query, eta)
  const { total, matched } = summarize(visible)
  const filtered = filter !== 'all' || query.trim().length > 0 || !!eta
  const separate = scenario !== 'matching' && scenario !== 'received'
  const pendingLabel = separate ? 'Отдельно' : scenario === 'received' ? 'Ожидают' : 'В подборе'
  function changeFilter(value: Filter) {
    onChange({ ...view, filter: value, eta: value === 'pending' ? '' : eta })
  }
  function reset() {
    onChange(initialView)
  }
  return (
    <section className="items" aria-labelledby="items-heading">
      <div className="tools">
        <div className="items-title">
          <h2 id="items-heading">Состав заявки</h2>
          {counts.matched > 0 && (
            <label className="sku-option">
              <input type="checkbox" checked={showSku} onChange={(e) => setShowSku(e.target.checked)} />
              Артикулы
            </label>
          )}
        </div>
        <div className="filters" role="group" aria-label="Статус позиций">
          {(Object.keys(filters) as Filter[]).map((value) => (
            <button key={value} aria-pressed={filter === value} onClick={() => changeFilter(value)}>
              {value === 'pending' ? pendingLabel : filters[value]} <span>{counts[value]}</span>
            </button>
          ))}
        </div>
        <div className="searchbar">
          <div className="search">
            <Search size={17} />
            <input
              type="search"
              value={query}
              placeholder="Название или артикул"
              aria-label="Название или артикул"
              onChange={(e) => onChange({ ...view, query: e.target.value })}
            />
            {query && (
              <button
                aria-label="Очистить поиск"
                onClick={(e) => {
                  onChange({ ...view, query: '' })
                  e.currentTarget.parentElement?.querySelector('input')?.focus()
                }}
              >
                <X size={16} />
              </button>
            )}
          </div>
          {options.length > 0 && (
            <label
              className={'eta-select' + (eta ? ' selected' : '')}
              title="Срок отгрузки после оплаты"
            >
              <Truck size={17} />
              <span>{eta ? shortEta(eta) : 'Отгрузка'}</span>
              <ChevronDown size={14} />
              <select
                aria-label="Срок отгрузки после оплаты"
                value={eta}
                onChange={(e) =>
                  onChange({
                    ...view,
                    eta: e.target.value,
                    filter: filter === 'pending' ? 'all' : filter,
                  })
                }
              >
                <option value="">Все сроки отгрузки</option>
                {options.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>
      <div className="results" aria-live="polite">
        {filtered && visible.length > 0 && (
          <>
            <span>
              Показано {visible.length} из {items.length}
              {total !== null && (
                <>
                  {' '}
                  · Сумма по выборке <strong>{money(total)}</strong>
                </>
              )}
            </span>
            <button className="link" onClick={reset}>
              Сбросить
            </button>
          </>
        )}
      </div>
      {visible.length > 0 ? (
        <table aria-label="Товары и предложения">
          <thead>
            <tr>
              <th scope="col" className="number">
                №
              </th>
              <th scope="col" className="requested">
                В вашей заявке
              </th>
              <th scope="col" className="offered">
                Предложение поставщика
              </th>
              <th scope="col" className="num qty">
                Кол-во
              </th>
              <th scope="col" className="num cost">
                Цена за ед.
              </th>
              <th scope="col" className="num subtotal">
                Сумма
              </th>
              <th scope="col" className="delivery">
                Отгрузка
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((item) => (
              <ProductRow
                key={item.id}
                item={item}
                separate={separate}
                showSku={showSku || needsSku(item, query)}
              />
            ))}
          </tbody>
        </table>
      ) : (
        <div className="no-results" role="status">
          <SearchX size={32} />
          <h3>{query.trim() ? 'Ничего не найдено' : 'Нет позиций с таким статусом'}</h3>
          <p>
            {query.trim() ? 'Проверьте название или артикул.' : 'Вернитесь к полному составу заявки.'}
          </p>
          <button className="link" onClick={reset}>
            Сбросить фильтры
          </button>
        </div>
      )}
      {visible.length > 0 && (
        <div className="table-total">
          {total === null ? (
            'Стоимость пока неизвестна'
          ) : (
            <>
              <span>
                {filtered ? 'Сумма по выборке' : 'Итого по предложению'} ({matched})
              </span>
              <strong>{money(total)}</strong>
            </>
          )}
        </div>
      )}
    </section>
  )
}
