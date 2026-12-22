import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function selectScenario(page: Page, title: string) {
  await page.getByRole('button', { name: /^Этапы/ }).click()
  await page
    .getByRole('group', { name: 'Просмотр этапов' })
    .getByRole('button', { name: new RegExp('^' + title) })
    .click()
}
test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: /Заявка №853933/ })).toBeVisible()
})

test('Полная заявка, незавершённая строка и возврат', async ({ page }) => {
  const rows = page.locator('tbody tr')
  await expect(rows).toHaveCount(10)
  await expect(rows.first()).toContainText('Ду110, 3 м')
  await expect(rows.first()).toContainText('Sinikon')
  await expect(rows.first()).toContainText('16 304 ₽')
  await expect(page.locator('.total')).toHaveText('131 786 ₽')
  await page.getByRole('button', { name: /тройник DN160/ }).click()
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('Тройник DN160/110 45°')
  await expect(rows).toContainText('4 шт.')
  await expect(rows).toContainText('Цена пока неизвестна')
  await expect(rows).not.toContainText('₽')
  await expect(page.locator('.total')).toHaveText('131 786 ₽')
  await page.getByRole('button', { name: 'Сбросить' }).click()
  await expect(rows).toHaveCount(10)
  await selectScenario(page, 'Заявка принята')
  await page.goBack()
  await expect(rows).toHaveCount(10)
  await selectScenario(page, 'Предложение готово')
  await selectScenario(page, 'Подбираем товары')
  await expect(rows).toHaveCount(10)
})

test('Поиск по двум названиям и артикулу, пустая выборка и срок', async ({ page }) => {
  const search = page.getByRole('searchbox')
  const rows = page.locator('tbody tr')
  await page.getByRole('button', { name: 'Подобраны 9' }).click()
  await expect(rows).toHaveCount(9)
  for (const q of ['НПВХ', 'Sinikon', 'demo-009']) {
    await search.fill(q)
    await expect(rows).toHaveCount(q === 'НПВХ' ? 2 : 1)
    if (q === 'demo-009') await expect(rows).toContainText('DEMO-009')
    else await expect(rows.first()).not.toContainText('DEMO-')
  }
  await search.fill('нет такого товара')
  await expect(page.getByText('Ничего не найдено')).toBeVisible()
  await page.getByRole('button', { name: 'Сбросить фильтры' }).click()
  await expect(search).toHaveValue('')
  await page.getByRole('combobox').selectOption({ index: 2 })
  await page.getByRole('button', { name: 'Подобраны 9' }).click()
  await expect(rows).toHaveCount(2)
  await expect(page.locator('.table-total')).toContainText('65 942 ₽')
  await expect(page.locator('.total')).toHaveText('131 786 ₽')
  await page.getByRole('button', { name: 'В подборе 1' }).click()
  await expect(rows).toHaveCount(1)
  await expect(page.getByRole('combobox')).toHaveValue('')
})

test('Реквизиты, закрытие и возврат фокуса', async ({ page }) => {
  const trigger = page.getByRole('button', { name: /Реквизиты покупателя/ })
  await trigger.click()
  const dialog = page.getByRole('dialog')
  for (const text of [
    'ООО Учебный покупатель',
    '0000000000',
    '000000000',
    'Учебный адрес, дом 0',
    'buyer@example.com',
  ]) {
    await expect(dialog).toContainText(text)
  }
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(trigger).toBeFocused()
})

test('Обработка и оплата независимы, этап сохраняется в URL', async ({ page }) => {
  await selectScenario(page, 'Заявка принята')
  await expect(page.getByText('Счёт ещё не выставлен')).toBeVisible()
  await expect(page.locator('tbody')).not.toContainText('₽')
  await expect(page.locator('.download')).toHaveCount(0)
  await selectScenario(page, 'Предложение готово')
  const stage = page.locator('[aria-current="step"]')
  await expect(stage).toContainText('Предложение')
  await expect(page.locator('.badge')).toHaveText('Не оплачен')
  await selectScenario(page, 'Оплата получена')
  await expect(stage).toContainText('Предложение')
  await expect(page.locator('.badge')).toHaveText('Оплачен')
  await page.reload()
  await expect(page.locator('.badge')).toHaveText('Оплачен')
  await selectScenario(page, 'Готовим к отгрузке')
  await expect(stage).toContainText('Отгрузка')
  await page.goBack()
  await expect(stage).toContainText('Предложение')
  await selectScenario(page, 'Подбираем товары')
  await expect(page.locator('.badge')).toHaveText('Не оплачен')
  await expect(page.locator('tbody tr')).toHaveCount(10)
})

