import {defineQuery} from 'next-sanity'

export const backstageQuery = defineQuery(`{
  "board": *[_id == "backstageBoard"][0]{_id, _rev, focusMode, "featuredId": featuredItem._ref},
  "events": *[_type == "event" && status == "upcoming" && defined(slug.current) && dateTime(coalesce(endsAt, startsAt)) > dateTime(now())] | order(startsAt asc)[0...50]{
    _id, title, status, startsAt, endsAt, dateDisplay, venue, location, summary, eventUrl,
    "slug": slug.current,
    "image": heroImage{asset, crop, hotspot, alt, "width": asset->metadata.dimensions.width, "height": asset->metadata.dimensions.height, "lqip": asset->metadata.lqip, "src": asset->url}
  },
  "recentListings": *[_type == "event" && status == "past" && defined(eventUrl)] | order(coalesce(startsAt, eventDate) desc)[0...10]{_id, title, dateDisplay, eventUrl},
  "artist": *[_type == "artistPage" && slug.current == "freaky-frank"][0]{
    audioEmbeds[]{_key, title, provider, sourceUrl, embedUrl, details},
    externalLinks[]{label, href, openInNewTab},
    pressAssets[]{label, format, "url": coalesce(image.asset->url, file.asset->url, externalUrl)}
  },
  "opportunities": *[_type == "backstageOpportunity"] | order(title asc){
    _id, title, group, summary, address, nextStep, sourceUrl, sourceCheckedAt, actionUrl, actionLabel
  }
}`)
