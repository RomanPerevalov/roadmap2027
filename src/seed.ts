import type { User, Product, Release, HistoryEntry, Settings } from './domain';

export interface DBShape {
  users: User[];
  products: Product[];
  releases: Release[];
  history: HistoryEntry[];
  settings: Settings;
}

const U = (id: string, name: string, email: string, role: User['role'], active = true): User =>
  ({ id, name, email, role, active });

const P = (id: string, name: string, line: string, ownerId: string, createdAt: string, createdBy: string): Product =>
  ({ id, name, line, ownerId, createdAt, createdBy });

interface RelSeed {
  id: string; name: string; productId: string; description: string; comment: string;
  targetAudience: string; effects: string; startMonth: number; releaseMonth: number;
  status: Release['status']; changedAfterApproval?: boolean;
  createdAt: string; createdBy: string; updatedAt: string; updatedBy: string;
  approvedBy?: string; approvedAt?: string;
}
const R = (r: RelSeed): Release => ({
  deleted: false, changedAfterApproval: false, approvedBy: '', approvedAt: '', ...r,
});

const H = (id: string, releaseId: string, dateTime: string, userId: string, action: string, field = '', oldValue = '', newValue = ''): HistoryEntry =>
  ({ id, releaseId, dateTime, userId, action, field, oldValue, newValue });

