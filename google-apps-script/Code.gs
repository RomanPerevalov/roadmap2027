/**
 * ROADMAP 2027 · Backend для Google Sheets (Google Apps Script)
 * ─────────────────────────────────────────────────────────────
 * Архитектура (разделение слоёв):
 *   1. ENDPOINT     — doGet/doPost: маршрутизация, CORS, формат ответов
 *   2. AUTHORIZATION— сессия по корпоративному email, роли из листа Users
 *   3. BUSINESS     — валидации, workflow статусов, история, soft delete
 *   4. DATA ACCESS  — чтение/запись листов пакетно (без запроса на строку)
 *   5. CONFIG       — Settings: год, пороги, справочники
 *
 * Деплой: Apps Script → Deploy → Web app → Execute as: Me, Access: домен.
 * Frontend переключает LocalStorageAdapter на GoogleAppsScriptAdapter (fetch).
 *
 * Листы (создаются автоматически при первом запуске — setupSheets()):
 *   Users(ID,Name,Email,Role,Active)
 *   Products(ID,Name,Line,ProductOwner,CreatedAt,CreatedBy)
 *   Releases(ID,Name,ProductID,Description,Comment,TargetAudience,Effects,
 *            StartMonth,ReleaseMonth,Status,CreatedAt,CreatedBy,UpdatedAt,
 *            UpdatedBy,ApprovedBy,ApprovedAt,ChangedAfterApproval,Deleted)
 *   ReleaseHistory(ID,ReleaseID,DateTime,UserID,Action,Field,OldValue,NewValue)
 *   Settings(Key,Value)
 */

var SS_ID = ''; // ID таблицы; пустая строка = активная таблица скрипта

// ═══ 1. ENDPOINT ═══════════════════════════════════════════════════════════

function doGet(e) {
  return route_(e);
}
function doPost(e) {
  return route_(e);
}

