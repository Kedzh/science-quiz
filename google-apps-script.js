/**
 * Google Apps Script — приём результатов викторины в Google Таблицу.
 *
 * Как использовать:
 * 1. Создайте Google Таблицу (например, «Результаты викторины»).
 * 2. В ней: Расширения → Apps Script.
 * 3. Удалите всё из редактора и вставьте этот код.
 * 4. Нажмите значок шестерёнки → «Развёртывание» → «Новое развёртывание».
 *    Тип: «Веб-приложение», «Выполнять от имени: Я»,
 *    «Доступ: anyone / Все, у кого есть ссылка».
 * 5. Скопируйте URL веб-приложения и вставьте его в app.js в константу SHEET_URL.
 */

const SHEET_NAME = 'Результаты';
const HEADERS = ['Дата', 'Имя', 'Фамилия', 'Класс', 'Предмет', 'Сложность', 'Счёт', 'Всего'];

/** Проверка: открытие URL в браузере должно показать это сообщение. */
function doGet() {
  return ContentService.createTextOutput('Викторина: endpoint активен').setMimeType(ContentService.MimeType.TEXT);
}

/** Приём результатов из викторины. */
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      throw new Error('Пустой запрос');
    }
    const data = JSON.parse(e.postData.contents);

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      sheet = ss.insertSheet(SHEET_NAME);
      sheet.appendRow(HEADERS);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
      sheet.setColumnWidth(1, 170);
      sheet.setColumnWidth(2, 120);
      sheet.setColumnWidth(3, 140);
      sheet.setColumnWidth(4, 90);
      sheet.setColumnWidth(5, 150);
      sheet.setColumnWidth(6, 110);
      sheet.setColumnWidth(7, 80);
      sheet.setColumnWidth(8, 80);
    }

    sheet.appendRow([
      data.date ? new Date(data.date) : new Date(),
      String(data.firstName || ''),
      String(data.lastName || ''),
      String(data.grade || ''),
      String(data.subject || ''),
      String(data.difficulty || ''),
      Number(data.score) || 0,
      Number(data.total) || 0,
    ]);

    return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
  } catch (err) {
    return ContentService.createTextOutput('ERROR: ' + err.message).setMimeType(ContentService.MimeType.TEXT);
  }
}
