export const RU = {
  brand: 'KIYZO // SIGNAL',
  subtitle: 'ПУЛЬТ ДАЛЬНЕЙ СВЯЗИ',
  who: 'КТО ТЫ',
  whoText: 'Оператор. Мы ждём твой зов из шума. Настрой реальность - она покажет откуда.',
  line1: 'VOID — процедурный космос?',
  line2: 'HEZ — только деградирующий шум.',
  line3: 'SIGNAL — остаточный срыв сигнала.',
  skip: 'Перейти к содержимому',
  channels: ['СИГНАЛ', 'ЛОГ', 'ПРОЕКТЫ', 'ИНСТРУМЕНТЫ', 'СВЯЗЬ'] as const,
  signalLost: 'SIGNAL LOST',
  archive: 'SYNC: ARCHIVE',
  audioOff: 'AUDIO: OFF ▸ включить',
  audioReady: 'AUDIO: READY — нажми',
  audioOn: 'AUDIO: ON ▸ выключить',
  deepSignal: 'DEEP SIGNAL',
  manual: 'SERVICE MANUAL',
  tapeDamaged: 'TAPE DAMAGED',
  footerCredit: 'Данные и медиа: phobiaforge.ru',
  footerSleep: '404: sleep schedule not found',
  noData: 'Нет данных',
  peak: (n: number) => {
    const mod10 = n % 10;
    const mod100 = n % 100;
    const word = mod10 === 1 && mod100 !== 11 ? 'точка' : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? 'точки' : 'точек';
    return `ПИК (наш замер, ${n} ${word})`;
  },
  syncAgo: (min: number) => `SYNC ${min}m ago`,
} as const;
