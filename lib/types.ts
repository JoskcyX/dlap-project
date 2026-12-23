export type Field = {
  name: string; label: string; kind?: 'formfields' | 'text' | 'area' | 'image' | 'video' | 'file' | 'select' | 'date' | 'check';
  options?: string[]; required?: boolean; help?: string;
};
export type TypeDef = { label: string; one: string; path?: string; fields: Field[]; intro: string };

const title: Field = { name: 'title', label: 'Title', required: true };
const summary: Field = { name: 'summary', label: 'Short summary', kind: 'area' };
const body: Field = { name: 'body', label: 'Full text', kind: 'area', help: 'Leave a blank line between paragraphs.' };
const image: Field = { name: 'image', label: 'Image', kind: 'image' };
const alt: Field = { name: 'image_alt', label: 'Image description', help: 'Describe the image for people who cannot see it.' };
const date: Field = { name: 'date', label: 'Date', kind: 'date' };
const link: Field = { name: 'link', label: 'Website link (https://…)' };
const featured = (label = 'Feature on the homepage'): Field => ({ name: 'featured', label, kind: 'check' });

export type FormField = { id: string; label: string; type: 'text' | 'long' | 'choice' | 'checkbox'; required: boolean; options: string[] };
export const FIELD_TYPES: Record<FormField['type'], string> = { text: 'Short answer', long: 'Long answer', choice: 'Choose one', checkbox: 'Tick box' };
export const DEFAULT_QUESTIONS: FormField[] = [
  { id: 'phone', label: 'Phone number', type: 'text', required: false, options: [] },
  { id: 'organisation', label: 'Organisation', type: 'text', required: false, options: [] },
  { id: 'needs', label: 'Accessibility needs (for example sign language interpretation, wheelchair access)', type: 'long', required: false, options: [] },
];

export const PARTNER_CATEGORIES = ['Institutional Partners', 'Academic Partners', 'Development Partners', 'Civil Society Organisations', 'Programme Collaborators', 'Past Partners'];

export const TYPES: Record<string, TypeDef> = {
  slide: { label: 'Hero slides', one: 'hero slide', intro: 'Slides at the top of the homepage. Each one is either a video or a picture. Pictures drift slowly, so a still photo feels alive. Use people with disabilities leading, studying, advocating and working, with their permission.', fields: [
    { name: 'title', label: 'Headline shown on this video', required: true, help: 'Large text on the homepage. Keep it under 8 words.' },
    { name: 'summary', label: 'Description shown on this video', kind: 'area', required: true, help: 'One or two short sentences, about 150 characters.' },
    { name: 'video', label: 'Video (MP4 or WebM), optional', kind: 'video', help: 'Choose a video or a picture, not both. 8 to 20 seconds, 1920×1080, ideally under 15 MB. Plays muted. If you add both, the video plays and the picture shows while it loads.' },
    { name: 'image', label: 'Picture (JPG, PNG or WebP), optional', kind: 'image', help: 'Use a landscape photo, at least 1920 pixels wide. Shown for 8 seconds with a slow zoom.' },
  ] },
  focus: { label: 'Focus areas', one: 'focus area', path: 'focus-areas', intro: 'The main areas of DLAP’s work.', fields: [title, summary, body, image, alt] },
  programme: { label: 'Programmes', one: 'programme', path: 'programmes', intro: 'Programmes and initiatives.', fields: [title, summary, body, image, alt, link, featured()] },
  story: { label: 'Stories of impact', one: 'story', path: 'stories', intro: 'Stories of impact and change, published with consent.', fields: [title, summary, body, image, alt, { name: 'video', label: 'Video (optional)', kind: 'video' }, date, featured()] },
  news: { label: 'News', one: 'news item', path: 'news', intro: 'Latest news and updates.', fields: [title, summary, body, image, alt, date, { name: 'category', label: 'Topic' }] },
  publication: { label: 'Publications', one: 'publication', path: 'publications', intro: 'Research, reports and publications.', fields: [title, summary, body, { name: 'category', label: 'Type (report, policy brief…)' }, date, { name: 'link', label: 'Document (upload a PDF or paste a link)', kind: 'file' }, image, alt] },
  article: { label: 'Articles', one: 'article', path: 'articles', intro: 'Short articles and opinion pieces.', fields: [title, { name: 'period', label: 'Author', required: true }, summary, { ...body, required: true }, date, { name: 'category', label: 'Topic' }, image, alt] },
  winner: { label: 'Hall of Fame', one: 'winner', path: 'hall-of-fame', intro: 'Past moot competition winners. Publish names and photos only with permission.', fields: [
    { name: 'title', label: 'Winner or team name', required: true }, { name: 'category', label: 'Competition year (for example 2025)', required: true },
    { name: 'summary', label: 'University and award', kind: 'area', required: true }, body, image, alt ] },
  event: { label: 'Events', one: 'event', path: 'events', intro: 'Upcoming and past events.', fields: [title, summary, body, { ...date, required: true }, { name: 'period', label: 'Time (for example “10:00 – 13:00 WAT”)' }, { name: 'location', label: 'Venue or online' }, { name: 'registration', label: 'Accept registrations on the website', kind: 'check' }, { name: 'form_fields', label: 'Registration form questions', kind: 'formfields' }, image, alt] },
  partner: { label: 'Partners & Collaborators', one: 'partner', path: 'partners', intro: 'Only publish partnerships that DLAP has confirmed.', fields: [
    { name: 'title', label: 'Organisation name', required: true }, { name: 'image', label: 'Organisation logo', kind: 'image' },
    { name: 'summary', label: 'Relationship or collaboration', kind: 'area' },
    { name: 'category', label: 'Category', kind: 'select', options: PARTNER_CATEGORIES, required: true },
    { name: 'status', label: 'Status', kind: 'select', options: ['current', 'past'], required: true },
    { name: 'period', label: 'Partnership year or period' }, link, featured() ] },
  member: { label: 'Leadership and Team', one: 'person', path: 'team', intro: 'The people who lead and work at DLAP. People appear on the Leadership and Team page, grouped by the group name you type. Groups appear in the order of their first person, so use Display order to put leadership first.', fields: [
    { name: 'title', label: 'Full name', required: true },
    { name: 'summary', label: 'Position (for example Executive Director)', required: true },
    { name: 'category', label: 'Group', required: true, help: 'Type the same group name for everyone in it, for example Board of Trustees, Management, Programmes or Volunteers.' },
    { name: 'image', label: 'Photograph', kind: 'image', help: 'A portrait works best. Ask the person for permission to publish it.' },
    { name: 'image_alt', label: 'Photo description (for example “Portrait of Ada Obi”)' },
    { name: 'body', label: 'Biography (optional)', kind: 'area', help: 'If you add a biography, the person gets their own page.' } ] },
  gallery: { label: 'Gallery', one: 'photo', path: 'gallery', intro: 'Photographs from our work.', fields: [title, { ...image, required: true }, { ...alt, required: true }, date] },
  stat: { label: 'Impact figures', one: 'figure', intro: 'Verified numbers only.', fields: [
    { name: 'value', label: 'Number (for example “250+”)', required: true }, { name: 'title', label: 'What it counts', required: true },
    { name: 'summary', label: 'Source and year', required: true } ] },
  section: { label: 'Custom homepage sections', one: 'section', intro: 'Extra text blocks for the homepage. Arrange them under Homepage layout.', fields: [title, body, image, alt, link, { name: 'category', label: 'Button text' }] },
  page: { label: 'Pages', one: 'page', path: 'pages', intro: 'About DLAP and other standalone pages.', fields: [title, summary, body, image, alt, featured('Show in the About menu')] },
};

