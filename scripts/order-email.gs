/**
 * Wildcats Den order emails, sent from the Gmail account that owns this script.
 *
 * The website posts each email here; this script sends it with MailApp. Free Gmail accounts can email about
 * 100 recipients a day through Apps Script. Past that, this returns an error, the website logs it, and orders keep working.
 *
 * Setup (once), signed in as the store Gmail:
 * 1. Go to script.google.com → New project. Paste this file into Code.gs and save.
 * 2. Project Settings (gear) → Script Properties → add EMAIL_TOKEN = a long random value.
 * 3. Deploy → New deployment → type "Web app". Execute as: Me. Who has access: Anyone. Deploy, and allow access.
 * 4. Copy the Web app URL (ends in /exec). In Netlify set EMAIL_SCRIPT_URL = that URL and
 *    EMAIL_SCRIPT_TOKEN = the same value as EMAIL_TOKEN, then redeploy the site.
 * After editing this file later, use Deploy → Manage deployments → edit → New version, so the URL stays the same.
 */

function doPost(e) {
  try {
    const msg = JSON.parse(e.postData.contents);
    const token = PropertiesService.getScriptProperties().getProperty('EMAIL_TOKEN');
    if (!token || msg.token !== token) return reply({ ok: false, error: 'unauthorized' });
    const recipients = String(msg.to || '').split(',').filter(String);
    if (!recipients.length || !msg.subject || !msg.html) return reply({ ok: false, error: 'missing to, subject or html' });
    if (MailApp.getRemainingDailyQuota() < recipients.length) return reply({ ok: false, error: 'daily email limit reached' });
    MailApp.sendEmail({ to: recipients.join(','), subject: msg.subject, htmlBody: msg.html, name: 'Wildcats Den' });
    return reply({ ok: true, remaining: MailApp.getRemainingDailyQuota() });
  } catch (err) {
    return reply({ ok: false, error: String(err && err.message || err) });
  }
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
