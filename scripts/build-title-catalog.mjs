import { mkdir, writeFile } from 'node:fs/promises';

const anilistEndpoint = 'https://graphql.anilist.co';
const anilistQuery = `query ($type: MediaType) {
  Page(page: 1, perPage: 50) {
    media(type: $type, sort: POPULARITY_DESC, isAdult: false) {
      id title { english romaji } coverImage { large } genres
      tags { name rank } episodes chapters volumes format siteUrl
    }
  }
}`;
const toneNames = ['lavender', 'blue', 'mint', 'coral', 'yellow', 'pink', 'sage'];
const genreVibes = {
  action: [30, 15, 25, 5, 90], adventure: [15, 25, 25, 20, 75], comedy: [5, 15, 15, 85, 15],
  drama: [35, 70, 35, 20, 15], fantasy: [25, 30, 30, 30, 55], horror: [90, 20, 55, 0, 25],
  mystery: [40, 55, 85, 10, 15], psychological: [85, 45, 85, 0, 25], romance: [15, 60, 20, 80, 5],
  'sci-fi': [35, 40, 50, 15, 60], 'slice of life': [5, 60, 15, 90, 5], sports: [5, 30, 20, 35, 85],
  supernatural: [45, 25, 45, 15, 60], thriller: [65, 30, 75, 0, 50], mecha: [35, 25, 40, 10, 85],
  war: [70, 35, 40, 0, 80], family: [5, 40, 15, 95, 10], friendship: [5, 35, 20, 90, 15],
  tragedy: [85, 50, 40, 0, 20], survival: [75, 25, 55, 0, 70], magic: [25, 30, 25, 35, 55],
};
const bookMoodByWork = {
  OL8400950W: [78, 74, 63, 8, 42], OL5738154W: [32, 68, 85, 24, 72],
  OL8369445W: [35, 64, 86, 22, 56], OL17546674W: [48, 54, 48, 48, 76],
  OL2010436W: [70, 47, 70, 8, 78], OL19351054W: [95, 45, 76, 0, 82],
  OL2577486W: [38, 69, 52, 24, 52], OL7924103W: [30, 74, 46, 32, 68],
  OL486967W: [12, 42, 48, 82, 54], OL15450W: [20, 82, 30, 72, 15],
  OL27495W: [47, 92, 48, 26, 57], OL453697W: [10, 43, 42, 82, 20],
  OL516683W: [51, 38, 43, 20, 84], OL5734756W: [72, 82, 90, 5, 76],
  OL1922990W: [22, 47, 40, 52, 38], OL7924199W: [57, 86, 58, 12, 67],
  OL15358691W: [38, 85, 63, 30, 75], OL7924208W: [61, 84, 68, 12, 72],
  OL7029509W: [80, 85, 75, 0, 15], OL6306862W: [75, 35, 55, 0, 85],
  OL372583W: [30, 85, 60, 25, 55], OL14567864W: [25, 45, 50, 65, 15],
  OL19351054W: [95, 45, 76, 0, 82], OL14656148W: [75, 60, 80, 10, 70],
};
const bookTitleOverrides = { OL2577486W: 'Blood of Elves' };

function scoreVibe(terms) {
  const normalized = terms.map(term => String(term).toLowerCase());
  const scored = [];
  for (const [key, vector] of Object.entries(genreVibes)) {
    const found = normalized.some(term => term === key || term.includes(key));
    if (found) scored.push(vector);
  }
  const count = Math.max(1, scored.length);
  return [0, 1, 2, 3, 4].map(index => Math.max(0, Math.min(100,
    Math.round(scored.reduce((sum, vector) => sum + vector[index], 0) / count))));
}

function tidyTitle(media) {
  return (media.title?.english || media.title?.romaji || '').replace(/\s+/g, ' ').trim();
}

async function fetchAniList(type) {
  const response = await fetch(anilistEndpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ query: anilistQuery, variables: { type } }),
  });
  if (!response.ok) throw new Error(`AniList ${type} request failed: ${response.status}`);
  const payload = await response.json();
  return payload.data.Page.media;
}

