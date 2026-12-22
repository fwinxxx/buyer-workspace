import { describe, expect, it } from 'vitest'
import {
  filterItems,
  getScenario,
  itemsFor,
  money,
  needsSku,
  order,
  scenarios,
  summarize,
} from './order'

const items = itemsFor('matching')
describe('Сверка предложения', () => {
  it('проверяет исходные суммы строк, артикулы и итог в копейках', () => {
    expect(items).toHaveLength(10)
    expect(new Set(items.map((item) => item.id)).size).toBe(10)
    const matched = items.filter((item) => item.status === 'matched')
    expect(matched).toHaveLength(9)
    for (const item of matched) {
      expect(item.supplierName).toBeTruthy()
      expect(item.supplierSku).toBe('DEMO-' + String(item.id).padStart(3, '0'))
      expect(item.quantity * Number(item.unitPriceKopecks)).toBe(item.lineTotalKopecks)
    }
    expect(summarize(items)).toEqual({ matched: 9, pending: 1, total: 13178600 })
    expect(summarize(items).total).toBe(order.totalKopecks)
    expect(money(order.totalKopecks)).toBe('131 786 ₽')
  })
  it('не подменяет отсутствующее предложение нулевой ценой', () => {
    const pending = filterItems(items, 'pending', '', '')
    expect(pending).toMatchObject([
      {
        id: 10,
        quantity: 4,
        supplierName: null,
        unitPriceKopecks: null,
        lineTotalKopecks: null,
        shippingEta: null,
      },
    ])
    expect(summarize(pending).total).toBeNull()
    expect(summarize([]).total).toBeNull()
    const priced = items[0]
    if (priced.unitPriceKopecks === null) throw new Error('Нужна цена')
    expect(summarize([{ ...priced, unitPriceKopecks: 0 }]).total).toBe(0)
  })
  it('разбивает отгрузку на две группы без изменения общей суммы', () => {
    const batches = [items[0], items[8]].map((i) =>
      summarize(filterItems(items, 'all', '', i.shippingEta!)),
    )
    expect(batches).toMatchObject([
      { matched: 7, total: 6584400 },
      { matched: 2, total: 6594200 },
    ])
    expect(summarize(items).total).toBe(order.totalKopecks)
  })
  it('раскрывает артикул только когда он объясняет совпадение', () => {
    expect(needsSku(items[0], 'Sinikon demo001')).toBe(true)
    expect(needsSku(items[0], 'Труба DN110')).toBe(false)
    expect(needsSku(items[0], '3')).toBe(false)
    expect(needsSku(items[9], 'Тройник')).toBe(false)
  })
  it('ищет по словам в обоих названиях и артикулу с учётом фильтра', () => {
    expect(filterItems(items, 'all', '  СИНИКОН  ', '')).toEqual([])
    for (const text of ['sinikon  Ду 110', 'НПВХ 3,2', 'DEMO001', '110x3.2']) {
      expect(filterItems(items, 'all', text, '')).toEqual([items[0]])
    }
    expect(filterItems(items, 'pending', 'троиник', '')).toEqual([])
    expect(filterItems(items, 'pending', 'ТРОЙНИК', '')).toEqual([items[9]])
  })
})
describe('Этапы', () => {
  it('скрывает данные о предложениях до подбора и сохраняет исходную заявку', () => {
    const before = itemsFor('received')
    expect(summarize(before)).toEqual({ matched: 0, pending: 10, total: null })
    expect(
      before.every(
        (row) => row.supplierSku === null && row.shippingEta === null && row.supplierName === null,
      ),
    ).toBe(true)
    expect(before.map((i) => i.clientName)).toEqual(items.map((i) => i.clientName))
    expect(items[0].supplierName).toContain('Sinikon')
    expect(scenarios.received.payment).toBe('none')
  })
  it('поступление оплаты не переводит заказ в отгрузку', () => {
    expect(scenarios.paid.stage).toBe(scenarios.offered.stage)
    expect(scenarios.paid.payment).not.toBe(scenarios.offered.payment)
    expect(itemsFor('paid')).toEqual(itemsFor('offered'))
    expect(scenarios.shipping.stage).toBeGreaterThan(scenarios.paid.stage)
  })
  it('восстанавливает снимок по ссылке и безопасно обрабатывает неизвестный', () => {
    expect(getScenario('shipping')).toBe('shipping')
    for (const id of [null, '', 'constructor', '__proto__', 'XX'])
      expect(getScenario(id)).toBe('matching')
  })
})
