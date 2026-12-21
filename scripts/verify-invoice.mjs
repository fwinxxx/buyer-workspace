// Poppler проверяет содержимое опубликованного документа независимо от кода интерфейса.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const order = JSON.parse(readFileSync('src/order.json', 'utf8'))
const text = execFileSync('pdftotext', ['-layout', 'public/' + order.invoice.filename, '-'], {
  encoding: 'utf8',
})
const compact = (value) => value.replace(/\s+/g, '')
const rubles = (value) => new Intl.NumberFormat('ru-RU').format(value / 100) + ' ₽'

for (const field of [
  order.number,
  order.invoice.number,
  order.payer.name,
  order.payer.inn,
  order.payer.kpp,
  order.payer.address,
  order.payer.email,
  'Не для оплаты',
]) {
  assert(compact(text).includes(compact(field)), 'Нет поля ' + field)
}
const [table, summary] = text.split('Итого за ')
assert(summary, 'В документе нет итоговой строки')
const lines = table.split('\n')
const invoiced = order.items.filter((item) => item.status === 'matched')
assert.equal((table.match(/DEMO-\d{3}\b/g) || []).length, invoiced.length)
for (const item of invoiced) {
  const row = lines.find((s) => s.includes(item.supplierSku))
  assert(row, 'Нет строки ' + item.supplierSku)
  const expected = [
    item.supplierSku,
    item.quantity,
    item.unit,
    rubles(item.unitPriceKopecks),
    rubles(item.quantity * item.unitPriceKopecks),
  ].join(' ')
  assert(compact(row).endsWith(compact(expected)), 'Не совпадает расчёт ' + item.supplierSku)
}
const total = invoiced.reduce((sum, item) => sum + item.quantity * item.unitPriceKopecks, 0)
assert.equal(total, order.totalKopecks)
assert(compact(summary.split('\n')[0]).endsWith(compact(rubles(total))), 'Не совпадает итог счёта')
for (const item of order.items.filter((i) => i.status === 'pending')) {
  assert(summary.includes(item.clientName), 'Не указано исключение ' + item.clientName)
}
console.log(order.invoice.number, invoiced.length + ' позиций', rubles(total))
