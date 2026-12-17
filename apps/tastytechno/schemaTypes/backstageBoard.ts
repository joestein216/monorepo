import {defineField, defineType} from 'sanity'

export const backstageBoard = defineType({
  name: 'backstageBoard',
  title: 'Backstage focus',
  type: 'document',
  liveEdit: true,
  fields: [
    defineField({
      name: 'raSourceUrl', title: 'Resident Advisor source', type: 'url',
      description: 'Public RA artist, promoter, or event URL for Pull the Latest. No login or automatic polling.',
      validation: (rule) => rule.uri({scheme: ['https']}).custom((value) => !value || /^https:\/\/ra\.co\/(dj\/[a-z\d_-]+|promoters\/\d+|events\/\d+)\/?$/i.test(value) ? true : 'Use a public ra.co artist, promoter, or event URL.'),
    }),
    defineField({
      name: 'raImportArtist', title: 'Artist represented by the RA artist profile', type: 'reference', to: [{type: 'artistPage'}],
      description: 'Select only for an artist-profile source. Imported drafts will reference this artist without implying organizer credit.',
    }),
    defineField({name: 'lastRaImportAt', title: 'Last draft import', type: 'datetime', readOnly: true}),
    defineField({
      name: 'focusMode', type: 'string', initialValue: 'nextEvent',
      options: {list: [{title: 'Next event', value: 'nextEvent'}, {title: 'Selected item', value: 'selected'}, {title: 'No featured item', value: 'hidden'}]},
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'featuredItem', type: 'reference', to: [{type: 'event'}, {type: 'backstageOpportunity'}],
      hidden: ({document}) => document?.focusMode !== 'selected',
      validation: (rule) => rule.custom((value, context) => context.document?.focusMode === 'selected' && !value?._ref ? 'Choose an item to feature.' : true),
    }),
  ],
  preview: {prepare: () => ({title: 'Backstage focus'})},
})
