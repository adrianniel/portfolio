import type { ImageKey } from './images'

export const profile = {
  name: 'Niel Adrian Garig',
  shortName: 'Niel',
  role: 'Full-stack developer',
  location: 'Bohol, Philippines',
  timeZone: 'Asia/Manila',
  lab: 'MAKASA Laboratory',
  status: 'Now building iQueue',
  email: 'adrianniel.garig@gmail.com',
  github: 'https://github.com/adrianniel',
  githubHandle: 'adrianniel',
}

export const stack: { group: string; items: string[] }[] = [
  { group: 'Languages', items: ['TypeScript', 'JavaScript', 'Java', 'C', 'C++', 'Python', 'PHP', 'Rust', 'Dart', 'SQL'] },
  { group: 'Frontend', items: ['React', 'Next.js', 'Tailwind CSS', 'Vite', 'HTML', 'CSS'] },
  { group: 'Mobile & desktop', items: ['React Native', 'Expo', 'Flutter', 'Tauri'] },
  { group: 'Backend', items: ['Node.js', 'Express', 'NestJS', 'Prisma', 'REST APIs'] },
  { group: 'Databases', items: ['MySQL', 'MariaDB', 'PostgreSQL', 'Supabase'] },
  { group: 'Testing', items: ['Vitest', 'Jest', 'Supertest'] },
  { group: 'Deploy & hosting', items: ['Git', 'GitHub', 'Vercel', 'Hostinger', 'Docker', 'Cloudflare'] },
  { group: 'Tools', items: ['VS Code', 'Android Studio', 'Notion'] },
  { group: 'Design & media', items: ['Figma', 'Canva', 'Photoshop', 'CapCut', 'DaVinci Resolve'] },
]

export type Project = {
  slug: string
  name: string
  year: string
  status: 'Live' | 'In progress'
  kind: string
  /** A small tag shown with the name, e.g. "Collaborative project". */
  tag?: string
  /** Niel's part in it, when it was a team effort: one line per role and period. */
  roles?: { role: string; period: string }[]
  /** The team that made it, when it was a team: its name and who did what. */
  team?: { name: string; members: { name: string; role: string }[] }
  /** One line for the hover preview in the projects index. */
  short: string
  summary: string
  /** A shorter summary for the home page, when the full one runs long. */
  featured?: string
  /** A short personal line about the project. */
  note: string
  /** What Pako, the guide bird, says about it. */
  guide: string
  /** Pako's little story about it, told as she visits each project in the list. */
  story: string
  stack: string[]
  image: ImageKey
  links: { label: string; href: string }[]
  /** Videos about it, shown on its page: files under public/video/. */
  videos?: { title: string; note?: string; src: string; poster: string; portrait?: boolean }[]
  /** Behind-the-scenes photos (files under public/img/bts/): `poster` is the small one. */
  photos?: { title: string; note?: string; src: string; poster: string; portrait?: boolean }[]
}

