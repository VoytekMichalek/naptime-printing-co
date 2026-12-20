# Storefront assets

Downloaded 15 November 2026 from the owner's public Instagram profile, at the owner's explicit request. These are real source images, not generated product pictures. The profile logo is the available 150 × 150 image; a higher-resolution original can replace it later without changing the layout. CSS crops its surrounding square padding in the header/footer; the source file is unchanged.

| Local file | Source |
| --- | --- |
| apps/site/public/images/naptime-instagram-logo.jpg | https://www.instagram.com/naptimeprintingco/ (profile picture) |
| content/instagram/bubble-letters-isla.jpg | https://www.instagram.com/naptimeprintingco/p/DfIktsTk2yc/ |
| content/instagram/bubble-letters-camilla.jpg | https://www.instagram.com/naptimeprintingco/p/DftYPMWgTay/ |
| content/instagram/santa-board.jpg | https://www.instagram.com/naptimeprintingco/p/DfQ_9z8AAGz/ |
| content/instagram/santa-and-school-boards.jpg | https://www.instagram.com/naptimeprintingco/p/Dfir0_eA5Nx/ |
| content/instagram/christmas-bauble.jpg | https://www.instagram.com/naptimeprintingco/p/DfJpSdVGXQZ/ |
| content/instagram/first-last-day-board.jpg | https://www.instagram.com/naptimeprintingco/p/Dft6Srzg-zw/ |

Source JPEGs are retained for the local preview importer. WebP derivatives are bounded, re-encoded previews in private object storage, exposed by the API only while their product is published. These are profile-grid copies; original full-resolution files are still desirable for launch. Bubble-letter sizes cannot be established from the photographs and are explicitly described as examples. The dog bauble listing shows “Photos coming soon”; the public carousel requires login, so no matching photo was available.

Fredoka and DM Sans are self-hosted from the Google Fonts repository. Each font's SIL Open Font License is alongside its font file in apps/site/public/fonts. Sources: https://github.com/google/fonts/tree/main/ofl/fredoka and https://github.com/google/fonts/tree/main/ofl/dmsans. No Google Fonts request is made by visitors.

The production catalogue migration remains draft-only. The explicit `pnpm catalogue:preview` command populates only untouched local starter records. Do not run it against production; its configuration guards reject that use.

## Private CRM

The admin copies of Fredoka and DM Sans include both original licences in apps/web/public/fonts. The moon mark and printer illustration in apps/web/public/branding were drawn for the private CRM. The former profile logo stays with the old site.

The home-screen PNGs in apps/web/public/branding are raster exports of moon.svg on an opaque #43345f background. Sharp rendered the 180, 192 and 512 pixel icons with 9, 10 and 26 pixels of padding respectively. The separate 512 pixel maskable icon uses 52 pixels of padding to keep the moon and stars inside the Android safe area.
