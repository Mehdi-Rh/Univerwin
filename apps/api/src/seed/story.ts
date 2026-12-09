// The demo data, mirroring the mockup story (boards 2, 4, 8, 12, 13). Passwords are demo values, documented in README.

export interface SeedUser {
  key: string;
  name: string;
  email: string;
  password: string;
  role: 'admin' | 'learner';
}

export const SEED_USERS: readonly SeedUser[] = [
  {
    key: 'amel',
    name: 'Amel Haddad',
    email: 'amel@univerwin.dz',
    password: 'amel-demo',
    role: 'admin',
  },
  {
    key: 'sara',
    name: 'Sara Amrani',
    email: 'sara@univerwin.dz',
    password: 'sara-demo',
    role: 'learner',
  },
  {
    key: 'yacine',
    name: 'Yacine Benali',
    email: 'yacine@univerwin.dz',
    password: 'yacine-demo',
    role: 'learner',
  },
  {
    key: 'lina',
    name: 'Lina Cherif',
    email: 'lina@univerwin.dz',
    password: 'lina-demo',
    role: 'learner',
  },
];

export interface SeedQuiz {
  key: string;
  title: string;
  passScore: number;
  required: boolean;
  questions: readonly { prompt: string; options: readonly { label: string; correct?: true }[] }[];
}

export interface SeedVideo {
  key: string;
  title: string;
  // A file in seed/media.
  clip: 'clip-30s.mp4' | 'clip-45s.mp4';
  quiz?: SeedQuiz & { atSecond: number };
}

export interface SeedCourse {
  key: string;
  title: string;
  description: string;
  status: 'published' | 'draft';
  chapters: readonly { title: string; videos: readonly SeedVideo[]; endQuiz?: SeedQuiz }[];
}

const yesNo = (prompt: string, yes: boolean) => ({
  prompt,
  options: yes
    ? [{ label: 'Oui', correct: true as const }, { label: 'Non' }]
    : [{ label: 'Oui' }, { label: 'Non', correct: true as const }],
});

export const SEED_COURSES: readonly SeedCourse[] = [
  {
    key: 'python',
    title: 'Python débutant',
    description: 'Variables, conditions et boucles, avec un quiz à la fin de chaque chapitre.',
    status: 'published',
    chapters: [
      {
        title: 'Introduction',
        videos: [
          { key: 'install', title: 'Installer Python', clip: 'clip-30s.mp4' },
          { key: 'first', title: 'Premier programme', clip: 'clip-45s.mp4' },
        ],
        endQuiz: {
          key: 'intro-end',
          title: 'Bilan : Introduction',
          passScore: 70,
          required: true,
          questions: [
            {
              prompt: 'Que renvoie print(3 // 2) ?',
              options: [{ label: '1', correct: true }, { label: '1.5' }, { label: '2' }],
            },
            {
              prompt: 'Quel type a la valeur 3.0 ?',
              options: [{ label: 'int' }, { label: 'float', correct: true }, { label: 'str' }],
            },
            yesNo('Une variable doit-elle être déclarée ?', false),
          ],
        },
      },
      {
        title: 'Les boucles',
        videos: [
          {
            key: 'for',
            title: 'La boucle for',
            clip: 'clip-45s.mp4',
            quiz: {
              key: 'for-quiz',
              title: 'La boucle for',
              atSecond: 20,
              passScore: 50,
              required: false,
              questions: [
                {
                  prompt: 'Combien de tours fait for i in range(3) ?',
                  options: [{ label: '2' }, { label: '3', correct: true }, { label: '4' }],
                },
              ],
            },
          },
          {
            key: 'while',
            title: 'La boucle while',
            clip: 'clip-45s.mp4',
            quiz: {
              key: 'while-quiz',
              title: 'La boucle while',
              atSecond: 20,
              passScore: 70,
              required: true,
              questions: [
                {
                  prompt:
                    'Si i part de 0 et que la boucle tourne tant que i < 5, combien de fois s’affiche un nombre ?',
                  options: [{ label: '4' }, { label: '5', correct: true }, { label: '6' }],
                },
              ],
            },
          },
        ],
        endQuiz: {
          key: 'loops-end',
          title: 'Bilan : Les boucles',
          passScore: 70,
          required: true,
          questions: [
            {
              prompt: 'Que fait l’instruction break ?',
              options: [
                { label: 'Elle sort de la boucle', correct: true },
                { label: 'Elle passe au tour suivant' },
              ],
            },
            yesNo('Une boucle while peut-elle ne jamais s’arrêter ?', true),
          ],
        },
      },
      {
        title: 'Fonctions',
        videos: [
          {
            key: 'def',
            title: 'Définir une fonction',
            clip: 'clip-30s.mp4',
            quiz: {
              key: 'def-quiz',
              title: 'Définir une fonction',
              atSecond: 15,
              passScore: 50,
              required: false,
              questions: [
                {
                  prompt: 'Quel mot-clé définit une fonction ?',
                  options: [
                    { label: 'def', correct: true },
                    { label: 'func' },
                    { label: 'function' },
                  ],
                },
              ],
            },
          },
        ],
      },
    ],
  },
  {
    key: 'security',
    title: 'Sécurité des données',
    description: 'Mots de passe solides et e-mails piégés : les bons réflexes au quotidien.',
    status: 'published',
    chapters: [
      {
        title: 'Mots de passe',
        videos: [
          {
            key: 'passwords',
            title: 'Choisir un bon mot de passe',
            clip: 'clip-45s.mp4',
            quiz: {
              key: 'passwords-quiz',
              title: 'Un bon mot de passe ?',
              atSecond: 25,
              passScore: 100,
              required: true,
              questions: [
                yesNo('Peut-on utiliser le même mot de passe sur plusieurs sites ?', false),
              ],
            },
          },
        ],
        endQuiz: {
          key: 'passwords-end',
          title: 'Mots de passe',
          passScore: 50,
          required: true,
          questions: [
            {
              prompt: 'Lesquels sont de bons mots de passe ? (plusieurs réponses)',
              options: [
                { label: 'correct-cheval-pile-agrafe', correct: true },
                { label: 'motdepasse123' },
                { label: 'Lune!Thé7_Rivière', correct: true },
                { label: 'votre date de naissance' },
              ],
            },
            yesNo('Un gestionnaire de mots de passe est-il utile ?', true),
          ],
        },
      },
      {
        title: 'Hameçonnage',
        videos: [{ key: 'phishing', title: 'Reconnaître un e-mail piégé', clip: 'clip-30s.mp4' }],
      },
    ],
  },
  {
    key: 'git',
    title: 'Git au quotidien',
    description: 'Branches, commits et fusions pour travailler à plusieurs.',
    status: 'draft',
    chapters: [
      {
        title: 'Les bases',
        videos: [{ key: 'branches', title: 'Branches et fusions', clip: 'clip-30s.mp4' }],
      },
    ],
  },
];

