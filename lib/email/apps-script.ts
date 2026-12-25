/**
 * Source for the Google Apps Script an admin pastes into script.google.com.
 * It runs in their own Google account with read-only Gmail access, asks the
 * CRM for sponsor contact addresses, and sends back only matching messages.
 */

export const APPS_SCRIPT_MANIFEST = `{
  "timeZone": "America/Chicago",
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8",
  "dependencies": {
    "enabledAdvancedServices": [
      { "userSymbol": "Gmail", "serviceId": "gmail", "version": "v1" }
    ]
  },
  "oauthScopes": [
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/script.external_request",
    "https://www.googleapis.com/auth/script.scriptapp"
  ]
}
`;

export function buildAppsScript(endpoint: string, token: string): string {
  return `// LPD Sponsor CRM - Gmail sync. Keep this private: TOKEN is a password.
var ENDPOINT = ${JSON.stringify(endpoint)};
var TOKEN = ${JSON.stringify(token)};
var FIRST_SYNC_DAYS = 30;

// Run this once. It syncs now, then every 15 minutes.
function setup() {
  stop();
  PropertiesService.getScriptProperties().deleteProperty('since');
  ScriptApp.newTrigger('sync').timeBased().everyMinutes(15).create();
  sync();
}

// Run this to turn syncing off.
function stop() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    ScriptApp.deleteTrigger(t);
  });
}

function sync() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    var started = Date.now();
    var props = PropertiesService.getScriptProperties();
    var since = Number(props.getProperty('since')) ||
      Math.floor(started / 1000) - FIRST_SYNC_DAYS * 86400;
    var mailbox = Gmail.Users.getProfile('me').emailAddress;
    var addresses = call({ action: 'addresses', mailbox: mailbox }).addresses;

    for (var i = 0; i < addresses.length; i += 15) {
      var terms = [];
      addresses.slice(i, i + 15).forEach(function (a) {
        terms.push('from:' + a, 'to:' + a, 'cc:' + a);
      });
      var query = '{' + terms.join(' ') + '} -in:drafts -in:chats after:' + since;
      var pageToken = null;
      do {
        var page = Gmail.Users.Messages.list('me', {
          q: query, maxResults: 100, pageToken: pageToken
        });
        var ids = (page.messages || []).map(function (m) { return m.id; });
        if (ids.length) ids = call({ action: 'unseen', ids: ids }).ids;
        for (var j = 0; j < ids.length; j += 10) {
          // Stop before Google's 6-minute limit; the next run picks up the rest.
          if (Date.now() - started > 4 * 60 * 1000) return;
          call({ action: 'messages', messages: ids.slice(j, j + 10).map(read) });
        }
        pageToken = page.nextPageToken;
      } while (pageToken);
    }
    // Two hours of overlap; the CRM ignores repeats.
    props.setProperty('since', String(Math.floor(started / 1000) - 7200));
  } finally {
    lock.releaseLock();
  }
}

function read(id) {
  var m = Gmail.Users.Messages.get('me', id, { format: 'full' });
  var h = {};
  (m.payload.headers || []).forEach(function (x) {
    h[x.name.toLowerCase()] = x.value;
  });
  return {
    gmailId: m.id,
    from: (h.from || '').slice(0, 2000),
    to: (h.to || '').slice(0, 20000),
    cc: (h.cc || '').slice(0, 20000),
    subject: h.subject || '',
    body: (textOf(m.payload) || m.snippet || '').slice(0, 20000),
    sentAtMs: Number(m.internalDate),
    sent: (m.labelIds || []).indexOf('SENT') !== -1
  };
}

function textOf(part) {
  if (part.filename) return '';
  if (part.mimeType === 'text/plain' && part.body && part.body.data) {
    var data = part.body.data;
    var bytes = typeof data === 'string' ? Utilities.base64DecodeWebSafe(data) : data;
    return Utilities.newBlob(bytes).getDataAsString('UTF-8');
  }
  var parts = part.parts || [];
  for (var i = 0; i < parts.length; i++) {
    var text = textOf(parts[i]);
    if (text) return text;
  }
  return '';
}

function call(payload) {
  var res = UrlFetchApp.fetch(ENDPOINT, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + TOKEN },
    payload: JSON.stringify(payload),
    followRedirects: false,
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) {
    throw new Error('CRM sync failed (' + res.getResponseCode() + '): ' +
      res.getContentText().slice(0, 200));
  }
  return JSON.parse(res.getContentText());
}
`;
}
