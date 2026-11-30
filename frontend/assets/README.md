# Frontend Media Assets (`frontend/assets/`)

## Purpose
This directory documents static media, images, icons, and hero photography used throughout TripPlanner 2.0.

## Runtime Location
Media files are served at runtime from **`/public/images/`** and mirrored at root **`/images/`**.

## Hero Slideshow Assets
- **`hero-1.webp`**: Alpine mountain landscape representing adventure and hiking travel.
- **`hero-2.webp`**: Tropical coastal beach representing relaxation and leisure travel.
- **`hero-3.webp`**: Ancient historic temple/architecture representing cultural and heritage travel.
- **`hero-4.webp`**: Modern urban skyline at dusk representing city breaks and nightlife travel.

## Image Delivery Best Practices
- Modern WebP format for fast compression and low payload size.
- Lazy-loading via standard `loading="lazy"` attributes on destination cards.
- Graceful CSS gradient fallbacks when third-party destination images are unavailable.