export const projects: Project[] = [
  {
    slug: 'iqueue',
    name: 'iQueue',
    year: '2026',
    team: {
      name: 'PRIMODEV',
      members: [
        { name: 'Niel Adrian Garig', role: 'Developer' },
        { name: 'Joyce Elizabeth Ebarle', role: 'System analyst' },
        { name: 'Mary Katherine Bondad', role: 'Documentation' },
      ],
    },
    status: 'In progress',
    kind: 'Mobile + web',
    short: 'Campus queues without the standing in line: app, portal and live board.',
    summary:
      'Queue management for campus offices: a student mobile app, an admin portal and a live display board, so nobody has to stand in line to wait.',
    note: 'What I am building right now. Real students, real lines, real deadlines.',
    guide: 'iQueue: so nobody has to stand in line.',
    story: 'iQueue is what Niel is building now: students get a queue number on their phone, so nobody has to stand in line at campus offices.',
    stack: ['Expo', 'React Native', 'Next.js', 'Express', 'Prisma', 'MariaDB'],
    image: 'projects/iqueue',
    photos: [
      { title: 'Prototyping', note: 'Mapping every screen and flow first', src: '/img/bts/iqueue-1.webp', poster: '/img/bts/iqueue-1-thumb.webp', portrait: true },
      { title: 'The app design', note: 'From welcome screen to dashboard', src: '/img/bts/iqueue-2.webp', poster: '/img/bts/iqueue-2-thumb.webp', portrait: true },
      { title: 'Testing on devices', note: 'One queue, live on phones and a tablet', src: '/img/bts/iqueue-3.webp', poster: '/img/bts/iqueue-3-thumb.webp', portrait: true },
    ],
    videos: [
      { title: 'The iQueue pitch', note: 'What it is and why campus offices need it', src: '/video/iqueue-pitch.mp4', poster: '/video/iqueue-pitch.jpg' },
    ],
    links: [],
  },
  {
    slug: 'tumbli',
    name: 'Tumbli',
    year: '2026',
    status: 'Live',
    kind: 'Windows app',
    short: 'A floating water buddy that reminds you to drink and take breaks.',
    summary:
      'A floating water buddy for Windows. A little bottle with a face docks at the edge of the screen, fills up as you drink, and reminds you to take a break.',
    note: 'It sits at the edge of your screen and reminds you to drink water while you work.',
    guide: 'Tumbli is a water buddy. Like me, but a bottle!',
    story: "Tumbli is a little bottle with a face that sits on your Windows screen and reminds you to drink water. It's on the Microsoft Store!",
    stack: ['Tauri 2', 'Rust', 'React', 'TypeScript', 'Vite'],
    image: 'projects/tumbli',
    videos: [
      { title: 'First release', note: 'Tumbli arrives on the Microsoft Store', src: '/video/tumbli-release.mp4', poster: '/video/tumbli-release.jpg', portrait: true },
      { title: 'Newest update', note: "What's new in Tumbli", src: '/video/tumbli-update.mp4', poster: '/video/tumbli-update.jpg', portrait: true },
    ],
    links: [
      { label: 'Microsoft Store', href: 'https://apps.microsoft.com/detail/9N6798TPR3KX' },
      { label: 'Source', href: 'https://github.com/adrianniel/Tumbli' },
    ],
  },
  {
    slug: 'dagohoy',
    name: 'Dagohoy Pharmacy',
    year: '2026',
    status: 'Live',
    kind: 'Point of sale',
    short: 'Sales, stock, batches and expiry dates for a real pharmacy counter.',
    summary:
      'Point-of-sale and inventory workspace for a pharmacy: barcode encoding, batch and expiry tracking, suppliers, and role-based screens for owners, admins and cashiers.',
    featured:
      'Point of sale and inventory for a pharmacy: barcodes, batch and expiry tracking, and screens for owners, admins and cashiers.',
    note: 'Used behind a real counter every day.',
    guide: 'This one runs a real pharmacy counter.',
    story: 'Dagohoy Pharmacy runs a real pharmacy counter every day: sales, barcodes, batches and expiry dates.',
    stack: ['React', 'TypeScript', 'Vite', 'NestJS', 'MySQL'],
    image: 'projects/dagohoy',
    links: [
      { label: 'Visit site', href: 'https://dagohoypharmacy.boncales.com/' },
      { label: 'Source', href: 'https://github.com/adrianniel/Dagohoy-Pharmacy-Web' },
    ],
  },
  {
    slug: 'stockflow',
    name: 'StockFlow',
    year: '2026',
    status: 'Live',
    kind: 'SaaS web app',
    short: 'Batch-based inventory, sales, credit and profit tracking for small shops.',
    summary:
      'A multi-tenant inventory and profit system for small businesses, built first for auto-parts shops in the Philippines. Stock arrives in batches that keep their own prices, customers can buy on credit and pay in installments, and every shop sees only its own data.',
    featured:
      'Inventory and profit tracking for small shops: stock in batches with their own prices, and sales on credit paid in installments.',
    note: 'Many shops share one app, and row-level security keeps each one to itself.',
    guide: 'StockFlow: know your stock, know your profit.',
    story: 'StockFlow helps small shops know their stock and their profit, even when customers pay in installments.',
    stack: ['Next.js', 'React', 'TypeScript', 'Tailwind CSS', 'Supabase'],
    image: 'projects/stockflow',
    links: [
      { label: 'Visit site', href: 'https://stockflow-phi-lime.vercel.app' },
      { label: 'Source', href: 'https://github.com/adrianniel/stockflow' },
    ],
  },
  {
    slug: 'lisa',
    name: 'L.I.S.A.',
    year: '2025–2027',
    tag: 'Collaborative project',
    roles: [
      { role: 'Backend developer (Assistant project leader)', period: 'Phase 3 · 2025–2026' },
      { role: 'Front-end developer (Project leader)', period: 'Phase 4 · 2026–2027' },
    ],
    status: 'Live',
    kind: 'Web system',
    short: 'For the National Irrigation Administration: assessing local irrigation systems, from water flow to maintenance.',
    summary:
      'Local Irrigation System Assessment, built for the National Irrigation Administration (NIA): a system to evaluate, monitor and analyze local irrigation systems. It brings together water flow, soil moisture, irrigation schedules and maintenance records, so farmers, irrigation managers and local authorities can see how well water is distributed, find leaks and repairs, and plan better.',
    featured:
      'Local Irrigation System Assessment for the NIA: checks how local irrigation systems perform, so they can save water and plan repairs.',
    note: 'Less wasted water, better harvests, and irrigation that lasts for the communities that depend on it.',
    guide: 'L.I.S.A. keeps an eye on irrigation systems for the NIA.',
    story: 'L.I.S.A. is for the National Irrigation Administration: it checks how well local irrigation systems work, so leaks get spotted and water is saved. Niel built it with a team: the backend first, now the front end.',
    stack: ['React', 'Express', 'OpenLayers', 'MySQL'],
    image: 'projects/lisa',
    links: [{ label: 'Visit site', href: 'https://lisa.bisubilar.org/' }],
  },
]