// `until` stops the video at that second (default: the end); `wrong` answers the first N questions wrongly.
export type SeedStep = { watch: string; until?: number } | { quiz: string; wrong?: number };

export interface SeedJourney {
  user: string;
  course: string;
  sessions: readonly { daysAgo: number; steps: readonly SeedStep[] }[];
}

// Sara 62 %, Yacine 100 % with a certificate, Lina 25 % on Python; Lina has not started Sécurité des données.
export const SEED_JOURNEYS: readonly SeedJourney[] = [
  {
    user: 'sara',
    course: 'python',
    sessions: [
      { daysAgo: 13, steps: [{ watch: 'install' }, { watch: 'first' }] },
      { daysAgo: 12, steps: [{ quiz: 'intro-end', wrong: 1 }, { quiz: 'intro-end' }] },
      { daysAgo: 5, steps: [{ watch: 'for', until: 20 }, { quiz: 'for-quiz' }, { watch: 'for' }] },
      {
        daysAgo: 0,
        steps: [
          { watch: 'while', until: 20 },
          { quiz: 'while-quiz' },
          { watch: 'while', until: 28 },
        ],
      },
    ],
  },
  {
    user: 'sara',
    course: 'security',
    sessions: [
      {
        daysAgo: 6,
        steps: [
          { watch: 'passwords', until: 25 },
          { quiz: 'passwords-quiz', wrong: 1 },
          { watch: 'passwords' },
        ],
      },
    ],
  },
  {
    user: 'yacine',
    course: 'python',
    sessions: [
      { daysAgo: 13, steps: [{ watch: 'install' }, { watch: 'first' }, { quiz: 'intro-end' }] },
      {
        daysAgo: 8,
        steps: [
          { watch: 'for', until: 20 },
          { quiz: 'for-quiz' },
          { watch: 'for' },
          { watch: 'while', until: 20 },
          { quiz: 'while-quiz' },
          { watch: 'while' },
        ],
      },
      { daysAgo: 4, steps: [{ quiz: 'loops-end' }] },
      { daysAgo: 2, steps: [{ watch: 'def', until: 15 }, { quiz: 'def-quiz' }, { watch: 'def' }] },
    ],
  },
  {
    user: 'yacine',
    course: 'security',
    sessions: [{ daysAgo: 11, steps: [{ watch: 'passwords', until: 10 }] }],
  },
  {
    user: 'lina',
    course: 'python',
    sessions: [
      { daysAgo: 10, steps: [{ watch: 'install' }, { watch: 'first' }] },
      { daysAgo: 9, steps: [{ quiz: 'intro-end', wrong: 1 }] },
    ],
  },
];