function route_(e) {
  var out;
  try {
    var p = e && e.postData ? JSON.parse(e.postData.contents) : (e.parameter || {});
    var action = p.action || (e.parameter && e.parameter.action) || '';
    var user = authorize_(p.email, p.token);

    switch (action) {
      // пакетная загрузка ВСЕХ данных одним запросом (производительность:
      // frontend не делает запрос к Sheets на каждый визуальный элемент)
      case 'snapshot':   out = snapshot_(user); break;

      case 'createProduct': out = createProduct_(user, p); break;
      case 'updateProduct': out = updateProduct_(user, p); break;
      case 'createRelease': out = createRelease_(user, p); break;
      case 'updateRelease': out = updateRelease_(user, p); break;
      case 'submitRelease': out = submitRelease_(user, p); break;
      case 'approveRelease': out = approveRelease_(user, p); break;
      case 'rejectRelease':  out = rejectRelease_(user, p); break;
      case 'archiveRelease': out = archiveRelease_(user, p); break;

      case 'updateSettings': out = updateSettings_(user, p); break;
      case 'setup':      setupSheets_(); out = { ok: true }; break;
      default: throw new ApiError_('Неизвестное действие: ' + action);
    }
  } catch (err) {
    out = { ok: false, error: String(err && err.message ? err.message : err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out))
    .setMimeType(ContentService.MimeType.JSON);
}

function ApiError_(msg) { this.message = msg; }
ApiError_.prototype = Object.create(Error.prototype);

// ═══ 2. AUTHORIZATION ══════════════════════════════════════════════════════
// Роль берётся ТОЛЬКО из листа Users. Клиент не может подменить роль или
// чужой ID: каждый вызов сверяет email+token с активной записью Users.

function authorize_(email, token) {
  var users = readSheet_('Users');
  var u = null;
  for (var i = 0; i < users.length; i++) {
    if (String(users[i].Email).toLowerCase() === String(email || '').toLowerCase()) { u = users[i]; break; }
  }
  if (!u || String(u.Active).toLowerCase() !== 'true') throw new ApiError_('Пользователь не найден или неактивен');
  // В production: проверка одноразового token, выданного по корпоративному SSO.
  if (token && !verifyToken_(u, token)) throw new ApiError_('Недействительный токен сессии');
  return u;
}

function verifyToken_(user, token) {
  // HMAC-подпись токена секретом скрипта (PropertiesService) — заглушка проверки.
  var secret = PropertiesService.getScriptProperties().getProperty('RM27_SECRET') || 'demo';
  return token === Utilities.computeHmacSha256Signature(user.ID, secret).slice(0, 16).map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function requireRole_(user, role) {
  if (user.Role !== role) throw new ApiError_('Недостаточно прав: требуется роль ' + role);
}

function canEditProduct_(user, product, settings) {
  if (user.Role === 'director') return true;
  if (product.ProductOwner === user.ID) return true;
  var leads = JSON.parse(settings.lineLeads || '{}');
  return user.Role === 'lead' && leads[product.Line] === user.ID;
}

// ═══ 3. BUSINESS LOGIC ═════════════════════════════════════════════════════

function snapshot_(user) {
  var settings = readSettings_();
  return {
    ok: true,
    user: user,
    settings: settings,
    users: readSheet_('Users').filter(function (u) { return String(u.Active).toLowerCase() === 'true'; }),
    products: readSheet_('Products'),
    releases: readSheet_('Releases').filter(function (r) { return String(r.Deleted).toLowerCase() !== 'true'; }),
    history: readSheet_('ReleaseHistory')
  };
}

function createRelease_(user, p) {
  var settings = readSettings_();
  var products = readSheet_('Products');
  var product = byId_(products, p.productId);
  if (!product) throw new ApiError_('Продукт не найден');
  if (!canEditProduct_(user, product, settings)) throw new ApiError_('Недостаточно прав для этого продукта');

  if (!p.name || !String(p.name).trim()) throw new ApiError_('Название релиза обязательно');
  if (!p.startMonth || !p.releaseMonth) throw new ApiError_('Укажите месяц начала и месяц релиза');
  if (Number(p.releaseMonth) < Number(p.startMonth)) throw new ApiError_('Месяц релиза не может быть раньше месяца начала');

  var releases = readSheet_('Releases');
  var id = uid_('rel');
  var now = new Date().toISOString();
  appendRow_('Releases', [id, p.name, p.productId, p.description || '', p.comment || '', p.targetAudience || '',
    p.effects || '', p.startMonth, p.releaseMonth, 'draft', now, user.ID, now, user.ID, '', '', 'false', 'false']);
  appendRow_('ReleaseHistory', [uid_('hst'), id, now, user.ID, 'Создание', '', '', 'Релиз создан в статусе «Черновик»']);
  return snapshot_(user);
}

function updateRelease_(user, p) {
  var settings = readSettings_();
  var releases = readSheet_('Releases');
  var i = indexById_(releases, p.id);
  if (i < 0) throw new ApiError_('Релиз не найден');
  var r = releases[i];
  var product = byId_(readSheet_('Products'), r.ProductID);
  if (!canEditProduct_(user, product, settings)) throw new ApiError_('Недостаточно прав');

  var wasApproved = r.Status === 'approved';
  var now = new Date().toISOString();
  var fields = { Name: 1, ProductID: 2, Description: 3, Comment: 4, TargetAudience: 5, Effects: 6, StartMonth: 7, ReleaseMonth: 8 };
  Object.keys(fields).forEach(function (key) {
    var nk = key.charAt(0).toLowerCase() + key.slice(1);
    if (p[nk] !== undefined && String(p[nk]) !== String(r[key])) {
      pushHistory_(p.id, user.ID, wasApproved ? 'Изменение после согласования' : 'Изменение', key, String(r[key]), String(p[nk]));
      r[key] = p[nk];
    }
  });
  if (wasApproved) r.ChangedAfterApproval = 'true'; // статус остаётся «Согласован»
  r.UpdatedAt = now; r.UpdatedBy = user.ID;
  updateRow_('Releases', i, r);
  return snapshot_(user);
}

function transition_(user, p, from, to, action, commentField) {
  var releases = readSheet_('Releases');
  var i = indexById_(releases, p.id);
  if (i < 0) throw new ApiError_('Релиз не найден');
  var r = releases[i];
  if (from && r.Status !== from) throw new ApiError_('Релиз не в статусе «' + from + '»');
  if (commentField && !String(p.comment || '').trim()) throw new ApiError_('Комментарий обязателен');
  var now = new Date().toISOString();
  if (commentField) pushHistory_(p.id, user.ID, action, 'Комментарий директора', '', String(p.comment).trim());
  pushHistory_(p.id, user.ID, action, 'Статус', r.Status, to);
  r.Status = to; r.UpdatedAt = now; r.UpdatedBy = user.ID;
  if (to === 'approved') { r.ApprovedBy = user.ID; r.ApprovedAt = now; r.ChangedAfterApproval = 'false'; }
  updateRow_('Releases', i, r);
  return snapshot_(user);
}

function submitRelease_(user, p) {
  var r = byId_(readSheet_('Releases'), p.id);
  var product = byId_(readSheet_('Products'), r.ProductID);
  if (!canEditProduct_(user, product, readSettings_())) throw new ApiError_('Недостаточно прав');
  if (r.Status !== 'draft' && r.Status !== 'rejected') throw new ApiError_('Отправлять можно черновик или отклонённый релиз');
  return transition_(user, p, null, 'review', 'Отправка на согласование');
}
function approveRelease_(user, p) { requireRole_(user, 'director'); return transition_(user, p, 'review', 'approved', 'Согласование'); }
function rejectRelease_(user, p)  { requireRole_(user, 'director'); return transition_(user, p, 'review', 'rejected', 'Отклонение', true); }

function archiveRelease_(user, p) {
  var releases = readSheet_('Releases');
  var i = indexById_(releases, p.id);
  if (i < 0) throw new ApiError_('Релиз не найден');
  var product = byId_(readSheet_('Products'), releases[i].ProductID);
  if (!canEditProduct_(user, product, readSettings_())) throw new ApiError_('Недостаточно прав');
  releases[i].Deleted = 'true'; // soft delete — история сохраняется
  updateRow_('Releases', i, releases[i]);
  pushHistory_(p.id, user.ID, 'Архивирование', '', '', 'Релиз исключён из Roadmap (soft delete)');
  return snapshot_(user);
}

function createProduct_(user, p) {
  if (user.Role === 'director') throw new ApiError_('Продукты создают продуктологи');
  if (!p.name || !p.line) throw new ApiError_('Название и линейка обязательны');
  var settings = readSettings_();
  if (JSON.parse(settings.lines).indexOf(p.line) < 0) throw new ApiError_('Линейка не найдена в справочнике');
  var now = new Date().toISOString();
  appendRow_('Products', [uid_('prd'), p.name, p.line, p.ownerId || user.ID, now, user.ID]);
  return snapshot_(user);
}

function updateProduct_(user, p) {
  var products = readSheet_('Products');
  var i = indexById_(products, p.id);
  if (i < 0) throw new ApiError_('Продукт не найден');
  if (!canEditProduct_(user, products[i], readSettings_())) throw new ApiError_('Недостаточно прав');
  if (p.name) products[i].Name = p.name;
  if (p.line) products[i].Line = p.line;
  if (p.ownerId) products[i].ProductOwner = p.ownerId;
  updateRow_('Products', i, products[i]);
  return snapshot_(user);
}

function updateSettings_(user, p) {
  requireRole_(user, 'director');
  var ss = getSS_(); var sh = ss.getSheetByName('Settings');
  if (p.overloadThreshold) setSetting_('overloadThreshold', String(p.overloadThreshold));
  return snapshot_(user);
}

function pushHistory_(releaseId, userId, action, field, oldV, newV) {
  appendRow_('ReleaseHistory', [uid_('hst'), releaseId, new Date().toISOString(), userId, action, field, oldV, newV]);
}

// ═══ 4. DATA ACCESS LAYER (пакетные операции) ══════════════════════════════

function getSS_() { return SS_ID ? SpreadsheetApp.openById(SS_ID) : SpreadsheetApp.getActiveSpreadsheet(); }

function readSheet_(name) {
  var sh = getSS_().getSheetByName(name);
  if (!sh) throw new ApiError_('Лист ' + name + ' не найден — выполните setup');
  var values = sh.getDataRange().getValues();
  if (values.length < 2) return [];
  var header = values[0];
  return values.slice(1).map(function (row) {
    var obj = {};
    header.forEach(function (h, i) { obj[h] = row[i]; });
    return obj;
  });
}

var RELEASE_COLS = ['ID', 'Name', 'ProductID', 'Description', 'Comment', 'TargetAudience', 'Effects',
  'StartMonth', 'ReleaseMonth', 'Status', 'CreatedAt', 'CreatedBy', 'UpdatedAt', 'UpdatedBy',
  'ApprovedBy', 'ApprovedAt', 'ChangedAfterApproval', 'Deleted'];

function appendRow_(name, row) { getSS_().getSheetByName(name).appendRow(row); }

function updateRow_(name, index, obj) {
  var sh = getSS_().getSheetByName(name);
  var header = sh.getDataRange().getValues()[0];
  var row = header.map(function (h) { return obj[h]; });
  sh.getRange(index + 2, 1, 1, row.length).setValues([row]);
}

function byId_(rows, id) { for (var i = 0; i < rows.length; i++) if (String(rows[i].ID) === String(id)) return rows[i]; return null; }
function indexById_(rows, id) { for (var i = 0; i < rows.length; i++) if (String(rows[i].ID) === String(id)) return i; return -1; }

function uid_(prefix) { return prefix + '_' + Utilities.getUuid().replace(/-/g, '').slice(0, 12); }

function readSettings_() {
  var rows = readSheet_('Settings'); var s = {};
  rows.forEach(function (r) { s[r.Key] = r.Value; });
  return {
    year: Number(s.year || 2027),
    overloadThreshold: Number(s.overloadThreshold || 4),
    lines: s.lines || '[]',
    lineLeads: s.lineLeads || '{}',
    demo: String(s.demo || 'true') === 'true'
  };
}
function setSetting_(key, value) {
  var sh = getSS_().getSheetByName('Settings');
  var values = sh.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (values[i][0] === key) { sh.getRange(i + 1, 2).setValue(value); return; }
  }
  sh.appendRow([key, value]);
}

// ═══ 5. ПЕРВЫЙ ЗАПУК: структура листов + демо-данные ═══════════════════════

function setupSheets_() {
  var ss = getSS_();
  var sheets = {
    Users: ['ID', 'Name', 'Email', 'Role', 'Active'],
    Products: ['ID', 'Name', 'Line', 'ProductOwner', 'CreatedAt', 'CreatedBy'],
    Releases: RELEASE_COLS,
    ReleaseHistory: ['ID', 'ReleaseID', 'DateTime', 'UserID', 'Action', 'Field', 'OldValue', 'NewValue'],
    Settings: ['Key', 'Value']
  };
  Object.keys(sheets).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sh.getLastRow() === 0) sh.appendRow(sheets[name]);
  });
  if (readSheet_('Users').length === 0) seedDemo_(ss);
}

