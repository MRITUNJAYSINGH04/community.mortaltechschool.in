/**
 * Connects mortaltechschool.in to its Google Sheet. The site sends signed requests here; nobody else can read or change the Sheet through it.
 *
 * Set it up as a project of its own at script.google.com, NOT from the Extensions menu inside the Sheet.
 * A script attached to a Sheet can be read and changed by everyone who can edit that Sheet.
 *
 * 1. Paste this file and appsscript.json into a new project.
 * 2. Project Settings, Script Properties: add SHEET_ID, the long ID in the middle of the Sheet's address.
 * 3. Choose `setup` at the top and press Run. It makes the tabs and prints the two values the site needs.
 * 4. Deploy, New deployment, Web app. Execute as: Me. Who has access: Anyone. The signature is what keeps strangers out.
 */
const PROPERTIES = PropertiesService.getScriptProperties();

const TABS = {
  Users_Log: 'User_ID Timestamp_Joined Last_Login Login_Count Full_Name Email Auth_Provider Avatar_URL Country Currency Enrolled_Courses Purchased_Products Status Course_Progress Certificates',
  Daily_Summary: 'Date Visitors Page_Views New_Accounts Sign_Ins Pressed_Pay Paid_Orders Revenue_INR Other_Currencies Not_Finished Refunds Codes_Sent_OTP Other_Emails_Sent Emails_Not_Sent Auto_DMs_Sent YouTube_Replies Posts_Published Short_Link_Clicks Community_Joins Lessons_Finished Certificates Admin_Changes',
  Site_Log: 'ID Date Time_India What_Happened Who About Details Amount Result Place Event_Type',
  Courses_Catalog: 'Course_ID Slug Title Subtitle Category Level Thumbnail_URL Price_INR Price_USD Discount_Price_INR Discount_Price_USD Published Created_At Updated_At Certificate_Percent Featured',
  Course_Curriculum: 'Item_ID Course_ID Section_Order Section_Title SubSection_Title Lesson_Order Lesson_Title Content_Type Video_Source_Encoded Duration Is_Free_Preview Notes_Or_Links',
  Digital_Products: 'Product_ID Slug Title Product_Type Description Cover_Image_URL Delivery_URL_Encoded Price_INR Price_USD Published Created_At',
  Orders_Revenue: 'Order_ID Timestamp User_Email Item_Type Item_ID Item_Title Amount Currency Payment_Gateway Payment_Status Transaction_Ref Customer_Name Phone Country Coupon Came_From',
  Site_Content: 'Version_ID Published_At Headline Announcement Main_Colour Content_JSON',
};

/** Run this once by hand. Running it again changes nothing that is already there. */
function setup() {
  const book = open();
  Object.keys(TABS).forEach((name) => tabFor(book, name));
  if (!PROPERTIES.getProperty('SECRET')) PROPERTIES.setProperty('SECRET', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  console.log('Add these to the site:');
  console.log('SHEET_BRIDGE_SECRET=' + PROPERTIES.getProperty('SECRET'));
  console.log('SHEET_URL=' + book.getUrl());
  console.log(isOpen() ? 'WARNING: this Sheet is open to anyone with its link. Nothing will be sent until you set General access to Restricted.' : 'The Sheet is private. Good.');
}

function doPost(event) {
  try {
    const { ts, sig, payload } = JSON.parse(event.postData.contents);
    const secret = PROPERTIES.getProperty('SECRET');
    if (!secret || Math.abs(Date.now() - ts) > 5 * 60000 || !same(sig, sign(ts + '.' + payload, secret))) return reply({ ok: false, error: 'The Google Sheet script and the site have different secrets, or their clocks disagree.' });
    // The Sheet holds names, emails and orders, and the site trusts what it reads back. Neither is safe while strangers can open it.
    if (isOpen()) return reply({ ok: false, error: 'The Google Sheet is open to anyone who has its link. Set General access to Restricted, then try again.' });
    const request = JSON.parse(payload);
    if (request.action === 'push') return reply({ ok: true, result: push(request.tabs) });
    if (request.action === 'read') return reply({ ok: true, result: read(request.tab, request.where) });
    return reply({ ok: false, error: 'Unknown request.' });
  } catch (error) {
    console.error(error);
    return reply({ ok: false, error: 'The Google Sheet script failed: ' + error.message });
  }
}

function push(tabs) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const book = open();
    tabs.forEach(({ name, rows, remove }) => write(tabFor(book, name), rows, remove));
    SpreadsheetApp.flush();
    return tabs.length;
  } finally {
    lock.releaseLock();
  }
}