function mediaRecord(media, type, index) {
  const title = tidyTitle(media);
  const tags = (media.tags || []).filter(tag => tag.rank >= 40).slice(0, 5).map(tag => tag.name);
  const moodTerms = [...(media.genres || []), ...tags];
  const unitTotal = type === 'Anime' ? media.episodes : media.chapters || media.volumes;
  return {
    id: `anilist-${type.toLowerCase()}-${media.id}`,
    title,
    type,
    imageUrl: media.coverImage?.large || '',
    vibe: scoreVibe(moodTerms),
    tags: [...new Set([...(media.genres || []).slice(0, 2), ...tags.slice(0, 2)])].join(' · '),
    source: 'AniList',
    externalUrl: media.siteUrl,
    total: Number(unitTotal) || 0,
    icon: /horror|dark|ghost|vampire/i.test(moodTerms.join(' ')) ? 'ghost' : /romance|love|friendship/i.test(moodTerms.join(' ')) ? 'heart' : /action|adventure|martial/i.test(moodTerms.join(' ')) ? 'fire' : 'wand',
    tone: toneNames[index % toneNames.length],
  };
}

async function fetchBooks() {
  const url = 'https://openlibrary.org/search.json?subject=Fantasy&limit=100&fields=key,title,author_name,cover_i,first_publish_year,number_of_pages_median,subject';
  const response = await fetch(url, { headers: { 'user-agent': 'OtakuWorldCatalogSeed/1.0 (title-catalog preparation)' } });
  if (!response.ok) throw new Error(`Open Library request failed: ${response.status}`);
  const payload = await response.json();
  const seenAuthors = new Set();
  const books = [];
  for (const book of payload.docs || []) {
    const author = book.author_name?.[0] || '';
    if (!book.cover_i || !book.key || !book.title || !author || seenAuthors.has(author.toLowerCase())) continue;
    seenAuthors.add(author.toLowerCase());
    books.push({ ...book, author });
    if (books.length === 20) break;
  }
  if (books.length < 20) throw new Error(`Open Library returned only ${books.length} distinct fantasy covers.`);
  return books.map((book, index) => {
    const subjects = (book.subject || []).slice(0, 20);
    const moodTerms = ['fantasy', ...subjects];
    const slug = book.key.split('/').filter(Boolean).at(-1);
    const readableSubjects = [...new Set(subjects.map(subject => {
      if (/dark fantasy/i.test(subject)) return 'Dark Fantasy';
      if (/epic fantasy/i.test(subject)) return 'Epic Fantasy';
      if (/high fantasy/i.test(subject)) return 'High Fantasy';
      if (/dragon/i.test(subject)) return 'Dragons';
      if (/magic|wizard|sorcer/i.test(subject)) return 'Magic';
      if (/romance/i.test(subject)) return 'Romance';
      if (/adventure/i.test(subject)) return 'Adventure';
      if (/humor/i.test(subject)) return 'Humor';
      if (/myth/i.test(subject)) return 'Mythology';
      if (/mystery/i.test(subject)) return 'Mystery';
      if (/fantasy/i.test(subject)) return 'Fantasy';
      return '';
    }).filter(Boolean))].slice(0, 3);
    return {
      id: `openlibrary-${slug}`,
      title: bookTitleOverrides[slug] || book.title,
      type: 'Book',
      author: book.author,
      imageUrl: `https://covers.openlibrary.org/b/id/${book.cover_i}-L.jpg`,
      vibe: bookMoodByWork[slug] || scoreVibe(moodTerms),
      tags: [...new Set(readableSubjects)].join(' · ') || 'Fantasy · Fiction',
      source: 'Open Library',
      externalUrl: `https://openlibrary.org${book.key}`,
      total: Number(book.number_of_pages_median) || 0,
      icon: /witch|ghost|horror|dark/i.test(subjects.join(' ')) ? 'ghost' : 'book',
      tone: toneNames[(index + 3) % toneNames.length],
    };
  });
}

const [anime, manga, books] = await Promise.all([
  fetchAniList('ANIME'), fetchAniList('MANGA'), fetchBooks(),
]);
const usable = list => list.filter(item => tidyTitle(item) && item.coverImage?.large);
const catalog = [
  ...usable(anime).slice(0, 40).map((item, index) => mediaRecord(item, 'Anime', index)),
  ...usable(manga).slice(0, 40).map((item, index) => mediaRecord(item, 'Manga', index + 1)),
  ...books,
];
if (catalog.length !== 100 || catalog.some(item => !item.imageUrl || item.vibe.length !== 5 || item.vibe.some(value => value < 0 || value > 100))) {
  throw new Error(`Catalog validation failed: ${catalog.length} records.`);
}
await mkdir(new URL('../data/', import.meta.url), { recursive: true });
await writeFile(new URL('../data/title-catalog.json', import.meta.url), `${JSON.stringify(catalog, null, 2)}\n`);
console.log(`Wrote ${catalog.length} titles: ${catalog.filter(item => item.type === 'Anime').length} anime, ${catalog.filter(item => item.type === 'Manga').length} manga, ${catalog.filter(item => item.type === 'Book').length} books.`);