test('Просмотр этапов и артикулов без изменения заявки', async ({ page }) => {
  const sku = page.getByRole('checkbox', { name: 'Артикулы' })
  const rows = page.locator('tbody')
  await expect(page.locator('main')).not.toContainText(/Демо|Учебная заявка|в масштабе|DEMO-/i)
  await sku.check()
  await expect(rows).toContainText('DEMO-001')
  await selectScenario(page, 'Оплата получена')
  await expect(page.getByText('Просмотр этапа', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'К текущему этапу' }).click()
  await expect(page.getByRole('heading', { name: 'Подобрано 9 из 10 позиций' })).toBeVisible()
  await expect(page.getByText('Просмотр этапа', { exact: true })).not.toBeVisible()
  await expect(sku).toBeChecked()
  await sku.uncheck()
  await expect(rows).not.toContainText('DEMO-001')
})

test('Скачивается подлинный PDF сборки, просмотр ведёт на тот же файл', async ({ page, request }) => {
  const reference = await readFile('public/invoice-demo.pdf')
  const event = page.waitForEvent('download')
  await page.getByRole('button', { name: /Скачать счёт/ }).click()
  const download = await event
  expect(download.suggestedFilename()).toContain('DEMO-853933.pdf')
  const file = await readFile(await download.path())
  expect(file.subarray(0, 5).toString()).toBe('%PDF-')
  expect(file.equals(reference)).toBe(true)
  const href = await page.getByRole('link', { name: /Открыть счёт/ }).getAttribute('href')
  const response = await request.get(new URL(href!, page.url()).href)
  expect(response.ok()).toBe(true)
  expect((await response.body()).equals(file)).toBe(true)
})

test('Обрыв сети и HTML вместо PDF, затем успешный повтор', async ({ page }) => {
  const path = '**/invoice-demo.pdf'
  await page.route(path, (route) => route.abort())
  await page.locator('.download').click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.unroute(path)
  await page.route(path, (route) => route.fulfill({ status: 200, body: '<html>Ошибка</html>' }))
  await page.locator('.download').click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.unroute(path)
  const event = page.waitForEvent('download')
  await page.locator('.download').click()
  await event
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('Нет горизонтальной прокрутки и потерянных изображений', async ({ page }, testInfo) => {
  await page.evaluate(() => document.fonts.ready)
  await expect
    .poll(() =>
      page
        .locator('tbody img')
        .evaluateAll((images) => images.filter((i) => (i as HTMLImageElement).naturalWidth > 0).length),
    )
    .toBe(10)
  const sizes =
    testInfo.project.name !== 'desktop'
      ? [320, 360, 380, 381, 390, 430, 640, 641, 768, 880]
      : [881, 960, 1024, 1030, 1031, 1120, 1180, 1181, 1200, 1440]
  await page.getByRole('checkbox', { name: 'Артикулы' }).check()
  for (const width of sizes) {
    await page.setViewportSize({ width, height: 900 })
    const problems = await page.evaluate(() =>
      [
        document.documentElement,
        ...document.querySelectorAll('tr,th,td,li,.tools,.filters,.status,.titlebar,.items-title'),
      ]
        .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1)
        .map((el) => el.tagName + '.' + el.className),
    )
    if (problems.length) {
      await page.screenshot({ path: testInfo.outputPath('layout-' + width + '.png') })
    }
    expect(problems, 'Ширина ' + width).toEqual([])
  }
})

test('До подбора пояснение под заголовком счёта на планшете', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 })
  await selectScenario(page, 'Заявка принята')
  const box = page.locator('.empty-invoice')
  const heading = await box.getByRole('heading').boundingBox()
  const message = await box.locator('p').boundingBox()
  expect(message!.y).toBeGreaterThanOrEqual(heading!.y + heading!.height)
})

test('Закрытие меню по Escape, поиск без цены и очистка', async ({ page }) => {
  const menu = page.getByRole('button', { name: /^Этапы/ })
  await menu.click()
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  const search = page.getByRole('searchbox')
  await search.fill('DN160/110')
  await expect(page.locator('.table-total')).toHaveText('Стоимость пока неизвестна')
  await page.getByRole('button', { name: 'Очистить поиск' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(10)
  await expect(search).toBeFocused()
})