/** Updates the rows whose key is already there, adds the rest below, then removes deleted ones. */
function write(sheet, rows, remove) {
  const last = sheet.getLastRow();
  const place = new Map();
  if (last > 1) sheet.getRange(2, 1, last - 1, 1).getValues().forEach(([key], i) => place.set(String(key), i + 2));

  const updates = rows.filter((row) => place.has(String(row[0]))).sort((a, b) => place.get(String(a[0])) - place.get(String(b[0])));
  let run = [];
  updates.forEach((row, i) => {
    run.push(row.map(plain));
    const next = updates[i + 1];
    if (next && place.get(String(next[0])) === place.get(String(row[0])) + 1) return;
    sheet.getRange(place.get(String(row[0])) - run.length + 1, 1, run.length, row.length).setValues(run);
    run = [];
  });

  const added = rows.filter((row) => !place.has(String(row[0]))).map((row) => row.map(plain));
  if (added.length) sheet.getRange(last + 1, 1, added.length, added[0].length).setValues(added);

  remove.map((key) => place.get(String(key))).filter(Boolean).sort((a, b) => b - a).forEach((row) => sheet.deleteRow(row));
}

/** The apostrophe tells Sheets to keep text as typed, so a name like "=IMPORTXML(...)" can never run as a formula. Sheets hides it. */
function plain(value) {
  return typeof value === 'string' && value !== '' ? "'" + value.slice(0, 49000) : value === null ? '' : value;
}

function read(name, where) {
  if (!TABS[name]) throw new Error('No such tab');
  const [headers, ...rows] = tabFor(open(), name).getDataRange().getValues();
  const column = where ? headers.indexOf(where.column) : -1;
  return rows.filter((row) => !where || (column >= 0 && String(row[column]) === where.value)).map((row) => Object.fromEntries(headers.map((header, i) => [header, row[i]])));
}

function open() {
  const id = PROPERTIES.getProperty('SHEET_ID');
  if (!id) throw new Error('Add SHEET_ID in Project Settings, Script Properties');
  return SpreadsheetApp.openById(id);
}

function tabFor(book, name) {
  if (!TABS[name]) throw new Error('No such tab');
  const headers = TABS[name].split(' ');
  const found = book.getSheetByName(name);
  if (found && found.getLastRow() > 0) {
    // Tabs made before a column was added get its heading now.
    const have = found.getLastColumn();
    if (have < headers.length) found.getRange(1, have + 1, 1, headers.length - have).setValues([headers.slice(have)]).setFontWeight('bold');
    return found;
  }
  const sheet = found || book.insertSheet(name);
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  sheet.setFrozenRows(1);
  return sheet;
}

/** Asks Google for the Sheet the way a stranger would. A private one answers with a sign-in page or an error, never with data. */
function isOpen() {
  const answer = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + PROPERTIES.getProperty('SHEET_ID') + '/export?format=csv', { muteHttpExceptions: true });
  const type = String(answer.getHeaders()['Content-Type'] || '');
  return answer.getResponseCode() === 200 && !/^text\/html/i.test(type);
}

function sign(message, secret) {
  return Utilities.computeHmacSha256Signature(message, secret, Utilities.Charset.UTF_8).map((byte) => ('0' + (byte & 255).toString(16)).slice(-2)).join('');
}

function same(a, b) {
  if (typeof a !== 'string' || a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

function reply(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
