/**
 * Wildcats Den → Google Sheet live copy.
 *
 * Copies every website order and the current stock into two tabs of this spreadsheet,
 * "Website Orders" and "Website Stock", every minute. The website stays the source of truth:
 * edits made in these two tabs are overwritten on the next sync. Other tabs are never touched.
 *
 * Setup (once):
 * 1. In the spreadsheet: Extensions → Apps Script. Paste this whole file into Code.gs and save.
 * 2. Project Settings (gear) → Script Properties → add:
 *      SITE_URL         https://wildcatsden.netlify.app
 *      SHEET_SYNC_TOKEN (the same long random value set as SHEET_SYNC_TOKEN in Netlify)
 * 3. Run `setup` once from the toolbar and approve the permissions it asks for.
 *    It runs the first sync and adds a trigger that repeats it every minute.
 */

const TABS = { orders: 'Website Orders', stock: 'Website Stock' };

function setup() {
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'syncWebsite')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('syncWebsite').timeBased().everyMinutes(1).create();
  syncWebsite();
}

function syncWebsite() {
  const props = PropertiesService.getScriptProperties();
  const site = (props.getProperty('SITE_URL') || '').replace(/\/$/, '');
  const token = props.getProperty('SHEET_SYNC_TOKEN');
  if (!site || !token) throw new Error('Set SITE_URL and SHEET_SYNC_TOKEN in Script Properties.');

  const res = UrlFetchApp.fetch(site + '/api/sheet-export', {
    headers: { Authorization: 'Bearer ' + token },
    muteHttpExceptions: true,
  });
  if (res.getResponseCode() !== 200) {
    throw new Error('Sync failed (' + res.getResponseCode() + '). Check SITE_URL and SHEET_SYNC_TOKEN.');
  }
  const data = JSON.parse(res.getContentText());
  writeTab(TABS.orders, data.orders, 'Last synced ' + data.updated);
  writeTab(TABS.stock, data.stock, 'Last synced ' + data.updated);
}

function writeTab(name, rows, note) {
  const ss = SpreadsheetApp.getActive();
  const sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  sheet.clearContents();
  if (!rows.length) return;
  sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, rows[0].length).setFontWeight('bold').setBackground('#5A1A22').setFontColor('#FFD35C');
  sheet.getRange(1, rows[0].length + 2).setValue(note).setFontColor('#888888');
}
