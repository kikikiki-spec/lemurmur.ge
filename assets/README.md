# Website media

## Property photographs

The owner supplied `Le_Murmure_Property_Photos.zip` on 12 December 2026, authorizing its three photographs for this update. The ZIP and original JPEGs are unchanged. Optimized WebP files strip source metadata and preserve the original dimensions without upscaling:

| File | Dimensions | File size | Placement |
| --- | --- | --- | --- |
| `atrium.webp` | 962 × 1188 | 64,948 bytes | Homepage with dark olive gradient; gallery |
| `entrance.webp` | 484 × 632 | 24,050 bytes | About; gallery |
| `exterior.webp` | 1152 × 774 | 84,578 bytes | Location; gallery |

The three full-size WebP files total 173,576 bytes, approximately 55% smaller than the 385,584-byte source JPEGs. Responsive `-small.webp` variants are provided at widths 480, 320 and 576 pixels respectively. Image descriptions, captions and gallery button labels are localized in Georgian, English and Russian. The gallery opens the full-size local WebP images and retains keyboard navigation, wraparound and focus restoration.

## Business Hall tour

`business-hall-tour.mp4` is derived from the owner-supplied `/Users/kiki/Desktop/Screen Recording 2026-12-12 at 22.53.21.mov`. The original is untouched. The website version contains the first 29.8 seconds at 720 × 1208 pixels and 30 fps, encoded as H.264/yuv420p with CRF 24 and fast-start metadata. All audio tracks and source metadata were removed. The output is approximately 4.8 MB compared with the 80.3 MB original. `business-hall-poster.webp` is a frame from two seconds into the optimized tour.

FFmpeg was installed temporarily outside this project for media preparation. No website runtime or build dependencies were added. Native controls provide play, pause, seeking and fullscreen; playback starts only when requested. The title, description, accessible label and download/fallback text use the existing Georgian, English and Russian language system.

The proposed Meta Pilates, Fly 24, and Panorama Bagrati photos have not been downloaded or published because permission was not confirmed. All 17 business listings remain without photos. The owner's follow-up supplied the three property photos to finish and deploy this update.

## Image placeholders

The apartment cards retain two illustrative Unsplash photographs, `bedroom.jpg` and `living.jpg`, labelled as illustrative in all three languages. The unused prior `lobby.jpg` and `detail.jpg` assets are retained. The wordmark is provisional typography, not a supplied official logo.

If replacing the illustrative apartment photos with approved property images, update their labels and alternative text in `index.html` and `translations.js` after replacement.

Image sources:
- lobby.jpg: https://images.unsplash.com/photo-1600210492486-724fe5c67fb0
- bedroom.jpg: https://images.unsplash.com/photo-1611892440504-42a792e24d32
- living.jpg: https://images.unsplash.com/photo-1600607687920-4e2a09cf159d
- detail.jpg: https://images.unsplash.com/photo-1616486338812-3dadae4b4ace