export type Item = {
  id: number; type: string; slug: string; title: string; summary: string; body: string; image: string; image_alt: string;
  video: string; link: string; category: string; status: string; period: string; date: string | null; location: string;
  value: string; featured: boolean; published: boolean; registration: boolean; position: number; form_fields: FormField[];
};

export const SECTION_DEFAULTS: Record<string, { name: string; heading: string; intro: string }> = {
  about: { name: 'Who we are', heading: 'Disability rights are human rights', intro: 'The Disability Law Advocacy Project (DLAP) uses law and advocacy to advance the dignity, equality and inclusion of persons with disabilities.' },
  focus: { name: 'What we do', heading: 'What we do', intro: 'Where we direct our work.' },
  story: { name: 'Impact stories', heading: 'Impact stories', intro: 'People, cases and change.' },
  programme: { name: 'Programmes', heading: 'Programmes and initiatives', intro: '' },
  publication: { name: 'Resource hub', heading: 'Resource hub', intro: 'Research, reports and publications.' },
  news: { name: 'Latest updates', heading: 'Latest updates', intro: '' },
  event: { name: 'Events', heading: 'Events', intro: '' },
  stat: { name: 'Impact figures', heading: 'Our impact', intro: '' },
  newsletter: { name: 'Newsletter signup', heading: 'Stay informed', intro: 'Receive our news, publications and event invitations by email.' },
  member: { name: 'Leadership and Team', heading: 'Leadership and Team', intro: 'The people leading and delivering DLAP’s work.' },
  partner: { name: 'Partners', heading: 'Our partners and collaborators', intro: 'We recognise the institutions, organisations and individuals who have supported, collaborated with or contributed to our work.' },
  involved: { name: 'Support our work', heading: 'Support our work', intro: 'Universities, public institutions, development organisations and individuals all have a part to play.' },
};

export const SETTING_DEFAULTS = {
  hero_title: 'Ability in action. Rights in law.',
  hero_text: 'We work for a society where persons with disabilities lead, learn, work and take part as equals.',
  hero_button: 'Partner with us', hero_button_link: '/get-involved',
  hero_button2: 'Events', hero_button2_link: '/events',
  report_button: 'Report a violation',
  contact_email: '', contact_phone: '', contact_address: '',
  facebook: '', x: '', instagram: '', linkedin: '', youtube: '',
  footer_text: 'Advancing the rights, dignity and inclusion of persons with disabilities through law and advocacy.',
};
export type Settings = typeof SETTING_DEFAULTS;
export type Section = { key: string; visible: boolean; heading?: string; intro?: string };
