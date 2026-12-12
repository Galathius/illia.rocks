// Interface strings in Russian and English. {name} is filled by t(); `count` is a plural.

export const STRINGS = {
  ru: {
    pageTitle: 'Вишлист Ильи',
    intro: '{count}. Отметь, что даришь, — Илья не узнает.',
    count: ['{n} желание', '{n} желания', '{n} желаний'],
    langSwitch: 'EN',
    langSwitchLabel: 'Switch to English',
    filterLabel: 'Какие вещи показать',
    all: 'Все',
    free: 'Свободные',
    emptyFree: 'Свободных вещей не осталось — всё уже разобрали.',
    empty: 'Список пока пуст. Загляни позже.',
    unavailableTitle: 'Список сейчас недоступен',
    unavailableText: 'Напиши Илье.',
    retry: 'Попробовать ещё раз',
    want: 'очень хочу',
    mine: 'Ты даришь',
    taken: 'Уже дарят',
    multi: 'Можно дарить многим',
    give: 'Подарю',
    giveLong: 'Подарю это',
    giveHint: 'Другие гости увидят, что вещь занята. Илья не узнает.',
    takenLong: 'Эту вещь уже кто-то дарит — выбери другую.',
    multiLong: 'Можно дарить многим — бронировать не нужно.',
    openShop: 'Открыть в магазине · {host}',
    resLink: 'Ссылка на бронь',
    shareTitle: 'Моя бронь в вишлисте Ильи',
    cancelRes: 'Отменить бронь',
    gotIt: 'Понятно',
    confirmTitle: 'Подарить это?',
    confirmText: '{title}. Другие гости увидят, что вещь занята. Илья не узнает.',
    confirmYes: 'Да, подарю',
    cancel: 'Отмена',
    moreTitle: 'Ещё один подарок?',
    moreText: 'Ты уже даришь {names}. Подарить ещё и {title}?',
    moreYes: 'Да, и это тоже',
    moreNo: 'Нет, хватит',
    racedTaken: 'Кто-то только что забронировал',
    racedGone: 'Эту вещь только что убрали',
    failed: 'Не получилось, попробуй ещё раз',
    doneTitle: 'Готово, ты даришь',
    doneText: '{title}. Сохрани ссылку на бронь: по ней можно проверить или отменить бронь с любого устройства, даже если браузер всё забудет.',
    saveLink: 'Сохранить ссылку на бронь',
    done: 'Готово',
    cancelTitle: 'Отменить бронь?',
    cancelText: '{title} снова станет свободной.',
    keep: 'Оставить',
    cancelled: 'Бронь снята',
    alreadyGone: 'Брони уже нет',
    resGone: 'Этой брони больше нет',
    copied: 'Ссылка скопирована',
    copyPrompt: 'Скопируй ссылку:',
    bannerReceived: 'Илья отметил эту вещь как полученную — не покупай',
    bannerChanged: 'Илья поменял описание — проверь, что это всё ещё то',
    bannerGone: 'Эту вещь убрали из списка — не покупай',
  },
  en: {
    pageTitle: 'Illia’s wishlist',
    intro: '{count}. Mark what you’ll give — Illia won’t know.',
    count: ['{n} wish', '{n} wishes'],
    langSwitch: 'RU',
    langSwitchLabel: 'Переключить на русский',
    filterLabel: 'Which items to show',
    all: 'All',
    free: 'Available',
    emptyFree: 'Nothing left — everything is taken.',
    empty: 'The list is empty for now. Check back later.',
    unavailableTitle: 'The list is unavailable right now',
    unavailableText: 'Please message Illia.',
    retry: 'Try again',
    want: 'really want',
    mine: 'You’re giving this',
    taken: 'Taken',
    multi: 'Anyone can give this',
    give: 'I’ll give it',
    giveLong: 'I’ll give this',
    giveHint: 'Other guests will see it’s taken. Illia won’t know.',
    takenLong: 'Someone is already giving this — pick another one.',
    multiLong: 'Anyone can give this — no need to reserve it.',
    openShop: 'Open in shop · {host}',
    resLink: 'Link to my reservation',
    shareTitle: 'My gift for Illia',
    cancelRes: 'Cancel reservation',
    gotIt: 'Got it',
    confirmTitle: 'Give this?',
    confirmText: '{title}. Other guests will see it’s taken. Illia won’t know.',
    confirmYes: 'Yes, I’ll give it',
    cancel: 'Cancel',
    moreTitle: 'One more gift?',
    moreText: 'You’re already giving {names}. Give {title} too?',
    moreYes: 'Yes, this too',
    moreNo: 'No, that’s enough',
    racedTaken: 'Someone just took it',
    racedGone: 'This item was just removed',
    failed: 'That didn’t work, try again',
    doneTitle: 'Done, you’re giving it',
    doneText: '{title}. Save the link to your reservation: it lets you check or cancel it from any device, even if this browser forgets.',
    saveLink: 'Save the link',
    done: 'Done',
    cancelTitle: 'Cancel the reservation?',
    cancelText: '{title} will be available again.',
    keep: 'Keep it',
    cancelled: 'Reservation cancelled',
    alreadyGone: 'The reservation is already gone',
    resGone: 'This reservation no longer exists',
    copied: 'Link copied',
    copyPrompt: 'Copy the link:',
    bannerReceived: 'Illia marked this as received — don’t buy it',
    bannerChanged: 'Illia changed the description — check it’s still the same thing',
    bannerGone: 'This item was removed from the list — don’t buy it',
  },
};

const RU_LIKE = ['ru', 'be', 'uk'];

// A saved choice wins; otherwise Russian for ru/be/uk browsers (and when nothing is known), English for the rest.
export function pickLang(languages, saved) {
  if (saved === 'ru' || saved === 'en') return saved;
  if (saved) return 'en';
  const first = (languages || [])[0];
  if (!first) return 'ru';
  return RU_LIKE.includes(String(first).slice(0, 2).toLowerCase()) ? 'ru' : 'en';
}

function pluralIndex(lang, n) {
  if (lang === 'en') return n === 1 ? 0 : 1;
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 0;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 1;
  return 2;
}

export function t(lang, key, vars = {}) {
  let s = STRINGS[lang]?.[key] ?? STRINGS.ru[key] ?? key;
  if (Array.isArray(s)) s = s[pluralIndex(lang, vars.n)];
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

export const quote = (lang, s) => (lang === 'en' ? `“${s}”` : `«${s}»`);

export const itemTitle = (item, lang) => (lang === 'en' && item.titleEn) || item.title;
export const itemNote = (item, lang) => (lang === 'en' && item.noteEn) || item.note;