export const seedState = (): DBShape => ({
  settings: {
    year: 2027,
    overloadThreshold: 4,
    lines: ['Интернет', 'Телефония', 'Wi-Fi', 'Облачные сервисы'],
    lineLeads: { 'Телефония': 'usr_004' },
    demo: true,
  },

  users: [
    U('usr_001', 'Анна Соколова', 'sokolova@telecom-b2b.ru', 'director'),
    U('usr_002', 'Дмитрий Иванов', 'ivanov@telecom-b2b.ru', 'pm'),
    U('usr_003', 'Мария Петрова', 'petrova@telecom-b2b.ru', 'pm'),
    U('usr_004', 'Сергей Волков', 'volkov@telecom-b2b.ru', 'lead'),
    U('usr_005', 'Олег Смирнов', 'smirnov@telecom-b2b.ru', 'pm', false),
  ],

  products: [
    P('prd_001', 'Интернет для бизнеса', 'Интернет', 'usr_002', '2026-11-02T10:00:00', 'usr_002'),
    P('prd_002', 'Выделенные каналы', 'Интернет', 'usr_002', '2026-11-02T10:05:00', 'usr_002'),
    P('prd_003', 'ВАТС', 'Телефония', 'usr_003', '2026-11-03T09:30:00', 'usr_003'),
    P('prd_004', 'SIP-телефония', 'Телефония', 'usr_003', '2026-11-03T09:40:00', 'usr_004'),
    P('prd_005', 'Wi-Fi для бизнеса', 'Wi-Fi', 'usr_002', '2026-11-05T12:00:00', 'usr_002'),
    P('prd_006', 'Гостевой Wi-Fi', 'Wi-Fi', 'usr_003', '2026-11-05T12:10:00', 'usr_003'),
    P('prd_007', 'Виртуальный ЦОД', 'Облачные сервисы', 'usr_003', '2026-11-08T15:00:00', 'usr_003'),
    P('prd_008', 'Облачная АТС Мобайл', 'Облачные сервисы', 'usr_002', '2026-11-08T15:10:00', 'usr_002'),
  ],

  releases: [
    // Интернет для бизнеса
    R({ id: 'rel_001', name: 'Новая версия услуги', productId: 'prd_001', startMonth: 1, releaseMonth: 4,
      description: 'Полное обновление услуги: новые тарифные линейки, управляемое SLA, самодиагностика канала в личном кабинете.',
      comment: 'Пилот на 30 клиентах завершён успешно.', targetAudience: 'Средний и крупный бизнес',
      effects: 'Рост выручки на 12%, снижение оттока на 1,8 п.п.', status: 'approved', changedAfterApproval: true,
      createdAt: '2026-12-10T10:24:00', createdBy: 'usr_002', updatedAt: '2027-02-02T11:12:00', updatedBy: 'usr_002',
      approvedBy: 'usr_001', approvedAt: '2027-01-24T16:40:00' }),
    R({ id: 'rel_002', name: 'Конструктор тарифов', productId: 'prd_001', startMonth: 2, releaseMonth: 5,
      description: 'Клиент сам собирает тариф: скорость, количество IP, опции — с мгновенным расчётом цены.',
      comment: '', targetAudience: 'Малый и средний бизнес',
      effects: 'Увеличение конверсии подключения на 9%', status: 'review',
      createdAt: '2026-12-18T09:10:00', createdBy: 'usr_002', updatedAt: '2027-01-20T14:05:00', updatedBy: 'usr_002' }),
    R({ id: 'rel_003', name: 'Личный кабинет 3.0', productId: 'prd_001', startMonth: 5, releaseMonth: 8,
      description: 'Новый личный кабинет: единый вход по всем услугам, документы онлайн, чат с поддержкой.',
      comment: 'Дизайн-макеты на ревью.', targetAudience: 'Все сегменты B2B',
      effects: 'Снижение нагрузки на поддержку на 20%', status: 'draft',
      createdAt: '2027-01-12T11:30:00', createdBy: 'usr_002', updatedAt: '2027-01-12T11:30:00', updatedBy: 'usr_002' }),
    R({ id: 'rel_016', name: 'M2M-сим карты: кабинет управления', productId: 'prd_001', startMonth: 4, releaseMonth: 6,
      description: 'Управление пулом M2M-сим карт: лимиты, мониторинг трафика, автоматическая блокировка.',
      comment: '', targetAudience: 'Крупный бизнес, IoT-проекты',
      effects: 'Выход в сегмент IoT, +8 млн руб/год', status: 'review',
      createdAt: '2027-01-15T10:00:00', createdBy: 'usr_002', updatedAt: '2027-01-28T09:45:00', updatedBy: 'usr_002' }),

    // ВАТС
    R({ id: 'rel_004', name: 'Интеграция с CRM', productId: 'prd_003', startMonth: 1, releaseMonth: 3,
      description: 'Готовые коннекторы к Битрикс24, amoCRM и Salesforce: карточка звонка, автозапись разговоров.',
      comment: '', targetAudience: 'Отделы продаж среднего бизнеса',
      effects: 'Рост ARPU ВАТС на 7%', status: 'approved',
      createdAt: '2026-12-05T13:20:00', createdBy: 'usr_003', updatedAt: '2027-01-11T10:00:00', updatedBy: 'usr_003',
      approvedBy: 'usr_001', approvedAt: '2027-01-11T10:00:00' }),
    R({ id: 'rel_005', name: 'Новая версия ВАТС', productId: 'prd_003', startMonth: 1, releaseMonth: 4,
      description: 'Мажорная версия платформы: новый движок маршрутизации, API 2.0, отказоустойчивость 99,95%.',
      comment: 'Требуется миграция существующих клиентов.', targetAudience: 'Средний и крупный бизнес',
      effects: 'Рост выручки, удержание ключевых клиентов', status: 'review',
      createdAt: '2026-12-08T16:00:00', createdBy: 'usr_003', updatedAt: '2027-01-22T17:30:00', updatedBy: 'usr_003' }),
    R({ id: 'rel_006', name: 'Аналитика записи разговоров', productId: 'prd_003', startMonth: 3, releaseMonth: 6,
      description: 'Расшифровка и речевая аналитика звонков: сценарии, стоп-слова, оценка работы операторов.',
      comment: '', targetAudience: 'Контакт-центры',
      effects: 'Новая платная опция, +15% к чеку', status: 'draft',
      createdAt: '2027-01-19T12:40:00', createdBy: 'usr_003', updatedAt: '2027-01-19T12:40:00', updatedBy: 'usr_003' }),

    // SIP-телефония
    R({ id: 'rel_007', name: 'Антифрод для звонков', productId: 'prd_004', startMonth: 7, releaseMonth: 10,
      description: 'ML-детект аномальных вызовов и подмены номера, автоматическая блокировка фрод-трафика.',
      comment: '', targetAudience: 'Все клиенты SIP-телефонии',
      effects: 'Снижение потерь от фрода на 60%', status: 'draft',
      createdAt: '2027-02-01T10:15:00', createdBy: 'usr_003', updatedAt: '2027-02-01T10:15:00', updatedBy: 'usr_003' }),
    R({ id: 'rel_008', name: 'SIP-транк 2.0: перенос номеров', productId: 'prd_004', startMonth: 2, releaseMonth: 6,
      description: 'Упрощённый перенос городских номеров от любого оператора за 5 дней вместо 20.',
      comment: '', targetAudience: 'Крупный бизнес',
      effects: 'Ускорение подключений, рост конверсии на 11%', status: 'approved',
      createdAt: '2026-12-12T14:50:00', createdBy: 'usr_003', updatedAt: '2027-01-18T09:20:00', updatedBy: 'usr_003',
      approvedBy: 'usr_001', approvedAt: '2027-01-18T09:20:00' }),

    // Wi-Fi для бизнеса
    R({ id: 'rel_009', name: 'Новый личный кабинет', productId: 'prd_005', startMonth: 1, releaseMonth: 3,
      description: 'Кабинет управления точками доступа: карты покрытия, профили доступа, отчёты посещаемости.',
      comment: '', targetAudience: 'HoReCa, ритейл',
      effects: 'Снижение оттока, рост NPS', status: 'rejected',
      createdAt: '2026-12-15T11:00:00', createdBy: 'usr_002', updatedAt: '2027-02-12T13:10:00', updatedBy: 'usr_002' }),
    R({ id: 'rel_010', name: 'Wi-Fi-аналитика с heatmap', productId: 'prd_005', startMonth: 4, releaseMonth: 7,
      description: 'Тепловые карты посещаемости торговых залов на основе Wi-Fi-зондов, интеграция с BI.',
      comment: '', targetAudience: 'Ритейл, ТЦ',
      effects: 'Продажа аналитики как отдельной услуги', status: 'approved',
      createdAt: '2027-01-10T10:45:00', createdBy: 'usr_002', updatedAt: '2027-02-05T15:30:00', updatedBy: 'usr_002',
      approvedBy: 'usr_001', approvedAt: '2027-02-05T15:30:00' }),
    R({ id: 'rel_011', name: 'Рекламные сценарии авторизации', productId: 'prd_005', startMonth: 6, releaseMonth: 6,
      description: 'Страницы авторизации с таргетированными предложениями партнёров, A/B-механика.',
      comment: '', targetAudience: 'HoReCa',
      effects: 'Новый рекламный канал, +4 млн руб/год', status: 'review',
      createdAt: '2027-01-25T16:20:00', createdBy: 'usr_002', updatedAt: '2027-02-08T11:00:00', updatedBy: 'usr_002' }),

    // Облачные сервисы
    R({ id: 'rel_012', name: 'VDC: портал самообслуживания', productId: 'prd_007', startMonth: 3, releaseMonth: 7,
      description: 'Клиент сам разворачивает виртуальные машины, диски и сети; биллинг по потреблению.',
      comment: '', targetAudience: 'IT-команды крупного бизнеса',
      effects: 'Сокращение цикла продажи с 10 до 2 дней', status: 'approved',
      createdAt: '2026-12-20T09:00:00', createdBy: 'usr_003', updatedAt: '2027-01-29T12:35:00', updatedBy: 'usr_003',
      approvedBy: 'usr_001', approvedAt: '2027-01-29T12:35:00' }),
    R({ id: 'rel_013', name: 'Backup-as-a-Service', productId: 'prd_007', startMonth: 8, releaseMonth: 11,
      description: 'Резервное копирование серверов и БД клиентов в наши ЦОДы, восстановление по расписанию.',
      comment: '', targetAudience: 'Средний бизнес',
      effects: 'Диверсификация выручки облачного кластера', status: 'draft',
      createdAt: '2027-02-03T14:10:00', createdBy: 'usr_003', updatedAt: '2027-02-03T14:10:00', updatedBy: 'usr_003' }),
    R({ id: 'rel_014', name: 'Маркетплейс партнёрских сервисов', productId: 'prd_007', startMonth: 6, releaseMonth: 10,
      description: 'Витрина партнёрских SaaS-решений с биллингом через наш счёт.',
      comment: 'Идут переговоры с 4 партнёрами.', targetAudience: 'Все сегменты B2B',
      effects: 'Комиссионная модель, рост LTV', status: 'review',
      createdAt: '2027-01-21T10:30:00', createdBy: 'usr_003', updatedAt: '2027-02-06T18:00:00', updatedBy: 'usr_003' }),

    // Облачная АТС Мобайл
    R({ id: 'rel_015', name: 'Мобильное приложение АТС', productId: 'prd_008', startMonth: 5, releaseMonth: 9,
      description: 'Приложение для сотрудников: внутренний номер на смартфоне, статусы, история звонков.',
      comment: '', targetAudience: 'Компании с выездными сотрудниками',
      effects: 'Рост привлекательности пакета АТС+Мобайл', status: 'draft',
      createdAt: '2027-01-27T13:00:00', createdBy: 'usr_002', updatedAt: '2027-01-27T13:00:00', updatedBy: 'usr_002' }),
  ],

  history: [
    // rel_001 — согласован, затем изменён после согласования (сценарий 7)
    H('hst_001', 'rel_001', '2026-12-10T10:24:00', 'usr_002', 'Создание', '', '', 'Релиз создан в статусе «Черновик»'),
    H('hst_002', 'rel_001', '2027-01-14T09:30:00', 'usr_002', 'Отправка на согласование', 'Статус', 'Черновик', 'На согласовании'),
    H('hst_003', 'rel_001', '2027-01-24T16:40:00', 'usr_001', 'Согласование', 'Статус', 'На согласовании', 'Согласован'),
    H('hst_004', 'rel_001', '2027-02-02T11:12:00', 'usr_002', 'Изменение после согласования', 'Месяц релиза', 'Март', 'Апрель'),

    // rel_005 — в очереди на согласование
    H('hst_005', 'rel_005', '2026-12-08T16:00:00', 'usr_003', 'Создание', '', '', 'Релиз создан в статусе «Черновик»'),
    H('hst_006', 'rel_005', '2027-01-22T17:30:00', 'usr_003', 'Отправка на согласование', 'Статус', 'Черновик', 'На согласовании'),

    // rel_009 — отклонён с комментарием директора
    H('hst_007', 'rel_009', '2026-12-15T11:00:00', 'usr_002', 'Создание', '', '', 'Релиз создан в статусе «Черновик»'),
    H('hst_008', 'rel_009', '2027-02-01T10:10:00', 'usr_002', 'Отправка на согласование', 'Статус', 'Черновик', 'На согласовании'),
    H('hst_009', 'rel_009', '2027-02-12T13:10:00', 'usr_001', 'Отклонение', 'Комментарий директора', '',
      'Необходимо перенести релиз на Q3 и уточнить ожидаемый бизнес-эффект. Кабинет дублирует функциональность Wi-Fi-аналитики.'),

    // rel_004 — быстрый цикл согласования
    H('hst_010', 'rel_004', '2026-12-05T13:20:00', 'usr_003', 'Создание', '', '', 'Релиз создан в статусе «Черновик»'),
    H('hst_011', 'rel_004', '2027-01-10T15:40:00', 'usr_003', 'Отправка на согласование', 'Статус', 'Черновик', 'На согласовании'),
    H('hst_012', 'rel_004', '2027-01-11T10:00:00', 'usr_001', 'Согласование', 'Статус', 'На согласовании', 'Согласован'),

    // rel_008 — изменение поля до согласования
    H('hst_013', 'rel_008', '2026-12-12T14:50:00', 'usr_003', 'Создание', '', '', 'Релиз создан в статусе «Черновик»'),
    H('hst_014', 'rel_008', '2027-01-09T12:20:00', 'usr_003', 'Изменение', 'Эффекты', 'Ускорение подключений', 'Ускорение подключений, рост конверсии на 11%'),
    H('hst_015', 'rel_008', '2027-01-17T18:05:00', 'usr_003', 'Отправка на согласование', 'Статус', 'Черновик', 'На согласовании'),
    H('hst_016', 'rel_008', '2027-01-18T09:20:00', 'usr_001', 'Согласование', 'Статус', 'На согласовании', 'Согласован'),
  ],
});
