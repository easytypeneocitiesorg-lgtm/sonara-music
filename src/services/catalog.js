/** Curated editorial surface. Every mix is a live search, never a hard-coded fake list. */

export const GENRES = [
  { id: 'jazz', name: 'Jazz', term: 'jazz', note: 'Standards, bebop and late-night sessions' },
  { id: 'blues', name: 'Blues', term: 'blues', note: 'Delta, electric and everything between' },
  { id: 'classical', name: 'Classical', term: 'classical chamber', note: 'Chamber, orchestral and solo works' },
  { id: 'rock', name: 'Rock', term: 'rock', note: 'Garage, psych and guitar-led records' },
  { id: 'electronic', name: 'Electronic', term: 'electronic ambient', note: 'Synthesised, ambient and experimental' },
  { id: 'soul', name: 'Soul & Funk', term: 'soul funk', note: 'Deep grooves and vintage horns' },
  { id: 'folk', name: 'Folk', term: 'folk acoustic', note: 'Songwriters and traditional music' },
  { id: 'hiphop', name: 'Hip Hop', term: 'hip hop beat', note: 'Independent hip hop and instrumentals' },
  { id: 'world', name: 'World', term: 'world traditional', note: 'Recordings from every continent' },
  { id: 'reggae', name: 'Reggae', term: 'reggae dub', note: 'Roots, dub and Caribbean rhythm' },
  { id: 'country', name: 'Country', term: 'country western', note: 'Honky-tonk, bluegrass and ballads' },
  { id: 'experimental', name: 'Experimental', term: 'experimental noise', note: 'Outsider sound and tape experiments' },
]

export const MIXES = [
  {
    id: 'after-hours',
    title: 'After Hours',
    subtitle: 'Slow jazz for the end of the day',
    term: 'late night jazz',
    monogram: 'AH',
    tone: 'graphite',
  },
  {
    id: 'static-silk',
    title: 'Static & Silk',
    subtitle: 'Ambient textures and patient electronics',
    term: 'ambient electronic',
    monogram: 'SS',
    tone: 'smoke',
  },
  {
    id: 'dust-vinyl',
    title: 'Dust & Vinyl',
    subtitle: 'Pre-war blues and crackling 78s',
    term: 'blues 1920s',
    monogram: 'DV',
    tone: 'ash',
  },
  {
    id: 'first-light',
    title: 'First Light',
    subtitle: 'Chamber music for quiet mornings',
    term: 'chamber classical',
    monogram: 'FL',
    tone: 'frost',
  },
  {
    id: 'open-road',
    title: 'Open Road',
    subtitle: 'Guitars, highways and wide skies',
    term: 'americana acoustic',
    monogram: 'OR',
    tone: 'graphite',
  },
  {
    id: 'low-frequency',
    title: 'Low Frequency',
    subtitle: 'Dub, bass and slow motion pulse',
    term: 'dub reggae',
    monogram: 'LF',
    tone: 'smoke',
  },
]

export const MOODS = [
  { id: 'focus', title: 'Focus', subtitle: 'Minimal, steady, no vocals', term: 'minimal piano' },
  { id: 'energy', title: 'Energy', subtitle: 'Fast and loud', term: 'punk rock' },
  { id: 'calm', title: 'Calm', subtitle: 'Drift and decompress', term: 'ambient drone' },
  { id: 'romance', title: 'Romance', subtitle: 'Strings and standards', term: 'romantic strings' },
]

export const GENRE_BY_ID = Object.fromEntries(GENRES.map((genre) => [genre.id, genre]))
export const MIX_BY_ID = Object.fromEntries(MIXES.map((mix) => [mix.id, mix]))
