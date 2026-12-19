# Nepal terrain showcase

The homepage serves local assets. No API key or map service is required at runtime. See [credits](../apps/web/public/terrain-credits.txt) for sources and reuse terms. The [EOX commercial exception](https://cloudless.eox.at/documentation/faq) applies to the 2016 layer.

The model uses a north-up grid spanning 79.95–88.35° E and 26.15–30.59° N. The 5:3 aspect approximates longitude scale at the middle latitude. The outline is the NPL polygon from [Natural Earth 10m Admin 0](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_admin_0_countries.geojson), a generalized cartographic boundary.

- relief.webp combines the EOX s2cloudless_3857 mosaic (zoom 9), elevation tint and northwest hillshade from the DEM gradients at 2400 × 1440. Alpha clips the satellite texture to the border.
- height.png stores the preprocessed vertex heights as a grayscale grid at 800 × 480. Mapterhorn zoom 8 Terrarium pixels decode to metres as R × 256 + G + B / 256 − 32768, resampled into the same bounds and quantized at 35 metres per level. The GPU displaces a regular grid with a smaller subdivision count on phones. Vertical scale is amplified about five times for visibility at country scale.
- Keep relief, tilt, grid bounds and the marker projection in sync. Sampled heights position the labels and are unsuitable for reporting summit elevations.

## Marker references

Each anchor represents one place, including for extended treks.

- [Upper Mustang · Lo Manthang](https://mapcarta.com/14911722)
- [North Annapurna Base Camp](https://mapcarta.com/N1404799310)
- [Tilicho Lake](https://mapcarta.com/26228990)
- [Annapurna Base Camp](https://mapcarta.com/26229006)
- [Mardi Himal lower base camp](https://mapcarta.com/N3208805743)
- [Khumai Danda](https://mapcarta.com/W1152954021)
- [Manaslu Circuit · Larkya La](https://mapcarta.com/N1046602455)
- [Langtang Valley · Kyanjin Gompa](https://mapcarta.com/N3421443519)
- [Everest Base Camp · Nepal](https://mapcarta.com/N5225912921)
