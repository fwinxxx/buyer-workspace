import order from './order.json'

export { order }
export type Item = (typeof order.items)[number]
export type Filter = 'all' | 'matched' | 'pending'

export const initialView = { filter: 'all' as Filter, query: '', eta: '' }
export type View = typeof initialView

export const stages = ['Принята', 'Подбор', 'Предложение', 'Отгрузка'] as const

// Снимки одной заявки. Состояние счёта может измениться независимо от этапа.
export const scenarios = {
  received: { stage: 0, payment: 'none', title: 'Заявка принята', detail: 'Ждём начала подбора' },
  matching: {
    stage: 1,
    payment: 'unpaid',
    title: 'Подбираем товары',
    detail: '9 из 10 позиций · исходные данные',
  },
  offered: { stage: 2, payment: 'unpaid', title: 'Предложение готово', detail: 'Счёт ожидает оплаты' },
  paid: { stage: 2, payment: 'paid', title: 'Предложение готово', detail: 'Оплата подтверждена' },
  shipping: {
    stage: 3,
    payment: 'paid',
    title: 'Готовим к отгрузке',
    detail: 'Комплектация оплаченных товаров',
  },
} as const
export type Scenario = keyof typeof scenarios

export function getScenario(value: string | null): Scenario {
  return value && Object.hasOwn(scenarios, value) ? (value as Scenario) : 'matching'
}

export function itemsFor(scenario: Scenario): Item[] {
  if (scenario !== 'received') return order.items
  return order.items.map(({ id, clientName, quantity, unit }) => ({
    id,
    clientName,
    quantity,
    unit,
    supplierName: null,
    supplierSku: null,
    unitPriceKopecks: null,
    lineTotalKopecks: null,
    shippingEta: null,
    status: 'pending',
  }))
}

export function summarize(items: Item[]) {
  let matched = 0
  let subtotal = 0
  for (const item of items) {
    if (item.unitPriceKopecks === null) continue
    matched++
    subtotal += item.quantity * item.unitPriceKopecks
  }
  return { matched, pending: items.length - matched, total: matched ? subtotal : null }
}

const rubles = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })
export function money(kopecks: number) {
  return rubles.format(kopecks / 100) + ' ₽'
}

export function shortEta(eta: string) {
  return eta.replace('-', '–').replace(/ рабочих (дня|дней) после оплаты$/, ' раб. дн.')
}

const normalize = (text: string) =>
  text
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[×xх]/g, 'х')
    .replace(/[.,]/g, '.')
    .replace(/(dn|ду)\s*/g, 'dn')
    .replace(/[-–]/g, '')

export function filterItems(items: Item[], filter: Filter, query: string, eta: string) {
  const terms = normalize(query.trim()).split(/\s+/)
  return items.filter((item) => {
    if (filter !== 'all' && item.status !== filter) return false
    if (eta && item.shippingEta !== eta) return false
    const text = normalize([item.clientName, item.supplierName, item.supplierSku].join(' '))
    return terms.every((term) => text.includes(term))
  })
}
