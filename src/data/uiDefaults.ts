import { NavigationMenusConfig, UiConfigSettings } from '../types';

export const DEFAULT_UI_CONFIG: UiConfigSettings = {
  featuredRelease: {
    enabled: true,
    productSlug: '2027-pastel-friends-calendar',
    eyebrow: 'Featured release',
    formatLabel: 'A4 + US Letter',
    headlineTop: '2027',
    headlineMain: 'Pastel Friends Calendar',
    highlights: [
      '14 print-ready pages — Cover, Year at a Glance & 12 months',
      'Notes & Goals room on every monthly spread',
      'Exact calculated 2027 dates with embedded Hangul font',
    ],
    ctaLabel: 'View Calendar & PDF',
    footnote: 'Print at 100% actual size · Sunday start',
    customBannerUrl: '',
    leftPreviewUrl: '/api/v1/previews/2027-pastel-friends-calendar/2',
    rightPreviewUrl: '/api/v1/previews/2027-pastel-friends-calendar/3',
  },
  sections: {
    showHeroBanner: true,
    showFavourites: true,
    showCategories: true,
    showOfferBanner: true,
    showFeaturedRelease: true,
    showHowItWorks: true,
    showNewArrivals: true,
    showJournal: true,
  },
  headings: {
    favouritesEyebrow: 'Reader picks',
    favouritesTitle: 'Favourites',
    categoriesEyebrow: 'Browse the paper shelves',
    categoriesTitle: 'Shop by category',
    newArrivalsEyebrow: 'Fresh off the studio desk',
    newArrivalsTitle: 'New arrivals',
    journalEyebrow: 'From the Haru journal',
    journalTitle: 'Parent & planning tips',
  },
};

export const DEFAULT_NAVIGATION_MENUS: NavigationMenusConfig = {
  header: [
    { id: 'nav-shop', label: 'Shop', view: 'shop', category: 'all', enabled: true, sortOrder: 1 },
    { id: 'nav-kids', label: 'Kids Learning', view: 'kids-learning', enabled: true, sortOrder: 2 },
    { id: 'nav-calendars', label: 'Calendars', view: 'shop', category: 'calendars-2027', enabled: true, sortOrder: 3 },
    { id: 'nav-planners', label: 'Planners', view: 'shop', category: 'planners', enabled: true, sortOrder: 4 },
    { id: 'nav-ebooks', label: 'E-books', view: 'shop', category: 'ebooks', enabled: true, sortOrder: 5 },
    { id: 'nav-freebies', label: 'Freebies', view: 'freebies', enabled: true, sortOrder: 6 },
    { id: 'nav-blog', label: 'Blog', view: 'journal', enabled: true, sortOrder: 7 },
  ],
  footerShop: [
    { id: 'fshop-all', label: 'All Downloads', view: 'shop', category: 'all', enabled: true, sortOrder: 1 },
    { id: 'fshop-kids', label: 'Kids Learning', view: 'kids-learning', enabled: true, sortOrder: 2 },
    { id: 'fshop-cal', label: '2027 Calendars', view: 'shop', category: 'calendars-2027', enabled: true, sortOrder: 3 },
    { id: 'fshop-plan', label: 'Planners', view: 'shop', category: 'planners', enabled: true, sortOrder: 4 },
    { id: 'fshop-ebook', label: 'E-books', view: 'shop', category: 'ebooks', enabled: true, sortOrder: 5 },
    { id: 'fshop-free', label: 'Freebies', view: 'freebies', enabled: true, sortOrder: 6 },
  ],
  footerHelpful: [
    { id: 'fhelp-about', label: 'About Haru', view: 'about', enabled: true, sortOrder: 1 },
    { id: 'fhelp-blog', label: 'Blog', view: 'journal', enabled: true, sortOrder: 2 },
    { id: 'fhelp-faq', label: 'FAQ', view: 'faq', enabled: true, sortOrder: 3 },
    { id: 'fhelp-contact', label: 'Contact', view: 'contact', enabled: true, sortOrder: 4 },
  ],
};
