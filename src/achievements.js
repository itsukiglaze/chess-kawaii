// Achievement catalog (36 unique, achievable, event-driven achievements).
// Pure module (no DOM imports) so unit tests run cleanly in Node.

export const achievementCategories = {
  all: 'Все',
  club: 'Клуб',
  play: 'Партии',
  tactics: 'Тактика',
  training: 'Обучение',
  rhythm: 'Активность',
}

const coachWon = (s, id) => (s.stats.coaches[id]?.wins || 0) >= 1 ? 1 : 0
const beatenCount = s => Object.values(s.stats.coaches).filter(c => (c?.wins || 0) >= 1).length

export function createAchievements({ puzzleTotal = 17, openingTotal = 20 } = {}) {
  const safePuzzleTotal = Math.max(1, puzzleTotal)
  const safeOpening10 = Math.min(10, Math.max(1, openingTotal))
  return [
    // --- Клуб и победы (11) ---
    { id: 'first-game', category: 'club', title: 'Первая партия', icon: 'Play', xp: 30, desc: 'Завершите первую полноценную партию', target: 1, progress: s => s.stats.gamesPlayed },
    { id: 'beat-sayori', category: 'club', title: 'Первый соперник', icon: 'Sun', xp: 40, desc: 'Победите Сайори (600)', target: 1, progress: s => coachWon(s, 'sayori') },
    { id: 'beat-masha', category: 'club', title: 'Чаепитие с победой', icon: 'Flower2', xp: 45, desc: 'Победите Машу (800)', target: 1, progress: s => coachWon(s, 'masha') },
    { id: 'beat-natsuki', category: 'club', title: 'Спор за кекс', icon: 'CakeSlice', xp: 55, desc: 'Победите Нацуки (1000)', target: 1, progress: s => coachWon(s, 'natsuki') },
    { id: 'beat-miku', category: 'club', title: 'На одной волне', icon: 'Headphones', xp: 65, desc: 'Победите Мику (1200)', target: 1, progress: s => coachWon(s, 'miku') },
    { id: 'beat-yuri', category: 'club', title: 'Закрытая глава', icon: 'BookOpen', xp: 80, desc: 'Победите Юри (1500)', target: 1, progress: s => coachWon(s, 'yuri') },
    { id: 'beat-kafka', category: 'club', title: 'Разрыв нитей', icon: 'Glasses', xp: 90, desc: 'Победите Кафку (1600)', target: 1, progress: s => coachWon(s, 'kafka') },
    { id: 'beat-teto', category: 'club', title: 'Ловушка для химеры', icon: 'Music2', xp: 105, desc: 'Победите Тэто (1750)', target: 1, progress: s => coachWon(s, 'teto') },
    { id: 'beat-alya', category: 'club', title: 'Снежный триумф', icon: 'Snowflake', xp: 125, desc: 'Победите Алю (1950)', target: 1, progress: s => coachWon(s, 'alya') },
    { id: 'beat-monika', category: 'club', title: 'Финальный аккорд', icon: 'Heart', xp: 160, desc: 'Победите Монику (2200)', target: 1, progress: s => coachWon(s, 'monika') },
    { id: 'club-gm', category: 'club', title: 'Гроссмейстер клуба', icon: 'Crown', xp: 300, desc: 'Победите всех девять тренеров', target: 9, progress: beatenCount },

    // --- Мастерство и партии (9) ---
    { id: 'win-5', category: 'play', title: 'Набирая обороты', icon: 'TrendingUp', xp: 50, desc: 'Одержите 5 побед в партиях', target: 5, progress: s => s.stats.wins },
    { id: 'win-25', category: 'play', title: 'Ветеран клуба', icon: 'Award', xp: 120, desc: 'Одержите 25 побед в партиях', target: 25, progress: s => s.stats.wins },
    { id: 'games-10', category: 'play', title: 'Завсегдатай', icon: 'Calendar', xp: 45, desc: 'Сыграйте 10 полноценных партий', target: 10, progress: s => s.stats.gamesPlayed },
    { id: 'games-50', category: 'play', title: 'Хроника клуба', icon: 'History', xp: 140, desc: 'Сыграйте 50 полноценных партий', target: 50, progress: s => s.stats.gamesPlayed },
    { id: 'clean-win', category: 'play', title: 'Своей головой', icon: 'ShieldCheck', xp: 65, desc: 'Победите без подсказок и отмен ходов', target: 1, progress: s => s.stats.cleanWins },
    { id: 'clean-5', category: 'play', title: 'Железная выдержка', icon: 'Shield', xp: 120, desc: 'Одержите 5 побед без подсказок и отмен', target: 5, progress: s => s.stats.cleanWins },
    { id: 'win-streak-3', category: 'play', title: 'На кураже', icon: 'Flame', xp: 60, desc: 'Выиграйте 3 партии подряд', target: 3, progress: s => s.stats.longestWinStreak },
    { id: 'checkmate-5', category: 'play', title: 'Матовый приговор', icon: 'Target', xp: 65, desc: 'Завершите 5 партий матом в свою пользу', target: 5, progress: s => s.stats.checkmates },
    { id: 'black-win-3', category: 'play', title: 'Контригра', icon: 'ChessKnight', xp: 55, desc: 'Выиграйте 3 партии чёрными фигурами', target: 3, progress: s => s.stats.blackWins },

    // --- Тактика и точность (5) ---
    { id: 'queen-hunter', category: 'tactics', title: 'Охотник за ферзями', icon: 'Crosshair', xp: 80, desc: 'Возьмите 10 ферзей в партиях', target: 10, progress: s => s.stats.queensCaptured },
    { id: 'castle-10', category: 'tactics', title: 'Крепость короля', icon: 'Castle', xp: 45, desc: 'Выполните рокировку 10 раз', target: 10, progress: s => s.stats.castlings },
    { id: 'promotion-3', category: 'tactics', title: 'Вторая жизнь пешки', icon: 'ArrowUpCircle', xp: 55, desc: 'Превратите пешку в фигуру 3 раза', target: 3, progress: s => s.stats.promotions },
    { id: 'accuracy-90', category: 'tactics', title: 'Тонкий расчёт', icon: 'Eye', xp: 80, desc: 'Точность выше 90% в разобранной партии', target: 90, progress: s => Math.floor(s.stats.bestAccuracy || 0) },
    { id: 'accuracy-95', category: 'tactics', title: 'Без права на ошибку', icon: 'Zap', xp: 140, desc: 'Точность выше 95% в разобранной партии', target: 95, progress: s => Math.floor(s.stats.bestAccuracy || 0) },

    // --- Задачи и дебюты (6) ---
    { id: 'puzzle-5', category: 'training', title: 'Зоркий глаз', icon: 'Sparkles', xp: 40, desc: 'Решите 5 уникальных задач', target: 5, progress: s => s.stats.puzzlesSolvedTotal },
    { id: 'puzzle-10', category: 'training', title: 'Знаток комбинаций', icon: 'Lightbulb', xp: 70, desc: 'Решите 10 уникальных задач', target: 10, progress: s => s.stats.puzzlesSolvedTotal },
    { id: 'puzzle-all', category: 'training', title: 'Тактик клуба', icon: 'Trophy', xp: 140, desc: `Решите все ${safePuzzleTotal} задач клуба`, target: safePuzzleTotal, progress: s => s.stats.puzzlesSolvedTotal },
    { id: 'opening-learn-5', category: 'training', title: 'Первые линии', icon: 'BookOpen', xp: 45, desc: 'Изучите 5 дебютных вариантов', target: 5, progress: s => s.stats.openingsSeen },
    { id: 'opening-master-5', category: 'training', title: 'Память шахматиста', icon: 'BookmarkCheck', xp: 75, desc: 'Освойте 5 дебютов без ошибок', target: 5, progress: s => s.stats.openingsMastered },
    { id: 'opening-master-10', category: 'training', title: 'Теоретик', icon: 'GraduationCap', xp: 140, desc: `Освойте ${safeOpening10} дебютных вариантов`, target: safeOpening10, progress: s => s.stats.openingsMastered },

    // --- Ритм и клуб (5) ---
    { id: 'quests-3', category: 'rhythm', title: 'Утренняя разминка', icon: 'ListChecks', xp: 45, desc: 'Выполните 3 ежедневных задания', target: 3, progress: s => s.quests.completedTotal },
    { id: 'streak-7', category: 'rhythm', title: 'Неделя в клубе', icon: 'Star', xp: 110, desc: 'Поддержите серию из 7 активных дней', target: 7, progress: s => s.quests.bestStreak },
    { id: 'social-club', category: 'rhythm', title: 'Душа компании', icon: 'MessagesSquare', xp: 40, desc: 'Поговорите с тренером в 5 партиях', target: 5, progress: s => s.stats.chatSessions },
    { id: 'timed-win', category: 'rhythm', title: 'Под тиканье часов', icon: 'Clock3', xp: 60, desc: 'Победите в партии с контролем времени', target: 1, progress: s => s.stats.timedWins },
    { id: 'level-10', category: 'rhythm', title: 'Десятый рубеж', icon: 'Medal', xp: 120, desc: 'Достигните 10-го уровня игрока', target: 10, progress: (s, ctx) => ctx?.level || 1 },
  ]
}

export function evaluateAchievements(state, catalog, ctx) {
  return catalog.map(a => {
    const raw = Math.max(0, Number(a.progress(state, ctx)) || 0)
    const value = Math.min(a.target, raw)
    const unlockedAt = state.achievements[a.id] || null
    const met = raw >= a.target
    return { ...a, value, pct: Math.min(100, Math.round((value / a.target) * 100)), unlocked: !!unlockedAt, unlockedAt, met }
  })
}
