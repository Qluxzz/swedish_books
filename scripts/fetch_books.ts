/**
 * Fetches books from Libris using their SPARQL endpoint
 * Tries to enhance data with data from Goodreads using the ISBN or a combination of title and author
 */
import crypto from "node:crypto"
import { writeFile } from "fs/promises"
import {
  GoodreadsFetchError,
  Goodreads,
  getDataFromGoodReads,
} from "./utils/goodreads.ts"
import { getIdentifier, isValidISBN, log, throwError } from "./utils/helpers.ts"
import PQueue from "p-queue"
import {
  loadLibrisSPARQLSearchResults,
  SparqlResponse,
  Type,
} from "./utils/sparql.ts"
import { Release } from "./utils/release.ts"
import { existsSync, mkdirSync } from "node:fs"

// CONFIGURATION

const STARTING_YEAR = 1850
const END_YEAR = new Date().getFullYear()

const UNWANTED_GENRES = new Set([
  "https://id.kb.se/marc/Autobiography",
  "https://id.kb.se/marc/ComicOrGraphicNovel",
  "https://id.kb.se/marc/ComicStrip",
  "https://id.kb.se/marc/Encyclopedia",
  "https://id.kb.se/marc/Essay",
  "https://id.kb.se/marc/NotFictionNotFurtherSpecified",
  "https://id.kb.se/marc/Poetry",
  "https://id.kb.se/marc/Review",
  "https://id.kb.se/marc/Thesis",
  "https://id.kb.se/marc/Yearbook",
  "https://id.kb.se/term/gmgpc/swe/Tecknade%20serier",
  "https://id.kb.se/term/saogf/Allegorier",
  "https://id.kb.se/term/saogf/Bildverk",
  "https://id.kb.se/term/saogf/Biografier",
  "https://id.kb.se/term/saogf/Filmmanus",
  "https://id.kb.se/term/saogf/L%C3%A4romedel",
  "https://id.kb.se/term/saogf/L%C3%A4ttl%C3%A4st",
  "https://id.kb.se/term/saogf/Lexikon",
  "https://id.kb.se/term/saogf/Ljudb%C3%B6cker",
  "https://id.kb.se/term/saogf/Ljudbearbetningar",
  "https://id.kb.se/term/saogf/Ordspr%C3%A5k%20och%20tales%C3%A4tt",
  "https://id.kb.se/term/saogf/Poesi",
  "https://id.kb.se/term/saogf/Sj%C3%A4lvbiografier",
  "https://id.kb.se/term/saogf/Studiehandledningar",
  "https://id.kb.se/term/saogf/Tecknade%20serier",
])

function parseSparqlResult(data: SparqlResponse): Release[] {
  // The rows are duplicated once for genre, and for instance of a work
  return data.results.bindings
    .reduce<{ invalid: Set<string>; valid: Map<string, Release> }>(
      (acc, x) => {
        const { invalid, valid } = acc

        if (invalid.has(x.work.value)) return acc

        // Skip adding if genre is bNode, if it shows up under another genre, we will add it then
        if (x.genre.type === Type.Bnode) return acc

        // Ignore unwanted genres
        if (
          UNWANTED_GENRES.has(x.genre.value) ||
          x.genre.value.startsWith("https://id.kb.se/term/barn") ||
          x.genre.value.startsWith("https://id.kb.se/term/gmgpc")
        ) {
          invalid.add(x.work.value)

          // Since we get one row per genre we might have added a previous instance
          // before we know it was invalid, so we remove it
          valid.delete(x.work.value)

          return acc
        }

        const workId =
          x.work.type === Type.URI
            ? getIdentifier(x.work.value) ??
              throwError(`${x.work.value} could not be converted to an id`)
            : x.work.value

        const existing = valid.get(workId)
        if (existing) {
          existing.genres.add(x.genre.value)

          if (
            !existing.instances.some(
              (i) =>
                i.id === x.instance.value ||
                i.bib === x.bib?.value ||
                i.isbn === x.isbn?.value
            )
          )
            existing.instances.push({
              id: x.instance.value,
              bib: x.bib?.value,
              isbn: x.isbn?.value,
              pages: x.otherInstancePages?.value,
            })

          if (
            x.imageHost?.value &&
            x.imageYear?.value &&
            !existing.images.some(
              (i) =>
                i.host === x.imageHost?.value &&
                i.bib === x.imageBib?.value &&
                i.isbn === x.imageIsbn?.value &&
                i.year === x.imageYear?.value
            )
          ) {
            existing.images.push({
              host: x.imageHost.value,
              bib: x.imageBib?.value,
              isbn: x.imageIsbn?.value,
              year: x.imageYear?.value,
            })
          }
        } else {
          const authorId =
            // Best case, we have an URI for the author and we use that as the id
            x.author.type === Type.URI
              ? getIdentifier(x.author.value) ??
                throwError(`${x.author.value} could not be converted to an id`)
              : // Otherwise we use the ISNI if available
                // And in last case we hash together the name and lifespan of the author
                x.isni?.value ??
                crypto.hash(
                  "sha1",
                  `${x.givenName.value}${x.familyName.value}${x.lifeSpan?.value}`
                )

          valid.set(workId, {
            workId,
            title: x.title.value,
            authorId,
            author: `${x.givenName.value} ${x.familyName.value}`,
            lifeSpan: x.lifeSpan?.value,
            genres: new Set<string>([x.genre.value]),
            instances: [
              {
                id: x.instance.value,
                bib: x.bib?.value,
                isbn: x.isbn?.value,
                pages: x.mainInstancePages?.value,
              },
            ],
            images:
              x.imageHost?.value && x.imageYear?.value
                ? [
                    {
                      year: x.imageYear.value,
                      host: x.imageHost.value,
                      bib: x.imageBib?.value,
                      isbn: x.imageIsbn?.value,
                    },
                  ]
                : [],
          })
        }

        return acc
      },
      { invalid: new Set<string>(), valid: new Map() }
    )
    .valid.values()
    .map((book) => {
      // Clear isbn if invalid, will then be looked up using title and author instead
      for (const instance of book.instances) {
        if (instance.isbn) {
          const { result, normalized } = isValidISBN(instance.isbn)

          if (!result) {
            console.error(
              `Book instance ${instance.id} of ${book.title} by ${book.author} had an invalid ISBN (${instance.isbn}) `
            )

            instance.isbn = undefined
          } else {
            instance.isbn = normalized
          }
        }
      }

      return book
    })
    .toArray()
}

