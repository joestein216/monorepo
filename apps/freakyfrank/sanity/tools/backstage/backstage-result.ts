// Query result contract copied from Tasty Techno's generated Backstage query type.
// Keep this local to Frank's application until TypeGen can be run in the workspace.
import type {ArtistQueryResult, SanityImageAssetReference, SanityImageCrop, SanityImageHotspot} from '../../../sanity.types'

export type BackstageQueryResult = {
  board:
    | {
        _id: "backstageBoard";
        _rev: string;
        focusMode: null;
        featuredId: null;
      }
    | {
        _id: "backstageBoard";
        _rev: string;
        focusMode: "hidden" | "nextEvent" | "selected" | null;
        featuredId: string | null;
      }
    | null;
  events: Array<{
    _id: string;
    title: string | null;
    status: "cancelled" | "past" | "tba" | "upcoming" | null;
    startsAt: string | null;
    endsAt: string | null;
    dateDisplay: string | null;
    venue: string | null;
    location: string | null;
    summary: string | null;
    eventUrl: string | null;
    slug: string | null;
    image: {
      asset: SanityImageAssetReference | null;
      crop: SanityImageCrop | null;
      hotspot: SanityImageHotspot | null;
      alt: string | null;
      width: number | null;
      height: number | null;
      lqip: string | null;
      src: string | null;
    } | null;
  }>;
  recentListings: Array<Pick<BackstageQueryResult['events'][number], '_id' | 'title' | 'dateDisplay' | 'eventUrl'>>;
  artist: Pick<NonNullable<ArtistQueryResult>, 'audioEmbeds' | 'externalLinks' | 'pressAssets'> | null;
  opportunities: Array<{
    _id: string;
    title: string | null;
    group: "engage" | "research" | null;
    summary: string | null;
    address: string | null;
    nextStep: string | null;
    sourceUrl: string | null;
    sourceCheckedAt: string | null;
    actionUrl: string | null;
    actionLabel: string | null;
  }>;
};