export type Certificate = {
  title: string
  issuer: string
  detail: string
  date: string
  image: ImageKey
  /** A link to check it online; awards on paper have none. */
  verify?: string
}

export const certificates: Certificate[] = [
  {
    title: '2nd Place, Programming Contest',
    issuer: 'BISU Computing Society',
    detail: 'Junior category · BISU Bilar Campus',
    date: 'Nov 2024',
    image: 'certificates/bisu-programming-contest',
  },
  {
    title: 'Information Management',
    issuer: 'CodeChum',
    detail: 'MySQL · score 1127 / 1130',
    date: 'Feb 2026',
    image: 'certificates/codechum-information-management',
    verify: 'https://app.codechum.com/certificates/22149',
  },
  {
    title: 'C++ Data Structures',
    issuer: 'CodeChum',
    detail: 'Data Structures and Algorithms · score 1050 / 1100',
    date: 'Sep 2025',
    image: 'certificates/codechum-cpp-data-structures',
    verify: 'https://app.codechum.com/certificates/13318',
  },
  {
    title: 'Responsive Web Design',
    issuer: 'freeCodeCamp',
    detail: 'Developer certification · about 300 hours',
    date: 'Jul 2025',
    image: 'certificates/fcc-responsive-web-design',
    verify: 'https://freecodecamp.org/certification/adrianniel/responsive-web-design',
  },
  {
    title: 'Java Object-Oriented Programming',
    issuer: 'CodeChum',
    detail: 'CS 122 · score 1937 / 1965',
    date: 'May 2025',
    image: 'certificates/codechum-java-oop',
    verify: 'https://app.codechum.com/certificates/11473',
  },
]