function makeSetsSerializable(_: string, value: any) {
  // Sets can not be stringified by default, so we need to convert it to a regular array first
  if (value instanceof Set) return [...value]
  return value
}

function createFolderIfNotExists(path: string) {
  if (!existsSync(path)) mkdirSync(path)
}

// MAIN SCRIPT

const rootPath = import.meta.dirname

// Create cache folders
const cachePath = `${rootPath}/cache`

createFolderIfNotExists(cachePath)
createFolderIfNotExists(`${cachePath}/json-sparql`) // This is the raw response from the sparql endpoint
createFolderIfNotExists(`${cachePath}/json`) // This is our normalized data for the sparql data
createFolderIfNotExists(`${cachePath}/goodreads`)

const sparqlQueue = new PQueue({ concurrency: 15 })
const goodReadsQueue = new PQueue({ concurrency: 20 })

sparqlQueue.addAll(
  [...Array(END_YEAR - STARTING_YEAR + 1)].map((_, i) => async () => ({
    year: STARTING_YEAR + i,
    data: await loadLibrisSPARQLSearchResults(STARTING_YEAR + i),
  }))
)

const parsedTitlesPerYear: { year: number; titles: Release[] }[] = []

let goodreadsRateLimitTimer: NodeJS.Timeout
const GOODREADS_RATE_LIMIT_TIMEOUT = 30_000

sparqlQueue.addEventListener(
  "completed",
  (event) => {
    const { year, data } = event.detail as {
      year: number
      data: SparqlResponse | null
    }
    if (!data) return

    log(`${year}: Finished loading data from SPARQL endpoint`)
    const titles = parseSparqlResult(data)
    parsedTitlesPerYear.push({ year, titles })

    goodReadsQueue.addAll(
      titles.map((book) => async () => queueGetDataFromGoodreads(book))
    )
  }
)

async function queueGetDataFromGoodreads(book: Release) {
  const data = await getDataFromGoodReads(book)

  if (data === GoodreadsFetchError.RateLimited) {
    log(
      `We've been rate limited by Goodreads, waiting until all in flight requests are done, then waiting for ${GOODREADS_RATE_LIMIT_TIMEOUT}ms before resuming`
    )

    goodReadsQueue.pause()

    // Re add this book to the queue, since we failed to get the data due to being rate limited
    goodReadsQueue.add(async () => queueGetDataFromGoodreads(book))

    // Wait until we get the last rate limit error before starting the timeout
    clearTimeout(goodreadsRateLimitTimer)
    goodreadsRateLimitTimer = setTimeout(() => {
      log("Starting Goodreads queue again after rate limit")
      goodReadsQueue.start()
    }, GOODREADS_RATE_LIMIT_TIMEOUT)
  }

  if (!data) return null

  return {
    work: book.workId,
    goodreads: data,
  }
}

const logRemainingGoodreadsRequests = setInterval(() => {
  log(`${goodReadsQueue.size} Goodreads requests remaining`)
}, 10_000)

const goodreads = new Map<string, Goodreads>()
goodReadsQueue.addEventListener(
  "completed",
  (event) => {
    const data = event.detail as {
      work: string
      goodreads: Goodreads | null
    }
    if (data.goodreads) goodreads.set(data.work, data.goodreads)
  }
)

await sparqlQueue.onIdle()
log("All sparqle requests are done!")
await goodReadsQueue.onIdle()
clearInterval(logRemainingGoodreadsRequests)
log("All goodreads requests are done!")

const fileQueue = new PQueue({ concurrency: 20 })
fileQueue.addAll(
  parsedTitlesPerYear.map(({ year, titles }) => async () => {
    let withGoodreadsData = 0
    let withImages = 0
    const enhanced = titles.map((title) => {
      const gData = goodreads.get(title.workId)
      if (gData) {
        title.goodreads = gData
        withGoodreadsData++
      }
      if (title.images.length !== 0) withImages++
      return title
    })

    log(
      `${year}: Found ${titles.length} titles, ${withImages} had images, ${withGoodreadsData} was found on Goodreads!`
    )

    if (enhanced.length !== 0)
      await writeFile(
        `${rootPath}/cache/json/${year}.json`,
        JSON.stringify(enhanced, makeSetsSerializable, 2)
      )
  })
)

await fileQueue.onIdle()

log(
  "Done! You can now run 'npm run import' to generate the SQLite database file"
)