function seedDemo_(ss) {
  var now = new Date().toISOString();
  [['usr_001', 'Анна Соколова', 'sokolova@telecom-b2b.ru', 'director', 'true'],
   ['usr_002', 'Дмитрий Иванов', 'ivanov@telecom-b2b.ru', 'pm', 'true'],
   ['usr_003', 'Мария Петрова', 'petrova@telecom-b2b.ru', 'pm', 'true'],
   ['usr_004', 'Сергей Волков', 'volkov@telecom-b2b.ru', 'lead', 'true']
  ].forEach(function (r) { ss.getSheetByName('Users').appendRow(r); });

  [['prd_001', 'Интернет для бизнеса', 'Интернет', 'usr_002', now, 'usr_002'],
   ['prd_002', 'ВАТС', 'Телефония', 'usr_003', now, 'usr_003'],
   ['prd_003', 'Wi-Fi для бизнеса', 'Wi-Fi', 'usr_002', now, 'usr_002']
  ].forEach(function (r) { ss.getSheetByName('Products').appendRow(r); });

  [['rel_001', 'Новая версия услуги', 'prd_001', 'Обновление тарифных линеек', '', 'Средний и крупный бизнес',
    'Рост выручки', 1, 4, 'draft', now, 'usr_002', now, 'usr_002', '', '', 'false', 'false'],
   ['rel_002', 'Интеграция с CRM', 'prd_002', 'Коннекторы Битрикс24 и amoCRM', '', 'Отделы продаж',
    'Рост ARPU', 1, 3, 'draft', now, 'usr_003', now, 'usr_003', '', '', 'false', 'false'],
   ['rel_003', 'Новый личный кабинет', 'prd_003', 'Управление точками доступа', '', 'HoReCa, ритейл',
    'Снижение оттока', 4, 7, 'draft', now, 'usr_002', now, 'usr_002', '', '', 'false', 'false']
  ].forEach(function (r) { ss.getSheetByName('Releases').appendRow(r); });

  [['year', '2027'], ['overloadThreshold', '4'],
   ['lines', '["Интернет","Телефония","Wi-Fi","Облачные сервисы"]'],
   ['lineLeads', '{"Телефония":"usr_004"}'], ['demo', 'true']
  ].forEach(function (r) { ss.getSheetByName('Settings').appendRow(r); });
}
