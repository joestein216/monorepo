import {defineQuery} from 'next-sanity'

export const raImportQuery = defineQuery(`{
  "board": *[_id == "backstageBoard"][0]{_id, _rev, raSourceUrl, "artistId": raImportArtist._ref},
  "artists": *[_type == "artistPage" && !(_id in path("drafts.**"))]{_id, name},
  "events": *[_type == "event" && defined(eventUrl)]{_id, eventUrl}
}`)
